import React, { useEffect, useMemo, useState } from 'react';
import {
  AMIDAKUJI_LANES,
  AMIDAKUJI_ROWS,
  getCombinedAmidakujiRungs,
  traceAmidakujiPath,
} from '../logic/amidakuji';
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
  EXECUTE: { icon: '💀', label: '-1 ❤️', textCls: 'text-rose-300' },
  SAFE_150: { icon: '🕯️', label: '+150 ฿', textCls: 'text-emerald-300' },
  JACKPOT_300: { icon: '👑', label: '+300 ฿', textCls: 'text-[#F6C76A]' },
} as const;

const TRACK_Y_PCT = [8, 25, 42, 58, 75, 92];
const REVEAL_DURATION_MS = 3000;

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function toBoardCoords(wp: { x: number; y: number }): { x: number; y: number } {
  // Original waypoints: wp.x in [8.33..91.67] (lane 1..6), wp.y in [4..96] (col)
  // Map lane 1..6 cleanly into y = 8..92, and col into x = 4..96
  const laneApprox = ((wp.x / 100) * AMIDAKUJI_LANES) + 0.5;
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
 * Boxless 16:9 Horizontal 6-Track Amidakuji Board with Animated Path-Tracing Reveal.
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

  const colToX = (row: number) => 12 + ((row + 0.5) / AMIDAKUJI_ROWS) * 76;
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
            : 'ทีมลานประหารเลือกเลขซ้าย (1–6) · ทีมรอด/ผี วางสะพานขวาง!'}
        </h3>
      </div>

      {/* Boxless 6-Track Full-Height Stage (~70vh inside 16:9) */}
      <div className="relative flex-1 min-h-0 w-full max-w-6xl mx-auto grid grid-cols-[120px_1fr_140px] md:grid-cols-[150px_1fr_160px] gap-2 items-stretch">
        {/* LEFT EDGE: Unboxed Start Crests + Team Mascot Heads */}
        <div className="relative w-full h-full">
          {[1, 2, 3, 4, 5, 6].map((lane, idx) => {
            const pickedTeams = picksByLane[lane] || [];
            return (
              <div
                key={lane}
                className="absolute left-0 right-0 -translate-y-1/2 flex items-center justify-end gap-2 pr-2"
                style={{ top: `${TRACK_Y_PCT[idx]}%` }}
              >
                <div className="flex items-center -space-x-2">
                  {pickedTeams.map((tid) => (
                    <img
                      key={tid}
                      src={getTeamCharSrc(teams[tid], tid)}
                      alt={teams[tid]?.name || tid}
                      className="h-9 w-9 md:h-11 md:w-11 object-contain drop-shadow-[0_0_10px_rgba(246,199,106,0.8)]"
                    />
                  ))}
                </div>
                <span className="font-mono font-black text-xl md:text-2xl text-[#F6C76A]">
                  #{lane}
                </span>
              </div>
            );
          })}
        </div>

        {/* CENTER CANVAS: 6 Horizontal Tracks (y=8%..92%) x 5 Bridge Columns */}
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
                  strokeWidth="0.95"
                  strokeOpacity="0.7"
                />
              );
            })}

            {/* Vertical Bridges (Hidden behind fog during input, visible on reveal) */}
            {isRevealed &&
              allRungs.map((r, idx) => {
                const x = colToX(r.row);
                const y1 = TRACK_Y_PCT[r.gap];
                const y2 = TRACK_Y_PCT[r.gap + 1];
                const strokeColor = r.placedBy ? TEAM_COLORS[r.placedBy] : '#F3E8D2';
                return (
                  <g key={`vr-${idx}`}>
                    <line
                      x1={x}
                      y1={y1}
                      x2={x}
                      y2={y2}
                      stroke={strokeColor}
                      strokeWidth={r.placedBy ? '1.4' : '1.0'}
                      strokeLinecap="round"
                    />
                    <circle cx={x} cy={y1} r="1.1" fill={strokeColor} />
                    <circle cx={x} cy={y2} r="1.1" fill={strokeColor} />
                  </g>
                );
              })}

            {/* Animated Segment-by-Segment Glowing Trails */}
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
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={interp.totalLength}
                      strokeDashoffset={Math.max(0, interp.totalLength - interp.drawnLength)}
                      style={{ filter: `drop-shadow(0 0 6px ${color})` }}
                    />
                    {/* Leading Comet Spark */}
                    <circle
                      cx={interp.x}
                      cy={interp.y}
                      r="2.1"
                      fill="#FFF6EA"
                      style={{ filter: `drop-shadow(0 0 8px ${color})` }}
                    />
                  </g>
                );
              })}
          </svg>

          {/* Animated Mini Mascot Heads Riding Each Comet Spark */}
          {isRevealed &&
            teamTraces.map(({ tid, pts }) => {
              const interp = interpolatePolyline(pts, traceProgress);
              return (
                <img
                  key={`rider-${tid}`}
                  src={getTeamCharSrc(teams[tid], tid)}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-9 w-9 md:h-11 md:w-11 object-contain"
                  style={{
                    left: `${interp.x}%`,
                    top: `${interp.y}%`,
                    filter: `drop-shadow(0 0 10px ${TEAM_COLORS[tid]})`,
                  }}
                />
              );
            })}

          {/* Fog of War Overlay during Input Phase */}
          {!isRevealed && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-r from-transparent via-[#1C1018]/90 to-transparent pointer-events-none">
              <div className="text-4xl mb-1 animate-pulse">🌫️</div>
              <div className="text-lg md:text-2xl font-black text-[#F6C76A]">
                หมอกบังสะพานอยู่!
              </div>
              <div className="text-sm font-bold text-[#F3E8D2]/85 mt-0.5">
                วางสะพานไปแล้ว {Object.keys(amidakuji.teamRungs || {}).length} อัน
              </div>
            </div>
          )}
        </div>

        {/* RIGHT EDGE: Unboxed Outcome Emblems + Destination Burst */}
        <div className="relative w-full h-full">
          {amidakuji.outcomes.map((out, idx) => {
            const meta = OUTCOME_META[out] || OUTCOME_META.EXECUTE;
            const arrivals = finishedEndLanes.get(idx + 1) || [];
            const hasArrival = arrivals.length > 0;
            return (
              <div
                key={idx}
                className={`absolute left-0 right-0 -translate-y-1/2 pl-2 flex items-center gap-2 font-black transition-all duration-300 ${
                  meta.textCls
                } ${
                  hasArrival
                    ? out === 'EXECUTE'
                      ? 'scale-110 animate-pulse drop-shadow-[0_0_16px_rgba(239,68,68,0.95)]'
                      : 'scale-110 drop-shadow-[0_0_18px_rgba(246,199,106,0.95)]'
                    : ''
                }`}
                style={{ top: `${TRACK_Y_PCT[idx]}%` }}
              >
                <span className="text-xl md:text-2xl leading-none">{meta.icon}</span>
                <span className="text-base md:text-xl whitespace-nowrap">{meta.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
