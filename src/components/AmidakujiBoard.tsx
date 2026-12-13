import React, { useEffect, useMemo, useState } from 'react';
import {
  AMIDAKUJI_LANES,
  AMIDAKUJI_ROWS,
  getCombinedAmidakujiRungs,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { AmidakujiState, Team, TeamId } from '../types/game';

interface AmidakujiBoardProps {
  amidakuji: AmidakujiState;
  isRevealed: boolean;
  teams: Record<TeamId, Team>;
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
    label: '-1 ❤️',
    textCls: 'text-rose-300',
    glow: 'drop-shadow-[0_0_22px_rgba(244,63,94,0.95)]',
  },
  SAFE_150: {
    icon: '🕯️',
    label: '+150 ฿',
    textCls: 'text-emerald-300',
    glow: 'drop-shadow-[0_0_22px_rgba(16,185,129,0.9)]',
  },
  JACKPOT_300: {
    icon: '👑',
    label: '+300 ฿',
    textCls: 'text-[#FDE68A]',
    glow: 'drop-shadow-[0_0_24px_rgba(246,199,106,0.98)]',
  },
} as const;

const TRACK_Y_PCT = [10, 26, 42, 58, 74, 90];
const REVEAL_DURATION_MS = 3200;

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function toBoardCoords(wp: { x: number; y: number }): { x: number; y: number } {
  const laneApprox = (wp.x / 100) * AMIDAKUJI_LANES + 0.5;
  const clampedIdx = Math.max(0, Math.min(5, Math.round(laneApprox) - 1));
  return { x: wp.y, y: TRACK_Y_PCT[clampedIdx] };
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
 * Grand Gothic Labyrinth Amidakuji Display (1920x1080 locked, #1 top -> #6 bottom).
 */
export const AmidakujiBoard: React.FC<AmidakujiBoardProps> = ({
  amidakuji,
  isRevealed,
  teams,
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

  const colToX = (row: number) => 9 + ((row + 0.5) / AMIDAKUJI_ROWS) * 82;
  const traceDone = isRevealed && traceProgress >= 1;

  const teamTraces = useMemo(() => {
    return Object.entries(amidakuji.lanePicks || {})
      .filter(([, startLane]) => typeof startLane === 'number')
      .map(([tid, startLane]) => {
        const traced = traceAmidakujiPath(startLane as number, allRungs, amidakuji.outcomes);
        const pts = traced.waypoints.map(toBoardCoords);
        return {
          tid: tid as TeamId,
          endLane: traced.endLane,
          outcome: traced.outcome,
          pts,
          d: pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' '),
        };
      });
  }, [amidakuji.lanePicks, amidakuji.outcomes, allRungs]);

  const finishedEndLanes = new Map<number, { tid: TeamId; outcome: string }[]>();
  if (traceDone) {
    teamTraces.forEach((tr) => {
      const arr = finishedEndLanes.get(tr.endLane) || [];
      arr.push({ tid: tr.tid, outcome: tr.outcome });
      finishedEndLanes.set(tr.endLane, arr);
    });
  }

  return (
    <div
      className="flex-1 min-h-0 w-full max-w-full flex flex-col justify-between gap-2 px-4 py-1 overflow-hidden"
      style={{ textShadow: '0 4px 14px rgba(0,0,0,0.95)' }}
    >
      <style>{`
        @keyframes am-chevron-glide {
          0% { transform: translateX(-16px); opacity: 0.25; }
          50% { opacity: 0.9; }
          100% { transform: translateX(16px); opacity: 0.25; }
        }
        .am-chevron-glide {
          animation: am-chevron-glide 1.8s ease-in-out infinite;
        }
      `}</style>

      {/* Boxless Header */}
      <div className="text-center space-y-0.5 shrink-0">
        <div className="text-xs md:text-sm font-mono font-black text-[#F6C76A] uppercase tracking-widest">
          🪜 KRAMPUS AMIDAKUJI · บันไดผี 6 เส้น
        </div>
        <h3 className="font-manor-display text-2xl md:text-4xl font-bold text-[#FFF6EA]">
          {isRevealed
            ? traceDone
              ? 'เปิดเส้นทางชะตาครบทุกทีม!'
              : 'กำลังวิ่งตามเส้นทางชะตา...'
            : 'ทีมลานประหารเลือกเส้นซ้าย (#1–#6) · ทีมรอด/ผี วางสะพานขวาง!'}
        </h3>
      </div>

      {/* Ornate Wrought-Iron & Brushed-Brass Gothic Architectural Archway */}
      <div className="relative flex-1 min-h-0 max-h-[calc(100vh-195px)] w-full max-w-[1680px] mx-auto rounded-[32px] border-[3px] border-[#C89D54]/70 bg-gradient-to-b from-[#1A0E15]/85 via-[#120A0F]/90 to-[#1B0D14]/85 shadow-[inset_0_0_60px_rgba(0,0,0,0.9),0_18px_50px_rgba(0,0,0,0.85)] px-4 md:px-6 py-4 overflow-hidden">
        {/* Corner Lanterns */}
        <span aria-hidden="true" className="absolute top-2 left-3 text-xl drop-shadow-[0_0_12px_rgba(246,199,106,0.9)]">
          🏮
        </span>
        <span aria-hidden="true" className="absolute top-2 right-3 text-xl drop-shadow-[0_0_12px_rgba(246,199,106,0.9)]">
          🏮
        </span>
        <span aria-hidden="true" className="absolute bottom-2 left-3 text-xl drop-shadow-[0_0_12px_rgba(246,199,106,0.9)]">
          🏮
        </span>
        <span aria-hidden="true" className="absolute bottom-2 right-3 text-xl drop-shadow-[0_0_12px_rgba(246,199,106,0.9)]">
          🏮
        </span>

        {/* 6-Track Full-Height Grid */}
        <div className="relative w-full h-full grid grid-cols-[190px_1fr_175px] md:grid-cols-[240px_1fr_205px] gap-3 items-stretch">
          {/* LEFT START GATES (#1-#6) + OVERSIZED TEAM MASCOTS (76px-92px) */}
          <div className="relative w-full h-full">
            {[1, 2, 3, 4, 5, 6].map((lane, idx) => {
              const pickedTeams = picksByLane[lane] || [];
              return (
                <div
                  key={lane}
                  className="absolute left-0 right-0 -translate-y-1/2 flex items-center justify-end gap-2.5 pr-1"
                  style={{ top: `${TRACK_Y_PCT[idx]}%` }}
                >
                  {/* Oversized Mascot Tokens + Crisp Team Pill */}
                  <div className="flex items-center -space-x-4">
                    {pickedTeams.map((tid) => {
                      const tColor = TEAM_COLORS[tid] || '#F6C76A';
                      return (
                        <div key={tid} className="relative flex flex-col items-center">
                          <div
                            className="w-[72px] h-[72px] md:w-[86px] md:h-[86px] rounded-full bg-[#1C1118]/95 border-[3px] flex items-center justify-center overflow-hidden shadow-xl"
                            style={{
                              borderColor: tColor,
                              boxShadow: `0 0 22px ${tColor}`,
                            }}
                          >
                            <img
                              src={getTeamCharSrc(teams[tid], tid)}
                              alt={getDisplayTeamLabel(teams[tid], tid)}
                              className="w-full h-full object-contain scale-110"
                            />
                          </div>
                          <span
                            className="-mt-2.5 px-2 py-0.5 rounded-full text-[11px] font-black text-white border border-white/40 shadow"
                            style={{ backgroundColor: tColor }}
                          >
                            {getDisplayTeamLabel(teams[tid], tid)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Glowing Brass Gate Crest */}
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-gradient-to-br from-[#3A2315] to-[#1A0F12] border-2 border-[#F6C76A] flex items-center justify-center font-mono font-black text-2xl md:text-3xl text-[#FDE68A] shadow-[0_0_16px_rgba(246,199,106,0.4)] shrink-0">
                    #{lane}
                  </div>
                </div>
              );
            })}
          </div>

          {/* CENTER CANVAS: 6 Horizontal Tracks x 8 Dense Columns */}
          <div className="relative w-full h-full">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
              {/* 6 Horizontal Golden-Brass Tracks */}
              {[1, 2, 3, 4, 5, 6].map((lane, idx) => {
                const y = TRACK_Y_PCT[idx];
                return (
                  <line
                    key={`h-${lane}`}
                    x1={1}
                    y1={y}
                    x2={99}
                    y2={y}
                    stroke="#C89D54"
                    strokeWidth="1.1"
                    strokeOpacity="0.8"
                  />
                );
              })}

              {/* Vertical Bridges: Pre-built Antique Brass vs Spectator Neon Violet Lightning */}
              {isRevealed &&
                allRungs.map((r, idx) => {
                  const x = colToX(r.row);
                  const y1 = TRACK_Y_PCT[r.gap];
                  const y2 = TRACK_Y_PCT[r.gap + 1];
                  const isPlayerBridge = Boolean(r.placedBy);
                  const strokeColor = isPlayerBridge ? '#C084FC' : '#D4AF37';
                  return (
                    <g key={`vr-${idx}`}>
                      {isPlayerBridge && (
                        <line
                          x1={x}
                          y1={y1}
                          x2={x}
                          y2={y2}
                          stroke="#38BDF8"
                          strokeWidth="2.4"
                          strokeOpacity="0.45"
                          strokeLinecap="round"
                        />
                      )}
                      <line
                        x1={x}
                        y1={y1}
                        x2={x}
                        y2={y2}
                        stroke={strokeColor}
                        strokeWidth={isPlayerBridge ? '1.6' : '0.95'}
                        strokeLinecap="round"
                      />
                      <circle
                        cx={x}
                        cy={y1}
                        r={isPlayerBridge ? '1.35' : '0.95'}
                        fill={isPlayerBridge ? '#38BDF8' : '#F6C76A'}
                      />
                      <circle
                        cx={x}
                        cy={y2}
                        r={isPlayerBridge ? '1.35' : '0.95'}
                        fill={isPlayerBridge ? '#38BDF8' : '#F6C76A'}
                      />
                    </g>
                  );
                })}

              {/* Animated Segment-by-Segment Glowing Comet Trails */}
              {isRevealed &&
                teamTraces.map(({ tid, pts, d }) => {
                  const color = TEAM_COLORS[tid] || '#F6C76A';
                  const interp = interpolatePolyline(pts, traceProgress);
                  return (
                    <g key={`hpath-${tid}`}>
                      <path
                        d={d}
                        fill="none"
                        stroke={color}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={interp.totalLength}
                        strokeDashoffset={Math.max(0, interp.totalLength - interp.drawnLength)}
                        style={{ filter: `drop-shadow(0 0 8px ${color})` }}
                      />
                      <circle
                        cx={interp.x}
                        cy={interp.y}
                        r="2.4"
                        fill="#FFF6EA"
                        style={{ filter: `drop-shadow(0 0 10px ${color})` }}
                      />
                    </g>
                  );
                })}
            </svg>

            {/* Animated Large Mascot Token (68px-78px) Riding Each Comet Tip */}
            {isRevealed &&
              teamTraces.map(({ tid, pts }) => {
                const interp = interpolatePolyline(pts, traceProgress);
                const tColor = TEAM_COLORS[tid] || '#F6C76A';
                return (
                  <div
                    key={`rider-${tid}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-[66px] h-[66px] md:w-[76px] md:h-[76px] rounded-full border-[3px] bg-[#160D12]/95 overflow-hidden"
                    style={{
                      left: `${interp.x}%`,
                      top: `${interp.y}%`,
                      borderColor: tColor,
                      boxShadow: `0 0 24px ${tColor}`,
                    }}
                  >
                    <img
                      src={getTeamCharSrc(teams[tid], tid)}
                      alt=""
                      className="w-full h-full object-contain scale-110"
                    />
                  </div>
                );
              })}

            {/* Directional Chevron Pulses + Fog of War during Input Phase */}
            {!isRevealed && (
              <>
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={`chev-${idx}`}
                    aria-hidden="true"
                    className="am-chevron-glide pointer-events-none absolute inset-x-0 -translate-y-1/2 flex justify-around text-lg font-black text-[#F6C76A]/65"
                    style={{ top: `${TRACK_Y_PCT[idx]}%` }}
                  >
                    <span>› › ›</span>
                    <span>› › ›</span>
                    <span>› › ›</span>
                  </div>
                ))}
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-r from-transparent via-[#180E16]/90 to-transparent pointer-events-none">
                  <div className="text-5xl mb-1 animate-pulse">🌫️</div>
                  <div className="text-xl md:text-3xl font-black text-[#F6C76A]">
                    หมอกบังสะพานอยู่ ({allRungs.length} สะพาน)!
                  </div>
                  <div className="text-sm md:text-lg font-bold text-[#F3E8D2]/90 mt-1">
                    ทีมนอกลานวางสะพานป่วนไปแล้ว{' '}
                    <span className="text-purple-300 font-black">
                      ⚡ {Object.keys(amidakuji.teamRungs || {}).length} อัน
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* RIGHT DESTINATION SHRINES (#1-#6) */}
          <div className="relative w-full h-full">
            {amidakuji.outcomes.map((out, idx) => {
              const meta = OUTCOME_META[out] || OUTCOME_META.EXECUTE;
              const arrivals = finishedEndLanes.get(idx + 1) || [];
              const hasArrival = arrivals.length > 0;
              return (
                <div
                  key={idx}
                  className={`absolute left-0 right-0 -translate-y-1/2 pl-2 flex items-center gap-2.5 font-black transition-all duration-300 ${
                    meta.textCls
                  } ${meta.glow} ${hasArrival ? 'scale-110' : ''}`}
                  style={{ top: `${TRACK_Y_PCT[idx]}%` }}
                >
                  <span className="text-4xl md:text-5xl leading-none shrink-0">{meta.icon}</span>
                  <span className="text-xl md:text-2xl whitespace-nowrap">{meta.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
