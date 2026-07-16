# AGENTS.md

# Forex Chart Desktop App

## Goal

Build a lightweight desktop application for personal use that allows viewing Forex candlestick charts, drawing on charts, and saving drawings locally.

This is **NOT** intended to be a TradingView clone. The application should focus on speed, simplicity, and maintainability.

---

# Tech Stack

## Desktop

- Electron (latest stable)
- electron-vite (build tooling — do NOT hand-roll the Electron + Vite integration)
- electron-builder (packaging)

## Frontend (renderer process)

- React
- TypeScript (strict)
- Vite
- Zustand
- TailwindCSS

## Charts

- TradingView Lightweight Charts **v5** (pin the major version — the v4 → v5 API changed:
  `chart.addSeries(CandlestickSeries, options)` replaced `chart.addCandlestickSeries()`.
  Do not mix v4 and v5 example code.)

## Main process only

- better-sqlite3 (native module — see Process Architecture)
- Native `fetch` for HTTP (no Axios; one less dependency, and all network calls live in the main process anyway)

## Testing

- Vitest for pure logic (candle conversion, cache gap detection, coordinate math)
- Manual checklist for UI features

---

# Process Architecture (READ THIS FIRST)

This is the most important section. Getting it wrong means rewriting half the app.

## Rules

1. **better-sqlite3 runs ONLY in the Electron main process.** It is a native Node module. It cannot and must not be imported in the renderer. It must be rebuilt against Electron's Node version (`electron-rebuild` / electron-builder handles this).
2. **All network calls happen ONLY in the main process.** This avoids CORS entirely and keeps the OANDA token out of the renderer.
3. **The renderer never touches the database, the network, or the filesystem.** It talks to the main process exclusively through a typed IPC bridge exposed via `contextBridge` in `preload.ts`.
4. **Security settings are non-negotiable:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` where possible. Never "fix" an import error by enabling `nodeIntegration`.

## Data flow

```
┌─────────────────────────────┐
│   Renderer (React + Zustand)│
│   Chart + Drawing UI        │
└──────────────┬──────────────┘
               │  typed IPC (contextBridge)
┌──────────────┴──────────────┐
│        Main process         │
│  ┌────────────┐ ┌─────────┐ │
│  │ CandleRepo │ │ Drawing │ │
│  │ + Cache    │ │ Repo    │ │
│  └─────┬──────┘ └────┬────┘ │
│        │             │      │
│  OandaProvider   SQLite     │
└─────────────────────────────┘
```

## IPC contract (single source of truth)

Define once in `shared/ipc.ts`, import from both sides:

```ts
interface IpcApi {
  getCandles(req: { symbol: string; timeframe: Timeframe; from: number; to: number }): Promise<Candle[]>
  listDrawings(symbol: string, timeframe: Timeframe): Promise<Drawing[]>
  saveDrawing(d: Drawing): Promise<Drawing>
  deleteDrawing(id: string): Promise<void>
  getSetting(key: string): Promise<string | null>
  setSetting(key: string, value: string): Promise<void>
}
```

---

# Project Structure

```
forex-chart/
    electron/
        main.ts
        preload.ts
        db/            # SQLite init, migrations, repositories
        providers/     # MarketDataProvider interface + OandaProvider
        ipc/           # IPC handler registration
    shared/            # Types shared by main + renderer (Candle, Drawing, IpcApi)
    src/               # Renderer ONLY — no Node imports
        components/
        charts/        # Chart wrapper + drawing primitives
        hooks/
        stores/
        utils/
    assets/
    package.json
