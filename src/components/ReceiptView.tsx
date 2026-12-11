/**
 * src/components/ReceiptView.tsx
 * Print-ready receipt rendered into the DOM before window.print() / webContents.print().
 * Hidden in normal UI; shown only during printing via @media print CSS.
 *
 * Supports three paper sizes controlled by `printWidth`:
 *   - 'thermal'  80mm thermal roll    (compact monospace)
 *   - 'a5'       A5 sheet 148mm wide  (professional invoice)
 *   - 'a4'       A4 sheet 210mm wide  (formal full-page invoice)
 *
 * shopInfo is passed in from the caller — for new bills use current settings,
 * for reprints use the snapshot saved at bill-creation time.
 */

import React from 'react';
import type { BillWithItems, ShopInfo, PrintWidth } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';

interface ReceiptViewProps {
  bill: BillWithItems;
  shopInfo: ShopInfo;
  printWidth: PrintWidth;
}

export default function ReceiptView({ bill, shopInfo, printWidth }: ReceiptViewProps) {
  return (
    /*
     * id="print-receipt" is targeted by @media print CSS in index.css.
     * print:block overrides Tailwind's `hidden` class in print mode.
     */
    <div id="print-receipt" className="hidden print:block">
      {printWidth === 'thermal' && <ThermalReceipt bill={bill} shopInfo={shopInfo} />}
      {printWidth === 'a5'      && <A5Invoice      bill={bill} shopInfo={shopInfo} />}
      {printWidth === 'a4'      && <A4Invoice      bill={bill} shopInfo={shopInfo} />}
    </div>
  );
}

// ============================================================
// Shared helpers
// ============================================================

const S = {
  divider: (style: 'dashed' | 'solid' = 'dashed'): React.CSSProperties => ({
    borderTop: `1px ${style} #aaa`,
    margin: '6px 0',
  }),
  row: (cols: string): React.CSSProperties => ({
    display: 'grid',
    gridTemplateColumns: cols,
    gap: '0 6px',
  }),
} as const;

// ============================================================
// 1. Thermal — 80mm roll receipt
// ============================================================

