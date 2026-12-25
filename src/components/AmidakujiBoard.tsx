import React, { useEffect, useMemo, useState } from 'react';
import {
  AMIDAKUJI_LANES,
  AMIDAKUJI_SPECTATOR_COLS,
  getAmidakujiX,
  getAmidakujiY,
  getCombinedAmidakujiRungs,
} from '../logic/amidakuji';
import {
  LADDER_BRIDGES_MS,
  getLadderSpot,
  type LadderShow,
  type LadderStop,
} from '../logic/gallowsShow';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { AmidakujiState, Team, TeamId } from '../types/game';
import { soundFX } from '../utils/sound';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { useBeats } from '../utils/useBeats';
import { RopeField } from './RopeField';
import { ELF_SAVED_HEART, MinigameHeader } from './display/gallowsArt';
import { CandleIcon, CrownIcon, SkullIcon } from './display/gallowsIcons';

interface AmidakujiBoardProps {
  amidakuji: AmidakujiState;
  isRevealed: boolean;
  /** The run over the ropes, once it is revealed. */
  show: LadderShow | null;
  teams: Record<TeamId, Team>;
  /** Its elf took the hit, so the skull cost this team nothing. */
  elfBlockedTeamId?: TeamId | null;
}

/** The same empty list every time, so the ropes are drawn only once. */
const NO_HOLES: never[] = [];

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

const LANES = Array.from({ length: AMIDAKUJI_LANES }, (_, i) => i + 1);
/** The board in stage units, so lines keep the same thickness both ways. */
const BOARD_W = 68;
const BOARD_H = 37.4;

/** Milliseconds since the show began, for every frame of it. Infinity once it is over. */
function useShowClock(show: LadderShow | null): number {
  const isRunning = useBeats(show?.key ?? null, show ? [show.resultMs] : []) === 0;
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!isRunning) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step() {
      setNow(performance.now() - start);
      frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      setNow(0);
    };
  }, [isRunning]);
  return isRunning ? now : Infinity;
}

/** A run is heard: feet on every bridge, falling into holes, and what waits at the end. */
function useLadderSounds(show: LadderShow | null, isRunning: boolean, friendCount: number) {
  useEffect(() => {
    if (!show || !isRunning) return;
    const cues: Array<[number, () => void]> = [];
    if (friendCount > 0) {
      cues.push([LADDER_BRIDGES_MS + 350, () => soundFX.play('slam-light')]);
    }
    show.runners.forEach(({ stops, outcome }, i) => {
      const rate = 1 + i * 0.09;
      stops.forEach((stop, k) => {
        const next = stops[k + 1];
        if (!next) {
          cues.push([
            stop.atMs,
            () => soundFX.play(outcome === 'EXECUTE' ? 'skull' : outcome === 'JACKPOT_300' ? 'miracle' : 'toy-good'),
          ]);
        } else if (next.isJump) {
          cues.push([stop.atMs, () => soundFX.play('hole-in', { rate })]);
          cues.push([next.atMs - 180, () => soundFX.play('hole-out', { rate })]);
        } else if (next.lane !== stop.lane) {
          cues.push([stop.atMs, () => soundFX.play('rope-turn', { rate })]);
        }
      });
    });
    const timers = cues.map(([at, play]) => window.setTimeout(play, at));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [show?.key, isRunning]);
}

const PRANK_FIRST_MS = 6000;
const PRANK_EVERY_MS = 10_000;
/** How far down the board he runs, one after the other, in %. */
const PRANK_TOPS = [28, 74, 50];

/** Every now and then Krampus runs across the ropes, and his smoke hides a part of them for a moment. */
const SmokePrank: React.FC = () => {
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (run > 0) soundFX.play('trick-snigger');
    const timer = window.setTimeout(() => setRun(run + 1), run === 0 ? PRANK_FIRST_MS : PRANK_EVERY_MS);
    return () => window.clearTimeout(timer);
  }, [run]);
  if (run === 0) return null;
  return (
    <div
      key={run}
      className="gl-prank"
      data-back={run % 2 === 0 || undefined}
      style={{ top: `${PRANK_TOPS[run % PRANK_TOPS.length]}%` }}
    >
      {[4, 20, 36, 52, 68, 84].map((x, i) => (
        <span key={x} style={{ left: `${x}%`, animationDelay: `${0.35 + i * 0.33}s` }} />
      ))}
      <img src={KRAMPUS_SPRITES.chase} alt="" />
    </div>
  );
};

/** The rope a runner has left behind, broken where it went through a hole. */
function getTrail(stops: LadderStop[], now: number, spot: { x: number; y: number; depth: number }): string {
  const passed = stops.filter((stop) => stop.atMs <= now);
  const points = passed.map(
    (p) => `${p.isJump ? 'M' : 'L'}${getAmidakujiX(p.row) * BOARD_W} ${getAmidakujiY(p.lane) * BOARD_H}`
  );
  const head = spot.depth > 0 ? '' : `L${spot.x * BOARD_W} ${spot.y * BOARD_H}`;
  return points.length > 0 ? `M${points.join('').slice(1)}${head}` : '';
}

