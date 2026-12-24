import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE } from '../data/initialData';
import {
  DARE_SPIN_MS,
  getAccused,
  getBallots,
  getDareShow,
  getDareWheelRot,
} from '../logic/dareShow';
import { resolveGame4Minigame } from '../logic/game4';
import { getScreenSounds } from '../logic/screenSounds';
import type { KrampusGameState, LastManStandingState, TeamId } from '../types/game';

const TEAMS: TeamId[] = ['team1', 'team2', 'team3', 'team4'];

const vote = (dareVotes: LastManStandingState['dareVotes']): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  TEAMS.forEach((tid) => {
    state.teams[tid].isRegistered = true;
  });
  Object.assign(state.round, { gameStage: 'TRIVIA_MURDER', status: 'ACTIVE' });
  const lms = createInitialLastManState(state.teams);
  Object.assign(lms, { phase: 'PART1_MINIGAME', activeMinigame: 'DARE_VOTE', dareVotes });
  lms.teamStates.team3.inKillingFloor = true;
  state.round.lastMan = lms;
  return state;
};
const reveal = (state: KrampusGameState) => resolveGame4Minigame(structuredClone(state), 1000, () => 0);

describe('Execution vote of game 4', () => {
  it('opens the ballots so that the sides stay level for as long as they can', () => {
    const ballots = getBallots({ team1: 'EXECUTE', team2: 'EXECUTE', team4: 'SPARE' });
    expect(ballots.map((b) => b.vote)).toEqual(['SPARE', 'EXECUTE', 'EXECUTE']);
  });

  it('still knows who was judged, and how, after the floor is emptied', () => {
    const before = vote({ team1: 'EXECUTE', team2: 'EXECUTE', team4: 'SPARE' });
    expect(getAccused(before.round.lastMan!, TEAMS)).toEqual(['team3']);
    const after = reveal(before).round.lastMan!;
    expect(after.teamStates.team3.inKillingFloor).toBe(false);
    expect(getAccused(after, TEAMS)).toEqual(['team3']);
    expect(after.dareTieBreakResults).toEqual({ team3: 'EXECUTE' });
  });

  it('shows the result only after the last ballot, or once the wheel has stopped', () => {
    const before = vote({ team1: 'SPARE', team2: 'SPARE', team4: 'EXECUTE' });
    expect(getDareShow(before.round)).toBeNull();
    const show = getDareShow(reveal(before).round)!;
    expect(show.ballotsMs).toHaveLength(3);
    expect(show.resultMs).toBeGreaterThan(show.ballotsMs[2] + 1000);

    const tied = reveal(vote({ team1: 'SPARE', team2: 'EXECUTE' }));
    expect(tied.round.lastMan!.dareTieBreakerActive).toBe(true);
    expect(getDareShow(tied.round)).toBeNull();
    expect(getDareShow(reveal(tied).round)?.fallMs).toBeGreaterThan(DARE_SPIN_MS);
  });

  it('hears each ballot and the tie, and leaves the lost heart to the show', () => {
    const names = (a: KrampusGameState, b: KrampusGameState) =>
      getScreenSounds(a, b).map((s) => s.name);
    const one = vote({ team1: 'EXECUTE' });
    expect(names(vote({}), one)).toEqual(['lock']);
    const tie = vote({ team1: 'SPARE', team2: 'EXECUTE' });
    expect(names(tie, reveal(tie))).toEqual(['laugh']);
    expect(names(one, reveal(one))).toEqual([]);
  });

  it('stops the wheel on the drawn wedge after hanging on its neighbour or on itself', () => {
    for (const isSlippingOver of [true, false]) {
      const rot = (t: number) => getDareWheelRot(t, 1800, 36, isSlippingOver);
      expect(rot(0)).toBeCloseTo(0);
      expect(rot(1)).toBeCloseTo(1800);
      // The edges of the drawn wedge are 18 degrees either side
      for (let t = 0.58; t <= 0.71; t += 0.005) {
        expect(Math.abs(rot(t) - 1800) > 18).toBe(isSlippingOver);
      }
      for (let t = 0.81; t <= 1; t += 0.005) expect(Math.abs(rot(t) - 1800)).toBeLessThan(18);
    }
  });
});
