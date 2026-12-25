import React, { useEffect, useMemo, useState } from 'react';
import {
  AMIDAKUJI_LANES,
  AMIDAKUJI_ROWS,
  getCombinedAmidakujiRungs,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { AmidakujiState, Team, TeamId } from '../types/game';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { LADDER_WALK_MS } from '../logic/gallowsShow';
import { ELF_SAVED_HEART, MinigameHeader } from './display/gallowsArt';
import { CandleIcon, CrownIcon, SkullIcon } from './display/gallowsIcons';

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
    icon: <SkullIcon />,
    label: 'เสียหัวใจ',
    summary: 'เจอกะโหลก เสียหัวใจ 1 ดวง',
    className: 'is-skull',
  },
  SAFE_150: {
    icon: <CandleIcon />,
    label: 'ได้ 150 ฿',
    summary: 'เจอเทียน ได้ 150 ฿',
    className: 'is-candle',
  },
  JACKPOT_300: {
    icon: <CrownIcon />,
    label: 'ได้ 300 ฿',
    summary: 'เจอมงกุฎ ได้ 300 ฿',
    className: 'is-crown',
  },
} as const;

const LANES = [1, 2, 3, 4, 5, 6];
/** The board is drawn 88 x 25 units, so lines keep the same thickness both ways. */
const BOARD_W = 88;
const BOARD_H = 25;
const toBoard = (p: { x: number; y: number }) => ({ x: p.x * (BOARD_W / 100), y: p.y * (BOARD_H / 100) });

function laneToX(lane: number): number {
  return ((lane - 0.5) / AMIDAKUJI_LANES) * 100;
}

function rowToY(row: number): number {
  return 12 + ((row + 0.5) / AMIDAKUJI_ROWS) * 76;
}

/** The part of a path walked so far; its last point is where the team stands. */
function walkPath(
  pts: Array<{ x: number; y: number }>,
  progress: number
): Array<{ x: number; y: number }> {
  const lengths = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  let left = progress * lengths.reduce((sum, len) => sum + len, 0);
  const walked = pts.slice(0, 1);
  for (let i = 0; i < lengths.length; i++) {
    const t = lengths[i] > 0 ? Math.min(1, left / lengths[i]) : 1;
    walked.push({
      x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
      y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
    });
    if (t < 1) break;
    left -= lengths[i];
  }
  return walked;
}

