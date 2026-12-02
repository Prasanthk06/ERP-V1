import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    if (import.meta.env.DEV) {
      console.error('Application ErrorBoundary caught:', error.message);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-16">
          <div className="w-full max-w-md rounded-sm border border-slate-200 bg-white p-8 shadow-card">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-sm bg-red-50 text-red-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="font-display text-xl font-bold text-navy-900">Application Error</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              We encountered an unexpected client-side issue. Please reload or return to the corporate home page.
            </p>
            <p className="mt-3 rounded-sm bg-slate-50 px-3 py-2 text-xs text-slate-500">
              {this.state.errorMessage}
            </p>
            <div className="mt-6 flex gap-3">
              <Button type="button" onClick={this.handleReset}>
                <RotateCcw className="h-4 w-4" />
                Return Home
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
