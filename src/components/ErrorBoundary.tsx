import React, { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('StartSehat runtime boundary caught an error:', error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] dark:bg-[#060C18] text-[#202938] dark:text-[#F8FAFC] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl p-6 text-center shadow-lg">
            <h1 className="text-lg font-extrabold italic uppercase font-display mb-2">StartSehat</h1>
            <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mb-5">
              Terjadi gangguan sementara saat memuat tampilan aplikasi. Silakan muat ulang halaman.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
