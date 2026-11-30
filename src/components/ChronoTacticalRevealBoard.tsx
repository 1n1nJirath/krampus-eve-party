import React, { useEffect, useMemo, useState } from 'react';
import {
  getChronoNetTraps,
  getChronoSliderStep,
  getChronoTrapsReceived,
  TEAM_ORDER,
} from '../data/initialData';
import {
  getChronoBrutalEventMeta,
  getDeterministicLockedParity,
  isTeamRichestRank1,
} from '../logic/chronoLogic';
import {
  ChronoRawAttack,
  ChronoTacticalEventEffect,
  ChronoTeamTacticalSummary,
  DisplayMode,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';
import { soundFX } from '../utils/sound';

interface ChronoTacticalRevealBoardProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  displayMode: DisplayMode;
}

const ROW_STAGGER_MS = 450;

export const ChronoTacticalRevealBoard: React.FC<ChronoTacticalRevealBoardProps> = ({
  round,
  teams,
  displayMode,
}) => {
  const isProjector = displayMode === 'projector';
  const isTv = displayMode === 'tv';

  const activeBrutalEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);

  const rawAttacks: ChronoRawAttack[] = useMemo(() => {
    if (Array.isArray(round.chronoRawAttacks)) {
      return round.chronoRawAttacks;
    }
    const fallback: ChronoRawAttack[] = [];
    const placed = round.chronoTrapsPlaced || {};
    for (const fromTid of TEAM_ORDER) {
      for (const toTid of TEAM_ORDER) {
        if (fromTid === toTid) continue;
        const cnt = Math.max(0, placed[fromTid]?.[toTid] ?? 0);
        if (cnt > 0) {
          fallback.push({ fromTeamId: fromTid, toTeamId: toTid, count: cnt });
        }
      }
    }
    return fallback;
  }, [round.chronoRawAttacks, round.chronoTrapsPlaced]);

  const eventEffects: ChronoTacticalEventEffect[] = useMemo(
    () => round.chronoEventEffects ?? [],
    [round.chronoEventEffects]
  );

  const teamSummaries: Record<TeamId, ChronoTeamTacticalSummary> = useMemo(() => {
    const out = {} as Record<TeamId, ChronoTeamTacticalSummary>;
    for (const tid of TEAM_ORDER) {
      const stored = round.chronoTeamSummaries?.[tid];
      if (stored) {
        out[tid] = stored;
      } else {
        const placedIncoming = getChronoTrapsReceived(round, tid);
        const reflected = Math.max(0, round.chronoTrueTraps?.[tid] ?? 0);
        const effShield = Math.max(0, round.chronoShields?.[tid] ?? 0);
        const actShield = Math.max(0, round.chronoShieldsActivated?.[tid] ?? effShield);
        out[tid] = {
          rawIncomingTraps: placedIncoming + reflected,
          shieldsActivated: actShield,
          effectiveShields: effShield,
          netTrapsReceived: getChronoNetTraps(round, tid),
        };
      }
    }
    return out;
  }, [
    round,
    round.chronoTeamSummaries,
    round.chronoTrueTraps,
    round.chronoShields,
    round.chronoShieldsActivated,
  ]);

  const [visibleRows, setVisibleRows] = useState<number>(() =>
    rawAttacks.length === 0 ? 0 : 1
  );
  const [effectsVisible, setEffectsVisible] = useState<boolean>(
    () => rawAttacks.length === 0
  );
  const [summaryHighlighted, setSummaryHighlighted] = useState<boolean>(
    () => rawAttacks.length === 0 && eventEffects.length === 0
  );

  // Staggered reveal: 450ms per rawAttack row -> eventEffects -> highlight Right Column team summaries
  useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const totalAttacks = rawAttacks.length;

    if (totalAttacks === 0) {
      setVisibleRows(0);
      setEffectsVisible(true);
      const t = setTimeout(() => {
        setSummaryHighlighted(true);
      }, eventEffects.length > 0 ? 350 : 120);
      timers.push(t);
      return () => timers.forEach(clearTimeout);
    }

    setVisibleRows(1);
    setEffectsVisible(false);
    setSummaryHighlighted(false);
    soundFX.playWheelClack(0.55);

    for (let i = 1; i < totalAttacks; i++) {
      timers.push(
        setTimeout(() => {
          setVisibleRows(i + 1);
          soundFX.playWheelClack(0.55);
        }, i * ROW_STAGGER_MS)
      );
    }

    const afterAttacksMs = totalAttacks * ROW_STAGGER_MS;
    timers.push(
      setTimeout(() => {
        setEffectsVisible(true);
      }, afterAttacksMs)
    );

    const summaryRevealMs =
      afterAttacksMs + (eventEffects.length > 0 ? 380 : 150);
    timers.push(
      setTimeout(() => {
        setSummaryHighlighted(true);
        soundFX.playReveal();
      }, summaryRevealMs)
    );

    return () => timers.forEach(clearTimeout);
  }, [rawAttacks, eventEffects.length]);

  const useCompactTwoSubCols = rawAttacks.length > 6;

  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col lg:flex-row items-stretch gap-4 overflow-hidden">
      {/* =====================================================================
          LEFT COLUMN (60% width): ⚔️ บันทึกการโจมตี (ยังไม่หักโล่)
      ===================================================================== */}
      <section
        className={`w-full lg:w-[60%] min-h-0 rounded-3xl border-4 flex flex-col justify-between overflow-hidden ${
          isProjector
            ? 'bg-slate-950/95 border-red-500 p-4'
            : 'bg-slate-950/92 border-red-500/90 shadow-[0_0_40px_rgba(239,68,68,0.22)] p-5'
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-800 pb-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-red-600 text-white font-mono font-black text-xs md:text-sm uppercase tracking-wider border border-yellow-300 whitespace-nowrap">
              RAW KILL FEED
            </span>
            <h3
              className={`font-black text-white tracking-tight ${
                isTv ? 'text-2xl md:text-3xl' : 'text-xl md:text-2xl'
              }`}
            >
              ⚔️ บันทึกการโจมตี (ยังไม่หักโล่)
            </h3>
          </div>

          {activeBrutalEvent && (
            <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs md:text-sm border-2 border-white whitespace-nowrap">
              {activeBrutalEvent.icon} {activeBrutalEvent.title.replace(/^\d+\.\s*/, '')}
            </span>
          )}
        </div>

        {/* Body: Raw Attack Battle Rows + Brutal Event Effect Badges */}
        <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5 py-2 overflow-hidden">
          {rawAttacks.length === 0 ? (
            <div
              className={`my-auto rounded-2xl border-2 px-6 py-8 text-center ${
                isProjector
                  ? 'bg-slate-950 border-emerald-400'
                  : 'bg-slate-900/90 border-emerald-400/80'
              }`}
            >
              <div className={isTv ? 'text-6xl mb-3' : 'text-5xl mb-2'}>🕊️</div>
              <div
                className={`font-black text-emerald-300 ${
                  isTv ? 'text-2xl md:text-3xl' : 'text-xl md:text-2xl'
                }`}
              >
                🕊️ รอบนี้สันติภาพ! ไม่มีใครปากับดักใส่กันเลย
              </div>
            </div>
          ) : (
            <div
              className={
                useCompactTwoSubCols
                  ? 'grid grid-cols-1 xl:grid-cols-2 gap-2'
                  : 'flex flex-col gap-2'
              }
            >
              {rawAttacks.map((atk, idx) => {
                const attacker = teams[atk.fromTeamId as TeamId];
                const target = teams[atk.toTeamId as TeamId];
                const isShown = idx < visibleRows;

                return (
                  <div
                    key={`${atk.fromTeamId}-${atk.toTeamId}-${idx}`}
                    style={{
                      transitionDelay: '0ms',
                    }}
                    className={`rounded-2xl border-2 flex items-center justify-between gap-2 transition-all duration-300 ${
                      useCompactTwoSubCols ? 'px-3 py-2' : 'px-4 py-2.5'
                    } ${
                      isProjector
                        ? 'bg-slate-950 border-red-500'
                        : 'bg-gradient-to-r from-red-950/90 via-slate-950 to-orange-950/80 border-red-500'
                    } ${
                      isShown
                        ? 'opacity-100 translate-x-0'
                        : 'opacity-0 -translate-x-4 pointer-events-none'
                    }`}
                  >
                    {/* Attacker Badge & Name */}
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-mono font-black text-xs border border-black shrink-0 whitespace-nowrap">
                        {attacker ? `${attacker.icon} T${attacker.number}` : atk.fromTeamId}
                      </span>
                      <span
                        className={`font-black text-white truncate ${
                          useCompactTwoSubCols
                            ? 'text-sm md:text-base'
                            : isTv
                            ? 'text-lg md:text-xl'
                            : 'text-base md:text-lg'
                        }`}
                      >
                        {attacker?.name || atk.fromTeamId}
                      </span>
                    </div>

                    {/* Arrow + Raw Bomb Count Pill (whitespace-nowrap) */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-red-400 font-mono font-black hidden sm:inline">
                        ──
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full bg-red-600 text-white font-mono font-black border-2 border-yellow-300 whitespace-nowrap ${
                          useCompactTwoSubCols
                            ? 'text-sm md:text-base'
                            : isTv
                            ? 'text-lg md:text-xl'
                            : 'text-base md:text-lg'
                        }`}
                      >
                        💣 x{atk.count}
                      </span>
                      <span className="text-yellow-300 font-mono font-black whitespace-nowrap">
                        ──▶
                      </span>
                    </div>

                    {/* Target Badge & Name */}
                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                      <span
                        className={`font-black text-amber-300 truncate ${
                          useCompactTwoSubCols
                            ? 'text-sm md:text-base'
                            : isTv
                            ? 'text-lg md:text-xl'
                            : 'text-base md:text-lg'
                        }`}
                      >
                        {target?.name || atk.toTeamId}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-red-950 text-amber-200 font-mono font-black text-xs border border-red-400 shrink-0 whitespace-nowrap">
                        {target ? `${target.icon} T${target.number}` : atk.toTeamId}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Brutal Event Effects Rows (Purple for REFLECT, Amber for FINE / SHATTER) */}
          {eventEffects.length > 0 && (
            <div
              className={`flex flex-col gap-1.5 pt-1 transition-all duration-300 ${
                effectsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
              }`}
            >
              {eventEffects.map((eff, idx) => {
                const isReflect = eff.type === 'REFLECT';
                return (
                  <div
                    key={`${eff.type}-${eff.teamId}-${idx}`}
                    className={`px-4 py-2 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                      isReflect
                        ? 'bg-purple-950/95 border-purple-400 text-purple-100'
                        : 'bg-amber-950/95 border-amber-400 text-amber-100'
                    }`}
                  >
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono font-black text-xs uppercase whitespace-nowrap ${
                        isReflect
                          ? 'bg-purple-400 text-slate-950'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {eff.type === 'REFLECT'
                        ? '🪞 MIRROR REFLECT'
                        : eff.type === 'FINE'
                        ? '🧨 MAYHEM FINE'
                        : '💔 SHIELD SHATTER'}
                    </span>
                    <span
                      className={`font-black text-right flex-1 truncate ${
                        isTv ? 'text-base md:text-xl' : 'text-sm md:text-base'
                      }`}
                    >
                      {eff.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Note */}
        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs font-bold text-slate-300 shrink-0">
          <span>💡 ตัวเลขด้านซ้ายคือจำนวนกับดักดิบก่อนหักล้างกับโล่ป้องกัน</span>
          <span className="text-amber-300 font-black whitespace-nowrap">
            รอ Host เปิดคำถามข้อถัดไป...
          </span>
        </div>
      </section>

      {/* =====================================================================
          RIGHT COLUMN (40% width): 🛡️ สรุปการป้องกัน & โดนสุทธิ (4 Team Cards)
      ===================================================================== */}
      <section
        className={`w-full lg:w-[40%] min-h-0 rounded-3xl border-4 flex flex-col justify-between overflow-hidden ${
          isProjector
            ? 'bg-slate-950/95 border-amber-400 p-4'
            : 'bg-slate-950/92 border-amber-400 shadow-[0_0_40px_rgba(245,158,11,0.2)] p-5'
        }`}
      >
        <div className="border-b-2 border-slate-800 pb-2.5 shrink-0 flex items-center justify-between gap-2">
          <div>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono font-black text-xs uppercase whitespace-nowrap">
              SHIELD CLASH &amp; NET RESULT
            </span>
            <h3
              className={`font-black text-white mt-0.5 ${
                isTv ? 'text-2xl md:text-3xl' : 'text-xl md:text-2xl'
              }`}
            >
              🛡️ สรุปการป้องกัน &amp; โดนสุทธิ
            </h3>
          </div>
        </div>

        {/* 4 Stacked Team Summary Cards */}
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 py-2 overflow-hidden">
          {TEAM_ORDER.map((tid) => {
            const team = teams[tid];
            const summary = teamSummaries[tid];
            const net = summary.netTrapsReceived;
            const step = getChronoSliderStep(net);
            const lockedParity = getDeterministicLockedParity(round, tid);
            const parityText = lockedParity === 'EVEN' ? 'เลขคู่' : 'เลขคี่';

            const isShattered =
              (round.chronoActiveEvent === 'SHIELD_SHATTER' &&
                summary.shieldsActivated > 1) ||
              eventEffects.some((e) => e.type === 'SHATTER' && e.teamId === tid);
            const isShieldBlocked =
              round.chronoActiveEvent === 'RICHEST_TARGET' &&
              isTeamRichestRank1(teams, tid);

            return (
              <div
                key={tid}
                className={`flex-1 min-h-0 rounded-2xl border-2 px-3.5 py-2.5 flex flex-col justify-between transition-all duration-500 ${
                  !summaryHighlighted
                    ? 'bg-slate-950/95 border-slate-700 opacity-75'
                    : net > 0
                    ? isProjector
                      ? 'bg-slate-950 border-rose-500'
                      : 'bg-gradient-to-r from-rose-950/85 via-slate-950 to-orange-950/70 border-rose-500'
                    : isProjector
                    ? 'bg-slate-950 border-emerald-400'
                    : 'bg-gradient-to-r from-emerald-950/75 via-slate-950 to-slate-950 border-emerald-400'
                }`}
              >
                {/* Top Row: Team Name + Net Outcome Highlight Badge */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={isTv ? 'text-2xl shrink-0' : 'text-xl shrink-0'}>
                      {team.icon}
                    </span>
                    <span
                      className={`font-black text-white truncate ${
                        isTv ? 'text-lg md:text-xl' : 'text-base md:text-lg'
                      }`}
                    >
                      T{team.number} {team.name}
                    </span>
                  </div>

                  {/* 3. ผลลัพธ์สุทธิ */}
                  <div className="shrink-0">
                    {net > 0 ? (
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 text-white font-black border-2 border-yellow-300 whitespace-nowrap ${
                          isTv ? 'text-base md:text-lg' : 'text-sm md:text-base'
                        }`}
                      >
                        <span>💥 โดนสุทธิ {net} อัน</span>
                        <span className="text-[11px] font-mono text-yellow-200">
                          ({net === 1 ? `ล็อก${parityText}` : `ทีละ ${step}`})
                        </span>
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-400 text-slate-950 font-black border-2 border-white whitespace-nowrap ${
                          isTv ? 'text-base md:text-lg' : 'text-sm md:text-base'
                        }`}
                      >
                        ✅ รอดปลอดภัย (0 อัน)
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Row: 1. โดนปารวม (ก่อนหักโล่) & 2. กางโล่ป้องกัน */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/90 text-xs md:text-sm font-bold">
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="text-slate-400">โดนปารวม:</span>
                    <span className="px-2 py-0.5 rounded-lg bg-red-950/90 border border-red-500/60 text-amber-200 font-mono font-black whitespace-nowrap">
                      💣 {summary.rawIncomingTraps} อัน
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="text-slate-400">กางโล่ป้องกัน:</span>
                    {isShattered ? (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-950 border border-amber-400 text-amber-300 font-mono font-black whitespace-nowrap">
                        💔 โล่แตก! (0)
                      </span>
                    ) : isShieldBlocked ? (
                      <span className="px-2 py-0.5 rounded-lg bg-purple-950 border border-purple-400 text-purple-200 font-mono font-black whitespace-nowrap">
                        🚫 ห้ามใช้โล่
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-sky-950/90 border border-sky-400/60 text-sky-200 font-mono font-black whitespace-nowrap">
                        🛡️ -{summary.effectiveShields} อัน
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
