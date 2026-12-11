/**
 * electron/main.ts
 * Electron main process — production-hardened:
 *   - Creates userData subdirectories before anything else
 *   - Auto-backup fires after DB init (non-blocking)
 *   - webContents.print() exposed via IPC so bill is saved BEFORE printing
 */

import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { log } from './logger';
import { ensureUserDataDirs, initDb } from './db';
import { autoBackup } from './backup';
import * as handlers from './ipcHandlers';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'BillingApp',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    // Production: load from dist/ — built by Vite
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => { mainWindow = null; });
}

function registerIpcHandlers(): void {
  // ---- Settings ----
  ipcMain.handle('settings:get', handlers.handleGetSettings);
  ipcMain.handle('settings:save', (_e, data) => handlers.handleSaveSettings(data));

  // ---- Items ----
  ipcMain.handle('items:getAll', handlers.handleGetAllItems);
  ipcMain.handle('items:create', (_e, data) => handlers.handleCreateItem(data));
  ipcMain.handle('items:update', (_e, data) => handlers.handleUpdateItem(data));
  ipcMain.handle('items:delete', (_e, id) => handlers.handleDeleteItem(id));

  // ---- Bills ----
  ipcMain.handle('bills:getNextNumber', handlers.handleGetNextBillNumber);
  ipcMain.handle('bills:save', (_e, data) => handlers.handleSaveBill(data));
  ipcMain.handle('bills:getAll', handlers.handleGetAllBills);
  ipcMain.handle('bills:getById', (_e, id) => handlers.handleGetBillById(id));

  // ---- Sales Summary ----
  ipcMain.handle('summary:getByDate', (_e, date) => handlers.handleGetSummary(date));

  // ---- Backup ----
  ipcMain.handle('backup:manual', handlers.handleManualBackup);

  // ---- Logger bridge ----
  ipcMain.handle('log:error', (_e, msg) => handlers.handleLogError(msg));

  // ---- Print ----
  // Bill is ALWAYS saved to DB before this is called.
  // silent: false → shows the native OS print dialog.
  ipcMain.handle('print:trigger', (_e, opts: { silent?: boolean } = {}) => {
    return new Promise<{ success: boolean; reason: string }>((resolve) => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        resolve({ success: false, reason: 'No window available' });
        return;
      }
      mainWindow.webContents.print(
        { silent: opts.silent ?? false, printBackground: false },
        (success, failureReason) => {
          log.info(
            `[Print] ${success ? 'Printed OK' : `Cancelled/Failed: ${failureReason}`}`
          );
          resolve({ success, reason: failureReason ?? '' });
        }
      );
    });
  });
}

app.whenReady().then(async () => {
  // 1. Ensure required subdirectories exist (logs/, backups/)
  //    Must happen before electron-log tries to write its first message.
  ensureUserDataDirs();

  log.info('[App] Starting BillingApp v1.0.0');

  // 2. Initialize DB (creates tables, runs migrations)
  initDb();

  // 3. Auto-backup in background — never blocks startup
  autoBackup().catch((err) => log.error('[App] Auto-backup error:', err));

  // 4. Register IPC handlers, then open window
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  log.info('[App] Ready');
});

app.on('window-all-closed', () => {
  log.info('[App] All windows closed');
  if (process.platform !== 'darwin') app.quit();
});
