import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-screen place-items-center bg-navy-950 p-6 text-slate-200">
          <div className="card max-w-md space-y-4 p-6 text-center">
            <AlertTriangle className="mx-auto text-amber-400" size={36} />
            <h1 className="text-lg font-semibold text-white">Something went wrong</h1>
            <p className="text-xs text-slate-400">{this.state.message}</p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-primary text-xs"
              >
                <RefreshCw size={14} /> Reload Studio
              </button>
              <a href="/" className="btn-secondary text-xs">
                Go Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
