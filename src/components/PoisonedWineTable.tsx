import React, { useState } from 'react';
import { GAME4_ASSETS } from '../config/game4Assets';
import { Team, TeamId } from '../types/game';

interface PoisonedWineTableProps {
  isRevealed: boolean;
  poisonedChalices: number[];
  chalicePicks: Partial<Record<string, number>>;
  teamBadgesByChalice: Record<number, string[]>;
  teams?: Record<TeamId, Team>;
  teamIdsByChalice?: Record<number, TeamId[]>;
}

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

/**
 * Boxless Illustrated Dark Gothic Banquet for Poisoned Wine (fits 1920x1080).
 */
export const PoisonedWineTable: React.FC<PoisonedWineTableProps> = ({
  isRevealed,
  poisonedChalices,
  teamBadgesByChalice,
  teams,
  teamIdsByChalice,
}) => {
  const [gobletImgErr, setGobletImgErr] = useState(false);

  return (
    <div
      className="relative flex-1 min-h-0 w-full flex flex-col justify-between py-2 px-4 overflow-hidden"
      style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
    >
      {/* Floating Boxless Header */}
      <div className="relative z-10 text-center space-y-1 shrink-0">
        <div className="text-xs md:text-sm font-mono font-black text-[#F6C76A] tracking-widest uppercase">
          โต๊ะเลี้ยงไวน์อาบยาพิษ · THE POISONED BANQUET
        </div>
        <h3 className="font-manor-display text-3xl md:text-5xl font-bold text-[#FFF6EA]">
          {isRevealed ? 'เฉลยแก้วไวน์ต้องคำสาป!' : 'เลือกแก้ว 1–4 เพื่อเอาชีวิตรอด'}
        </h3>
      </div>

      {/* 4 Open-Stage Illustrated Gothic Wine Chalices (Zero Card Frames) */}
      <div className="relative z-10 flex-1 min-h-0 grid grid-cols-4 gap-6 items-end pb-6 max-w-6xl w-full mx-auto">
        {[1, 2, 3, 4].map((num) => {
          const isPoison = isRevealed && poisonedChalices.includes(num);
          const isSafe = isRevealed && !isPoison;
          const drinkers = teamBadgesByChalice[num] || [];
          const drinkerIds = teamIdsByChalice?.[num] || [];

          return (
            <div
              key={num}
              className={`relative flex flex-col items-center justify-end gap-2 transition-all duration-500 ${
                isPoison ? 'scale-105' : ''
              }`}
            >
              {/* Killing Floor Team Mascots Stepping Behind Chosen Chalice */}
              {isRevealed && drinkerIds.length > 0 && (
                <div className="flex items-end justify-center -space-x-4 -mb-6 z-0">
                  {drinkerIds.map((tid) => (
                    <img
                      key={tid}
                      src={getTeamCharSrc(teams?.[tid], tid)}
                      alt={teams?.[tid]?.name || tid}
                      className={`h-24 md:h-32 w-auto object-contain transition-all ${
                        isPoison
                          ? 'grayscale brightness-75 drop-shadow-[0_0_20px_rgba(225,29,72,0.85)]'
                          : 'drop-shadow-[0_0_22px_rgba(16,185,129,0.85)]'
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Rising Crimson / Toxic Emerald Vapor Wisps */}
              <div
                aria-hidden="true"
                className={`pointer-events-none w-24 h-14 rounded-full blur-2xl animate-pulse -mb-6 ${
                  isPoison
                    ? 'bg-emerald-400/65'
                    : isSafe
                    ? 'bg-amber-400/20'
                    : 'bg-rose-600/35'
                }`}
              />

              {/* Ornate Gothic Chalice */}
              <div
                className="relative z-10 w-28 h-32 md:w-36 md:h-40 flex items-center justify-center transition-all duration-500"
                style={{
                  filter: isPoison
                    ? 'drop-shadow(0 0 32px rgba(52, 211, 153, 0.95))'
                    : isSafe
                    ? 'drop-shadow(0 0 22px rgba(246, 199, 106, 0.55))'
                    : 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.9))',
                }}
              >
                {!gobletImgErr ? (
                  <img
                    src={GAME4_ASSETS.goblet}
                    alt={`แก้วที่ ${num}`}
                    onError={() => setGobletImgErr(true)}
                    className={`w-full h-full object-contain ${
                      isPoison ? 'hue-rotate-[125deg] saturate-150 brightness-110' : ''
                    }`}
                  />
                ) : (
                  <svg viewBox="0 0 100 120" className="w-full h-full">
                    <path
                      d="M20 18 H80 L74 52 C70 70 30 70 26 52 Z"
                      fill="#2B1B24"
                      stroke="#C89D54"
                      strokeWidth="4"
                    />
                    <path
                      d="M25 32 Q50 26 75 32 L71 50 C67 64 33 64 29 50 Z"
                      fill={isPoison ? '#10B981' : '#7F1D1D'}
                    />
                    <path
                      d="M30 34 Q50 38 70 34"
                      fill="none"
                      stroke={isPoison ? '#6EE7B7' : '#F87171'}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <rect x="46" y="65" width="8" height="32" rx="3" fill="#C89D54" />
                    <ellipse cx="50" cy="79" rx="9" ry="5" fill="#F6C76A" />
                    <path d="M28 106 H72 L66 96 H34 Z" fill="#C89D54" stroke="#3A2318" strokeWidth="2" />
                  </svg>
                )}
              </div>

              {/* Bold Numeral Underneath */}
              <div className="relative z-10 font-manor-display text-4xl md:text-5xl font-black text-[#F6C76A] leading-none">
                {num}
              </div>

              {/* Verdict / Drinkers Text (Zero Boxes) */}
              <div className="relative z-10 min-h-[3.2rem] flex flex-col items-center justify-start gap-1 text-center">
                {isRevealed ? (
                  <div
                    className={`text-lg md:text-xl font-black ${
                      isPoison ? 'text-emerald-300' : 'text-[#F3E8D2]'
                    }`}
                  >
                    {isPoison ? '☠️ ยาพิษ! (-1 ❤️)' : '✨ ปลอดภัย (+150 ฿)'}
                  </div>
                ) : (
                  <div className="text-sm font-bold text-[#E6D8C6]/75">กำลังรินไวน์...</div>
                )}

                {isRevealed && drinkers.length > 0 && (
                  <div className="text-sm font-black text-[#F6C76A]">
                    {drinkers.join(' · ')}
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
