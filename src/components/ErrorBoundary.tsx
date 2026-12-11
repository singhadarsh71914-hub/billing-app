/**
 * src/components/ErrorBoundary.tsx
 * React class component error boundary.
 * Catches any unhandled render errors and shows a recovery screen
 * instead of a blank white page.
 * Logs the error to the main process via window.electronAPI (if available).
 */

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

interface Props {
  children: React.ReactNode;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.setState({ errorInfo });

    // Forward to main-process logger (best-effort — may not be available)
    try {
      if (window.electronAPI && typeof (window.electronAPI as any).logError === 'function') {
        (window.electronAPI as any).logError(
          `[Renderer] Unhandled error: ${error.message}\n${errorInfo.componentStack ?? ''}`
        );
      }
    } catch {
      /* noop — don't let logging errors cascade */
    }

    console.error('[ErrorBoundary] Caught error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-screen items-center justify-center bg-surface-950 p-8">
        <div className="max-w-md w-full text-center animate-fade-in">
          {/* Icon */}
          <div className="mx-auto mb-6 w-16 h-16 rounded-2xl bg-red-900/30 border border-red-700/50 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-red-400" />
          </div>

          {/* Message */}
          <h1 className="text-xl font-bold text-surface-50 mb-2">
            Something went wrong
          </h1>
          <p className="text-sm text-surface-400 mb-6 leading-relaxed">
            The app encountered an unexpected error. Your data is safe — all
            bills are stored securely in the local database.
            <br />
            <span className="text-surface-500">Please restart the app to continue.</span>
          </p>

          {/* Error detail (collapsed by default) */}
          {this.state.error && (
            <details className="mb-6 text-left">
              <summary className="text-xs text-surface-500 cursor-pointer hover:text-surface-400 transition-colors">
                Show error details
              </summary>
              <div className="mt-2 p-3 bg-surface-900 rounded-lg border border-surface-700 overflow-auto max-h-32">
                <p className="text-xs font-mono text-red-400 whitespace-pre-wrap break-all">
                  {this.state.error.message}
                </p>
              </div>
            </details>
          )}

          {/* Actions */}
          <div className="flex gap-3 justify-center">
            <button
              onClick={this.handleReset}
              className="btn-secondary"
            >
              <RefreshCw className="w-4 h-4" />
              Try to recover
            </button>
            <button
              onClick={() => window.location.reload()}
              className="btn-primary"
            >
              Restart app
            </button>
          </div>
        </div>
      </div>
    );
  }
}
