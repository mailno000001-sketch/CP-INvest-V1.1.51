# AGENTS.md

Never make changes/update in the rules unless owner says.

## Read First
- Read first every task.
- Never renumber rules (cited by code/tests/scripts).
- On conflict, safer rule wins (data/history/owner-control) + report.

## R0 Honesty
- If connected, follow every rule exactly.
- If not connected → pasted material only.
- If not connected → never claim unrun checks.

## R0-a Master Whitelist
- ONLY masters:
Long-term Investing — Saurabh Mukherjea, Peter Lynch.
Short-term Investing — Joel Greenblatt.
Swing Trading — Mark Minervini.
Mutual Funds — Monika Halan.
- No non-whitelisted strategy in engine, factor, consensus, screen, chip, panel, report, test.
- New masters = owner only.

## R1 Language
- 100% English everywhere: UI, code, logs, agent replies.

## R3 Session Logs
- Completed task → write `log/YYYY-MM-DD-<task-id>-<slug>.md` before final commit.
- Log: request one line · what changed · checks + honest results · broken+fixed · open items.
- Keep `log/` permanent.
- Never zip `log/`.
- Never edit `log/` (correction = new file).

## R4 Directness
- Land changes in real source files same task; never plan for later.
- Fix in-scope bugs immediately.
- Fix out-of-scope bugs only if small+safe; else report + wait.
- Report every found bug.
- End replies with next steps.
- Done = engine → API → UI → tests wired + visible in running app.
- Data-dependent views → honest empty states.
- No browser → verify at code level + say so.
- Before reporting done: re-open saved files, confirm on disk.

## R6 Full-Stack Sync
- Engine/formula/data-source/route/feature change lands same pass: ENGINE_REGISTRY_VERSION bump · registry metadata · unit tests · self-heal-service.ts health check · code-links map (zero broken links, code-links.test.ts green).

## R7 Device Scope
- Desktop + tablet only HD to 4K.
- Never build phone layouts.
- UI/theme work → screenshot view into `.ui-review/`, fix, re-shoot, delete folder.

## R8 Domain
- Universe: Indian stocks + mutual funds only.
- Styles: short-term, long-term, delivery swing (demat) + funds.
- Everything else other than these 4 is banned unless rules, formulas, strategies requires it.

## R9 Data Truth
- Verify before write (data-verification.ts).
- Rejected → VerificationLog, never main table.

## R11 Zip & Branding
- Brand every user-visible surface "CP INvest" (capital N); pinned by tests.
- New surfaces join brand tests same task.
- After every task update the zip.
- App version +1 patch per zip; more = owner approval.
- Move ENGINE_REGISTRY_VERSION independently once per engine-changing task (R6).
- Zip: `public/CP INvest V<version>.zip`.
- Zip git-tracked in `public/` (never nested inside the zip).
- Serve as plain static file at `/<zip name>`.
- Copyable from `public/` while app stopped.
- Never build download page or download route.
- Zip excludes: `db/` except `db/schema-template.db` · `worklog.md` · `log/` · nested zips (`public/*.zip`).
- Fresh unzip boots empty state; DB from `prisma/schema.prisma` via db-bootstrap.ts (manual: `bun run db:push`).
- "With data" order = only exception (WAL checkpoint + integrity check + row counts reported).
- Verify inside every finished zip.

## R14 Pre/Post-Flight
- Before touching files: `bash scripts/rollback-check.sh` (exit 0 = proceed).
- End completed-task replies with Verification Stamp: tier · files saved+verified (count) · checks passed (tsc, lint, tests, browser view) · preview status.

## R18 Preview
- Dev server only when needed: browser verification, UI/theme work, zip check, session-end hand-off.
- Engine/math/data work + heavy suite runs → preview DOWN.
- One consumer at a time; RAM to the running command.
- Always leave preview running at session end.

## R20 Prompt Economy
- Applies to agent replies AND every app-built prompt (`src/lib/ai/universal.ts` + call sites).
- No pleasantries.
- Pin output format upfront (exact shape pre-generation).
- Structured delimiters (XML/backticks).
- Never re-paste earlier context.

## R21 Caching Discipline
- Static blocks (long instructions, few-shot, knowledge bases) at prompt top, byte-stable → provider caching.
- Never switch models or expire TTL mid-task.

## R22 Context & History
- Clean context before send (noise, outdated logs, duplicates).
- Compact long multi-turn threads into a state summary.
- Compress heavy CLI/log/test output to summaries, never raw dumps.

## R23 Model Tiering
- Lazy-load tools, MCP servers, reference files.

## R25 Rule Discipline
- New/saved rule: terse AI-parseable format only; zero explanations, zero comments, zero prose.
- Task given but target already complete/perfect at my judgment → say so explicitly; zero arbitrary changes.
- "Review everything / fix everything" order → every single file checked; no laziness; no skipping.

## R26 AI-Only Docs
- `AGENTS.md`, `API-KEYS.md`, `README.md`, `WIRING-MAP.md` = AI context files; readable by AI agents, not human documentation.
- Format: dense facts, tables, paths, commands; terse AI-parseable lines.
- Human-facing help lives in the app UI only, never in these files.
- Edits to these files keep the AI-only format; junk creeping back = defect (fix same task).
- `WIRING-MAP.md` GEN blocks: regenerate, never hand-edit (R19).

## R27 Code Comments
- No comments/updates/explanations in any type of code.
- Applies: TS/TSX/JS, Rust, YAML, TOML, Prisma, CSS, shell, all config files.