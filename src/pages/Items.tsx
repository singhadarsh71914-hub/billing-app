/**
 * src/pages/Items.tsx
 * Price book CRUD — hardened with:
 *   - Zod validation on add and edit
 *   - ConfirmDialog instead of window.confirm()
 *   - Toast for every action (add/edit/delete/error)
 */

import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Check, X, BookOpen } from 'lucide-react';
import { api } from '@/lib/api';
import type { Item } from '@/lib/types';
import { itemSchema, getFirstError } from '@/lib/validation';
import PageHeader from '@/components/PageHeader';
import ConfirmDialog from '@/components/ConfirmDialog';
import { showToast } from '@/components/Toast';

interface EditState {
  id: number;
  item_name: string;
  default_rate: string;
}

export default function ItemsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  // Add form
  const [newName, setNewName] = useState('');
  const [newRate, setNewRate] = useState('');
  const [adding, setAdding] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  // Inline edit
  const [editState, setEditState] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);

  // Confirm-delete dialog
  const [pendingDelete, setPendingDelete] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { loadItems(); }, []);

  async function loadItems() {
    try {
      const data = await api.getAllItems();
      setItems(data);
    } catch {
      showToast('Failed to load price book', 'error');
    } finally {
      setLoading(false);
    }
  }

  // ---- Add ----

  async function handleAdd() {
    const rate = newRate === '' ? NaN : parseFloat(newRate);
    const result = itemSchema.safeParse({ item_name: newName, default_rate: rate });
    const err = getFirstError(result);
    if (err) { showToast(err, 'error'); return; }

    setAdding(true);
    try {
      const { item_name, default_rate } = (result as { success: true; data: { item_name: string; default_rate: number } }).data;
      const created = await api.createItem({ item_name, default_rate });
      setItems((prev) =>
        [...prev, created].sort((a, b) => a.item_name.localeCompare(b.item_name))
      );
      setNewName('');
      setNewRate('');
      setShowAddForm(false);
      showToast(`"${created.item_name}" added to price book`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('UNIQUE')) {
        showToast('An item with that name already exists', 'error');
      } else {
        showToast(`Failed to add item: ${msg}`, 'error');
      }
    } finally {
      setAdding(false);
    }
  }

  // ---- Edit ----

  function startEdit(item: Item) {
    setEditState({ id: item.id, item_name: item.item_name, default_rate: String(item.default_rate) });
  }

  function cancelEdit() { setEditState(null); }

  async function saveEdit() {
    if (!editState) return;
    const rate = editState.default_rate === '' ? NaN : parseFloat(editState.default_rate);
    const result = itemSchema.safeParse({ item_name: editState.item_name, default_rate: rate });
    const err = getFirstError(result);
    if (err) { showToast(err, 'error'); return; }

    setSaving(true);
    try {
      const { item_name, default_rate } = (result as { success: true; data: { item_name: string; default_rate: number } }).data;
      await api.updateItem({ id: editState.id, item_name, default_rate });
      setItems((prev) =>
        prev
          .map((i) => (i.id === editState.id ? { ...i, item_name, default_rate } : i))
          .sort((a, b) => a.item_name.localeCompare(b.item_name))
      );
      setEditState(null);
      showToast('Item updated', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('UNIQUE')) {
        showToast('An item with that name already exists', 'error');
      } else {
        showToast(`Failed to update item: ${msg}`, 'error');
      }
    } finally {
      setSaving(false);
    }
  }

  // ---- Delete ----

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteItem(pendingDelete.id);
      setItems((prev) => prev.filter((i) => i.id !== pendingDelete.id));
      showToast(`"${pendingDelete.item_name}" deleted`, 'info');
    } catch {
      showToast('Failed to delete item', 'error');
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  // ---- Render ----

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-surface-400 animate-pulse text-sm">Loading price book…</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto animate-fade-in">
      <PageHeader
        title="Price Book"
        subtitle={`${items.length} item${items.length !== 1 ? 's' : ''} — autosuggest source for billing`}
        action={
          <button
            className="btn-primary"
            onClick={() => setShowAddForm((v) => !v)}
            id="add-item-btn"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        }
      />

      {/* Add form */}
      {showAddForm && (
        <div className="card p-5 mb-5 animate-slide-up">
          <p className="text-sm font-semibold text-surface-300 mb-4">New Item</p>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="label">
                Item Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Rice (1 kg)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                id="new-item-name"
                onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
                autoFocus
              />
            </div>
            <div>
              <label className="label">
                Default Rate (₹) <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                className="input"
                placeholder="0.00"
                min="0"
                step="0.01"
                value={newRate}
                onChange={(e) => setNewRate(e.target.value)}
                id="new-item-rate"
                onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              className="btn-primary"
              onClick={handleAdd}
              disabled={adding}
              id="confirm-add-item-btn"
            >
              <Plus className="w-4 h-4" />
              {adding ? 'Adding…' : 'Add Item'}
            </button>
            <button
              className="btn-secondary"
              onClick={() => { setShowAddForm(false); setNewName(''); setNewRate(''); }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Items table */}
      {items.length === 0 ? (
        <div className="card p-12 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-full bg-surface-700 flex items-center justify-center mb-4">
            <BookOpen className="w-6 h-6 text-surface-500" />
          </div>
          <p className="text-surface-300 font-medium">Price book is empty</p>
          <p className="text-surface-500 text-sm mt-1">
            Click "Add Item" to add products and their default rates.
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Item Name</th>
                <th className="text-right">Default Rate (₹)</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const isEditing = editState?.id === item.id;
                return (
                  <tr key={item.id}>
                    <td className="text-surface-500 font-mono text-xs w-10">{idx + 1}</td>

                    <td>
                      {isEditing ? (
                        <input
                          type="text"
                          className="input text-sm py-1"
                          value={editState.item_name}
                          onChange={(e) =>
                            setEditState((s) => s ? { ...s, item_name: e.target.value } : s)
                          }
                          id={`edit-item-name-${item.id}`}
                          autoFocus
                        />
                      ) : (
                        <span className="font-medium text-surface-100">{item.item_name}</span>
                      )}
                    </td>

                    <td className="text-right">
                      {isEditing ? (
                        <input
                          type="number"
                          className="input text-sm py-1 text-right font-mono w-32 ml-auto"
                          min="0"
                          step="0.01"
                          value={editState.default_rate}
                          onChange={(e) =>
                            setEditState((s) => s ? { ...s, default_rate: e.target.value } : s)
                          }
                          id={`edit-item-rate-${item.id}`}
                        />
                      ) : (
                        <span className="font-mono text-surface-300">
                          ₹{item.default_rate.toFixed(2)}
                        </span>
                      )}
                    </td>

                    <td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {isEditing ? (
                          <>
                            <button
                              className="btn-primary py-1 px-2.5 text-xs"
                              onClick={saveEdit}
                              disabled={saving}
                              id={`save-edit-item-${item.id}`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                            <button
                              className="btn-secondary py-1 px-2.5 text-xs"
                              onClick={cancelEdit}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              className="btn-secondary py-1 px-2.5 text-xs"
                              onClick={() => startEdit(item)}
                              id={`edit-item-${item.id}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              className="btn-danger"
                              onClick={() => setPendingDelete(item)}
                              id={`delete-item-${item.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirm delete dialog */}
      <ConfirmDialog
        isOpen={!!pendingDelete}
        title="Delete Item"
        message={
          pendingDelete
            ? `Remove "${pendingDelete.item_name}" from the price book? This cannot be undone.`
            : ''
        }
        variant="danger"
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
