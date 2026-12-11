/**
 * electron/backup.ts
 * Database backup utilities — auto-backup on launch (keeps last 7),
 * and manual backup to a user-chosen path via dialog.showSaveDialog.
 */

import path from 'path';
import fs from 'fs';
import { app, dialog, BrowserWindow } from 'electron';
import { getDb } from './db';
import { log } from './logger';

const MAX_BACKUPS = 7;

/**
 * Called automatically on every app launch (after DB init).
 * Creates a timestamped backup in userData/backups/ and prunes old ones.
 */
export async function autoBackup(): Promise<void> {
  const backupsDir = path.join(app.getPath('userData'), 'backups');

  try {
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }

    // Timestamp in a filename-safe format: 2024-01-15T14-30-00
    const ts = new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/:/g, '-');
    const backupPath = path.join(backupsDir, `billing-${ts}.db`);

    // better-sqlite3's built-in online backup — safe to call while DB is open
    const db = getDb();
    await db.backup(backupPath);
    log.info(`[Backup] Auto-backup created: ${backupPath}`);

    pruneOldBackups(backupsDir);
  } catch (err) {
    // Log but never crash on backup failure — the app must start regardless
    log.error('[Backup] Auto-backup failed:', err);
  }
}

/**
 * Removes all but the newest MAX_BACKUPS backup files.
 */
function pruneOldBackups(backupsDir: string): void {
  try {
    const files = fs
      .readdirSync(backupsDir)
      .filter((f) => f.startsWith('billing-') && f.endsWith('.db'))
      .sort() // ISO timestamps sort lexicographically = chronologically
      .reverse(); // newest first

    for (const file of files.slice(MAX_BACKUPS)) {
      fs.unlinkSync(path.join(backupsDir, file));
      log.info(`[Backup] Pruned old backup: ${file}`);
    }
  } catch (err) {
    log.error('[Backup] Failed to prune old backups:', err);
  }
}

/**
 * IPC handler: shows a native Save dialog, then copies the DB to the chosen path.
 * Returns { success, filePath } or { success: false, cancelled: true }.
 */
export async function handleManualBackup(): Promise<{
  success: boolean;
  filePath?: string;
  cancelled?: boolean;
  error?: string;
}> {
  const win = BrowserWindow.getFocusedWindow();

  const defaultName = `billing-backup-${new Date()
    .toISOString()
    .slice(0, 10)}.db`;

  const { canceled, filePath } = await dialog.showSaveDialog(win!, {
    title: 'Save Database Backup',
    defaultPath: defaultName,
    filters: [{ name: 'SQLite Database', extensions: ['db'] }],
  });

  if (canceled || !filePath) {
    return { success: false, cancelled: true };
  }

  try {
    const db = getDb();
    await db.backup(filePath);
    log.info(`[Backup] Manual backup saved to: ${filePath}`);
    return { success: true, filePath };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log.error('[Backup] Manual backup failed:', err);
    return { success: false, error: msg };
  }
}
