import React from 'react';

interface StageErrorBoundaryProps {
  label?: string;
  children: React.ReactNode;
}

interface StageErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Resilient ErrorBoundary preventing blank white/black screens during live REVEAL transitions.
 */
export class StageErrorBoundary extends React.Component<
  StageErrorBoundaryProps,
  StageErrorBoundaryState
> {
  constructor(props: StageErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): StageErrorBoundaryState {
    const msg = error instanceof Error ? error.message : String(error || 'Unknown render error');
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error(`[StageErrorBoundary:${this.props.label || 'Stage'}]`, error, info);
  }

  componentDidUpdate(prevProps: StageErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.children !== this.props.children) {
      // Auto-recover if incoming state/children change cleanly
      this.setState({ hasError: false, message: '' });
    }
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#120D0D] text-[#FFF6EA] flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="text-5xl">🕯️</div>
          <h2 className="font-manor-display text-2xl md:text-4xl font-black text-[#F6C76A]">
            กำลังซิงก์หน้าจอเฉลย...
          </h2>
          <p className="text-sm text-[#E6D8C6]/80 max-w-md">
            {this.state.message || 'เกิดข้อผิดพลาดชั่วคราวระหว่างเปลี่ยนเฟส'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-6 py-3 rounded-2xl bg-[#C89D54] hover:bg-[#F6C76A] text-[#120D0D] font-black text-base cursor-pointer shadow-lg"
          >
            🔄 โหลดหน้าจอต่อทันที
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
