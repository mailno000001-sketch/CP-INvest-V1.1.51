# PROJECT-STRUCTURE.md — The Complete Map of CP INvest

> **What this file is.** The full map of the whole app: every folder, every file, what each file does, what it connects to, and what you must update when you change something.
> **Who it is for.** Humans (written in very simple words) and AI agents (structured tables an AI can parse).
> **The promise.** If you read ONLY this file, you know where everything lives — you do not need to open the codebase to find a file or to know what a change will touch.
>
> **How an AI should use this file:** read Part 2 (the big picture), then Part 3 sub-section for the folder you need, then Part 4 (wiring), then Part 5 (change recipes) before making any change.
>
> Last updated: 2026-12-01 · App version **1.1.50** · Engine registry **1.0.129** (226 engines) · 100 database models · 127 API routes · 1459 files total.

---

## PART 1 — WHAT THIS APP IS (in very simple words)

### 1.1 One minute explanation

CP INvest is a **stock and mutual-fund research terminal for the Indian market** (NSE + BSE).

- It downloads real data from public websites (screener.in, Yahoo Finance, NSE, BSE, AMFI, and 50+ more).
- It stores everything on your own computer in one small file (`db/custom.db` — a SQLite database).
- It checks every stock and fund against the rules of **five famous investors** (see table below).
- It shows scores and plain-English reasons: what passed, what failed, and why.
- It is a **research tool only** — it never gives buy/sell tips.
- Missing data is shown honestly as "no data yet" — the app never invents numbers.

### 1.2 The five masters (only these five, nowhere else in the app)

| Master | What they are famous for | Where their rules run (domain) |
|---|---|---|
| Saurabh Mukherjea | Consistent compounders, Coffee Can investing | Long-term investing |
| Peter Lynch | "Buy what you know", growth at a reasonable price | Long-term investing |
| Joel Greenblatt | Special situations, merger arbitrage | Short-term investing |
| Mark Minervini | Trend Template, swing trading discipline | Swing trading (delivery, demat) |
| Monika Halan | Mutual-fund hygiene, honest fund selection | Mutual funds |

Each master is fully independent:

- Each one has a separate engine file (its own math, its own rules).
- One master's result never changes another master's result.
- The Long-term "consensus" mixes ONLY Mukherjea + Lynch, nothing else.
- Peter Lynch is Long-term only. Greenblatt is Short-term only. Their other book content is NOT in the app.

### 1.3 What the app never does (honest limits)

- No forex, commodities, crypto, scalping, or per-strike option analytics (domain ban).
- No fabricated numbers: anything the app could not fetch is shown as missing.
- No auto-update installs: the update check only notifies, never downloads.
- Research tool, not investment advice — every screen says so.

---

## PART 2 — THE BIG PICTURE (maps)

### 2.1 Map A — The layers (how the app is stacked)

```
 YOU  (a browser, or the Windows desktop app)
  |
  |  opens
  v
+--------------------------------------------------------------+
|  ONE PAGE:  src/app/page.tsx   (the whole terminal)          |
|  23 views, switched inside one page - no other route exists  |
|  Views + panels:  src/components/terminal/  (112 files)       |
|  Buttons + dialogs: src/components/ui/  (10 shadcn blocks)   |
+--------------------------------------------------------------+
  |
  |  fetch("/api/...")     (the ONLY way the page talks to data)
  v
+--------------------------------------------------------------+
|  API LAYER:  src/app/api/**/route.ts   (127 routes)          |
|  Every route is a doorway: takes a request, calls the         |
|  right engine or service, returns JSON.                       |
+--------------------------------------------------------------+
  |
  |  calls
  v
+------------------------------+-------------------------------+
| CALCULATION ENGINES          | SERVICES + DATA FETCHERS      |
| src/lib/engine/ (237 files)  | src/lib/market-data/ (149)    |
| Pure math. No React, no DB.  | Fetch -> verify -> store.     |
| 226 engines registered in    | src/lib/*.ts services (31)    |
| registry.ts (v1.0.129)       | (portfolios, goals, ledgers)  |
+------------------------------+-------------------------------+
  |
  |  read / write (through Prisma: src/lib/db.ts)
  v
+--------------------------------------------------------------+
|  DATABASE:  db/custom.db   (SQLite, 100 models)              |
|  One file on your computer. Nothing leaves it.                |
+--------------------------------------------------------------+
```

### 2.2 Map B — The folder tree (what each folder is for)

```
CP INvest/  (project root = /home/z/my-project on this machine)
|
|-- src/app/               ONE page + 127 API routes (the doorways)
|-- src/components/        everything you SEE (112 terminal + 48 ui)
|-- src/lib/engine/        237 pure-math files (all the formulas)
|-- src/lib/market-data/   149 data fetchers (websites -> database)
|-- src/lib/*.ts           31 services (portfolio, goal, ledger, db...)
|-- src/lib/ai/            1 file: the AI gateway (any provider, 1 key)
|-- src/lib/code-links/    the app inspecting its own source code
|-- src/lib/research/      1 file: the daily research engine (18:45 IST)
|-- src/lib/reports/       1 file: PDF report generation
|-- src/lib/export/        1 file: PDF/Excel export helpers
|-- prisma/                schema.prisma (100 models) + seed.ts
|-- db/                    your data: custom.db (never ships)
|                          + schema-template.db (fresh-install seed)
|-- masters-data/          5 JSON books: the masters' rules (481 items)
|-- src-tauri/             the Windows desktop + Android shells (Tauri 2)
|-- scripts/               31 maintenance tools (zip, checks, importers)
|-- tests/                 455 test files + 6 e2e browser walks
|-- public/                logo.svg + robots.txt (+ release zip when built)
|-- .github/workflows/     the 2 Windows build pipelines (CI)
|-- AGENTS.md              the binding rulebook for AI agents (read first)
|-- README.md              dense AI-only app facts
|-- WIRING-MAP.md          machine-generated wiring archive (6 GEN blocks)
|-- API-KEYS.md            AI key guide (one key, any provider)
```

### 2.3 Map C — How one stock gets checked (7 simple steps)

1. You open a stock (click it in the screener, watchlist, or live market).
2. The page calls an API route (for example `/api/companies/[id]`).
3. The route calls the engines it needs — each engine is its own file.
4. Each engine reads the stock's stored facts from `db/custom.db`.
5. Each engine runs ONLY its own master's rules and gives its own score.
6. The Explanation Engine (`src/lib/engine/explain.ts`) turns every score into plain words.
7. The page shows scores + simple reasons, or an honest "no data yet" box.

### 2.4 Map D — How data comes into the app (fetch → verify → store)

```
  Public websites (57 known sources, see Part 4.6)
        |
        |  http.ts  (polite fetcher: waits its turn, circuit breaker)
        v
  A fetcher in src/lib/market-data/<source>.ts
        |
        |  parse the page/CSV/JSON into clean rows
        v
  verification-service.ts  (the honesty gate - Rule R9)
        |-- pass -> write into db/custom.db (main tables)
        |-- fail  -> write into VerificationLog table ONLY
        |           (bad data never reaches the main tables)
        v
  DataSourceFlag rows  (which source served which field, when,
                        so the app can say "fresh" or "stale" honestly)
```

### 2.5 Map E — What happens when the app starts (boot sequence)

```
1. src/instrumentation.ts  (runs once, first)
     |-- installs log policy (errors only) + console-error tap
     |-- waits 8 seconds
     +-- calls /api/boot-arms  (the starter button)
2. src/lib/boot-arms.ts  (arms all 39 scheduled lanes, 500ms apart)
     |-- continuous-sweep coordinator (the data refresher)
     |-- daily research engine (18:45 IST)
     |-- all tracker lanes (orders, insider, IPO, funds, ...)
     +-- all evening passes (21:00-22:30 IST)
3. src/app/api/*/route.ts handlers run on demand when the page asks.
```

### 2.6 Map F — The schedule (all 39 armed boot lanes)

Times are IST (Indian time). "Auto-fetch ON" = the master switch in the header must be on.

| # | Lane (what runs) | When | Where it lives |
|---|---|---|---|
| 1 | Continuous-sweep coordinator (fetch-until-current, then every 30 min) | 60s heartbeat | market-data/continuous-sweep-service.ts |
| 2 | AI config re-materialize (settings boot recovery) | boot | lib/app-settings.ts |
| 3 | Live-market warmup (tickertape+Yahoo+screener) | boot | market-data/universe.ts |
| 4 | Auto-import pilot (delta-driven deep re-reads) | continuous | market-data/live-import.ts |
| 5 | Daily research engine (whole-universe pass) | 18:45 daily | research/daily-engine.ts |
| 6 | Order tracker sweeps | 09:30 + 19:30 daily | market-data/order-tracker.ts |
| 7 | IPO tracker sweep | 20:00 daily | market-data/ipo-tracker.ts |
| 8 | Mutual-fund engine (AMFI import + deep sweep) | 20:30 daily | market-data/mutual-fund-tracker.ts |
| 9 | Price-history backfill pilot (Yahoo daily closes) | continuous | market-data/price-backfill.ts |
| 10 | Deep-history pilot (Yahoo annual statements) | continuous | market-data/deep-history.ts |
| 11 | NAV-backfill engine (MFAPI) | every 20 min | market-data/mf-nav-backfill.ts |
| 12 | Self-heal engine | every 30 min | market-data/self-heal-service.ts |
| 13 | App-improvement engine | hourly | market-data/app-improvement-service.ts |
| 14 | Daily alert digest | after 18:45 pass | market-data/alert-digest-service.ts |
| 15 | Peer-benchmark weekly history | Mon 20:00 | market-data/peer-benchmark-history-service.ts |
| 16 | PIT universe freeze (honest backtests) | Mon 20:30 | market-data/pit-freeze.ts |
| 17 | Sector-valuation medians | boot +2 min one-shot | market-data/sector-valuation-service.ts |
| 18 | Engine-refresh pass (predictions, risk, technicals, exits) | 21:00 daily | market-data/engine-refresh-service.ts |
| 19 | Monte-Carlo outcome pass | 21:30 daily | market-data/monte-carlo-outcome-service.ts |
| 20 | Fund scenario outcomes (regime MC) | 21:30 daily | market-data/fund-scenario-service.ts |
| 21 | Portfolio outcome snapshots (copula MC) | 21:45 daily | market-data/portfolio-outcome-service.ts |
| 22 | Segment results (Trendlyne) | Mon 21:15 | market-data/segment-results.ts |
| 23 | Index membership (NSE constituents) | Tue 21:00 | market-data/index-membership.ts |
| 24 | Bulk/block deal registers | 20:15 daily + 4h catch-up | market-data/bulk-block-deals.ts |
| 25 | Rating actions (Trendlyne) | Mon 21:00 | market-data/rating-actions.ts |
| 26 | Capex projects scan | 20:45 daily | market-data/capex-projects.ts |
| 27 | Subsidiary financials (AI extraction) | Sun 21:15 | market-data/subsidiary-financials.ts |
| 28 | Buyback completion catch-up | boot +3 min | market-data/corporate-actions-tracker.ts |
| 29 | Master-evidence loop (IC spreads) | 22:00 daily | market-data/master-evidence-store.ts |
| 30 | Walk-forward learn ritual | monthly 1st, 22:30 | market-data/walk-forward-learn-scheduler.ts |
| 31 | Promoter-pledge sweep | Mon 21:30 | market-data/promoter-pledge.ts |
| 32 | WAL checkpoint (SQLite housekeeping) | 02:30 daily | market-data/wal-checkpoint.ts |
| 33 | Fund-manager tracker (join/exit diff) | 21:05 daily | market-data/fund-manager-tracker.ts |
| 34 | Index-rebalance tracker (membership diff) | Mon 20:40 | market-data/index-rebalance-tracker.ts |
| 35 | Concall transcripts (AI extraction) | 21:15 daily | market-data/concall-transcripts.ts |
| 36 | Regulator leading indicators | Mon 21:40 | market-data/regulator-data.ts |
| 37 | Legal proceedings (NCLT/NCLAT + SAT) | Mon 21:50 | market-data/legal-proceedings.ts |
| 38 | SEBI orders | Mon 22:10 | market-data/sebi-orders.ts |
| 39 | Official-series weekly slot (NPCI/TRAI/SIAM/CEA/IMD/AMFI/short-selling) | Wed 21:35 | market-data/official-series-scheduler.ts |

---

## PART 3 — EVERY FILE, ONE LINE EACH (the complete inventory)

> Reading rule: every table lists `file` → `what it does` in plain words. Paths are relative to the project root (`/home/z/my-project`). Descriptions were derived by reading each file's actual code.

### 3.1 Root files (configs + docs)

| File | What it is |
|---|---|
| `.env` | One line: `DATABASE_URL=file:../db/custom.db` (SQLite; relative to `prisma/` folder = `db/custom.db`) |
| `package.json` | App name `cp-invest` v1.1.48; scripts: `dev` (port 3000), `build` (standalone), `start`, `test` (3 groups), `db:*` (Prisma), `e2e`, `desktop:*` (Tauri) |
| `bun.lock` | Pinned dependency lockfile (bun) |
| `bunfig.toml` | Bun test config: preload `tests/preload.ts`, test root `./tests` |
| `next.config.ts` | `output: "standalone"`, typescript errors NOT ignored, strict React mode, dev origins allowed |
| `tsconfig.json` | Strict TypeScript, `@/*` → `./src/*`, excludes `skills`/`.zip-staging`/`.ui-review`/`backups`/`upload` |
| `eslint.config.mjs` | Flat ESLint: next core-web-vitals + TS presets; `no-explicit-any` error; `no-non-null-assertion` OFF (policed instead by assertion-watch) |
| `postcss.config.mjs` | Tailwind v4 postcss plugin only |
| `components.json` | shadcn/ui: new-york style, CSS variables, lucide icons, aliases `@/components`, `@/lib` |
| `playwright.config.ts` | E2e: testDir `tests/e2e`, globalSetup seeder, baseURL 4173, managed `bun run start` webServer |
| `rust-toolchain.toml` | Pins Rust `stable` for the Tauri build |
| `Caddyfile` | The gateway proxy (this sandbox): `:81` → forwards to localhost:3000, with `XTransformPort` query support |
| `assertion-baseline.json` | The `!` non-null assertion count pin (1643) — the ratchet may only shrink |
| `coverage-baseline.json` | Coverage-gate exemption list: 472 thin route files exempt from the 80% floor |
| `AGENTS.md` | THE BINDING RULEBOOK for agents (read it before any change — see Part 5.9) |
| `README.md` | Dense AI-only app facts: commands, desktop build, AI layer, runtime behavior |
| `WIRING-MAP.md` | Machine-generated wiring archive (6 GEN blocks: summary, routes, untested, orphans, models, sources) — regenerate with `bun scripts/regen-wiring-map.ts`, never hand-edit GEN blocks |
| `API-KEYS.md` | The AI-key philosophy: max one key, all market data keyless, 12 provider presets |
| `PROJECT-STRUCTURE.md` | THIS file — the complete map |
| `.gitignore` | Ignores node_modules, `.next`, live DBs (only `db/schema-template.db` ships), logs, `.z-ai-config`, `log/`, `db/port-memory.json` |
| `dev.log` / `server.log` | Tee'd output of `bun run dev` / `bun run start` (gitignored) |

### 3.2 `src/app/` — the one page + 127 API doorways

| File | What it is |
|---|---|
| `src/app/layout.tsx` | Root layout: Geist fonts, page metadata ("CP INvest — Indian Long-Term Equity Research"), next-themes ThemeProvider (class, system), Sonner toaster |
| `src/app/page.tsx` | THE ONE PAGE (~950 lines, "use client"): lazy-loads all 23 views, hash routing (`#/screener`, `#/stock/TICKER`, `#/company/ID`), fetches `/api/meta` + `/api/companies` + `/api/research`, holds screener/detail/live-sync state, mounts `AppShell` |
| `src/app/error.tsx` | Route error boundary: reports to `/api/app-logs`, terminal-styled card, "Reload view" |
| `src/app/global-error.tsx` | Root error boundary (own `<html>`): same reporting, full-page reload, "no data was touched" |
| `src/app/globals.css` | Tailwind v4 + `tw-animate-css`; `.dark` class theme; shadcn tokens + a custom "terminal" surface ramp (`term-*`), 10–30px type scale, 4px grid; WCAG-documented light/dark values |

**The 127 API routes** (`src/app/api/<path>/route.ts`). Convention: every handler wraps errors into `{ ok: false, error }`; `force-dynamic` unless noted; admin-gated routes need header `x-admin-token` = env `CP_INVEST_ADMIN_TOKEN`.

