import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AMIDAKUJI_LANES,
  AMIDAKUJI_SPECTATOR_COLS,
  getAmidakujiX,
  getAmidakujiY,
  getCombinedAmidakujiRungs,
  getRopeOwner,
} from '../logic/amidakuji';
import {
  LADDER_BRIDGES_MS,
  getLadderSpot,
  getLadderSteps,
  isThrownBack,
  type LadderShow,
  type LadderStop,
} from '../logic/gallowsShow';
import {
  LADDER_BLOW_WARNING_MS,
  LADDER_PRANKS,
  LADDER_PRANK_MS,
  type LadderPrank,
} from '../logic/ladderPranks';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { AmidakujiRung, AmidakujiState, Team, TeamId } from '../types/game';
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
  /** When the clock runs out, or null while it stands still. */
  endsAt: number | null;
  /** When Krampus hits the board next. */
  blowAt: number | null;
  getNow: () => number;
}

/** The same empty list every time, so the ropes are drawn only once. */
const NOTHING: never[] = [];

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

/** Every character has feet of its own. */
const FEET: Record<TeamId, number> = { team1: 1, team2: 1.22, team3: 0.84, team4: 1.42 };

/** A walk is heard: feet on ropes, planks and chains, falls into holes, and what waits at the end. */
function useLadderSounds(show: LadderShow | null, isRunning: boolean, friendCount: number) {
  useEffect(() => {
    if (!show || !isRunning) return;
    const cues: Array<[number, () => void]> = [];
    if (friendCount > 0) {
      cues.push([LADDER_BRIDGES_MS + 350, () => soundFX.play('slam-light')]);
    }
    show.runners.forEach(({ teamId, stops, outcome }) => {
      getLadderSteps(stops).forEach(({ atMs, on }, i) => {
        const rate = FEET[teamId] * (i % 2 ? 1.07 : 0.97);
        cues.push([atMs, () => soundFX.play(`${on}-step`, { rate })]);
      });
      stops.forEach((stop, k) => {
        if (!stop.isJump) return;
        cues.push([stops[k - 1].atMs, () => soundFX.play('hole-in')]);
        cues.push([stop.atMs - 180, () => soundFX.play('hole-out')]);
        // Krampus laughs at whoever has to run a part again
        if (stop.row < stops[k - 1].row) cues.push([stop.atMs + 120, () => soundFX.play('trick-snigger')]);
      });
      cues.push([
        stops[stops.length - 1].atMs,
        () => soundFX.play(outcome === 'EXECUTE' ? 'skull' : outcome === 'JACKPOT_300' ? 'miracle' : 'toy-good'),
      ]);
    });
    const timers = cues.map(([at, play]) => window.setTimeout(play, at));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [show?.key, isRunning]);
}

const PRANK_SOUNDS: Record<LadderPrank, Parameters<typeof soundFX.play>[0]> = {
  smoke: 'trick-snigger',
  flip: 'trick-slide',
  dark: 'trick-tiptoe',
  sway: 'trick-gale',
  swarm: 'elf-giggle',
  steal: 'trick-chase',
  lies: 'trick-tada',
  // Exactly what the real one sounds like
  feint: 'trick-wind-up',
  tease: 'laugh',
};

/** What he says over the board meanwhile; the feint says what he says before a real blow. */
const PRANK_LINES: Partial<Record<LadderPrank, string>> = {
  steal: 'ขอยืมกระดานแป๊บนะ~',
  lies: 'วันนี้ข้าใจดี แจก 300 ฿ ทุกเส้นเลย~',
  feint: 'ข้าจะทุบแล้วนะ~',
  tease: 'ล้อเล่น~ เชื่อด้วยเหรอ',
};

interface PrankNow {
  prank: LadderPrank;
  secondsLeft: number;
}

/** The pranks that are going on, by the clock on the screen. */
function useLadderPranks(endsAt: number | null, getNow: () => number): PrankNow[] {
  const [now, setNow] = useState<PrankNow[]>(NOTHING);
  useEffect(() => {
    if (endsAt === null) return;
    const timers = LADDER_PRANKS.flatMap(({ prank, secondsLeft }) => {
      const startsIn = endsAt - secondsLeft * 1000 - getNow();
      if (startsIn < 0) return [];
      return [
        window.setTimeout(() => {
          setNow((others) => [...others, { prank, secondsLeft }]);
          soundFX.play(PRANK_SOUNDS[prank]);
        }, startsIn),
        window.setTimeout(
          () => setNow((all) => all.filter((p) => p.secondsLeft !== secondsLeft)),
          startsIn + LADDER_PRANK_MS[prank]
        ),
      ];
    });
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      setNow(NOTHING);
    };
  }, [endsAt, getNow]);
  return now;
}

