import { describe, expect, it } from 'vitest';
import { walkStairs, type StairsWalker } from '../logic/stairsWalk';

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
    const strides = walkStairs([walker(1, 23, [Y, Y, Y], ghost), walker(2, 24, [N, N])]);
    expect(strides[0].swaps).toHaveLength(1);
    expect(strides[1].steps.team1).toBe(25);
    expect(strides[1].ghostsAfter.team1).toBe(false);
  });

  it('has room for one on the throne: the fastest of those who arrive together', () => {
    const [first] = walkStairs([
      walker(1, 24, [Y, Y], { answeredInMs: 900 }),
      walker(2, 24, [Y, Y], { answeredInMs: 300 }),
      walker(3, 23, [Y, Y]),
    ]);
    expect(first.steps).toMatchObject({ team1: 24, team2: 25, team3: 24 });
    const taken = walkStairs([walker(1, 23, [Y, Y])], true);
    expect(taken[1].steps.team1).toBe(24);
  });

  it('lets a runner climb double, or fall to below where it began', () => {
    const strides = walkStairs([
      walker(1, 5, [Y, Y], { isRun: true }),
      walker(2, 12, [Y, N], { isRun: true }),
      walker(3, 0, [N, Y], { isRun: true }),
    ]);
    expect(strides[0].steps).toMatchObject({ team1: 7, team2: 14, team3: 0 });
    expect(strides[1].steps).toMatchObject({ team1: 9, team2: 11, team3: 0 });
    expect(strides[1].moves).toMatchObject({ team1: 'dash', team2: 'tumble' });
    // It isn't on the throne before the last statement
    const close = walkStairs([walker(4, 23, [Y, N], { isRun: true })]);
    expect(close.map((s) => s.steps.team4)).toEqual([24, 22]);
  });
});
