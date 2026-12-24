import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import {
  canCutRoundTimer,
  canExtendRoundTimer,
  CUT_SECONDS,
  MAX_EXTEND_SECONDS,
  MIN_SECONDS_AFTER_CUT,
  parseExtendSeconds,
} from '../../logic/adminFlowLogic';
import {
  EXTRA_TIME_PRICE,
  EXTRA_TIME_SECONDS,
  getExtraTimeBlock,
  getExtraTimePrice,
  getExtraTimeRunningTeam,
  getExtraTimeWindowMs,
} from '../../logic/extraTime';
import { TEAM_ORDER } from '../../data/initialData';
import { computeSecondsLeft } from '../../logic/syncLogic';
import { SafeActionButton } from '../SafeActionButton';

export interface ShowDirectorPhaseItem {
  id: string;
  label: string;
  active: boolean;
  done: boolean;
}

interface ShowDirectorBarProps {
  phases: ShowDirectorPhaseItem[];
  nextLabel: string;
  onNext: () => void;
  nextDisabled?: boolean;
  /** Optional pre-flight warning: requires 2-click inline confirmation before advancing */
  confirmWarning?: string | null;
  statusBadge?: string;
  extraRight?: React.ReactNode;
}

export const ShowDirectorBar: React.FC<ShowDirectorBarProps> = ({
  phases,
  nextLabel: stageNextLabel,
  onNext: stageOnNext,
  nextDisabled: stageNextDisabled = false,
  confirmWarning: stageWarning = null,
  statusBadge,
  extraRight,
}) => {
  const {
    state,
    getAuthoritativeNow,
    undoCount,
    undoHostTransition,
    pauseActiveTimer,
    resumeActiveTimer,
    extendActiveTimer,
    cutActiveTimer,
    expireActiveTimerNow,
    buyExtraTime,
    closeElfIntro,
  } = useGame();
  const { round } = state;
  // The elf page covers the big screen, so it has to go before the stage's own next step
  const isElfIntro = Boolean(round.elfIntro);
  const nextLabel = isElfIntro ? '▶ ปิดหน้าพลังเอลฟ์ แล้วไปต่อ' : stageNextLabel;
  const onNext = isElfIntro ? closeElfIntro : stageOnNext;
  const nextDisabled = !isElfIntro && stageNextDisabled;

  const [nowMs, setNowMs] = useState<number>(() => getAuthoritativeNow());
  const [confirmUntil, setConfirmUntil] = useState<number>(0);
  const [extendInput, setExtendInput] = useState<string>('15');
  const lastAdvanceClickAtRef = useRef<number>(0);

  const extraTimeOpenedAt = round.extraTime?.openedAt;
  const extraTimeWindowMs = getExtraTimeWindowMs(round, nowMs);
  const extraTimeTeams =
    extraTimeWindowMs > 0 ? TEAM_ORDER.filter((tid) => !getExtraTimeBlock(state, tid, nowMs)) : [];
  const extraTimeBuyer = getExtraTimeRunningTeam(round);
  const confirmWarning = extraTimeBuyer
    ? `แก๊ง ${state.teams[extraTimeBuyer].number} ซื้อเวลาไว้และยังตอบอยู่`
    : extraTimeTeams.length > 0
    ? 'ยังมีแก๊งที่ซื้อเวลาได้'
    : isElfIntro
    ? null
    : stageWarning;

  useEffect(() => {
    if (!confirmUntil) return;
    const t = setTimeout(() => setConfirmUntil(0), 4000);
    return () => clearTimeout(t);
  }, [confirmUntil]);

  useEffect(() => {
    setConfirmUntil(0);
  }, [nextLabel, confirmWarning]);
  useEffect(() => {
    if (round.status !== 'ACTIVE' || round.isTimerRunning === false) return;
    setNowMs(getAuthoritativeNow());
    const id = setInterval(() => setNowMs(getAuthoritativeNow()), 200);
    return () => clearInterval(id);
  }, [round.status, round.isTimerRunning, round.timerEndAt, getAuthoritativeNow]);

  useEffect(() => {
    if (!extraTimeOpenedAt || round.status !== 'LOCKED') return;
    setNowMs(getAuthoritativeNow());
    const id = setInterval(() => setNowMs(getAuthoritativeNow()), 200);
    return () => clearInterval(id);
  }, [extraTimeOpenedAt, round.status, getAuthoritativeNow]);

  const isRunning = round.status === 'ACTIVE' && round.isTimerRunning !== false;
  const isPaused = round.status === 'ACTIVE' && round.isTimerRunning === false;
  const secondsLeft =
    isRunning && typeof round.timerEndAt === 'number'
      ? computeSecondsLeft(round.timerEndAt, nowMs)
      : typeof round.timerRemainingMs === 'number'
      ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
      : round.durationSeconds || 0;

  const canExtend = canExtendRoundTimer(round, nowMs);
  const canCut = canCutRoundTimer(round, nowMs);
  const extendSeconds = parseExtendSeconds(extendInput);

  const isConfirmArmed = Boolean(confirmWarning) && Date.now() <= confirmUntil;
  const handlePrimaryClick = () => {
    const now = Date.now();
    if (now - lastAdvanceClickAtRef.current < 600) {
      return;
    }
    if (confirmWarning && !isConfirmArmed) {
      lastAdvanceClickAtRef.current = now;
      setConfirmUntil(now + 4000);
      return;
    }
    lastAdvanceClickAtRef.current = now;
    setConfirmUntil(0);
    onNext();
  };

  return (
    <div className="rounded-2xl bg-slate-950/95 border-2 border-amber-400/50 p-3.5 md:p-4 space-y-3 shadow-xl">
      {/* Top Row: Giant 56px Next Step CTA + Live Pure-Seconds Timer + Emergency Controls + Undo */}
      <div className="flex flex-wrap items-center gap-2.5">
        <SafeActionButton
          type="button"
          showSpinner={false}
          disabled={nextDisabled}
          onClick={handlePrimaryClick}
          className={`flex-1 min-w-[240px] min-h-[56px] px-5 py-2.5 rounded-2xl disabled:opacity-50 font-black text-base md:text-lg transition cursor-pointer ${
            isConfirmArmed
              ? 'bg-rose-600 hover:bg-rose-500 text-white border-2 border-amber-300 animate-pulse shadow-[0_0_24px_rgba(225,29,72,0.55)]'
              : 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
          }`}
        >
          {isConfirmArmed ? `⚠️ ${confirmWarning} — กดอีกครั้งเพื่อข้ามเลย` : nextLabel}
        </SafeActionButton>

        {/* Pure-Seconds Timer Readout + Emergency Timer Controls */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-2xl p-1.5">
          <div
            className={`px-3 py-1 rounded-xl font-mono font-black text-xl tabular-nums min-w-[60px] text-center ${
              isRunning && secondsLeft <= 8
                ? 'bg-rose-600/30 text-rose-300 animate-pulse'
                : isPaused
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-slate-950 text-white'
            }`}
            title="เวลาจริงปัจจุบัน (วินาที)"
          >
            {secondsLeft}s
          </div>

          {isRunning ? (
            <button
              type="button"
              onClick={pauseActiveTimer}
              title="พักเวลาชั่วคราว"
              className="min-h-[40px] px-2.5 rounded-xl bg-amber-600/80 hover:bg-amber-500 text-white font-black text-xs flex items-center gap-1 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>พักเวลา</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!isPaused}
              onClick={resumeActiveTimer}
              title="เดินเวลาต่อ"
              className="min-h-[40px] px-2.5 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <Play className="w-3.5 h-3.5" />
              <span>เดินต่อ</span>
            </button>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (canExtend && extendSeconds !== null) extendActiveTimer(extendSeconds);
            }}
            title={
              canExtend
                ? `เพิ่มเวลา 1–${MAX_EXTEND_SECONDS} วินาที`
                : 'เพิ่มเวลาได้เฉพาะตอนที่เวลายังนับถอยหลังอยู่'
            }
            className="flex items-center gap-1"
          >
            <input
              type="text"
              inputMode="numeric"
              maxLength={3}
              aria-label="จำนวนวินาทีที่จะเพิ่ม"
              value={extendInput}
              disabled={!canExtend}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setExtendInput(e.target.value.replace(/\D/g, ''))}
              className="w-14 min-h-[40px] rounded-xl bg-slate-950 border border-slate-600 text-center text-white font-mono font-black text-sm disabled:opacity-40 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={!canExtend || extendSeconds === null}
              className="min-h-[40px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-amber-200 border border-slate-600 font-black text-xs flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-3 h-3" />
              <span>เพิ่มวิ</span>
            </button>
          </form>

          <button
            type="button"
            disabled={!canCut}
            onClick={() => cutActiveTimer(CUT_SECONDS)}
            title={`ลดเวลา ${CUT_SECONDS} วินาที ถ้าเหลือไม่ถึง จะเหลือ ${MIN_SECONDS_AFTER_CUT} วินาทีให้นับถอยหลัง`}
            className="min-h-[40px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-rose-200 border border-slate-600 font-black text-xs flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <Minus className="w-3 h-3" />
            <span>ลด {CUT_SECONDS} วิ</span>
          </button>

          <button
            type="button"
            disabled={round.status !== 'ACTIVE'}
            onClick={expireActiveTimerNow}
            title="จบเวลาทันที & ล็อกคำตอบ"
            className="min-h-[40px] px-2.5 rounded-xl bg-rose-900/80 hover:bg-rose-800 disabled:opacity-40 text-rose-100 border border-rose-500/50 font-black text-xs flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>จบเวลาทันที</span>
          </button>
        </div>

        {/* Host-Only 1-Step Undo */}
        <button
          type="button"
          disabled={undoCount === 0}
          onClick={undoHostTransition}
          title="ย้อนกลับสถานะก่อนหน้า 1 ขั้น (Host-only Stack)"
          className="min-h-[48px] px-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 border border-slate-600 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
          <span>ย้อนกลับ 1 ขั้น</span>
          {undoCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 font-mono text-[10px]">
              {undoCount}
            </span>
          )}
        </button>

        {statusBadge && (
          <span className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 font-mono font-black text-xs text-emerald-300">
            {statusBadge}
          </span>
        )}
        {extraRight}
      </div>

      {(extraTimeBuyer || extraTimeWindowMs > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-950/60 border border-emerald-500/50 px-3 py-2 text-xs font-black text-emerald-200">
          {extraTimeBuyer ? (
            <span>
              💰 แก๊ง {state.teams[extraTimeBuyer].number} ซื้อเวลาแล้ว (
              {round.extraTime?.isFree ? 'ฟรี ใช้เอลฟ์เรน' : `-${EXTRA_TIME_PRICE} ฿`})
              ตอบได้แก๊งเดียว
            </span>
          ) : (
            <>
              <span>
                💰 ซื้อเวลา {EXTRA_TIME_SECONDS} วิ ราคา {EXTRA_TIME_PRICE} ฿ กดได้อีก{' '}
                {Math.ceil(extraTimeWindowMs / 1000)} วิ
              </span>
              {extraTimeTeams.map((tid) => (
                <button
                  key={tid}
                  type="button"
                  onClick={() => buyExtraTime(tid)}
                  className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  ซื้อแทนแก๊ง {state.teams[tid].number}
                  {getExtraTimePrice(state, tid) === 0 && ' (ฟรี)'}
                </button>
              ))}
              {extraTimeTeams.length === 0 && <span>ไม่มีแก๊งที่ซื้อได้</span>}
            </>
          )}
        </div>
      )}

      {/* Bottom Row: Visual Phase Stepper */}
      <div className="flex flex-wrap items-center gap-1.5">
        {phases.map((ph, idx) => (
          <div
            key={ph.id}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-black border flex items-center gap-1 ${
              ph.active
                ? 'bg-amber-400 text-slate-950 border-white shadow'
                : ph.done
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            <span>{ph.done ? '✓' : `${idx + 1}.`}</span>
            <span>{ph.label.replace(/^\d+\.\s*/, '')}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
