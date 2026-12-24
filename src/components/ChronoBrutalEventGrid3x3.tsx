import React, { useEffect, useRef, useState } from 'react';
import { CHRONO_BRUTAL_EVENTS, getChronoBrutalEventMeta } from '../logic/chronoLogic';
import { ChronoBrutalEventId, DisplayMode } from '../types/game';
import { soundFX } from '../utils/sound';

interface ChronoBrutalEventGrid3x3Props {
  activeEventId?: ChronoBrutalEventId | null;
  drawnAt?: number;
  eventLogs?: string[];
  displayMode?: DisplayMode;
}

/**
 * Maps each of the 9 cells of a 3×3 Grid (row 0..2, col 0..2) to either:
 * - One of the 8 outer clockwise slots (0..7) around the center
 * - Or the center pointer hub (row=1, col=1 -> clockwiseIndex = -1)
 *
 * Clockwise Angles (0° = Top-Center pointing up):
 * - Slot 0: Top-Center [0,1] -> 0°
 * - Slot 1: Top-Right [0,2] -> 45°
 * - Slot 2: Middle-Right [1,2] -> 90°
 * - Slot 3: Bottom-Right [2,2] -> 135°
 * - Slot 4: Bottom-Center [2,1] -> 180°
 * - Slot 5: Bottom-Left [2,0] -> 225°
 * - Slot 6: Middle-Left [1,0] -> 270°
 * - Slot 7: Top-Left [0,0] -> 315°
 */
const GRID_CELL_TO_CLOCKWISE_SLOT: number[] = [
  7, // [0,0] Top-Left (315°)
  0, // [0,1] Top-Center (0°)
  1, // [0,2] Top-Right (45°)
  6, // [1,0] Middle-Left (270°)
  -1, // [1,1] Center Pointer Hub
  2, // [1,2] Middle-Right (90°)
  5, // [2,0] Bottom-Left (225°)
  4, // [2,1] Bottom-Center (180°)
  3, // [2,2] Bottom-Right (135°)
];

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

