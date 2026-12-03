import { cpSync, existsSync, mkdirSync, rmSync, statSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve((import.meta as unknown as { dir?: string; dirname?: string }).dir ?? import.meta.dirname ?? ".", "..");
const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { version: string };
const VERSION = pkg.version;
const NAME = `CP INvest V${VERSION}`;
const ZIP_PATH = path.join(ROOT, "public", `${NAME}.zip`);
const SIDECAR_PATH = `${ZIP_PATH}.sha256`;
const STAGING = path.join(ROOT, ".zip-staging", NAME);

const TOP_LEVEL_FILES = [
  ".gitignore",
  "AGENTS.md",
  "API-KEYS.md",
  "assertion-baseline.json",
  "bun.lock",
  "bunfig.toml",
  "Caddyfile",
  "components.json",
  "coverage-baseline.json",
  "eslint.config.mjs",
  "next-env.d.ts",
  "next.config.ts",
  "package.json",
  "playwright.config.ts",
  "postcss.config.mjs",
  "PROJECT-STRUCTURE.md",
  "README.md",
  "rust-toolchain.toml",
  "tsconfig.json",
  "WIRING-MAP.md",
];

const OPTIONAL_TOP_LEVEL_FILES = ["perf-budget.json"];
const TOP_LEVEL_DIRS = [".github", "prisma", "public", "scripts", "src", "src-tauri", "tests"];

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

console.log(`Building the release zip: public/${NAME}.zip`);

rmSync(path.join(ROOT, ".zip-staging"), { recursive: true, force: true });
mkdirSync(STAGING, { recursive: true });

for (const f of TOP_LEVEL_FILES) {
  const p = path.join(ROOT, f);
  if (!existsSync(p)) fail(`${f} missing from the working tree`);
  cpSync(p, path.join(STAGING, f));
}
for (const f of OPTIONAL_TOP_LEVEL_FILES) {
  const p = path.join(ROOT, f);
  if (existsSync(p)) cpSync(p, path.join(STAGING, f));
}
for (const d of TOP_LEVEL_DIRS) {
  const p = path.join(ROOT, d);
  if (!existsSync(p)) fail(`${d}/ missing from the working tree`);
  cpSync(p, path.join(STAGING, d), { recursive: true });
}

const templateSrc = path.join(ROOT, "db", "schema-template.db");
if (!existsSync(templateSrc)) fail("db/schema-template.db missing — run `bun scripts/make-schema-template.ts` before building the zip");
mkdirSync(path.join(STAGING, "db"), { recursive: true });
cpSync(templateSrc, path.join(STAGING, "db", "schema-template.db"));

writeFileSync(
  path.join(STAGING, ".env"),
  "DATABASE_URL=file:../db/custom.db\n",
  "utf8",
);
console.log("  wrote a sanitized .env (DATABASE_URL only) — the machine-local .env never ships");

rmSync(path.join(STAGING, "src-tauri", "target"), { recursive: true, force: true });
rmSync(path.join(STAGING, "src-tauri", "app"), { recursive: true, force: true });
rmSync(path.join(STAGING, "src-tauri", "binaries"), { recursive: true, force: true });
rmSync(path.join(STAGING, "src-tauri", "gen"), { recursive: true, force: true });
rmSync(path.join(STAGING, "src-tauri", "webview2-fixed-runtime"), { recursive: true, force: true });
for (const neverShip of ["target", "app", "binaries", "gen", "webview2-fixed-runtime"]) {
  if (existsSync(path.join(STAGING, "src-tauri", neverShip))) {
    fail(`src-tauri/${neverShip}/ must never ship inside the zip (build output)`);
  }
}

for (const f of readdirSync(path.join(STAGING, "public"))) {
  if (f.endsWith(".zip") || f.endsWith(".sha256") || f === "download.html") {
    rmSync(path.join(STAGING, "public", f), { force: true });
    console.log(`  excluded public/${f} from the archive (release artifact)`);
  }
}

const mustNotExist = ["worklog.md", "log", "upload", "node_modules", ".next", ".git", "tool-results"];
for (const p of mustNotExist) {
  if (existsSync(path.join(STAGING, p))) fail(`${p} must never ship inside the zip`);
}
const dbEntries = existsSync(path.join(STAGING, "db")) ? readdirSync(path.join(STAGING, "db")) : [];
const dbForbidden = dbEntries.filter((f) => f !== "schema-template.db");
if (dbForbidden.length > 0) fail(`db/ carries forbidden file(s): ${dbForbidden.join(", ")} — only schema-template.db ever ships`);
if (!existsSync(path.join(STAGING, "prisma", "schema.prisma"))) fail("prisma/schema.prisma missing — a fresh unzip could not create its DB");
if (existsSync(path.join(STAGING, "masters-data"))) fail("masters-data/ must NOT ship — the compiled masters-canon.ts is the single source of truth (the owner's 2026-12-02 cleanup order removed the JSON folder)");
const stagedZips = readdirSync(path.join(STAGING, "public")).filter((f) => f.endsWith(".zip"));
if (stagedZips.length > 0) fail(`nested zip(s) in the staged public/: ${stagedZips.join(", ")}`);

const gitBash = "C:\\Program Files\\Git\\bin\\bash.exe";
const shellOpt = process.platform === "win32" && existsSync(gitBash) ? { shell: gitBash } : {};

rmSync(ZIP_PATH, { force: true });
execSync(`cd "${path.join(ROOT, ".zip-staging")}" && zip -r -q -X "${ZIP_PATH}" "${NAME}"`, { stdio: "inherit", ...shellOpt });

const listing = execSync(`unzip -l "${ZIP_PATH}"`, { encoding: "utf8", ...shellOpt });
if (listing.includes(`${NAME}/db/custom.db`) || listing.includes(`${NAME}/worklog.md`) || listing.includes(`${NAME}/log/`)) {
  fail("the finished archive carries a forbidden path (db/custom.db · worklog.md · log/)");
}
if (!listing.includes(`${NAME}/db/schema-template.db`)) fail("the finished archive lacks db/schema-template.db (the CI test fixture)");

const entryLines = listing.split("\n").filter((l) => /^\s*\d+\s+\d{4}-\d{2}-\d{2}/.test(l));
const nested = entryLines.filter((l) => l.trim().endsWith(".zip"));
if (nested.length > 0) fail(`the finished archive carries a nested zip:\n${nested.join("\n")}`);
if (!listing.includes(`${NAME}/prisma/schema.prisma`)) fail("the finished archive lacks prisma/schema.prisma");

const sha = execSync(`sha256sum "${ZIP_PATH}"`, { encoding: "utf8", ...shellOpt }).trim().split(/\s+/)[0].replace(/^\\/, "");
writeFileSync(SIDECAR_PATH, `${sha}  ${NAME}.zip\n`, "utf8");

const size = statSync(ZIP_PATH).size;
console.log(`✓ public/${NAME}.zip — ${(size / 1024 / 1024).toFixed(1)} MB · ${listing.split("\n").length - 3} entr(ies)`);
console.log(`✓ public/${NAME}.zip.sha256 — ${sha}`);
console.log(`  A fresh unzip boots into the honest empty state (db/ carries only the schema-only template; no custom.db, no worklog.md, no log/; schema.prisma present).`);


const DOWNLOAD_DIR = path.join(ROOT, "download");
if (existsSync(DOWNLOAD_DIR)) {
  cpSync(ZIP_PATH, path.join(DOWNLOAD_DIR, `${NAME}.zip`));
  cpSync(SIDECAR_PATH, path.join(DOWNLOAD_DIR, `${NAME}.zip.sha256`));
  console.log(`✓ download/${NAME}.zip (+ .sha256) — mirrored`);
}

rmSync(path.join(ROOT, ".zip-staging"), { recursive: true, force: true });
