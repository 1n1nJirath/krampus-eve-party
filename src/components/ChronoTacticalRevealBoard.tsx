import React, { useEffect, useState } from 'react';
import {
  ChronoTeamSummary,
  DisplayMode,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';
import { getChronoSliderStep, TEAM_ORDER } from '../data/initialData';
import {
  CHRONO_BRUTAL_EVENTS,
  getDeterministicLockedParity,
  isTeamRichestRank1,
} from '../logic/chronoLogic';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';

interface ChronoTacticalRevealBoardProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  displayMode?: DisplayMode;
}

const DEFAULT_SUMMARY: ChronoTeamSummary = {
  teamId: 'team1',
  rawTrapsReceived: 0,
  shieldsActivated: 0,
  netTrapsReceived: 0,
  sliderStep: 1,
};

const HOUSE_ACCENT: Record<TeamId, string> = {
  team1: '#FCA5A5',
  team2: '#6EE7B7',
  team3: '#FDE68A',
  team4: '#7DD3FC',
};

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

export const ChronoTacticalRevealBoard: React.FC<ChronoTacticalRevealBoardProps> = ({
  round,
  teams,
}) => {
  const rawAttacks = round.chronoRawAttacks || [];
  const eventEffects = round.chronoEventEffects || [];
  const teamSummaries = round.chronoTeamSummaries || {};

  const activeEventDef = round.chronoActiveEvent
    ? CHRONO_BRUTAL_EVENTS.find((e) => e.id === round.chronoActiveEvent)
    : null;

  const [revealedColumns, setRevealedColumns] = useState<number>(0);

  const revealKey = `${round.id}-${round.chronoPhase}-${rawAttacks.length}-${eventEffects.length}`;

  useEffect(() => {
    setRevealedColumns(0);
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= 4; i++) {
      timers.push(
        setTimeout(() => {
          setRevealedColumns(i);
        }, i * 260)
      );
    }
    return () => {
      timers.forEach(clearTimeout);
    };
  }, [revealKey]);

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA] flex flex-col justify-between px-[3.5vw] py-[3vh]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Full-Bleed Atmospheric Dark Mansion Backdrop */}
      <img
        src={MANOR_ASSETS.backgrounds.game2Cinema}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none opacity-40"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 50% 45%, rgba(28,12,18,0.58) 0%, rgba(12,8,10,0.92) 78%, #090608 100%)',
        }}
      />

      {/* TOP FLOATING HEADER + UPPER-RIGHT FREE-STANDING KRAMPUS (Safe from Team 4 Debuff Badge) */}
      <header className="relative z-10 flex items-start justify-between gap-4 shrink-0">
        <div
          className="space-y-1.5"
          style={{ textShadow: '0 3px 14px rgba(0,0,0,0.95)' }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <h2
              className="font-black text-[#F6C76A] leading-tight"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(1.7rem, 3.1vw, 3.6rem)',
              }}
            >
              ⚔️ สรุปการโจมตี &amp; ป้องกัน
            </h2>
            {activeEventDef && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#4A0E17]/90 border border-[#C89D54] text-xs md:text-base font-black text-[#FFE28A]">
                <span>{activeEventDef.icon}</span>
                <span>{activeEventDef.title}</span>
              </span>
            )}
          </div>
          <p className="text-sm md:text-base font-bold text-[#E6D8C6]/90">
            ผลระเบิดสุทธิที่แต่ละทีมได้รับหลังหักลบโล่และอีเวนต์ก่อนเข้าสู่คำถาม
          </p>
        </div>

        {/* Krampus cleanly anchored in upper-right margin so he NEVER covers Team 4's bottom debuff badge */}
        <div className="hidden md:flex items-center gap-2 shrink-0 pr-2 pointer-events-none">
          <img
            src={KRAMPUS_SPRITES.cinema}
            alt="Krampus"
            className="h-20 xl:h-24 w-auto object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.9)]"
          />
        </div>
      </header>

      {/* CENTER: BOXLESS 4-MASCOT TACTICAL LANES (Zero Tall Empty Boxes) */}
      <main className="relative z-10 flex-1 min-h-0 grid grid-cols-2 xl:grid-cols-4 gap-5 pt-3 pb-2 items-stretch">
        {TEAM_ORDER.map((tid, colIdx) => {
          const team = teams[tid];
          const label = getDisplayTeamLabel(team);
          const accent = HOUSE_ACCENT[tid];
          const summary: ChronoTeamSummary = teamSummaries[tid] || {
            ...DEFAULT_SUMMARY,
            teamId: tid,
          };
          const net = summary.netTrapsReceived;
          const step = getChronoSliderStep(net);
          const lockedParity = getDeterministicLockedParity(round, tid);
          const parityText = lockedParity === 'EVEN' ? 'ล็อกเลขคู่' : 'ล็อกเลขคี่';

          const outgoing = rawAttacks.filter((a) => a.fromTeamId === tid);
          const incoming = rawAttacks.filter((a) => a.toTeamId === tid);
          const teamEffects = eventEffects.filter((e) => e.teamId === tid);

          const isShattered =
            (round.chronoActiveEvent === 'SHIELD_SHATTER' &&
              summary.shieldsActivated > 1) ||
            teamEffects.some((e) => e.type === 'SHATTER');
          const isShieldBlocked =
            round.chronoActiveEvent === 'RICHEST_TARGET' &&
            isTeamRichestRank1(teams, tid);

          const isColVisible = colIdx < revealedColumns;

          return (
            <div
              key={tid}
              className={`min-h-0 flex flex-col items-center justify-center gap-3 py-1 px-2 transition-all duration-500 ${
                isColVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              }`}
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}
            >
              {/* 1. Full-Body Team Character Mascot + Team N Header */}
              <div className="flex flex-col items-center gap-1 shrink-0">
                <img
                  src={getTeamCharSrc(team, tid)}
                  alt={label}
                  className="h-24 md:h-32 xl:h-36 w-auto object-contain"
                  style={{
                    filter:
                      net >= 3
                        ? 'drop-shadow(0 0 18px rgba(239,68,68,0.85))'
                        : net === 0
                        ? 'drop-shadow(0 0 16px rgba(52,211,153,0.7))'
                        : 'drop-shadow(0 8px 16px rgba(0,0,0,0.9))',
                  }}
                />
                <div className="font-black text-xl md:text-2xl tracking-wide" style={{ color: accent }}>
                  {label}
                </div>
              </div>

              {/* 2. Incoming Attacks + Shields + Outgoing (Enlarged for Back-of-Hall Legibility) */}
              <div className="w-full flex flex-col items-center justify-center gap-2 text-center">
                {/* Incoming Attacks */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {incoming.length === 0 ? (
                    <span className="px-4 py-1.5 rounded-full bg-emerald-950/85 border border-emerald-400/60 text-sm md:text-lg font-black text-emerald-200">
                      💣 ไม่มีคนปาใส่
                    </span>
                  ) : (
                    incoming.map((atk, idx) => (
                      <span
                        key={`in-${idx}`}
                        className="px-4 py-1.5 rounded-full bg-[#4A0E17]/95 border border-rose-400/80 text-sm md:text-lg font-black text-[#FFF6EA]"
                      >
                        {getDisplayTeamLabel(teams[atk.fromTeamId as TeamId])} ➔ 💣×{atk.count}
                      </span>
                    ))
                  )}
                </div>

                {/* Shield & Event Modifiers */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {isShieldBlocked ? (
                    <span className="px-4 py-1.5 rounded-full bg-rose-950/95 border border-rose-400 text-sm md:text-lg font-black text-rose-200">
                      👑 ห้ามยกโล่ (อันดับ 1)
                    </span>
                  ) : isShattered ? (
                    <span className="px-4 py-1.5 rounded-full bg-amber-950/95 border border-amber-400 text-sm md:text-lg font-black text-amber-200">
                      💔 โล่แตก! (ยกเกิน 1)
                    </span>
                  ) : summary.shieldsActivated > 0 ? (
                    <span className="px-4 py-1.5 rounded-full bg-sky-950/95 border border-sky-400/85 text-sm md:text-lg font-black text-sky-200">
                      🛡️ กันได้ {summary.shieldsActivated}
                    </span>
                  ) : (
                    <span className="text-sm md:text-base font-bold text-[#CDBFB0]/85">
                      🛡️ ไม่ได้ยกโล่
                    </span>
                  )}
                  {teamEffects.map((eff, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 rounded-full bg-purple-950/95 border border-purple-400/70 text-sm md:text-base font-black text-purple-200"
                    >
                      {eff.type === 'REFLECT'
                        ? '🪞 สะท้อนกลับ'
                        : eff.type === 'FINE'
                        ? '🧨 โดนปรับ -300'
                        : '💔 โล่แตก'}
                    </span>
                  ))}
                </div>

                {/* Outgoing Target */}
                {outgoing.length > 0 && (
                  <div className="text-sm md:text-base font-bold text-[#F3E8D2]/90">
                    🎯{' '}
                    {outgoing
                      .map(
                        (atk) =>
                          `ปาใส่ ${getDisplayTeamLabel(teams[atk.toTeamId as TeamId])} ×${atk.count}`
                      )
                      .join(' · ')}
                  </div>
                )}
              </div>

              {/* 3. Prominent Final Debuff Crest */}
              <div
                className={`w-full max-w-[280px] py-3 px-4 rounded-full text-center font-black text-base md:text-xl tracking-wide border-2 shrink-0 ${
                  net >= 3
                    ? 'bg-red-800/95 text-white border-yellow-300 shadow-[0_0_24px_rgba(239,68,68,0.65)]'
                    : net === 2
                    ? 'bg-amber-700/95 text-white border-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.5)]'
                    : net === 1
                    ? 'bg-amber-950/95 text-[#FDE68A] border-[#C89D54] shadow-[0_0_16px_rgba(200,157,84,0.4)]'
                    : 'bg-emerald-900/95 text-emerald-200 border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.4)]'
                }`}
              >
                {net >= 3
                  ? '🔒 ทีละ 10 ปี'
                  : net === 2
                  ? '🔒 ทีละ 5 ปี'
                  : net === 1
                  ? `🔒 ${parityText} (±2 ปี)`
                  : `✨ ปลอดภัย! (ทีละ ${step})`}
              </div>
            </div>
          );
        })}
      </main>
    </div>
  );
};
