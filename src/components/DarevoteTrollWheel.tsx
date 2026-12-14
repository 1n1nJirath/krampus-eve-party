import React, { useEffect, useRef, useState } from 'react';
import { DARE_WHEEL_SLICES, DareWheelSlice } from '../logic/game4';
import { soundFX } from '../utils/sound';

interface DarevoteTrollWheelProps {
  teamLabel: string;
  settledResult?: 'SURVIVE' | 'EXECUTE';
  /** Authoritative slice ID from Host (ensures 100% deterministic pointer landing) */
  activeSliceId?: string | null;
  canSpin: boolean;
  onSpinComplete: (result: 'SURVIVE' | 'EXECUTE') => void;
  size?: 'md' | 'lg';
}

const SHADOW = '0 4px 18px rgba(0,0,0,0.96)';

/**
 * Boxless, Oversized Iconic Skull-vs-Heart Krampus Tie-Breaker Wheel (10 alternating slices).
 * - Zero rectangular box containers
 * - Icon-only wedges (💀 vs 💚) with zero curved/clipped text
 * - Unboxed theatrical Krampus taunt & verdict typography beneath the wheel
 * - Deterministic pointer landing + strict timer/SFX cleanup on unmount or skip
 */
export const DarevoteTrollWheel: React.FC<DarevoteTrollWheelProps> = ({
  teamLabel,
  settledResult,
  activeSliceId,
  canSpin,
  onSpinComplete,
  size = 'lg',
}) => {
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landedSlice, setLandedSlice] = useState<DareWheelSlice | null>(null);
  const animatedSliceIdRef = useRef<string | null>(null);
  const localTimersRef = useRef<number[]>([]);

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
        soundFX.playTick(i >= 7);
      });
    });

    // False-stop tease then bounce cleanly onto authoritative target slice
    setAngle(baseTarget - 34);
    schedule(2600, () => setAngle(baseTarget + 12));
    schedule(3200, () => setAngle(baseTarget));
    schedule(3850, () => {
      setSpinning(false);
      setLandedSlice(slice);
      if (slice.result === 'EXECUTE') {
        soundFX.playWastedStamp();
      } else {
        soundFX.playReveal();
      }
      onSpinComplete(slice.result);
    });

    return () => {
      clearLocalTimers();
    };
  }, [activeSliceId, onSpinComplete, sliceDeg]);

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

  const handleLocalSpin = () => {
    if (!canSpin || spinning || settledResult || activeSliceId) return;
    clearLocalTimers();
    setSpinning(true);
    const chosenIdx = Math.floor(Math.random() * DARE_WHEEL_SLICES.length);
    const chosen = DARE_WHEEL_SLICES[chosenIdx];
    const targetCenter = chosenIdx * sliceDeg + sliceDeg / 2;
    const baseTarget = 360 * 6 + (360 - targetCenter);

    const schedule = (ms: number, fn: () => void) => {
      localTimersRef.current.push(window.setTimeout(fn, ms));
    };

    setAngle(baseTarget - 34);
    schedule(2600, () => setAngle(baseTarget + 12));
    schedule(3200, () => setAngle(baseTarget));
    schedule(3850, () => {
      setSpinning(false);
      setLandedSlice(chosen);
      onSpinComplete(chosen.result);
    });
  };

  const gradientStops = DARE_WHEEL_SLICES.map(
    (s, i) => `${s.color} ${i * sliceDeg}deg ${(i + 1) * sliceDeg}deg`
  ).join(', ');

  const isLarge = size === 'lg';
  const resolvedSlice =
    landedSlice ||
    (activeSliceId && !spinning
      ? DARE_WHEEL_SLICES.find((s) => s.id === activeSliceId) || null
      : null);

  return (
    <div
      className="relative flex flex-col items-center justify-center gap-3 text-center select-none w-full"
      style={{ textShadow: SHADOW }}
    >
      {/* Unboxed Target Team Label */}
      <div className={`${isLarge ? 'text-xl md:text-2xl' : 'text-sm'} font-black text-[#F6C76A] tracking-wide`}>
        {teamLabel}
      </div>

      {/* Oversized Floating Wheel Over Radial Atmospheric Spotlight Halo */}
      <div
        className="relative flex items-center justify-center"
        style={{
          width: isLarge ? 'clamp(380px, 53vh, 580px)' : '11rem',
          height: isLarge ? 'clamp(380px, 53vh, 580px)' : '11rem',
        }}
      >
        {/* Subtle Radial Warm-Amber / Crimson Spotlight Halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-10 rounded-full blur-3xl opacity-75"
          style={{
            background:
              resolvedSlice?.result === 'SURVIVE'
                ? 'radial-gradient(circle, rgba(16,185,129,0.5) 0%, rgba(246,199,106,0.2) 48%, transparent 72%)'
                : resolvedSlice?.result === 'EXECUTE'
                ? 'radial-gradient(circle, rgba(225,29,72,0.55) 0%, rgba(153,27,27,0.22) 48%, transparent 72%)'
                : 'radial-gradient(circle, rgba(246,199,106,0.34) 0%, rgba(153,27,27,0.28) 48%, transparent 74%)',
          }}
        />

        {/* Tactile Metallic Gold Pointer Needle at 12 O'Clock Rim */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 ${
            isLarge ? '-top-5 w-12 h-14' : '-top-3 w-7 h-9'
          }`}
          style={{ filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.95))' }}
        >
          <svg viewBox="0 0 48 56" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="dare-needle-gold" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#854D0E" />
                <stop offset="35%" stopColor="#FEF08A" />
                <stop offset="65%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#713F12" />
              </linearGradient>
            </defs>
            <path
              d="M24 54 L6 14 C4 8, 10 2, 24 2 C38 2, 44 8, 42 14 Z"
              fill="url(#dare-needle-gold)"
              stroke="#FFF6EA"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="14" r="5.5" fill="#7F1D1D" stroke="#FEF08A" strokeWidth="1.8" />
          </svg>
        </div>

        {/* Rotating 10-Slice Icon-Only Wheel (Skull 💀 vs Heart 💚 ONLY) */}
        <div
          className="relative w-full h-full rounded-full border-[6px] border-[#F6C76A] shadow-[0_0_60px_rgba(246,199,106,0.45),0_20px_50px_rgba(0,0,0,0.95)] overflow-hidden"
          style={{
            background: `conic-gradient(${gradientStops})`,
            transform: `rotate(${angle}deg)`,
            transition: spinning
              ? 'transform 2.55s cubic-bezier(0.12, 0.85, 0.25, 1)'
              : 'transform 0.55s ease-out',
          }}
        >
          {/* Crisp Antique-Gold Radial Spoke Dividers */}
          {DARE_WHEEL_SLICES.map((s, idx) => (
            <div
              key={`spoke-${s.id}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex justify-center"
              style={{ transform: `rotate(${idx * sliceDeg}deg)` }}
            >
              <div className="w-[2px] h-1/2 bg-[#F6C76A]/65" />
            </div>
          ))}

          {/* Large Centered Icon-Only Emblems (ZERO text labels!) */}
          {DARE_WHEEL_SLICES.map((s, idx) => {
            const deg = idx * sliceDeg + sliceDeg / 2;
            const icon = s.result === 'SURVIVE' ? '💚' : '💀';
            return (
              <div
                key={s.id}
                className={`pointer-events-none absolute inset-0 flex items-start justify-center ${
                  isLarge ? 'pt-7 md:pt-10' : 'pt-2.5'
                }`}
                style={{ transform: `rotate(${deg}deg)` }}
              >
                <span
                  aria-label={s.result === 'SURVIVE' ? 'รอด' : 'ประหาร'}
                  className={`${
                    isLarge ? 'text-4xl md:text-5xl' : 'text-lg'
                  } leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]`}
                >
                  {icon}
                </span>
              </div>
            );
          })}

          {/* Ornate Center Krampus Medallion Hub */}
          <div
            className={`absolute inset-[37%] rounded-full bg-gradient-to-b from-[#2A141D] to-[#0D070A] border-4 border-[#F6C76A] flex items-center justify-center shadow-[0_0_28px_rgba(0,0,0,0.95)] ${
              isLarge ? 'text-5xl md:text-6xl' : 'text-lg'
            }`}
          >
            👹
          </div>
        </div>
      </div>

      {/* Unboxed Theatrical Typographic Verdict Reveal Below Wheel */}
      <div className="min-h-[82px] flex flex-col items-center justify-center gap-1 pt-1">
        {resolvedSlice ? (
          <>
            <div
              className={`${
                isLarge ? 'text-2xl md:text-4xl' : 'text-base'
              } font-black leading-snug ${
                resolvedSlice.result === 'SURVIVE'
                  ? 'text-emerald-300 drop-shadow-[0_0_24px_rgba(16,185,129,0.9)]'
                  : 'text-rose-400 drop-shadow-[0_0_24px_rgba(244,63,94,0.95)]'
              }`}
            >
              {resolvedSlice.taunt}
            </div>
            <div className={`${isLarge ? 'text-xl md:text-3xl' : 'text-sm'} font-black text-[#F6C76A]`}>
              {resolvedSlice.result === 'SURVIVE'
                ? '💚 รอดชีวิต! (+150 ฿ · 0 ❤️)'
                : '💀 โดนประหาร! (-1 ❤️)'}
            </div>
          </>
        ) : spinning ? (
          <div className="text-xl md:text-3xl font-black text-[#F6C76A] animate-pulse">
            🎡 กงล้อครามปุสกำลังหมุนชี้ชะตา...
          </div>
        ) : canSpin ? (
          <button
            type="button"
            onClick={handleLocalSpin}
            className="min-h-[48px] px-6 py-2.5 rounded-full bg-[#C89D54] hover:bg-[#F6C76A] text-[#120D0D] font-black text-base shadow-xl cursor-pointer"
          >
            🎡 หมุนวงล้อชี้ชะตา!
          </button>
        ) : (
          <div className="text-lg md:text-2xl font-bold text-[#F3E8D2]/90">
            ⏳ รอ Admin กดหมุนกงล้อวัดดวงชี้ชะตา!
          </div>
        )}
      </div>
    </div>
  );
};
