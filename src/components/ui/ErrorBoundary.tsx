import React from 'react';
import { WarningCircle, ArrowClockwise } from '@phosphor-icons/react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-6 text-slate-900 dark:text-slate-100"
        >
          <div className="flex items-start gap-3">
            <WarningCircle
              size={22}
              weight="duotone"
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
            />
            <div className="space-y-2">
              <h3 className="font-display text-base font-semibold">Something went wrong</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
                {this.state.message}
              </p>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
              >
                <ArrowClockwise size={14} aria-hidden="true" />
                Retry view
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
