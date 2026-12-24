import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE } from '../data/initialData';
import { getPhoneCue, isDoneForNow } from '../logic/phoneCueLogic';
import type { KrampusGameState, LastManStandingState } from '../types/game';

const vote = (more: Partial<LastManStandingState> = {}): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, { gameStage: 'TRIVIA_MURDER', status: 'ACTIVE', briefingOpen: false });
  const lms = createInitialLastManState(state.teams);
  lms.teamStates.team3.inKillingFloor = true;
  Object.assign(lms, { phase: 'PART1_MINIGAME', activeMinigame: 'DARE_VOTE', ...more });
  state.round.lastMan = lms;
  return state;
};

describe('What a phone feels', () => {
  it('buzzes only the gangs that have to vote, until they have voted', () => {
    const [before, open] = [vote({ phase: 'PART1_MINIGAME_POSTER' }), vote()];
    expect(getPhoneCue(before, open, 'team1')).toBe('your-turn');
    expect(getPhoneCue(before, open, 'team3')).toBeNull();
    expect(isDoneForNow(open, 'team1')).toBe(false);
    expect(isDoneForNow(open, 'team3')).toBe(true);
    const voted = vote({ dareVotes: { team1: 'SPARE' } });
    expect(isDoneForNow(voted, 'team1')).toBe(true);
    expect(getPhoneCue(open, voted, 'team1')).toBe('sent');
    expect(getPhoneCue(open, voted, 'team2')).toBeNull();
  });

  it('hurts the gang that loses a heart or its body, and cheers the one that comes back', () => {
    const before = vote();
    before.round.lastMan!.teamStates.team2.isGhost = true;
    const after = structuredClone(before);
    after.round.lastMan!.teamStates.team3.hearts -= 1;
    after.round.lastMan!.teamStates.team4.isGhost = true;
    after.round.lastMan!.teamStates.team2.isGhost = false;
    expect(getPhoneCue(before, after, 'team3')).toBe('hurt');
    expect(getPhoneCue(before, after, 'team4')).toBe('hurt');
    expect(getPhoneCue(before, after, 'team2')).toBe('joy');
    expect(getPhoneCue(before, after, 'team1')).toBeNull();
  });
});
