import { describe, expect, it } from 'vitest';
import {
  AMIDAKUJI_LANES,
  canPlaceAmidakujiRung,
  generateAmidakujiState,
  traceAmidakujiPath,
} from '../logic/amidakuji';

describe('Krampus Amidakuji Pure Logic', () => {
  it('generates 5 valid non-adjacent rungs and 6 shuffled outcomes (3 EXECUTE, 2 SAFE_150, 1 JACKPOT_300)', () => {
    const { rungs, outcomes } = generateAmidakujiState();
    expect(rungs).toHaveLength(5);
    expect(outcomes).toHaveLength(6);
    expect(outcomes.filter((o) => o === 'EXECUTE')).toHaveLength(3);
    expect(outcomes.filter((o) => o === 'SAFE_150')).toHaveLength(2);
    expect(outcomes.filter((o) => o === 'JACKPOT_300')).toHaveLength(1);
  });

  it('enforces non-adjacent horizontal rung rule on the same row', () => {
    const existing = [{ row: 1, gap: 2 }];
    expect(canPlaceAmidakujiRung(existing, 1, 2)).toBe(false); // same gap
    expect(canPlaceAmidakujiRung(existing, 1, 1)).toBe(false); // adjacent left
    expect(canPlaceAmidakujiRung(existing, 1, 3)).toBe(false); // adjacent right
    expect(canPlaceAmidakujiRung(existing, 1, 0)).toBe(true);  // non-adjacent
    expect(canPlaceAmidakujiRung(existing, 1, 4)).toBe(true);  // non-adjacent
    expect(canPlaceAmidakujiRung(existing, 2, 2)).toBe(true);  // different row
    expect(canPlaceAmidakujiRung(existing, -1, 0)).toBe(false);
    expect(canPlaceAmidakujiRung(existing, 0, 5)).toBe(false);
  });

  it('guarantees a deterministic 1-to-1 bijection across all 6 lanes', () => {
    const { rungs, outcomes } = generateAmidakujiState();
    const endLanes = new Set<number>();
    for (let lane = 1; lane <= AMIDAKUJI_LANES; lane++) {
      const res = traceAmidakujiPath(lane, rungs, outcomes);
      endLanes.add(res.endLane);
      expect(res.waypoints.length).toBeGreaterThanOrEqual(2);
    }
    expect(endLanes.size).toBe(AMIDAKUJI_LANES);
  });
});
