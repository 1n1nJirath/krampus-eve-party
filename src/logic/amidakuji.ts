import { AmidakujiHole, AmidakujiOutcome, AmidakujiRung, AmidakujiState, TeamId } from '../types/game';

export const AMIDAKUJI_LANES = 6; // Lanes 1..6
export const AMIDAKUJI_ROWS = 26; // Places along the ropes, from the start (0) to the end (25)
export const AMIDAKUJI_GAPS = 5; // Gaps 0..4 (gap g connects lane g+1 and g+2)
/** Three places are left free of Krampus's bridges and holes, so the gangs always find room for theirs. */
export const AMIDAKUJI_SPECTATOR_COLS = [6, 13, 20] as const;
export const AMIDAKUJI_KRAMPUS_COLS = [
  0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25,
] as const;
export const AMIDAKUJI_HOLE_PAIRS = 5;
export const AMIDAKUJI_CHAINS = 6;
const MIN_BRIDGES = 24;
/** Turns every rope takes at least: bridges, chains and holes together. */
export const AMIDAKUJI_MIN_TURNS = 9;

/** Spectator places get this much more room than the others, so a finger can hit them. */
const WIDE_COL = 2.4;
const COL_STARTS = Array.from({ length: AMIDAKUJI_ROWS + 1 }, () => 0);
for (let row = 0; row < AMIDAKUJI_ROWS; row++) {
  const isWide = (AMIDAKUJI_SPECTATOR_COLS as readonly number[]).includes(row);
  COL_STARTS[row + 1] = COL_STARTS[row] + (isWide ? WIDE_COL : 1);
}

