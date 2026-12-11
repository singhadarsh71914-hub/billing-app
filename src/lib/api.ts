/**
 * src/lib/api.ts
 * Typed wrapper around window.electronAPI — components never touch it directly.
 */

import type { Settings, Item, Bill, BillWithItems, DailySummary, BackupResult, PrintResult } from './types';

export const api = {
  getSettings: (): Promise<Settings> =>
    window.electronAPI.getSettings(),

  saveSettings: (data: Omit<Settings, 'id' | 'updated_at'>): Promise<{ success: boolean }> =>
    window.electronAPI.saveSettings(data),

  getAllItems: (): Promise<Item[]> =>
    window.electronAPI.getAllItems(),

  createItem: (data: { item_name: string; default_rate: number }): Promise<Item> =>
    window.electronAPI.createItem(data),

  updateItem: (data: { id: number; item_name: string; default_rate: number }): Promise<{ success: boolean }> =>
    window.electronAPI.updateItem(data),

  deleteItem: (id: number): Promise<{ success: boolean }> =>
    window.electronAPI.deleteItem(id),

  getNextBillNumber: (): Promise<string> =>
    window.electronAPI.getNextBillNumber(),

  saveBill: (data: {
    bill_number: string; bill_date: string; bill_time: string;
    total_amount: number;
    items: Array<{ item_name: string; quantity: number; rate: number; amount: number }>;
  }): Promise<BillWithItems> =>
    window.electronAPI.saveBill(data),

  getAllBills: (): Promise<Bill[]> =>
    window.electronAPI.getAllBills(),

  getBillById: (id: number): Promise<BillWithItems | null> =>
    window.electronAPI.getBillById(id),

  getSummary: (date: string): Promise<DailySummary> =>
    window.electronAPI.getSummary(date),

  backupManual: (): Promise<BackupResult> =>
    window.electronAPI.backupManual(),

  /**
   * Triggers the OS print dialog in Electron main process.
   * IMPORTANT: always call AFTER saveBill() succeeds — printing and saving are decoupled.
   */
  triggerPrint: (opts?: { silent?: boolean }): Promise<PrintResult> =>
    window.electronAPI.triggerPrint(opts),

  logError: (message: string): Promise<void> =>
    window.electronAPI.logError(message),
};
