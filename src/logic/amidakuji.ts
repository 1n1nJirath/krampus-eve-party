import { AmidakujiOutcome, AmidakujiRung, TeamId } from '../types/game';

export const AMIDAKUJI_LANES = 6; // Lanes 1..6
export const AMIDAKUJI_ROWS = 10; // 10 bridge columns (0..9 left-to-right)
export const AMIDAKUJI_GAPS = 5;  // Gaps 0..4 (gap g connects lane g+1 and g+2)
/** 7 columns strictly reserved for Krampus's 14-16 chaotic pre-built bridges */
export const AMIDAKUJI_KRAMPUS_COLS = [0, 2, 3, 5, 6, 8, 9] as const;
/** 3 spacious dedicated zones (ซ้าย / กลาง / ขวา) left 100% free of Krampus bridges -> 15 guaranteed open '+' slots */
export const AMIDAKUJI_SPECTATOR_COLS = [1, 4, 7] as const;

export interface AmidakujiTraceResult {
  startLane: number;
  endLane: number;
  outcome: AmidakujiOutcome;
  /** Normalized SVG coordinates (x in 0..100, y in 0..100) for step-by-step path animation */
  waypoints: Array<{ x: number; y: number }>;
}

/**
 * Checks whether a horizontal rung at `(row, gap)` satisfies the Amidakuji validity rule:
 * no two rungs on the same row can occupy the same gap or adjacent gaps (`|gapA - gapB| <= 1`).
 */
export function canPlaceAmidakujiRung(
  existingRungs: AmidakujiRung[],
  row: number,
  gap: number
): boolean {
  if (row < 0 || row >= AMIDAKUJI_ROWS || gap < 0 || gap >= AMIDAKUJI_GAPS) {
    return false;
  }
  return !existingRungs.some((r) => r.row === row && Math.abs(r.gap - gap) <= 1);
}

/**
 * Generates 14-16 valid non-adjacent Krampus bridges strictly inside the 7 Krampus columns
 * (`[0, 2, 3, 5, 6, 8, 9]`), leaving the 3 dedicated spectator columns (`[1, 4, 7]`) 100% free
 * so spectators always have 15 guaranteed diverse '+' slots spanning all 5 track pairs!
 */
export function generateAmidakujiState(
  rng: () => number = Math.random
): {
  rungs: AmidakujiRung[];
  outcomes: AmidakujiOutcome[];
} {
  let bestRungs: AmidakujiRung[] = [];

  const outcomes: AmidakujiOutcome[] = [
    'EXECUTE',
    'EXECUTE',
    'EXECUTE',
    'SAFE_150',
    'SAFE_150',
    'JACKPOT_300',
  ];
  for (let i = outcomes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]];
  }

  for (let attempt = 0; attempt < 30; attempt++) {
    const rungs: AmidakujiRung[] = [];
    const targetCount = 15 + Math.floor(rng() * 3); // 15..17 bridges strictly in Krampus columns

    // Pass 1: Place 2 non-adjacent bridges in each of the 7 Krampus columns (14 bridges)
    for (const row of AMIDAKUJI_KRAMPUS_COLS) {
      for (let k = 0; k < 2; k++) {
        const validGaps: number[] = [];
        for (let gap = 0; gap < AMIDAKUJI_GAPS; gap++) {
          if (canPlaceAmidakujiRung(rungs, row, gap)) {
            validGaps.push(gap);
          }
        }
        if (validGaps.length > 0) {
          const pickedGap = validGaps[Math.floor(rng() * validGaps.length)];
          rungs.push({ row, gap: pickedGap });
        }
      }
    }

    // Pass 2: Top up remaining slots strictly inside AMIDAKUJI_KRAMPUS_COLS up to targetCount (14..16)
    const candidates: Array<{ row: number; gap: number }> = [];
    for (const row of AMIDAKUJI_KRAMPUS_COLS) {
      for (let gap = 0; gap < AMIDAKUJI_GAPS; gap++) {
        candidates.push({ row, gap });
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const c of candidates) {
      if (rungs.length >= targetCount) break;
      if (canPlaceAmidakujiRung(rungs, c.row, c.gap)) {
        rungs.push(c);
      }
    }

    bestRungs = rungs;
    // Verify every lane 1..6 makes >= 3 vertical turns (waypoints = start + end + 2*turns >= 8)
    const allHaveEnoughTurns = Array.from({ length: AMIDAKUJI_LANES }, (_, i) => i + 1).every(
      (lane) => traceAmidakujiPath(lane, rungs, outcomes).waypoints.length >= 8
    );
    if (rungs.length >= 14 && rungs.length <= 16 && allHaveEnoughTurns) {
      break;
    }
  }

  return { rungs: bestRungs, outcomes };
}

/**
 * Deterministic Amidakuji path tracer from top lane (`1..6`) through rows `0..4`.
 * Guarantees a 1-to-1 bijection across all 6 lanes when rungs obey the non-adjacent row rule.
 */
export function traceAmidakujiPath(
  startLane: number,
  rungs: AmidakujiRung[],
  outcomes: AmidakujiOutcome[]
): AmidakujiTraceResult {
  const clampedStart = Math.max(1, Math.min(AMIDAKUJI_LANES, Math.round(startLane)));
  let currentLane = clampedStart; // 1..6

  const laneToX = (lane: number) => ((lane - 0.5) / AMIDAKUJI_LANES) * 100;
  const rowToY = (row: number) => 12 + ((row + 0.5) / AMIDAKUJI_ROWS) * 76;

  const waypoints: Array<{ x: number; y: number }> = [
    { x: laneToX(currentLane), y: 4 },
  ];

  for (let row = 0; row < AMIDAKUJI_ROWS; row++) {
    const y = rowToY(row);
    // Check if a rung on this row connects currentLane to right (gap = currentLane - 1) or left (gap = currentLane - 2)
    const rightRung = rungs.find((r) => r.row === row && r.gap === currentLane - 1);
    const leftRung = rungs.find((r) => r.row === row && r.gap === currentLane - 2);

    if (rightRung) {
      waypoints.push({ x: laneToX(currentLane), y });
      currentLane += 1;
      waypoints.push({ x: laneToX(currentLane), y });
    } else if (leftRung) {
      waypoints.push({ x: laneToX(currentLane), y });
      currentLane -= 1;
      waypoints.push({ x: laneToX(currentLane), y });
    }
  }

  waypoints.push({ x: laneToX(currentLane), y: 96 });
  const outcome = outcomes[currentLane - 1] || 'EXECUTE';

  return {
    startLane: clampedStart,
    endLane: currentLane,
    outcome,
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
