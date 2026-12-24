import { ROOM4_MINIGAME } from '../logic/stageNames';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AMIDAKUJI_LANES,
  AMIDAKUJI_ROWS,
  getCombinedAmidakujiRungs,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import { TEAM_ORDER } from '../data/initialData';
import { ELF_BLOCKED_HEART_TEXT } from '../logic/elfAuction';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { AmidakujiState, Team, TeamId } from '../types/game';

interface AmidakujiBoardProps {
  amidakuji: AmidakujiState;
  isRevealed: boolean;
  teams: Record<TeamId, Team>;
  /** Its elf took the hit, so the skull cost this team nothing. */
  elfBlockedTeamId?: TeamId | null;
}

const TEAM_COLORS: Record<TeamId, string> = {
  team1: '#ef4444',
  team2: '#10b981',
  team3: '#f59e0b',
  team4: '#38bdf8',
};

const OUTCOME_META = {
  EXECUTE: {
    icon: '💀',
    label: 'เสียหัวใจ',
    summaryLabel: '💀 เจอกะโหลก เสียหัวใจ 1 ดวง',
    boxCls: 'bg-rose-950/90 border-rose-500/80 text-rose-200',
    glow: 'drop-shadow-[0_0_18px_rgba(244,63,94,0.9)]',
  },
  SAFE_150: {
    icon: '🕯️',
    label: '150 ฿',
    summaryLabel: '🕯️ เจอเทียน ได้ 150 ฿',
    boxCls: 'bg-emerald-950/90 border-emerald-400/80 text-emerald-200',
    glow: 'drop-shadow-[0_0_18px_rgba(16,185,129,0.85)]',
  },
  JACKPOT_300: {
    icon: '👑',
    label: '300 ฿',
    summaryLabel: '👑 เจอมงกุฎ ได้ 300 ฿',
    boxCls: 'bg-amber-950/90 border-[#F6C76A] text-[#FDE68A]',
    glow: 'drop-shadow-[0_0_22px_rgba(246,199,106,0.95)]',
  },
} as const;

const REVEAL_DURATION_MS = 3200;

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function laneToX(lane: number): number {
  return ((lane - 0.5) / AMIDAKUJI_LANES) * 100;
}

function rowToY(row: number): number {
  return 12 + ((row + 0.5) / AMIDAKUJI_ROWS) * 76;
}

function interpolatePolyline(
  pts: Array<{ x: number; y: number }>,
  t: number
): { x: number; y: number; drawnLength: number; totalLength: number } {
  if (pts.length === 0) return { x: 0, y: 0, drawnLength: 0, totalLength: 0 };
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, drawnLength: 0, totalLength: 0 };

  let totalLength = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    totalLength += len;
  }
  const target = Math.max(0, Math.min(1, t)) * totalLength;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const seg = segLens[i];
    if (acc + seg >= target || i === segLens.length - 1) {
      const localT = seg > 0 ? Math.min(1, (target - acc) / seg) : 1;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT,
        drawnLength: target,
        totalLength,
      };
    }
    acc += seg;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, drawnLength: totalLength, totalLength };
}

/**
 * Vertical 6-Column Gothic Labyrinth Amidakuji Display (1920x1080 locked, #1 left -> #6 right)
 * + Strictly Manual Admin-Triggered Summary View (`showSummary === true`).
 */