| Route | Methods | What it does |
|---|---|---|
| `/api` | GET | Hello-world health stub (the only other route file besides the 126 below) |
| `/api/alert-digest` | GET, POST | Reads the stored daily briefing; POST "generate" rebuilds it |
| `/api/alerts` | GET, POST | Alert feed counts; POST marks read and optionally re-evaluates |
| `/api/analyst-consensus` | GET | Latest analyst-estimate snapshot per ticker + SUE surprise math |
| `/api/announcements` | GET | Paginated, filterable company announcements with category counts |
| `/api/app-improvement` | GET, POST | Self-improvement suggestions; dismiss/restore; admin-gated manual pass |
| `/api/app-logs` | GET, POST | Tails app.log/terminal.log; POST records client JS errors |
| `/api/backtest` | GET | Coffee Can / quality backtests (5/7/10y) + deflated Sharpe, PBO, trials ledger |
| `/api/backup` | GET, POST, PUT, DELETE | Admin-gated backup list/create/delete + custom backup location |
| `/api/backup/restore` | POST | Admin-gated restore: table-by-table merge from uploaded SQLite backup |
| `/api/best-stocks` | GET, POST | Best-stocks lists (Coffee Can, defensive, goal-fit); POST persists invest ledger |
| `/api/boot-arms` | GET | Arms all 39 boot schedulers, idempotent |
| `/api/brain` | GET | The "Brain" summary card + brain-trail recap |
| `/api/code-links` | GET | Codebase import-graph index: search, file/symbol detail, optional refresh |
| `/api/companies` | GET | Simple stored-company list |
| `/api/companies/[id]` | GET | Full stock-detail analytics bundle for one company |
| `/api/compare` | POST | Side-by-side comparison (2–5 companies) with portfolio math, rebalancing bonus |
| `/api/composite-fit` | GET, POST | Composite weight-fit study; admin-gated apply of promoted multipliers |
| `/api/compounder-lab` | GET | Auto-fills compounder-lab inputs (CAGRs, PE, yield) for a ticker |
| `/api/concall-transcripts` | GET, POST | Concall transcript tracker; POST kicks background sweep |
| `/api/corporate-actions` | GET, POST | Corporate-action tracker + backfill state; POST triggers sweep |
| `/api/corporate-intel` | GET | Aggregated intel: segments, capex, subsidiaries, deals, ratings, F&O, SLB, PCR |
| `/api/credit-rating` | GET, POST | Credit-rating history; POST fetches latest action (search + AI) |
| `/api/custom-screen` | GET, POST | Custom-screen metrics; POST validates + runs the rule-tree screen |
| `/api/data-actions` | GET, POST | FETCH-ALL / DELETE-ALL status; POST admin-gated (delete needs confirm word) |
| `/api/data-freshness` | GET | Per-source freshness, completeness, failures, evictions |
| `/api/data-sources` | GET | 57-source directory with active counts + priority view |
| `/api/debug-memory` | GET | Node memory usage + market-data cache stats |
| `/api/decision-journal` | GET, POST, PATCH | Decision journal entries; log decisions; PATCH grades outcomes |
| `/api/deep-research` | GET, POST | Cached AI deep-research (202 when absent); POST triggers fresh pass |
| `/api/engines` | GET | The engine registry (only `force-static` route) |
| `/api/estimates` | GET | Analyst-estimate history (targets, EPS, revisions) per ticker |
| `/api/event-impact` | GET | Price impact of orders/insider trades/corp actions vs benchmark |
| `/api/exit-signals` | GET, POST | Exit signals for holdings + watchlist; POST refreshes dossiers |
| `/api/explain` | GET | Plain-English explanations of score/swing/exit/invest signals |
| `/api/factor-exposure` | GET | Top-scored stocks enriched with benchmark-relative momentum |
| `/api/factor-math` | GET | Granger tests of 17 macro series vs market (30-min cache) |
| `/api/feature-drift` | GET | PSI + CUSUM drift detection over prediction drivers |
| `/api/fpi-sector-flows` | GET, POST | FPI sector flow rows + prior-day context; POST sweeps |
| `/api/fund-managers` | GET, POST | Fund-manager join/leave events; POST background diff sweep |
| `/api/fund-overlap` | GET | Pair / multi / portfolio holding-overlap math |
| `/api/fund-positions` | GET, POST | Fund ledger summary + sales; POST "buy" records a lot |
| `/api/fund-positions/[id]` | DELETE | Archives a fund position (history never erased) |
| `/api/fund-positions/[id]/sell` | POST | Records FIFO fund redemption with fees + STCG/LTCG label |
| `/api/fund-switch` | POST | Fund-switch math: exit load, expense delta, LTCG headroom |
| `/api/fund-tools` | GET, POST | POST fetches fund terms (exit load); GET persistence matrix |
| `/api/goal` | GET, POST, PUT | Sankalp goal state/history/change log; PUT updates profile with reason |
| `/api/google-trends` | GET, POST | India trending-searches days; POST syncs the free RSS feed |
| `/api/grade-thresholds` | GET | Evidence panel for the 85/70/55/40 grade ladder |
| `/api/groww` | GET | Live Groww-sourced profile read (local fallback) |
| `/api/history-retention` | GET, POST | Stored-history row counts; admin-gated manual deletion |
| `/api/holdings/[id]` | PATCH, DELETE | Update holding fields; DELETE archives (never erases) |
| `/api/holdings/[id]/sell` | GET, POST | GET previews FIFO sale fragments; POST records sale with P&L + tax label |
| `/api/holdings/[id]/thesis-review` | GET, POST | Saved thesis reviews; POST builds + saves a fresh review |
| `/api/index-rebalances` | GET, POST | Index add/remove events; POST background diff sweep |
| `/api/insider` | GET, POST | Insider (SAST) trades with quality grades; POST sweeps |
| `/api/ipo` | GET, POST | IPO tracker feed + stats; POST sweeps |
| `/api/kalman-beta` | GET | Kalman time-varying beta vs NIFTY 50 (10-min cache) |
| `/api/legal-proceedings` | GET | Stored IBBI/SAT legal rows mentioning a ticker |
| `/api/lender-metrics` | GET, POST | Bank lender metrics history; POST one ticker or polite wave sweep |
| `/api/live/analysis` | GET | Live-imports statements then runs the full analytics engine |
| `/api/live/balance-sheet-backfill` | GET, POST | Backfills null CA/CL/inventory from Yahoo, batched |
| `/api/live/deep-history` | GET, POST | Deep-history import status; POST extends a ticker batch |
| `/api/live/price-history` | GET, POST | Price-backfill status; POST backfills closes for a batch |
| `/api/live/stock` | GET | Live stock dossier (quote, valuation, technicals), degrades to stored |
| `/api/live/sync` | GET, POST | Sync status; POST starts live import (force/expand) |
| `/api/live/universe` | GET | Filterable live stock+ETF universe with quotes + movers |
| `/api/logs-clear` | GET, POST | GET shows confirm word; POST admin-gated wipe of ALL logs |
| `/api/logs-export` | GET | Exports errors/repair-targets/improvements as one JSON bundle |
| `/api/math-audit` | GET | Runs the formula self-test audit across every engine |
| `/api/meta` | GET | App metadata: sectors, universe stats, sync status, source hierarchy |
| `/api/meta-edge` | GET | Measured prediction edge vs benchmark, Wilson CI (30-min cache) |
| `/api/methodology` | GET | Full methodology text: rules, goal-math kernel, freezes, formulas |
| `/api/monthly-review` | GET | Monthly ritual: persisted first-wins diary (predictions, goal, evidence) |
| `/api/momentum` | GET | Momentum score for one ticker from stored closes |
| `/api/mutual-funds` | GET, POST | Fund list + filters + universe changes; POST sweeps (AMFI/deep/fund/both) |
| `/api/mutual-funds/[id]` | GET, POST | Fund detail + holdings slices; POST sweeps that fund |
| `/api/mutual-funds/[id]/risk-metrics` | GET | Fund risk metrics (vol, Sharpe, Sortino, alpha/beta); 1h cache |
| `/api/mutual-funds/[id]/scenarios` | GET | Stored scenario-outcome reads for one fund |
| `/api/mutual-funds/best` | GET | Best funds per category from deep-tier analyzed funds |
| `/api/mutual-funds/nav-backfill` | GET, POST | NAV history backfill status; POST runs a bounded batch |
| `/api/nl-screener` | POST | LLM converts natural-language screen to filters (regex fallback), runs it |
| `/api/open-external` | POST | SSRF-guarded open of a URL in the OS browser (blocks private hosts) |
| `/api/orders` | GET, POST | Order-win tracker feed; POST sweeps |
| `/api/orders/impact` | GET | Revenue-impact estimate of one order win |
| `/api/overview` | GET | Portfolio overview: sectors, top holdings, earnings, cash |
| `/api/pairs` | GET | Engle–Granger cointegration pair scan over top-120 (15-min memo) |
| `/api/peer-benchmark` | GET | Sector-peer benchmark percentile for a ticker (30-min cache) |
| `/api/peer-benchmark/history` | GET, POST | Weekly peer-benchmark history; POST runs the weekly pass |
| `/api/portfolios` | GET, POST | Portfolio list + sales ledger; POST creates a portfolio |
| `/api/portfolios/[id]` | GET, PATCH, DELETE | Get/update/delete portfolio (DELETE needs confirm "DELETE") |
| `/api/portfolios/[id]/holdings` | POST | Adds a holding (thesis ≥ 20 chars enforced) |
| `/api/portfolios/import` | POST | Imports broker CSV holdings (Zerodha etc., 1 MB cap) |
| `/api/position-sizing` | GET | Position bands by conviction, inverse-vol sizing, overlap warnings |
| `/api/prediction` | GET, POST | Forward predictions (ensembles, conformal bands, drivers); POST saves what-ifs |
| `/api/prediction-accuracy` | GET, POST | Accuracy ledger: hit rates, calibration, MZ/DM/SPRT; POST learn actions |
| `/api/rbi-official` | GET, POST | Cross-checks RBI/CCIL official rates; POST sweeps |
| `/api/rebuild` | GET, POST | Analytics rebuild status; admin-gated rebuild with confirm word |
| `/api/regime-3state` | GET | 3-state HMM regime fit on NIFTY closes (30-min cache) |
| `/api/regime-snapshot` | GET | Regime snapshot: VIX percentile, breadth, delivery, flows, deploy plan |
| `/api/regulator-data` | GET, POST | NPCI/AMFI/IMD/CEA/PPAC/TRAI metrics; POST sweeps |
| `/api/replay` | GET | Point-in-time Coffee Can replay for a chosen fiscal year |
| `/api/reports` | GET, POST | Lists/downloads generated PDFs; POST background regeneration (1h limit) |
| `/api/research` | GET | Daily research engine: status, rows, sectors, single company |
| `/api/risk` | GET | Per-ticker risk analytics vs benchmark (lazy price backfill) |
| `/api/risk/portfolio` | GET | Portfolio risk: concentration, VaR/CVaR, drawdown, tax harvest (5-min memo) |
| `/api/score-evidence` | GET, POST | Score-vs-realized-return evidence spreads; POST "learn" |
| `/api/score-history` | GET | Score snapshots, trends, deltas, sparklines, changelog |
| `/api/scoring-v2` | GET | V2 scoring: sector-relative, momentum, ensemble, risk overlay |
| `/api/screen` | GET, POST | Whole-market screener; POST applies sanitized filters |
| `/api/sector-valuation` | GET | Median FY-end P/E, P/B by sector (lazy compute + store) |
| `/api/self-heal` | GET, POST | Self-heal problems/repairs; admin-gated manual pass |
| `/api/sentiment` | GET, POST | Stored announcement-sentiment per ticker; POST rescores |
| `/api/settings` | GET, POST | AI config, auto-fetch toggle, storage, tour; POST admin-gated actions |
| `/api/shareholder-yield` | GET | Dividend + buyback − dilution shareholder yield math |
| `/api/shareholding` | GET, POST | Shareholding-pattern history; POST fetches from screener.in |
| `/api/short-interest` | GET, POST | NSE short-selling disclosures; POST syncs last 3 days |
| `/api/signals/ledger` | GET, POST | Append-only signal ledger stats (MFE/MAE vs TRI); POST grades outcomes |
| `/api/stock-context` | GET | Analyst revisions, surveillance flags, current regime for a ticker |
| `/api/survival` | GET | Survival math: drawdown ladder, constitution trim, allocation, taxes |
| `/api/system-health` | GET | Source health, verification stats, DB size, backups, open circuits |
| `/api/system-logs` | GET | Read-only tail of the dev server's dev.log |
| `/api/truth-archive` | GET | Era label, PIT attrition, delisted-scrips ledger |
| `/api/valuation/dcf` | POST | 3-scenario DCF bundle (bear/base/bull) with input overrides |
| `/api/verification` | GET | Data-verification coverage statistics |
| `/api/walk-forward` | GET, POST | Walk-forward status; POST idempotent month reconstruction |
| `/api/watchlist` | GET, POST, DELETE | Watchlist rows (stocks + funds); add/update/remove |

### 3.3 `src/components/terminal/` — 112 files (everything you see)

The 23 views (`View` union in `app-shell.tsx`): `overview · live · liveStock · research · events · orders · insider · ipo · corpIntel · funds · backtest · predictions · watch · screener · signals · detail · best · compare · lab · planner · sankalp · portfolio · health`.
Sidebar groups: **Overview** (Overview) · **My Terminal** (Sankalp, Watchlist, Portfolio, Daily Research) · **Market** (Live Market, Events) · **Stocks** (Screener, Signals, Best Stocks, Compare, Compounder Lab, Backtest Lab, Predictions) · **Funds & Planning** (Mutual Funds, Planner) · **Trackers** (Order Tracker, Insider Trades, Corporate Intel, IPO Tracker) · **System** (System Health). `liveStock`/`detail` open by clicking a company, not from the nav.

