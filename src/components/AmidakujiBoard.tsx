import React, { useEffect, useState } from 'react';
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
  EXECUTE: { icon: '💀', label: '-1 ❤️', cls: 'bg-[#4A0E17] border-red-400 text-red-200' },
  SAFE_150: { icon: '🕯️', label: 'รอด +150 ฿', cls: 'bg-emerald-950 border-emerald-400 text-emerald-200' },
  JACKPOT_300: { icon: '👑', label: 'รอด +300 ฿', cls: 'bg-amber-950 border-[#F6C76A] text-[#F6C76A]' },
} as const;

/**
 * Horizontal Left-to-Right 6-Track Amidakuji Board tailored for 16:9 /display (Zero Overflow).
 * - Left column: 6 start tracks (1..6)
 * - Center canvas: 6 horizontal tracks x 5 vertical bridge columns
 * - Right column: 6 shuffled outcomes (3x EXECUTE, 2x SAFE_150, 1x JACKPOT_300)
 */
export const AmidakujiBoard: React.FC<AmidakujiBoardProps> = ({
  amidakuji,
  isRevealed,
  teams,
}) => {
  const [drawProgress, setDrawProgress] = useState(false);

  useEffect(() => {
    if (isRevealed) {
      const t = window.setTimeout(() => setDrawProgress(true), 80);
      return () => window.clearTimeout(t);
    }
    setDrawProgress(false);
  }, [isRevealed]);

  const allRungs = getCombinedAmidakujiRungs(amidakuji.rungs, amidakuji.teamRungs);
  const picksByLane: Record<number, TeamId[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const [tid, lane] of Object.entries(amidakuji.lanePicks || {})) {
    if (typeof lane === 'number' && picksByLane[lane]) {
      picksByLane[lane].push(tid as TeamId);
    }
  }

  const trackToY = (lane: number) => ((lane - 0.5) / AMIDAKUJI_LANES) * 100;
  const colToX = (row: number) => 12 + ((row + 0.5) / AMIDAKUJI_ROWS) * 76;

  return (
    <div className="flex-1 min-h-0 w-full max-w-full flex flex-col justify-between gap-3 px-2 py-1 overflow-hidden">
      <div className="text-center space-y-1 shrink-0">
        <div className="text-xs md:text-sm font-mono font-black text-[#F6C76A] uppercase tracking-wider">
          🪜 KRAMPUS AMIDAKUJI • บันไดผี 6 เส้น (แนวนอน)
        </div>
        <h3 className="font-manor-display text-2xl md:text-3xl font-bold text-[#FFF6EA]">
          {isRevealed
            ? 'เปิดหมอก! เส้นทางชะตาวิ่งจากซ้ายไปขวา!'
            : 'ทีมบนลานประหารเลือกเส้นซ้าย (1–6) • ทีมรอด/ผี วางสะพานเชื่อมแนวตั้ง!'}
        </h3>
      </div>

      {/* Horizontal 3-Column Stage: Left Crests -> Center 6x5 Ladder -> Right Outcomes */}
      <div className="flex-1 min-h-[260px] w-full grid grid-cols-[120px_1fr_140px] md:grid-cols-[150px_1fr_170px] gap-3 items-stretch">
        {/* LEFT COLUMN: 6 Start Crests (1-6 stacked vertically) */}
        <div className="grid grid-rows-6 gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((lane) => {
            const pickedTeams = picksByLane[lane] || [];
            return (
              <div
                key={lane}
                className="rounded-xl bg-[#2B1B24]/90 border border-[#C89D54]/70 px-2.5 py-1 flex items-center justify-between gap-1.5"
              >
                <span className="font-mono font-black text-sm md:text-base text-[#F6C76A]">
                  #{lane}
                </span>
                {pickedTeams.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {pickedTeams.map((tid) => (
                      <span
                        key={tid}
                        className="px-1.5 py-0.5 rounded bg-[#120D0D] border text-[11px] font-black text-white"
                        style={{ borderColor: TEAM_COLORS[tid] }}
                      >
                        T{teams[tid]?.number}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-[10px] text-[#CDBFB0]/50">ว่าง</span>
                )}
              </div>
            );
          })}
        </div>

        {/* CENTER CANVAS: 6 Horizontal Tracks x 5 Vertical Bridge Columns */}
        <div className="relative rounded-2xl bg-[#120D0D]/85 border border-[#C89D54]/45 overflow-hidden">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
            {/* 6 Horizontal Tracks (Left to Right) */}
            {[1, 2, 3, 4, 5, 6].map((lane) => {
              const y = trackToY(lane);
              return (
                <line
                  key={`h-${lane}`}
                  x1={2}
                  y1={y}
                  x2={98}
                  y2={y}
                  stroke="#C89D54"
                  strokeWidth="0.9"
                  strokeOpacity="0.65"
                />
              );
            })}

            {/* Vertical Bridges (Hidden behind fog during input, visible on reveal) */}
            {isRevealed &&
              allRungs.map((r, idx) => {
                const x = colToX(r.row);
                const y1 = trackToY(r.gap + 1);
                const y2 = trackToY(r.gap + 2);
                const strokeColor = r.placedBy ? TEAM_COLORS[r.placedBy] : '#F3E8D2';
                return (
                  <g key={`vr-${idx}`}>
                    <line
                      x1={x}
                      y1={y1}
                      x2={x}
                      y2={y2}
                      stroke={strokeColor}
                      strokeWidth={r.placedBy ? '1.3' : '0.9'}
                      strokeLinecap="round"
                    />
                    <circle cx={x} cy={y1} r="0.95" fill={strokeColor} />
                    <circle cx={x} cy={y2} r="0.95" fill={strokeColor} />
                  </g>
                );
              })}

            {/* Animated Glowing Left-to-Right Team Paths on Reveal */}
            {isRevealed &&
              Object.entries(amidakuji.lanePicks || {}).map(([tid, startLane]) => {
                if (typeof startLane !== 'number') return null;
                const traced = traceAmidakujiPath(startLane, allRungs, amidakuji.outcomes);
                // Swap (x, y) -> (y, x) to race Left-to-Right along horizontal tracks
                const d = traced.waypoints
                  .map((wp, idx) => `${idx === 0 ? 'M' : 'L'} ${wp.y.toFixed(2)} ${wp.x.toFixed(2)}`)
                  .join(' ');
                const color = TEAM_COLORS[tid as TeamId] || '#F6C76A';
                return (
                  <path
                    key={`hpath-${tid}`}
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      strokeDasharray: 400,
                      strokeDashoffset: drawProgress ? 0 : 400,
                      transition: 'stroke-dashoffset 1.3s ease-in-out',
                      filter: `drop-shadow(0 0 4px ${color})`,
                    }}
                  />
                );
              })}
          </svg>

          {/* Fog of War Overlay during Input Phase */}
          {!isRevealed && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-r from-[#120D0D]/80 via-[#2B1B24]/92 to-[#120D0D]/80 backdrop-blur-[2px] pointer-events-none">
              <div className="text-4xl mb-1 animate-pulse">🌫️</div>
              <div className="text-base md:text-lg font-black text-[#F6C76A]">
                หมอกบังสะพานอยู่! (ซ่อนสะพานจากทีมลานประหาร)
              </div>
              <div className="text-xs font-bold text-[#F3E8D2]/85 mt-0.5">
                ทีมรอด/ผี วางสะพานไปแล้ว {Object.keys(amidakuji.teamRungs || {}).length} อัน
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: 6 Shuffled Outcomes */}
        <div className="grid grid-rows-6 gap-1.5">
          {amidakuji.outcomes.map((out, idx) => {
            const meta = OUTCOME_META[out] || OUTCOME_META.EXECUTE;
            return (
              <div
                key={idx}
                className={`rounded-xl border px-2.5 py-1 flex items-center justify-center gap-1.5 text-center font-black ${meta.cls}`}
              >
                <span className="text-base md:text-lg leading-none">{meta.icon}</span>
                <span className="text-xs md:text-sm whitespace-nowrap">{meta.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