function ThermalReceipt({ bill, shopInfo }: { bill: BillWithItems; shopInfo: ShopInfo }) {
  return (
    <div
      style={{
        width: '80mm',
        fontFamily: "'Courier New', Courier, monospace",
        fontSize: '11px',
        color: '#000',
        background: '#fff',
        padding: '6px 8px 16px',
      }}
    >
      {/* Shop header */}
      <div style={{ textAlign: 'center', marginBottom: '8px' }}>
        <div style={{ fontSize: '15px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {shopInfo.shop_name || 'MY SHOP'}
        </div>
        {shopInfo.address    && <div style={{ fontSize: '10px', marginTop: '2px' }}>{shopInfo.address}</div>}
        {shopInfo.phone      && <div style={{ fontSize: '10px' }}>Ph: {shopInfo.phone}</div>}
        {shopInfo.gst_number && <div style={{ fontSize: '10px' }}>GST: {shopInfo.gst_number}</div>}
      </div>

      <div style={S.divider()} />

      {/* Bill meta */}
      <div style={{ fontSize: '10px', marginBottom: '6px' }}>
        {[
          ['Bill No', bill.bill_number],
          ['Date',    formatDate(bill.bill_date)],
          ['Time',    bill.bill_time],
        ].map(([label, value]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{label}:</span>
            <span style={{ fontWeight: 'bold' }}>{value}</span>
          </div>
        ))}
      </div>

      <div style={S.divider()} />

      {/* Column headers */}
      <div style={{ ...S.row('1fr 28px 46px 46px'), fontSize: '9px', fontWeight: 'bold', marginBottom: '3px' }}>
        <span>Item</span>
        <span style={{ textAlign: 'right' }}>Qty</span>
        <span style={{ textAlign: 'right' }}>Rate</span>
        <span style={{ textAlign: 'right' }}>Amt</span>
      </div>

      {/* Line items */}
      {bill.items.map((item, idx) => (
        <div key={idx} style={{ ...S.row('1fr 28px 46px 46px'), fontSize: '10px', marginBottom: '2px' }}>
          <span style={{ wordBreak: 'break-word' }}>{item.item_name}</span>
          <span style={{ textAlign: 'right' }}>{item.quantity}</span>
          <span style={{ textAlign: 'right' }}>{item.rate.toFixed(2)}</span>
          <span style={{ textAlign: 'right' }}>{item.amount.toFixed(2)}</span>
        </div>
      ))}

      <div style={S.divider()} />

      {/* Total */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '13px' }}>
        <span>TOTAL</span>
        <span>{formatCurrency(bill.total_amount)}</span>
      </div>

      <div style={S.divider()} />

      <div style={{ textAlign: 'center', fontSize: '9px', marginTop: '8px', color: '#444' }}>
        <div>Thank you for your purchase!</div>
        <div>Visit us again.</div>
      </div>
    </div>
  );
}

// ============================================================
// 2. A5 — professional invoice (148mm wide)
// ============================================================

function A5Invoice({ bill, shopInfo }: { bill: BillWithItems; shopInfo: ShopInfo }) {
  return (
    <div
      style={{
        width: '148mm',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '11px',
        color: '#111',
        background: '#fff',
        padding: '10mm 12mm',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8mm' }}>
        <div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            {shopInfo.shop_name || 'MY SHOP'}
          </div>
          {shopInfo.address    && <div style={{ fontSize: '10px', color: '#444', marginTop: '2px' }}>{shopInfo.address}</div>}
          {shopInfo.phone      && <div style={{ fontSize: '10px', color: '#444' }}>Ph: {shopInfo.phone}</div>}
          {shopInfo.gst_number && <div style={{ fontSize: '10px', color: '#444' }}>GST: {shopInfo.gst_number}</div>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#1a1a1a' }}>INVOICE</div>
          <div style={{ fontSize: '12px', fontWeight: 'bold', marginTop: '2px' }}>#{bill.bill_number}</div>
          <div style={{ fontSize: '10px', color: '#555', marginTop: '4px' }}>{formatDate(bill.bill_date)}</div>
          <div style={{ fontSize: '10px', color: '#555' }}>{bill.bill_time}</div>
        </div>
      </div>

      <div style={{ borderTop: '2px solid #222', marginBottom: '4mm' }} />

      {/* Items table */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #ccc' }}>
            {['#', 'Item', 'Qty', 'Rate (₹)', 'Amount (₹)'].map((h, i) => (
              <th
                key={h}
                style={{
                  padding: '4px 6px',
                  textAlign: i > 1 ? 'right' : 'left',
                  fontWeight: 'bold',
                  fontSize: '9px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: '#333',
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bill.items.map((item, idx) => (
            <tr
              key={item.id ?? idx}
              style={{ borderBottom: '1px solid #eee', background: idx % 2 === 0 ? '#fafafa' : '#fff' }}
            >
              <td style={{ padding: '4px 6px', color: '#888', width: '20px' }}>{idx + 1}</td>
              <td style={{ padding: '4px 6px' }}>{item.item_name}</td>
              <td style={{ padding: '4px 6px', textAlign: 'right' }}>{item.quantity}</td>
              <td style={{ padding: '4px 6px', textAlign: 'right' }}>{item.rate.toFixed(2)}</td>
              <td style={{ padding: '4px 6px', textAlign: 'right', fontWeight: 'bold' }}>{item.amount.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Total */}
      <div style={{ borderTop: '2px solid #222', marginTop: '4mm', display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ marginTop: '3mm', textAlign: 'right' }}>
          <div style={{ fontSize: '11px', color: '#555' }}>Grand Total</div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '1mm' }}>
            {formatCurrency(bill.total_amount)}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ textAlign: 'center', fontSize: '9px', color: '#888', marginTop: '8mm', borderTop: '1px dashed #ccc', paddingTop: '4mm' }}>
        Thank you for your business! · All disputes subject to local jurisdiction.
      </div>
    </div>
  );
}

// ============================================================
// 3. A4 — formal full-page invoice (210mm wide)
// ============================================================

function A4Invoice({ bill, shopInfo }: { bill: BillWithItems; shopInfo: ShopInfo }) {
  return (
    <div
      style={{
        width: '210mm',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '12px',
        color: '#111',
        background: '#fff',
        padding: '15mm 18mm',
        boxSizing: 'border-box',
      }}
    >
      {/* ---- Colour header bar ---- */}
      <div
        style={{
          background: '#1e293b',
          color: '#fff',
          borderRadius: '8px',
          padding: '12mm 14mm',
          marginBottom: '8mm',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
        }}
      >
        <div>
          <div style={{ fontSize: '22px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {shopInfo.shop_name || 'MY SHOP'}
          </div>
          {shopInfo.address    && <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>{shopInfo.address}</div>}
          {shopInfo.phone      && <div style={{ fontSize: '11px', color: '#94a3b8' }}>Ph: {shopInfo.phone}</div>}
          {shopInfo.gst_number && <div style={{ fontSize: '11px', color: '#94a3b8' }}>GSTIN: {shopInfo.gst_number}</div>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '28px', fontWeight: '900', letterSpacing: '0.06em', color: '#818cf8' }}>TAX INVOICE</div>
          <div style={{ fontSize: '13px', fontWeight: 'bold', marginTop: '3px', color: '#e2e8f0' }}>{bill.bill_number}</div>
        </div>
      </div>

      {/* Bill details row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: '4mm',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '6px',
          padding: '5mm 8mm',
          marginBottom: '6mm',
        }}
      >
        {[
          ['Invoice No',  bill.bill_number],
          ['Date',        formatDate(bill.bill_date)],
          ['Time',        bill.bill_time],
        ].map(([label, value]) => (
          <div key={label}>
            <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#64748b', fontWeight: 'bold' }}>{label}</div>
            <div style={{ fontSize: '13px', fontWeight: 'bold', marginTop: '1mm' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Items table */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', marginBottom: '6mm' }}>
        <thead>
          <tr style={{ background: '#1e293b', color: '#fff' }}>
            {['#', 'Item Description', 'Qty', 'Unit Rate (₹)', 'Amount (₹)'].map((h, i) => (
              <th
                key={h}
                style={{
                  padding: '6px 10px',
                  textAlign: i > 1 ? 'right' : 'left',
                  fontSize: '10px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  fontWeight: 'bold',
                  borderRadius: i === 0 ? '4px 0 0 0' : i === 4 ? '0 4px 0 0' : undefined,
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bill.items.map((item, idx) => (
            <tr
              key={item.id ?? idx}
              style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc', borderBottom: '1px solid #e2e8f0' }}
            >
              <td style={{ padding: '7px 10px', color: '#94a3b8', width: '24px' }}>{idx + 1}</td>
              <td style={{ padding: '7px 10px', fontWeight: '500' }}>{item.item_name}</td>
              <td style={{ padding: '7px 10px', textAlign: 'right' }}>{item.quantity}</td>
              <td style={{ padding: '7px 10px', textAlign: 'right', fontFamily: 'monospace' }}>
                {item.rate.toFixed(2)}
              </td>
              <td style={{ padding: '7px 10px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold' }}>
                {item.amount.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Total section */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ minWidth: '200px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 10px', fontSize: '11px', color: '#64748b' }}>
            <span>Sub Total</span>
            <span style={{ fontFamily: 'monospace' }}>{formatCurrency(bill.total_amount)}</span>
          </div>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            padding: '8px 10px',
            background: '#1e293b', color: '#fff',
            borderRadius: '6px', marginTop: '2mm',
            fontSize: '14px', fontWeight: 'bold',
          }}>
            <span>GRAND TOTAL</span>
            <span style={{ fontFamily: 'monospace', color: '#818cf8' }}>{formatCurrency(bill.total_amount)}</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          borderTop: '1px solid #e2e8f0',
          paddingTop: '6mm',
          marginTop: '12mm',
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '9px',
          color: '#94a3b8',
        }}
      >
        <span>Thank you for your business!</span>
        <span>This is a computer-generated invoice.</span>
      </div>
    </div>
  );
}