| File | Type | What it is / APIs it fetches |
|---|---|---|
| `app-shell.tsx` | SHARED | The frame: grouped sidebar nav, topbar, theme toggle, view switching; defines the `View` union |
| `alerts-bell.tsx` | SHARED | Header bell, severity-colored alerts + browser notifications — `/api/alerts` |
| `analyst-consensus-card.tsx` | PANEL | Analyst targets, recommendations, EPS-revision surprises — `/api/analyst-consensus` |
| `announcements-view.tsx` | PANEL | Sortable category-filtered announcements feed — `/api/announcements` |
| `app-log-panel.tsx` | PANEL | Boot info + app/terminal log viewer + clear-logs — `/api/app-logs`, `/api/logs-clear` |
| `auto-fetch-toggle.tsx` | SHARED | Header master toggle for background sweeps — `/api/settings` |
| `backtest-lab-view.tsx` | VIEW | Strategy backtests on 5/7/10-year windows — `/api/backtest` |
| `best-funds-panel.tsx` | PANEL | "Best funds" podium from deep-studied universe — `/api/mutual-funds/best` |
| `best-stocks-view.tsx` | VIEW | Engine's top picks per sector with "why" drilldown — `/api/best-stocks`, `/api/companies/{id}` |
| `charts.tsx` | SHARED | Recharts wrappers: revenue/profit, returns, cashflow, balance sheet, donut |
| `code-links-panel.tsx` | PANEL | Codebase import-graph browser — `/api/code-links` |
| `coffee-can-panel.tsx` | PANEL | Coffee Can verdict with per-year pass/fail grid |
| `compare-view.tsx` | VIEW | Compare companies side-by-side — `/api/compare` |
| `compounder-lab-view.tsx` | VIEW | 10-year compounding scenario lab — `/api/compounder-lab` |
| `corporate-actions-view.tsx` | PANEL | Dividends/splits/buybacks table with filters — `/api/corporate-actions` |
| `corporate-intel-view.tsx` | VIEW | Six read-only panels (segments, capex, subsidiaries, deals, ratings, F&O) — `/api/corporate-intel` |
| `credit-rating-card.tsx` | PANEL | Latest credit rating + action history — `/api/credit-rating` |
| `csv-import-dialog.tsx` | PANEL | Broker CSV import dialog — `/api/portfolios/import` |
| `daily-briefing-panel.tsx` | PANEL | Stored daily alert digest + regenerate — `/api/alert-digest` |
| `daily-research-view.tsx` | VIEW | Daily 18:45 research pass: movers, rows, run/queue — `/api/research` |
| `dcf-studio.tsx` | PANEL | Editable bear/base/bull DCF calculator — `/api/valuation/dcf` |
| `deep-research-dialog.tsx` | PANEL | AI deep-research dossier runner — `/api/deep-research` |
| `dossier-extras.tsx` | SHARED | Dossier header strips (II-score sparkline, Groww, PEAD, context) — `/api/score-history`, `/api/groww`, `/api/stock-context` |
| `event-study-card.tsx` | PANEL | Event-day price-impact study chart — `/api/event-impact` |
| `events-view.tsx` | VIEW | Tabs: announcements, corporate actions, rebalances, regulator radar |
| `explain-section.tsx` | PANEL | Plain-English verdict explanation — `/api/explain` |
| `export-buttons.tsx` | SHARED | PDF/Excel export buttons with toast feedback |
| `external-link-handler.tsx` | HELPER | Global click interceptor: external links → OS browser — `/api/open-external` |
| `factor-scores-panel.tsx` | PANEL | Collapsible dividend/promoter factor score cards |
| `first-run-tour.tsx` | SHARED | 5-step spotlight onboarding tour — `/api/settings` |
| `freshness-strip.tsx` | SHARED | Per-source freshness chips + sweep mode — `/api/data-freshness`, `/api/settings` |
| `growth-potential-panel.tsx` | PANEL | Evidence-weighted growth score with auditable factors |
| `insider-trades-view.tsx` | VIEW | Promoter/insider trades feed with filters — `/api/insider` |
| `investor-rules-panel.tsx` | PANEL | Lynch/Mukherjea/Greenblatt rule checks + master-score history — `/api/score-history`, `/api/peer-benchmark` |
| `ipo-view.tsx` | VIEW | IPO tracker from announcement to listing — `/api/ipo` |
| `lazy-boundary.tsx` | SHARED | Suspense + error-boundary wrapper for lazy views |
| `legal-proceedings-card.tsx` | PANEL | NCLT/NCLAT legal proceedings list — `/api/legal-proceedings` |
| `lender-metrics-card.tsx` | PANEL | Bank/NBFC lender health metrics — `/api/lender-metrics` |
| `live-market-view.tsx` | VIEW | Live prices for the whole universe — `/api/live/universe` |
| `live-price-chart.tsx` | SHARED | Lightweight SVG area chart with hover crosshair |
| `live-stock-view.tsx` | VIEW | Single live stock page: chart, ranges, engine reads — `/api/live/stock`, `/api/live/analysis`, `/api/risk` |
| `logs-download-button.tsx` | SHARED | Downloads error/repair/improvement log bundles — `/api/logs-export` |
| `methodology-panel.tsx` | PANEL | Collapsible methodology doc — `/api/methodology`, `/api/meta`, `/api/engines`, `/api/grade-thresholds`, `/api/math-audit`, `/api/composite-fit` |
| `momentum-card.tsx` | PANEL | Classic 12−1 momentum score card with breakdown |
| `momentum-section.tsx` | PANEL | Self-fetching momentum section — `/api/momentum` |
| `motion-bits.tsx` | SHARED | Framer-motion primitives: transitions, fade, pulse, flash |
| `mutual-fund-view-helpers.ts` | HELPER | Fund formatting helpers, sort keys, tone maps |
| `mutual-fund-view-sections.tsx` | PANEL | Fund detail drawer, compare table, overlap matrix, purchase dialog, my positions, source map — `/api/mutual-funds/{id}`, `/api/mutual-funds`, `/api/fund-positions`, `/api/fund-positions/{id}`, `/api/fund-overlap`, `/api/fund-tools`, `/api/fund-switch` |
| `mutual-fund-view-types.ts` | HELPER | Types for fund rows, detail, list responses |
| `mutual-fund-view.tsx` | VIEW | All funds ranked with filters, pagination, NAV backfill — `/api/mutual-funds` |
| `nl-screener-view.tsx` | PANEL | "Ask in English" screener tab — `/api/nl-screener` |
| `order-book-panel.tsx` | PANEL | Order book vs company size ratios with formulas |
| `order-tracking-view.tsx` | VIEW | Big order wins with impact study + timeline — `/api/orders`, `/api/orders/impact`, `/api/event-impact` |
| `overview-view.tsx` | VIEW | Dashboard: money, goal, exit signals, regime, risk, brain — `/api/overview`, `/api/goal`, `/api/exit-signals`, `/api/regime-snapshot`, `/api/brain`, `/api/risk/portfolio`, `/api/signals/ledger` |
| `panel-bits.tsx` | SHARED | Date formatter + shared error/empty panel notes |
| `part2-panels.tsx` | PANEL | Valuation suite: relative valuation, MoS, value ladder, reverse DCF, decomposition, final report |
| `planner-view.tsx` | VIEW | SIP, goal, what-if calculators (client-side math) |
| `portfolio-value-strip.tsx` | PANEL | Portfolio tiles: value, invested, P&L, drawdown — `/api/overview`, `/api/goal`, `/api/risk/portfolio` |
| `portfolio-view-helpers.ts` | HELPER | Holding sort keys, status/tone maps, sizing-cap badges |
| `portfolio-view-sections.tsx` | PANEL | Sizing card, decision journal, add/sell/edit modals, sales ledger, sleeve summary — `/api/portfolios`, `/api/portfolios/{id}/holdings`, `/api/holdings/{id}`, `/api/holdings/{id}/sell`, `/api/holdings/{id}/thesis-review`, `/api/position-sizing`, `/api/decision-journal`, `/api/survival` |
| `portfolio-view-types.ts` | HELPER | Holdings, portfolios, sizing, journal, sell-preview types |
| `portfolio-view.tsx` | VIEW | Portfolios with holdings, theses, exit signals — `/api/portfolios`, `/api/holdings/{id}`, `/api/exit-signals` |
| `position-sizer-card.tsx` | PANEL | Position-size calculator — `/api/kalman-beta` |
| `prediction-accuracy-helpers.ts` | HELPER | Formatters, chip/tone maps, coin-band notes |
| `prediction-accuracy-panel.tsx` | PANEL | Prediction scoreboard composer — `/api/prediction-accuracy`, `/api/score-evidence` |
| `prediction-accuracy-sections.tsx` | PANEL | Live calls, method league, calibration, honesty audits — `/api/walk-forward` |
| `prediction-accuracy-types.ts` | HELPER | Types for accuracy ledger, league, evidence |
| `prediction-dialog-helpers.ts` | HELPER | Prediction-dialog formatters, tone maps |
| `prediction-dialog-sections.tsx` | PANEL | Band chart, month table, what-you-get, tripwires |
| `prediction-dialog-types.ts` | HELPER | Prediction response, distribution, long-horizon types |
| `prediction-dialog.tsx` | PANEL | 12-month bands vs long horizon; decision logging; fund projections — `/api/prediction`, `/api/decision-journal` |
| `predictions-view.tsx` | VIEW | Every stored prediction vs reality; engine cards — `/api/engines`, `/api/prediction-accuracy` |
| `ranker-panels.tsx` | PANEL | Valuation-stage, ranker, thesis-breakers, compounding-test panels |
| `red-flags-panel.tsx` | PANEL | Accounting/governance red flags sorted by severity |
| `rule-builder-view.tsx` | PANEL | Advanced AND/OR rule-tree screen builder — `/api/custom-screen` |
| `rule-engine-panel.tsx` | PANEL | Rule-engine pass/fail summary with verdict chips |
| `sankalp-view-helpers.ts` | HELPER | Goal formatters, alert copy, constitution parsing |
| `sankalp-view-sections.tsx` | PANEL | Brain card, exit signals, regime, survival math, glide path — `/api/brain`, `/api/exit-signals`, `/api/meta-edge`, `/api/regime-3state` |
| `sankalp-view-types.ts` | HELPER | Goal, regime, survival, truth-archive, diary types |
| `sankalp-view.tsx` | VIEW | Personal goal plan: corpus ladder, glide path, truth pack — `/api/goal`, `/api/monthly-review`, `/api/regime-snapshot`, `/api/survival`, `/api/truth-archive` |
| `scenario-panel.tsx` | PANEL | Editable 3M/6M price scenarios (EPS × P/E) |
| `scorecard.tsx` | PANEL | Generic 0–100 score display with breakdown + confidence |
| `screener-view.tsx` | VIEW | Filter the whole market by numbers — `/api/sector-valuation` (+ screen logic lifted from page state) |
| `sector-benchmark-panel.tsx` | PANEL | Peer benchmark metrics + history chart — `/api/peer-benchmark`, `/api/peer-benchmark/history` |
| `sentiment-card.tsx` | PANEL | News sentiment read for a ticker — `/api/sentiment` |
| `settings-button.tsx` | SHARED | Header button lazy-loading the settings dialog |
| `settings-dialog-helpers.ts` | HELPER | Provider presets, data-source directory, labels |
| `settings-dialog-sections.tsx` | PANEL | Settings tabs: key guide, auto-fetch, retention, websites, health, improve — `/api/data-sources`, `/api/math-audit`, `/api/verification` |
| `settings-dialog-types.ts` | HELPER | Re-exported settings payload/health/retention types |
| `settings-dialog.tsx` | PANEL | App settings modal: AI key, data actions, backups, rebuild, self-heal — `/api/settings`, `/api/data-actions`, `/api/backup`, `/api/backup/restore`, `/api/live/price-history`, `/api/live/deep-history`, `/api/mutual-funds/nav-backfill`, `/api/rebuild`, `/api/self-heal`, `/api/math-audit`, `/api/verification`, `/api/history-retention`, `/api/app-improvement` |
| `shareholder-yield-card.tsx` | PANEL | Net shareholder yield: dividends + buybacks − dilution |
| `shareholder-yield-section.tsx` | PANEL | Self-fetching shareholder-yield wrapper — `/api/shareholder-yield` |
| `shareholding-card.tsx` | PANEL | Shareholding pattern (promoter, FII/DII, pledge) — `/api/shareholding` |
| `signals-view.tsx` | VIEW | Every strategy's reads + ledger tab — `/api/brain`, `/api/exit-signals`, `/api/position-sizing`, `/api/signals/ledger` |
| `stock-card.tsx` | PANEL | Final one-screen stock verdict card |
| `stock-detail-view-helpers.ts` | HELPER | Dossier section nav list, labels, tones |
| `stock-detail-view-sections.tsx` | PANEL | Dossier section wrapper, technical/risk panel, estimate history — `/api/risk`, `/api/estimates` |
| `stock-detail-view-types.ts` | HELPER | Analyst estimate-history types |
| `stock-detail-view.tsx` | VIEW | Full ~37-section company dossier with sticky nav |
| `strategy-metrics-panel.tsx` | PANEL | Live vs backtested vs corpus strategy metrics — `/api/signals/ledger`, `/api/backtest`, `/api/truth-archive` |
| `system-health-view.tsx` | VIEW | Source runtime health, walk-forward, math audit, logs — `/api/system-health`, `/api/walk-forward`, `/api/math-audit`, `/api/system-logs` |
| `terminal-table.tsx` | SHARED | Generic sortable paginated expandable table with loading/error/empty states |
| `time-machine-panel.tsx` | PANEL | Replay the screener as of a past fiscal year — `/api/replay` |
| `ui-bits.tsx` | SHARED | Terminal UI atoms: SectionCard, Stat, Badge, filter inputs — `/api/exit-signals` |
| `valuation-panel.tsx` | PANEL | Valuation multiples vs sector medians, intrinsic value, MoS |
| `view-header.tsx` | SHARED | Page header with plain-English line + help popover |
| `watchlist-view.tsx` | VIEW | Starred stocks and funds + exit signals + reports shelf — `/api/watchlist`, `/api/deep-research`, `/api/reports` |
| `wave-a-panels.tsx` | PANEL | Concalls, fund-manager timeline, index rebalances, regulator radar, trends, short interest, pairs, factor math — `/api/concall-transcripts`, `/api/fund-managers`, `/api/index-rebalances`, `/api/regulator-data`, `/api/google-trends`, `/api/short-interest`, `/api/pairs`, `/api/factor-math` |
| `wave-b-panels.tsx` | PANEL | Factor-exposure X-ray + feature-drift monitor — `/api/factor-exposure`, `/api/feature-drift` |
| `wave-e-panels.tsx` | PANEL | FPI sector flows + RBI official crosscheck — `/api/fpi-sector-flows`, `/api/rbi-official` |
| `wave-f-panels.tsx` | PANEL | Scoring-v2 readout — `/api/scoring-v2` |
| `yearly-table.tsx` | PANEL | Fiscal-year-by-year metrics table for one company |

Naming convention: big pieces are split into `<name>-view.tsx` (the view) + `<name>-view-sections.tsx` (panels inside it) + `<name>-view-types.ts` + `<name>-view-helpers.ts` (portfolio, sankalp, mutual-fund, stock-detail, prediction-*, settings-dialog all follow this).

### 3.4 `src/components/ui/` — 10 actively-used shadcn building blocks

`collapsible.tsx, dialog.tsx, dropdown-menu.tsx, input.tsx, label.tsx, popover.tsx, sheet.tsx, sonner.tsx, switch.tsx, tabs.tsx`

