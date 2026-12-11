/**
 * src/pages/Billing.tsx
 * Billing screen — hardened with:
 *   - Zod validation before every save attempt
 *   - Guaranteed double-submit prevention (saving state + disabled button)
 *   - Floating-point-safe money math via calcLineAmount / sumMoney
 *   - Clear per-field and form-level error messages via Toast
 *   - After saving, the form stays filled so the user can review before printing
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  RotateCcw,
  ChevronDown,
  Save,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { Item, LineItem, BillWithItems, Settings } from '@/lib/types';
import {
  formatCurrency,
  getTodayDate,
  getCurrentTime,
  generateKey,
  calcLineAmount,
  sumMoney,
} from '@/lib/utils';
import { billSchema, getFirstError } from '@/lib/validation';
import PageHeader from '@/components/PageHeader';
import ReceiptView from '@/components/ReceiptView';
import { showToast } from '@/components/Toast';

// ---- Empty line-item factory ----
function emptyLine(): LineItem {
  return { _key: generateKey(), item_name: '', quantity: '', rate: '', amount: 0 };
}

// ---- Validate a set of lines and return clean items or null ----
function getValidItems(
  lines: LineItem[]
): Array<{ item_name: string; quantity: number; rate: number; amount: number }> | null {
  const valid = lines.filter(
    (l) =>
      l.item_name.trim() &&
      typeof l.quantity === 'number' &&
      l.quantity > 0 &&
      typeof l.rate === 'number' &&
      l.rate >= 0
  );
  return valid.length > 0
    ? valid.map((l) => ({
        item_name: l.item_name.trim(),
        quantity: l.quantity as number,
        rate: l.rate as number,
        amount: l.amount,
      }))
    : null;
}

export default function BillingPage() {
  // ---- Bill header ----
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(getTodayDate());
  const [billTime, setBillTime] = useState(getCurrentTime());

  // ---- Line items ----
  const [lines, setLines] = useState<LineItem[]>([emptyLine()]);

  // ---- Supporting data ----
  const [priceBook, setPriceBook] = useState<Item[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  // ---- Saved bill (for receipt printing) ----
  const [savedBill, setSavedBill] = useState<BillWithItems | null>(null);

  // ---- UI states ----
  const [loading, setLoading] = useState(true);
  /** True while an IPC save is in-flight — prevents double-submit */
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // ---- Autosuggest ----
  const [suggestRowKey, setSuggestRowKey] = useState<string | null>(null);
  const [suggestQuery, setSuggestQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // ---- Load initial data ----
  useEffect(() => {
    async function load() {
      try {
        const [nextNum, items, sett] = await Promise.all([
          api.getNextBillNumber(),
          api.getAllItems(),
          api.getSettings(),
        ]);
        setBillNumber(nextNum);
        setPriceBook(items);
        setSettings(sett);
      } catch (err) {
        showToast('Failed to load billing screen data', 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // ---- Grand total (floating-point safe) ----
  const grandTotal = sumMoney(lines.map((l) => l.amount));

  // ---- Line helpers ----

  const updateLine = useCallback(
    (key: string, field: keyof LineItem, value: string | number | '') => {
      setLines((prev) =>
        prev.map((l) => {
          if (l._key !== key) return l;
          const updated = { ...l, [field]: value };
          if (field === 'quantity' || field === 'rate') {
            const qty = field === 'quantity' ? value : l.quantity;
            const rate = field === 'rate' ? value : l.rate;
            updated.amount =
              typeof qty === 'number' && typeof rate === 'number'
                ? calcLineAmount(qty, rate)
                : 0;
          }
          return updated;
        })
      );
      // If user edits any field, clear the "just saved" banner
      setJustSaved(false);
    },
    []
  );

  const removeLine = (key: string) => {
    setLines((prev) => {
      const next = prev.filter((l) => l._key !== key);
      return next.length > 0 ? next : [emptyLine()];
    });
    setJustSaved(false);
  };

  const addLine = () => {
    setLines((prev) => [...prev, emptyLine()]);
    setJustSaved(false);
  };

  // ---- Autosuggest ----

  const filteredSuggestions = priceBook.filter((item) =>
    item.item_name.toLowerCase().includes(suggestQuery.toLowerCase())
  );

  const openSuggest = (key: string, currentName: string) => {
    setSuggestRowKey(key);
    setSuggestQuery(currentName);
  };

  const selectSuggestion = (key: string, item: Item) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l._key !== key) return l;
        const rawQty = typeof l.quantity === 'number' && l.quantity > 0 ? l.quantity : 1;
        return {
          ...l,
          item_name: item.item_name,
          rate: item.default_rate,
          quantity: rawQty,
          amount: calcLineAmount(rawQty, item.default_rate),
        };
      })
    );
    setSuggestRowKey(null);
    setJustSaved(false);
  };

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSuggestRowKey(null);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // ---- Save & Print ----

  async function handleSaveAndPrint() {
    // Guard: prevent double-submit
    if (saving) return;

    // Collect valid items
    const validItems = getValidItems(lines);

    // Run Zod validation (renderer side) — gives clear user-facing errors
    const parseResult = billSchema.safeParse({
      bill_number: billNumber.trim(),
      bill_date: billDate,
      bill_time: billTime,
      total_amount: grandTotal,
      items: validItems ?? [],
    });

    const firstError = getFirstError(parseResult);
    if (firstError) {
      showToast(firstError, 'error');
      return;
    }

    // Lock the form
    setSaving(true);
    try {
      const saved = await api.saveBill({
        bill_number: billNumber.trim(),
        bill_date: billDate,
        bill_time: billTime,
        total_amount: grandTotal,
        items: validItems!,
      });

      setSavedBill(saved);
      setJustSaved(true);
      showToast(`${billNumber} saved successfully!`, 'success');

      // Wait a moment for React to render the receipt into the DOM
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Temporary check to confirm the receipt element contains data
      const printEl = document.getElementById('print-receipt');
      console.log('[Print Debug] Receipt element HTML length:', printEl?.innerHTML.length);
      console.log('[Print Debug] Receipt element text:', printEl?.innerText.substring(0, 50));

      // Bill is saved, trigger Electron's native print dialog
      const result = await api.triggerPrint({ silent: false });
      if (!result.success && result.reason !== 'user-cancelled') {
        showToast(`Print failed: ${result.reason}`, 'error');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      // Surface friendly messages for common SQLite errors
      if (msg.includes('UNIQUE')) {
        showToast(`Bill number "${billNumber}" already exists`, 'error');
      } else {
        showToast(`Save failed: ${msg}`, 'error');
      }
    } finally {
      // Always unlock the form, even on error
      setSaving(false);
    }
  }

  // ---- New Bill ----

  async function handleNewBill() {
    setSavedBill(null);
    setLines([emptyLine()]);
    setBillDate(getTodayDate());
    setBillTime(getCurrentTime());
    setJustSaved(false);
    try {
      const nextNum = await api.getNextBillNumber();
      setBillNumber(nextNum);
    } catch {
      /* noop — the user can type the bill number manually */
    }
  }

  // ---- Render ----

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-surface-400 animate-pulse text-sm">Loading billing screen…</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto animate-fade-in" ref={containerRef}>
      <PageHeader
        title="New Bill"
        subtitle={`Creating ${billNumber}`}
        action={
          <div className="flex gap-2 no-print">
            <button onClick={handleNewBill} className="btn-secondary" disabled={saving}>
              <RotateCcw className="w-4 h-4" />
              New Bill
            </button>
            <button
              onClick={handleSaveAndPrint}
              className="btn-primary"
              disabled={saving}            /* double-submit guard */
              id="save-print-btn"
              aria-busy={saving}
            >
              {saving ? (
                <>
                  <Save className="w-4 h-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  Save &amp; Print
                </>
              )}
            </button>
          </div>
        }
      />

      {/* Help banner */}
      {!justSaved && (
        <div className="flex items-start gap-3 mb-4 px-4 py-3 rounded-xl bg-blue-900/30 border border-blue-700/40 animate-slide-up no-print">
          <AlertCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-200">
            <strong>Welcome to your Billing App!</strong> Fill out the item details below and click <strong className="text-white">Save &amp; Print</strong>. 
            The bill will be saved safely to your database even if you cancel the print dialog.
          </p>
        </div>
      )}

      {/* Just-saved confirmation banner */}
      {justSaved && (
        <div className="flex items-center gap-3 mb-4 px-4 py-3 rounded-xl bg-emerald-900/30 border border-emerald-700/40 animate-slide-up no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <p className="text-sm text-emerald-300">
            Bill saved. Click <strong>Save &amp; Print</strong> again to reprint, or{' '}
            <button
              className="underline hover:text-emerald-200 transition-colors"
              onClick={handleNewBill}
            >
              start a new bill
            </button>
            .
          </p>
        </div>
      )}

      {/* ---- Bill Header Card ---- */}
      <div className="card p-5 mb-5 no-print">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label">Bill Number</label>
            <input
              type="text"
              className="input font-mono font-medium"
              value={billNumber}
              onChange={(e) => { setBillNumber(e.target.value); setJustSaved(false); }}
              id="bill-number-input"
            />
          </div>
          <div>
            <label className="label">Date</label>
            <input
              type="date"
              className="input"
              value={billDate}
              onChange={(e) => setBillDate(e.target.value)}
              id="bill-date-input"
            />
          </div>
          <div>
            <label className="label">Time</label>
            <input
              type="time"
              className="input"
              value={billTime}
              onChange={(e) => setBillTime(e.target.value)}
              id="bill-time-input"
            />
          </div>
        </div>
      </div>

      {/* ---- Line Items Card ---- */}
      <div className="card overflow-hidden no-print">
        {/* Header row */}
        <div
          className="grid items-center gap-2 px-4 py-3 bg-surface-800/80 border-b border-surface-700 text-xs font-semibold text-surface-400 uppercase tracking-wider"
          style={{ gridTemplateColumns: '1fr 100px 110px 110px 40px' }}
        >
          <span>Item Name</span>
          <span className="text-right">Qty</span>
          <span className="text-right">Rate (₹)</span>
          <span className="text-right">Amount (₹)</span>
          <span />
        </div>

        {/* Line rows */}
        <div className="divide-y divide-surface-700/50">
          {lines.map((line) => (
            <LineRow
              key={line._key}
              line={line}
              onUpdate={updateLine}
              onRemove={removeLine}
              isDropdownOpen={suggestRowKey === line._key}
              suggestions={filteredSuggestions}
              onOpenSuggest={openSuggest}
              onSelectSuggestion={selectSuggestion}
              onSuggestQueryChange={setSuggestQuery}
              disabled={saving}
            />
          ))}
        </div>

        {/* Add row */}
        <div className="px-4 py-3 border-t border-surface-700/50">
          <button
            onClick={addLine}
            disabled={saving}
            className="flex items-center gap-2 text-sm text-brand-400 hover:text-brand-300 font-medium transition-colors disabled:opacity-40"
            id="add-line-item-btn"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>

        {/* Grand total */}
        <div className="flex items-center justify-between px-6 py-4 bg-surface-800/60 border-t border-surface-700">
          <span className="text-sm font-medium text-surface-400">Grand Total</span>
          <span className="text-2xl font-bold text-brand-400 font-mono">
            {formatCurrency(grandTotal)}
          </span>
        </div>
      </div>

      {/* Hint */}
      {lines.every((l) => !l.item_name) && (
        <div className="mt-3 flex items-center gap-2 text-xs text-surface-500 no-print">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>
            Type an item name or click <ChevronDown className="inline w-3 h-3" /> to pick from the
            price book.
          </span>
        </div>
      )}

      {/* ---- Hidden receipt for window.print() ---- */}
      {savedBill && settings && (
        <ReceiptView
          bill={savedBill}
          shopInfo={settings}
          printWidth={settings.print_width ?? 'thermal'}
        />
      )}
    </div>
  );
}

