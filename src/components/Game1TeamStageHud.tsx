import React from 'react';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { RoundConfig, Team, TeamId } from '../types/game';
import { MANOR_ASSETS } from '../config/manorAssets';

const TEAM_COLORS: Record<TeamId, string> = {
  team1: '#ef4444',
  team2: '#10b981',
  team3: '#f59e0b',
  team4: '#38bdf8',
};

export function getGame1TeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

interface Game1BottomMascotHudProps {
  teams: Record<TeamId, Team>;
  activeTeamId: TeamId | null;
  eliminatedTeams?: TeamId[];
  compact?: boolean;
}

/**
 * Persistent unboxed Bottom 4-Team Mascot Stage + Live Torches (🔥) & Cash (฿) Bar
 * for Game 1 (1.1, 1.2, 1.3) on /display.
 */
export const Game1BottomMascotHud: React.FC<Game1BottomMascotHudProps> = ({
  teams,
  activeTeamId,
  eliminatedTeams = [],
  compact = false,
}) => {
  const elimSet = new Set<TeamId>(eliminatedTeams);

  return (
    <div
      className="relative z-20 w-full max-w-6xl mx-auto grid grid-cols-4 gap-3 md:gap-6 items-end pt-1 pb-1 shrink-0"
      style={{ textShadow: '0 3px 12px rgba(0,0,0,0.95)' }}
    >
      {TEAM_ORDER.map((tid) => {
        const team = teams[tid];
        const isActive = activeTeamId === tid;
        const isElim = elimSet.has(tid);
        const torches = team?.shields ?? 0;
        const coins = team?.coins ?? 0;
        const color = TEAM_COLORS[tid];

        return (
          <div
            key={tid}
            className={`relative flex items-end justify-center gap-2.5 transition-all duration-300 ${
              isActive ? '-translate-y-1.5 scale-105' : isElim ? 'opacity-50 grayscale' : 'opacity-90'
            }`}
          >
            {/* Active Turn Pointer */}
            {isActive && !isElim && (
              <div
                className="absolute -top-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#F6C76A] text-[#120D0D] font-black text-[11px] xl:text-xs whitespace-nowrap shadow-[0_0_16px_rgba(246,199,106,0.9)] animate-bounce"
              >
                👉 ตาของทีมนี้!
              </div>
            )}

            {/* Full-Body Team Mascot (No Circular Crop) */}
            <div className="relative shrink-0">
              <img
                src={getGame1TeamCharSrc(team, tid)}
                alt={getDisplayTeamLabel(team, tid)}
                className={`${compact ? 'h-16 xl:h-20' : 'h-20 xl:h-24'} w-auto object-contain transition-all`}
                style={{
                  filter: isActive
                    ? `drop-shadow(0 0 22px rgba(246,199,106,0.95)) drop-shadow(0 0 12px ${color})`
                    : 'drop-shadow(0 6px 12px rgba(0,0,0,0.9))',
                }}
              />
              {isElim && (
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="px-2 py-0.5 rounded-full bg-rose-950/95 border border-rose-400 text-rose-200 font-black text-[10px] whitespace-nowrap">
                    💀 ตายทันที
                  </span>
                </span>
              )}
            </div>

            {/* Live Telemetry: Team Label + Enlarged Torches Only (No Cash During Active Play) */}
            <div className="flex flex-col items-start min-w-0 pb-1">
              <span
                className="font-black text-base xl:text-lg leading-tight whitespace-nowrap"
                style={{ color: isActive ? '#FDE68A' : '#FFF6EA' }}
              >
                {getDisplayTeamLabel(team, tid)}
              </span>
              <div className="flex items-center mt-0.5">
                <span
                  className={`font-black text-xl xl:text-2xl tabular-nums whitespace-nowrap ${
                    isElim
                      ? 'text-rose-400 text-sm xl:text-base'
                      : torches <= 1
                      ? 'text-rose-400 animate-pulse'
                      : 'text-amber-300'
                  }`}
                >
                  {isElim ? '💀 คบเพลิงหมด · ตายทันที!' : `🔥 ${torches}`}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface Game1SummaryStageProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}

/**
 * Dedicated Boxless 4-Mascot End-of-Question & End-of-Game 1 Resource Summary (1920x1080 locked).
 */
export const Game1SummaryStage: React.FC<Game1SummaryStageProps> = ({ round, teams }) => {
  const sub = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const qNum = sub === 'SUB3_POLARITY' ? 3 : sub === 'SUB2_SNAKE_DRAFT' ? 2 : 1;
  const elimSet = new Set<TeamId>(round.pollMineEliminatedTeams || []);
  const startCoins = round.pollMineStartCoins || {};

  return (
    <div
      className="fixed inset-0 z-30 w-full h-screen overflow-hidden flex flex-col justify-between px-8 py-6 select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif", textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
    >
      <img
        src={MANOR_ASSETS.backgrounds.game1Doors}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 45%, rgba(28,14,20,0.6) 0%, rgba(12,7,10,0.95) 100%)',
        }}
      />

      {/* Top Header */}
      <div className="relative z-10 text-center space-y-1.5 pt-2">
        <div className="text-sm md:text-lg font-black text-[#F6C76A] tracking-widest uppercase">
          ห้อง 1 · โถงประตู 12 บาน · สรุปคบเพลิง & เงินคงเหลือหลังจบข้อที่ {qNum}/3
        </div>
        <h2
          className="font-black text-3xl md:text-5xl text-[#FFF6EA]"
          style={{ fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif" }}
        >
          {qNum === 3
            ? round.pollMineWinnerTeamIds?.length
              ? `👑 ผู้รอดชีวิตสูงสุด${round.pollMineWinnerTeamIds.length > 1 ? 'ร่วม' : ''}: ${round.pollMineWinnerTeamIds
                  .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                  .join(' และ ')}`
              : 'สรุปผลหลังจบห้อง 1 · โถงประตู 12 บาน'
            : round.pollMineTrapExhausted
            ? '💥 หลบกับดักหมดทั้ง 7 บาน (-200 ฿ ทุกทีม)'
            : `สรุปทรัพยากรหลังจบข้อที่ ${qNum}`}
        </h2>
      </div>

      {/* 4-Mascot Side-by-Side Spotlight */}
      <div className="relative z-10 flex-1 min-h-0 max-w-6xl w-full mx-auto grid grid-cols-4 gap-6 items-center justify-items-center">
        {TEAM_ORDER.map((tid) => {
          const team = teams[tid];
          const isElim = elimSet.has(tid);
          const isWinner = qNum === 3 && Boolean(round.pollMineWinnerTeamIds?.includes(tid));
          const torches = team?.shields ?? 0;
          const coins = team?.coins ?? 0;
          const start = startCoins[tid];
          const delta = typeof start === 'number' ? coins - start : null;
          const color = TEAM_COLORS[tid];

          return (
            <div
              key={tid}
              className={`flex flex-col items-center gap-3 text-center transition-all ${
                isElim ? 'opacity-60 grayscale' : isWinner ? 'scale-105' : ''
              }`}
            >
              {isWinner && (
                <span className="px-4 py-1 rounded-full bg-[#F6C76A] text-[#120D0D] font-black text-sm md:text-base shadow-lg animate-bounce whitespace-nowrap">
                  👑 แชมป์ห้อง 1
                </span>
              )}
              <img
                src={getGame1TeamCharSrc(team, tid)}
                alt={getDisplayTeamLabel(team, tid)}
                className="mn-bob h-40 md:h-52 w-auto object-contain"
                style={{
                  filter: isWinner
                    ? 'drop-shadow(0 0 32px rgba(246,199,106,0.95))'
                    : `drop-shadow(0 0 20px ${color}88)`,
                }}
              />
              <div className="text-2xl md:text-3xl font-black text-[#FFF6EA] whitespace-nowrap">
                {getDisplayTeamLabel(team, tid)}
              </div>

              <div
                className={`text-2xl md:text-3xl font-black whitespace-nowrap ${
                  isElim ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {isElim ? '💀 ตกรอบ' : `🔥 ${torches} ดวง`}
              </div>

              <div className="text-3xl md:text-4xl font-mono font-black text-[#F6C76A] tabular-nums whitespace-nowrap">
                {coins.toLocaleString()} ฿
              </div>

              {delta !== null && (
                <span
                  className={`px-3.5 py-1 rounded-full text-sm md:text-base font-black tabular-nums whitespace-nowrap ${
                    delta > 0
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/60'
                      : delta < 0
                      ? 'bg-rose-600/30 text-rose-200 border border-rose-400/60'
                      : 'bg-slate-800/80 text-slate-300 border border-slate-600'
                  }`}
                >
                  {delta > 0 ? `+${delta.toLocaleString()} ฿` : `${delta.toLocaleString()} ฿`}
                  {round.pollMineTrapExhausted ? ' (รวมหักหลบกับดัก)' : ''}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="relative z-10 text-center text-sm md:text-base font-bold text-[#E6D8C6]/85 pb-2">
        {qNum < 3
          ? `เตรียมเข้าสู่ข้อที่ ${qNum + 1}/3${qNum === 1 ? ' · เริ่มที่ Team 4' : ' · สุ่มลำดับทีมใหม่ทุกรอบ'}`
          : 'จบห้อง 1 เรียบร้อย! รอ Admin พากลับแผนที่ 4 ห้อง'}
      </div>
    </div>
  );
};
