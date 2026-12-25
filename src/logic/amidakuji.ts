import { AmidakujiHole, AmidakujiOutcome, AmidakujiRung, AmidakujiState, TeamId } from '../types/game';

export const AMIDAKUJI_LANES = 8; // Lanes 1..8
export const AMIDAKUJI_ROWS = 32; // Places along the ropes, from the start (0) to the end (31)
export const AMIDAKUJI_GAPS = 7; // Gaps 0..6 (gap g connects lane g+1 and g+2)
const ALL_ROWS = Array.from({ length: AMIDAKUJI_ROWS }, (_, row) => row);
export const AMIDAKUJI_HOLE_PAIRS = 6;
/** The holes of so many pairs lie far apart, so one of them leads a long way back. */
const FAR_HOLE_PAIRS = 3;
/** A hole that leads back this many places or more is a real setback. */
export const AMIDAKUJI_SETBACK = 6;
/** So many ropes at least are thrown back like that on their way. */
export const AMIDAKUJI_MIN_SETBACKS = 3;
/** What Krampus hangs besides bridges, the biggest first because they need the most room. */
export const AMIDAKUJI_TRICKS = { LONG_CHAIN: 3, CROSS: 7, CHAIN: 4 } as const;
const MIN_BRIDGES = 28;
/** Turns every rope takes at least: bridges, chains, crossings and holes together. */
export const AMIDAKUJI_MIN_TURNS = 10;
/** Half the length of a crossing, in places. */
export const AMIDAKUJI_CROSS_REACH = 0.9;

/** Where a place lies along the ropes: 0 is the start, 1 the end. */
export function getAmidakujiX(row: number): number {
  if (row < 0) return 0;
  if (row >= AMIDAKUJI_ROWS) return 1;
  return (row + 0.5) / AMIDAKUJI_ROWS;
}

/** Where a rope hangs across the board, 0..1. */
export function getAmidakujiY(lane: number): number {
  return (lane - 0.5) / AMIDAKUJI_LANES;
}

export interface AmidakujiWaypoint {
  /** -1 is the start of the rope, AMIDAKUJI_ROWS its end. */
  row: number;
  lane: number;
  /** Climbed out of a hole here, after falling into the one before. */
  isJump?: boolean;
}

export interface AmidakujiTraceResult {
  startLane: number;
  endLane: number;
  outcome: AmidakujiOutcome;
  waypoints: AmidakujiWaypoint[];
}

type RungKind = AmidakujiRung['kind'];

/** The lowest and the highest rope a bridge, a chain or a crossing touches. */
export function getAmidakujiEnds({ gap, kind }: Pick<AmidakujiRung, 'gap' | 'kind'>): [number, number] {
  return [gap + 1, gap + (kind === 'LONG_CHAIN' ? 4 : kind === 'CHAIN' ? 3 : 2)];
}

/**
 * Checks whether a bridge, or another `kind`, fits at `(row, gap)`: nothing else at the same place may touch
 * the ropes from one of its ends to the other. A crossing needs the places before and after it too.
 */