```

Note: there is deliberately no `src/database/` or `src/services/` making network calls. That code lives in `electron/`.

---

# Conventions

- **All timestamps are UTC epoch seconds** (Lightweight Charts' native unit). Convert at the provider boundary, never downstream.
- **Symbols** are stored internally in OANDA format (`EUR_USD`). The UI displays `EUR/USD`. One mapping function in `shared/`, used everywhere.
- **Timeframes** use one canonical enum: `M1 M5 M15 M30 H1 H4 D` (matches OANDA granularities directly).
- Drawings are stored in **chart coordinates (time + price), never pixels.** Pixel coordinates break the moment the user pans or zooms.

---

# Development Principles

- Offline-first. Cache everything. Never request the same candle twice.
- Application should start in under 2 seconds.
- Avoid unnecessary abstractions.
- Build one feature at a time; every feature independently testable.
- The renderer must remain runnable against a `MockProvider` (no network, no OANDA account) at all times.

---

# Milestone 1 — Bootstrap

- Scaffold with electron-vite (React + TS template)
- TailwindCSS
- ESLint + Prettier + strict tsconfig
- Verify hot reload and production build
- Verify security flags (contextIsolation on, nodeIntegration off)

Deliverable: app opens to a blank window; `npm run build` produces a runnable app.

---

# Milestone 2 — IPC Bridge + SQLite Foundation

Do this BEFORE charts. Everything else depends on it.

- Install better-sqlite3; confirm native rebuild works in both dev and packaged builds (this is a classic failure point — verify early, not in Milestone 19)
- DB file in `app.getPath('userData')`
- Schema (created idempotently on startup):

```sql
CREATE TABLE IF NOT EXISTS candles (
  symbol     TEXT NOT NULL,
  timeframe  TEXT NOT NULL,
  ts         INTEGER NOT NULL,   -- UTC epoch seconds
  open REAL NOT NULL, high REAL NOT NULL,
  low  REAL NOT NULL, close REAL NOT NULL,
  volume INTEGER NOT NULL,
  PRIMARY KEY (symbol, timeframe, ts)
);

