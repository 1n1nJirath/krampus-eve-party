import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Lock,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import { SafeActionButton } from '../SafeActionButton';

export interface StepConfig {
  label: string;
  sublabel?: string;
  onClick: () => void;
  disabled?: boolean;
  loadingText?: string;
}

interface RoundStepperBarProps {
  activeStep: 1 | 2 | 3 | 4;
  step1: StepConfig;
  step2: StepConfig;
  step3: StepConfig;
  step4: StepConfig;
  briefingOpen?: boolean;
  onToggleBriefing?: () => void;
  previewAction?: {
    label: string;
    onClick: () => void;
    active?: boolean;
    disabled?: boolean;
  };
  secondaryStep3Action?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
}

export const RoundStepperBar: React.FC<RoundStepperBarProps> = ({
  activeStep,
  step1,
  step2,
  step3,
  step4,
  briefingOpen,
  onToggleBriefing,
  previewAction,
  secondaryStep3Action,
}) => {
  // 2-click safety confirmation for out-of-order reset or early skip
  const [armedGuard, setArmedGuard] = useState<'RESET' | 'SKIP' | null>(null);

  useEffect(() => {
    if (!armedGuard) return;
    const t = setTimeout(() => setArmedGuard(null), 4000);
    return () => clearTimeout(t);
  }, [armedGuard]);

  // Reset guard whenever step changes
  useEffect(() => {
    setArmedGuard(null);
  }, [activeStep, briefingOpen, previewAction?.active]);

  // Determine the SINGLE unmistakable next primary action to minimize human error
  const needsPreviewFirst = Boolean(
    !briefingOpen &&
      activeStep === 2 &&
      previewAction &&
      !previewAction.disabled &&
      !previewAction.active
  );

  type PrimaryActionSpec = {
    badge: string;
    label: string;
    sublabel: string;
    tone: 'emerald' | 'sky' | 'amber' | 'indigo';
    disabled?: boolean;
    loadingText?: string;
    onClick: () => void;
  };

  const primaryAction: PrimaryActionSpec = briefingOpen && onToggleBriefing
    ? {
        badge: 'ขั้นที่ 0 • ปิดหน้ากติกา/Demo',
        label: '✅ ปิดหน้า Demo กติกา ➔ เตรียมเปิดโจทย์',
        sublabel: 'ปิดการ์ดกติกาบน /display เพื่อเข้าสู่รอบคำถาม',
        tone: 'amber',
        onClick: onToggleBriefing,
      }
    : needsPreviewFirst && previewAction
    ? {
        badge: 'ขั้นที่ 1 • เปิดโจทย์ก่อนจับเวลา',
        label: '👁️ 1. เปิดโจทย์ (Show Question)',
        sublabel: 'แสดงโจทย์ขึ้น /display และ /play • ยังไม่จับเวลา (ปุ่มตอบยังล็อกอยู่)',
        tone: 'sky',
        disabled: previewAction.disabled,
        onClick: previewAction.onClick,
      }
    : activeStep === 2 && !step2.disabled
    ? {
        badge: previewAction?.active ? 'ขั้นที่ 2 • เริ่มจับเวลา' : 'ขั้นที่ 2 • ดำเนินการรอบนี้',
        label: previewAction?.active ? '▶️ 2. เริ่มจับเวลา (Start Timer)' : step2.label,
        sublabel:
          step2.sublabel ||
          (previewAction?.active
            ? 'เริ่มนับถอยหลังและปลดล็อกปุ่มส่งคำตอบบน /play'
            : 'ดำเนินการขั้นตอนถัดไปของด่านนี้'),
        tone: 'emerald',
        disabled: step2.disabled,
        loadingText: step2.loadingText || 'กำลังเริ่ม...',
        onClick: step2.onClick,
      }
    : activeStep === 3 && !step3.disabled
    ? {
        badge: 'ขั้นที่ 3 • ล็อก / เฉลย & คิดคะแนน',
        label: step3.label,
        sublabel: step3.sublabel || 'หยุดเวลาและคำนวณเหรียญศักดิ์สิทธิ์',
        tone: 'amber',
        disabled: step3.disabled,
        loadingText: step3.loadingText || 'กำลังประมวลผล...',
        onClick: step3.onClick,
      }
    : {
        badge: 'ขั้นที่ 4 • จบรอบนี้',
        label: step4.label,
        sublabel: step4.sublabel || 'ไปข้อถัดไปในโหมด Standby',
        tone: 'indigo',
        disabled: step4.disabled,
        loadingText: step4.loadingText || 'กำลังเปลี่ยนข้อ...',
        onClick: step4.onClick,
      };

  const primaryToneClasses = {
    emerald:
      'bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.4)]',
    sky: 'bg-sky-400 hover:bg-sky-300 border-sky-100 text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.4)]',
    amber:
      'bg-amber-400 hover:bg-amber-300 border-amber-100 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.4)]',
    indigo:
      'bg-indigo-500 hover:bg-indigo-400 border-indigo-200 text-white shadow-[0_0_24px_rgba(99,102,241,0.4)]',
  }[primaryAction.tone];

  // Progress stage pills (visual indicator only — keeps operator oriented)
  const stageIndex = briefingOpen
    ? 0
    : needsPreviewFirst
    ? 1
    : activeStep === 2
    ? 2
    : activeStep === 3
    ? 3
    : 4;

  const progressSteps = [
    { id: 1, label: '1. เปิดโจทย์' },
    { id: 2, label: '2. จับเวลา / เล่น' },
    { id: 3, label: '3. เฉลย & คะแนน' },
    { id: 4, label: '4. ข้อถัดไป' },
  ];

  const handleGuardedReset = () => {
    if (activeStep === 3 && armedGuard !== 'RESET') {
      setArmedGuard('RESET');
      return;
    }
    setArmedGuard(null);
    step1.onClick();
  };

  const handleGuardedSkip = () => {
    if (activeStep < 4 && armedGuard !== 'SKIP') {
      setArmedGuard('SKIP');
      return;
    }
    setArmedGuard(null);
    step4.onClick();
  };

  return (
    <div className="rounded-2xl bg-slate-900 border-2 border-slate-700/90 p-3.5 shadow-xl space-y-3">
      {/* 1. Compact Progress Breadcrumb + Demo Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {progressSteps.map((ps, idx) => {
            const isDone = stageIndex > ps.id;
            const isCurrent = stageIndex === ps.id;
            return (
              <React.Fragment key={ps.id}>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                    isDone
                      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                      : isCurrent
                      ? 'bg-amber-400 text-slate-950 border-white shadow'
                      : 'bg-slate-950/70 text-slate-500 border-slate-800'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : !isCurrent ? (
                    <Lock className="w-3 h-3 opacity-60" />
                  ) : null}
                  <span>{ps.label}</span>
                </span>
                {idx < progressSteps.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-slate-600" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {onToggleBriefing && (
          <SafeActionButton
            type="button"
            showSpinner={false}
            onClick={onToggleBriefing}
            className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] flex items-center gap-1.5 transition cursor-pointer ${
              briefingOpen
                ? 'bg-amber-400 text-slate-950 border-white shadow'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{briefingOpen ? 'ปิด Demo กติกา' : '📖 เปิด Demo กติกา'}</span>
          </SafeActionButton>
        )}
      </div>

      {/* 2. SINGLE UNMISTAKABLE PRIMARY ACTION BUTTON (Guided Zero-Error Flow) */}
      <SafeActionButton
        type="button"
        disabled={primaryAction.disabled}
        loadingText={primaryAction.loadingText}
        onClick={primaryAction.onClick}
        className={`w-full p-4 rounded-2xl border-2 text-left transition flex items-center justify-between gap-4 cursor-pointer active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed ${primaryToneClasses}`}
      >
        <div className="space-y-0.5 min-w-0">
          <div className="text-[11px] font-mono font-black uppercase tracking-wider opacity-80">
            ▶ ขั้นตอนถัดไป • {primaryAction.badge}
          </div>
          <div className="text-base md:text-lg font-black leading-snug truncate">
            {primaryAction.label}
          </div>
          <div className="text-xs font-bold opacity-85 leading-tight">
            {primaryAction.sublabel}
          </div>
        </div>
        <div className="w-11 h-11 rounded-xl bg-black/15 flex items-center justify-center shrink-0">
          {primaryAction.tone === 'sky' ? (
            <Eye className="w-6 h-6" />
          ) : primaryAction.tone === 'emerald' ? (
            <Play className="w-6 h-6 fill-current" />
          ) : primaryAction.tone === 'amber' ? (
            primaryAction.label.includes('ล็อก') ? (
              <Pause className="w-6 h-6 fill-current" />
            ) : (
              <Eye className="w-6 h-6" />
            )
          ) : (
            <SkipForward className="w-6 h-6" />
          )}
        </div>
      </SafeActionButton>

      {/* 3. SECONDARY / SAFETY-GUARDED CONTROLS (Low Visual Weight + 2-Click Guard on Dangerous Actions) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/90">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Guarded Reset / Standby */}
          <button
            type="button"
            disabled={step1.disabled}
            onClick={handleGuardedReset}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40 ${
              armedGuard === 'RESET'
                ? 'bg-red-600 hover:bg-red-500 text-white border-red-300 animate-pulse'
                : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title={step1.sublabel}
          >
            {armedGuard === 'RESET' ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>
              {armedGuard === 'RESET'
                ? '⚠️ กดซ้ำเพื่อยืนยันรีเซ็ตข้อนี้'
                : step1.label}
            </span>
          </button>

          {/* Direct Start Timer shortcut if GM wants to skip Preview */}
          {needsPreviewFirst && !step2.disabled && (
            <SafeActionButton
              type="button"
              showSpinner={false}
              onClick={step2.onClick}
              className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-emerald-950 text-emerald-300 border border-emerald-700/60 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>ข้ามไปจับเวลาเลย</span>
            </SafeActionButton>
          )}

          {/* Override Reveal if active & not all submitted */}
          {secondaryStep3Action && (
            <SafeActionButton
              type="button"
              showSpinner={false}
              disabled={secondaryStep3Action.disabled}
              onClick={secondaryStep3Action.onClick}
              className="px-3 py-1.5 rounded-xl bg-red-950/70 hover:bg-red-900 border border-red-500/60 text-red-200 text-xs font-black transition cursor-pointer"
            >
              {secondaryStep3Action.label}
            </SafeActionButton>
          )}
        </div>

        {/* Guarded Early Skip to Next Question (when not yet revealed) */}
        {activeStep < 4 && (
          <button
            type="button"
            disabled={step4.disabled}
            onClick={handleGuardedSkip}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40 ${
              armedGuard === 'SKIP'
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-white animate-pulse font-black'
                : 'bg-slate-950 hover:bg-slate-800 text-slate-400 border-slate-800'
            }`}
            title={step4.sublabel}
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>
              {armedGuard === 'SKIP'
                ? '⚠️ ยังไม่เฉลย! กดซ้ำเพื่อข้ามข้อ'
                : 'ข้ามไปข้อถัดไป'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
