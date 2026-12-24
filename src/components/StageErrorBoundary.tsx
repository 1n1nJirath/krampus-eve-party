import React from 'react';
import { recordAdminCrashFlag } from '../logic/emergencyRecovery';

export interface KrampusRescueBridge {
  autoRepair: () => void;
  safeUndo: () => boolean;
  forceNextPhase: () => void;
  safeHub: () => void;
  resyncFromHost: () => void;
}

declare global {
  interface Window {
    __KRAMPUS_RESCUE__?: KrampusRescueBridge;
  }
}

interface StageErrorBoundaryProps {
  label?: string;
  children: React.ReactNode;
}

interface StageErrorBoundaryState {
  hasError: boolean;
  message: string;
  componentStack: string;
  silentRetried: boolean;
  statusNote: string;
}

/**
 * Layer 3 Live-Event Emergency Rescue Console (`StageErrorBoundary`).
 * - On `/admin`: Provides 4 non-destructive recovery actions preserving team names, cash, torches & hearts.
 * - On `/display` & `/play`: Attempts 1 silent auto-repair + Host resync before showing a clean resync screen.
 */
export class StageErrorBoundary extends React.Component<
  StageErrorBoundaryProps,
  StageErrorBoundaryState
> {
  constructor(props: StageErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      componentStack: '',
      silentRetried: false,
      statusNote: '',
    };
  }

  private isAdminSurface(): boolean {
    if (this.props.label && this.props.label.toUpperCase().includes('ADMIN')) {
      return true;
    }
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      return true;
    }
    return false;
  }

  static getDerivedStateFromError(error: unknown): Partial<StageErrorBoundaryState> {
    const msg = error instanceof Error ? error.message : String(error || 'Unknown render error');
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error(`[StageErrorBoundary:${this.props.label || 'Stage'}]`, error, info);
    const stack = info?.componentStack || '';
    this.setState({ componentStack: stack });

    if (this.isAdminSurface()) {
      const msg = error instanceof Error ? error.message : String(error || 'Unknown render error');
      recordAdminCrashFlag(msg, this.props.label);
    }

    // On /display & /play, attempt 1 silent auto-repair + fresh STATE_SYNC request before showing fallback UI
    if (!this.isAdminSurface() && !this.state.silentRetried && typeof window !== 'undefined') {
      const bridge = window.__KRAMPUS_RESCUE__;
      if (bridge) {
        try {
          bridge.resyncFromHost();
        } catch {
          // ignore
        }
        this.setState({ silentRetried: true, hasError: false, message: '' });
      }
    }
  }

  componentDidUpdate(prevProps: StageErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.children !== this.props.children) {
      this.setState({ hasError: false, message: '', statusNote: '' });
    }
  }

  private handleAutoRepair = () => {
    try {
      window.__KRAMPUS_RESCUE__?.autoRepair();
    } catch {
      // ignore
    }
    this.setState({
      hasError: false,
      message: '',
      statusNote: 'ซ่อมข้อมูลอัตโนมัติแล้ว',
    });
  };

  private handleSafeUndo = () => {
    let ok = false;
    try {
      ok = Boolean(window.__KRAMPUS_RESCUE__?.safeUndo());
    } catch {
      ok = false;
    }
    if (ok) {
      this.setState({ hasError: false, message: '', statusNote: '' });
    } else {
      this.setState({ statusNote: 'ไม่มีประวัติ Undo ก่อนหน้า — ลองกด "ซ่อมข้อมูลอัตโนมัติ" หรือ "กลับแผนที่ 4 ห้อง"' });
    }
  };

  private handleForceNextPhase = () => {
    try {
      window.__KRAMPUS_RESCUE__?.forceNextPhase();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, message: '', statusNote: '' });
  };

  private handleSafeHub = () => {
    try {
      window.__KRAMPUS_RESCUE__?.safeHub();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, message: '', statusNote: '' });
  };

  private handleResyncFromHost = () => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('krampus_eve_state_v2');
      }
      window.__KRAMPUS_RESCUE__?.resyncFromHost();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, message: '', silentRetried: false, statusNote: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAdmin = this.isAdminSurface();

    if (isAdmin) {
      return (
        <div
          className="min-h-screen w-full bg-[#120D0D] text-[#FFF6EA] flex flex-col items-center justify-center p-6"
          style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
        >
          <div className="w-full max-w-2xl rounded-3xl bg-[#1C1216] border-2 border-[#C89D54] shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-6 md:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <div className="text-4xl">🛟</div>
              <div className="space-y-1">
                <h2 className="text-xl md:text-2xl font-black text-[#F6C76A]">
                  โหมดกู้คืนหน้างานฉุกเฉิน (Admin Emergency Rescue)
                </h2>
                <p className="text-xs md:text-sm text-[#E6D8C6]/90 font-semibold">
                  พบข้อผิดพลาดระหว่างเรนเดอร์หน้านี้ — ข้อมูลชื่อแก๊ง เงิน คบเพลิง และหัวใจทั้งหมดยังปลอดภัย 100% เลือกวิธีกู้คืนด้านล่างได้เลย:
                </p>
              </div>
            </div>

            {this.state.statusNote && (
              <div className="rounded-xl bg-amber-950/70 border border-amber-400/70 px-3.5 py-2 text-xs font-bold text-amber-200">
                {this.state.statusNote}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={this.handleAutoRepair}
                className="p-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-left shadow-lg cursor-pointer transition space-y-1"
              >
                <div className="text-sm md:text-base">🔧 ซ่อมข้อมูลอัตโนมัติ &amp; เล่นต่อทันที</div>
                <div className="text-[11px] font-bold opacity-85">
                  Auto-Repair: เติมโครงสร้างข้อมูลที่ขาดแล้วซิงก์ทุกจอทันที
                </div>
              </button>

              <button
                type="button"
                onClick={this.handleSafeUndo}
                className="p-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-left shadow-lg cursor-pointer transition space-y-1"
              >
                <div className="text-sm md:text-base">↩ ย้อนกลับ 1 ขั้นล่าสุด</div>
                <div className="text-[11px] font-bold opacity-85">
                  Safe Undo: ถอยกลับสถานะก่อนหน้าที่สมบูรณ์
                </div>
              </button>

              <button
                type="button"
                onClick={this.handleForceNextPhase}
                className="p-4 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-left shadow-lg cursor-pointer transition space-y-1"
              >
                <div className="text-sm md:text-base">⏩ ข้ามเฟสที่มีปัญหา</div>
                <div className="text-[11px] font-bold opacity-90">
                  Force Next Phase: ข้ามไปเฟสถัดไปเพื่อให้โชว์เดินต่อไม่สะดุด
                </div>
              </button>

              <button
                type="button"
                onClick={this.handleSafeHub}
                className="p-4 rounded-2xl bg-[#3B2430] hover:bg-[#4E2F40] border-2 border-[#C89D54] text-[#F6C76A] font-black text-left shadow-lg cursor-pointer transition space-y-1"
              >
                <div className="text-sm md:text-base">🗺️ กลับหน้าแผนที่ 4 ห้องแบบปลอดภัย</div>
                <div className="text-[11px] font-bold text-[#E6D8C6]">
                  Safe Hub: ไม่รีเซ็ตคะแนน เงิน หรือชื่อแก๊ง
                </div>
              </button>
            </div>

            <details className="rounded-xl bg-black/50 border border-white/10 p-3 text-xs text-slate-300">
              <summary className="cursor-pointer font-bold text-amber-300">
                รายละเอียดทางเทคนิค (Error Details)
              </summary>
              <div className="mt-2 font-mono text-[11px] text-rose-300 break-words">
                {this.state.message || 'Unknown error'}
              </div>
              {this.state.componentStack && (
                <pre className="mt-2 max-h-40 overflow-auto text-[10px] text-slate-400 whitespace-pre-wrap">
                  {this.state.componentStack}
                </pre>
              )}
            </details>
          </div>
        </div>
      );
    }

    return (
      <div
        className="min-h-screen w-full bg-[#120D0D] text-[#FFF6EA] flex flex-col items-center justify-center p-6 text-center gap-4"
        style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
      >
        <div className="text-5xl">🕯️</div>
        <h2 className="font-manor-display text-2xl md:text-4xl font-black text-[#F6C76A]">
          กำลังซิงก์สถานะใหม่จาก Host...
        </h2>
        <p className="text-sm text-[#E6D8C6]/80 max-w-md">
          {this.state.message || 'เกิดข้อผิดพลาดชั่วคราวระหว่างเปลี่ยนเฟส'}
        </p>
        <button
          type="button"
          onClick={this.handleResyncFromHost}
          className="px-6 py-3 rounded-2xl bg-[#C89D54] hover:bg-[#F6C76A] text-[#120D0D] font-black text-base cursor-pointer shadow-lg"
        >
          🔄 ซิงก์สถานะใหม่จาก Host
        </button>
      </div>
    );
  }
}