CREATE TABLE IF NOT EXISTS synced_ranges (
  symbol    TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  from_ts   INTEGER NOT NULL,
  to_ts     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS drawings (
  id         TEXT PRIMARY KEY,
  symbol     TEXT NOT NULL,
  timeframe  TEXT NOT NULL,
  type       TEXT NOT NULL,      -- 'hline' | 'trendline'
  data       TEXT NOT NULL,      -- JSON: points in (ts, price)
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

- Wire preload `contextBridge` + `ipcMain.handle` for the full `IpcApi`
- Renderer round-trip test: set/get a setting through IPC

Deliverable: typed IPC works end-to-end; DB auto-initializes; packaged build still opens (native module verified).

---

# Milestone 3 — Chart Shell

- Install `lightweight-charts@^5`
- `Chart.tsx`: empty candlestick chart, dark background, crosshair, time + price scales, resizes with window (use `ResizeObserver`, and call `chart.remove()` on unmount — Lightweight Charts leaks if you don't)

Deliverable: responsive empty chart.

---

# Milestone 4 — Provider Interface + MockProvider

```ts
interface MarketDataProvider {
  getCandles(symbol: string, timeframe: Timeframe, from: number, to: number): Promise<Candle[]>
}
```

- Lives in `electron/providers/`. Never called from the renderer.
- Implement `MockProvider` generating deterministic synthetic candles. This unblocks ALL chart/drawing work without network or credentials, and is what tests run against.

Deliverable: chart renders MockProvider candles end-to-end through IPC.

---

# Milestone 5 — OandaProvider

- Endpoint: `https://api-fxpractice.oanda.com` (practice) / `api-fxtrade` (live) — make it a setting, default practice
- Auth: `Authorization: Bearer <token>`
- **Token storage:** entered once in the UI, stored via Electron `safeStorage` (encrypted) in the settings table. Never in source, never in a committed `.env`, never exposed to the renderer in plaintext.
- `GET /v3/instruments/{instrument}/candles` with `granularity`, `from`, `to`, `price=M` (mid)
- **Max 5000 candles per request** — paginate when the range is larger
- Skip candles where `complete: false`
- Retries with exponential backoff; surface a typed error (`AuthError | RateLimitError | NetworkError`) instead of throwing raw

Deliverable: real EUR_USD H1 candles render.

---

# Milestone 6 — Candle Cache

The naive approach ("look for missing timestamps") is wrong for forex: **markets close on weekends and holidays.** Absent candles are not necessarily missing candles, and treating them as missing causes an infinite re-download loop.

Correct approach — track what you've synced, not what exists:

```
Request (symbol, timeframe, from, to)
  ↓
Compare against synced_ranges (merged intervals)
  ↓
Fetch ONLY unsynced sub-ranges from provider
  ↓
INSERT OR REPLACE candles; merge the range into synced_ranges
  ↓
Serve everything from SQLite
```

- Interval-merge logic is pure and must have Vitest coverage (this is the most bug-prone code in the app)
- The most recent candle of a live period is incomplete — never mark "now" as synced; always refetch the head

Deliverable: second load of the same range makes zero API calls; works fully offline on cached data.

---

# Milestone 7 — Symbol Search + Timeframes

- Search box over a hardcoded list: EUR_USD, GBP_USD, USD_JPY, GBP_JPY, AUD_USD, USD_CAD, USD_CHF, XAU_USD (display with `/`)
- Timeframe switcher: M1 M5 M15 M30 H1 H4 D
- Changing either refetches through the cache and re-renders

Deliverable: switching symbol/timeframe works and hits cache when warm.

---

# Milestone 8 — Drawing Layer

**Use Lightweight Charts v5 Series Primitives (the official plugin API) — not a hand-rolled transparent canvas overlay.**

Rationale: a separate overlay canvas must be kept in sync with pan/zoom/resize manually and always drifts. Primitives render inside the chart's own draw cycle and get coordinate conversion (`timeScale().timeToCoordinate`, `series.priceToCoordinate`) plus z-ordering for free. The official plugin examples include trend lines — start from those patterns.

- Drawings live in (time, price) space; pixel conversion happens only at render time inside the primitive
- A `DrawingManager` owns the active tool state (none / hline / trendline) and hit-testing

Deliverable: primitive-based drawing infrastructure renders a hardcoded test line that stays glued to price/time through pan and zoom.

---

# Milestone 9 — Horizontal Line Tool

Click → line at that price → persisted via IPC → survives app restart.

---

# Milestone 10 — Trend Line Tool

Click (point 1) → move (preview) → click (point 2) → persisted → survives restart.

---

# Milestone 11 — Drawing Selection & Editing

- Hit-test on click (in pixel space, tolerance ~6px)
- Selected state: highlight + drag handles
- Move (whole line or endpoints), delete (Del key / context action)
- Every mutation persists immediately (debounce drag-move writes to ~250ms)

Deliverable: fully editable, persistent drawings.

---

# Milestone 12 — Theme

Dark mode only.

```
Background   #111827
Grid         #1f2937
Bull candle  #22c55e
Bear candle  #ef4444
```

---

# Milestone 13 — Settings & Session Restore

Persist via settings table: last symbol, last timeframe, window size/position, OANDA environment. Restore all on launch.

---

# Milestone 14 — Error Handling

Recover gracefully (visible non-blocking notice, no crash, cached data still shown) from: network timeout, API unavailable, invalid/expired token, rate limit, invalid response, database locked, no internet.

Rule: offline with a warm cache must be indistinguishable from online except for missing newest candles.

---

# Milestone 15 — Packaging (macOS only)

- electron-builder, `dmg` + `zip` targets, arm64 (and x64 only if needed)
- Verify better-sqlite3 works in the packaged app (asarUnpack native modules)
- Code signing/notarization NOT required for personal use — document the right-click-Open / `xattr -dr com.apple.quarantine` step instead
- Windows/Linux targets are out of scope (they require their own build environments; revisit only if actually needed)

Deliverable: installable .dmg that runs on this Mac.

---

# Future Enhancements (not MVP)

Multiple charts, watchlist, price alerts, economic calendar, position size calculator, risk calculator, trading journal, session overlays, screenshot tool, keyboard shortcuts, live streaming prices (OANDA pricing stream), additional providers.

---

# Coding Standards

- Strict TypeScript everywhere; `shared/` types are the single source of truth across processes
- ESLint + Prettier
- Functional React components only
- Small reusable functions; no duplicated business logic
- Pure logic (interval merging, candle conversion, coordinate math) separated from I/O so it's unit-testable

---

# Testing Checklist (every milestone)

- Works after restart
- Works offline with cached data
- No console errors (renderer AND main process)
- Responsive UI during data loads
- Chart cleanup verified (no leak on unmount/symbol switch)
- `tsc --noEmit` clean, lint clean
- Vitest suite passes
- **Packaged build still launches** (catch native-module and path issues immediately, not at the end)

---

# Definition of Done

The application allows a user to:

✅ Open the desktop application
✅ Search for any supported Forex pair
✅ View historical candlestick charts (real OANDA data)
✅ Change timeframes
✅ Pan and zoom
✅ Draw horizontal lines and trend lines
✅ Select, move, and delete drawings
✅ Restore drawings and session on restart
✅ Cache market data locally; zero repeat API calls for warm ranges
✅ Run fully offline against cached data

---

# Agent Workflow

For each milestone:

1. Read the milestone requirements.
2. Break the work into small implementation tasks.
3. Implement only the current milestone.
4. Write clean, typed, maintainable code.
5. Add error handling.
6. Run Vitest + typecheck + lint; verify the feature manually.
7. Verify the packaged build still launches.
8. Commit with a descriptive message.
9. Do not begin the next milestone until the current one is complete and verified.

Never skip milestones or introduce future features prematurely. Never enable `nodeIntegration` or import Node modules in the renderer to "make something work."
