import React, { useState } from 'react';
import { GAME4_ASSETS } from '../config/game4Assets';

interface PoisonedWineTableProps {
  isRevealed: boolean;
  poisonedChalices: number[];
  chalicePicks: Partial<Record<string, number>>;
  teamBadgesByChalice: Record<number, string[]>;
}

/**
 * Illustrated dark wooden banquet table scene with 4 ornate gothic goblets (zero emojis).
 * Supports Canva-cutout overrides in /public/assets/game4/ with built-in SVG fallback.
 */
export const PoisonedWineTable: React.FC<PoisonedWineTableProps> = ({
  isRevealed,
  poisonedChalices,
  teamBadgesByChalice,
}) => {
  const [tableImgErr, setTableImgErr] = useState(false);
  const [gobletImgErr, setGobletImgErr] = useState(false);

  return (
    <div
      className="relative rounded-3xl border-[3px] border-[#C89D54] overflow-hidden p-6 md:p-8 flex flex-col justify-between gap-5 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
      style={{
        background:
          'radial-gradient(circle at 50% 18%, rgba(246,199,106,0.18) 0%, rgba(42,23,16,0.96) 58%, #120D0D 100%)',
      }}
    >
      {/* Optional Canva-cutout Table Backdrop */}
      {!tableImgErr && (
        <img
          src={GAME4_ASSETS.tableBg}
          alt=""
          aria-hidden="true"
          onError={() => setTableImgErr(true)}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35"
        />
      )}

      {/* Candlelight Header */}
      <div className="relative z-10 text-center space-y-1">
        <div className="inline-block px-4 py-1 rounded-full bg-[#4A0E17] border border-[#C89D54] text-[#F6C76A] font-mono text-xs font-black tracking-widest uppercase">
          โต๊ะเลี้ยงไวน์อาบยาพิษ • THE POISONED BANQUET
        </div>
        <h3 className="font-manor-display text-2xl md:text-3xl font-bold text-[#FFF6EA]">
          {isRevealed ? 'เฉลยแก้วไวน์ต้องคำสาป!' : 'เลือกแก้วไวน์ 1–4 เพื่อเอาชีวิตรอด'}
        </h3>
      </div>

      {/* 4 Ornate Gothic Goblets */}
      <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-4 my-auto">
        {[1, 2, 3, 4].map((num) => {
          const isPoison = isRevealed && poisonedChalices.includes(num);
          const drinkers = teamBadgesByChalice[num] || [];

          return (
            <div
              key={num}
              className={`relative rounded-3xl p-5 border-[3px] text-center flex flex-col items-center justify-between gap-3 transition-all duration-500 ${
                isPoison
                  ? 'bg-[#2B0F26]/95 border-purple-400 shadow-[0_0_38px_rgba(168,85,247,0.75)] scale-[1.03]'
                  : isRevealed
                  ? 'bg-[#1D2B22]/90 border-emerald-400/80 shadow-[0_0_24px_rgba(16,185,129,0.35)]'
                  : 'bg-[#1E1610]/90 border-[#C89D54]/70 shadow-lg'
              }`}
            >
              {/* Poison Reveal Smoke Aura */}
              {isPoison && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-3 inset-x-4 h-12 rounded-full bg-purple-500/35 blur-xl animate-pulse"
                />
              )}

              <div className="text-xs font-mono font-black text-[#F6C76A] uppercase tracking-wider">
                แก้วที่ {num} • Team {num}
              </div>

              {/* Custom Canva-cutout Goblet or Ornate SVG Chalice */}
              <div className="relative w-24 h-28 flex items-center justify-center">
                {!gobletImgErr ? (
                  <img
                    src={GAME4_ASSETS.goblet}
                    alt={`แก้วที่ ${num}`}
                    onError={() => setGobletImgErr(true)}
                    className={`w-24 h-28 object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)] ${
                      isPoison ? 'hue-rotate-[250deg] brightness-110' : ''
                    }`}
                  />
                ) : (
                  <svg viewBox="0 0 100 120" className="w-24 h-28 drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)]">
                    {/* Bowl */}
                    <path
                      d="M20 18 H80 L74 52 C70 70 30 70 26 52 Z"
                      fill="#2B1B24"
                      stroke="#C89D54"
                      strokeWidth="4"
                    />
                    {/* Swirling Wine */}
                    <path
                      d="M25 32 Q50 26 75 32 L71 50 C67 64 33 64 29 50 Z"
                      fill={isPoison ? '#7E22CE' : '#7F1D1D'}
                    />
                    <path
                      d="M30 34 Q50 38 70 34"
                      fill="none"
                      stroke={isPoison ? '#D8B4FE' : '#F87171'}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    {/* Stem & Base */}
                    <rect x="46" y="65" width="8" height="32" rx="3" fill="#C89D54" />
                    <ellipse cx="50" cy="79" rx="9" ry="5" fill="#F6C76A" />
                    <path d="M28 106 H72 L66 96 H34 Z" fill="#C89D54" stroke="#3A2318" strokeWidth="2" />
                  </svg>
                )}
              </div>

              <div className="space-y-1.5 w-full">
                {isRevealed ? (
                  <div
                    className={`px-3 py-1 rounded-xl font-black text-sm ${
                      isPoison
                        ? 'bg-purple-600 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {isPoison ? 'มียาพิษ! (-1 ❤️)' : 'ปลอดภัย (+150 ฿)'}
                  </div>
                ) : (
                  <div className="text-xs font-bold text-[#F3E8D2]/80">กำลังรินไวน์...</div>
                )}

                {isRevealed && drinkers.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1 pt-1">
                    {drinkers.map((label, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-lg bg-[#120D0D] border border-[#C89D54]/60 text-xs font-black text-[#F6C76A]"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
