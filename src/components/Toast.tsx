/**
 * src/components/Toast.tsx
 * Lightweight toast notification system.
 * Usage: call showToast('Message', 'success' | 'error' | 'info') from anywhere.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CheckCircle, XCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';

interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

// Module-level subscriber so any component can trigger a toast
let _addToast: ((msg: string, type: ToastType) => void) | null = null;

export function showToast(message: string, type: ToastType = 'info'): void {
  if (_addToast) _addToast(message, type);
}

const ICONS: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />,
  error:   <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />,
  info:    <Info className="w-4 h-4 text-brand-400 flex-shrink-0" />,
};

const BG: Record<ToastType, string> = {
  success: 'bg-emerald-900/80 border-emerald-700/50',
  error:   'bg-red-900/80 border-red-700/50',
  info:    'bg-surface-800 border-surface-700',
};

/**
 * Mount <ToastContainer /> once in App.tsx.
 * It will render all active toasts in the bottom-right corner.
 */
export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const counterRef = useRef(0);

  const addToast = useCallback((message: string, type: ToastType) => {
    const id = ++counterRef.current;
    setToasts((prev) => [...prev, { id, message, type }]);

    // Auto-dismiss after 3 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const removeToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Register the global handler
  useEffect(() => {
    _addToast = addToast;
    return () => { _addToast = null; };
  }, [addToast]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 animate-fade-in">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-sm shadow-2xl max-w-xs animate-slide-up ${BG[toast.type]}`}
        >
          {ICONS[toast.type]}
          <p className="text-sm text-surface-100 flex-1">{toast.message}</p>
          <button
            onClick={() => removeToast(toast.id)}
            className="text-surface-400 hover:text-surface-200 transition-colors"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
