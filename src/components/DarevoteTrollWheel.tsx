import React, { useEffect, useState } from 'react';

interface DarevoteTrollWheelProps {
  teamLabel: string;
  settledResult?: 'SURVIVE' | 'EXECUTE';
  canSpin: boolean;
  onSpinComplete: (result: 'SURVIVE' | 'EXECUTE') => void;
}

const SLICES: Array<{ label: string; result: 'SURVIVE' | 'EXECUTE'; color: string }> = [
  { label: 'รอด', result: 'SURVIVE', color: '#10B981' },
  { label: 'ไม่รอด', result: 'EXECUTE', color: '#991B1B' },
  { label: 'รอด', result: 'SURVIVE', color: '#059669' },
  { label: 'ไม่รอด', result: 'EXECUTE', color: '#7F1D1D' },
  { label: 'รอด', result: 'SURVIVE', color: '#10B981' },
  { label: 'ไม่รอด', result: 'EXECUTE', color: '#991B1B' },
];

/**
 * Alternating Survival ("รอด" / "ไม่รอด") Tie-Breaker Troll Wheel
 * with false-stop bounce deceleration physics.
 */
export const DarevoteTrollWheel: React.FC<DarevoteTrollWheelProps> = ({
  teamLabel,
  settledResult,
  canSpin,
  onSpinComplete,
}) => {
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (settledResult && !spinning) {
      const targetIdx = SLICES.findIndex((s) => s.result === settledResult);
      if (targetIdx >= 0) {
        const sliceDeg = 360 / SLICES.length;
        const centerDeg = targetIdx * sliceDeg + sliceDeg / 2;
        setAngle(360 - centerDeg);
      }
    }
  }, [settledResult, spinning]);

  const handleSpin = () => {
    if (!canSpin || spinning || settledResult) return;
    setSpinning(true);
    const chosenIdx = Math.floor(Math.random() * SLICES.length);
    const chosen = SLICES[chosenIdx];
    const sliceDeg = 360 / SLICES.length;
    const targetCenter = chosenIdx * sliceDeg + sliceDeg / 2;
    const baseTarget = 360 * 6 + (360 - targetCenter);

    // False-stop tease then bounce to final slice
    setAngle(baseTarget - 42);
    window.setTimeout(() => {
      setAngle(baseTarget + 14);
      window.setTimeout(() => {
        setAngle(baseTarget);
        window.setTimeout(() => {
          setSpinning(false);
          onSpinComplete(chosen.result);
        }, 700);
      }, 650);
    }, 2800);
  };

  const sliceDeg = 360 / SLICES.length;
  const gradientStops = SLICES.map(
    (s, i) => `${s.color} ${i * sliceDeg}deg ${(i + 1) * sliceDeg}deg`
  ).join(', ');

  return (
    <div className="rounded-3xl bg-[#2B1B24] border-[3px] border-[#C89D54] p-4 flex flex-col items-center gap-3 text-center shadow-xl">
      <div className="text-sm font-black text-[#F6C76A]">{teamLabel}</div>
      <div className="relative w-44 h-44 flex items-center justify-center">
        {/* Pointer */}
        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-[#F6C76A] drop-shadow" />
        {/* Wheel */}
        <div
          className="w-40 h-40 rounded-full border-4 border-[#C89D54] shadow-[0_0_25px_rgba(200,157,84,0.45)] relative overflow-hidden"
          style={{
            background: `conic-gradient(${gradientStops})`,
            transform: `rotate(${angle}deg)`,
            transition: spinning
              ? 'transform 2.75s cubic-bezier(0.12, 0.85, 0.25, 1)'
              : 'transform 0.6s ease-out',
          }}
        >
          {SLICES.map((s, idx) => {
            const deg = idx * sliceDeg + sliceDeg / 2;
            return (
              <div
                key={idx}
                className="absolute inset-0 flex items-start justify-center pt-3 pointer-events-none"
                style={{ transform: `rotate(${deg}deg)` }}
              >
                <span className="text-[11px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {s.label}
                </span>
              </div>
            );
          })}
          <div className="absolute inset-[36%] rounded-full bg-[#120D0D] border-2 border-[#C89D54] flex items-center justify-center text-lg">
            👹
          </div>
        </div>
      </div>

      {settledResult ? (
        <div
          className={`px-4 py-1.5 rounded-xl font-black text-sm border-2 ${
            settledResult === 'SURVIVE'
              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
              : 'bg-red-600/30 border-red-400 text-red-200'
          }`}
        >
          {settledResult === 'SURVIVE' ? '💚 รอด! (+150 ฿)' : '💀 ไม่รอด! (-1 ❤️)'}
        </div>
      ) : canSpin ? (
        <button
          type="button"
          disabled={spinning}
          onClick={handleSpin}
          className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#C89D54] hover:bg-[#F6C76A] disabled:opacity-60 text-[#120D0D] font-black text-sm shadow cursor-pointer"
        >
          {spinning ? '🎡 กำลังหมุนชี้ชะตา...' : '🎡 หมุนวงล้อชี้ชะตา!'}
        </button>
      ) : (
        <div className="text-xs font-bold text-[#CDBFB0]">
          {spinning ? 'กำลังหมุน...' : 'รอทีมบนลานประหารกดหมุน'}
        </div>
      )}
    </div>
  );
};
