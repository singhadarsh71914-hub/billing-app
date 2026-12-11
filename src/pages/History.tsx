/**
 * src/pages/History.tsx
 * Bill history — reprints use the shop-info snapshot stored at bill-creation time,
 * not the current settings. This ensures fidelity even if the shop changes its name.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Eye, Printer, X, Receipt, Search } from 'lucide-react';
import { api } from '@/lib/api';
import type { Bill, BillWithItems, Settings, ShopInfo } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import ReceiptView from '@/components/ReceiptView';
import { showToast } from '@/components/Toast';

/**
 * Derive the shop info to display on a receipt.
 * Prefers the snapshot stored with the bill; falls back to current settings
 * for old bills created before the snapshot feature was added.
 */
function effectiveShopInfo(bill: Bill, settings: Settings | null): ShopInfo {
  return {
    shop_name:  bill.snap_shop_name  || settings?.shop_name  || '',
    address:    bill.snap_address    || settings?.address    || '',
    phone:      bill.snap_phone      || settings?.phone      || '',
    gst_number: bill.snap_gst        || settings?.gst_number || '',
  };
}

export default function HistoryPage() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [filteredBills, setFilteredBills] = useState<Bill[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedBill, setSelectedBill] = useState<BillWithItems | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [printing, setPrinting] = useState(false);

  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [allBills, sett] = await Promise.all([api.getAllBills(), api.getSettings()]);
        setBills(allBills);
        setFilteredBills(allBills);
        setSettings(sett);
      } catch {
        showToast('Failed to load bill history', 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) { setFilteredBills(bills); return; }
    const q = searchQuery.toLowerCase();
    setFilteredBills(bills.filter(
      (b) => b.bill_number.toLowerCase().includes(q) || b.bill_date.includes(q)
    ));
  }, [searchQuery, bills]);

  const openBill = useCallback(async (id: number) => {
    setModalLoading(true);
    try {
      const bill = await api.getBillById(id);
      setSelectedBill(bill);
    } catch {
      showToast('Failed to load bill details', 'error');
    } finally {
      setModalLoading(false);
    }
  }, []);

  async function handleReprint() {
    if (!selectedBill || printing) return;
    setPrinting(true);
    try {
      const result = await api.triggerPrint();
      if (!result.success && result.reason !== 'user-cancelled') {
        showToast(`Print failed: ${result.reason}`, 'error');
      }
    } catch {
      showToast('Could not open print dialog', 'error');
    } finally {
      setPrinting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-surface-400 animate-pulse text-sm">Loading history…</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto animate-fade-in">
      <PageHeader
        title="Bill History"
        subtitle={`${bills.length} bill${bills.length !== 1 ? 's' : ''} saved`}
      />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
        <input
          type="text"
          className="input pl-9"
          placeholder="Search by bill number or date…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          id="history-search-input"
        />
      </div>

      {filteredBills.length === 0 ? (
        <EmptyState hasSearch={!!searchQuery} />
      ) : (
        <div className="card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>Bill Number</th>
                <th>Date</th>
                <th>Time</th>
                <th className="text-right">Total</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBills.map((bill) => (
                <tr key={bill.id}>
                  <td><span className="font-mono font-medium text-brand-400">{bill.bill_number}</span></td>
                  <td className="text-surface-300">{formatDate(bill.bill_date)}</td>
                  <td className="text-surface-400 font-mono text-xs">{bill.bill_time}</td>
                  <td className="text-right font-mono font-semibold text-surface-100">{formatCurrency(bill.total_amount)}</td>
                  <td className="text-right">
                    <button
                      onClick={() => openBill(bill.id)}
                      className="btn-secondary py-1 px-3 text-xs"
                      id={`view-bill-${bill.id}`}
                      disabled={modalLoading}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedBill && (
        <BillDetailModal
          bill={selectedBill}
          onClose={() => setSelectedBill(null)}
          onReprint={handleReprint}
          printing={printing}
        />
      )}

      {/* Hidden receipt for reprinting — uses snapshot shop info */}
      {selectedBill && (
        <ReceiptView
          bill={selectedBill}
          shopInfo={effectiveShopInfo(selectedBill, settings)}
          printWidth={settings?.print_width ?? 'thermal'}
        />
      )}
    </div>
  );
}

function EmptyState({ hasSearch }: { hasSearch: boolean }) {
  return (
    <div className="card p-12 flex flex-col items-center justify-center text-center">
      <div className="w-14 h-14 rounded-full bg-surface-700 flex items-center justify-center mb-4">
        <Receipt className="w-6 h-6 text-surface-500" />
      </div>
      <p className="text-surface-300 font-medium">
        {hasSearch ? 'No bills match your search' : 'No bills saved yet'}
      </p>
      <p className="text-surface-500 text-sm mt-1">
        {hasSearch ? 'Try a different bill number or date.' : 'Create your first bill from the New Bill screen.'}
      </p>
    </div>
  );
}

interface BillDetailModalProps {
  bill: BillWithItems;
  onClose: () => void;
  onReprint: () => void;
  printing: boolean;
}

function BillDetailModal({ bill, onClose, onReprint, printing }: BillDetailModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-50 w-full max-w-lg card animate-slide-up shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-700">
          <div>
            <h2 className="text-lg font-bold text-surface-50 font-mono">{bill.bill_number}</h2>
            <p className="text-xs text-surface-400 mt-0.5">{formatDate(bill.bill_date)} · {bill.bill_time}</p>
            {bill.snap_shop_name && (
              <p className="text-xs text-surface-500 mt-0.5">Shop: {bill.snap_shop_name}</p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onReprint}
              disabled={printing}
              className="btn-secondary"
              id="reprint-btn"
            >
              <Printer className="w-4 h-4" />
              {printing ? 'Opening…' : 'Reprint'}
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-surface-400 hover:text-surface-100 hover:bg-surface-700 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 max-h-80 overflow-y-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Rate</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.item_name}</td>
                  <td className="text-right font-mono text-surface-300">{item.quantity}</td>
                  <td className="text-right font-mono text-surface-300">{formatCurrency(item.rate)}</td>
                  <td className="text-right font-mono font-medium">{formatCurrency(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-6 py-4 bg-surface-800/60 border-t border-surface-700 rounded-b-xl">
          <span className="text-sm font-medium text-surface-400">Total</span>
          <span className="text-xl font-bold text-brand-400 font-mono">{formatCurrency(bill.total_amount)}</span>
        </div>
      </div>
    </div>
  );
}