/** Krampus lifts his mallet shortly before he hits the board. */
function useBlowWarning(blowAt: number | null, getNow: () => number): boolean {
  const [warnedOf, setWarnedOf] = useState<number | null>(null);
  useEffect(() => {
    if (blowAt === null) return;
    const timer = window.setTimeout(() => {
      setWarnedOf(blowAt);
      soundFX.play('trick-wind-up');
    }, Math.max(0, blowAt - LADDER_BLOW_WARNING_MS - getNow()));
    return () => window.clearTimeout(timer);
  }, [blowAt, getNow]);
  return blowAt !== null && warnedOf === blowAt;
}

const isSamePiece = (a: AmidakujiRung) => (b: AmidakujiRung) =>
  a.row === b.row && a.gap === b.gap && a.kind === b.kind;

/** Pieces in a new place shine for so long; `gl-glow` in gallowsDisplay.css takes as long. */
const BLOW_SHINE_MS = 7800;

/** What the last blow changed, seen on this screen: pieces that came off, and pieces that hang somewhere new. */
interface Blow extends Pick<AmidakujiState, 'rungs' | 'outcomes' | 'lastBlow'> {
  gone: AmidakujiRung[];
  moved: AmidakujiRung[];
  /** Ends where something else waits now, counted from 0. */
  movedEnds: number[];
  /** It has only just happened. */
  isFresh: boolean;
}

function useBlow({ rungs, outcomes, lastBlow }: AmidakujiState): Blow {
  const [seen, setSeen] = useState<Blow>({
    lastBlow,
    rungs,
    outcomes,
    gone: NOTHING,
    moved: NOTHING,
    movedEnds: NOTHING,
    isFresh: false,
  });
  if (lastBlow !== seen.lastBlow) {
    setSeen({
      lastBlow,
      rungs,
      outcomes,
      gone: lastBlow === undefined ? NOTHING : seen.rungs.filter((r) => !rungs.some(isSamePiece(r))),
      moved: lastBlow === undefined ? NOTHING : rungs.filter((r) => !seen.rungs.some(isSamePiece(r))),
      movedEnds:
        lastBlow === undefined ? NOTHING : outcomes.flatMap((o, i) => (o === seen.outcomes[i] ? [] : [i])),
      isFresh: lastBlow !== undefined,
    });
  }
  useEffect(() => {
    if (!seen.isFresh) return;
    soundFX.play('ladder-blow');
    const timer = window.setTimeout(() => setSeen((was) => ({ ...was, isFresh: false })), 1300);
    return () => window.clearTimeout(timer);
  }, [seen.lastBlow, seen.isFresh]);
  useEffect(() => {
    const timer = window.setTimeout(() => setSeen((was) => ({ ...was, moved: NOTHING, movedEnds: NOTHING })), BLOW_SHINE_MS);
    return () => window.clearTimeout(timer);
  }, [seen.lastBlow]);
  return seen;
}

const SMOKE_PUFFS = [4, 20, 36, 52, 68, 84];
/** Two for every rope, never quite together. */
const SWARM = LANES.flatMap((lane) => [
  { lane, delay: (lane * 0.37) % 1.1, seconds: 2 + ((lane * 0.61) % 1) },
  { lane, delay: 1.2 + ((lane * 0.53) % 1.1), seconds: 1.8 + ((lane * 0.43) % 0.9) },
]);

