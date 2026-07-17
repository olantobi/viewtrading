# Forex Chart

A lightweight macOS desktop app for viewing Forex candlestick charts, drawing on
them, and saving drawings locally. Built with Electron + electron-vite, React,
TypeScript, Zustand, TailwindCSS, and TradingView Lightweight Charts v5.

See [AGENTS.md](./AGENTS.md) for the full architecture and milestone plan.

## Architecture

- **Main process** owns all I/O: SQLite (`better-sqlite3`), network (native
  `fetch`), and the filesystem. It never trusts the renderer with any of them.
- **Renderer** (React) is fully sandboxed and talks to main only through a typed
  `contextBridge` IPC bridge. The IPC contract lives in `shared/ipc.ts`.
- **shared/** holds types used by both processes (the single source of truth).

## Requirements

- Node.js + npm
- Xcode command line tools (for the native `better-sqlite3` rebuild)

## Install

`better-sqlite3` is a native module and must be built against **Electron's** Node
ABI, not your system Node. On machines with Python 3.12+ (no `distutils`), node-gyp
needs `setuptools`. A one-time venv handles this:

```bash
python3 -m venv .gyp-venv
./.gyp-venv/bin/pip install "setuptools<81"

export PYTHON="$(pwd)/.gyp-venv/bin/python"
npm install --ignore-scripts          # deps without building native against system Node
node node_modules/electron/install.js # fetch the Electron binary
npm run rebuild                        # build better-sqlite3 against Electron
```

`npm run rebuild` runs `electron-builder install-app-deps`, which compiles/fetches
native modules for the Electron ABI.

## Scripts

| Command             | Purpose                                        |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Dev with hot reload                            |
| `npm run build`     | Typecheck + production build                   |
| `npm start`         | Preview the production build                   |
| `npm test`          | Vitest (pure logic)                            |
| `npm run typecheck` | `tsc --noEmit` for main + renderer             |
| `npm run lint`      | ESLint                                         |
| `npm run build:mac` | Package a macOS `.dmg` / `.zip`                |

## Packaging (macOS)

`npm run build:mac` produces `release/Forex Chart-<version>-arm64.dmg` and a
matching `.zip` (Apple Silicon). The native `better-sqlite3` binary is unpacked
from the asar archive so it loads at runtime.

The build is **not code-signed or notarized** (personal use). macOS Gatekeeper
will block it on first launch. To open it:

- Right-click the app → **Open** → **Open** in the dialog, **or**
- Clear the quarantine attribute:

  ```bash
  xattr -dr com.apple.quarantine "/Applications/Forex Chart.app"
  ```

Windows/Linux targets are out of scope.

## First-run: connecting OANDA

The app runs offline against a deterministic mock provider with no setup. To use
real data, open **Settings (⚙)**, choose the environment (practice/live), and
paste an OANDA API token. It is stored encrypted via the OS keychain and never
leaves the main process.
