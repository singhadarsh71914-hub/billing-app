/**
 * src/components/ConfirmDialog.tsx
 * Reusable confirmation modal for destructive actions.
 * Replaces window.confirm() with a styled, accessible dialog.
 *
 * Usage:
 *   <ConfirmDialog
 *     isOpen={!!pendingDelete}
 *     title="Delete Item"
 *     message={`Remove "${pendingDelete?.item_name}"?`}
 *     variant="danger"
 *     confirmLabel="Delete"
 *     onConfirm={doDelete}
 *     onCancel={() => setPendingDelete(null)}
 *   />
 */

import React, { useEffect } from 'react';
import { AlertTriangle, Info, X } from 'lucide-react';

export type ConfirmVariant = 'danger' | 'warning' | 'info';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_STYLES: Record<
  ConfirmVariant,
  { icon: React.ReactNode; confirmClass: string; iconBg: string }
> = {
  danger: {
    icon: <AlertTriangle className="w-5 h-5 text-red-400" />,
    confirmClass:
      'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-700 text-white font-medium text-sm hover:bg-red-600 transition-colors active:scale-95',
    iconBg: 'bg-red-900/40 border-red-700/50',
  },
  warning: {
    icon: <AlertTriangle className="w-5 h-5 text-amber-400" />,
    confirmClass:
      'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-700 text-white font-medium text-sm hover:bg-amber-600 transition-colors active:scale-95',
    iconBg: 'bg-amber-900/40 border-amber-700/50',
  },
  info: {
    icon: <Info className="w-5 h-5 text-brand-400" />,
    confirmClass: 'btn-primary',
    iconBg: 'bg-brand-900/40 border-brand-700/50',
  },
};

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const styles = VARIANT_STYLES[variant];

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
      if (e.key === 'Enter') onConfirm();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onConfirm, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Dialog */}
      <div className="relative z-50 w-full max-w-sm card p-6 animate-slide-up shadow-2xl">
        <div className="flex items-start gap-4">
          {/* Icon */}
          <div
            className={`flex-shrink-0 w-10 h-10 rounded-xl border flex items-center justify-center ${styles.iconBg}`}
          >
            {styles.icon}
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-surface-50 mb-1">
              {title}
            </h3>
            <p className="text-sm text-surface-400 leading-relaxed">{message}</p>
          </div>

          <button
            onClick={onCancel}
            className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-700 transition-colors"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="flex gap-2 mt-5 justify-end">
          <button onClick={onCancel} className="btn-secondary">
            {cancelLabel}
          </button>
          <button onClick={onConfirm} className={styles.confirmClass} id="confirm-dialog-btn">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
