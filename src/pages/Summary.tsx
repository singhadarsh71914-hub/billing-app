/**
 * src/pages/Summary.tsx
 * Daily Sales Summary page — shows today's stats by default,
 * with a date picker to view any past day.
 *
 * Displays:
 *   - Total sales (₹), bill count, average bill value
 *   - Table of individual bills for the selected date
 *   - Graceful empty state ("No bills yet today")
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Receipt,
  Calendar,
  BarChart3,
  IndianRupee,
  FileText,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { DailySummary, BillWithItems, Settings } from '@/lib/types';
import { formatCurrency, formatDate, getTodayDate } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import ReceiptView from '@/components/ReceiptView';
import { showToast } from '@/components/Toast';

export default function SummaryPage() {
  const [date, setDate] = useState(getTodayDate());
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(true);

  // For reprinting a bill
  const [selectedBill, setSelectedBill] = useState<BillWithItems | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);

  // ---- Load summary for a given date ----
  const loadSummary = useCallback(async (d: string) => {
    setLoading(true);
    setSummary(null);
    try {
      const [data, sett] = await Promise.all([
        api.getSummary(d),
        api.getSettings(),
      ]);
      setSummary(data);
      setSettings(sett);
    } catch {
      showToast('Failed to load summary', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSummary(date); }, [date, loadSummary]);

  // ---- Reprint ----
  async function handleReprint(billId: number) {
    try {
      const bill = await api.getBillById(billId);
      setSelectedBill(bill);
      setTimeout(() => window.print(), 150);
    } catch {
      showToast('Failed to load bill for printing', 'error');
    }
  }

  const isToday = date === getTodayDate();

  // ---- Render ----
  return (
    <div className="p-6 max-w-4xl mx-auto animate-fade-in">
      <PageHeader
        title="Daily Summary"
        subtitle={isToday ? "Today's sales" : `Sales for ${formatDate(date)}`}
        action={
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-surface-400" />
            <input
              type="date"
              className="input text-sm py-1.5"
              value={date}
              max={getTodayDate()}
              onChange={(e) => setDate(e.target.value)}
              id="summary-date-picker"
            />
            {!isToday && (
              <button
                className="btn-secondary text-xs py-1.5 px-3"
                onClick={() => setDate(getTodayDate())}
              >
                Today
              </button>
            )}
          </div>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <p className="text-surface-400 animate-pulse text-sm">Loading summary…</p>
        </div>
      ) : summary ? (
        <>
          {/* ---- Stat cards ---- */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <StatCard
              label="Total Sales"
              value={formatCurrency(summary.total_sales)}
              icon={<IndianRupee className="w-5 h-5 text-emerald-400" />}
              iconBg="bg-emerald-900/30 border-emerald-700/30"
              valueClass={summary.total_sales > 0 ? 'text-emerald-400' : 'text-surface-400'}
            />
            <StatCard
              label="Bills Created"
              value={String(summary.bill_count)}
              icon={<FileText className="w-5 h-5 text-brand-400" />}
              iconBg="bg-brand-900/30 border-brand-700/30"
              valueClass={summary.bill_count > 0 ? 'text-brand-400' : 'text-surface-400'}
            />
            <StatCard
              label="Average Bill"
              value={summary.bill_count > 0 ? formatCurrency(summary.avg_bill) : '—'}
              icon={<BarChart3 className="w-5 h-5 text-purple-400" />}
              iconBg="bg-purple-900/30 border-purple-700/30"
              valueClass="text-purple-400"
            />
          </div>

          {/* ---- Bills table or empty state ---- */}
          {summary.bill_count === 0 ? (
            <EmptyState isToday={isToday} date={date} />
          ) : (
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-surface-700 flex items-center justify-between">
                <p className="text-sm font-semibold text-surface-200">
                  Bills for {formatDate(date)}
                </p>
                <span className="badge bg-surface-700 text-surface-300">
                  {summary.bill_count} bill{summary.bill_count !== 1 ? 's' : ''}
                </span>
              </div>

              <table className="data-table">
                <thead>
                  <tr>
                    <th>Bill Number</th>
                    <th>Time</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Print</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.bills.map((bill) => (
                    <tr key={bill.id}>
                      <td>
                        <span className="font-mono font-medium text-brand-400">
                          {bill.bill_number}
                        </span>
                      </td>
                      <td className="text-surface-400 font-mono text-xs">{bill.bill_time}</td>
                      <td className="text-right font-mono font-semibold text-surface-100">
                        {formatCurrency(bill.total_amount)}
                      </td>
                      <td className="text-right">
                        <button
                          className="btn-secondary py-1 px-2.5 text-xs"
                          onClick={() => handleReprint(bill.id)}
                          id={`reprint-${bill.id}`}
                        >
                          Reprint
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Day total footer */}
              <div className="flex items-center justify-between px-5 py-4 bg-surface-800/60 border-t border-surface-700">
                <span className="text-sm font-medium text-surface-400">
                  Day Total
                </span>
                <span className="text-xl font-bold text-emerald-400 font-mono">
                  {formatCurrency(summary.total_sales)}
                </span>
              </div>
            </div>
          )}
        </>
      ) : null}

      {/* Hidden receipt for printing */}
      {selectedBill && settings && (
        <ReceiptView bill={selectedBill} settings={settings} />
      )}
    </div>
  );
}

// ============================================================
// Sub-components
// ============================================================

interface StatCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  iconBg: string;
  valueClass: string;
}

function StatCard({ label, value, icon, iconBg, valueClass }: StatCardProps) {
  return (
    <div className="card p-5 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 ${iconBg}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-surface-500 uppercase tracking-wider mb-1">{label}</p>
        <p className={`text-xl font-bold font-mono truncate ${valueClass}`}>{value}</p>
      </div>
    </div>
  );
}

function EmptyState({ isToday, date }: { isToday: boolean; date: string }) {
  return (
    <div className="card p-12 flex flex-col items-center text-center">
      <div className="w-14 h-14 rounded-full bg-surface-700 flex items-center justify-center mb-4">
        <TrendingUp className="w-6 h-6 text-surface-500" />
      </div>
      <p className="text-surface-300 font-medium text-base">
        {isToday ? 'No bills yet today' : `No bills on ${formatDate(date)}`}
      </p>
      <p className="text-surface-500 text-sm mt-2 max-w-xs leading-relaxed">
        {isToday
          ? 'Bills you create today will appear here. Head to the New Bill screen to get started.'
          : 'No sales were recorded on this date.'}
      </p>
      {isToday && (
        <a
          href="#/"
          className="mt-4 btn-primary text-sm"
          onClick={(e) => { e.preventDefault(); window.location.hash = '/'; }}
        >
          <Receipt className="w-4 h-4" />
          Create a Bill
        </a>
      )}
    </div>
  );
}