/** Six ropes from top to bottom with hidden bridges. The admin opens the summary by hand. */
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
      const p = Math.min(1, elapsed / LADDER_WALK_MS);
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

  const isTraceDone = isRevealed && traceProgress >= 1;

  const traces = useMemo(
    () =>
      (Object.entries(amidakuji.lanePicks || {}) as Array<[TeamId, number | undefined]>)
        .filter(([, lane]) => typeof lane === 'number')
        .map(([tid, lane]) => {
          const traced = traceAmidakujiPath(lane as number, allRungs, amidakuji.outcomes);
          return { ...traced, tid, waypoints: traced.waypoints.map(toBoard) };
        }),
    [amidakuji.lanePicks, amidakuji.outcomes, allRungs]
  );

  if (isRevealed && amidakuji.showSummary) {
    return (
      <>
        <MinigameHeader title="บันไดผี 6 เส้น" line="ใครเจออะไรบ้างน้า~" />
        <ul className="gl-found">
          {TEAM_ORDER.map((tid) => {
            const trace = traces.find((tr) => tr.tid === tid);
            const placedRung = amidakuji.teamRungs?.[tid];
            const meta = trace && OUTCOME_META[trace.outcome];
            return (
              <li key={tid}>
                <img src={getTeamCharSrc(teams?.[tid], tid)} alt="" />
                <div>
                  <strong>{getDisplayTeamLabel(teams?.[tid])}</strong>
                  <span>
                    {trace
                      ? `เริ่มเส้น ${trace.startLane} ไปโผล่เส้น ${trace.endLane}`
                      : placedRung
                        ? `วางสะพานเชื่อมเส้น ${placedRung.gap + 1} กับ ${placedRung.gap + 2}`
                        : 'ไม่ได้ลงลาน'}
                  </span>
                </div>
                <b className={meta?.className}>
                  {meta?.icon}
                  <span>
                    {!meta
                      ? 'รอบนี้รอดตัวไป'
                      : tid === elfBlockedTeamId
                        ? ELF_SAVED_HEART
                        : meta.summary}
                  </span>
                </b>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  const placedCount = Object.keys(amidakuji.teamRungs || {}).length;
  return (
    <>
      <MinigameHeader
        title="บันไดผี 6 เส้น"
        line={
          !isRevealed
            ? 'เลือกเส้นให้ดี ทางลงมันไม่ตรงหรอกนะ~'
            : isTraceDone
              ? 'ถึงปลายทางกันหมดแล้ว~'
              : 'จะไปโผล่ตรงไหนน้า...'
        }
      />
      <div className="gl-paths">
        <div className="gl-lanes">
          {LANES.map((lane) => (
            <div key={lane}>
              {traces
                .filter((tr) => tr.startLane === lane)
                .map(({ tid }) => (
                  <figure key={tid}>
                    <img src={getTeamCharSrc(teams?.[tid], tid)} alt="" />
                    <figcaption style={{ background: TEAM_COLORS[tid] }}>
                      {getDisplayTeamLabel(teams?.[tid])}
                    </figcaption>
                  </figure>
                ))}
              <b>{lane}</b>
            </div>
          ))}
        </div>

        <div className="gl-ropes">
          <svg viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} aria-hidden="true">
            <g stroke="#8d7352" strokeWidth="0.55">
              {LANES.map((lane) => {
                const { x } = toBoard({ x: laneToX(lane), y: 0 });
                return <line key={lane} x1={x} y1={0} x2={x} y2={BOARD_H} />;
              })}
            </g>
            {isRevealed &&
              allRungs.map((r) => {
                const from = toBoard({ x: laneToX(r.gap + 1), y: rowToY(r.row) });
                const to = toBoard({ x: laneToX(r.gap + 2), y: rowToY(r.row) });
                return (
                  <line
                    key={`${r.row}-${r.gap}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={r.placedBy ? '#c79bf0' : '#8d7352'}
                    strokeWidth={r.placedBy ? 0.8 : 0.55}
                  />
                );
              })}
            {isRevealed &&
              traces.map(({ tid, waypoints }) => (
                <polyline
                  key={tid}
                  points={walkPath(waypoints, traceProgress)
                    .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
                    .join(' ')}
                  fill="none"
                  stroke={TEAM_COLORS[tid]}
                  strokeWidth="0.85"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
          </svg>
          {isRevealed ? (
            traces.map(({ tid, waypoints }) => {
              const spot = walkPath(waypoints, traceProgress).slice(-1)[0];
              return (
                <i
                  key={tid}
                  style={{
                    left: `${(spot.x / BOARD_W) * 100}%`,
                    top: `${(spot.y / BOARD_H) * 100}%`,
                    borderColor: TEAM_COLORS[tid],
                  }}
                >
                  <img src={getTeamCharSrc(teams?.[tid], tid)} alt="" />
                </i>
              );
            })
          ) : (
            <div className="gl-fog">
              <strong>ข้าซ่อนสะพานไว้ {allRungs.length} อัน~</strong>
              <span>เพื่อนของพวกเจ้าวางเพิ่มไปแล้ว {placedCount} อัน</span>
            </div>
          )}
        </div>

        <div className="gl-ends">
          {amidakuji.outcomes.map((outcome, i) => {
            const meta = OUTCOME_META[outcome] || OUTCOME_META.EXECUTE;
            const isReached = isTraceDone && traces.some((tr) => tr.endLane === i + 1);
            return (
              <div key={i} className={`${meta.className} ${isReached ? 'is-reached' : ''}`}>
                {meta.icon}
                <span>{meta.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};
