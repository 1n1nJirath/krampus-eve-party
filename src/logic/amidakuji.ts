import { AmidakujiOutcome, AmidakujiRung, TeamId } from '../types/game';

export const AMIDAKUJI_LANES = 6; // Lanes 1..6
export const AMIDAKUJI_ROWS = 5;  // Rows 0..4
export const AMIDAKUJI_GAPS = 5;  // Gaps 0..4 (gap g connects lane g+1 and g+2)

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
 * Generates 5 valid random base rungs (one per row or distributed validly) and shuffles the 6 outcomes:
 * 3x EXECUTE, 2x SAFE_150, 1x JACKPOT_300.
 */
export function generateAmidakujiState(): {
  rungs: AmidakujiRung[];
  outcomes: AmidakujiOutcome[];
} {
  const rungs: AmidakujiRung[] = [];
  for (let row = 0; row < AMIDAKUJI_ROWS; row++) {
    const validGaps: number[] = [];
    for (let gap = 0; gap < AMIDAKUJI_GAPS; gap++) {
      if (canPlaceAmidakujiRung(rungs, row, gap)) {
        validGaps.push(gap);
      }
    }
    if (validGaps.length > 0) {
      const pickedGap = validGaps[Math.floor(Math.random() * validGaps.length)];
      rungs.push({ row, gap: pickedGap });
    }
  }

  const outcomes: AmidakujiOutcome[] = [
    'EXECUTE',
    'EXECUTE',
    'EXECUTE',
    'SAFE_150',
    'SAFE_150',
    'JACKPOT_300',
  ];
  for (let i = outcomes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]];
  }

  return { rungs, outcomes };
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
