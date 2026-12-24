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
import { FilmReel, HornPointer } from './FilmReel';
import { Game22EventExplainStage } from './Game22EventExplainStage';
import { CHRONO_EVENT_ICONS, RoomIcon } from './play/RoomIcon';
import '../styles/cinemaDraw.css';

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
  const [isSettled, setIsSettled] = useState<boolean>(false);
  const [showResultPopup, setShowResultPopup] = useState<boolean>(false);

  const stripRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  /** Where a free spin was, and how fast it was going, at the moment it was stopped. */
  const handoffRef = useRef<{ pos: number; speed: number } | null>(null);

  // The browser plays the reel off the main thread, so a state sync cannot make it stutter.
  // `pos` is how far the strip has scrolled up; row `pos / ITEM_HEIGHT_PX + 1` sits on the payline.
  useEffect(() => {
    const strip = stripRef.current;
    setIsSettled(false);
    setShowResultPopup(false);
    if (!strip || (!isFreeSpinning && !activeEventId)) {
      handoffRef.current = null;
      setIsSpinning(false);
      return;
    }
    setIsSpinning(true);
    if (!handoffRef.current) soundFX.play('wheel-launch');
    soundFX.startLoop('reel-loop', { volume: 0.7 });

    const toTransform = (pos: number) => ({ transform: `translate3d(0, ${(-pos).toFixed(2)}px, 0)` });
    let frame = 0;
    let lastRow = -1;
    const clickOnNewRow = (pos: number, loudness: number) => {
      const row = Math.round(pos / ITEM_HEIGHT_PX);
      if (row !== lastRow) {
        if (lastRow !== -1) soundFX.play('reel-click', { volume: loudness });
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
        soundFX.stopLoop('reel-loop');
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
      soundFX.adjustLoop('reel-loop', { volume: 0.7 * (1 - t), rate: 1 - t * 0.6 });
      if (t < 0.96) clickOnNewRow(posAt(t), Math.max(0.18, 1 - t));
      if (t < 1) {
        frame = requestAnimationFrame(follow);
        return;
      }
      soundFX.stopLoop('reel-loop');
      setIsSpinning(false);
      setIsSettled(true);
      soundFX.play('reel-stop');
      soundFX.play('fanfare', { delayMs: 250 });
      popupTimer = setTimeout(() => setShowResultPopup(true), CHRONO_EVENT_EXPLAIN_DELAY_MS);
    };
    frame = requestAnimationFrame(follow);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(popupTimer);
      reel.cancel();
      progress?.cancel();
      soundFX.stopLoop('reel-loop');
    };
  }, [isFreeSpinning, spinStartedAt, activeEventId, drawnAt, settleDurationMs]);

  const activeMeta = getChronoBrutalEventMeta(activeEventId);
  const cleanActiveTitle = activeMeta ? formatSlotEventTitle(activeMeta.title) : '';

  return (
    <div className="cd relative flex-1 min-h-0 w-full max-w-full h-full flex flex-col items-center justify-center px-4 sm:px-14 md:px-16 py-3 select-none overflow-hidden box-border">
      <div className="absolute top-3 left-5 text-xs md:text-sm font-bold text-[#E7BE6A] tracking-wide">
        {ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}
      </div>

      {/* Krampus's projector: the film runs past the lamp and stops on one frame */}
      <div className={`cd-projector relative w-full max-w-4xl pt-16 md:pt-[5.5rem] ${isSpinning ? 'is-running' : ''}`}>
        <FilmReel className="cd-reel hidden lg:block absolute w-64 h-64 -left-32 top-0" />
        <FilmReel className="cd-reel hidden lg:block absolute w-64 h-64 -right-32 top-0" />

        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <img
            src={KRAMPUS_SPRITES.dice}
            alt="Krampus"
            className="w-24 h-24 md:w-28 md:h-28 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.6)]"
          />
        </div>

        <div className="cd-sign z-20 mx-auto w-[88%] px-8 pt-9 pb-5 text-center">
          <h2 className="cd-title text-4xl md:text-5xl lg:text-6xl">ครามปุสจับฉลาก</h2>
        </div>

        <div className="cd-machine px-8 sm:px-14 pt-9 pb-6 -mt-2">
          <span className="cd-rivet left-3 top-5" />
          <span className="cd-rivet right-3 top-5" />
          <span className="cd-rivet left-3 bottom-3" />
          <span className="cd-rivet right-3 bottom-3" />

          {/* Hand crank */}
          <div aria-hidden="true" className="hidden sm:block absolute -right-14 bottom-10 w-28 h-28 z-10">
            <svg viewBox="0 0 112 112" className="cd-crank w-full h-full overflow-visible">
              <path d="M56 56V10" stroke="#99917F" strokeWidth="12" strokeLinecap="round" />
              <circle cx="56" cy="56" r="17" fill="#57514B" stroke="#15110F" strokeWidth="4" />
              <circle cx="56" cy="8" r="14" fill="#A5121E" stroke="#15110F" strokeWidth="4" />
            </svg>
          </div>

          <div className="cd-gate" style={{ height: `${VIEWPORT_HEIGHT_PX}px` }}>
            {!activeEventId && !isFreeSpinning ? (
              <div className="cd-film h-full">
                <div className="cd-frame h-full flex flex-col items-center justify-center gap-2 px-8 text-center">
                  <RoomIcon name="clapper" className="w-20 h-20" />
                  <div className="cd-title text-4xl md:text-6xl">ใบไหนดีน้า~</div>
                  <div className="text-base md:text-2xl font-bold">ใบไหนออก ข้อนี้ต้องเล่นตามนั้น</div>
                </div>
              </div>
            ) : (
              <>
                <div className="cd-gate-dark is-top" />
                <div className="cd-gate-dark is-bottom" />
                <div className="cd-gate-lit" />
                <HornPointer className="cd-horn left-0" />
                <HornPointer className="cd-horn right-0 -scale-x-100" />

                <div ref={stripRef} className="cd-film w-full will-change-transform">
                  {reelStrip.map((ev, idx) => (
                    <div
                      key={`${ev.id}-${idx}`}
                      className="cd-frame w-full px-8 flex items-center justify-center gap-5"
                      style={{ height: `${ITEM_HEIGHT_PX}px` }}
                    >
                      <RoomIcon name={CHRONO_EVENT_ICONS[ev.id]} className="w-16 h-16 shrink-0" />
                      <div className="cd-title truncate text-4xl sm:text-5xl md:text-[56px]">
                        {formatSlotEventTitle(ev.title)}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            <div className="cd-title text-2xl md:text-4xl text-[#FFF6EA] text-center">
              {isFreeSpinning
                ? 'จะหยุดเมื่อไหร่ ข้าไม่บอกหรอก~'
                : !activeEventId
                ? 'ข้าจะจับฉลากละนะ~'
                : isSettled && activeMeta
                ? `ข้าจับได้... ${cleanActiveTitle}!`
                : 'จะออกใบไหนน้า...'}
            </div>
            <div className="cd-track w-64 sm:w-80 h-3">
              <div ref={progressRef} className="h-full w-full origin-left" style={{ transform: 'scaleX(0)' }} />
            </div>
          </div>
        </div>
      </div>

      {/* FULL-BLEED EVENT EXPLANATION STAGE (opens by itself once settled) */}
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