export const ChronoBrutalEventGrid3x3: React.FC<ChronoBrutalEventGrid3x3Props> = ({
  activeEventId,
  drawnAt,
  eventLogs,
  displayMode = 'projector',
}) => {
  const [arrowDeg, setArrowDeg] = useState<number>(0);
  const [highlightedSlot, setHighlightedSlot] = useState<number>(0);
  const [isSettled, setIsSettled] = useState<boolean>(false);

  const animRef = useRef<number | null>(null);
  const lastSlotRef = useRef<number>(-1);
  const lastAnimKeyRef = useRef<string>('');

  const isProjector = displayMode === 'projector';

  useEffect(() => {
    if (!activeEventId) {
      setIsSettled(false);
      setArrowDeg(0);
      setHighlightedSlot(0);
      return;
    }

    const targetSlot = Math.max(
      0,
      CHRONO_BRUTAL_EVENTS.findIndex((ev) => ev.id === activeEventId)
    );
    const animKey = `${activeEventId}-${drawnAt || 0}`;
    if (lastAnimKeyRef.current === animKey) {
      return;
    }
    lastAnimKeyRef.current = animKey;

    if (animRef.current) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }

    setIsSettled(false);
    lastSlotRef.current = -1;

    soundFX.play('wheel-launch');
    const startTime = performance.now();
    const durationMs = 2600;
    const totalRotDeg = 4 * 360 + targetSlot * 45;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.max(0, Math.min(1, elapsed / durationMs));
      const currentDeg = totalRotDeg * easeOutQuart(t);
      const normDeg = ((currentDeg % 360) + 360) % 360;
      const currentSlot = Math.round(normDeg / 45) % 8;

      setArrowDeg(currentDeg);
      setHighlightedSlot(currentSlot);

      if (currentSlot !== lastSlotRef.current && t < 0.99) {
        lastSlotRef.current = currentSlot;
        soundFX.play('wheel-peg', { rate: 1.15 - t * 0.3 });
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        animRef.current = null;
        setArrowDeg(totalRotDeg);
        setHighlightedSlot(targetSlot);
        setIsSettled(true);
        soundFX.play('fanfare');
      }
    };

    animRef.current = requestAnimationFrame(tick);

    return () => {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
    };
  }, [activeEventId, drawnAt]);

  const activeMeta = getChronoBrutalEventMeta(activeEventId);

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row items-stretch justify-between gap-4">
      {/* Left / Main: 3x3 Grid Roulette Board (8 Outer Brutal Events + Center Rotating Pointer Arrow) */}
      <div className="flex-1 grid grid-cols-3 grid-rows-3 gap-2.5 min-h-[340px]">
        {GRID_CELL_TO_CLOCKWISE_SLOT.map((slotIdx, gridCellIndex) => {
          // Center cell [1,1]: Rotating Pointer Arrow Hub
          if (slotIdx === -1) {
            return (
              <div
                key="center-hub"
                className={`rounded-3xl border-4 flex flex-col items-center justify-center p-3 relative overflow-hidden ${
                  isProjector
                    ? 'bg-black border-amber-400'
                    : 'bg-slate-950/95 border-amber-400 shadow-[0_0_40px_rgba(245,158,11,0.45)]'
                }`}
              >
                <div
                  className="w-20 h-20 md:w-24 md:h-24 flex items-center justify-center"
                  style={{
                    transform: `rotate(${arrowDeg.toFixed(1)}deg)`,
                  }}
                >
                  <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="#110e20"
                      stroke="#facc15"
                      strokeWidth="4"
                    />
                    {/* Glowing Pointer Arrow pointing to 12 o'clock (0°) */}
                    <polygon
                      points="50,4 36,34 45,30 45,66 55,66 55,30 64,34"
                      fill="#ef4444"
                      stroke="#fef08a"
                      strokeWidth="3"
                    />
                    <circle cx="50" cy="50" r="8" fill="#fef08a" />
                  </svg>
                </div>
                <span className="mt-1 text-[11px] font-mono font-black uppercase tracking-wider text-amber-300">
                  {isSettled ? 'LOCKED!' : 'SPINNING...'}
                </span>
              </div>
            );
          }

          const ev = CHRONO_BRUTAL_EVENTS[slotIdx];
          const isHighlighted = highlightedSlot === slotIdx;
          const isWinner = isSettled && activeEventId === ev.id;

          return (
            <div
              key={ev.id || gridCellIndex}
              className={`rounded-2xl border-3 p-3 flex flex-col justify-between transition-all duration-150 ${
                isWinner
                  ? 'bg-gradient-to-br from-red-900 via-amber-950 to-black border-amber-300 scale-[1.03] shadow-[0_0_35px_rgba(250,204,21,0.85)] z-10'
                  : isHighlighted
                  ? 'bg-red-950/95 border-yellow-300 shadow-[0_0_24px_rgba(250,204,21,0.65)] scale-[1.01]'
                  : isSettled
                  ? 'bg-slate-950/60 border-slate-800 opacity-45'
                  : 'bg-slate-950/90 border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-2xl md:text-3xl">{ev.icon}</span>
                {isWinner && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-black font-mono font-black text-[10px] uppercase">
                    ACTIVE
                  </span>
                )}
              </div>
              <div className="font-black text-sm md:text-base text-white leading-tight mt-1">
                {ev.title}
              </div>
              <div className="text-[11px] md:text-xs font-bold text-amber-200/90 line-clamp-2 mt-1">
                {ev.ruleSummary}
              </div>
            </div>
          );
        })}
      </div>

      {/* Right / Expanded Rule Spotlight Card (Clean Event Title + Direct Rule Description Only) */}
      {activeMeta && (
        <div
          className={`lg:w-[42%] rounded-3xl border-4 p-6 flex flex-col justify-center text-center gap-4 transition-all duration-300 ${
            isSettled
              ? 'bg-gradient-to-b from-red-950 via-slate-950 to-black border-amber-400 shadow-[0_0_50px_rgba(245,158,11,0.45)]'
              : 'bg-slate-950/90 border-red-500/60'
          }`}
        >
          <div className="text-6xl md:text-7xl">{activeMeta.icon}</div>
          <h2 className="text-3xl md:text-4xl font-black text-amber-300 tracking-tight">
            {activeMeta.title}
          </h2>
          <p className="text-xl md:text-2xl font-extrabold text-white leading-snug bg-black/75 border-2 border-red-400/60 rounded-2xl px-6 py-4">
            {activeMeta.ruleSummary}
          </p>
          {eventLogs && eventLogs.length > 0 && (
            <div className="w-full rounded-2xl bg-amber-950/75 border-2 border-amber-400 p-3.5 space-y-1 text-base md:text-lg font-black text-amber-200">
              {eventLogs.map((log, idx) => (
                <div key={idx}>{log}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