export function canPlaceAmidakujiRung(
  existingRungs: AmidakujiRung[],
  row: number,
  gap: number,
  holes: AmidakujiHole[] = [],
  kind?: RungKind
): boolean {
  const [low, high] = getAmidakujiEnds({ gap, kind });
  if (row < 0 || row >= AMIDAKUJI_ROWS || low < 1 || high > AMIDAKUJI_LANES) return false;
  const isClose = (otherRow: number, otherKind?: RungKind) =>
    Math.abs(otherRow - row) <= (kind === 'CROSS' || otherKind === 'CROSS' ? 1 : 0);
  return (
    !existingRungs.some((r) => {
      const [otherLow, otherHigh] = getAmidakujiEnds(r);
      return isClose(r.row, r.kind) && otherLow <= high && low <= otherHigh;
    }) && !holes.some((h) => isClose(h.row) && h.lane >= low && h.lane <= high)
  );
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Two holes per colour, two ropes apart or more, no two of them close enough to be mixed up. Whoever falls into
 * the one further along comes out at the earlier one and has to run that part again.
 */
function digHoles(rng: () => number): AmidakujiHole[] {
  const holes: AmidakujiHole[] = [];
  const isFree = (row: number, lane: number) =>
    holes.every((h) => Math.abs(h.row - row) + 2 * Math.abs(h.lane - lane) >= 5);
  // Each colour begins in its own part of the board; its other end may lie well before or after it
  const colsPerPair = AMIDAKUJI_ROWS / AMIDAKUJI_HOLE_PAIRS;
  const farPairs = shuffled([0, 1, 2, 3, 4, 5], rng).slice(0, FAR_HOLE_PAIRS);
  for (let pair = 0; pair < AMIDAKUJI_HOLE_PAIRS; pair++) {
    const spots = shuffled(
      ALL_ROWS.filter((row) => row > 0 && row < AMIDAKUJI_ROWS - 1).flatMap((row) =>
        Array.from({ length: AMIDAKUJI_LANES }, (_, i) => ({ row, lane: i + 1 }))
      ),
      rng
    );
    const first = spots.find(
      (s) => Math.floor(s.row / colsPerPair) === pair && isFree(s.row, s.lane)
    );
    const [nearest, furthest] = farPairs.includes(pair) ? [8, 14] : [0, 7];
    const second =
      first &&
      spots.find((s) => {
        const apart = Math.abs(s.row - first.row);
        return (
          isFree(s.row, s.lane) && Math.abs(s.lane - first.lane) >= 2 && apart >= nearest && apart <= furthest
        );
      });
    if (first && second) holes.push({ pair, ...first }, { pair, ...second });
  }
  return holes;
}

const isSameSpot = (a: AmidakujiRung, b: AmidakujiRung) =>
  a.row === b.row && a.gap === b.gap && a.kind === b.kind;

/** Adds a piece at `row`, between any two ropes where it fits and leads somewhere; `isTaboo` rules out more. */
function hang(
  rungs: AmidakujiRung[],
  holes: AmidakujiHole[],
  row: number,
  kind: RungKind,
  rng: () => number,
  isTaboo: (rung: AmidakujiRung) => boolean = () => false
): boolean {
  // A crossing stays off the ends
  if (kind === 'CROSS' && (row < 1 || row > AMIDAKUJI_ROWS - 2)) return false;
  const gaps = Array.from({ length: AMIDAKUJI_GAPS }, (_, gap) => gap).filter((gap) => {
    const [low, high] = getAmidakujiEnds({ gap, kind });
    return (
      canPlaceAmidakujiRung(rungs, row, gap, holes, kind) &&
      !isTaboo({ row, gap, kind }) &&
      // A hole keeps a free place on either side, so it can be seen
      !holes.some((h) => Math.abs(h.row - row) === 1 && h.lane >= low && h.lane <= high) &&
      // Twice between the same two ropes would only lead back
      !rungs.some((r) => {
        const [otherLow, otherHigh] = getAmidakujiEnds(r);
        return otherLow === low && otherHigh === high && Math.abs(r.row - row) <= 2;
      })
    );
  });
  if (gaps.length === 0) return false;
  const gap = gaps[Math.floor(rng() * gaps.length)];
  rungs.push(kind ? { row, gap, kind } : { row, gap });
  return true;
}

/** Hangs the chains and crosses the ropes first, then adds as many bridges as fit. */
function hangRungs(holes: AmidakujiHole[], rng: () => number): AmidakujiRung[] {
  const rungs: AmidakujiRung[] = [];
  for (const kind of ['LONG_CHAIN', 'CROSS', 'CHAIN'] as const) {
    let missing: number = AMIDAKUJI_TRICKS[kind];
    for (const row of shuffled(ALL_ROWS, rng)) {
      if (missing === 0) break;
      if (hang(rungs, holes, row, kind, rng)) missing--;
    }
  }
  // The first pass gives every place a bridge, the second fills up
  for (const row of [...ALL_ROWS, ...shuffled(ALL_ROWS, rng)]) {
    hang(rungs, holes, row, undefined, rng);
  }
  return rungs;
}

const LANES = Array.from({ length: AMIDAKUJI_LANES }, (_, i) => i + 1);
const traceAll = (rungs: AmidakujiRung[], holes: AmidakujiHole[]) =>
  LANES.map((lane) => traceAmidakujiPath(lane, rungs, [], holes));

/** What comes off with one blow, the biggest first; everything else stays where it is. */
export const AMIDAKUJI_BLOW = { LONG_CHAIN: 1, CROSS: 2, CHAIN: 1, BRIDGE: 5 } as const;
/** So many ropes at least lead to another end afterwards. */
export const AMIDAKUJI_BLOW_REROUTES = 5;

/**
 * Krampus hits the board: a few pieces come off and hang somewhere else, so most ropes end elsewhere. The holes
 * and the ends stay as they were.
 */
export function knockAmidakuji(
  { rungs, holes = [] }: Pick<AmidakujiState, 'rungs' | 'holes'>,
  rng: () => number = Math.random
): AmidakujiRung[] {
  const before = traceAll(rungs, holes);
  let best = rungs;
  let bestScore = 0;
  for (let attempt = 0; attempt < 400; attempt++) {
    const loose = (['LONG_CHAIN', 'CROSS', 'CHAIN', 'BRIDGE'] as const).flatMap((kind) =>
      shuffled(
        rungs.filter((r) => (r.kind ?? 'BRIDGE') === kind),
        rng
      ).slice(0, AMIDAKUJI_BLOW[kind])
    );
    const next = rungs.filter((r) => !loose.includes(r));
    const isTaboo = (rung: AmidakujiRung) => loose.some((r) => isSameSpot(r, rung));
    const isWhole = loose.every(({ kind }) =>
      shuffled(ALL_ROWS, rng).some((row) => hang(next, holes, row, kind, rng, isTaboo))
    );
    if (!isWhole) continue;
    const after = traceAll(next, holes);
    const rerouted = after.filter((path, i) => path.endLane !== before[i].endLane).length;
    const isHardEnough = after.every((path) => countAmidakujiTurns(path) >= AMIDAKUJI_MIN_TURNS - 1);
    if (isHardEnough && rerouted >= AMIDAKUJI_BLOW_REROUTES) return next;
    if (rerouted > bestScore) {
      best = next;
      bestScore = rerouted;
    }
  }
  return best;
}

/** So many ropes at least lead to another end after a hole was dragged away. */
const AMIDAKUJI_DRAG_REROUTES = 3;

/** Krampus drags one hole to another place, so whoever comes by falls in, or comes out, somewhere else. */
export function dragHole(
  { rungs, holes = [] }: Pick<AmidakujiState, 'rungs' | 'holes'>,
  rng: () => number = Math.random
): AmidakujiHole[] {
  const before = traceAll(rungs, holes);
  const spots = ALL_ROWS.slice(2, -2).flatMap((row) => LANES.map((lane) => ({ row, lane })));
  let best = holes;
  let bestScore = 0;
  for (const hole of shuffled(holes, rng)) {
    const others = holes.filter((h) => h !== hole);
    for (const { row, lane } of shuffled(spots, rng)) {
      const isFree =
        // Far enough to be seen moving, and nowhere near the other holes
        Math.abs(row - hole.row) + 2 * Math.abs(lane - hole.lane) >= 8 &&
        others.every((h) => Math.abs(h.row - row) + 2 * Math.abs(h.lane - lane) >= 4) &&
        !rungs.some((r) => {
          const [low, high] = getAmidakujiEnds(r);
          return Math.abs(r.row - row) <= 1 && low <= lane && lane <= high;
        });
      if (!isFree) continue;
      const next = holes.map((h) => (h === hole ? { ...h, row, lane } : h));
      const after = traceAll(rungs, next);
      const isDull = after.some((path) => countAmidakujiTurns(path) < AMIDAKUJI_MIN_TURNS - 2);
      const rerouted = after.filter((path, i) => path.endLane !== before[i].endLane).length;
      if (!isDull && rerouted >= AMIDAKUJI_DRAG_REROUTES) return next;
      // A rope with few turns is still better than a hole that stays where it is
      const score = isDull ? rerouted / 100 : rerouted;
      if (score > bestScore) {
        best = next;
        bestScore = score;
      }
    }
  }
  return best;
}

/** Two of `items` that differ, as indexes; `isWanted` ones come first. Null when all are the same. */
function pickDifferentPair<T>(
  items: readonly T[],
  rng: () => number,
  isWanted: (index: number) => boolean = () => false
): [number, number] | null {
  const pairs = items.flatMap((a, i) =>
    items.flatMap((b, j): Array<[number, number]> => (i < j && a !== b ? [[i, j]] : []))
  );
  const wanted = pairs.filter((pair) => pair.some(isWanted));
  return shuffled(wanted.length > 0 ? wanted : pairs, rng)[0] ?? null;
}

function swapped<T>(items: readonly T[], [i, j]: [number, number]): T[] {
  const next = [...items];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/**
 * Krampus takes the heads of two ropes and swaps them. The numbers stay with whoever chose them, but now they
 * lead the other way; at least one of them is a gang's, and what waits at their ends differs.
 */
export function swapRopes(board: AmidakujiState, rng: () => number = Math.random): number[] {
  const starts = board.starts ?? LANES;
  const pair = pickDifferentPair(
    LANES.map((lane) => traceRope(lane, board).outcome),
    rng,
    (i) => getRopeOwner(board.lanePicks, i + 1) !== undefined
  );
  return pair ? swapped(starts, pair) : [...starts];
}

/** Two different ends change places. */
export function swapEnds(outcomes: AmidakujiOutcome[], rng: () => number = Math.random): AmidakujiOutcome[] {
  const pair = pickDifferentPair(outcomes, rng);
  return pair ? swapped(outcomes, pair) : [...outcomes];
}

/** The crown changes places with one of the skulls. */
export function moveCrown(outcomes: AmidakujiOutcome[], rng: () => number = Math.random): AmidakujiOutcome[] {
  const next = [...outcomes];
  const crown = next.indexOf('JACKPOT_300');
  const skulls = next.flatMap((outcome, i) => (outcome === 'EXECUTE' ? [i] : []));
  if (crown < 0 || skulls.length === 0) return next;
  const skull = skulls[Math.floor(rng() * skulls.length)];
  [next[crown], next[skull]] = [next[skull], next[crown]];
  return next;
}

/**
 * Hangs bridges and chains, crosses ropes, digs six pairs of holes, and shuffles what waits at the ends. No
 * rope is an easy one: each takes many turns, five or more lead into a hole, and three or more a long way back.
 */
export function generateAmidakujiState(rng: () => number = Math.random): {
  rungs: AmidakujiRung[];
  holes: AmidakujiHole[];
  outcomes: AmidakujiOutcome[];
} {
  const outcomes = shuffled<AmidakujiOutcome>(
    ['EXECUTE', 'EXECUTE', 'EXECUTE', 'EXECUTE', 'SAFE_150', 'SAFE_150', 'SAFE_150', 'JACKPOT_300'],
    rng
  );
  const { LONG_CHAIN, CROSS, CHAIN } = AMIDAKUJI_TRICKS;
  let rungs: AmidakujiRung[] = [];
  let holes: AmidakujiHole[] = [];

  for (let attempt = 0; attempt < 1000; attempt++) {
    holes = digHoles(rng);
    rungs = hangRungs(holes, rng);
    const paths = traceAll(rungs, holes);
    const tricks = rungs.filter((r) => r.kind).length;
    if (
      holes.length === AMIDAKUJI_HOLE_PAIRS * 2 &&
      tricks === LONG_CHAIN + CROSS + CHAIN &&
      rungs.length - tricks >= MIN_BRIDGES &&
      paths.every((path) => countAmidakujiTurns(path) >= AMIDAKUJI_MIN_TURNS) &&
      paths.filter((path) => path.waypoints.some((p) => p.isJump)).length >= 5 &&
      paths.filter((path) => getLongestSetback(path) >= AMIDAKUJI_SETBACK).length >= AMIDAKUJI_MIN_SETBACKS
    ) {
      break;
    }
  }

  return { rungs, holes, outcomes };
}

/** Bridges, chains, crossings and holes a rope leads through; each is entered and left once. */
export function countAmidakujiTurns({ waypoints }: AmidakujiTraceResult): number {
  return (waypoints.length - 2) / 2;
}

/** How many places the worst hole on the way leads back; 0 when none does. */
export function getLongestSetback({ waypoints }: AmidakujiTraceResult): number {
  return Math.max(0, ...waypoints.map((to, i) => (to.isJump ? waypoints[i - 1].row - to.row : 0)));
}

/** The gang that starts on a rope already. Every rope is for one gang only. */
export function getRopeOwner(
  lanePicks: AmidakujiState['lanePicks'] | undefined,
  lane: number
): TeamId | undefined {
  return (Object.keys(lanePicks ?? {}) as TeamId[]).find((tid) => lanePicks?.[tid] === lane);
}

/**
 * Follows a rope from its start: a bridge or a chain must be crossed, a crossing takes the rope itself to the
 * other side, and a hole leads to the hole of the same colour. Every place has one way in and one way out, so no two ropes share an end.
 */
export function traceAmidakujiPath(
  startLane: number,
  rungs: AmidakujiRung[],
  outcomes: AmidakujiOutcome[],
  holes: AmidakujiHole[] = []
): AmidakujiTraceResult {
  const clampedStart = Math.max(1, Math.min(AMIDAKUJI_LANES, Math.round(startLane)));
  let lane = clampedStart;
  const waypoints: AmidakujiWaypoint[] = [{ row: -1, lane }];

  // A hole may lead back, but never twice to the same place; the cap is for broken data only
  let steps = AMIDAKUJI_ROWS * AMIDAKUJI_LANES;
  for (let row = 0; row < AMIDAKUJI_ROWS && steps > 0; row++, steps--) {
    const crossing = rungs.find((r) => r.row === row && getAmidakujiEnds(r).includes(lane));
    if (crossing) {
      const [low, high] = getAmidakujiEnds(crossing);
      const reach = crossing.kind === 'CROSS' ? AMIDAKUJI_CROSS_REACH : 0;
      waypoints.push({ row: row - reach, lane });
      lane = lane === low ? high : low;
      waypoints.push({ row: row + reach, lane });
      continue;
    }
    const hole = holes.find((h) => h.row === row && h.lane === lane);
    const exit = hole && holes.find((h) => h !== hole && h.pair === hole.pair);
    if (exit) {
      waypoints.push({ row, lane });
      row = exit.row;
      lane = exit.lane;
      waypoints.push({ row, lane, isJump: true });
    }
  }

  waypoints.push({ row: AMIDAKUJI_ROWS, lane });
  return {
    startLane: clampedStart,
    endLane: lane,
    outcome: outcomes[lane - 1] || 'EXECUTE',
    waypoints,
  };
}

/** The way of the rope with this number on the board as it is now. */
export function traceRope(
  lane: number,
  { rungs, outcomes, holes, starts }: Pick<AmidakujiState, 'rungs' | 'outcomes' | 'holes' | 'starts'>
): AmidakujiTraceResult {
  return { ...traceAmidakujiPath(starts?.[lane - 1] ?? lane, rungs, outcomes, holes), startLane: lane };
}

/** The board as it is sent: one number for everything on it, or it would outgrow a sync message. */
export type PackedAmidakuji = Omit<AmidakujiState, 'rungs' | 'holes'> & { rungs: number[]; holes: number[] };

/** Thousands of a packed number tell what it is. */
const KINDS: RungKind[] = [undefined, 'CHAIN', 'LONG_CHAIN', 'CROSS'];

export function packAmidakuji(board: AmidakujiState): PackedAmidakuji {
  return {
    ...board,
    rungs: board.rungs.map((r) => KINDS.indexOf(r.kind) * 1000 + r.row * 10 + r.gap),
    holes: (board.holes ?? []).map((h) => h.pair * 1000 + h.row * 10 + h.lane),
  };
}

/** Undoes `packAmidakuji`; a board that was never packed stays as it is. */
export function unpackAmidakuji(board: AmidakujiState | PackedAmidakuji): AmidakujiState {
  return {
    ...board,
    rungs: (board.rungs ?? []).map((r) => {
      if (typeof r !== 'number') return r;
      const kind = KINDS[Math.floor(r / 1000)];
      const rung = { row: Math.floor((r % 1000) / 10), gap: r % 10 };
      return kind ? { ...rung, kind } : rung;
    }),
    holes: (board.holes ?? []).map((h) =>
      typeof h === 'number'
        ? { pair: Math.floor(h / 1000), row: Math.floor((h % 1000) / 10), lane: h % 10 }
        : h
    ),
  };
}
