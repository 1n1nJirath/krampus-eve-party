import { ROOM2_PART_NAMES } from '../logic/stageNames';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHRONO_BRUTAL_EVENTS,
  CHRONO_EVENT_EXPLAIN_DELAY_MS,
  CHRONO_EVENT_SPIN_MS,
  getChronoBrutalEventMeta,
} from '../logic/chronoLogic';
import { getReelStop, sampleMotion, spinEase } from '../logic/spinMotion';
import { ChronoBrutalEventId, DisplayMode, RoundConfig, Team, TeamId } from '../types/game';
import { soundFX } from '../utils/sound';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { Game22EventExplainStage } from './Game22EventExplainStage';

export interface ChronoBrutalEventSlotMachineProps {
  activeEventId?: ChronoBrutalEventId | null;
  drawnAt?: number;
  /** Set while the reel spins freely, waiting for the Host to stop it. */
  spinStartedAt?: number | null;
  settleMs?: number;
  eventLogs?: string[];
  displayMode?: DisplayMode;
  round?: RoundConfig;
  teams?: Record<TeamId, Team>;
}

const ITEM_HEIGHT_PX = 112;
const VIEWPORT_ROWS = 3;
const VIEWPORT_HEIGHT_PX = ITEM_HEIGHT_PX * VIEWPORT_ROWS; // 336px
const REEL_CYCLES = 5;
const CYCLE_PX = CHRONO_BRUTAL_EVENTS.length * ITEM_HEIGHT_PX;
/** Free spin: px per ms, reached after the ramp-up. */
const FREE_SPIN_SPEED = 0.9;
const FREE_SPIN_RAMP_MS = 900;
const FREE_SPIN_RAMP_PX = (FREE_SPIN_SPEED * FREE_SPIN_RAMP_MS) / 2;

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
  spinStartedAt,
  settleMs,
  round,
  teams,
}) => {
  const reelStrip = useMemo(
    () => Array.from({ length: REEL_CYCLES }, () => CHRONO_BRUTAL_EVENTS).flat(),
    []
  );

  const isFreeSpinning = Boolean(spinStartedAt) && !activeEventId;
  const settleDurationMs = settleMs ?? CHRONO_EVENT_SPIN_MS;

  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [settledRow, setSettledRow] = useState<number | null>(null);
  const [showResultPopup, setShowResultPopup] = useState<boolean>(false);
  const isSettled = settledRow !== null;

  const stripRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  /** Where a free spin was, and how fast it was going, at the moment it was stopped. */
  const handoffRef = useRef<{ pos: number; speed: number } | null>(null);

  // The browser plays the reel off the main thread, so a state sync cannot make it stutter.
  // `pos` is how far the strip has scrolled up; row `pos / ITEM_HEIGHT_PX + 1` sits on the payline.
  useEffect(() => {
    const strip = stripRef.current;
    setSettledRow(null);
    setShowResultPopup(false);
    if (!strip || (!isFreeSpinning && !activeEventId)) {
      handoffRef.current = null;
      setIsSpinning(false);
      return;
    }
    setIsSpinning(true);

    const toTransform = (pos: number) => ({ transform: `translate3d(0, ${(-pos).toFixed(2)}px, 0)` });
    let frame = 0;
    let lastRow = -1;
    const clickOnNewRow = (pos: number, loudness: number) => {
      const row = Math.round(pos / ITEM_HEIGHT_PX);
      if (row !== lastRow) {
        if (lastRow !== -1) soundFX.playSlotReelClick(loudness);
        lastRow = row;
      }
    };

    if (isFreeSpinning) {
      const rampUp = strip.animate(
        sampleMotion(FREE_SPIN_RAMP_MS, (t) => toTransform(FREE_SPIN_RAMP_PX * t * t)),
        { duration: FREE_SPIN_RAMP_MS }
      );
      const loop = strip.animate(
        [toTransform(FREE_SPIN_RAMP_PX), toTransform(FREE_SPIN_RAMP_PX + CYCLE_PX)],
        { duration: CYCLE_PX / FREE_SPIN_SPEED, delay: FREE_SPIN_RAMP_MS, iterations: Infinity }
      );
      const read = () => {
        const elapsed = Math.max(0, Number(loop.currentTime ?? 0));
        const ramp = Math.min(1, elapsed / FREE_SPIN_RAMP_MS);
        const cruised = Math.max(0, elapsed - FREE_SPIN_RAMP_MS) * FREE_SPIN_SPEED;
        return {
          pos: FREE_SPIN_RAMP_PX * ramp * ramp + (cruised % CYCLE_PX),
          speed: FREE_SPIN_SPEED * ramp,
        };
      };
      const follow = () => {
        clickOnNewRow(read().pos, 0.8);
        frame = requestAnimationFrame(follow);
      };
      frame = requestAnimationFrame(follow);
      return () => {
        handoffRef.current = read();
        cancelAnimationFrame(frame);
        rampUp.cancel();
        loop.cancel();
      };
    }

    const from = handoffRef.current;
    handoffRef.current = null;
    const winner = Math.max(
      0,
      CHRONO_BRUTAL_EVENTS.findIndex((ev) => ev.id === activeEventId)
    );
    const targetPos = (winner - 1) * ITEM_HEIGHT_PX;
    let endPos = targetPos + (REEL_CYCLES - 2) * CYCLE_PX;
    let posAt = (t: number) => endPos * spinEase(t);
    if (from && from.speed > 0) {
      const speed = Math.max(from.speed, FREE_SPIN_SPEED / 2);
      const stop = getReelStop(from.pos, targetPos, CYCLE_PX, speed, settleDurationMs);
      endPos = stop.end;
      posAt = stop.at;
    }

    const timing: KeyframeAnimationOptions = { duration: settleDurationMs, fill: 'forwards' };
    const reel = strip.animate(
      sampleMotion(settleDurationMs, (t) => toTransform(posAt(t))),
      timing
    );
    const progress = progressRef.current?.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      timing
    );
    let popupTimer: ReturnType<typeof setTimeout> | undefined;

    const follow = () => {
      const t = Math.min(1, Number(reel.currentTime ?? 0) / settleDurationMs);
      if (t < 0.96) clickOnNewRow(posAt(t), Math.max(0.18, 1 - t));
      if (t < 1) {
        frame = requestAnimationFrame(follow);
        return;
      }
      setIsSpinning(false);
      setSettledRow(Math.round(endPos / ITEM_HEIGHT_PX) + 1);
      soundFX.playSlotLockClunk();
      soundFX.playFanfare();
      popupTimer = setTimeout(() => setShowResultPopup(true), CHRONO_EVENT_EXPLAIN_DELAY_MS);
    };
    frame = requestAnimationFrame(follow);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(popupTimer);
      reel.cancel();
      progress?.cancel();
    };
  }, [isFreeSpinning, spinStartedAt, activeEventId, drawnAt, settleDurationMs]);

  const activeMeta = getChronoBrutalEventMeta(activeEventId);
  const cleanActiveTitle = activeMeta ? formatSlotEventTitle(activeMeta.title) : '';

  return (
    <div className="relative flex-1 min-h-0 w-full max-w-full h-full flex flex-col items-center justify-center px-4 sm:px-14 md:px-16 py-3 select-none overflow-hidden box-border">
      {/* Subtle Top-Left Stage Eyebrow */}
      <div className="absolute top-3 left-5 text-xs md:text-sm font-bold text-[#E7BE6A] tracking-wide">
        {ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}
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
              {!activeEventId && !isFreeSpinning ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-8 text-center">
                  <div className="text-5xl md:text-6xl opacity-85">🎰</div>
                  <div className="font-manor-display font-black text-3xl sm:text-4xl md:text-5xl text-[#241B36]">
                    ใบไหนดีน้า~
                  </div>
                  <div className="text-base md:text-xl font-bold text-[#5C4B42]">
                    ใบไหนออก ข้อนี้ต้องเล่นตามนั้น
                  </div>
                </div>
              ) : (
                /* Scrolling Vertical Strip (`translateY`) — No Leading Numbers */
                <div ref={stripRef} className="w-full will-change-transform">
                  {reelStrip.map((ev, idx) => {
                    return (
                      <div
                        key={`${ev.id}-${idx}`}
                        className={`w-full px-10 flex items-center justify-center gap-4 md:gap-5 transition-opacity duration-300 ${
                          isSettled && idx !== settledRow ? 'opacity-40' : 'opacity-100'
                        }`}
                        style={{ height: `${ITEM_HEIGHT_PX}px` }}
                      >
                        <span className="text-5xl md:text-6xl shrink-0">{ev.icon}</span>
                        <div className="font-manor-display font-black truncate text-4xl sm:text-5xl md:text-[56px] text-[#221933]">
                          {formatSlotEventTitle(ev.title)}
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
                {isFreeSpinning
                  ? 'จะหยุดเมื่อไหร่ ข้าไม่บอกหรอก~'
                  : !activeEventId
                  ? 'ข้าจะจับฉลากละนะ~'
                  : isSettled && activeMeta
                  ? `ข้าจับได้... ${cleanActiveTitle}!`
                  : 'จะออกใบไหนน้า...'}
              </div>

              <div className="w-64 sm:w-80 h-3.5 rounded-full bg-[#2A130A] border-2 border-[#C89D54]/80 overflow-hidden p-0.5">
                <div
                  ref={progressRef}
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#C89D54] via-[#F7D070] to-[#C89D54]"
                  style={{ transform: 'scaleX(0)' }}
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
