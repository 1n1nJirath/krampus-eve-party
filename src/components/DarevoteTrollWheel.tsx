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

/**
 * Cheeky Game-2.2-Style Krampus Tie-Breaker Troll Wheel (10 alternating SURVIVE / EXECUTE slices)
 * with false-stop bounce deceleration physics, deterministic pointer landing, and /display-only tick SFX.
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

  const sliceDeg = 360 / DARE_WHEEL_SLICES.length;

  // Authoritative Host-driven spin animation when `activeSliceId` arrives on /display
  useEffect(() => {
    if (!activeSliceId) {
      animatedSliceIdRef.current = null;
      setLandedSlice(null);
      setSpinning(false);
      return;
    }
    if (animatedSliceIdRef.current === activeSliceId) return;
    animatedSliceIdRef.current = activeSliceId;

    const targetIdx = DARE_WHEEL_SLICES.findIndex((s) => s.id === activeSliceId);
    const slice = DARE_WHEEL_SLICES[targetIdx >= 0 ? targetIdx : 0];
    const centerDeg = (targetIdx >= 0 ? targetIdx : 0) * sliceDeg + sliceDeg / 2;
    const baseTarget = 360 * 6 + (360 - centerDeg);

    setSpinning(true);
    setLandedSlice(null);

    // /display-only rhythmic wheel tick cues during spin deceleration
    const tickTimers: number[] = [];
    const tickDelays = [120, 260, 420, 620, 860, 1140, 1460, 1840, 2280, 2760];
    tickDelays.forEach((ms, i) => {
      tickTimers.push(
        window.setTimeout(() => {
          soundFX.playTick(i >= 7);
        }, ms)
      );
    });

    // False-stop tease then bounce cleanly onto authoritative target slice
    setAngle(baseTarget - 34);
    const t1 = window.setTimeout(() => {
      setAngle(baseTarget + 12);
    }, 2600);
    const t2 = window.setTimeout(() => {
      setAngle(baseTarget);
    }, 3200);
    const t3 = window.setTimeout(() => {
      setSpinning(false);
      setLandedSlice(slice);
      if (slice.result === 'EXECUTE') {
        soundFX.playWastedStamp();
      } else {
        soundFX.playReveal();
      }
      onSpinComplete(slice.result);
    }, 3850);

    return () => {
      tickTimers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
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
    setSpinning(true);
    const chosenIdx = Math.floor(Math.random() * DARE_WHEEL_SLICES.length);
    const chosen = DARE_WHEEL_SLICES[chosenIdx];
    const targetCenter = chosenIdx * sliceDeg + sliceDeg / 2;
    const baseTarget = 360 * 6 + (360 - targetCenter);

    setAngle(baseTarget - 34);
    window.setTimeout(() => {
      setAngle(baseTarget + 12);
      window.setTimeout(() => {
        setAngle(baseTarget);
        window.setTimeout(() => {
          setSpinning(false);
          setLandedSlice(chosen);
          onSpinComplete(chosen.result);
        }, 650);
      }, 600);
    }, 2600);
  };

  const gradientStops = DARE_WHEEL_SLICES.map(
    (s, i) => `${s.color} ${i * sliceDeg}deg ${(i + 1) * sliceDeg}deg`
  ).join(', ');

  const isLarge = size === 'lg';
  const resolvedSlice =
    landedSlice || (activeSliceId && !spinning ? DARE_WHEEL_SLICES.find((s) => s.id === activeSliceId) || null : null);

  return (
    <div
      className={`rounded-3xl bg-[#1D0F18]/95 border-[3px] border-[#C89D54] ${
        isLarge ? 'p-5 md:p-6 gap-4 max-w-2xl w-full' : 'p-4 gap-3'
      } flex flex-col items-center text-center shadow-[0_20px_60px_rgba(0,0,0,0.88)]`}
    >
      <div className={`${isLarge ? 'text-lg md:text-2xl' : 'text-sm'} font-black text-[#F6C76A]`}>
        {teamLabel}
      </div>

      <div className={`relative flex items-center justify-center ${isLarge ? 'w-72 h-72 md:w-80 md:h-80' : 'w-44 h-44'}`}>
        {/* Top Gilded Pointer */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-transparent border-r-transparent border-t-[#F6C76A] drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)] ${
            isLarge
              ? '-top-3 border-l-[16px] border-r-[16px] border-t-[28px]'
              : '-top-2.5 border-l-[10px] border-r-[10px] border-t-[18px]'
          }`}
        />

        {/* Rotating 10-Slice Cheeky Troll Wheel */}
        <div
          className={`rounded-full border-4 border-[#F6C76A] shadow-[0_0_40px_rgba(246,199,106,0.45)] relative overflow-hidden ${
            isLarge ? 'w-68 h-68 md:w-76 md:h-76' : 'w-40 h-40'
          }`}
          style={{
            width: isLarge ? '100%' : '10rem',
            height: isLarge ? '100%' : '10rem',
            background: `conic-gradient(${gradientStops})`,
            transform: `rotate(${angle}deg)`,
            transition: spinning
              ? 'transform 2.55s cubic-bezier(0.12, 0.85, 0.25, 1)'
              : 'transform 0.55s ease-out',
          }}
        >
          {DARE_WHEEL_SLICES.map((s, idx) => {
            const deg = idx * sliceDeg + sliceDeg / 2;
            return (
              <div
                key={s.id}
                className="absolute inset-0 flex items-start justify-center pt-3 pointer-events-none"
                style={{ transform: `rotate(${deg}deg)` }}
              >
                <span
                  className={`${
                    isLarge ? 'text-xs md:text-sm' : 'text-[9px]'
                  } font-black text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] whitespace-nowrap`}
                >
                  {s.shortLabel}
                </span>
              </div>
            );
          })}
          <div
            className={`absolute inset-[36%] rounded-full bg-[#120D0D] border-2 border-[#F6C76A] flex items-center justify-center ${
              isLarge ? 'text-3xl md:text-4xl' : 'text-lg'
            } shadow-inner`}
          >
            👹
          </div>
        </div>
      </div>

      {/* Cheeky Krampus Verdict Banner */}
      {resolvedSlice ? (
        <div
          className={`w-full px-5 py-3 rounded-2xl border-2 space-y-1 shadow-xl ${
            resolvedSlice.result === 'SURVIVE'
              ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100'
              : 'bg-rose-950/90 border-rose-400 text-rose-100'
          }`}
        >
          <div className={`${isLarge ? 'text-xl md:text-2xl' : 'text-sm'} font-black`}>
            {resolvedSlice.taunt}
          </div>
          <div className="text-sm md:text-base font-bold text-[#F6C76A]">
            {resolvedSlice.result === 'SURVIVE'
              ? '💚 รอดชีวิต! รับ +150 ฿ (0 ❤️)'
              : '💀 โดนประหาร! เสีย -1 ❤️'}
          </div>
        </div>
      ) : spinning ? (
        <div className="text-base md:text-xl font-black text-[#F6C76A] animate-pulse">
          🎡 กงล้อครามปุสกำลังหมุนชี้ชะตา...
        </div>
      ) : canSpin ? (
        <button
          type="button"
          onClick={handleLocalSpin}
          className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#C89D54] hover:bg-[#F6C76A] text-[#120D0D] font-black text-sm shadow cursor-pointer"
        >
          🎡 หมุนวงล้อชี้ชะตา!
        </button>
      ) : (
        <div className="text-sm md:text-base font-bold text-[#F3E8D2]/90">
          ⏳ รอ Admin กดหมุนกงล้อวัดดวงชี้ชะตา!
        </div>
      )}
    </div>
  );
};
