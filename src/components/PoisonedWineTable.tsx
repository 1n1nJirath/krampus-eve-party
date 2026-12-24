import { ROOM4_MINIGAME } from '../logic/stageNames';
import React from 'react';
import { Team, TeamId } from '../types/game';
import { ChaliceVisualVariant, GothicWineChalice } from './GothicWineChalice';

interface PoisonedWineTableProps {
  isRevealed: boolean;
  poisonedChalices: number[];
  chalicePicks: Partial<Record<string, number>>;
  teamBadgesByChalice: Record<number, string[]>;
  teams?: Record<TeamId, Team>;
  teamIdsByChalice?: Record<number, TeamId[]>;
}

const TEAM_GLOW: Record<TeamId, string> = {
  team1: 'rgba(239, 68, 68, 0.9)',
  team2: 'rgba(16, 185, 129, 0.9)',
  team3: 'rgba(245, 158, 11, 0.9)',
  team4: 'rgba(56, 189, 248, 0.9)',
};

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

const GothicCandelabra: React.FC<{ side: 'left' | 'right' }> = ({ side }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none hidden lg:flex flex-col items-center absolute bottom-[28%] z-10 ${
      side === 'left' ? 'left-[2%]' : 'right-[2%]'
    }`}
  >
    <div className="relative w-28 h-64">
      <svg viewBox="0 0 120 260" className="w-full h-full overflow-visible">
        <defs>
          <radialGradient id={`flame-${side}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#F59E0B" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Warm Candlelight Glows */}
        <circle cx="22" cy="48" r="24" fill={`url(#flame-${side})`} className="animate-pulse" />
        <circle cx="60" cy="24" r="28" fill={`url(#flame-${side})`} className="animate-pulse" />
        <circle cx="98" cy="48" r="24" fill={`url(#flame-${side})`} className="animate-pulse" />
        {/* Candles */}
        <rect x="17" y="54" width="10" height="34" rx="2" fill="#F3E8D2" />
        <rect x="55" y="30" width="10" height="44" rx="2" fill="#F3E8D2" />
        <rect x="93" y="54" width="10" height="34" rx="2" fill="#F3E8D2" />
        {/* Flames */}
        <path d="M22 38 C17 47, 27 47, 22 38 Z" fill="#FDE047" />
        <path d="M60 12 C54 23, 66 23, 60 12 Z" fill="#FDE047" />
        <path d="M98 38 C93 47, 103 47, 98 38 Z" fill="#FDE047" />
        {/* Wrought-Iron Arms & Stem */}
        <path
          d="M22 88 C22 122, 60 122, 60 122 C60 122, 98 122, 98 88"
          fill="none"
          stroke="#C89D54"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect x="56" y="74" width="8" height="156" rx="3" fill="#2A1C16" stroke="#C89D54" strokeWidth="2" />
        <path d="M30 248 Q60 222 90 248 Z" fill="#2A1C16" stroke="#C89D54" strokeWidth="2.5" />
      </svg>
    </div>
  </div>
);

/**
 * Maximalist Dark Gothic Banquet Stage for Poisoned Wine (1920x1080 locked).
 */