Only the blocks the terminal actually imports ship here; the rest of the stock shadcn set was removed in the v1.1.50 dead-code sweep (never referenced — the terminal's own atoms live in `ui-bits.tsx`/`panel-bits.tsx` and toasts run on `sonner` via `layout.tsx`).

### 3.5 `src/lib/` root — 31 service files (the glue)

| File | What it does |
|---|---|
| `db.ts` | THE database client: Prisma singleton on globalThis; normalizes `file:` URL; enables WAL with 6 retries + backoff |
| `db-bootstrap.ts` | Creates the SQLite file when missing: copies `db/schema-template.db`, or runs local `prisma db push` |
| `paths.ts` | Resolves runtime dirs: db dir, `logs/`, `backups/` (all beside the DB) + `ensureDir` |
| `admin-gate.ts` | Constant-time `x-admin-token` check vs `CP_INVEST_ADMIN_TOKEN` env |
| `api-helpers.ts` | Bounded body readers (JSON/text/bytes), sweep-POST helpers, fund-ID resolver — shared by all routes |
| `analytics-service.ts` | LRU-cached core: builds StockDetail bundles, company analytics, screener rows from the DB — feeds nearly every view |
| `app-log.ts` | JSONL `app.log` writer (rotation, tail, clear), console.error tap, boot info |
| `app-settings.ts` | Persists AI key/model, tour state, storage stats; re-materializes `.z-ai-config` at boot |
| `auto-fetch-control.ts` | DB-backed auto-fetch toggle (5s cache) + sweep-coordinator liveness gate |
| `boot-arms.ts` | Arms all 39 scheduled lanes (the list in Part 2.6); invoked by `/api/boot-arms` |
| `boot-grace.ts` | Boot clock, memory-pressure governor (defers scheduled work), per-engine stagger delays |
| `brain-service.ts` | Assembles the daily Brain Card (swing board, allocation, sector rotation, delivery) + grades matured calls |
| `backup-service.ts` | `VACUUM INTO` backups: integrity check, AI-key strip, sha256, keep-10 pruning |
| `analogue-compute.ts` | Historical-analogue cohort (ROCE/growth/mcap matched) + 12m base rates + drawdown expectation |
| `date-key.ts` | Strict `YYYY-MM-DD` → UTC ms parser rejecting invalid calendar dates |
| `exit-signal-context.ts` | Per-ticker prediction/technicals/alerts/vol context for exit-signal evaluation |
| `format.ts` | Indian-locale ₹/percent/score formatters + verdict color-tone helpers (UI-wide) |
| `fund-position-service.ts` | Fund position ledger: buy/sell units via FIFO, NAV valuation, archive |
| `fund-projection-compute.ts` | Fund long-horizon projections, style drift, holding readiness flags |
| `goal-fit-service.ts` | Sankalp pace context (required-CAGR band), MC distributions, ADV map |
| `goal-service.ts` | Goal profile CRUD, corpus valuation, GoalState simulation + snapshots |
| `log-policy.ts` | Silences console.log/info/debug unless `CP_INVEST_VERBOSE_LOGS=1`; swallows EPIPE |
| `portfolio-service.ts` | Portfolio/holdings CRUD + broker CSV import (Zerodha/Dhan/Groww) |
| `prediction-inputs.ts` | Assembles the ForwardPredictionInput: ~30 tilt/regime/SUE/calibration signals |
| `report-view-error.ts` | Client helper: dedupes + POSTs React view errors to `/api/app-logs` |
| `safe-url.ts` | Validates external http(s) hrefs before rendering |
| `screener-universe.ts` | Whole-market screener rows (deep + snapshot tier) + filter payload sanitizer |
| `signal-ledger-service.ts` | Persists/grades EXIT/SWING/PAIR/INVEST signals with triple-barrier outcomes |
| `sqlite-busy-retry.ts` | Retries SQLITE_BUSY/locked with backoff+jitter; wraps DB writes |
| `trade-ledger-service.ts` | FIFO lot matching, STCG/LTCG labels, `sellHolding` transaction, FY summary |
| `utils.ts` | `cn()` tailwind-merge class helper (used by all UI components) |

### 3.6 `src/lib/` subfolders — ai, code-links, export, reports, research

| File | What it does |
|---|---|
| `ai/universal.ts` | THE AI gateway (only AI file): 12 provider presets (Z.AI default, OpenRouter, OpenAI, Groq, DeepSeek, Together, Mistral, Gemini, Anthropic, Ollama, LM Studio, generic); auto model resolution; paced keyless web-search fallback (DuckDuckGo→Mojeek→Bing); honest keyless degrade — never a crash |
| `code-links/index.ts` | Walks `src/tests/scripts/prisma`, scans files, builds + caches the import graph |
| `code-links/scanner.ts` | TS AST scanner: imports, exports, functions with body hashes |
| `code-links/graph.ts` | Resolves imports, computes dependents/hubs/orphans/duplicates |
| `code-links/types.ts` | Shared types for the link database |
| `export/export-utils.ts` | Client-side PDF exports (jsPDF + autotable, ₹→"Rs" WinAnsi) + Excel (exceljs) |
| `reports/pdf-reports.ts` | Server-side watchlist PDF reports to `~/cp-invest-reports`, 1/hour limit, retention pruning |
| `research/daily-engine.ts` | THE daily research engine: 18:45 IST whole-universe pass, classifies new/changed/moved companies, queues deep research, runs 11 auto phases, persists ResearchResult rows |

### 3.7 `src/` root files (boot + gate)

| File | What it does |
|---|---|
| `src/instrumentation.ts` | Runs once at server boot: log policy, console-error tap, cleanup of retired DB rows, then (after 8s) fires `/api/boot-arms`; `CP_INVEST_BOOT_ARMS=0` skips |
| `src/instrumentation-node.ts` | Installs `unhandledRejection`/`uncaughtException` handlers appending to the app log |
| `src/proxy.ts` | Middleware: refuses cross-site `/api/*` requests (sec-fetch-site/origin vs host, loopback-aware) |

### 3.8 `src/lib/engine/` — 215 top-level files (the math brain)

**How the registry works:** `registry.ts` is the catalog — 226 `EngineSpec` entries (`id, name, category, file, purpose, entryPoints, testFile, auto, ai?, version`) at `ENGINE_REGISTRY_VERSION = "1.0.129"`. `index.ts` is the orchestrator — it imports ~100 engines and exposes `buildAnalytics()`, `buildScreenerRow()`, `applyFilters()`, and re-exports ~40 entry points; it is the API layer's single door into the engines. `types.ts` is the shared type contract (`CompanyProfile, YearlyFinancials, StockDetail, ScreenerRow, ScreenFilters...`). `masters-canon.ts` is GENERATED from masters-data (never hand-edit). `math.ts` is the ONE numeric kernel (91 exports) behind every engine — never write your own CAGR/mean/percentile.

Categories of the 226 registered engines: ANALYSIS 149 · TRACKING 32 · SCORING 20 · PIPELINE 11 · FOUNDATION 8 · VALUATION 3 · RULES 2 · TEST 1. Twenty registry ids point at service files in `market-data/` + `research/daily-engine.ts`; `rule-engine` points at `rules/index.ts`. Ten pure-math modules are intentionally NOT registered (marked "—" below): capital-allocation, dupont, ece, factor-turnover, fama-macbeth, fracdiff, gjr-garch, learning-to-rank, meta-labeling, rank-aggregation.

| File | Category | What it computes |
|---|---|---|
| `alert-digest.ts` | TRACKING | Daily briefing: exit-signal changes, alerts, big movers |
| `alerts.ts` | TRACKING | Rule-based watchlist alerts: 52w extremes, drawdowns, score drops, mega orders |
| `allocation-unified.ts` | ANALYSIS | Fuses inverse-vol, correlation-haircut, tail-dependence sizing into one sleeve table |
| `alpha-budget.ts` | ANALYSIS | Grinold's law: achievable IR and edge from IC and breadth |
| `analogue-engine.ts` | ANALYSIS | Finds historical 5y windows where companies looked like the target; base rates |
| `analyst-revision.ts` | ANALYSIS | Net 30-day analyst estimate revisions scored as revision momentum (0–100) |
| `app-improvement.ts` | PIPELINE | Probes live APIs/tests/fetch coverage; prioritizes app self-improvements |
| `backtest-overfitting.ts` | ANALYSIS | Probability of backtest overfitting via CSCV |
| `backtest.ts` | ANALYSIS | Per-entry backtest CAGR, win-rate vs universe median, Indian cost model, trials ledger |
| `band-calibration.ts` | TRACKING | Turns prediction-driver confidence into one honest annual half-width band |
| `bayesian-updates.ts` | ANALYSIS | Empirical-Bayes/James–Stein shrinkage, posterior updates, model averaging |
| `bear-evidence.ts` | ANALYSIS | Bear panel: short-interest trend, SLB utilization bands, legal stress legs |
| `benford.ts` | SCORING | Leading-digit Benford forensic screen (chi-square + MAD verdicts) |
| `block-deal-tilt.ts` | ANALYSIS | Bulk/block-deal premium and serial-buyer accumulation into a bounded tilt |
| `bootstrap-confidence.ts` | ANALYSIS | Seeded percentile-bootstrap confidence intervals |
| `brain-optimizer.ts` | ANALYSIS | Deterministic monthly sleeve weights under constitution caps; grades calls |
| `capital-allocation.ts` | — (unregistered) | Capital-allocation score: shareholder yield, dividends, capex, M&A discipline |
| `champion-challenger.ts` | ANALYSIS | Diebold–Mariano + deflated-Sharpe promotion gate for model changes |
| `choppiness.ts` | ANALYSIS | Dreiss Choppiness Index fused with ADX into a swing regime gate |
| `coffee-can.ts` | TEST | THE Coffee Can test: revenue growth ≥10% AND ROCE ≥15% every single year |
| `cointegration.ts` | ANALYSIS | Engle–Granger pairs cointegration with ADF critical rails |
| `company-name-guard.ts` | SCORING | Validates reported company names against news-fragment/person-name patterns |
| `comparison.ts` | ANALYSIS | Up to 5 companies side-by-side with stronger-business vs better-price narrative |
| `composite-weight-fit.ts` | SCORING | Fits II/BQ/Compounder pillar weights to realized outcomes; manages promotion |
| `compounder-lab.ts` | ANALYSIS | EPS paths, terminal multiples, dividends-as-cash scenarios + sensitivity grid |
| `compounder-score.ts` | SCORING | Compounder Score over 8 weighted pillars |
| `concall-guidance.ts` | ANALYSIS | Reads management guidance language from concall transcripts into bounded tilt |
| `conformal-prediction.ts` | ANALYSIS | Split-conformal distribution-free prediction half-widths |
| `constitution-guardrails.ts` | ANALYSIS | Portfolio vs owner constitution: position/sector caps, cash floor, drawdown ladder |
| `copula-portfolio.ts` | ANALYSIS | Gaussian-copula portfolio simulation, Cholesky, tail dependence |
| `corporate-actions.ts` | TRACKING | Classifies buybacks/bonuses/splits/dividends/rights with impact notes |
| `correlation-cleansing.ts` | ANALYSIS | Ledoit–Wolf shrinkage and Marchenko–Pastur edge for correlation matrices |
| `cost-of-debt.ts` | ANALYSIS | Effective interest rate / cost-of-debt from financials |
| `cross-sectional-audit.ts` | ANALYSIS | Audits open predictions against market anchor for aggregate optimism |
| `cross-sectional-factor.ts` | ANALYSIS | Cross-sectional factor loadings (value/quality/growth/momentum/size), ridge regression |
| `crosscheck-engine.ts` | PIPELINE | Zero-mistakes multi-source crosscheck orchestrator with validation and repairs |
| `custom-filter.ts` | ANALYSIS | User-defined AND/OR/NOT filter trees over precomputed engine values |
| `cycle-normalization.ts` | TRACKING | Today's margins in own-history percentile; through-cycle growth |
| `data-actions-plan.ts` | PIPELINE | Stage/status model for DELETE-ALL and FETCH-ALL controls |
| `data-verification.ts` | PIPELINE | Money-text parsing and multi-source field/quote crosscheck math |
| `dcf.ts` | VALUATION | FCF DCF (industrials), residual-income DCF (lenders), reverse DCF, margin of safety |
| `decision-journal.ts` | TRACKING | Links decisions to same-day predictions; grades matured decisions into habits |
| `decomposition.ts` | TRACKING | Splits 12m expected return into growth / multiple-change / dividend legs |
| `deflated-sharpe.ts` | ANALYSIS | Deflated Sharpe Ratio correcting best-of-N backtest luck |
| `delivery-analysis.ts` | ANALYSIS | Delivery % vs own history → accumulation/distribution/froth verdict |
| `delta.ts` | TRACKING | Field-level financial-row diffing and deep-research delta merge plans |
| `deployment-scheduler.ts` | ANALYSIS | Spreads fresh capital into weekly deployment tranches (DCA-on-lumpsum) |
| `diebold-mariano.ts` | ANALYSIS | Diebold–Mariano predictive-accuracy significance test |
| `dividend-consistency.ts` | SCORING | 10-year dividend discipline: streaks, cuts, payout ratio, yield |
| `drawdown-expectation.ts` | ANALYSIS | Cohort drawdown distribution → expected pain for the median pace |
| `dupont.ts` | — (unregistered) | DuPont ROE decomposition into margin/turnover/leverage |
| `ece.ts` | — (unregistered) | Binned expected calibration error for probability forecasts |
| `error-taxonomy.ts` | ANALYSIS | Tags matured predictions with failure modes |
| `event-price-impact.ts` | TRACKING | Price actually realized after orders/insider trades/actions at 7–365d horizons |
| `event-tilt-calibration.ts` | TRACKING | Calibrated median-excess-based event tilts |
| `evt-tails.ts` | ANALYSIS | GPD tail fit, Hill estimator, Cornish–Fisher VaR, expected shortfall |
| `exit-signals.ts` | SCORING | HOLD / HOLD & ACCUMULATE / REVIEW SOON / EXIT REVIEW with conviction + horizon |
| `expectations-gap.ts` | TRACKING | Reverse-DCF implied growth vs consensus growth → headwind/tailwind label |
| `expected-return-surface.ts` | ANALYSIS | Confidence-weighted blend of fundamental/analyst/momentum views |
| `explain.ts` | ANALYSIS | Plain-English translation of scores, swing signals, stock scope |
| `factor-correlation.ts` | ANALYSIS | Spearman rank correlations, eigen decomposition, factor independence audit |
| `factor-exposure.ts` | ANALYSIS | X-rays rankings for silent sector/size bets; neutralized rank changes |
| `factor-turnover.ts` | — (unregistered) | Factor ranking turnover between snapshots with round-trip cost drag |
| `fama-macbeth.ts` | — (unregistered) | Fama–MacBeth two-pass factor premium regression with HAC errors |
| `fat-tail-drawdown.ts` | ANALYSIS | Stationary block-bootstrap and EVT-quantile drawdown readings |
| `feature-drift.ts` | ANALYSIS | PSI and CUSUM monitors on input-distribution shifts |
| `final-card.ts` | ANALYSIS | One-screen final stock card assembled from engine outputs |
| `final-report.ts` | ANALYSIS | One-page verdict: scores, valuation, top risks, 8-class classification, thesis |
| `formula-audit.ts` | FOUNDATION | Known-answer self-tests for every formula-bearing engine (~1,732 checks) |
| `forward-prediction.ts` | ANALYSIS | THE 12-month bear/base/bull path from growth/quality/valuation tilts |
| `fpi-flow-tilt.ts` | ANALYSIS | FPI fortnightly net-equity-flow sign persistence into bounded tilt |
| `fracdiff.ts` | — (unregistered) | Fractional differencing preserving memory, achieving stationarity |
| `froth-gauge.ts` | ANALYSIS | Market cycle temperature 0–100 from breadth, concentration, divergence |
| `fund-overlap.ts` | ANALYSIS | Fund↔fund / fund↔holdings overlap: common names, weights, concentration |
| `fund-projection.ts` | ANALYSIS | Long-horizon fund projection from every holding's own prediction |
| `fund-recommend.ts` | ANALYSIS | Ranks best funds per category by null-honest composite |
| `fund-risk-metrics.ts` | ANALYSIS | Fund Sharpe/Sortino/vol/drawdown/beta/capture risk metrics |
| `fund-rolling.ts` | ANALYSIS | Rolling returns, persistence matrix, IDCW payout plan parsing |
| `fund-scenario-mc.ts` | ANALYSIS | Regime-switching Monte Carlo over fund NAV history |
| `fund-style-drift.ts` | ANALYSIS | Manager-change and style-drift watch from style snapshots |
| `fund-switch.ts` | ANALYSIS | Switch-to-better-fund math after exit loads and realized tax |
| `gap-fill.ts` | ANALYSIS | Gap-fill base rates bucketed by size and direction |
| `garch-volatility.ts` | ANALYSIS | GARCH(1,1)/EWMA forecast volatility for prediction bands |
| `gjr-garch.ts` | — (unregistered) | GJR-GARCH(1,1) asymmetric volatility fit with persistence half-life |
| `goal-error-bars.ts` | ANALYSIS | Shifts goal pace by realized errors for honest P(goal) bounds |
| `goal-fit.ts` | ANALYSIS | Probability a name keeps pace with the goal program |
| `goal-math.ts` | FOUNDATION | THE goal kernel: capital × SIP × step-up × CAGR × horizon five-variable math |
| `goal-regime-mc.ts` | ANALYSIS | Bull/sideways/bear regime-switching Monte Carlo for goal probability |
| `google-trends-tilt.ts` | ANALYSIS | Rising-vs-fading search-presence tilt from stored trends |
| `grade-thresholds.ts` | ANALYSIS | Evidence-backed grade boundaries from realized forward returns |
| `granger.ts` | ANALYSIS | Granger-causality F-test gate for macro series leading returns |
| `growth-potential.ts` | SCORING | Growth Potential Score: 12 labelled MEASURED/ESTIMATE/QUALITATIVE factors |
| `hurst-persistence.ts` | ANALYSIS | Hurst exponent and variance-ratio persistence verdict |
| `ii-score.ts` | SCORING | THE Intelligent-Investor defensive strength score (financial strength first, price last) |
| `index-earnings.ts` | ANALYSIS | NIFTY EPS from level÷PE, trend, Fed-model cross-asset comparison |
| `index.ts` | PIPELINE | THE orchestrator: composes engines into analytics payload, screener rows, filters |
| `india-vix.ts` | ANALYSIS | India VIX percentile within own history; CALM→PANIC zones |
| `indian-tax.ts` | ANALYSIS | Versioned Indian LTCG/STCG tax table, tax-lot ledger, harvest plan |
| `industry-hhi.ts` | ANALYSIS | Herfindahl–Hirschman index over industry revenue shares |
| `industry.ts` | FOUNDATION | Canonical sector map and industry adjustment groups |
| `insider-signal-quality.ts` | TRACKING | Grades insider trades by size-vs-mcap, seniority, clustering |
| `insider-tracking.ts` | TRACKING | Insider SAST disclosure parsing and 90-day net pressure score |
| `investor-rules.ts` | SCORING | THE per-master scoreboards + Bayesian long-term consensus (Mukherjea+Lynch only) |
| `ipo-tracking.ts` | TRACKING | IPO lifecycle (announced→listed), attractiveness pillars, market stats |
| `isotonic-calibration.ts` | ANALYSIS | PAVA monotone recalibration of forecasts from matured ledger |
| `joel-greenblatt.ts` | ANALYSIS | Greenblatt ST canon shown as principles; score honestly WITHHELD (no deal facts) |
| `joint-coefficient-fit.ts` | ANALYSIS | Ridge-fits prediction driver coefficients jointly to realized outcomes |
| `kalman-beta.ts` | ANALYSIS | Two-state Kalman filter tracking alpha/beta drift |
| `kalman-consensus.ts` | ANALYSIS | 1-D Kalman smoothing of the analyst-consensus trajectory |
| `learning-to-rank.ts` | — (unregistered) | Pairwise logistic learning-to-rank over feature rows |
| `long-horizon-projection.ts` | ANALYSIS | EPS × fading exit multiple over 3–20 years with bands |
| `macd-hist-divergence.ts` | ANALYSIS | MACD histogram divergence read at price pivots |
| `macro-event-calendar.ts` | ANALYSIS | Static India MPC/CPI/IIP/GDP event calendar read |
| `manager-effect.ts` | ANALYSIS | Before/after CAGR comparison around fund manager changes |
| `market-breadth.ts` | ANALYSIS | Breadth atlas: advance/decline, 52-week extremes, breadth zones |
| `market-impact-cost.ts` | ANALYSIS | Square-root market impact cost model by ticket size and liquidity |
| `market-regime.ts` | ANALYSIS | FII/DII net flows + G-sec yield level/direction regime read |
| `markov-regime.ts` | ANALYSIS | Two-state Markov transition matrix and expected regime tilt |
| `masters-canon.ts` | FOUNDATION | GENERATED canon of the five masters' rules (481 items) — NEVER hand-edit |
| `math.ts` | FOUNDATION | THE one numeric kernel: null-safe CAGR/means/percentiles/band scores + self-audit |
| `measured-move.ts` | ANALYSIS | Swing-leg projection targets cross-checked with Fibonacci confluence |
| `meta-labeling.ts` | — (unregistered) | Logistic meta-label probabilities over primary signals |
| `metrics.ts` | FOUNDATION | Per-year ROCE/ROE/ROIC, margins, leverage, working capital (null-honest) |
| `mf-investor-scores.ts` | SCORING | THE Monika Halan fund-hygiene score (her own book's rules only) |
| `mincer-zarnowitz.ts` | ANALYSIS | Mincer–Zarnowitz forecast-bias regression with HAC errors |
| `moat-decay.ts` | ANALYSIS | How fast returns fade: first/last-3yr medians, slope, persistence weights |
| `model-disagreement.ts` | ANALYSIS | Method-dispersion widens a forecast's expected error |
| `momentum-score.ts` | ANALYSIS | 12−1 momentum + RS + 52w-high proximity + volume → 0–100 |
| `monte-carlo-bands.ts` | ANALYSIS | Seeded t-distribution forward-path simulation for return bands |
| `mutual-fund.ts` | TRACKING | Fund ranking, holdings quality linked to stock scores, outlook, AMFI parsing |
| `ohlc-volatility.ts` | ANALYSIS | Parkinson/Garman–Klass/Yang–Zhang range volatility ensemble |
| `order-impact.ts` | ANALYSIS | One order win: timeline, company-before snapshot, bear/base/bull paths |
| `order-tracking.ts` | TRACKING | Market-wide order-win lifecycle tracking and dashboard aggregation |
| `orders.ts` | ANALYSIS | Order-book analysis: size vs company, trajectory, significance bands |
| `ou-mean-reversion.ts` | ANALYSIS | Ornstein–Uhlenbeck fit over yearly P/E; half-life reversion fraction |
| `pead-event-risk.ts` | TRACKING | Results-due event risk and SUE drift as prediction effects |
| `pead.ts` | ANALYSIS | Quarterly post-earnings-announcement drift anchored on announcement dates |
| `peer-benchmark-history.ts` | ANALYSIS | Weekly ISO-week drift of sector-benchmark percentile |
| `peter-lynch.ts` | SCORING | THE Lynch six-way category classification + rule checks |
| `pillar-evidence.ts` | ANALYSIS | Spearman rank-IC evidence per rule category; autopsy of failed pillars |
| `planner-math.ts` | ANALYSIS | Lumpsum/SIP/fixed-risk calculators from the shared kernel |
| `pooled-score-calibration.ts` | ANALYSIS | Isotonic calibration pooled across stocks with shrinkage |
| `position-sizing.ts` | ANALYSIS | Inverse-volatility position weights with caps and cuts |
| `prediction-accuracy.ts` | ANALYSIS | Self-measurement ledger: hit rates at 3/6/12m, method leagues |
| `prediction-diff.ts` | ANALYSIS | Diffs current vs stored prediction drivers; flags silent changes |
| `probability-calibration.ts` | ANALYSIS | Band-implied P(up) and pooled probability calibration |
| `promoter-behaviour.ts` | SCORING | Promoter actions: holding change, pledge, related-party share (−100…+100) |
| `quality-score.ts` | SCORING | Business Quality Score (0–100) irrespective of today's price |
| `rank-aggregation.ts` | — (unregistered) | Borda/Copeland consensus ranks, Kendall's W |
| `rating-momentum.ts` | ANALYSIS | Rating-action feed into signed, recency-weighted tilt |
| `rebalance-flow.ts` | ANALYSIS | Pre/post event study around index-rebalance effective dates |
| `rebalancing-bonus.ts` | ANALYSIS | Rebalancing / diversification-return bonus arithmetic |
| `rebalancing-policy.ts` | ANALYSIS | ±25%-of-target no-trade band policy and ordering plan |
| `rebuild-plan.ts` | PIPELINE | Protected wipe/rebuild stages for fresh re-fetch |
| `recency-ensemble.ts` | ANALYSIS | Recency + accuracy weighted ensemble over prediction methods |
| `red-flags.ts` | ANALYSIS | 14 risk-pattern detectors; always cites exact numbers |
| `regime-3state.ts` | ANALYSIS | Gaussian HMM three-state (bull/sideways/bear) regime states |
| `regime-conditional-prediction.ts` | ANALYSIS | Per-(factor-family, regime) drift weights and conditional vol |
| `registry.ts` | (meta) | THE catalog: 226 EngineSpec entries + ENGINE_REGISTRY_VERSION |
| `regulator-tilts.ts` | ANALYSIS | Regulator series (SIAM, NPCI, TRAI…) Granger-gated into sector tilts |
| `relative-valuation.ts` | VALUATION | Multiple vs own 5/10y history and vs sector peers |
| `residual-momentum.ts` | SCORING | Residual momentum after stripping market beta |
| `risk-analytics.ts` | ANALYSIS | Volatility, drawdown, Sharpe/Sortino, beta, RSI, SMAs from tracked closes |
| `robust-statistics.ts` | ANALYSIS | MAD, Huber, Tukey, trimmed/winsorized robust estimators |
| `rs-line.ts` | ANALYSIS | Stock÷NIFTY RS line verdicts incl. new-high confirmation |
| `saurabh-mukherjea.ts` | SCORING | THE Mukherjea rules: consistent compounding + max-entry-PE solver |
| `scenarios.ts` | ANALYSIS | Price analysis + 3/6-month bear/base/bull model scenarios |
| `score-changelog.ts` | TRACKING | Records every ≥5-point score move with reason |
| `score-confidence.ts` | ANALYSIS | Half-width trust interval from missingness/staleness |
| `score-ensemble.ts` | SCORING | Precision-weighted blend of II/BQ/Compounder by data coverage |
| `score-history.ts` | TRACKING | Daily score snapshots → direction, delta, streaks, sparklines |
| `score-ic-spreads.ts` | ANALYSIS | Do higher scores earn higher forward returns? IC evidence |
| `score-risk-overlay.ts` | SCORING | Prices crowding, beta, size into a risk overlay on scores |
| `scoring-honesty.ts` | SCORING | Fatal-flaw caps, forensic trinity, panel-relative confidence grades |
| `seasonality.ts` | ANALYSIS | Month-by-month seasonality atlas with FDR control |
| `sector-benchmark.ts` | ANALYSIS | Company vs same-sector peers, metric by metric |
| `sector-relative-score.ts` | SCORING | Percentile-rank scores relative to own sector |
| `sector-size-anchor.ts` | ANALYSIS | Yearly score re-anchoring centered on the sector-size cohort |
| `sector-valuation.ts` | ANALYSIS | Median PE/PB per sector per fiscal year |
| `segment-growth.ts` | ANALYSIS | Per-segment revenue CAGR and OPM trend quality inputs |
| `self-heal.ts` | PIPELINE | Classifies problems, scores health, plans heal actions |
| `self-learning-weights.ts` | ANALYSIS | Learns factor-tilt weights from the matured prediction ledger |
| `sensitivity.ts` | ANALYSIS | Tornado/elasticity ranking of ±1σ driver perturbations |
| `shareholder-yield.ts` | ANALYSIS | Dividend + buyback − dilution as one shareholder-yield number |
| `signal-decay.ts` | ANALYSIS | Measures each fast factor's half-life from agreement rates |
| `signal-statistics.ts` | SCORING | Newey–West t-stats, effective sample size, BH FDR, binomial tests |
| `skill-score.ts` | ANALYSIS | Brier/direction skill composite and Grinold fundamental-law panel |
| `sprt-monitor.ts` | ANALYSIS | Wald sequential-probability-ratio league-health monitor |
| `stacked-ensemble.ts` | ANALYSIS | Non-negative-least-squares method stacking from realized records |
| `subsidiary-stress.ts` | ANALYSIS | Standalone-vs-consolidated differencing for hidden subsidiary losses |
| `sue-engine.ts` | ANALYSIS | Standardized unexpected earnings vs pre-announcement consensus |
| `supertrend.ts` | ANALYSIS | Supertrend ATR trailing-stop trend engine |
| `survival-math.ts` | ANALYSIS | Drawdown/recovery arithmetic and constitution trim ladder |
| `swing-backtest.ts` | ANALYSIS | Backtests swing setups with stops/targets on stored bars |
| `swing-board.ts` | ANALYSIS | THE board assembly: liquid universe, weekly confluence columns, chips, heat |
| `swing-exits.ts` | ANALYSIS | Chandelier, time-stop, hard-loss-stop mechanical exits |
| `swing-patterns.ts` | ANALYSIS | THE Minervini Trend Template + swing detectors on stored bars |
| `swing-setup.ts` | ANALYSIS | RSI/ATR swing setup detector with entry/stop risk geometry |
| `swing-timing.ts` | ANALYSIS | RSI-2 composite, anchored VWAP, earnings-gap entry timing |
| `technical-analysis.ts` | ANALYSIS | SMA/RSI/MACD/stochastic/Bollinger/ATR readout with condition text |
| `thesis-review.ts` | ANALYSIS | Fundamentals re-checked vs written thesis |
| `thesis-survival.ts` | ANALYSIS | Kaplan–Meier survival curves over investment theses |
| `timeseries-metrics.ts` | ANALYSIS | Flow-adjusted (SIP-mixed) returns and time-series risk for goal corpus |
| `trade-cost.ts` | ANALYSIS | Indian D14 round-trip cost model breakdown and CAGR drag |
| `tri-backtest.ts` | ANALYSIS | Total-return benchmark comparison with dividend reinvestment |
| `triple-barrier.ts` | ANALYSIS | Triple-barrier labels (+1/−1/0) for learned weights |
| `truth-archive.ts` | ANALYSIS | Archive era labels, PIT attrition, delisting ledger |
| `types.ts` | FOUNDATION | THE shared type contract (CompanyProfile, YearlyFinancials, StockDetail…) |
| `valuation-tranches.ts` | ANALYSIS | SIP tranche scaling by NIFTY valuation percentile |
| `valuation.ts` | VALUATION | Industry-adjusted multiples + intrinsic value with margin of safety |
| `volume-flow.ts` | ANALYSIS | OBV trend/divergence and Chaikin money flow confirmation |
| `volume-profile.ts` | ANALYSIS | Volume-at-price POC and 70% value area |
| `walk-forward-backfill.ts` | ANALYSIS | Purged/embargoed walk-forward month planning |
| `weekly-resample.ts` | ANALYSIS | Daily→ISO-week resampling + weekly SMA/RSI confluence |
| `yearly-anchor.ts` | RULES | Yearly median ± K·MAD re-anchoring of score bands |

### 3.9 `src/lib/engine/rules/` — 22 files (the rule pipeline)

Pipeline: `facts.ts` + `helpers.ts` + `config.ts` (shared inputs) → category rule-check modules (A–K + sector packs + standalone assessments) → `index.ts` (`buildRuleReport`) → `ranker.ts` (`buildRanker` pillar aggregation).

| File | What it does |
|---|---|
| `facts.ts` | Builds the shared RuleFacts object from profile/financials/sector/consensus/lender inputs |
| `helpers.ts` | RuleSpec/numericRule builders, formatters, tally helper |
| `config.ts` | Rule-engine version (2.6.0), default thresholds, all 11 category configs |
| `coffee-can-rules.ts` | Coffee Can rule rows (category A) from the coffeeCanTest result |
| `compounder-rules.ts` | Consistent-compounder rule rows under the Coffee Can group |
| `financial-strength.ts` | Financial-strength rules (category B): leverage, coverage, liquidity |
| `earnings-quality.ts` | Earnings-quality rules (category C): accruals, CFO-vs-PAT, profit honesty |
| `growth.ts` | Growth rules (category D): revenue/EPS streaks and consistency |
| `profitability.ts` | Profitability rules (category E): ROCE/ROIC/margins vs thresholds |
| `cash-flow.ts` | Cash-flow rules (category F): FCF disclosure, payout, cash conversion |
| `management.ts` | Management rules (category G): promoter holding/pledge/remuneration |
| `competitive-advantage.ts` | Moat rules (category H): gross-margin norms, trend, HHI-tip evidence |
| `valuation.ts` | Valuation rules (category I): PE/PB vs sector and own history |
| `margin-of-safety-rules.ts` | Margin-of-safety rules (category J) from DCF MoS facts |
| `risk-rules.ts` | Risk rules (category K): red-risk conditions |
| `hard-gates.ts` | Hard disqualifying gates (accounting/governance) |
| `thesis-breakers.ts` | What numbers would kill the thesis |
| `valuation-stage.ts` | Valuation-stage assessment from MoS + reverse-DCF growth gap |
| `compounding-test.ts` | EPS/revenue CAGR × terminal-PE grid vs today's price |
| `sector-rules.ts` | Bank/NBFC/insurance/manufacturing/IT/consumer sector rule packs |
| `index.ts` | buildRuleReport: composes all category groups into the versioned RuleReport |
| `ranker.ts` | buildRanker: aggregates rule categories into pillars/score |

### 3.10 `src/lib/market-data/` — 149 files (the data pipelines)

**Architecture in one paragraph:** every network call goes through `http.ts` (per-host semaphores, circuit breaker, browser UA) and lands in `cache.ts` (TTL cache + in-flight dedupe). `source-registry.ts` plans which source fills which missing field and persists `DataSourceFlag` rows; `source-priority.ts` grades the chains; `data-source-directory.ts` documents all 57 sources. `verification-service.ts` enforces R9 (verify before write; rejects → VerificationLog, never main tables). `continuous-sweep-service.ts` is the 60s-heartbeat coordinator (catch-up chain, then refresh every 30 min). `slot-scheduler.ts` runs the IST daily/weekly tracker slots (the 39 lanes in Part 2.6).

| File | What it fetches / does |
|---|---|
| `http.ts` | Polite fetch layer: per-host semaphore, circuit breaker, UA headers, bounded reads |
| `cache.ts` | In-process TTL cache (60k entries, ~500MB) with dedupe + stale-serve |
| `source-registry.ts` | MF/stock source catalog + field-level fetch planner + DataSourceFlag rows |
| `source-priority.ts` | Domain source chains, live HTTP probe grades, priority rules |
| `data-source-directory.ts` | The 57-source directory (16 LIVE-FETCH, 24 SEARCH-ANGLE, 17 AI-SOURCED) |
| `verification-service.ts` | R9 gate: VerificationLog verdicts (VERIFIED/PARTIAL/REJECTED), stats, pruning |
| `continuous-sweep-service.ts` | Coordinator heartbeat: data-currency probe, catch-up + 30-min refresh |
| `slot-scheduler.ts` | Generic IST daily/weekly slot scheduler for trackers |
| `data-actions-service.ts` | FETCH-ALL 14-stage orchestrator, DELETE-ALL wipe, status persistence |
| `warmup-gate.ts` | Blocks auto-fetch after DELETE ALL until manual FETCH ALL |
| `problem-log.ts` | ProblemLog/HealAction DB writer for fetch/engine problems |
| `persist-dedupe.ts` | Shared company/date/title dedupe-then-createMany helper |
| `payload-chunk.ts` | Chunks search-hit candidates under the LLM payload budget |
| `csv-line.ts` | Quote-aware CSV line splitter used by NSE/BSE parsers |
| `nse-csv-dates.ts` | Parses NSE DD-MON-YYYY CSV dates into ISO keys |
| `official-parse-helpers.ts` | HTTP + entity-decode/visible-text/XLS-grid helpers for gov sites |
| `regulator-series-writer.ts` | Validates and upserts RegulatorSeries rows |
| `company-resolver.ts` | Fuzzy-matches company names to listed tickers |
| `holding-dedupe.ts` | Dedupes fund-holding rows by normalized stock name |
| `quote-fallback.ts` | Reliable quote chain: Yahoo → TradingView → Google (12-symbol waves) |
| `quote-refresh-gate.ts` | Merge policy for fresh quotes vs stored values |
| `wal-checkpoint.ts` | SQLite WAL checkpoint (TRUNCATE) daily ~02:30 IST |
| `history-backfill.ts` | Month-bucket backfill planner shared by event trackers |
| `history-retention.ts` | Deletes rows older than each tracker's window |
| `universe.ts` | Universe builder: Tickertape+curated+DB merge, Yahoo enrichment, LiveStock persistence |
| `universe-part1.ts` | Curated static universe part 1 (banks and financials) |
| `universe-part2.ts` | Curated static universe part 2 (industrials, durables, shipping, logistics) |
| `universe-part3.ts` | Curated static universe part 3 (defence, electronics, PSUs) |
| `screener.ts` | Screener.in company pages: ratios, financial tables, shareholding, schedules |
| `live-fundamentals.ts` | Maps parsed screener.in tables into yearly financials + quarterly series |
| `live-import.ts` | Fundamentals import: screener.in primary + Yahoo NULL-fill, crosschecked |
| `live-stock.ts` | Live stock dossier from Yahoo + screener + intelligence, 2-of-3 crosscheck |
| `yahoo.ts` | Yahoo Finance client: crumb/cookie session, batch quotes, chart history |
| `yahoo-screener.ts` | All listed companies incl. SME with quotes from Yahoo screener pages |
| `tradingview.ts` | Batch quotes from TradingView scanner (NSE+BSE fallback tier) |
| `tickertape.ts` | Tickertape universe directory, batch quotes, search API |
| `groww.ts` | Stock profile, analyst ratings, peers from Groww pages |
| `google-finance.ts` | Per-symbol quote scrape from Google Finance (last-resort tier) |
| `google-news-rss.ts` | Company/query news from Google News RSS |
| `google-trends.ts` | Daily India trending-searches RSS |
| `moneycontrol-news.ts` | Breaking/latest business news from Moneycontrol RSS |
| `pib-news.ts` | English-only PIB (Press Information Bureau) RSS |
| `valuepickr.ts` | ValuePickr forum threads via Discourse search API |
| `intelligence.ts` | Company intelligence dossier (orders, plans, outlook) via AI search |
| `ai-deep-research.ts` | AI web-search + LLM deep-research dossiers, verification-gated |
| `sentiment.ts` | Lexicon + LLM sentiment scoring of stored news |
| `quarterly-results.ts` | Quarterly revenue/PAT from screener.in tables (PEAD inputs) |
| `quarterly-balancesheet.ts` | Quarterly balance-sheet rows from screener.in |
| `quarterly-estimate.ts` | Freezes quarter-start consensus snapshots for accuracy scoring |
| `deep-history.ts` | 27-year fundamentals backfill from Yahoo (create-only) |
| `price-backfill.ts` | 5-year price-history backfill from Yahoo (benchmark first) |
| `price-history-tracker.ts` | Records today's sanity-gated closes into StockPricePoint (10-min) |
| `dividend-history.ts` | 5-year dividend events per ticker from Yahoo chart |
| `analyst-estimates.ts` | Analyst consensus from Yahoo quoteSummary + AI fill (50/sweep) |
| `earnings-dates.ts` | Upcoming earnings from board-meeting announcements; PEAD linking |
| `benchmark-index.ts` | NIFTY 50 (^NSEI) 5y daily closes from Yahoo |
| `benchmark-broader.ts` | Next-50/Midcap-150/Smallcap-250 TRI proxies from Yahoo ETFs |
| `breadth-compute.ts` | Computes the market-breadth atlas (% above 20DMA, 52-week highs) from stored prices |
| `benchmark-tri.ts` | Materializes NIFTY 50 TRI from NIFTYBEES adjusted closes |
| `size-class-benchmark.ts` | Maps market cap to large/mid/small-cap benchmark TRI symbol |
| `sector-index-levels.ts` | NSE sector-index daily closes from archives CSV |
| `sector-benchmark-compute.ts` | Sector peer medians (ROE, ROCE, margins) for the whole universe |
| `sector-valuation-service.ts` | Computes/stores sector valuation aggregates per FY |
| `index-membership.ts` | NIFTY constituent CSVs from NSE archives |
| `index-valuation.ts` | Current NIFTY PE/PB/DY via AI search, band-verified |
| `index-valuation-history.ts` | 15-year NIFTY PE/PB/DY history from niftyindices.com |
| `index-rebalance-tracker.ts` | Diffs weekly index membership into add/remove events |
| `bhavcopy-archive.ts` | Full NSE bhavcopy archive CSVs + delisted ledger |
| `bhavcopy-delivery.ts` | NSE delivery-percentage bhavcopy per trading day |
| `bhavcopy-fo.ts` | NSE F&O bhavcopy ZIP CSVs (futures kept, options skipped) |
| `bhavcopy-slb.ts` | NSE stock-lending/borrowing daily CSV |
| `bse-bhavcopy.ts` | BSE equity bhavcopy CSVs into price points |
| `bse-delivery.ts` | BSE gross per-scrip delivery ZIP |
| `nse-corp-actions.ts` | NSE corporate-actions CSV parse (purpose, ex/record dates, dividend amounts) |
| `bse-corp-calendar.ts` | Corporate-action calendar from BSE API (45-day window) |
| `bse-deterministic-lanes.ts` | Direct BSE SAST + credit-rating page parses |
| `bse-xbrl-results.ts` | BSE results-filing announcements mirrored |
| `exchange-feeds.ts` | BSE announcements feed (NSE leg Akamai-blocked, honest fallback) |
| `announcement-mirror.ts` | Dedupe-inserts announcements into the Announcement table |
| `board-meetings.ts` | Board-meeting dates/purposes from BSE (45-day window) |
| `order-tracker.ts` | Order wins/completions from BSE feed + AI (09:30+19:30 slots) |
| `insider-tracker.ts` | Promoter/insider SAST-PIT trades via BSE feed + AI (18:45 slot) |
| `corporate-actions-tracker.ts` | Buybacks/dividends/splits via BSE feed + AI (18:45 + 3y backfill) |
| `ipo-tracker.ts` | IPO events from BSE feed + Google News + AI (20:00 slot) |
| `bulk-block-deals.ts` | NSE+BSE bulk/block deal registers (20:15 slot) |
| `froth-compute.ts` | Computes the market froth gauge (new highs/lows, smallcap-vs-NIFTY spread) from stored prices |
| `fund-manager-tracker.ts` | Diffs fund-manager lists across NAV updates (21:05 slot) |
| `mutual-fund-tracker.ts` | AMFI master/NAV import + multi-source fund deep sweep |
| `mf-sources.ts` | Structured MF adapters: Groww, Tickertape, ET, Advisorkhoj, Paisabazaar |
| `groww-funds.ts` | MF scheme facts (AUM, returns, expense, holdings) from Groww |
| `mfapi.ts` | Full NAV history per AMFI scheme code from api.mfapi.in |
| `mf-nav-backfill.ts` | Fills missing NAV dates from MFAPI, 0.5% cross-verified |
| `mf-dividend-history.ts` | Fund IDCW/dividend history from AMFI/Groww/MFAPI |
| `fund-terms.ts` | Fund exit-load terms via AI search, sanity-gated |
| `fund-scenario-service.ts` | Monte-Carlo fund outcomes (21:30 slot) |
| `credit-ratings.ts` | Rating actions (CRISIL/ICRA/CARE/IndiaRatings) via AI + BSE |
| `rating-actions.ts` | Credit-rating actions from Trendlyne (Mon 21:00) |
| `promoter-pledge.ts` | Promoter pledge % from Trendlyne + NSE (Mon 21:30) |
| `legal-proceedings.ts` | NCLT/NCLAT orders from IBBI + SAT matched to listed parties |
| `sebi-orders.ts` | SEBI enforcement/SAT/settlement orders (22:10 slot) |
| `surveillance.ts` | NSE ASM/GSM surveillance lists |
| `fno-ban-list.ts` | F&O ban-list securities from NSE |
| `nse-short-selling.ts` | Daily short-selling disclosures from NSE |
| `participant-oi.ts` | Participant-wise OI CSV (client/FII/DII/pro) |
| `options-oi.ts` | NIFTY option-chain OI/PCR from Yahoo v7 |
| `capex-projects.ts` | Capex/expansion projects from BSE feed + AI |
| `segment-results.ts` | Quarterly segment revenue/PAT/OPM from Trendlyne (Mon 21:15) |
| `subsidiary-financials.ts` | Subsidiary financials from stored dossiers via AI (Sun 21:15) |
| `concall-transcripts.ts` | Concall transcripts from AlphaStreet/ResearchBytes/Trendlyne/BSE + LLM (21:15) |
| `lender-metrics.ts` | Bank/NBFC/insurer metrics (NIM, CASA, CRAR) sanity-banded AI |
| `fpi-sector-flows.ts` | Fortnightly FPI sector flows from NSDL reports |
| `market-flow.ts` | Daily FII/DII cash-market flows from Moneycontrol |
| `market-indicators.ts` | Macro sweep: G-sec, repo, CPI, IIP, Brent, USDINR, US10Y, SPX, gold |
| `gsec-curve.ts` | G-sec yield curve from CCIL + TradingEconomics fallback |
| `rbi-official.ts` | Official repo/SDF/MSF/bank rates from RBI + CCIL crosscheck |
| `amfi-flows.ts` | Monthly SIP book/net-inflow from AMFI XLS |
| `npci-upi.ts` | Monthly UPI volumes from NPCI XLS |
| `trai-subs.ts` | Wireless/broadband subscriber counts from TRAI |
| `siam-sales.ts` | Monthly vehicle dispatches from SIAM |
| `cea-power.ts` | Daily all-India power demand (MU) from CEA |
| `imd-monsoon.ts` | Weekly regional monsoon rainfall from IMD |
| `ppac-fuel.ts` | Petrol/diesel metro prices from PPAC |
| `gst-eway-stats.ts` | Monthly e-way bill counts from GST pages |
| `depository-stats.ts` | NSDL/CDSL monthly demat-account counts |
| `usfda-approvals.ts` | US FDA drug approvals with Indian applicants (openFDA) |
| `fda-recalls.ts` | India-related US FDA recalls (openFDA) |
| `kite.ts` | BSE instrument dump from Kite (dormant-list source) |
| `trading-holidays.ts` | NSE trading-holiday calendar |
| `official-series-scheduler.ts` | Wed 21:35 slot running all official-series legs |
| `regulator-data.ts` | AI sweep of regulator metrics (Mon 21:40) |
| `self-heal-service.ts` | Detects problems and applies repairs (30-min sweeps) |
| `app-improvement-service.ts` | Hourly self-improvement pass |
| `alerts-service.ts` | Evaluates engine alerts into AlertEvent rows |
| `alert-digest-service.ts` | Builds the 21:15 daily digest |
| `engine-refresh-service.ts` | 21:00 engine pass: predictions, risk, technicals, exits |
| `monte-carlo-outcome-service.ts` | 21:30 Student-t MC outcome distributions |
| `portfolio-outcome-service.ts` | 21:45 copula-MC portfolio outcomes |
| `master-evidence-store.ts` | 22:00 master evidence: IC spreads, priors, correlations |
| `pit-freeze.ts` | Mon 20:30 point-in-time universe freeze |
| `walk-forward-service.ts` | Reconstructs past monthly predictions (24–60 months) |
| `walk-forward-learn-scheduler.ts` | Monthly 22:30 walk-forward + learning ritual |
| `prediction-learn-service.ts` | Learns weights/bias/confidence from realized accuracy |
| `scoring-outcome-rows.ts` | Score snapshots + realized 12m returns for evidence |
| `peer-benchmark-history-service.ts` | Mon 20:00 sector peer-benchmark snapshots |
| `truth-archive-service.ts` | Price-vs-TRI CAGR gaps, delisted ledger, PIT attrition |
| `monthly-review.ts` | Monthly prediction-accuracy review from DB |
| `rebuild-service.ts` | Staged protected wipe/rebuild of fetched tables |
| `stock-source-flags.ts` | Stock-side fetch planning/recording |
| `user-list-research.ts` | Refreshes deep-research dossiers for watchlist tickers (2h tick) |
| `mf-multi-source-sweep` payload | tests/payloads/mf-multi-source-sweep.payload.ts (fixture) |

*(Files above with an em-dash continuation line are cross-references; every one of the 149 files is named in this table.)*

### 3.11 `prisma/` + `db/` — the data blueprint

| File | What it is |
|---|---|
| `prisma/schema.prisma` | THE data blueprint: 100 models, SQLite, `url = env("DATABASE_URL")`. Models listed in Part 4.5 |
| `prisma/seed.ts` | Honest seed: tries optional `src/db/*` seed modules; if absent (normal), seeds NOTHING and exits 0 |
| `db/schema-template.db` | Schema-only SQLite template (regenerate: `bun scripts/make-schema-template.ts`) — copied at first boot |
| `db/custom.db` | YOUR live data (never ships, never zipped — copy this one file to back everything up) |
| `db/port-memory.json` | Remembered dev/start port (created by `scripts/dev.mjs` / `start.mjs`) |

### 3.12 `masters-data/` — the 5 rule books (the single source of truth)

| File | Items | Whitelisted domain slice used by the app |
|---|---|---|
| `Saurabh Mukherjea AI_Structured.json` | 99 total | Long-term (60 items) |
| `Peter Lynch AI_Structured.json` | 4 category entries (194 whitelisted LT items) | Long-term only (his 49-item MF slice purged) |
| `Joel Greenblatt AI_Structured.json` | 202 total | Short-term (36 items; Magic-Formula LT content purged) |
| `Mark Minervini AI_Structured.json` | 160 total | Swing (95 items) |
| `MONIKA HALAN AI_Structured.json` | 213 total | Mutual funds (96 items) |

Compiled by `bun scripts/gen-masters-canon.ts` into `src/lib/engine/masters-canon.ts` (481 whitelisted items). NEVER hand-edit the generated file. Every item appears exactly once in the app: a measured row (cite = the JSON id) or a displayed principle.

### 3.13 `scripts/` — 31 maintenance tools

| File | What it does / when it is used |
|---|---|
| `dev.mjs` | `bun run dev:wide` launcher: port-memory (base 3000, range 20, `db/port-memory.json`) + 1GB heap + `--expose-gc` |
| `start.mjs` | Production launcher: `.next/standalone/server.js` on a port-memory port; also the Playwright webServer |
| `port-memory.mjs` | Shared port-picker library (remembered port → scan; used by dev.mjs + start.mjs) |
| `dev-daemon.sh` | Single-instance supervisor: keeps dev server alive, wipes stale `.next`, pre-warms routes |
| `dev-watchdog.sh` | Simpler loop: curl every 10s, relaunch if down, memory guard |
| `gen-masters-canon.ts` | Compiles the 5 masters-data JSONs into `src/lib/engine/masters-canon.ts` (run whenever masters-data changes) |
| `regen-wiring-map.ts` | Regenerates WIRING-MAP.md GEN blocks; `--check` = drift gate (post-flight of every wiring task) |
| `version-sync.ts` | Version gate: package.json = tauri.conf.json = Cargo.toml = Cargo.lock = public zip name |
| `rollback-check.sh` | Pre-flight: version triangle + zip sidecars; exit 0 = proceed |
| `build-release-zip.ts` | Builds `public/CP INvest V<ver>.zip` + `.sha256` (owner order only) |
| `assemble-desktop.mjs` | Packs standalone build + seed DB + portable node.exe into `src-tauri/app/` (+ sidecar); `--check` validates; `--webview2 <dir>` embeds fixed runtime |
| `make-icon.mjs` | Renders `src-tauri/app-icon.png` from the brand SVG (sharp) |
| `make-schema-template.ts` | Regenerates `db/schema-template.db` (schema-only) |
| `e2e-seed.ts` | Seeds the RELIANCE demo tape for e2e tests (used by Playwright global-setup) |
| `insert-reliance-demo-tape.ts` | Upserts 68 deterministic RELIANCE bars (the demo tape) |
| `import-grind.mjs` | Long-running sharded bulk universe importer (40-company batches, time-budgeted) |
| `import-no-fy.mjs` | One-shot import for N companies lacking FinancialYear rows |
| `fetch-all-runner.ts` | Detached FETCH-ALL runner with JSON heartbeat lines |
| `fetch-review-battery.ts` | Post-sweep audit: stage statuses, table counts, zombie-row check |
| `data-fetch-simulation.ts` | Stress harness: runs every fetcher with real HTTP + probes read-only APIs |
| `perf-check-fetch.ts` | One real timing pass over every network leg (NSE lane, BSE lane) |
| `probe-sources.ts` | Probes all 57 source homepages + endpoints → `/tmp/source-probe.json` |
| `scan-sources.mjs` | Simpler GET scanner over the source directory |
| `api-smoke.ts` | Probes all 127 API routes on localhost:3000 (PASS/ALIVE/FAIL table) |
| `coverage-gate.ts` | Coverage floor: new files ≥80% lines (472-file exempt list) |
| `assertion-watch.ts` | `!` non-null assertion ratchet vs `assertion-baseline.json` |
| `perf-budget.ts` | TTFB/page-weight/chunk budgets at 110% of baseline |
| `sandbox-recovery.ts` | Post-reboot repair: file modes, `.env` append, demo-DB reseed |
| `iml-crosscheck.ts` | Cross-checks masters-data JSONs against the source library zip |
| `complete-delete-all.ts` | Implements the in-app delete-all (row-counts ~60 tables, protects holding-referenced companies) |
| `gen-scan-literals.ts` | Prints ready-to-paste TS literals from `/tmp/source-probe.json` |

### 3.14 `src-tauri/` — the Windows desktop + Android shells (Tauri 2)

| File | What it is |
|---|---|
| `tauri.conf.json` | Tauri 2 config v1.1.48 (`com.cpinvest.terminal`): frontendDist `mobile-ui`, strict CSP (localhost only), updater plugin (pubkey + GitHub `latest.json`), NSIS-only bundle with `resources: ["app/**/*"]` (list form — REQUIRED), external sidecar `binaries/app-server`, perMachine install |
| `Cargo.toml` | Rust crate `cp-invest` v1.1.48; desktop-only shell + updater deps (target-gated `not(android|ios)`) |
| `src/lib.rs` | The whole shell logic (~500 lines): desktop `bootstrap()` — verifies installed `app/server.js` payload, seeds first-run DB (never overwrites), activates AI config, picks port **14200–14220** (`port-memory.json` in app data), spawns the node sidecar, tails stderr into rotating `logs/terminal.log`, waits ≤90s for TCP, opens the webview window; 6-hourly update check (NOTIFY only, never installs); kills sidecar on exit |
| `src/main.rs` | 5-line entry: windows_subsystem attr + `cp_invest::run()` |
| `build.rs` | Compile-time payload guard: panics if any canary (`app/server.js`, `app/.next/static`, `app/db/custom.db`) is missing; validates the resources list form; mobile targets skip guards |
| `capabilities/default.json` | Desktop capability: core + `shell:allow-execute` scoped ONLY to the sidecar binary + notification + updater |
| `capabilities/mobile.json` | Android capability: core + notification only |
| `tauri.android.conf.json` | Android overlay: empties `externalBin`/`resources` (sidecar payload stripped from APK); mobile "main" window |
| `mobile-ui/index.html` | The single-file Android pairing page: type your server address (e.g. `192.168.1.20:3000`), validates, keeps 5 recents in localStorage, redirects the webview |
| `icons/` | Full icon set: Windows ico + Square* tiles, macOS icns, Linux PNGs (32–512), Android mipmaps (mdpi→xxxhdpi), iOS AppIcon sizes |

Desktop data folder (Windows): `%APPDATA%\com.cpinvest.terminal\` — `custom.db`, `backups/`, `logs/` (terminal.log + app.log), `.z-ai-config`, `port-memory.json`, `coffeecan-reports/*.pdf`. Installing a new version never touches this folder.

### 3.15 `tests/` — 455 test files + 6 e2e specs

Naming mirror convention: `tests/engine/<name>.test.ts` ↔ `src/lib/engine/<name>.ts` · `tests/lib/<name>.test.ts` ↔ `src/lib/<name>.ts` or `src/lib/market-data/<name>.ts` · `tests/api/<name>-api.test.ts` ↔ `src/app/api/<name>/route.ts`. To test any module, add the mirrored test file.

| Area | Files | What it covers |
|---|---|---|
| `tests/engine/` | 223 (+ `fixtures.ts`) | Math pins: every engine's formulas against hand-derived answers |
| `tests/api/` | 53 (+ `prediction-snap-fixture.ts`) | Route handlers invoked directly with module-mocked dependencies |
| `tests/lib/` | 179 (+ `test-helpers.ts`) | Services + market-data fetch/verify/store lanes |
| `tests/e2e/` | 6 specs (17 tests) | Full browser walks (Playwright) |
| `tests/payloads/` | 1 | `mf-multi-source-sweep.payload.ts` fixture |
| `tests/preload.ts` | — | Bun test preload: redirects DATABASE_URL to a throwaway `/tmp/cc-test-sandbox.db`, sets `CC_TEST_RUNNER=1` + `CC_AI_SIMULATE_KEYLESS=1` |
| `tests/helpers/` | 3 | `fake-prisma-db.ts` (in-memory Prisma-like query engine), `rng.ts` (seeded randomness), `ai-config-fixture.ts` (temp AI config) |
| `tests/e2e/global-setup.ts` + `helpers.ts` | — | Seeds RELIANCE demo data before specs; API helpers for specs |
| 6 e2e specs | — | `boot` (terminal boots, zero page errors) · `tour` (5-step first-run tour) · `stock-card` (RELIANCE dossier renders) · `data-import` (broker CSV import) · `rules` (investor-rules panel) · `export-reports` (PDF download) |

### 3.16 `public/` + `.github/workflows/`

| Path | What it is |
|---|---|
| `public/logo.svg` | The app logo (dark-slate rounded square, emerald candlesticks, amber ₹) |
| `public/robots.txt` | Robots policy |
| `public/CP INvest V<ver>.zip` + `.sha256` | The release zip (built by `scripts/build-release-zip.ts`; git-tracked; NOT present in this checkout — built on demand) |
| `.github/workflows/build-windows.yml` | CI: push to main + `v*` tags + manual → bun install → version-sync → Prisma → `next build --webpack` → portable Node → assemble → tauri NSIS → smoke test (install, poll DB+port, screenshot, uninstall) → artifact + GitHub Release on tags |
| `.github/workflows/build-windows-offline.yml` | Manual dispatch only: same pipeline + WebView2 fixed-runtime embed (~440MB bigger offline installer) |

### 3.17 Folders that belong to THIS machine's sandbox (not the app)

These exist in `/home/z/my-project` but are NOT part of the CP INvest app. Do not document or modify them as app code:

| Folder | What it is |
|---|---|
| `.zscripts/` | The sandbox's dev-server supervisor scripts + logs (currently empty) |
| `.git/`, `.next/`, `node_modules/` | Repo, build cache, dependencies |
| `mini-services/` | Sandbox mini-services folder (empty) |
| `skills/` | AI skills reference folder |
| `upload/`, `download/` | Sandbox file-transfer folders (the app zip arrived in `upload/`) |
| `tool-results/` | Agent tool output captures |

---

## PART 4 — THE WIRING (what connects to what)

### 4.1 The golden wiring chain

```
VIEW (src/components/terminal/*-view.tsx)
  -> fetch("/api/<route>")            -- the ONLY way views get data
ROUTE (src/app/api/<route>/route.ts)
  -> imports engines/services          -- always via the "@/lib/..." alias
ENGINE (src/lib/engine/<name>.ts)     -- pure math, reads plain objects
SERVICE (src/lib/*.ts / market-data)  -- talks to Prisma via src/lib/db.ts
DB (prisma models in db/custom.db)
```

**Invariants:**
- Views NEVER import engines or `db` directly — only `fetch("/api/...")`.
- Engines NEVER import React or Prisma — they receive plain objects (built by `analytics-service.ts` / `index.ts`).
- Routes import from `@/lib/*` only (never relative `../lib`).
- New view? Add it to `app-shell.tsx` `View` union + `page.tsx` lazy import + optional hash entry.

### 4.2 View → API map (which view fetches which routes)

| View (component) | Routes it fetches |
|---|---|
| overview (`overview-view.tsx`) | `/api/overview`, `/api/goal`, `/api/exit-signals`, `/api/regime-snapshot`, `/api/brain`, `/api/risk/portfolio`, `/api/signals/ledger` |
| live (`live-market-view.tsx`) | `/api/live/universe` |
| liveStock (`live-stock-view.tsx`) | `/api/live/stock`, `/api/live/analysis`, `/api/risk` |
| research (`daily-research-view.tsx`) | `/api/research` |
| events (`events-view.tsx`, `announcements-view.tsx`, `corporate-actions-view.tsx`, `wave-a-panels.tsx`) | `/api/announcements`, `/api/corporate-actions`, `/api/index-rebalances`, `/api/regulator-data` |
| orders (`order-tracking-view.tsx`) | `/api/orders`, `/api/orders/impact`, `/api/event-impact` |
| insider (`insider-trades-view.tsx`) | `/api/insider` |
| ipo (`ipo-view.tsx`) | `/api/ipo` |
| corpIntel (`corporate-intel-view.tsx`) | `/api/corporate-intel` |
| funds (`mutual-fund-view.tsx` + sections) | `/api/mutual-funds`, `/api/mutual-funds/{id}`, `/api/fund-positions`, `/api/fund-positions/{id}`, `/api/fund-positions/{id}/sell`, `/api/fund-overlap`, `/api/fund-tools`, `/api/fund-switch` |
| backtest (`backtest-lab-view.tsx`) | `/api/backtest` |
| predictions (`predictions-view.tsx` + accuracy panels) | `/api/engines`, `/api/prediction-accuracy`, `/api/score-evidence`, `/api/walk-forward` |
| watch (`watchlist-view.tsx`) | `/api/watchlist`, `/api/deep-research`, `/api/reports` |
| screener (`screener-view.tsx` + `nl-screener-view.tsx` + `rule-builder-view.tsx`) | `/api/sector-valuation`, `/api/nl-screener`, `/api/custom-screen` |
| signals (`signals-view.tsx`) | `/api/brain`, `/api/exit-signals`, `/api/position-sizing`, `/api/signals/ledger` |
| detail (`stock-detail-view.tsx` + sections) | `/api/risk`, `/api/estimates` (the full analytics bundle arrives from `page.tsx` via `/api/companies/[id]`) |
| best (`best-stocks-view.tsx`) | `/api/best-stocks`, `/api/companies/{id}` |
| compare (`compare-view.tsx`) | `/api/compare` |
| lab (`compounder-lab-view.tsx`) | `/api/compounder-lab` |
| planner (`planner-view.tsx`) | client-side math only |
| sankalp (`sankalp-view.tsx` + sections) | `/api/goal`, `/api/monthly-review`, `/api/regime-snapshot`, `/api/survival`, `/api/truth-archive`, `/api/brain`, `/api/exit-signals`, `/api/meta-edge`, `/api/regime-3state` |
| portfolio (`portfolio-view.tsx` + sections) | `/api/portfolios`, `/api/portfolios/{id}`, `/api/portfolios/{id}/holdings`, `/api/holdings/{id}`, `/api/holdings/{id}/sell`, `/api/holdings/{id}/thesis-review`, `/api/position-sizing`, `/api/decision-journal`, `/api/survival` |
| health (`system-health-view.tsx`) | `/api/system-health`, `/api/walk-forward`, `/api/math-audit`, `/api/system-logs` |

The full route → lib imports table (every route's exact `@/lib` dependencies) is machine-kept in **WIRING-MAP.md §2** — regenerate it with `bun scripts/regen-wiring-map.ts` after any wiring change; `--check` is the drift gate.

### 4.3 The engine registry (the manifest law)

- `src/lib/engine/registry.ts` = the single source of truth: 226 `EngineSpec` entries, `ENGINE_REGISTRY_VERSION = "1.0.129"`.
- `src/lib/engine/index.ts` = the orchestrator the API layer calls (`buildAnalytics`, `buildScreenerRow`, `applyFilters`).
- Registry census: ANALYSIS 149 · TRACKING 32 · SCORING 20 · PIPELINE 11 · FOUNDATION 8 · VALUATION 3 · RULES 2 · TEST 1.
- Every entry carries `testFile` — the registry and tests must stay in lockstep (registry.test.ts + engine-refresh.test.ts pin it).

### 4.4 The 100 database models (grouped by what they hold)

All in `prisma/schema.prisma`. Alphabetical list: `AlertEvent · AnalystEstimateSnapshot · Announcement · AppSetting · BenchmarkRow · BhavcopyArchiveRow · BrainCallRow · BseBhavcopyRow · BseDeliveryRow · BulkBlockDeal · CapexProject · Company · CompanyOrder · ConcallTranscript · CorporateActionRow · CreditRatingSnapshot · DailyDigest · DataSourceFlag · DecisionJournalEntry · DeepResearchRow · DeliveryStatRow · DividendEvent · EarningsDate · FdaApprovalRow · FdaRecallRow · FinancialYear · FnoBanRow · FoBhavcopyRow · FpiSectorFlowDay · FundHolding · FundHoldingsCheck · FundLot · FundManagerEvent · FundNavPoint · FundPosition · FundProjection · FundSale · FundScenarioOutcome · FundStyleSnapshot · FundUniverseChange · GoalProfile · GoalProfileLog · GoalSnapshot · GoogleTrendRow · HealAction · Holding · ImprovementSuggestion · IndexMembershipRow · IndexRebalanceEvent · IpoEvent · LegalProceedingRow · LenderMetricSnapshot · LiveStock · MarketBreadthRow · MarketFlowDay · MarketIndicatorPoint · MfDividendEvent · MonteCarloOutcome · MonthlyDiaryRow · MutualFund · OrderBookYear · OrderWin · ParticipantOiRow · PeerBenchmarkSnapshot · PITUniverseRow · Portfolio · PortfolioOutcomeSnapshot · PredictionSnapshot · ProblemLog · QuarterlyBalanceSheetRow · QuarterlyEstimateRow · QuarterlyResult · RatingActionRow · RegulatorDataPoint · ResearchDay · ResearchResult · SaleRecord · SastTrade · ScoreChangelog · ScoreSnapshotRow · SebiOrderRow · SectorIndexPoint · SectorValuationYear · SegmentResult · SentimentSnapshot · ShareholdingSnapshot · ShortInterestRow · SignalOutcome · SignalRecord · SlbBhavcopyRow · StockPricePoint · SubsidiaryFinancial · SurveillanceFlag · SurveillanceFlagHistory · ThesisReview · TradeLot · TradingHoliday · VerificationLog · WatchlistItem · WeightLearnLog`

Grouped by purpose (for finding fast):
- **Companies + fundamentals:** Company, FinancialYear, LiveStock, QuarterlyResult, QuarterlyBalanceSheetRow, SegmentResult, SubsidiaryFinancial, ShareholdingSnapshot, OrderBookYear
- **Prices:** StockPricePoint, BenchmarkRow, SectorIndexPoint, BseBhavcopyRow, DeliveryStatRow, BhavcopyArchiveRow, FoBhavcopyRow, SlbBhavcopyRow
- **Events/trackers:** Announcement, CorporateActionRow, CompanyOrder, OrderWin, SastTrade, IpoEvent, BulkBlockDeal, InsiderTrades (SastTrade), IndexRebalanceEvent, IndexMembershipRow, RatingActionRow, CreditRatingSnapshot, LegalProceedingRow, SebiOrderRow, SurveillanceFlag(+History), EarningsDate, DividendEvent, MfDividendEvent
- **Funds:** MutualFund, FundNavPoint, FundHolding(+Check), FundPosition, FundLot, FundSale, FundManagerEvent, FundStyleSnapshot, FundUniverseChange, FundProjection, FundScenarioOutcome
- **Scores + predictions:** ScoreSnapshotRow, ScoreChangelog, PredictionSnapshot, MonteCarloOutcome, PortfolioOutcomeSnapshot, WeightLearnLog, SignalRecord, SignalOutcome, BrainCallRow
- **User's own money:** Portfolio, Holding, TradeLot, SaleRecord, GoalProfile(+Log), GoalSnapshot, WatchlistItem, DecisionJournalEntry, ThesisReview
- **Research:** ResearchDay, ResearchResult, DeepResearchRow, DailyDigest
- **Macro/regulator:** MarketIndicatorPoint, MarketFlowDay, MarketBreadthRow, FpiSectorFlowDay, RegulatorDataPoint, GoogleTrendRow, SectorValuationYear, AnalystEstimateSnapshot, QuarterlyEstimateRow, PITUniverseRow, PeerBenchmarkSnapshot
- **System:** AppSetting, DataSourceFlag, VerificationLog, ProblemLog, HealAction, ImprovementSuggestion, TradingHoliday, FnoBanRow, ParticipantOiRow, ShortInterestRow, FdaApprovalRow, FdaRecallRow, MonthlyDiaryRow, CapexProject, ConcallTranscript, LiveStock

### 4.5 The five masters' rule wiring (exact files)

| Master | Rules source JSON | Canon (GENERATED) | Scoring engine | Where shown |
|---|---|---|---|---|
| Saurabh Mukherjea (LT) | `masters-data/Saurabh Mukherjea AI_Structured.json` (60 LT items) | `MUKHERJEA_CANON` in masters-canon.ts | `engine/saurabh-mukherjea.ts` | investor-rules-panel |
| Peter Lynch (LT) | `masters-data/Peter Lynch AI_Structured.json` (194 LT items) | `LYNCH_CANON` | `engine/peter-lynch.ts` | investor-rules-panel |
| Joel Greenblatt (ST) | `masters-data/Joel Greenblatt AI_Structured.json` (36 ST items) | `GREENBLATT_CANON` | `engine/joel-greenblatt.ts` (principles shown; score WITHHELD — no deal facts stored) | investor-rules-panel |
| Mark Minervini (SW) | `masters-data/Mark Minervini AI_Structured.json` (95 SW items) | `MINERVINI_CANON` | `engine/swing-patterns.ts` + swing-* family + `swing-board.ts` | swing panels, Brain card |
| Monika Halan (MF) | `masters-data/MONIKA HALAN AI_Structured.json` (96 MF items) | `HALAN_CANON` | `engine/mf-investor-scores.ts` | fund views, best-funds |

Long-term consensus (Mukherjea + Lynch ONLY): `engine/investor-rules.ts` (`bayesianConsensusOf`), fund composite mirrors Halan alone. Every canon item appears exactly once in the app: a measured row (cite = JSON id) or a displayed principle.

### 4.6 The 57 data sources (directory)

Full machine table: WIRING-MAP.md §6 (`bun scripts/regen-wiring-map.ts`). Quick map of which source feeds what:

| Group | Sources |
|---|---|
| Exchanges + regulators (LIVE-FETCH) | BSE India, NSE India (search-angle), SEBI, NSDL, CDSL, IBBI, SAT, PIB, PPAC, USFDA |
| Fundamentals backbone | Screener.in (PRIMARY), Yahoo Finance, Google Finance, TradingView, Groww, Tickertape |
| Mutual funds | AMFI, MFAPI.in, Groww, Paisabazaar, Advisorkhoj, ET (via mf-sources) |
| News/sentiment | Google News, Moneycontrol RSS, PIB, ValuePickr, Google Trends |
| Macro/official series | RBI, CCIL, NPCI, TRAI, SIAM, CEA, IMD, GST, MoSPI, TradingEconomics |
| Ratings/litigation | CRISIL, ICRA, CareEdge, India Ratings, Trendlyne, NCLT, eCourts, CIBIL |
| AI-researched (SEARCH-ANGLE/AI-SOURCED) | Tijori, AlphaStreet, ResearchBytes, StockEdge, AmbitionBox, Livemint/ET, and 15 more |

Integration kinds: LIVE-FETCH 16 (a fetcher exists in market-data/) · SEARCH-ANGLE 24 (AI web-search angle queries it) · AI-SOURCED 17 (facts arrive through AI research passes).

---

## PART 5 — CHANGE RECIPES (if you change X, update Y)

> These recipes are the law of the house. They come from AGENTS.md (binding) + the wiring map maintenance law (Rule 19). Read AGENTS.md itself before any task — this section is only the quick reference.

### 5.1 Add a new engine (calculation module)

1. Create `src/lib/engine/<name>.ts` — pure TS, no React, no Prisma; use `math.ts` for all arithmetic.
2. Register it in `src/lib/engine/registry.ts` (`ENGINES` array: id, name, category, file, purpose, entryPoints, testFile, auto, ai?) and bump `ENGINE_REGISTRY_VERSION` (one patch per engine-changing task — Rule R6).
3. If the API needs it: wire it through `src/lib/engine/index.ts` (the orchestrator) — never import engines directly in routes.
4. Write the mirror test `tests/engine/<name>.test.ts` (hand-derived known answers).
5. Add a health check in `src/lib/market-data/self-heal-service.ts` if it is a pipeline engine.
6. Regenerate the wiring: `bun scripts/regen-wiring-map.ts` (then `--check` must pass).
7. If it introduces a formula: extend `engine/formula-audit.ts` self-tests (math-audit must stay green).

### 5.2 Add a new API route

1. Create `src/app/api/<name>/route.ts`; import only from `@/lib/*`; return `{ ok, data }` / `{ ok: false, error }`.
2. Mutating/admin route? Guard with `src/lib/admin-gate.ts` (header `x-admin-token`, env `CP_INVEST_ADMIN_TOKEN`).
3. Fetches data? Use `src/lib/api-helpers.ts` body readers + the market-data fetchers (register the source in `source-registry.ts`).
4. Write the mirror test `tests/api/<name>-api.test.ts` (mock deps with `tests/helpers/fake-prisma-db.ts`).
5. Regenerate the wiring map (see 5.1 step 6). New routes appear in WIRING-MAP §2 automatically.

### 5.3 Add a new view or panel

1. Create `src/components/terminal/<name>-view.tsx` (big views follow the split convention: `-view.tsx` + `-view-sections.tsx` + `-view-types.ts` + `-view-helpers.ts`).
2. Add the view id to the `View` union in `app-shell.tsx` + sidebar `NAV_GROUPS` (+ `MOBILE_VIEWS` if phone-friendly).
3. Add a `React.lazy` import + render case in `src/app/page.tsx` (+ optional `HASH_VIEWS` entry so `#/<name>` deep links work).
4. Views fetch ONLY via `fetch("/api/<route>")` — never import engines or db.
5. Reuse `view-header.tsx`, `terminal-table.tsx`, `ui-bits.tsx`, `panel-bits.tsx`, `lazy-boundary.tsx` for consistency; honest empty states are mandatory.
6. Desktop + tablet only (Rule R7) — no phone layouts except the 8 allowed mobile views.

### 5.4 Add a new data source / fetcher

1. Create `src/lib/market-data/<source>.ts`: fetch through `http.ts`, store through Prisma + `verification-service.ts` (R9: verify before write; rejects → VerificationLog, never main tables).
2. Document the source in `data-source-directory.ts` (id, category, integration kind).
3. Register field-planning in `source-registry.ts` (which fields this source can fill) — DataSourceFlag rows then appear in the freshness strip.
4. Schedule it: add the lane to `src/lib/boot-arms.ts` (the 39-lane chain) using `slot-scheduler.ts`.
5. Write the mirror test `tests/lib/<source>.test.ts`; regenerate the wiring map.

### 5.5 Change the database schema

1. Edit `prisma/schema.prisma` (primitives only — no lists).
2. `bun run db:generate` (Prisma client) then `bun run db:push` (SQLite).
3. Regenerate the template: `bun scripts/make-schema-template.ts` (so fresh installs get the new schema).
4. Regenerate the wiring map (models list in §5 changes).

### 5.6 Change the masters' rules

1. Edit ONLY `masters-data/<Investor> AI_Structured.json` (the single source of truth; whitelist: Mukherjea+Lynch LT, Greenblatt ST, Minervini SW, Halan MF — new masters = owner only).
2. Regenerate: `bun scripts/gen-masters-canon.ts` → rewrites `src/lib/engine/masters-canon.ts` (GENERATED — never hand-edit).
3. The drift gate is `tests/engine/masters-canon.test.ts` — run it.
4. Engine score rows cite JSON ids — any measured-row UI must keep the cite law (every item appears exactly once).

### 5.7 Add any test

Mirror the source path (see 3.15). Engine tests hand-derive known answers; api tests run handlers with module mocks; lib tests cover services/fetchers. `bun run test` runs all three groups. Never touch the real DB — the preload redirects to a throwaway.

### 5.8 Version bumps + release (owner order only)

- Version triangle in lockstep: `package.json` + `src-tauri/tauri.conf.json` + `src-tauri/Cargo.toml` (+ Cargo.lock + zip name) — check with `bun scripts/version-sync.ts`.
- App patch version +1 per zip (Rule R11); engine registry version moves independently (Rule R6).
- Zip built by `bun scripts/build-release-zip.ts` → `public/CP INvest V<ver>.zip` + `.sha256`.
- Zip excludes: live DBs (only `db/schema-template.db`), `log/`, `worklog.md`, nested zips, src-tauri build output.

### 5.9 House rules that touch code (from AGENTS.md — read the full file before working)

| Rule | In one line |
|---|---|
| R0-a | ONLY the 5 whitelisted masters, in their one domain each — no non-whitelisted strategy anywhere |
| R1 | 100% English everywhere |
| R3 | Completed task → write `log/YYYY-MM-DD-<task-id>-<slug>.md` (never zip/edit `log/`) |
| R4 | Land changes in real files same task; data-dependent views → honest empty states |
| R6 | Full-stack sync: registry bump + metadata + tests + self-heal + code-links, all in one pass |
| R7 | Desktop + tablet only (HD to 4K); never build phone layouts |
| R8 | Universe = Indian stocks + mutual funds only; 4 domains only |
| R9 | Verify before write; rejected → VerificationLog, never main tables |
| R11 | Brand every user surface "CP INvest" (capital N); update the zip after every task |
| R14 | Pre-flight `bash scripts/rollback-check.sh`; end replies with a verification stamp |
| R19 | Wiring-map law: regenerate WIRING-MAP.md same task; `--check` is a gate |
| R26 | AGENTS/README/WIRING-MAP/API-KEYS are AI-only docs; dense format |
| R27 | NO comments in any code (TS/TSX/JS, Rust, YAML, TOML, Prisma, CSS, shell, configs) |

---

## PART 6 — COMMANDS AND ENVIRONMENT

### 6.1 Everyday commands

```
bun install                        install dependencies
bun run db:generate                create the Prisma client (after schema edits)
bun run db:push                    push schema -> db/custom.db
bun run dev                        dev server on http://localhost:3000 (this sandbox; tee dev.log)
bun run dev:wide                   dev launcher with port memory (base 3000, range 20)
bun run build                      production build (standalone + static + template copy)
bun run start                      run the built server (port memory)
bun run test                       engine + api + lib suites (throwaway DB; keyless AI world)
bun run test:engine                engine suite only
bun run e2e / e2e:dev              Playwright golden path (6 specs / 17 tests)
bun run lint                       ESLint
bunx tsc --noEmit                  typecheck
bun scripts/regen-wiring-map.ts    rebuild WIRING-MAP.md GEN blocks (--check = gate)
bun scripts/gen-masters-canon.ts   rebuild masters-canon.ts from masters-data
bun scripts/version-sync.ts        version triangle gate
bun scripts/api-smoke.ts           probe all 127 routes on :3000
bun run desktop:assemble|icon|build   build the Windows app (needs payload first)
```

### 6.2 This machine's sandbox specifics

- Project root: `/home/z/my-project`. The dev server runs on **port 3000** (`bun run dev`, output teed to `dev.log`). The sandbox gateway (Caddyfile, port 81) proxies to it; other ports use `?XTransformPort=`.
- `bun run dev` here = plain `next dev -p 3000 2>&1 | tee dev.log` (sandbox-safe; the zip's original script adds `RAYON_NUM_THREADS=2 NODE_OPTIONS=--max-old-space-size=1024` — both forms work on Linux).
- DATABASE_URL in `.env` is relative (`file:../db/custom.db`) and resolves against `prisma/` → `db/custom.db` — the same file the sandbox uses.
- Tests redirect the DB to a throwaway file automatically (tests/preload.ts) — they never touch your data.
- The sandbox-only folders (Part 3.17) must not be treated as app code.

### 6.3 Environment variables that change behavior

| Variable | Effect |
|---|---|
| `DATABASE_URL` | SQLite file location (`.env`); tests override to a throwaway |
| `CP_INVEST_ADMIN_TOKEN` | Enables admin-gated routes (backup, rebuild, logs-clear, self-heal, settings mutations…) via `x-admin-token` header |
| `CP_INVEST_BOOT_ARMS=0` | Skips the 39-lane boot arming |
| `CP_INVEST_VERBOSE_LOGS=1` | Restores full console logging for a debug session |
| `CC_AI_SIMULATE_KEYLESS=1` | Hermetic AI world for tests |
| `CC_AI_CONFIG_FILE` | Custom AI config path (used by test fixture) |
| `CC_TEST_RUNNER=1` | Marks test runner context |
| AI config | In-app Settings writes `.z-ai-config` next to the DB (`{"baseUrl","apiKey","model"}`); SDK lookup: app folder → `~` → `/etc` |

### 6.4 The honesty philosophy (why the app is built this way)

1. **Null-honest math** — every engine is null-safe; missing inputs give honest "no data" results, never zeros that look like answers.
2. **Verify before write (R9)** — bad data never enters main tables.
3. **Every score explains itself** — the explain engine + rule rows cite the exact master rule (JSON id) behind each verdict.
4. **Self-measurement** — the app tracks its own prediction accuracy, calibration, and coverage, and shows the evidence (prediction-accuracy, score-evidence, meta-edge).
5. **Keyless degrade** — no AI key? Search legs fall back to DuckDuckGo/Mojeek/Bing, LLM legs to regex/rule fallbacks; the app never crashes for a missing key.

---

## PART 7 — UPDATE LOG (one line per task — newest first)

| Date | Task | What changed |
|---|---|---|
| 2026-12-01 | Deep audit + dead-code sweep · V1.1.50 | Deleted 38 unused shadcn ui blocks (src/components/ui/ 48→10) + dead hooks (use-toast, use-mobile) + dead Tailwind-3 tailwind.config.ts + examples/websocket + 3 sandbox-harness .sh tests; dropped 25 unused npm dependencies (17 radix + 8 libs); lint 53→0; 9,269 tests green (engine 5,693 · api 562 · lib 3,014); code-links: 0 dead exports · 0 unresolved · 0 orphans; e2e 6/17 verified on this 4GB box (rest OOM-blocked, zero assertion failures); zip rebuilt. |
| 2026-12-01 | UI/UX/theme mathematical-consistency audit · V1.1.49 | End-to-end UI audit: light-mode palette floors rebuilt at the CSS-variable level in `globals.css` (every utility + every alpha variant now adapts, including gradients and color-mix tints — replaced 161 lines of per-class floors); chart-token colors adopted for score gradients, dossier sparklines, value-ladder markers; text tone law unified (text = 700/300 pairs, icons = 600/400, links hover 600/400); chip/notice/action-button border recipes collapsed to canonical tiers (`X-500/40` chips · `X-500/30` notices · `X-600/50` actions · `rose-500/60` validation · `hover:X-500/50`); bar fills made solid floor-covered; `w-21.5→w-22`, `duration-500→350`, `disabled:opacity` unified to 50; stale footer engine/audit counts corrected (226 engines · 1,732 known-answer checks); WIRING-MAP regenerated (pre-existing route-count drift fixed). |
| 2026-12-01 | Extract V1.1.48 into the sandbox + regenerate this doc | The full CP INvest V1.1.48 zip extracted into `/home/z/my-project` (deps installed, Prisma client regenerated, fresh DB pushed, dev server verified on :3000); PROJECT-STRUCTURE.md rewritten as the complete 1,317-file map with wiring tables and change recipes (this file). |
| 2026-12-01 | Desktop-build download removal · port memory · simple structure doc | In-app desktop-build download removed; remembered-default port memory added; this file first written in simple language; version 1.1.48. |
| 2026-12-01 | Full-app crosscheck + investor-independence audit | Every master verified standalone; scoring honesty gates panel-relative; V1.1.47. |
| 2026-12-01 | Part 2/3 — explanation engine + mutual-funds upgrade | Plain-language explanations + Monika-Halan best-fund recommendations. |
| 2026-12-01 | 5-master whitelist cut | Non-whitelisted masters fully purged; each master mapped to exactly one domain. |




