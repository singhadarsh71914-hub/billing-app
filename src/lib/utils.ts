/**
 * src/lib/utils.ts
 * Shared utility functions — all money math is floating-point safe.
 */

// ============================================================
// Money math (floating-point safe)
// ============================================================

/**
 * Round a number to 2 decimal places using "half away from zero".
 * Avoids 0.1+0.2 = 0.30000000000000004 style bugs.
 */
export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Multiply quantity × rate and round to 2dp.
 * Use this for every line-item amount calculation.
 */
export function calcLineAmount(qty: number, rate: number): number {
  return roundMoney(qty * rate);
}

/**
 * Sum an array of money amounts safely by working in integer cents.
 * Avoids floating-point accumulation across many line items.
 */
export function sumMoney(amounts: number[]): number {
  // Convert each to cents (integer), sum, then convert back
  const totalCents = amounts.reduce(
    (acc, a) => acc + Math.round(a * 100),
    0
  );
  return totalCents / 100;
}

// ============================================================
// Currency formatting
// ============================================================

const currencyFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a number as Indian Rupees.
 * Example: 123456.5 → "₹1,23,456.50"
 */
export function formatCurrency(amount: number): string {
  return currencyFmt.format(amount);
}

// ============================================================
// Date / Time helpers
// ============================================================

/**
 * Format a YYYY-MM-DD date string to a readable form.
 * Example: "2024-01-15" → "15 Jan 2024"
 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Today's date as YYYY-MM-DD (local time). */
export function getTodayDate(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Current time as HH:MM (local time). */
export function getCurrentTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Generate a short random key for React list rendering. */
export function generateKey(): string {
  return Math.random().toString(36).slice(2, 9);
}
