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

export const ChronoTacticalRevealBoard: React.FC<ChronoTacticalRevealBoardProps> = ({
  round,
  teams,
  displayMode = 'projector',
}) => {
  const isTv = displayMode === 'tv';
  const isProjector = displayMode === 'projector';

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
        }, i * 320)
      );
    }
    return () => {
      timers.forEach(clearTimeout);
    };
  }, [revealKey]);

  return (
    <div className="w-full h-full flex flex-col gap-3 overflow-hidden select-none">
      {/* Top Kill Feed Banner */}
      <div
        className={`rounded-3xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0 ${
          isProjector
            ? 'bg-[#2B2238] border-2 border-[#F6C76A]'
            : 'bg-[#3B2430] ring-2 ring-[#4A3D5E] shadow-[0_10px_28px_rgba(12,6,18,0.55)]'
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="px-3 py-0.5 rounded-full bg-[#F6C76A] text-[#2B2238] font-mono font-black text-xs uppercase tracking-wider">
            KILL FEED • 4 TEAMS
          </span>
          <h2
            className={`font-manor-display font-bold text-[#FFF6EA] ${
              isTv ? 'text-2xl md:text-3xl' : 'text-xl md:text-2xl'
            }`}
          >
            ⚔️ สรุปการโจมตี &amp; ป้องกัน (แยกตามทีม)
          </h2>
        </div>

        {activeEventDef ? (
          <div className="px-3.5 py-1 rounded-xl bg-[#2B2238] border-2 border-[#F6C76A] text-[#FFF6EA] font-bold text-xs md:text-sm flex items-center gap-2">
            <span>{activeEventDef.icon}</span>
            <span>{activeEventDef.title}</span>
          </div>
        ) : (
          <div className="text-xs font-bold text-[#F6C76A]">
            รอ Host เปิดคำถามข้อถัดไป...
          </div>
        )}
      </div>

      {/* 4-Column Kill Feed Grid (Team 1 | Team 2 | Team 3 | Team 4) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 overflow-hidden">
        {TEAM_ORDER.map((tid, colIdx) => {
          const team = teams[tid];
          const label = getDisplayTeamLabel(team, tid);
          const summary: ChronoTeamSummary = teamSummaries[tid] || {
            ...DEFAULT_SUMMARY,
            teamId: tid,
          };
          const net = summary.netTrapsReceived;
          const step = getChronoSliderStep(net);
          const lockedParity = getDeterministicLockedParity(round, tid);
          const parityText = lockedParity === 'EVEN' ? 'เลขคู่' : 'เลขคี่';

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
              className={`min-h-0 rounded-2xl border-2 flex flex-col justify-between overflow-hidden transition-all duration-500 ${
                net >= 3
                  ? 'bg-[#2A0B10] border-red-400 shadow-[0_0_24px_rgba(239,68,68,0.28)]'
                  : net > 0
                  ? 'bg-[#1F1412] border-[#C89D54]'
                  : 'bg-[#161210] border-[#C89D54]/60'
              } ${
                isColVisible
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-3'
              }`}
            >
              {/* Column Header */}
              <div className="px-3.5 py-2.5 bg-[#120D0D]/90 border-b border-[#C89D54]/40 flex items-center justify-between gap-2 shrink-0">
                <span className="font-manor-display font-black text-lg md:text-xl text-[#F3E8D2]">
                  {label}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono font-black text-xs border whitespace-nowrap ${
                    net >= 3
                      ? 'bg-red-600 text-white border-yellow-300'
                      : net > 0
                      ? 'bg-amber-400 text-[#120D0D] border-amber-200'
                      : 'bg-emerald-500 text-[#120D0D] border-emerald-200'
                  }`}
                >
                  สุทธิ 💣 {net}
                </span>
              </div>

              {/* Column Body: High-Readability Incoming Attacks & Shield Blocks (Issue #13) */}
              <div className="flex-1 min-h-0 p-3.5 flex flex-col gap-3 overflow-y-auto">
                {/* Incoming Attacks — Large, Scannable Lines */}
                <div className="rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#C89D54] p-3.5 shadow-md">
                  <div className="text-xs font-black uppercase tracking-wider text-[#4A0E17] mb-2 border-b border-[#C89D54]/50 pb-1">
                    💥 ระเบิดที่โดนปาใส่
                  </div>
                  {incoming.length === 0 ? (
                    <div className="text-base md:text-lg font-black text-emerald-800 py-1">
                      ✨ ปลอดภัย! ไม่มีระเบิดเข้าใส่
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {incoming.map((atk, idx) => (
                        <div
                          key={`in-${idx}`}
                          className="flex items-center justify-between text-base md:text-lg font-black text-[#1E1610] bg-white/90 rounded-xl px-3 py-2 border-2 border-[#4A0E17]/40 shadow-sm"
                        >
                          <span className="truncate">
                            {getDisplayTeamLabel(teams[atk.fromTeamId as TeamId], atk.fromTeamId)} ➔
                          </span>
                          <span className="font-mono font-black text-[#8B1A24] whitespace-nowrap ml-2">
                            💣 {atk.count} ลูก
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Shield & Event Effects — Large High-Contrast Block */}
                <div className="rounded-2xl bg-[#120D0D]/85 border-2 border-[#C89D54]/70 p-3.5 space-y-2">
                  <div className="text-xs font-black uppercase tracking-wider text-[#E7BE6A]">
                    🛡️ เกราะป้องกัน &amp; ผลอีเวนต์
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {isShieldBlocked ? (
                      <div className="px-3 py-2 rounded-xl bg-[#4A0E17] text-[#F3E8D2] border border-red-400 text-base md:text-lg font-black">
                        👑 ห้ามใช้เกราะ (อันดับ 1)
                      </div>
                    ) : isShattered ? (
                      <div className="px-3 py-2 rounded-xl bg-amber-950 text-amber-200 border border-amber-400 text-base md:text-lg font-black">
                        💔 เกราะแตกสลาย! (ยกเกิน 1)
                      </div>
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-sky-950/90 text-sky-200 border border-sky-400/60 text-base md:text-lg font-black">
                        🛡️ ใช้เกราะ {summary.shieldsActivated} อัน
                      </div>
                    )}
                    {teamEffects.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {teamEffects.map((eff, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-lg bg-purple-950 text-purple-200 border border-purple-400/60 text-xs font-black"
                          >
                            {eff.type === 'REFLECT'
                              ? '🪞 สะท้อนกลับ'
                              : eff.type === 'FINE'
                              ? '🧨 โดนปรับเหรียญ'
                              : '💔 เกราะแตก'}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Compact Outgoing Summary */}
                {outgoing.length > 0 && (
                  <div className="rounded-xl bg-[#120D0D]/60 border border-[#C89D54]/30 px-3 py-2">
                    <div className="text-[11px] font-black text-[#C89D54] mb-1">
                      🎯 ปาออกไป:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {outgoing.map((atk, idx) => (
                        <span
                          key={`out-${idx}`}
                          className="text-xs font-black text-[#F3E8D2] bg-[#4A0E17]/70 rounded-lg px-2 py-0.5 border border-[#C89D54]/40"
                        >
                          ➔ {getDisplayTeamLabel(teams[atk.toTeamId as TeamId], atk.toTeamId)} 💣{atk.count}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Column Footer: Final Slider Impact */}
              <div className="px-3.5 py-2.5 bg-[#120D0D] border-t border-[#C89D54]/40 flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-bold text-[#F3E8D2]/80">ผลกระทบสไลเดอร์</span>
                <span
                  className={`px-2.5 py-1 rounded-lg font-mono font-black text-xs md:text-sm border whitespace-nowrap ${
                    net >= 3
                      ? 'bg-red-700 text-white border-yellow-300'
                      : net === 2
                      ? 'bg-amber-600 text-white border-amber-200'
                      : net === 1
                      ? 'bg-amber-900 text-amber-200 border-amber-400'
                      : 'bg-emerald-900 text-emerald-200 border-emerald-400'
                  }`}
                >
                  {net >= 3
                    ? '🔥 ทีละ 10 ปี'
                    : net === 2
                    ? '⚠️ ทีละ 5 ปี (หาร 5)'
                    : net === 1
                    ? `🔒 ${parityText} (±2 ปี)`
                    : `✨ ปกติ (ทีละ ${step})`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