export const PoisonedWineTable: React.FC<PoisonedWineTableProps> = ({
  isRevealed,
  poisonedChalices,
  chalicePicks,
  teamBadgesByChalice,
  teams,
  teamIdsByChalice,
}) => {
  const lockedDrinkerCount = Object.values(chalicePicks || {}).filter(
    (v) => typeof v === 'number' && v >= 1 && v <= 4
  ).length;

  return (
    <div
      className="relative flex-1 min-h-0 w-full flex flex-col justify-between pt-2 pb-0 px-4 overflow-hidden"
      style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
    >
      {/* Floating Boxless Header */}
      <div className="relative z-20 text-center space-y-1 shrink-0">
        <div className="text-xs md:text-sm font-mono font-black text-[#F6C76A] tracking-widest uppercase">
          {ROOM4_MINIGAME} · ถ้วยยาพิษ
        </div>
        <h3 className="font-manor-display text-3xl md:text-5xl font-bold text-[#FFF6EA]">
          {isRevealed ? 'แก้วไหนมียาพิษน้า...' : 'แก้วไหนดีน้า ดื่มให้ดีล่ะ~'}
        </h3>
        {!isRevealed && (
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-black/55 border border-[#F6C76A]/45 text-xs md:text-sm font-black text-[#F6C76A]">
            <span>ดื่มไปแล้ว {lockedDrinkerCount} ทีม แก้วไหน ข้ายังไม่บอก</span>
          </div>
        )}
      </div>

      {/* Sweeping Dark Crimson-Velvet Gothic Banquet Table (Lower 34%) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] z-0"
      >
        {/* Tabletop Perspective Surface */}
        <div
          className="absolute inset-x-[3%] top-0 h-24 rounded-t-[48px] border-t-4 border-[#C89D54]/80"
          style={{
            background:
              'linear-gradient(180deg, #58101C 0%, #3A0A13 65%, #23060B 100%)',
            boxShadow: '0 -24px 70px rgba(0,0,0,0.85), inset 0 8px 26px rgba(246,199,106,0.18)',
          }}
        />
        {/* Draped Velvet Table Apron + Gold Embroidery Trim */}
        <div
          className="absolute inset-x-[2%] top-20 bottom-0 border-t-[3px] border-[#F6C76A]/85"
          style={{
            background:
              'repeating-linear-gradient(90deg, #3D0A14 0px, #4E0F1B 48px, #2D060D 96px)',
            boxShadow: 'inset 0 18px 40px rgba(0,0,0,0.75)',
          }}
        >
          <div className="w-full h-2 border-b border-dashed border-[#F6C76A]/45 mt-2" />
        </div>
      </div>

      {/* Flanking Tall Wrought-Iron Candelabras */}
      <GothicCandelabra side="left" />
      <GothicCandelabra side="right" />

      {/* 4 Colossal Banquet Chalices Resting Squarely on Tabletop + Medallions on Apron Below */}
      <div className="relative z-10 flex-1 min-h-0 grid grid-cols-4 gap-4 md:gap-8 items-end pb-[2vh] max-w-6xl w-full mx-auto">
        {[1, 2, 3, 4].map((num) => {
          const isPoison = isRevealed && poisonedChalices.includes(num);
          const isSafe = isRevealed && !isPoison;
          const drinkers = teamBadgesByChalice[num] || [];
          const drinkerIds = teamIdsByChalice?.[num] || [];

          const variant: ChaliceVisualVariant = isPoison
            ? 'poisoned'
            : isSafe
            ? 'safe'
            : 'normal';

          return (
            <div
              key={num}
              className="relative h-full flex flex-col items-center justify-end"
            >
              {/* Dramatic Overhead Volumetric Spotlight Shaft */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-8 inset-x-2 bottom-24 z-0"
                style={{
                  background: isPoison
                    ? 'linear-gradient(180deg, rgba(16,185,129,0.28) 0%, rgba(16,185,129,0.06) 75%, transparent 100%)'
                    : isSafe
                    ? 'linear-gradient(180deg, rgba(251,191,36,0.28) 0%, rgba(251,191,36,0.06) 75%, transparent 100%)'
                    : 'linear-gradient(180deg, rgba(246,199,106,0.2) 0%, rgba(246,199,106,0.03) 75%, transparent 100%)',
                  clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)',
                }}
              />

              {/* Large Team Mascots Revealed ONLY When Timer Expires / Reveal Triggers (Zero Spoiler!) */}
              {isRevealed && drinkerIds.length > 0 && (
                <div className="relative z-10 flex items-end justify-center -space-x-6 -mb-8 pointer-events-none">
                  {drinkerIds.map((tid) => (
                    <img
                      key={tid}
                      src={getTeamCharSrc(teams?.[tid], tid)}
                      alt={teams?.[tid]?.name || tid}
                      className={`h-[120px] md:h-[155px] w-auto object-contain transition-all duration-500 ${
                        isPoison ? 'grayscale brightness-75' : 'mn-bob'
                      }`}
                      style={{
                        filter: isPoison
                          ? 'drop-shadow(0 0 24px rgba(225,29,72,0.95))'
                          : `drop-shadow(0 0 24px ${TEAM_GLOW[tid] || 'rgba(246,199,106,0.85)'})`,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Colossal Illustrated Wine Chalice — Pedestal Base Rests Squarely on Tabletop Surface */}
              <div
                className={`relative z-20 transition-all duration-500 ${
                  isPoison ? 'scale-105' : ''
                }`}
                style={{
                  height: 'clamp(190px, 24vh, 270px)',
                  width: 'clamp(145px, 18vh, 205px)',
                  filter: isPoison
                    ? 'drop-shadow(0 0 36px rgba(52, 211, 153, 0.95))'
                    : isSafe
                    ? 'drop-shadow(0 0 28px rgba(246, 199, 106, 0.7))'
                    : 'drop-shadow(0 16px 26px rgba(0, 0, 0, 0.95))',
                }}
              >
                <GothicWineChalice
                  numeral={num}
                  variant={variant}
                  showBaseNumeral={false}
                />
              </div>

              {/* Embossed Gilded Brass Numeral Medallion & Reveal Pills Anchored on Velvet Apron Below Gold Trim */}
              <div className="relative z-30 h-[23vh] pt-4 flex flex-col items-center justify-start gap-2">
                <div
                  className={`w-14 h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center font-manor-display text-3xl md:text-4xl font-black border-[3px] shadow-[0_8px_20px_rgba(0,0,0,0.9)] shrink-0 ${
                    isPoison
                      ? 'bg-[#064E3B] border-emerald-400 text-emerald-200'
                      : isSafe
                      ? 'bg-[#3B2314] border-[#F6C76A] text-[#FDE68A]'
                      : 'bg-[#1E1014] border-[#C89D54] text-[#F6C76A]'
                  }`}
                >
                  {num}
                </div>

                {/* Dramatic Reveal Outcome Badge / Team Pills (Zero Reward/Penalty Text on Unpicked Goblets) */}
                <div className="min-h-[2.75rem] flex flex-col items-center justify-start gap-0.5 text-center">
                  {isRevealed ? (
                    drinkerIds.length > 0 ? (
                      <div
                        className={`px-3 py-0.5 rounded-full text-lg md:text-2xl font-black whitespace-nowrap ${
                          isPoison
                            ? 'bg-emerald-950/90 text-emerald-300 drop-shadow-[0_0_14px_rgba(52,211,153,0.9)]'
                            : 'bg-amber-950/85 text-[#FDE68A] drop-shadow-[0_0_14px_rgba(246,199,106,0.8)]'
                        }`}
                      >
                        {isPoison ? '☠️ ยาพิษ! เสียหัวใจ 1 ดวง' : '✨ รอด! ได้ 150 ฿'}
                      </div>
                    ) : (
                      <div
                        className={`px-3 py-0.5 rounded-full text-sm md:text-base font-bold whitespace-nowrap ${
                          isPoison
                            ? 'bg-emerald-950/70 text-emerald-300/80 border border-emerald-500/35'
                            : 'bg-[#1C1116]/75 text-[#E6D8C6]/75 border border-[#C89D54]/30'
                        }`}
                      >
                        {isPoison ? '☠️ ยาพิษ แต่ไม่มีใครดื่ม' : 'ไม่มีพิษ แต่ไม่มีใครดื่ม'}
                      </div>
                    )
                  ) : null}

                  {isRevealed && drinkers.length > 0 && (
                    <div className="text-xs md:text-sm font-black text-[#FFF6EA]">
                      {drinkers.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
