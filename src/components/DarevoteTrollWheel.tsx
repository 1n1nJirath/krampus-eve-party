import React, { useEffect, useRef, useState } from 'react';
import { DARE_WHEEL_SLICES, DareWheelSlice } from '../logic/game4';
import { soundFX } from '../utils/sound';
import { KrampusHead } from './FilmReel';
import { CandleIcon, SkullIcon } from './display/gallowsIcons';

interface DarevoteTrollWheelProps {
  teamLabel: string;
  settledResult?: 'SURVIVE' | 'EXECUTE';
  /** Authoritative slice ID from Host (ensures 100% deterministic pointer landing) */
  activeSliceId?: string | null;
  onSpinComplete: (result: 'SURVIVE' | 'EXECUTE') => void;
}

/** Krampus's wheel for a tied vote: ten wedges, candle or skull, landing on the host's slice. */
export const DarevoteTrollWheel: React.FC<DarevoteTrollWheelProps> = ({
  teamLabel,
  settledResult,
  activeSliceId,
  onSpinComplete,
}) => {
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landedSlice, setLandedSlice] = useState<DareWheelSlice | null>(null);
  const animatedSliceIdRef = useRef<string | null>(null);
  const localTimersRef = useRef<number[]>([]);
  // Kept in a ref: a new callback on every render must not restart or cut off the spin.
  const onSpinCompleteRef = useRef(onSpinComplete);
  onSpinCompleteRef.current = onSpinComplete;

  const sliceDeg = 360 / DARE_WHEEL_SLICES.length;

  const clearLocalTimers = () => {
    localTimersRef.current.forEach((id) => window.clearTimeout(id));
    localTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearLocalTimers();
    };
  }, []);

  // Authoritative Host-driven spin animation when `activeSliceId` arrives on /display
  useEffect(() => {
    clearLocalTimers();

    if (!activeSliceId) {
      animatedSliceIdRef.current = null;
      setLandedSlice(null);
      setSpinning(false);
      return;
    }
    if (animatedSliceIdRef.current === activeSliceId) return;
    animatedSliceIdRef.current = activeSliceId;

    const targetIdx = DARE_WHEEL_SLICES.findIndex((s) => s.id === activeSliceId);
    const safeIdx = targetIdx >= 0 ? targetIdx : 0;
    const slice = DARE_WHEEL_SLICES[safeIdx];
    const centerDeg = safeIdx * sliceDeg + sliceDeg / 2;
    const baseTarget = 360 * 6 + (360 - centerDeg);

    setSpinning(true);
    setLandedSlice(null);

    const schedule = (ms: number, fn: () => void) => {
      localTimersRef.current.push(window.setTimeout(fn, ms));
    };

    // /display-only rhythmic wheel tick cues during spin deceleration
    const tickDelays = [120, 260, 420, 620, 860, 1140, 1460, 1840, 2280, 2760];
    tickDelays.forEach((ms, i) => {
      schedule(ms, () => {
        soundFX.play('wheel-peg', { rate: 1.2 - i * 0.04 });
      });
    });

    soundFX.play('wheel-launch');
    [0, 300, 700, 1200, 1700, 2200].forEach((ms, i) => {
      schedule(ms, () => soundFX.setWheelSpeed(1 - i * 0.17));
    });
    schedule(2560, () => soundFX.play('wheel-tense'));

    // False-stop tease then bounce cleanly onto authoritative target slice
    setAngle(baseTarget - 34);
    schedule(2600, () => setAngle(baseTarget + 12));
    schedule(3200, () => setAngle(baseTarget));
    schedule(3850, () => {
      soundFX.stopWheel();
      setSpinning(false);
      setLandedSlice(slice);
      if (slice.result === 'EXECUTE') {
        soundFX.play('stamp');
      } else {
        soundFX.play('miracle');
      }
      onSpinCompleteRef.current(slice.result);
    });

    return () => {
      clearLocalTimers();
      soundFX.stopWheel();
      animatedSliceIdRef.current = null;
    };
  }, [activeSliceId, sliceDeg]);

  // Fallback for legacy non-sliceId usage
  useEffect(() => {
    if (!activeSliceId && settledResult && !spinning) {
      const targetIdx = DARE_WHEEL_SLICES.findIndex((s) => s.result === settledResult);
      if (targetIdx >= 0) {
        const centerDeg = targetIdx * sliceDeg + sliceDeg / 2;
        setAngle(360 - centerDeg);
        setLandedSlice(DARE_WHEEL_SLICES[targetIdx]);
      }
    }
  }, [activeSliceId, settledResult, spinning, sliceDeg]);

  const wedges = DARE_WHEEL_SLICES.map(
    (s, i) =>
      `${s.result === 'SURVIVE' ? '#d9c9a4' : '#7d0f18'} ${i * sliceDeg}deg ${(i + 1) * sliceDeg}deg`
  ).join(', ');
  const resolvedSlice =
    landedSlice ||
    (activeSliceId && !spinning
      ? DARE_WHEEL_SLICES.find((s) => s.id === activeSliceId) || null
      : null);

  return (
    <div className="gl-wheel">
      <div className="gl-wheel-rim">
        <div
          className="gl-wheel-face"
          style={{
            background: `conic-gradient(${wedges})`,
            transform: `rotate(${angle}deg)`,
            transition: spinning
              ? 'transform 2.55s cubic-bezier(0.12, 0.85, 0.25, 1)'
              : 'transform 0.55s ease-out',
          }}
        >
          {DARE_WHEEL_SLICES.map((s, i) => (
            <i key={s.id} style={{ transform: `rotate(${i * sliceDeg + sliceDeg / 2}deg)` }}>
              {s.result === 'SURVIVE' ? <CandleIcon /> : <SkullIcon />}
            </i>
          ))}
        </div>
        <svg viewBox="0 0 100 100" aria-hidden="true" className="gl-wheel-hub">
          <circle cx="50" cy="50" r="46" fill="#1d1716" stroke="#6a5c55" strokeWidth="6" />
          <g transform="translate(50 52) scale(0.95)">
            <KrampusHead fill="#d8c9a6" cut="#1d1716" />
          </g>
        </svg>
        <svg viewBox="0 0 40 60" aria-hidden="true" className="gl-wheel-pointer">
          <path d="M20 58 4 16C0 6 8 2 20 2s20 4 16 14z" fill="#c9ccc6" stroke="#191413" strokeWidth="3" />
        </svg>
      </div>
      <div className="gl-wheel-say">
        <h2>{teamLabel}</h2>
        {resolvedSlice ? (
          <>
            <p>{resolvedSlice.taunt}</p>
            <strong className={resolvedSlice.result === 'SURVIVE' ? 'is-good' : 'is-bad'}>
              {resolvedSlice.result === 'SURVIVE' ? 'รอด! ได้ 150 ฿' : 'โดนประหาร! เสียหัวใจ 1 ดวง'}
            </strong>
          </>
        ) : (
          <p>{spinning ? 'จะรอดหรือไม่รอดน้า...' : 'เดี๋ยวข้าหมุนให้ ใจเย็น ๆ~'}</p>
        )}
      </div>
    </div>
  );
};
