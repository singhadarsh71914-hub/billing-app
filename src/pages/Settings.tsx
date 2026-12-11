/**
 * src/pages/Settings.tsx
 * Shop settings — hardened with:
 *   - Zod validation (shop_name required)
 *   - "Backup Data" button → opens native Save dialog via Electron IPC
 *   - Toast for every action
 */

import React, { useState, useEffect } from 'react';
import { Save, Store, HardDrive, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { Settings } from '@/lib/types';
import { settingsSchema, getFirstError } from '@/lib/validation';
import PageHeader from '@/components/PageHeader';
import { showToast } from '@/components/Toast';

export default function SettingsPage() {
  const [form, setForm] = useState<Omit<Settings, 'id' | 'updated_at'>>({
    shop_name: '',
    address: '',
    phone: '',
    gst_number: '',
    print_width: 'thermal',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backing, setBacking] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const sett = await api.getSettings();
        setForm({
          shop_name: sett.shop_name,
          address: sett.address,
          phone: sett.phone,
          gst_number: sett.gst_number,
          print_width: sett.print_width || 'thermal',
        });
        setLastUpdated(sett.updated_at);
      } catch {
        showToast('Failed to load settings', 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function handleChange(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    // Zod validation
    const result = settingsSchema.safeParse(form);
    const err = getFirstError(result);
    if (err) { showToast(err, 'error'); return; }

    setSaving(true);
    try {
      await api.saveSettings(form);
      setLastUpdated(new Date().toISOString());
      showToast('Settings saved!', 'success');
    } catch {
      showToast('Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleBackup() {
    if (backing) return;
    setBacking(true);
    try {
      const result = await api.backupManual();
      if (result.cancelled) {
        // User dismissed the dialog — do nothing
      } else if (result.success && result.filePath) {
        showToast(`Backup saved to: ${result.filePath}`, 'success');
      } else {
        showToast(`Backup failed: ${result.error ?? 'Unknown error'}`, 'error');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Backup failed: ${msg}`, 'error');
    } finally {
      setBacking(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-surface-400 animate-pulse text-sm">Loading settings…</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto animate-fade-in">
      <PageHeader
        title="Settings"
        subtitle="Configure shop details that appear on every receipt"
      />

      <form onSubmit={handleSave}>
        {/* Shop info card */}
        <div className="card p-6 mb-5">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-lg bg-brand-600/20 border border-brand-600/30 flex items-center justify-center">
              <Store className="w-4 h-4 text-brand-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-surface-200">Shop Information</p>
              <p className="text-xs text-surface-500">Appears on all printed receipts</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="shop-name" className="label">
                Shop Name <span className="text-red-400">*</span>
              </label>
              <input
                id="shop-name"
                type="text"
                className="input"
                placeholder="e.g. Sharma General Store"
                value={form.shop_name}
                onChange={handleChange('shop_name')}
                required
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="shop-address" className="label">Address</label>
              <textarea
                id="shop-address"
                className="input resize-none"
                rows={2}
                placeholder="e.g. 12 Market Road, Delhi - 110001"
                value={form.address}
                onChange={handleChange('address') as React.ChangeEventHandler<HTMLTextAreaElement>}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="shop-phone" className="label">Phone Number</label>
                <input
                  id="shop-phone"
                  type="tel"
                  className="input"
                  placeholder="e.g. 9876543210"
                  value={form.phone}
                  onChange={handleChange('phone')}
                />
              </div>
              <div>
                <label htmlFor="shop-gst" className="label">GST Number</label>
                <input
                  id="shop-gst"
                  type="text"
                  className="input font-mono"
                  placeholder="e.g. 07AAAAA0000A1Z5"
                  value={form.gst_number}
                  onChange={handleChange('gst_number')}
                  maxLength={15}
                />
              </div>
            </div>

            <div>
              <label htmlFor="print-width" className="label">Receipt Print Layout</label>
              <select
                id="print-width"
                className="input"
                value={form.print_width}
                onChange={(e) => setForm((prev) => ({ ...prev, print_width: e.target.value as any }))}
              >
                <option value="thermal">Thermal (80mm)</option>
                <option value="a5">A5 Sheet</option>
                <option value="a4">A4 Sheet</option>
              </select>
            </div>
          </div>
        </div>

        {/* Actions row */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex gap-2">
            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
              id="save-settings-btn"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving…' : 'Save Settings'}
            </button>

            {/* Manual backup button */}
            <button
              type="button"
              className="btn-secondary"
              disabled={backing}
              onClick={handleBackup}
              id="backup-btn"
              title="Save a copy of your database to a chosen location"
            >
              {backing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <HardDrive className="w-4 h-4" />
              )}
              {backing ? 'Backing up…' : 'Backup Data'}
            </button>
          </div>

          {lastUpdated && (
            <p className="text-xs text-surface-500">
              Last saved:{' '}
              {new Date(lastUpdated).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
          )}
        </div>
      </form>

      {/* Backup info card */}
      <div className="mt-5 card p-4 border-surface-700/50">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-surface-700 flex items-center justify-center flex-shrink-0 mt-0.5">
            <HardDrive className="w-4 h-4 text-surface-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-surface-300">Automatic Backups</p>
            <p className="text-xs text-surface-500 mt-1 leading-relaxed">
              The app automatically backs up your database every time it launches. The last{' '}
              <strong className="text-surface-400">7 backups</strong> are kept in{' '}
              <code className="text-brand-400 bg-surface-800 px-1 py-0.5 rounded text-[10px]">
                %APPDATA%\billing-app\backups\
              </code>
              . Use "Backup Data" for an additional manual copy.
            </p>
          </div>
        </div>
      </div>

      {/* Receipt preview card */}
      <div className="mt-4 card p-5 border-dashed border-surface-600">
        <p className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-3">
          Receipt Preview
        </p>
        <div className="font-mono text-xs text-surface-300 space-y-0.5 text-center">
          <p className="text-sm font-bold text-surface-100 uppercase">
            {form.shop_name || 'YOUR SHOP NAME'}
          </p>
          {form.address && <p>{form.address}</p>}
          {form.phone && <p>Ph: {form.phone}</p>}
          {form.gst_number && <p>GST: {form.gst_number}</p>}
          <div className="border-t border-dashed border-surface-600 mt-2 pt-2 text-surface-500">
            ---- receipt items here ----
          </div>
        </div>
      </div>
    </div>
  );
}
