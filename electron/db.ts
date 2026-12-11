/**
 * electron/db.ts
 * SQLite initialization — hardened for production:
 *   - Creates all userData subdirectories (logs/, backups/) on first launch
 *   - Runs additive migrations for new columns without breaking existing DBs
 *   - Uses PRAGMA table_info to safely detect existing columns
 */

import Database from 'better-sqlite3';
import { app } from 'electron';
import path from 'path';
import fs from 'fs';

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

/**
 * Ensure required subdirectories exist under userData.
 * Called before initDb() so electron-log and backup dirs are ready.
 */
export function ensureUserDataDirs(): void {
  const userDataPath = app.getPath('userData');
  for (const sub of ['logs', 'backups']) {
    const dir = path.join(userDataPath, sub);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

/**
 * Run additive migrations on an existing DB.
 * Each migration is idempotent — it checks if the column already exists
 * via PRAGMA table_info before running ALTER TABLE.
 */
function runMigrations(database: Database.Database): void {
  // Helper: check if a column exists in a table
  function hasColumn(table: string, column: string): boolean {
    const info = database.pragma(`table_info(${table})`) as Array<{ name: string }>;
    return info.some((col) => col.name === column);
  }

  // ---- settings: add print_width (Thermal / A5 / A4) ----
  if (!hasColumn('settings', 'print_width')) {
    database.exec("ALTER TABLE settings ADD COLUMN print_width TEXT NOT NULL DEFAULT 'thermal'");
    console.log('[DB] Migration: added settings.print_width');
  }

  // ---- bills: add shop-info snapshot columns for reprint fidelity ----
  const snapColumns = [
    'snap_shop_name',
    'snap_address',
    'snap_phone',
    'snap_gst',
  ] as const;

  for (const col of snapColumns) {
    if (!hasColumn('bills', col)) {
      database.exec(`ALTER TABLE bills ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
      console.log(`[DB] Migration: added bills.${col}`);
    }
  }
}

/**
 * Initialize the SQLite DB.
 * Creates all tables if they don't exist, then runs additive migrations.
 * Safe to call on both a fresh DB and an existing one.
 */
export function initDb(): void {
  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'billing.db');

  console.log('[DB] Opening database at:', dbPath);

  db = new Database(dbPath, {
    verbose: process.env.NODE_ENV === 'development' ? console.log : undefined,
  });

  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // ---- Base schema (CREATE TABLE IF NOT EXISTS — safe to re-run) ----
  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        id         INTEGER PRIMARY KEY CHECK (id = 1),
        shop_name  TEXT    NOT NULL DEFAULT '',
        address    TEXT    NOT NULL DEFAULT '',
        phone      TEXT    NOT NULL DEFAULT '',
        gst_number TEXT    NOT NULL DEFAULT '',
        updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      INSERT OR IGNORE INTO settings (id) VALUES (1);
    `);

    db.exec(`
      CREATE TABLE IF NOT EXISTS items (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        item_name    TEXT    NOT NULL UNIQUE COLLATE NOCASE,
        default_rate REAL    NOT NULL DEFAULT 0,
        created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      );
    `);

    db.exec(`
      CREATE TABLE IF NOT EXISTS bills (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        bill_number  TEXT    NOT NULL UNIQUE,
        bill_date    TEXT    NOT NULL,
        bill_time    TEXT    NOT NULL,
        total_amount REAL    NOT NULL DEFAULT 0,
        created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      );
    `);

    db.exec(`
      CREATE TABLE IF NOT EXISTS bill_items (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        bill_id   INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
        item_name TEXT    NOT NULL,
        quantity  REAL    NOT NULL DEFAULT 1,
        rate      REAL    NOT NULL DEFAULT 0,
        amount    REAL    NOT NULL DEFAULT 0
      );
    `);
  })();

  // ---- Additive migrations (safe for existing DBs) ----
  runMigrations(db);

  console.log('[DB] Schema ready.');
}
