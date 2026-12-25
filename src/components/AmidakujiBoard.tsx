import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AMIDAKUJI_LANES, getRopeOwner } from '../logic/amidakuji';
import { getLadderSteps, isThrownBack, type LadderShow, type LadderStop } from '../logic/gallowsShow';
import {
  LADDER_MOVE_MS,
  LADDER_WARNING_MS,
  type LadderMove,
  type LadderPrank,
  type NextLadderMove,
} from '../logic/ladderPranks';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { AmidakujiRung, AmidakujiState, Team, TeamId } from '../types/game';
import { soundFX, type SfxName } from '../utils/sound';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { useBeats } from '../utils/useBeats';
import { ELF_SAVED_HEART, MinigameHeader } from './display/gallowsArt';
import { CandleIcon, CrownIcon, SkullIcon } from './display/gallowsIcons';
import {
  BOARD_H,
  BOARD_MARGIN,
  BOARD_W,
  LADDER_SHINE_MS,
  createLadderField,
  getPranksAt,
  type LadderChange,
  type LadderScene,
} from './display/ladderField';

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
  /** What Krampus does to the board next. */
  nextMove: NextLadderMove | null;
  getNow: () => number;
}

/** The same empty list every time. */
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
function useLadderSounds(show: LadderShow | null, isRunning: boolean) {
  useEffect(() => {
    if (!show || !isRunning) return;
    const cues: Array<[number, () => void]> = [];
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

const PRANK_SOUNDS: Record<LadderPrank, SfxName> = {
  wave: 'trick-gale',
  tangle: 'rope-tangle',
  bridges: 'spell-up',
  swarm: 'elf-giggle',
  smoke: 'trick-snigger',
  dark: 'trick-tiptoe',
  lies: 'trick-tada',
  // Exactly what the real one sounds like
  feint: 'trick-wind-up',
  tease: 'laugh',
};

/** What he says over the board meanwhile; the feint says what he says before a real blow. */
const PRANK_LINES: Partial<Record<LadderPrank, string>> = {
  tangle: 'อุ๊ย เชือกพันกันหมดเลย~',
  bridges: 'แถมสะพานให้ด้วยนะ~',
  dark: 'ใครปิดไฟเนี่ย~',
  lies: 'วันนี้ข้าใจดี แจก 300 ฿ ทุกเส้นเลย~',
  feint: 'ข้าจะทุบแล้วนะ~',
  tease: 'ล้อเล่น~ เชื่อด้วยเหรอ',
};

/** What he says before he changes the board, and once he has. */
const MOVE_LINES: Record<LadderMove, [string, string]> = {
  HOLE: ['หลุมนี้ขวางทาง ขอย้ายหน่อย~', 'หลุมย้ายแล้วนะ ไล่ใหม่ล่ะ~'],
  ROPES: ['ขอสลับเส้นหน่อยนะ~', 'สลับเส้นแล้ว เลขเดิม แต่คนละทางนะ~'],
  BLOW: ['ข้าจะทุบแล้วนะ~', 'ย้ายที่หมดแล้ว มงกุฎก็ย้ายด้วย ไล่ใหม่ล่ะ~'],
  ENDS: ['ปลายทางแบบนี้ไม่สนุกเลย~', 'สลับปลายทางแล้ว จะย้ายเส้นไหมล่ะ~'],
};
/** At once, or so many ms after he begins. */
const MOVE_SOUNDS: Record<LadderMove, Array<[SfxName, number]>> = {
  HOLE: [['hole-in', 0], ['hole-drag', 150], ['hole-out', 1850]],
  ROPES: [['rope-swap', 0], ['slam-light', 1150]],
  BLOW: [['ladder-blow', 0]],
  ENDS: [['end-swap', 0], ['slam-light', 1050]],
};

/** The pranks that are going on, by the clock on the screen. */
function useLadderPranks(endsAt: number | null, getNow: () => number): LadderPrank[] {
  const [now, setNow] = useState<LadderPrank[]>(NOTHING);
  useEffect(() => {
    if (endsAt === null) return;
    let before = new Set(getPranksAt((endsAt - getNow()) / 1000).map((p) => p.secondsLeft));
    const look = () => {
      const pranks = getPranksAt((endsAt - getNow()) / 1000);
      const running = new Set(pranks.map((p) => p.secondsLeft));
      const fresh = pranks.filter((p) => !before.has(p.secondsLeft));
      fresh.forEach(({ prank }) => soundFX.play(PRANK_SOUNDS[prank]));
      if (fresh.length > 0 || running.size !== before.size) setNow(pranks.map((p) => p.prank));
      before = running;
    };
    const timer = window.setInterval(look, 100);
    return () => {
      window.clearInterval(timer);
      setNow(NOTHING);
    };
  }, [endsAt, getNow]);
  return now;
}

/** Krampus turns up shortly before he changes the board. */
function useWarning(next: NextLadderMove | null, getNow: () => number): LadderMove | null {
  const [warnedOf, setWarnedOf] = useState<number | null>(null);
  const atMs = next?.atMs ?? null;
  const move = next?.move;
  useEffect(() => {
    if (atMs === null || !move) return;
    const timer = window.setTimeout(() => {
      setWarnedOf(atMs);
      soundFX.play(move === 'BLOW' ? 'trick-wind-up' : 'trick-snigger');
    }, Math.max(0, atMs - LADDER_WARNING_MS[move] - getNow()));
    return () => window.clearTimeout(timer);
  }, [atMs, move, getNow]);
  return next && warnedOf === atMs ? next.move : null;
}

const isSamePiece = (a: AmidakujiRung) => (b: AmidakujiRung) =>
  a.row === b.row && a.gap === b.gap && a.kind === b.kind;
const byKind = (a: AmidakujiRung, b: AmidakujiRung) => (a.kind ?? '').localeCompare(b.kind ?? '');

function findChange(before: AmidakujiState, after: AmidakujiState): LadderChange | null {
  if (after.lastMove === undefined) return null;
  const { rungs, holes = NOTHING } = after;
  const gone = before.rungs.filter((r) => !rungs.some(isSamePiece(r))).sort(byKind);
  const moved = rungs.filter((r) => !before.rungs.some(isSamePiece(r))).sort(byKind);
  const from = (before.holes ?? NOTHING).find((h) => !holes.some((o) => o.row === h.row && o.lane === h.lane));
  const to = holes.find((h) => !(before.holes ?? NOTHING).some((o) => o.row === h.row && o.lane === h.lane));
  const move: LadderMove =
    from && to
      ? 'HOLE'
      : gone.length > 0
        ? 'BLOW'
        : String(before.starts) !== String(after.starts)
          ? 'ROPES'
          : 'ENDS';
  const differs = (a: readonly unknown[], b: readonly unknown[]) => a.flatMap((x, i) => (x === b[i] ? [] : [i]));
  // Without a pair for each there is nothing to fly
  const isPaired = gone.length === moved.length;
  return {
    move,
    atMs: performance.now(),
    gone: isPaired ? gone : NOTHING,
    moved: isPaired ? moved : NOTHING,
    hole: from && to ? { from, to } : null,
    swapped:
      move === 'ROPES'
        ? differs(before.starts ?? LANES, after.starts ?? LANES).map((i) => (after.starts ?? LANES)[i] - 1)
        : differs(before.outcomes, after.outcomes),
  };
}

/** What Krampus changed last, seen on this screen. */
function useLadderChange(board: AmidakujiState) {
  const [seen, setSeen] = useState<{ board: AmidakujiState; change: LadderChange | null }>({ board, change: null });
  const [passed, setPassed] = useState<'moving' | 'shining' | 'over'>('over');
  if (board.lastMove !== seen.board.lastMove) {
    const change = findChange(seen.board, board);
    setSeen({ board, change });
    setPassed(change ? 'moving' : 'over');
  }
  const { change } = seen;
  useEffect(() => {
    if (!change) return;
    const timers = [
      ...MOVE_SOUNDS[change.move].map(([name, after]) => window.setTimeout(() => soundFX.play(name), after)),
      window.setTimeout(() => setPassed('shining'), LADDER_MOVE_MS[change.move]),
      window.setTimeout(() => setPassed('over'), LADDER_SHINE_MS),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [change]);
  return { change, passed };
}

const loadImage = (src: string) => {
  const image = new Image();
  image.src = src;
  return image;
};

/** Everything between the numbers and the ends. It always draws what it was given last. */
const LadderCanvas: React.FC<{ getScene: () => LadderScene }> = ({ getScene }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(getScene);
  latest.current = getScene;
  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext('2d');
    if (!canvas || !pen) return;
    const drawLadder = createLadderField();
    let frame = requestAnimationFrame(function paint() {
      // Beyond Full HD the eye gains nothing, but the computer has to work for it
      const ratio = Math.min(window.devicePixelRatio || 1, 1920 / Math.max(1, window.innerWidth));
      const width = Math.round(canvas.clientWidth * Math.max(1, ratio));
      const height = Math.round(canvas.clientHeight * Math.max(1, ratio));
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      const scale = width / (BOARD_W + BOARD_MARGIN.x * 2);
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.setTransform(scale, 0, 0, scale, BOARD_MARGIN.x * scale, BOARD_MARGIN.top * scale);
      drawLadder(pen, latest.current(), performance.now());
      frame = requestAnimationFrame(paint);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className="gl-field" aria-hidden="true" />;
};

/** Slides children that changed places from where they were, in a bow past each other. */
function useSwap<T extends HTMLElement>(places: readonly (string | number)[], bow: number) {
  const ref = useRef<T>(null);
  const before = useRef(places);
  const key = places.join();
  useLayoutEffect(() => {
    const was = before.current;
    before.current = places;
    const changed = places.flatMap((place, i) => (place === was[i] ? [] : [i]));
    const list = ref.current;
    if (!list || changed.length !== 2 || was.length !== places.length) return;
    const step = list.offsetHeight / places.length;
    const u = list.closest('.gl-paths')!.clientWidth / 95.2;
    changed.forEach((i, k) => {
      const from = (changed[1 - k] - i) * step;
      const side = (k === 0 ? bow : bow * 0.35) * u;
      const at = (way: number, x: number, scale: number) => ({
        transform: `translate(${side * x}px, ${from * (1 - way)}px) scale(${scale})`,
        zIndex: 2 - k,
      });
      list.children[i]?.animate(
        [at(0, 0, 1), at(0, 0.6, 1.14), at(0.5, 1, 1.18), at(1, 0.6, 1.14), at(1, 0, 1)],
        { duration: 1150, easing: 'ease-in-out' }
      );
    });
  }, [key]);
  return ref;
}

/**
 * Eight ropes from left to right with everything Krampus hung on them. While the gangs choose he changes the
 * board again and again, and gets in the way in between. The admin opens the summary by hand.
 */
export const AmidakujiBoard: React.FC<AmidakujiBoardProps> = ({
  amidakuji,
  isRevealed,
  show,
  teams,
  elfBlockedTeamId,
  endsAt,
  nextMove,
  getNow,
}) => {
  const now = useShowClock(show);
  const isRunning = show !== null && now !== Infinity;
  useLadderSounds(show, isRunning);
  const { change, passed } = useLadderChange(amidakuji);
  const warning = useWarning(nextMove, getNow);
  const pranks = useLadderPranks(endsAt, getNow);
  const isOn = (prank: LadderPrank) => !isRevealed && pranks.includes(prank);
  const runners = show?.runners ?? NOTHING;
  const pictures = useMemo(
    () =>
      typeof Image === 'undefined'
        ? null
        : {
            krampus: { run: loadImage(KRAMPUS_SPRITES.chase), lantern: loadImage(KRAMPUS_SPRITES.lantern) },
            faces: new Map(TEAM_ORDER.map((tid) => [tid, loadImage(getTeamCharSrc(teams?.[tid], tid))])),
          },
    []
  );
  const starts = amidakuji.starts ?? LANES;
  /** The number that begins at each place, from top to bottom. */
  const numbers = LANES.map((place) => starts.indexOf(place) + 1);
  const lanesRef = useSwap<HTMLDivElement>(numbers, -4.5);
  const endsRef = useSwap<HTMLDivElement>(amidakuji.outcomes, -7);

  if (isRevealed && amidakuji.showSummary) {
    return (
      <>
        <MinigameHeader title="บันไดผี 8 เส้น" line="ใครเจออะไรบ้างน้า~" />
        <ul className="gl-found">
          {TEAM_ORDER.map((tid) => {
            const trace = runners.find((r) => r.teamId === tid);
            const meta = trace && OUTCOME_META[trace.outcome];
            return (
              <li key={tid}>
                <img src={getTeamCharSrc(teams?.[tid], tid)} alt="" />
                <div>
                  <strong>{getDisplayTeamLabel(teams?.[tid])}</strong>
                  <span>
                    {trace ? `เริ่มเส้น ${trace.startLane} ไปโผล่ช่องที่ ${trace.endLane}` : 'ไม่ได้ลงลาน'}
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
  const hasArrived = (stops: LadderStop[]) => isRevealed && now >= stops[stops.length - 1].atMs;
  const isMoving = !isRevealed && passed === 'moving' && change !== null;
  /** What Krampus is doing with his own hands. */
  const busyWith = isRevealed ? null : isMoving ? change.move : warning;
  const prankLine = pranks.map((prank) => PRANK_LINES[prank]).find(Boolean);
  const line = isRevealed
    ? !isRunning
      ? 'ถึงปลายทางกันหมดแล้ว~'
      : walker && isThrownBack(walker.stops, now)
        ? 'อ้าว ย้อนกลับมาซะงั้น~'
        : walkedLane
          ? `เส้น ${walkedLane} ออกเดินแล้ว จะไปโผล่ตรงไหนน้า~`
          : 'ใครจะไปโผล่ตรงไหนน้า...'
    : isMoving
      ? MOVE_LINES[change.move][1]
      : warning
        ? MOVE_LINES[warning][0]
        : prankLine ??
          (change && passed !== 'over'
            ? MOVE_LINES[change.move][1]
            : 'ข้ามสะพาน ไต่โซ่ มุดหลุม ตามเส้นไขว้ ไล่ให้ทันล่ะ~');
  const isShining = !isRevealed && change !== null && passed !== 'over';

  const getScene = (): LadderScene => ({
    rungs: amidakuji.rungs,
    holes: amidakuji.holes ?? NOTHING,
    change: isRevealed ? null : change,
    secondsLeft: isRevealed || endsAt === null ? null : (endsAt - getNow()) / 1000,
    walkers: isRevealed
      ? runners.map(({ teamId, stops, startLane }) => ({
          stops,
          color: TEAM_COLORS[teamId],
          face: pictures!.faces.get(teamId)!,
          isWalking: isRunning && startLane === walkedLane && !hasArrived(stops),
          isFaded: isRunning && startLane !== walkedLane,
        }))
      : NOTHING,
    walkedMs: now,
    krampus: pictures!.krampus,
  });

  return (
    <>
      <MinigameHeader title="บันไดผี 8 เส้น" line={line} />
      {!isRevealed && (busyWith === 'BLOW' || isOn('feint')) && (
        <img
          className={`gl-smasher ${isMoving && change.move === 'BLOW' ? 'is-hitting' : ''}`}
          src={KRAMPUS_SPRITES.gavel}
          alt=""
        />
      )}
      {isOn('tease') && !busyWith && (
        <figure className="gl-tease">
          <img src={KRAMPUS_SPRITES.gift} alt="" />
          <figcaption>ล้อเล่น~</figcaption>
        </figure>
      )}
      <div className="gl-paths">
        <div className="gl-lanes" ref={lanesRef}>
          {numbers.map((lane, i) => {
            const owner = getRopeOwner(amidakuji.lanePicks, lane);
            const isNew = isShining && change.move === 'ROPES' && change.swapped.includes(i);
            return (
              <div key={i}>
                {owner && (
                  <figure>
                    <img src={getTeamCharSrc(teams?.[owner], owner)} alt="" />
                    <figcaption style={{ background: TEAM_COLORS[owner] }}>
                      {getDisplayTeamLabel(teams?.[owner])}
                    </figcaption>
                  </figure>
                )}
                <b className={isRunning && lane === walkedLane ? 'is-walked' : isNew ? 'is-moved' : ''}>{lane}</b>
              </div>
            );
          })}
        </div>

        {pictures && <LadderCanvas getScene={getScene} />}

        <div className="gl-ends" ref={endsRef}>
          {amidakuji.outcomes.map((outcome, i) => {
            const meta = OUTCOME_META[isOn('lies') ? 'JACKPOT_300' : outcome] || OUTCOME_META.EXECUTE;
            const isReached = runners.some((r) => r.endLane === i + 1 && hasArrived(r.stops));
            return (
              <div
                key={i}
                className={[
                  meta.className,
                  isReached && 'is-reached',
                  isShining && change.move !== 'ROPES' && change.swapped.includes(i) && 'is-moved',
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
        {(busyWith === 'ROPES' || busyWith === 'ENDS' || (busyWith === 'HOLE' && !isMoving)) && (
          <img
            key={busyWith}
            className={`gl-culprit is-${busyWith.toLowerCase()} ${isMoving ? 'is-busy' : ''}`}
            src={KRAMPUS_SPRITES[busyWith === 'HOLE' ? 'chase' : 'key']}
            alt=""
          />
        )}
      </div>
    </>
  );
};
