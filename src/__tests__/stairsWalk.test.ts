import { describe, expect, it } from 'vitest';
import { getArrival, walkStairs, type StairsWalker } from '../logic/stairsWalk';

const walker = (
  n: 1 | 2 | 3 | 4,
  step: number,
  hits: boolean[] | null,
  more: Partial<StairsWalker> = {}
): StairsWalker => ({ teamId: `team${n}`, step, hits, isGhost: false, answeredInMs: 1000, ...more });
const ghost = { isGhost: true };
const [Y, N] = [true, false];

describe('Walking up the stairs together', () => {
  it('swaps as soon as a ghost stands on the step of a living gang, and both walk on', () => {
    const strides = walkStairs([walker(1, 5, [N, Y]), walker(2, 4, [Y, N, Y], ghost)]);
    expect(strides[0].swaps).toEqual([{ ghostTeamId: 'team2', humanTeamId: 'team1', atStep: 5 }]);
    expect(strides[2]).toMatchObject({
      steps: { team1: 6, team2: 6 },
      ghostsAfter: { team1: true, team2: false },
    });
    // Once per question, even though they end up side by side again
    expect(strides.flatMap((s) => s.swaps)).toHaveLength(1);
  });

  it('counts gangs that pass each other as met', () => {
    const [first] = walkStairs([walker(1, 6, null), walker(2, 5, [Y, N, N], ghost)]);
    expect(first.steps).toEqual({ team1: 5, team2: 6 });
    expect(first.swaps).toHaveLength(1);
  });

  it('leaves gangs alone that never share a step, also when the ghost is far ahead', () => {
    const strides = walkStairs([walker(1, 3, [Y, Y]), walker(2, 9, [Y, Y, Y], ghost)]);
    expect(strides.flatMap((s) => s.swaps)).toEqual([]);
  });

  it('gives the body to the ghost that answered first', () => {
    const [first] = walkStairs([
      walker(1, 5, [N, N]),
      walker(2, 4, [Y, N, N], { ...ghost, answeredInMs: 900 }),
      walker(3, 4, [Y, N, N], { ...ghost, answeredInMs: 300 }),
    ]);
    expect(first.swaps.map((s) => s.ghostTeamId)).toEqual(['team3']);
  });

  it('keeps ghosts off the throne unless they take a body first', () => {
    const alone = walkStairs([walker(1, 24, [Y, Y, Y], ghost)]);
    expect(alone[2].steps.team1).toBe(24.5);
    expect(getArrival(alone, 'team1')).toBe(Infinity);
    const strides = walkStairs([walker(1, 23, [Y, Y, Y], ghost), walker(2, 24, [N, N])]);
    expect(strides[0].swaps).toHaveLength(1);
    expect(getArrival(strides, 'team1')).toBe(1);
  });
});
