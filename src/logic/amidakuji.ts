import { AmidakujiHole, AmidakujiOutcome, AmidakujiRung, TeamId } from '../types/game';

export const AMIDAKUJI_LANES = 6; // Lanes 1..6
export const AMIDAKUJI_ROWS = 18; // Places along the ropes, from the start (0) to the end (17)
export const AMIDAKUJI_GAPS = 5; // Gaps 0..4 (gap g connects lane g+1 and g+2)
/** Three places are left free of Krampus's bridges and holes, so the gangs always find room for theirs. */
export const AMIDAKUJI_SPECTATOR_COLS = [4, 9, 14] as const;
export const AMIDAKUJI_KRAMPUS_COLS = [0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16, 17] as const;
export const AMIDAKUJI_HOLE_PAIRS = 3;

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

/**
 * Checks whether a bridge fits at `(row, gap)`: no other bridge at the same place may touch either of
 * its ropes, and neither may a hole.
 */
export function canPlaceAmidakujiRung(
  existingRungs: AmidakujiRung[],
  row: number,
  gap: number,
  holes: AmidakujiHole[] = []
): boolean {
  if (row < 0 || row >= AMIDAKUJI_ROWS || gap < 0 || gap >= AMIDAKUJI_GAPS) {
    return false;
  }
  return (
    !existingRungs.some((r) => r.row === row && Math.abs(r.gap - gap) <= 1) &&
    !holes.some((h) => h.row === row && (h.lane === gap + 1 || h.lane === gap + 2))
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

/** Two holes per colour, at least two ropes apart, no two of them close enough to be mixed up. */
function digHoles(rng: () => number): AmidakujiHole[] {
  const holes: AmidakujiHole[] = [];
  const isFree = (row: number, lane: number) =>
    holes.every((h) => Math.abs(h.row - row) + Math.abs(h.lane - lane) >= 3);
  // One pair in each third of the board
  for (let pair = 0; pair < AMIDAKUJI_HOLE_PAIRS; pair++) {
    const rows = AMIDAKUJI_KRAMPUS_COLS.filter((row) => Math.floor(row / 6) === pair && row > 0);
    const spots = shuffled(
      rows.flatMap((row) => Array.from({ length: AMIDAKUJI_LANES }, (_, i) => ({ row, lane: i + 1 }))),
      rng
    );
    const first = spots.find((s) => isFree(s.row, s.lane));
    const second =
      first &&
      spots.find(
        (s) => isFree(s.row, s.lane) && Math.abs(s.lane - first.lane) >= 2 && Math.abs(s.row - first.row) <= 2
      );
    if (first && second) holes.push({ pair, ...first }, { pair, ...second });
  }
  return holes;
}

/**
 * Hangs 19 to 23 bridges, digs three pairs of holes, and shuffles what waits at the ends. Every rope
 * takes at least three turns, and at least two ropes lead into a hole.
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

  for (let attempt = 0; attempt < 60; attempt++) {
    holes = digHoles(rng);
    rungs = [];
    const targetCount = 19 + Math.floor(rng() * 5);
    // The first pass gives every place a bridge, the second fills up
    for (const row of [...AMIDAKUJI_KRAMPUS_COLS, ...shuffled(AMIDAKUJI_KRAMPUS_COLS, rng)]) {
      if (rungs.length >= targetCount) break;
      // Two bridges in a row between the same ropes would only lead back
      const gaps = Array.from({ length: AMIDAKUJI_GAPS }, (_, gap) => gap).filter(
        (gap) =>
          canPlaceAmidakujiRung(rungs, row, gap, holes) &&
          !rungs.some((r) => r.gap === gap && Math.abs(r.row - row) <= 2)
      );
      if (gaps.length > 0) rungs.push({ row, gap: gaps[Math.floor(rng() * gaps.length)] });
    }
    const paths = Array.from({ length: AMIDAKUJI_LANES }, (_, i) =>
      traceAmidakujiPath(i + 1, rungs, outcomes, holes)
    );
    if (
      rungs.length >= 19 &&
      holes.length === AMIDAKUJI_HOLE_PAIRS * 2 &&
      paths.every((path) => path.waypoints.length >= 8) &&
      paths.filter((path) => path.waypoints.some((p) => p.isJump)).length >= 2
    ) {
      break;
    }
  }

  return { rungs, holes, outcomes };
}

/**
 * Follows a rope from its start: a bridge must be crossed, and a hole leads to the hole of the same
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
    const isRight = rungs.some((r) => r.row === row && r.gap === lane - 1);
    const isLeft = !isRight && rungs.some((r) => r.row === row && r.gap === lane - 2);
    if (isRight || isLeft) {
      waypoints.push({ row, lane });
      lane += isRight ? 1 : -1;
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