/** He runs across the ropes and leaves smoke behind, carries the only light along them, or comes as a crowd. */
const PrankOnRopes: React.FC<PrankNow> = ({ prank, secondsLeft }) => {
  if (prank === 'smoke') {
    return (
      <div
        className="gl-prank"
        data-back={secondsLeft % 2 === 0 || undefined}
        style={{ top: `${20 + (secondsLeft % 7) * 10}%` }}
      >
        {SMOKE_PUFFS.map((x, i) => (
          <span key={x} style={{ left: `${x}%`, animationDelay: `${0.35 + i * 0.33}s` }} />
        ))}
        <img src={KRAMPUS_SPRITES.chase} alt="" />
      </div>
    );
  }
  if (prank === 'dark') {
    return (
      <div className="gl-dark">
        <span />
        <img src={KRAMPUS_SPRITES.lantern} alt="" />
      </div>
    );
  }
  if (prank === 'swarm') {
    return (
      <div className="gl-swarm">
        {SWARM.map(({ lane, delay, seconds }, i) => (
          <span
            key={i}
            data-back={(lane + i) % 2 === 0 || undefined}
            style={{ top: `${getAmidakujiY(lane) * 100}%`, animationDelay: `${delay}s`, animationDuration: `${seconds}s` }}
          >
            <img src={KRAMPUS_SPRITES.chase} alt="" />
          </span>
        ))}
      </div>
    );
  }
  return null;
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
 * Eight ropes from left to right with everything Krampus hung on them. While the gangs choose he gets in the way,
 * and every half minute he knocks pieces of the board to other places; only the bridges the gangs added stay
 * secret until the reveal. The admin opens the summary by hand.
 */
export const AmidakujiBoard: React.FC<AmidakujiBoardProps> = ({
  amidakuji,
  isRevealed,
  show,
  teams,
  elfBlockedTeamId,
  endsAt,
  blowAt,
  getNow,
}) => {
  const now = useShowClock(show);
  const isRunning = show !== null && now !== Infinity;
  const friends = useMemo(
    () => getCombinedAmidakujiRungs(amidakuji.rungs, amidakuji.teamRungs).slice(amidakuji.rungs.length),
    [amidakuji.rungs, amidakuji.teamRungs]
  );
  useLadderSounds(show, isRunning, friends.length);
  const blow = useBlow(amidakuji);
  const isWarned = useBlowWarning(blowAt, getNow);
  const pranks = useLadderPranks(endsAt, getNow);
  const isOn = (prank: LadderPrank) => !isRevealed && pranks.some((p) => p.prank === prank);
  const paths = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!blow.isFresh) return;
    paths.current?.animate(
      { transform: ['none', 'translateY(5%) rotate(0.8deg)', 'translateY(-3%) rotate(-0.7deg)', 'translateY(1.5%)', 'none'] },
      { duration: 620, easing: 'ease-out' }
    );
  }, [blow.lastBlow, blow.isFresh]);
  const holes = amidakuji.holes ?? NOTHING;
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

  // The rope being walked, or the one walked last
  const walker = runners.filter(({ stops }) => now >= stops[0].atMs).at(-1);
  const walkedLane = walker?.startLane;
  const placedCount = Object.keys(amidakuji.teamRungs || {}).length;
  const prankLine = pranks.map(({ prank }) => PRANK_LINES[prank]).find(Boolean);
  const hasArrived = (stops: LadderStop[]) => isRevealed && now >= stops[stops.length - 1].atMs;
  return (
    <>
      <MinigameHeader
        title="บันไดผี 8 เส้น"
        line={
          !isRevealed
            ? isWarned
              ? 'ข้าจะทุบแล้วนะ~'
: prankLine
                ? prankLine
                : blow.moved.length > 0
                  ? 'ย้ายที่หมดแล้ว มงกุฎก็ย้ายด้วย ไล่ใหม่ล่ะ~'
                  : 'ข้ามสะพาน ไต่โซ่ มุดหลุม ตามเส้นไขว้ ไล่ให้ทันล่ะ~'
            : !isRunning
              ? 'ถึงปลายทางกันหมดแล้ว~'
              : walker && isThrownBack(walker.stops, now)
                ? 'อ้าว ย้อนกลับมาซะงั้น~'
              : walkedLane
                ? `เส้น ${walkedLane} ออกเดินแล้ว จะไปโผล่ตรงไหนน้า~`
                : 'ใครจะไปโผล่ตรงไหนน้า...'
        }
      />
      {!isRevealed && (
        <p className="gl-secret">
          เพื่อนแอบวางสะพานเพิ่ม <b>{placedCount} อัน</b>
          <br />
          ตรงไหนข้าไม่บอกหรอก~
        </p>
      )}
      {!isRevealed && (isWarned || blow.isFresh || isOn('feint')) && (
        <img className={`gl-smasher ${blow.isFresh ? 'is-hitting' : ''}`} src={KRAMPUS_SPRITES.gavel} alt="" />
      )}
      {isOn('tease') && (
        <figure className="gl-tease">
          <img src={KRAMPUS_SPRITES.gift} alt="" />
          <figcaption>ล้อเล่น~</figcaption>
        </figure>
      )}
      <div
        ref={paths}
        className={[
          'gl-paths',
          isOn('flip') && 'is-flipped',
          isOn('sway') && 'is-swaying',
          isOn('steal') && 'is-stolen',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {isOn('steal') && <img className="gl-thief" src={KRAMPUS_SPRITES.chase} alt="" />}
        <div className="gl-lanes">
          {LANES.map((lane) => {
            const owner = getRopeOwner(amidakuji.lanePicks, lane);
            return (
              <div key={lane}>
                {owner && (
                  <figure>
                    <img src={getTeamCharSrc(teams?.[owner], owner)} alt="" />
                    <figcaption style={{ background: TEAM_COLORS[owner] }}>
                      {getDisplayTeamLabel(teams?.[owner])}
                    </figcaption>
                  </figure>
                )}
                <b className={isRunning && lane === walkedLane ? 'is-walked' : ''}>{lane}</b>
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
              friends={isRevealed ? friends : NOTHING}
              gone={!isRevealed && blow.isFresh ? blow.gone : NOTHING}
              moved={isRevealed ? NOTHING : blow.moved}
            />
            {isRevealed &&
              runners.map(({ teamId, stops, startLane }) => (
                <path
                  key={teamId}
                  opacity={isRunning && startLane !== walkedLane ? 0.4 : 1}
                  d={getTrail(stops, now, getLadderSpot(stops, now))}
                  fill="none"
                  stroke={TEAM_COLORS[teamId]}
                  strokeWidth="0.75"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
          </svg>
          {!isRevealed && pranks.map((p) => <PrankOnRopes key={p.secondsLeft} {...p} />)}
          {isRevealed &&
            runners.map(({ teamId, stops, startLane }) => {
              const { x, y, depth } = getLadderSpot(stops, now);
              return (
                <i
                  key={teamId}
                  className={isRunning && startLane === walkedLane && !hasArrived(stops) ? 'is-running' : ''}
                  style={{
                    // Beside the number and its end, never over them
                    left: `clamp(var(--u) * 2.1, ${x * 100}%, 100% - var(--u) * 2.1)`,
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
            const meta = OUTCOME_META[isOn('lies') ? 'JACKPOT_300' : outcome] || OUTCOME_META.EXECUTE;
            const isReached = runners.some((r) => r.endLane === i + 1 && hasArrived(r.stops));
            return (
              <div
                key={i}
                className={[
                  meta.className,
                  isReached && 'is-reached',
                  !isRevealed && blow.movedEnds.includes(i) && 'is-moved',
                  isOn('lies') && 'is-lying',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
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
