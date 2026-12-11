# BillingApp — Desktop Receipt Generator

A desktop billing/receipt generator for a single retail shop, built with Electron + React + TypeScript + Vite + Tailwind CSS, powered by a local SQLite database.

> **Windows Installer (v1.0.0):** Download [`BillingApp.Setup.1.0.0.exe`](https://github.com/singhadarsh71914-hub/billing-app/releases/download/v1.0.0/BillingApp.Setup.1.0.0.exe) from [GitHub Releases](https://github.com/singhadarsh71914-hub/billing-app/releases/tag/v1.0.0).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop shell | Electron 30 |
| UI renderer | React 18 + TypeScript + Vite 5 |
| Styling | Tailwind CSS v3 (dark mode) |
| Local database | SQLite via `better-sqlite3` |
| IPC bridge | `contextBridge` (secure, no `nodeIntegration`) |
| Fonts | Inter + JetBrains Mono (Google Fonts) |

---

## Project Structure

```
billing-app/
├── electron/                  # Main process (Node.js / Electron)
│   ├── main.ts               # BrowserWindow + IPC registration
│   ├── preload.ts            # contextBridge → exposes safe API to renderer
│   ├── db.ts                 # SQLite initialization (WAL + foreign keys)
│   ├── ipcHandlers.ts        # All IPC handler implementations
│   └── wait-for-vite.cjs     # Dev helper: waits for Vite then launches Electron
│
├── src/                       # React renderer process
│   ├── lib/
│   │   ├── types.ts          # Shared TypeScript types
│   │   ├── api.ts            # Typed wrapper around window.electronAPI
│   │   └── utils.ts          # Currency, date, time utilities
│   ├── components/
│   │   ├── Layout.tsx        # Sidebar navigation shell
│   │   ├── PageHeader.tsx    # Reusable page header
│   │   ├── ReceiptView.tsx   # Print-ready receipt (80mm thermal)
│   │   └── Toast.tsx         # Global toast notification system
│   ├── pages/
│   │   ├── Billing.tsx       # 🏠 Home — New bill creation screen
│   │   ├── History.tsx       # 📋 Bill history + reprint
│   │   ├── Items.tsx         # 📖 Price book CRUD
│   │   └── Settings.tsx      # ⚙️  Shop settings
│   ├── App.tsx               # React Router setup
│   ├── main.tsx              # ReactDOM entry point
│   └── index.css             # Tailwind + design tokens + print styles
│
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json             # Renderer TypeScript config
├── tsconfig.node.json        # Electron TypeScript config (→ dist-electron/)
├── tailwind.config.cjs
└── postcss.config.js
```

---

## First-Time Setup

```bash
# 1. Install all packages (skip native build scripts)
npm install --ignore-scripts

# 2. Install Electron binary
node node_modules/electron/install.js

# 3. Rebuild better-sqlite3 against Electron's Node ABI
npx @electron/rebuild -f -w better-sqlite3 --electronVersion 30.0.9

# 4. Compile Electron TypeScript
npx tsc -p tsconfig.node.json

# 5. Launch!
npm run dev
```

> **Why `--ignore-scripts`?**  
> Node.js v24 ships with a newer C++ standard than VS2019 can satisfy when building `better-sqlite3`. Step 3 rebuilds it against Electron's own Node version, which has prebuilt binaries.

---

## Development

```bash
npm run dev
```

This runs two processes concurrently:
- **Vite** (port 7777) — serves the React renderer with HMR
- **Electron** — waits for Vite, then opens the app window

The SQLite database is created at:
- **Windows**: `%APPDATA%\billing-app\billing.db`
- **macOS**: `~/Library/Application Support/billing-app/billing.db`
- **Linux**: `~/.config/billing-app/billing.db`

---

## Features

### 🏠 New Bill Screen (Home)
- Auto-incremented bill number (`INV-0001`, `INV-0002`, …)
- Editable date and time (defaults to now)
- Dynamic line-item rows: item name with **autosuggest** from price book, quantity, rate
- Auto-calculated row amounts and grand total in ₹
- **Save & Print**: saves atomically to SQLite then triggers `window.print()` with an 80mm thermal receipt layout

### 📋 Bill History
- All bills listed newest-first
- Search by bill number or date
- Click any bill to view line items in a modal
- Reprint any past bill

### 📖 Price Book
- Add / edit / delete items with default rates
- Used to autosuggest item names in the billing screen
- Case-insensitive UNIQUE constraint on item names

### ⚙️ Settings
- Shop name, address, phone, GST number
- Live receipt preview shows how the header will look when printed
- Persisted to SQLite on every save

---

## Database Schema

```sql
-- Singleton row for shop settings
CREATE TABLE settings (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  shop_name  TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  phone      TEXT NOT NULL DEFAULT '',
  gst_number TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Product price book
CREATE TABLE items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  item_name    TEXT NOT NULL UNIQUE COLLATE NOCASE,
  default_rate REAL NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Bill headers
CREATE TABLE bills (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_number  TEXT NOT NULL UNIQUE,
  bill_date    TEXT NOT NULL,
  bill_time    TEXT NOT NULL,
  total_amount REAL NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Bill line items (cascade delete)
CREATE TABLE bill_items (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id   INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  quantity  REAL NOT NULL DEFAULT 1,
  rate      REAL NOT NULL DEFAULT 0,
  amount    REAL NOT NULL DEFAULT 0
);
```

**Pragmas enabled on every connection:**
- `PRAGMA journal_mode = WAL` — better write performance
- `PRAGMA foreign_keys = ON` — enforce referential integrity

---

## Security Model

- `nodeIntegration: false` — renderer has no Node.js access
- `contextIsolation: true` — renderer context is sandboxed  
- `contextBridge` in `preload.ts` — only explicitly whitelisted IPC channels are accessible via `window.electronAPI`
- The renderer imports from `src/lib/api.ts` (never `window.electronAPI` directly)
