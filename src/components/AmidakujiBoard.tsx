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
 * Dark Gothic Storybook 6-Lane Amidakuji Board with fogged input phase
 * and animated SVG path tracing on reveal.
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

  const laneToX = (lane: number) => ((lane - 0.5) / AMIDAKUJI_LANES) * 100;
  const rowToY = (row: number) => 12 + ((row + 0.5) / AMIDAKUJI_ROWS) * 76;

  return (
    <div className="flex-1 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-5 md:p-6 flex flex-col justify-between gap-3 shadow-2xl">
      <div className="text-center space-y-1">
        <div className="inline-block px-4 py-1 rounded-full bg-[#4A0E17] border border-[#C89D54] text-[#F6C76A] font-mono text-xs font-black uppercase tracking-wider">
          🪜 KRAMPUS AMIDAKUJI • บันไดสุ่มชะตา 6 ช่อง
        </div>
        <h3 className="font-manor-display text-2xl md:text-3xl font-bold text-[#FFF6EA]">
          {isRevealed
            ? 'เปิดหมอก! เส้นทางชะตาของแต่ละทีม!'
            : 'ทีมบนลานประหารเลือกช่องบน • ทีมรอด/ผี วางสะพานขวาง!'}
        </h3>
      </div>

      {/* Top Lane Crests (1-6) */}
      <div className="grid grid-cols-6 gap-2">
        {[1, 2, 3, 4, 5, 6].map((lane) => {
          const pickedTeams = picksByLane[lane] || [];
          return (
            <div
              key={lane}
              className="rounded-xl bg-[#2B1B24] border-2 border-[#C89D54] p-2 text-center flex flex-col items-center gap-1"
            >
              <span className="font-mono font-black text-sm md:text-base text-[#F6C76A]">
                ช่อง {lane}
              </span>
              {pickedTeams.length > 0 ? (
                <div className="flex flex-wrap justify-center gap-1">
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
                <span className="text-[10px] text-[#CDBFB0]/60">ว่าง</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Middle 6-Lane Ladder SVG (Fogged during input, Animated on Reveal) */}
      <div className="relative flex-1 min-h-[210px] rounded-2xl bg-[#120D0D]/90 border-2 border-[#C89D54]/50 overflow-hidden">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
          {/* 6 Vertical Poles */}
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
                strokeOpacity="0.65"
              />
            );
          })}

          {/* Horizontal Rungs (visible on reveal) */}
          {isRevealed &&
            allRungs.map((r, idx) => {
              const x1 = laneToX(r.gap + 1);
              const x2 = laneToX(r.gap + 2);
              const y = rowToY(r.row);
              const isPlayerPlaced = Boolean(r.placedBy);
              return (
                <line
                  key={`r-${idx}`}
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={y}
                  stroke={isPlayerPlaced && r.placedBy ? TEAM_COLORS[r.placedBy] : '#F6C76A'}
                  strokeWidth={isPlayerPlaced ? '1.6' : '1.2'}
                  strokeLinecap="round"
                />
              );
            })}

          {/* Animated Glowing Paths for each picked team */}
          {isRevealed &&
            Object.entries(amidakuji.lanePicks || {}).map(([tid, lane]) => {
              if (typeof lane !== 'number') return null;
              const traced = traceAmidakujiPath(lane, allRungs, amidakuji.outcomes);
              const points = traced.waypoints.map((p) => `${p.x},${p.y}`).join(' ');
              const color = TEAM_COLORS[tid as TeamId] || '#F6C76A';
              return (
                <polyline
                  key={`path-${tid}`}
                  points={points}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="400"
                  strokeDashoffset={drawProgress ? '0' : '400'}
                  style={{
                    transition: 'stroke-dashoffset 1.8s ease-in-out',
                    filter: `drop-shadow(0 0 3px ${color})`,
                  }}
                />
              );
            })}
        </svg>

        {/* Mist Shroud during Input Phase */}
        {!isRevealed && (
          <div className="absolute inset-0 bg-[#120D0D]/80 backdrop-blur-md flex flex-col items-center justify-center text-center p-4">
            <div className="text-4xl mb-1 animate-pulse">🌫️</div>
            <div className="text-base md:text-xl font-black text-[#F6C76A]">
              สายหมอกปกคลุมสะพานขวาง!
            </div>
            <div className="text-xs md:text-sm font-bold text-[#F3E8D2]/80 mt-0.5">
              สะพานที่ผู้เล่นวาง: {Object.keys(amidakuji.teamRungs || {}).length} สะพาน
            </div>
          </div>
        )}
      </div>

      {/* Bottom 6 Outcome Plaques */}
      <div className="grid grid-cols-6 gap-2">
        {amidakuji.outcomes.map((out, idx) => {
          const meta = OUTCOME_META[out];
          return (
            <div
              key={idx}
              className={`rounded-xl border-2 p-2 text-center ${meta.cls}`}
            >
              <div className="text-lg leading-none">{meta.icon}</div>
              <div className="text-[11px] md:text-xs font-black mt-1">{meta.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
