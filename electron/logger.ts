/**
 * electron/logger.ts
 * Centralized electron-log configuration for the main process.
 * All IPC handler errors and app lifecycle events are written here.
 *
 * Log file location:
 *   Windows: %APPDATA%\billing-app\logs\main.log
 *   macOS:   ~/Library/Logs/billing-app/main.log
 */

import log from 'electron-log';
import path from 'path';
import { app } from 'electron';

// Resolve log path to userData/logs/ (instead of the platform default)
log.transports.file.resolvePath = () =>
  path.join(app.getPath('userData'), 'logs', 'main.log');

// Keep up to 5 MB per log file, rotate automatically
log.transports.file.maxSize = 5 * 1024 * 1024;

// Log level: info and above in production, debug in dev
log.transports.file.level = 'info';
log.transports.console.level = process.env.NODE_ENV === 'development' ? 'debug' : 'warn';

// Catch unhandled promise rejections in main process
process.on('unhandledRejection', (reason) => {
  log.error('[Main] Unhandled rejection:', reason);
});

process.on('uncaughtException', (err) => {
  log.error('[Main] Uncaught exception:', err);
});

export { log };