// ============================================================
// LineRow sub-component
// ============================================================

interface LineRowProps {
  line: LineItem;
  onUpdate: (key: string, field: keyof LineItem, value: string | number | '') => void;
  onRemove: (key: string) => void;
  isDropdownOpen: boolean;
  suggestions: Item[];
  onOpenSuggest: (key: string, currentName: string) => void;
  onSelectSuggestion: (key: string, item: Item) => void;
  onSuggestQueryChange: (q: string) => void;
  disabled: boolean;
}

function LineRow({
  line,
  onUpdate,
  onRemove,
  isDropdownOpen,
  suggestions,
  onOpenSuggest,
  onSelectSuggestion,
  onSuggestQueryChange,
  disabled,
}: LineRowProps) {
  // Highlight empty required fields with a red ring after blur
  const [nameTouched, setNameTouched] = useState(false);
  const [qtyTouched, setQtyTouched] = useState(false);

  const nameInvalid = nameTouched && !line.item_name.trim();
  const qtyInvalid =
    qtyTouched &&
    (line.quantity === '' || (typeof line.quantity === 'number' && line.quantity <= 0));

  return (
    <div
      className="grid items-center gap-2 px-4 py-2.5 hover:bg-surface-800/40 transition-colors relative group"
      style={{ gridTemplateColumns: '1fr 100px 110px 110px 40px' }}
    >
      {/* Item Name + autosuggest */}
      <div className="relative">
        <div className="flex items-center gap-1">
          <input
            type="text"
            className={`input text-sm ${nameInvalid ? 'border-red-500 ring-1 ring-red-500' : ''}`}
            placeholder="Item name…"
            value={line.item_name}
            id={`item-name-${line._key}`}
            disabled={disabled}
            onChange={(e) => {
              onUpdate(line._key, 'item_name', e.target.value);
              onOpenSuggest(line._key, e.target.value);
              onSuggestQueryChange(e.target.value);
            }}
            onFocus={() => onOpenSuggest(line._key, line.item_name)}
            onBlur={() => setNameTouched(true)}
            autoComplete="off"
          />
          <button
            type="button"
            className="p-1.5 text-surface-500 hover:text-surface-300 transition-colors flex-shrink-0"
            onClick={() => onOpenSuggest(line._key, line.item_name)}
            tabIndex={-1}
            disabled={disabled}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Dropdown */}
        {isDropdownOpen && suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 z-20 mt-1 bg-surface-800 border border-surface-600 rounded-lg shadow-2xl overflow-hidden animate-slide-up">
            <div className="max-h-44 overflow-y-auto">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-surface-700 transition-colors text-left"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectSuggestion(line._key, s);
                  }}
                >
                  <span className="text-surface-100">{s.item_name}</span>
                  <span className="text-surface-400 font-mono text-xs ml-2">
                    ₹{s.default_rate.toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quantity */}
      <input
        type="number"
        min="0"
        step="any"
        className={`input text-sm text-right font-mono ${qtyInvalid ? 'border-red-500 ring-1 ring-red-500' : ''}`}
        placeholder="1"
        id={`qty-${line._key}`}
        disabled={disabled}
        value={line.quantity === '' ? '' : line.quantity}
        onChange={(e) => {
          const v = e.target.value === '' ? '' : parseFloat(e.target.value);
          onUpdate(line._key, 'quantity', v as number | '');
        }}
        onBlur={() => setQtyTouched(true)}
      />

      {/* Rate */}
      <input
        type="number"
        min="0"
        step="0.01"
        className="input text-sm text-right font-mono"
        placeholder="0.00"
        id={`rate-${line._key}`}
        disabled={disabled}
        value={line.rate === '' ? '' : line.rate}
        onChange={(e) => {
          const v = e.target.value === '' ? '' : parseFloat(e.target.value);
          onUpdate(line._key, 'rate', v as number | '');
        }}
      />

      {/* Amount (read-only) */}
      <div className="text-right font-mono text-sm text-surface-300 pr-1">
        {line.amount > 0 ? line.amount.toFixed(2) : '—'}
      </div>

      {/* Delete */}
      <button
        onClick={() => onRemove(line._key)}
        disabled={disabled}
        className="opacity-0 group-hover:opacity-100 flex items-center justify-center w-7 h-7 rounded text-surface-500 hover:text-red-400 hover:bg-red-900/30 transition-all disabled:opacity-20"
        aria-label="Remove row"
        id={`remove-line-${line._key}`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
