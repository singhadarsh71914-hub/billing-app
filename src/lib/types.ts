/**
 * src/lib/types.ts
 * Shared TypeScript types — updated with:
 *   - Settings.print_width
 *   - Bill snapshot fields (snap_*)
 *   - ElectronAPI.triggerPrint
 */

export interface Settings {
  id: number;
  shop_name: string;
  address: string;
  phone: string;
  gst_number: string;
  print_width: 'thermal' | 'a5' | 'a4';
  updated_at: string;
}

export interface Item {
  id: number;
  item_name: string;
  default_rate: number;
  created_at: string;
}

export interface Bill {
  id: number;
  bill_number: string;
  bill_date: string;
  bill_time: string;
  total_amount: number;
  created_at: string;
  /** Snapshot of shop info at time of sale — used for reprint fidelity */
  snap_shop_name: string;
  snap_address: string;
  snap_phone: string;
  snap_gst: string;
}

export interface BillItem {
  id: number;
  bill_id: number;
  item_name: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface BillWithItems extends Bill {
  items: BillItem[];
}

export interface DailySummary {
  date: string;
  bill_count: number;
  total_sales: number;
  avg_bill: number;
  bills: Bill[];
}

/** The effective shop info for a receipt — may come from snapshot or live settings */
export interface ShopInfo {
  shop_name: string;
  address: string;
  phone: string;
  gst_number: string;
}

export type PrintWidth = 'thermal' | 'a5' | 'a4';

export interface LineItem {
  _key: string;
  item_name: string;
  quantity: number | '';
  rate: number | '';
  amount: number;
}

export interface BackupResult {
  success: boolean;
  filePath?: string;
  cancelled?: boolean;
  error?: string;
}

export interface PrintResult {
  success: boolean;
  reason: string;
}

export interface ElectronAPI {
  getSettings: () => Promise<Settings>;
  saveSettings: (data: Omit<Settings, 'id' | 'updated_at'>) => Promise<{ success: boolean }>;

  getAllItems: () => Promise<Item[]>;
  createItem: (data: { item_name: string; default_rate: number }) => Promise<Item>;
  updateItem: (data: { id: number; item_name: string; default_rate: number }) => Promise<{ success: boolean }>;
  deleteItem: (id: number) => Promise<{ success: boolean }>;

  getNextBillNumber: () => Promise<string>;
  saveBill: (data: {
    bill_number: string; bill_date: string; bill_time: string;
    total_amount: number;
    items: Array<{ item_name: string; quantity: number; rate: number; amount: number }>;
  }) => Promise<BillWithItems>;
  getAllBills: () => Promise<Bill[]>;
  getBillById: (id: number) => Promise<BillWithItems | null>;

  getSummary: (date: string) => Promise<DailySummary>;
  backupManual: () => Promise<BackupResult>;

  /** Triggers webContents.print() — shows OS print dialog. Bill must already be saved. */
  triggerPrint: (opts?: { silent?: boolean }) => Promise<PrintResult>;

  logError: (message: string) => Promise<void>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
