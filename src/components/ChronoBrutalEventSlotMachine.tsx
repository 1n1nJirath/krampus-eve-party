import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CHRONO_BRUTAL_EVENTS, getChronoBrutalEventMeta } from '../logic/chronoLogic';
import { ChronoBrutalEventId, DisplayMode, RoundConfig, Team, TeamId } from '../types/game';
import { soundFX } from '../utils/sound';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { Game22EventExplainStage } from './Game22EventExplainStage';

export interface ChronoBrutalEventSlotMachineProps {
  activeEventId?: ChronoBrutalEventId | null;
  drawnAt?: number;
  eventLogs?: string[];
  displayMode?: DisplayMode;
  round?: RoundConfig;
  teams?: Record<TeamId, Team>;
}

const ITEM_HEIGHT_PX = 112;
const VIEWPORT_ROWS = 3;
const VIEWPORT_HEIGHT_PX = ITEM_HEIGHT_PX * VIEWPORT_ROWS; // 336px
const REEL_CYCLES = 6;

/**
 * Strips any leading number ("1. ", "2. ") and trailing English parenthetical "(...)"
 * so the slot reel displays crisp Thai titles exactly like the design reference.
 */
function formatSlotEventTitle(title: string): string {
  return title
    .replace(/^\d+\.\s*/, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
}

/**
 * Deceleration curve with subtle casino slot machine overshoot bounce near lock-in.
 */
function slotSpinEasingWithOvershoot(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const s = 0.65;
  const inv = t - 1;
  return 1 + (s + 1) * inv * inv * inv + s * inv * inv;
}

const MARQUEE_BULB_POSITIONS = [
  { left: '4%', top: '76%' },
  { left: '6%', top: '42%' },
  { left: '12%', top: '16%' },
  { left: '21%', top: '10%' },
  { left: '31%', top: '10%' },
  { left: '69%', top: '10%' },
  { left: '79%', top: '10%' },
  { left: '88%', top: '16%' },
  { left: '94%', top: '42%' },
  { left: '96%', top: '76%' },
] as const;

export const ChronoBrutalEventSlotMachine: React.FC<ChronoBrutalEventSlotMachineProps> = ({
  activeEventId,
  drawnAt,
  round,
  teams,
}) => {
  const reelStrip = useMemo(
    () => Array.from({ length: REEL_CYCLES }, () => CHRONO_BRUTAL_EVENTS).flat(),
    []
  );

  const [translateYPx, setTranslateYPx] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [isSettled, setIsSettled] = useState<boolean>(false);
  const [spinProgress, setSpinProgress] = useState<number>(0);
  const [showResultPopup, setShowResultPopup] = useState<boolean>(false);

  const animRef = useRef<number | null>(null);
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastClickRowRef = useRef<number>(-1);
  const lastAnimKeyRef = useRef<string>('');

  useEffect(() => {
    if (popupTimerRef.current) {
      clearTimeout(popupTimerRef.current);
      popupTimerRef.current = null;
    }

    if (!activeEventId) {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
      lastAnimKeyRef.current = '';
      setIsSpinning(false);
      setIsSettled(false);
      setSpinProgress(0);
      setShowResultPopup(false);
      setTranslateYPx(0);
      return;
    }

    const eventCount = CHRONO_BRUTAL_EVENTS.length;
    const targetOffsetInCycle = Math.max(
      0,
      CHRONO_BRUTAL_EVENTS.findIndex((ev) => ev.id === activeEventId)
    );
    const startRowIndex = 1;
    const targetRowIndex = (REEL_CYCLES - 2) * eventCount + targetOffsetInCycle;

    const startY = -(startRowIndex - 1) * ITEM_HEIGHT_PX;
    const endY = -(targetRowIndex - 1) * ITEM_HEIGHT_PX;

    const animKey = `${activeEventId}-${drawnAt || 0}`;
    if (lastAnimKeyRef.current === animKey) {
      return;
    }
    lastAnimKeyRef.current = animKey;

    if (animRef.current) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }

    setIsSpinning(true);
    setIsSettled(false);
    setShowResultPopup(false);
    setSpinProgress(0);
    lastClickRowRef.current = startRowIndex;
    setTranslateYPx(startY);

    const startTime = performance.now();
    const durationMs = 2750;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.max(0, Math.min(1, elapsed / durationMs));
      const eased = slotSpinEasingWithOvershoot(t);
      const currentY = startY + (endY - startY) * eased;
      setTranslateYPx(currentY);
      setSpinProgress(Math.min(100, Math.round(t * 100)));

      const centerRow = Math.round(-currentY / ITEM_HEIGHT_PX) + 1;
      if (centerRow !== lastClickRowRef.current && t < 0.96) {
        lastClickRowRef.current = centerRow;
        soundFX.playSlotReelClick(Math.max(0.18, 1 - t));
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        animRef.current = null;
        setTranslateYPx(endY);
        setIsSpinning(false);
        setIsSettled(true);
        setSpinProgress(100);
        soundFX.playSlotLockClunk();
        soundFX.playFanfare();
        popupTimerRef.current = setTimeout(() => {
          setShowResultPopup(true);
        }, 650);
      }
    };

    animRef.current = requestAnimationFrame(tick);

    return () => {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
      if (popupTimerRef.current) {
        clearTimeout(popupTimerRef.current);
        popupTimerRef.current = null;
      }
    };
  }, [activeEventId, drawnAt]);

  const activeMeta = getChronoBrutalEventMeta(activeEventId);
  const cleanActiveTitle = activeMeta ? formatSlotEventTitle(activeMeta.title) : '';
  const centerRowIndex = Math.round(-translateYPx / ITEM_HEIGHT_PX) + 1;

  return (
    <div className="relative flex-1 min-h-0 w-full max-w-full h-full flex flex-col items-center justify-center px-4 sm:px-14 md:px-16 py-3 select-none overflow-hidden box-border">
      {/* Subtle Top-Left Stage Eyebrow */}
      <div className="absolute top-3 left-5 text-xs md:text-sm font-bold text-[#E7BE6A] tracking-wide">
        ห้อง 2 · พาร์ทที่ 2
      </div>

      {/* FULLSCREEN CENTERPIECE SLOT MACHINE CABINET (Matching Reference Image 4, Bounded Inside Viewport) */}
      <div className="relative w-full max-w-4xl flex items-center justify-center pt-10 md:pt-12 box-border">
        {/* Krampus Mascot Perched on Top Center of Marquee */}
        <div className="absolute -top-2 md:-top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <img
            src={KRAMPUS_SPRITES.dice}
            alt="Krampus"
            className={`w-24 h-24 md:w-28 md:h-28 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)] transition-transform duration-300 ${
              isSpinning ? 'scale-110 -rotate-3' : 'scale-100'
            }`}
          />
        </div>

        {/* Main Wooden & Brass Cabinet */}
        <div className="relative w-full max-w-4xl flex flex-col">
          {/* Arched Marquee Top Cap */}
          <div className="relative mx-auto w-full rounded-t-[4rem] md:rounded-t-[5.5rem] bg-gradient-to-b from-[#5A2D18] to-[#472212] border-t-[3px] border-x-[3px] border-[#C89D54] pt-12 pb-5 px-8 text-center shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
            {/* Glowing Marquee Bulbs along the Arch */}
            {MARQUEE_BULB_POSITIONS.map((pos, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                className={`pointer-events-none absolute w-3 h-3 rounded-full bg-[#FFF0B8] shadow-[0_0_12px_3px_rgba(255,224,130,0.9)] ${
                  isSpinning ? 'animate-pulse' : ''
                }`}
                style={{
                  left: pos.left,
                  top: pos.top,
                  transform: 'translate(-50%, -50%)',
                  animationDelay: `${idx * 90}ms`,
                }}
              />
            ))}

            <h2 className="font-manor-display font-black text-3xl sm:text-4xl md:text-5xl text-[#F2C15A] tracking-wide drop-shadow-[0_3px_0_rgba(30,14,8,0.95)]">
              ครามปุสจับฉลาก
            </h2>
          </div>

          {/* Cabinet Body */}
          <div className="relative w-full rounded-b-[2rem] bg-gradient-to-b from-[#492313] to-[#3B1B0E] border-[3px] border-[#C89D54] px-6 sm:px-10 md:px-12 pt-7 pb-6 shadow-[0_24px_65px_rgba(0,0,0,0.75)]">
            {/* Right-Side Animated Slot Lever Arm */}
            <div
              aria-hidden="true"
              className="hidden sm:flex flex-col items-center absolute -right-11 md:-right-14 top-1/2 -translate-y-1/2 z-20"
            >
              {/* Lever Rod + Red Knob */}
              <div
                className="flex flex-col items-center origin-bottom transition-transform duration-500 ease-in-out"
                style={{
                  transform: isSpinning ? 'scaleY(0.55) translateY(34px)' : 'scaleY(1) translateY(0px)',
                }}
              >
                <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gradient-to-br from-[#FF7E8A] via-[#DC3B4B] to-[#8F1B26] border-2 border-[#F8B4BA]/60 shadow-[0_6px_16px_rgba(0,0,0,0.6)]" />
                <div className="w-3 h-32 md:h-40 bg-gradient-to-r from-[#C89D54] via-[#F4D37E] to-[#9A6F2A] border-x border-[#5C3D18] -mt-1" />
              </div>
              {/* Lever Pivot Box */}
              <div className="w-8 h-16 -ml-4 -mt-2 rounded-r-xl bg-[#3B1B0E] border-y-2 border-r-2 border-[#C89D54] shadow-lg" />
            </div>

            {/* Full-Width 3D Cylindrical Slot Reel Window */}
            <div
              className="relative w-full rounded-2xl border-[3px] border-[#C89D54] overflow-hidden shadow-[inset_0_16px_28px_rgba(0,0,0,0.5),inset_0_-16px_28px_rgba(0,0,0,0.5)]"
              style={{
                height: `${VIEWPORT_HEIGHT_PX}px`,
                background:
                  'linear-gradient(180deg, #6E6359 0%, #B4A89B 14%, #F2ECE4 32%, #FFFFFF 50%, #F2ECE4 68%, #B4A89B 86%, #6E6359 100%)',
              }}
            >
              {/* Top & Bottom Cylindrical Shadow Masks */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 z-20"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(28,16,12,0.72) 0%, rgba(28,16,12,0.18) 55%, rgba(28,16,12,0) 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 z-20"
                style={{
                  background:
                    'linear-gradient(0deg, rgba(28,16,12,0.72) 0%, rgba(28,16,12,0.18) 55%, rgba(28,16,12,0) 100%)',
                }}
              />

              {/* Left & Right Gold Inward Payline Triangles (Clean, No Cluttered Box) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 z-30 w-0 h-0 border-y-[16px] border-y-transparent border-l-[22px] border-l-[#F2C15A] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 z-30 w-0 h-0 border-y-[16px] border-y-transparent border-r-[22px] border-r-[#F2C15A] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
              />

              {/* Idle State before Admin Triggers Spin */}
              {!activeEventId ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-8 text-center">
                  <div className="text-5xl md:text-6xl opacity-85">🎰</div>
                  <div className="font-manor-display font-black text-3xl sm:text-4xl md:text-5xl text-[#241B36]">
                    เตรียมสุ่มกติกาพิเศษ
                  </div>
                  <div className="text-base md:text-xl font-bold text-[#5C4B42]">
                    รอแอดมินกดเริ่มสุ่ม...
                  </div>
                </div>
              ) : (
                /* Scrolling Vertical Strip (`translateY`) — No Leading Numbers */
                <div
                  className="w-full will-change-transform"
                  style={{
                    transform: `translate3d(0, ${translateYPx.toFixed(2)}px, 0)`,
                  }}
                >
                  {reelStrip.map((ev, idx) => {
                    const isCenter = idx === centerRowIndex;
                    const cleanTitle = formatSlotEventTitle(ev.title);
                    return (
                      <div
                        key={`${ev.id}-${idx}`}
                        className={`w-full px-10 flex items-center justify-center gap-4 md:gap-5 transition-opacity duration-100 ${
                          isCenter
                            ? 'opacity-100 scale-100'
                            : 'opacity-45 blur-[0.8px] scale-90'
                        }`}
                        style={{ height: `${ITEM_HEIGHT_PX}px` }}
                      >
                        <span
                          className={
                            isCenter
                              ? 'text-5xl md:text-6xl shrink-0'
                              : 'text-3xl md:text-4xl shrink-0'
                          }
                        >
                          {ev.icon}
                        </span>
                        <div
                          className={`font-manor-display font-black truncate ${
                            isCenter
                              ? 'text-4xl sm:text-5xl md:text-[56px] text-[#221933]'
                              : 'text-2xl sm:text-3xl md:text-4xl text-[#4C4256]'
                          }`}
                        >
                          {cleanTitle}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Caption + Brass Progress Bar */}
            <div className="mt-5 flex flex-col items-center gap-2.5">
              <div className="text-xl sm:text-2xl md:text-3xl font-black text-[#FFF6EA] tracking-wide text-center">
                {!activeEventId
                  ? 'รอแอดมินกดเริ่มสุ่มกติกาพิเศษ...'
                  : isSettled && activeMeta
                  ? `รอบนี้เจอ... ${cleanActiveTitle}!`
                  : 'กำลังสุ่มกติกาพิเศษ...'}
              </div>

              <div className="w-64 sm:w-80 h-3.5 rounded-full bg-[#2A130A] border-2 border-[#C89D54]/80 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C89D54] via-[#F7D070] to-[#C89D54] transition-all duration-150"
                  style={{ width: `${activeEventId ? spinProgress : 0}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FULL-BLEED EVENT EXPLANATION STAGE (Opens automatically once settled — Zero Redundant Boxes) */}
      {showResultPopup && isSettled && activeMeta && (
        <Game22EventExplainStage
          eventId={activeMeta.id}
          round={round}
          teams={teams}
          onClose={() => setShowResultPopup(false)}
        />
      )}
    </div>
  );
};
