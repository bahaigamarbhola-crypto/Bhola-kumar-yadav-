import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || "Unexpected application error." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8F4] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-[#DCE5D5] p-6 space-y-4 text-center">
            <h2 className="text-lg font-bold text-slate-900">कुछ तकनीकी समस्या आई</h2>
            <p className="text-xs text-slate-600 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#1B5E20] text-white text-sm font-semibold cursor-pointer"
            >
              पेज रीलोड करें
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
