/**
 * electron/ipcHandlers.ts
 * All IPC handlers — updated for:
 *   - print_width in settings save/get
 *   - Shop-info snapshot stored on every bill save (for reprint fidelity)
 *   - Server-side Zod validation on all writes
 *   - guard() wrapper for try/catch + logging on every handler
 */

import { z } from 'zod';
import { getDb } from './db';
import { log } from './logger';
import { handleManualBackup as backupToPath } from './backup';

// ============================================================
// DB row types
// ============================================================

interface Settings {
  id: number;
  shop_name: string;
  address: string;
  phone: string;
  gst_number: string;
  print_width: 'thermal' | 'a5' | 'a4';
  updated_at: string;
}

interface Item {
  id: number;
  item_name: string;
  default_rate: number;
  created_at: string;
}

interface Bill {
  id: number;
  bill_number: string;
  bill_date: string;
  bill_time: string;
  total_amount: number;
  created_at: string;
  snap_shop_name: string;
  snap_address: string;
  snap_phone: string;
  snap_gst: string;
}

interface BillItem {
  id: number;
  bill_id: number;
  item_name: string;
  quantity: number;
  rate: number;
  amount: number;
}

interface BillWithItems extends Bill {
  items: BillItem[];
}

export interface DailySummary {
  date: string;
  bill_count: number;
  total_sales: number;
  avg_bill: number;
  bills: Bill[];
}

// ============================================================
// guard() — try/catch + logging wrapper for every handler
// ============================================================

function guard<TArgs extends unknown[], TReturn>(
  name: string,
  fn: (...args: TArgs) => TReturn
): (...args: TArgs) => TReturn {
  return (...args: TArgs): TReturn => {
    try {
      return fn(...args);
    } catch (err) {
      log.error(`[IPC] ${name} failed:`, err);
      throw err;
    }
  };
}

// ============================================================
// Server-side Zod schemas
// ============================================================

const settingsSchemaBE = z.object({
  shop_name: z.string().trim().min(1, 'Shop name is required'),
  address: z.string(),
  phone: z.string(),
  gst_number: z.string().max(15),
  print_width: z.enum(['thermal', 'a5', 'a4']).default('thermal'),
});

const itemSchemaBE = z.object({
  item_name: z.string().trim().min(1, 'Item name is required').max(100),
  default_rate: z.number().min(0, 'Rate must be >= 0'),
});

const billItemSchemaBE = z.object({
  item_name: z.string().trim().min(1),
  quantity: z.number().positive('Quantity must be > 0'),
  rate: z.number().min(0),
  amount: z.number().min(0),
});

const billSchemaBE = z.object({
  bill_number: z.string().min(1),
  bill_date: z.string().min(1),
  bill_time: z.string().min(1),
  total_amount: z.number().positive('Total must be > 0'),
  items: z.array(billItemSchemaBE).min(1, 'At least one item required'),
});

// ============================================================
// Settings
// ============================================================

export const handleGetSettings = guard('settings:get', (): Settings => {
  const db = getDb();
  return db.prepare('SELECT * FROM settings WHERE id = 1').get() as Settings;
});

export const handleSaveSettings = guard(
  'settings:save',
  (data: unknown): { success: boolean } => {
    const parsed = settingsSchemaBE.parse(data);
    const db = getDb();
    db.prepare(`
      UPDATE settings
      SET shop_name  = @shop_name,
          address    = @address,
          phone      = @phone,
          gst_number = @gst_number,
          print_width = @print_width,
          updated_at = datetime('now')
      WHERE id = 1
    `).run(parsed);
    log.info('[Settings] Settings updated');
    return { success: true };
  }
);

// ============================================================
// Items
// ============================================================

export const handleGetAllItems = guard('items:getAll', (): Item[] => {
  return getDb().prepare('SELECT * FROM items ORDER BY item_name ASC').all() as Item[];
});

export const handleCreateItem = guard('items:create', (data: unknown): Item => {
  const parsed = itemSchemaBE.parse(data);
  const db = getDb();
  const info = db
    .prepare('INSERT INTO items (item_name, default_rate) VALUES (@item_name, @default_rate)')
    .run(parsed);
  log.info(`[Items] Created: ${parsed.item_name}`);
  return db.prepare('SELECT * FROM items WHERE id = ?').get(info.lastInsertRowid) as Item;
});

export const handleUpdateItem = guard(
  'items:update',
  (data: unknown): { success: boolean } => {
    const schema = itemSchemaBE.extend({ id: z.number().int().positive() });
    const parsed = schema.parse(data);
    getDb()
      .prepare('UPDATE items SET item_name = @item_name, default_rate = @default_rate WHERE id = @id')
      .run(parsed);
    log.info(`[Items] Updated id=${parsed.id}`);
    return { success: true };
  }
);

export const handleDeleteItem = guard(
  'items:delete',
  (id: unknown): { success: boolean } => {
    const parsedId = z.number().int().positive().parse(id);
    getDb().prepare('DELETE FROM items WHERE id = ?').run(parsedId);
    log.info(`[Items] Deleted id=${parsedId}`);
    return { success: true };
  }
);