/** Where a place lies along the ropes: 0 is the start, 1 the end. */
export function getAmidakujiX(row: number): number {
  if (row < 0) return 0;
  if (row >= AMIDAKUJI_ROWS) return 1;
  return (COL_STARTS[row] + COL_STARTS[row + 1]) / 2 / COL_STARTS[AMIDAKUJI_ROWS];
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

/** The lowest and the highest rope a bridge or a chain touches. */
export function getAmidakujiEnds(rung: Pick<AmidakujiRung, 'gap' | 'isChain'>): [number, number] {
  return [rung.gap + 1, rung.gap + (rung.isChain ? 3 : 2)];
}

/**
 * Checks whether a bridge fits at `(row, gap)`: nothing else at the same place may touch the ropes from
 * one of its ends to the other, neither a bridge, a chain nor a hole.
 */
export function canPlaceAmidakujiRung(
  existingRungs: AmidakujiRung[],
  row: number,
  gap: number,
  holes: AmidakujiHole[] = [],
  isChain = false
): boolean {
  const [low, high] = getAmidakujiEnds({ gap, isChain });
  if (row < 0 || row >= AMIDAKUJI_ROWS || low < 1 || high > AMIDAKUJI_LANES) return false;
  return (
    !existingRungs.some((r) => {
      const [otherLow, otherHigh] = getAmidakujiEnds(r);
      return r.row === row && otherLow <= high && low <= otherHigh;
    }) && !holes.some((h) => h.row === row && h.lane >= low && h.lane <= high)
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

/** Two holes per colour, two ropes apart or more, no two of them close enough to be mixed up. */
function digHoles(rng: () => number): AmidakujiHole[] {
  const holes: AmidakujiHole[] = [];
  const isFree = (row: number, lane: number) =>
    holes.every((h) => Math.abs(h.row - row) + 2 * Math.abs(h.lane - lane) >= 5);
  // Each colour begins in its own fifth of the board; its other end may lie well before or after it
  const colsPerPair = AMIDAKUJI_ROWS / AMIDAKUJI_HOLE_PAIRS;
  for (let pair = 0; pair < AMIDAKUJI_HOLE_PAIRS; pair++) {
    const spots = shuffled(
      AMIDAKUJI_KRAMPUS_COLS.filter((row) => row > 0 && row < AMIDAKUJI_ROWS - 1).flatMap((row) =>
        Array.from({ length: AMIDAKUJI_LANES }, (_, i) => ({ row, lane: i + 1 }))
      ),
      rng
    );
    const first = spots.find(
      (s) => Math.floor(s.row / colsPerPair) === pair && isFree(s.row, s.lane)
    );
    const second =
      first &&
      spots.find(
        (s) =>
          isFree(s.row, s.lane) && Math.abs(s.lane - first.lane) >= 2 && Math.abs(s.row - first.row) <= 7
      );
    if (first && second) holes.push({ pair, ...first }, { pair, ...second });
  }
  return holes;
}

/** Hangs the chains first, because they need the most room, then as many bridges as fit. */
function hangRungs(holes: AmidakujiHole[], rng: () => number): AmidakujiRung[] {
  const rungs: AmidakujiRung[] = [];
  const hang = (row: number, isChain: boolean) => {
    const gaps = Array.from({ length: AMIDAKUJI_GAPS }, (_, gap) => gap).filter((gap) => {
      const [low, high] = getAmidakujiEnds({ gap, isChain });
      return (
        canPlaceAmidakujiRung(rungs, row, gap, holes, isChain) &&
        // A hole keeps a free place on either side, so it can be seen
        !holes.some((h) => Math.abs(h.row - row) === 1 && h.lane >= low && h.lane <= high) &&
        // Two of the same in a row would only lead back
        !rungs.some((r) => r.gap === gap && !r.isChain === !isChain && Math.abs(r.row - row) <= 2)
      );
    });
    if (gaps.length === 0) return;
    const gap = gaps[Math.floor(rng() * gaps.length)];
    rungs.push(isChain ? { row, gap, isChain } : { row, gap });
  };
  for (const row of shuffled(AMIDAKUJI_KRAMPUS_COLS, rng)) {
    if (rungs.length === AMIDAKUJI_CHAINS) break;
    hang(row, true);
  }
  // The first pass gives every place a bridge, the second fills up
  for (const row of [...AMIDAKUJI_KRAMPUS_COLS, ...shuffled(AMIDAKUJI_KRAMPUS_COLS, rng)]) {
    hang(row, false);
  }
  return rungs;
}

/**
 * Hangs bridges and chains, digs five pairs of holes, and shuffles what waits at the ends. No rope is an
 * easy one: each takes many turns, and at least four of them lead into a hole.
 */
export function generateAmidakujiState(rng: () => number = Math.random): {
  rungs: AmidakujiRung[];
  holes: AmidakujiHole[];
  outcomes: AmidakujiOutcome[];
} {
  const outcomes = shuffled<AmidakujiOutcome>(
    ['EXECUTE', 'EXECUTE', 'EXECUTE', 'SAFE_150', 'SAFE_150', 'JACKPOT_300'],
    rng
  );
  let rungs: AmidakujiRung[] = [];
  let holes: AmidakujiHole[] = [];

  for (let attempt = 0; attempt < 1000; attempt++) {
    holes = digHoles(rng);
    rungs = hangRungs(holes, rng);
    const paths = Array.from({ length: AMIDAKUJI_LANES }, (_, i) =>
      traceAmidakujiPath(i + 1, rungs, outcomes, holes)
    );
    if (
      holes.length === AMIDAKUJI_HOLE_PAIRS * 2 &&
      rungs.filter((r) => r.isChain).length === AMIDAKUJI_CHAINS &&
      rungs.length >= AMIDAKUJI_CHAINS + MIN_BRIDGES &&
      paths.every((path) => countAmidakujiTurns(path) >= AMIDAKUJI_MIN_TURNS) &&
      paths.filter((path) => path.waypoints.some((p) => p.isJump)).length >= 4
    ) {
      break;
    }
  }

  return { rungs, holes, outcomes };
}

/** Bridges, chains and holes a rope leads through; each is entered and left once. */
export function countAmidakujiTurns({ waypoints }: AmidakujiTraceResult): number {
  return (waypoints.length - 2) / 2;
}

/**
 * Follows a rope from its start: a bridge or a chain must be crossed, and a hole leads to the hole of the same
 * colour. Every place has one way in and one way out, so no two ropes share an end.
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
      waypoints.push({ row, lane });
      lane = lane === low ? high : low;
      waypoints.push({ row, lane });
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

export function getCombinedAmidakujiRungs(
  baseRungs: AmidakujiRung[],
  teamRungs?: Partial<Record<TeamId, AmidakujiRung>>
): AmidakujiRung[] {
  const combined = [...baseRungs];
  if (teamRungs) {
    for (const r of Object.values(teamRungs)) {
      if (r && canPlaceAmidakujiRung(combined, r.row, r.gap)) {
        combined.push(r);
      }
    }
  }
  return combined;
}

/** The board as it is sent: one number per bridge, chain or hole, or it would outgrow a sync message. */
export type PackedAmidakuji = Omit<AmidakujiState, 'rungs' | 'holes'> & { rungs: number[]; holes: number[] };

const CHAIN_FLAG = 1000;

export function packAmidakuji(board: AmidakujiState): PackedAmidakuji {
  return {
    ...board,
    rungs: board.rungs.map((r) => r.row * 10 + r.gap + (r.isChain ? CHAIN_FLAG : 0)),
    holes: (board.holes ?? []).map((h) => h.pair * 1000 + h.row * 10 + h.lane),
  };
}

/** Undoes `packAmidakuji`; a board that was never packed stays as it is. */
export function unpackAmidakuji(board: AmidakujiState | PackedAmidakuji): AmidakujiState {
  return {
    ...board,
    rungs: (board.rungs ?? []).map((r) => {
      if (typeof r !== 'number') return r;
      const place = r % CHAIN_FLAG;
      const rung = { row: Math.floor(place / 10), gap: place % 10 };
      return r >= CHAIN_FLAG ? { ...rung, isChain: true } : rung;
    }),
    holes: (board.holes ?? []).map((h) =>
      typeof h === 'number'
        ? { pair: Math.floor(h / 1000), row: Math.floor((h % 1000) / 10), lane: h % 10 }
        : h
    ),
  };
}