/**
 * Eight ropes from left to right with everything Krampus hung on them in plain sight, but for the smoke he runs
 * through it; only the bridges the gangs added stay secret until the reveal. The admin opens the summary by hand.
 */
export const AmidakujiBoard: React.FC<AmidakujiBoardProps> = ({
  amidakuji,
  isRevealed,
  show,
  teams,
  elfBlockedTeamId,
}) => {
  const now = useShowClock(show);
  const isRunning = show !== null && now !== Infinity;
  const friends = useMemo(
    () => getCombinedAmidakujiRungs(amidakuji.rungs, amidakuji.teamRungs).slice(amidakuji.rungs.length),
    [amidakuji.rungs, amidakuji.teamRungs]
  );
  useLadderSounds(show, isRunning, friends.length);
  const holes = amidakuji.holes ?? NO_HOLES;
  const runners = show?.runners ?? [];

  if (isRevealed && amidakuji.showSummary) {
    return (
      <>
        <MinigameHeader title="บันไดผี 8 เส้น" line="ใครเจออะไรบ้างน้า~" />
        <ul className="gl-found">
          {TEAM_ORDER.map((tid) => {
            const trace = runners.find((r) => r.teamId === tid);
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
  const hasArrived = (stops: LadderStop[]) => isRevealed && now >= stops[stops.length - 1].atMs;
  return (
    <>
      <MinigameHeader
        title="บันไดผี 8 เส้น"
        line={
          !isRevealed
            ? 'ข้ามสะพาน ไต่โซ่ มุดหลุม ตามเส้นไขว้ ไล่ให้ทันล่ะ~'
            : isRunning
              ? 'จะไปโผล่ตรงไหนน้า...'
              : 'ถึงปลายทางกันหมดแล้ว~'
        }
      />
      {!isRevealed && (
        <p className="gl-secret">
          เพื่อนแอบวางสะพานเพิ่ม <b>{placedCount} อัน</b>
          <br />
          ตรงไหนข้าไม่บอกหรอก~
        </p>
      )}
      <div className="gl-paths">
        <div className="gl-lanes">
          {LANES.map((lane) => {
            const starters = TEAM_ORDER.filter((tid) => amidakuji.lanePicks?.[tid] === lane);
            return (
              <div key={lane} className={starters.length > 1 ? 'is-shared' : ''}>
                {starters.map((tid) => (
                  <figure key={tid}>
                    <img src={getTeamCharSrc(teams?.[tid], tid)} alt="" />
                    <figcaption style={{ background: TEAM_COLORS[tid] }}>
                      {getDisplayTeamLabel(teams?.[tid])}
                    </figcaption>
                  </figure>
                ))}
                <b>{lane}</b>
              </div>
            );
          })}
        </div>

        <div className="gl-ropes">
          {!isRevealed &&
            AMIDAKUJI_SPECTATOR_COLS.map((row, i) => (
              <em key={row} style={{ left: `${getAmidakujiX(row) * 100}%` }}>
                {['ต้นทาง', 'กลางทาง', 'ปลายทาง'][i]}
              </em>
            ))}
          <svg viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} aria-hidden="true">
            <RopeField
              width={BOARD_W}
              height={BOARD_H}
              size={0.74}
              rungs={amidakuji.rungs}
              holes={holes}
              friends={isRevealed ? friends : NO_HOLES}
            />
            {isRevealed &&
              runners.map(({ teamId, stops }) => (
                <path
                  key={teamId}
                  d={getTrail(stops, now, getLadderSpot(stops, now))}
                  fill="none"
                  stroke={TEAM_COLORS[teamId]}
                  strokeWidth="0.75"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
          </svg>
          {!isRevealed && <SmokePrank />}
          {isRevealed &&
            runners.map(({ teamId, stops }) => {
              const { x, y, depth } = getLadderSpot(stops, now);
              return (
                <i
                  key={teamId}
                  className={hasArrived(stops) || !isRunning ? '' : 'is-running'}
                  style={{
                    // Stops beside its end instead of behind it
                    left: `min(${x * 100}%, 100% - var(--u) * 2.1)`,
                    top: `${y * 100}%`,
                    borderColor: TEAM_COLORS[teamId],
                    scale: `${1 - depth}`,
                    rotate: `${depth * 300}deg`,
                  }}
                >
                  <img src={getTeamCharSrc(teams?.[teamId], teamId)} alt="" />
                </i>
              );
            })}
        </div>

        <div className="gl-ends">
          {amidakuji.outcomes.map((outcome, i) => {
            const meta = OUTCOME_META[outcome] || OUTCOME_META.EXECUTE;
            const isReached = runners.some((r) => r.endLane === i + 1 && hasArrived(r.stops));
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