// ============================================================
// Bills
// ============================================================

export const handleGetNextBillNumber = guard('bills:getNextNumber', (): string => {
  const db = getDb();
  const row = db
    .prepare('SELECT bill_number FROM bills ORDER BY id DESC LIMIT 1')
    .get() as { bill_number: string } | undefined;

  if (!row) return 'INV-0001';
  const match = row.bill_number.match(/INV-(\d+)/);
  if (!match) return 'INV-0001';
  return `INV-${String(parseInt(match[1], 10) + 1).padStart(4, '0')}`;
});

/**
 * Save a bill atomically.
 * Queries current settings to capture a receipt snapshot so reprints
 * always show the shop info that was correct at the time of sale.
 */
export const handleSaveBill = guard('bills:save', (data: unknown): BillWithItems => {
  const parsed = billSchemaBE.parse(data);

  // Round amounts server-side
  const roundedTotal = Math.round(parsed.total_amount * 100) / 100;
  const roundedItems = parsed.items.map((item) => ({
    ...item,
    quantity: Math.round(item.quantity * 1000) / 1000,
    rate:     Math.round(item.rate * 100) / 100,
    amount:   Math.round(item.rate * item.quantity * 100) / 100, // recompute
  }));

  const db = getDb();

  // Capture current shop info as receipt snapshot
  const snap = db.prepare('SELECT * FROM settings WHERE id = 1').get() as Settings | undefined;

  const insertBill = db.prepare(`
    INSERT INTO bills
      (bill_number, bill_date, bill_time, total_amount,
       snap_shop_name, snap_address, snap_phone, snap_gst)
    VALUES
      (@bill_number, @bill_date, @bill_time, @total_amount,
       @snap_shop_name, @snap_address, @snap_phone, @snap_gst)
  `);

  const insertBillItem = db.prepare(`
    INSERT INTO bill_items (bill_id, item_name, quantity, rate, amount)
    VALUES (@bill_id, @item_name, @quantity, @rate, @amount)
  `);

  const saveTx = db.transaction(() => {
    const info = insertBill.run({
      bill_number:    parsed.bill_number,
      bill_date:      parsed.bill_date,
      bill_time:      parsed.bill_time,
      total_amount:   roundedTotal,
      snap_shop_name: snap?.shop_name  ?? '',
      snap_address:   snap?.address    ?? '',
      snap_phone:     snap?.phone      ?? '',
      snap_gst:       snap?.gst_number ?? '',
    });
    const billId = info.lastInsertRowid as number;
    for (const item of roundedItems) {
      insertBillItem.run({ bill_id: billId, ...item });
    }
    return billId;
  });

  const billId = saveTx();
  log.info(
    `[Bills] Saved ${parsed.bill_number} · ${roundedItems.length} items · ₹${roundedTotal}`
  );
  return handleGetBillById(billId) as BillWithItems;
});

export const handleGetAllBills = guard('bills:getAll', (): Bill[] => {
  return getDb().prepare('SELECT * FROM bills ORDER BY id DESC').all() as Bill[];
});

export const handleGetBillById = guard(
  'bills:getById',
  (id: unknown): BillWithItems | null => {
    const parsedId = z.number().int().positive().parse(id);
    const db = getDb();
    const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(parsedId) as Bill | undefined;
    if (!bill) return null;
    const items = db
      .prepare('SELECT * FROM bill_items WHERE bill_id = ? ORDER BY id ASC')
      .all(parsedId) as BillItem[];
    return { ...bill, items };
  }
);

// ============================================================
// Daily Sales Summary
// ============================================================

export const handleGetSummary = guard(
  'summary:getByDate',
  (date: unknown): DailySummary => {
    const parsedDate = z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)')
      .parse(date);
    const db = getDb();

    const stats = db
      .prepare(`
        SELECT
          COUNT(*)                       AS bill_count,
          COALESCE(SUM(total_amount), 0) AS total_sales,
          COALESCE(AVG(total_amount), 0) AS avg_bill
        FROM bills
        WHERE bill_date = ?
      `)
      .get(parsedDate) as { bill_count: number; total_sales: number; avg_bill: number };

    const bills = db
      .prepare('SELECT * FROM bills WHERE bill_date = ? ORDER BY id DESC')
      .all(parsedDate) as Bill[];

    return {
      date: parsedDate,
      bill_count: stats.bill_count,
      total_sales: Math.round(stats.total_sales * 100) / 100,
      avg_bill:    Math.round(stats.avg_bill    * 100) / 100,
      bills,
    };
  }
);

// ============================================================
// Backup (manual)
// ============================================================

export { handleManualBackup } from './backup';

// ============================================================
// Logger bridge (renderer → main)
// ============================================================

export const handleLogError = guard('log:error', (message: unknown): void => {
  log.error('[Renderer]', z.string().parse(message));
});
