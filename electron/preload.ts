/**
 * electron/preload.ts
 * Exposes safe, typed IPC channels to the renderer via contextBridge.
 * Includes: settings (with print_width), bills, items, summary, backup, print, logError.
 */

import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // ---- Settings ----
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (data: {
    shop_name: string;
    address: string;
    phone: string;
    gst_number: string;
    print_width: 'thermal' | 'a5' | 'a4';
  }) => ipcRenderer.invoke('settings:save', data),

  // ---- Items ----
  getAllItems: () => ipcRenderer.invoke('items:getAll'),
  createItem: (data: { item_name: string; default_rate: number }) =>
    ipcRenderer.invoke('items:create', data),
  updateItem: (data: { id: number; item_name: string; default_rate: number }) =>
    ipcRenderer.invoke('items:update', data),
  deleteItem: (id: number) => ipcRenderer.invoke('items:delete', id),

  // ---- Bills ----
  getNextBillNumber: () => ipcRenderer.invoke('bills:getNextNumber'),
  saveBill: (data: {
    bill_number: string;
    bill_date: string;
    bill_time: string;
    total_amount: number;
    items: Array<{ item_name: string; quantity: number; rate: number; amount: number }>;
  }) => ipcRenderer.invoke('bills:save', data),
  getAllBills: () => ipcRenderer.invoke('bills:getAll'),
  getBillById: (id: number) => ipcRenderer.invoke('bills:getById', id),

  // ---- Sales Summary ----
  getSummary: (date: string) => ipcRenderer.invoke('summary:getByDate', date),

  // ---- Backup ----
  backupManual: () => ipcRenderer.invoke('backup:manual'),

  // ---- Print ----
  /** Triggers webContents.print() in main process (shows OS print dialog).
   *  Call ONLY after the bill has been saved to DB. */
  triggerPrint: (opts?: { silent?: boolean }) =>
    ipcRenderer.invoke('print:trigger', opts ?? {}),

  // ---- Logger bridge ----
  logError: (message: string) => ipcRenderer.invoke('log:error', message),
});
