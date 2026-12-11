/**
 * src/lib/validation.ts
 * Zod schemas for all user-submitted data — updated with print_width.
 */

import { z } from 'zod';

// ---- Settings ----

export const settingsSchema = z.object({
  shop_name: z.string().trim().min(1, 'Shop name is required'),
  address: z.string(),
  phone: z.string(),
  gst_number: z.string().max(15, 'GST number must be 15 characters or fewer'),
  print_width: z.enum(['thermal', 'a5', 'a4']).default('thermal'),
});

export type SettingsInput = z.infer<typeof settingsSchema>;

// ---- Item ----

export const itemSchema = z.object({
  item_name: z
    .string().trim()
    .min(1, 'Item name is required')
    .max(100, 'Item name must be 100 characters or fewer'),
  default_rate: z
    .number({ invalid_type_error: 'Enter a valid rate' })
    .min(0, 'Rate must be 0 or greater'),
});

export type ItemInput = z.infer<typeof itemSchema>;

// ---- Bill line item ----

export const lineItemSchema = z.object({
  item_name: z.string().trim().min(1, 'Item name is required'),
  quantity:  z.number({ invalid_type_error: 'Enter a valid quantity' }).positive('Quantity must be greater than 0'),
  rate:      z.number({ invalid_type_error: 'Enter a valid rate' }).min(0, 'Rate must be 0 or greater'),
  amount:    z.number().min(0),
});

// ---- Full bill ----

export const billSchema = z.object({
  bill_number:  z.string().min(1, 'Bill number is required'),
  bill_date:    z.string().min(1, 'Date is required'),
  bill_time:    z.string().min(1, 'Time is required'),
  total_amount: z.number().positive('Total must be greater than 0'),
  items: z.array(lineItemSchema).min(1, 'Add at least one line item before saving'),
});

export type BillInput = z.infer<typeof billSchema>;

/** Return first user-friendly error from a Zod SafeParseResult, or null. */
export function getFirstError(result: z.SafeParseReturnType<unknown, unknown>): string | null {
  if (result.success) return null;
  return result.error.errors[0]?.message ?? 'Validation failed';
}