export const AmidakujiBoard: React.FC<AmidakujiBoardProps> = ({
  amidakuji,
  isRevealed,
  teams,
  elfBlockedTeamId,
}) => {
  const [traceProgress, setTraceProgress] = useState(0);

  useEffect(() => {
    if (!isRevealed) {
      setTraceProgress(0);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / REVEAL_DURATION_MS);
      setTraceProgress(p);
      if (p < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isRevealed]);

  const allRungs = useMemo(
    () => getCombinedAmidakujiRungs(amidakuji.rungs, amidakuji.teamRungs),
    [amidakuji.rungs, amidakuji.teamRungs]
  );

  const picksByLane: Record<number, TeamId[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const [tid, lane] of Object.entries(amidakuji.lanePicks || {})) {
    if (typeof lane === 'number' && picksByLane[lane]) {
      picksByLane[lane].push(tid as TeamId);
    }
  }

  const traceDone = isRevealed && traceProgress >= 1;

  const teamTraces = useMemo(() => {
    return Object.entries(amidakuji.lanePicks || {})
      .filter(([, startLane]) => typeof startLane === 'number')
      .map(([tid, startLane]) => {
        const traced = traceAmidakujiPath(startLane as number, allRungs, amidakuji.outcomes);
        const pts = traced.waypoints;
        return {
          tid: tid as TeamId,
          startLane: traced.startLane,
          endLane: traced.endLane,
          outcome: traced.outcome,
          pts,
          d: pts
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
            .join(' '),
        };
      });
  }, [amidakuji.lanePicks, amidakuji.outcomes, allRungs]);

  const traceByTeam = useMemo(() => {
    const map: Partial<Record<TeamId, (typeof teamTraces)[number]>> = {};
    teamTraces.forEach((tr) => {
      map[tr.tid] = tr;
    });
    return map;
  }, [teamTraces]);

  const finishedEndLanes = new Map<number, { tid: TeamId; outcome: string }[]>();
  if (traceDone) {
    teamTraces.forEach((tr) => {
      const arr = finishedEndLanes.get(tr.endLane) || [];
      arr.push({ tid: tr.tid, outcome: tr.outcome });
      finishedEndLanes.set(tr.endLane, arr);
    });
  }

  // =========================================================================
  // MANUAL ADMIN-TRIGGERED SUMMARY SCREEN (`showSummary === true`)
  // =========================================================================
  if (isRevealed && amidakuji.showSummary) {
    return (
      <div
        className="flex-1 min-h-0 h-full max-h-[1080px] w-full max-w-[1920px] mx-auto flex flex-col justify-center items-center gap-5 px-6 py-3 overflow-hidden"
        style={{ textShadow: '0 4px 14px rgba(0,0,0,0.95)' }}
      >
        <div className="text-center space-y-1 shrink-0">
          <div className="text-xs md:text-sm font-mono font-black text-[#F6C76A] uppercase tracking-widest">
            {ROOM4_MINIGAME} · บันไดผี
          </div>
          <h3 className="font-manor-display text-3xl md:text-5xl font-black text-[#FFF6EA]">
            ใครเจออะไรบ้างน้า~
          </h3>
        </div>

        <div className="w-full max-w-5xl rounded-[28px] border-[3px] border-[#C89D54]/75 bg-gradient-to-b from-[#1C0F17]/95 via-[#130A10]/95 to-[#1B0D14]/95 shadow-[0_24px_70px_rgba(0,0,0,0.9)] p-5 md:p-6 space-y-3">
          {TEAM_ORDER.map((tid) => {
            const tr = traceByTeam[tid];
            const placedRung = amidakuji.teamRungs?.[tid];
            const meta = tr ? OUTCOME_META[tr.outcome] || OUTCOME_META.EXECUTE : null;
            const tColor = TEAM_COLORS[tid] || '#F6C76A';

            return (
              <div
                key={tid}
                className="flex items-center justify-between gap-4 rounded-2xl bg-black/45 border border-white/10 px-5 py-3"
              >
                {/* Left: Standing Mascot + Team Label */}
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={getTeamCharSrc(teams?.[tid], tid)}
                    alt={getDisplayTeamLabel(teams?.[tid], tid)}
                    className="h-16 md:h-20 w-auto object-contain shrink-0"
                    style={{ filter: `drop-shadow(0 0 14px ${tColor})` }}
                  />
                  <div className="min-w-0">
                    <div
                      className="text-xl md:text-2xl font-black truncate"
                      style={{ color: tColor }}
                    >
                      {getDisplayTeamLabel(teams?.[tid], tid)}
                    </div>
                    <div className="text-sm md:text-base font-bold text-[#E6D8C6]/90">
                      {tr
                        ? `เริ่มเส้น ${tr.startLane} ไปโผล่เส้น ${tr.endLane}`
                        : placedRung
                        ? `วางสะพานเชื่อมเส้น ${placedRung.gap + 1} กับ ${placedRung.gap + 2}`
                        : 'ไม่ได้ลงลาน'}
                    </div>
                  </div>
                </div>

                {/* Right: Prominent Outcome Impact Badge */}
                {meta ? (
                  <div
                    className={`px-5 py-2.5 rounded-2xl border-2 text-lg md:text-2xl font-black whitespace-nowrap shrink-0 ${meta.boxCls} ${meta.glow}`}
                  >
                    {tid === elfBlockedTeamId ? ELF_BLOCKED_HEART_TEXT : meta.summaryLabel}
                  </div>
                ) : (
                  <div className="px-5 py-2.5 rounded-2xl border-2 bg-slate-900/80 border-slate-600/70 text-slate-200 text-base md:text-lg font-black whitespace-nowrap shrink-0">
                    🛡️ รอบนี้รอดตัวไป
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VERTICAL 6-COLUMN AMIDAKUJI BOARD (`#1`..`#6` Left to Right, Strict 16:9)
  // =========================================================================
  return (
    <div
      className="flex-1 min-h-0 h-full max-h-[1080px] w-full max-w-[1920px] mx-auto flex flex-col justify-between gap-2 px-4 py-1 overflow-hidden"
      style={{ textShadow: '0 4px 14px rgba(0,0,0,0.95)' }}
    >
      {/* Boxless Header */}
      <div className="text-center space-y-0.5 shrink-0">
        <div className="text-xs md:text-sm font-mono font-black text-[#F6C76A] uppercase tracking-widest">
          {ROOM4_MINIGAME} · บันไดผี 6 เส้น
        </div>
        <h3 className="font-manor-display text-2xl md:text-4xl font-bold text-[#FFF6EA]">
          {isRevealed
            ? traceDone
              ? 'ถึงปลายทางกันหมดแล้ว~'
              : 'จะไปโผล่ตรงไหนน้า...'
            : 'เลือกเส้นให้ดี ทางลงมันไม่ตรงหรอกนะ~'}
        </h3>
      </div>

      {/* Ornate Vertical 6-Column Framed Board (~82% width centered, bounded height) */}
      <div className="relative flex-1 min-h-0 max-h-[76vh] w-[86%] max-w-[1520px] mx-auto my-auto rounded-[28px] border-[3px] border-[#C89D54]/75 bg-gradient-to-b from-[#1A0E15]/88 via-[#120A0F]/92 to-[#1B0D14]/88 shadow-[inset_0_0_60px_rgba(0,0,0,0.9),0_18px_50px_rgba(0,0,0,0.85)] px-5 md:px-8 py-3 flex flex-col justify-between overflow-hidden">
        {/* TOP ROW: 6 EQUAL COLUMN HEADERS (#1 -> #6 Left to Right) + Picking Mascots */}
        <div className="grid grid-cols-6 gap-2 shrink-0 items-end pt-1">
          {[1, 2, 3, 4, 5, 6].map((lane) => {
            const pickedTeams = picksByLane[lane] || [];
            return (
              <div key={lane} className="flex flex-col items-center justify-end gap-1 min-h-[76px]">
                {/* Picking Team Mascot(s) Standing Above Column */}
                {pickedTeams.length > 0 && (
                  <div className="flex items-end justify-center -space-x-2">
                    {pickedTeams.map((tid) => {
                      const tColor = TEAM_COLORS[tid] || '#F6C76A';
                      return (
                        <div key={tid} className="flex flex-col items-center">
                          <img
                            src={getTeamCharSrc(teams?.[tid], tid)}
                            alt={getDisplayTeamLabel(teams?.[tid], tid)}
                            className="h-11 md:h-14 w-auto object-contain"
                            style={{ filter: `drop-shadow(0 0 12px ${tColor})` }}
                          />
                          <span
                            className="-mt-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-black text-white border border-white/40 shadow leading-none"
                            style={{ backgroundColor: tColor }}
                          >
                            {getDisplayTeamLabel(teams?.[tid], tid)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Crisp Gold-Rimmed #1..#6 Column Crest */}
                <div className="w-11 h-9 md:w-14 md:h-10 rounded-xl bg-gradient-to-br from-[#3A2315] to-[#1A0F12] border-2 border-[#F6C76A] flex items-center justify-center font-mono font-black text-lg md:text-2xl text-[#FDE68A] shadow-[0_0_14px_rgba(246,199,106,0.45)]">
                  {lane}
                </div>
              </div>
            );
          })}
        </div>

        {/* MIDDLE ZONE: 6 VERTICAL DROP LINES + HORIZONTAL BRIDGES + FOG OVERLAY */}
        <div className="relative flex-1 min-h-0 max-h-[500px] w-full my-1">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
            {/* 6 Vertical Golden-Brass Drop Rails */}
            {[1, 2, 3, 4, 5, 6].map((lane) => {
              const x = laneToX(lane);
              return (
                <line
                  key={`v-${lane}`}
                  x1={x}
                  y1={2}
                  x2={x}
                  y2={98}
                  stroke="#C89D54"
                  strokeWidth="0.9"
                  strokeOpacity="0.85"
                />
              );
            })}

            {/* Horizontal Connecting Rungs (Revealed Only) */}
            {isRevealed &&
              allRungs.map((r, idx) => {
                const y = rowToY(r.row);
                const x1 = laneToX(r.gap + 1);
                const x2 = laneToX(r.gap + 2);
                const isPlayerBridge = Boolean(r.placedBy);
                const strokeColor = isPlayerBridge ? '#C084FC' : '#D4AF37';
                return (
                  <g key={`hr-${idx}`}>
                    {isPlayerBridge && (
                      <line
                        x1={x1}
                        y1={y}
                        x2={x2}
                        y2={y}
                        stroke="#38BDF8"
                        strokeWidth="2.2"
                        strokeOpacity="0.45"
                        strokeLinecap="round"
                      />
                    )}
                    <line
                      x1={x1}
                      y1={y}
                      x2={x2}
                      y2={y}
                      stroke={strokeColor}
                      strokeWidth={isPlayerBridge ? '1.35' : '0.85'}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={x1}
                      cy={y}
                      r={isPlayerBridge ? '1.1' : '0.75'}
                      fill={isPlayerBridge ? '#38BDF8' : '#F6C76A'}
                    />
                    <circle
                      cx={x2}
                      cy={y}
                      r={isPlayerBridge ? '1.1' : '0.75'}
                      fill={isPlayerBridge ? '#38BDF8' : '#F6C76A'}
                    />
                  </g>
                );
              })}

            {/* Glowing Downward Path Traces */}
            {isRevealed &&
              teamTraces.map(({ tid, pts, d }) => {
                const color = TEAM_COLORS[tid] || '#F6C76A';
                const interp = interpolatePolyline(pts, traceProgress);
                return (
                  <g key={`vpath-${tid}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={interp.totalLength}
                      strokeDashoffset={Math.max(0, interp.totalLength - interp.drawnLength)}
                      style={{ filter: `drop-shadow(0 0 6px ${color})` }}
                    />
                    <circle
                      cx={interp.x}
                      cy={interp.y}
                      r="1.8"
                      fill="#FFF6EA"
                      style={{ filter: `drop-shadow(0 0 8px ${color})` }}
                    />
                  </g>
                );
              })}
          </svg>

          {/* Animated Mascot Token Riding Downward Along Each Path */}
          {isRevealed &&
            teamTraces.map(({ tid, pts }) => {
              const interp = interpolatePolyline(pts, traceProgress);
              const tColor = TEAM_COLORS[tid] || '#F6C76A';
              return (
                <div
                  key={`rider-${tid}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 md:w-13 md:h-13 rounded-full border-2 bg-[#160D12]/95 overflow-hidden"
                  style={{
                    left: `${interp.x}%`,
                    top: `${interp.y}%`,
                    borderColor: tColor,
                    boxShadow: `0 0 18px ${tColor}`,
                  }}
                >
                  <img
                    src={getTeamCharSrc(teams?.[tid], tid)}
                    alt=""
                    className="w-full h-full object-contain scale-110"
                  />
                </div>
              );
            })}

          {/* Centered Fog Overlay During Bridge Placement (Never Hides Top #1-#6 or Bottom Outcomes) */}
          {!isRevealed && (
            <div className="absolute inset-x-0 top-[14%] bottom-[14%] flex flex-col items-center justify-center bg-gradient-to-b from-transparent via-[#180E16]/92 to-transparent pointer-events-none">
              <div className="text-4xl md:text-5xl mb-1 animate-pulse">🌫️</div>
              <div className="text-xl md:text-3xl font-black text-[#F6C76A]">
                ข้าซ่อนสะพานไว้ {allRungs.length} อัน~
              </div>
              <div className="text-sm md:text-lg font-bold text-[#F3E8D2]/90 mt-1">
                เพื่อนของพวกเจ้าวางเพิ่มไปแล้ว{' '}
                <span className="text-purple-300 font-black">
                  ⚡ {Object.keys(amidakuji.teamRungs || {}).length} อัน
                </span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM DESTINATION ROW: 6 Outcome Boxes Aligned Directly Under Columns #1..#6 */}
        <div className="grid grid-cols-6 gap-2.5 shrink-0 pb-1">
          {amidakuji.outcomes.map((out, idx) => {
            const meta = OUTCOME_META[out] || OUTCOME_META.EXECUTE;
            const arrivals = finishedEndLanes.get(idx + 1) || [];
            const hasArrival = arrivals.length > 0;
            return (
              <div
                key={idx}
                className={`rounded-2xl border-2 px-2 py-2 flex flex-col items-center justify-center gap-0.5 text-center font-black transition-all duration-300 ${
                  meta.boxCls
                } ${meta.glow} ${hasArrival ? 'scale-105 ring-2 ring-white/80' : ''}`}
              >
                <span className="text-2xl md:text-3xl leading-none">{meta.icon}</span>
                <span className="text-base md:text-xl whitespace-nowrap">{meta.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
