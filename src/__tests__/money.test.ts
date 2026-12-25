import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, scoreChronoTeam } from '../data/initialData';
import { applyOfflineChairRewardsToState } from '../logic/adminFlowLogic';
import { getChronoLoss, takeCoins } from '../logic/money';
import { chargeNoAnswer } from '../logic/noAnswer';

describe('What a gang can lose in room 2', () => {
  it('takes 50 per unit from 3 units on, 300 at most, and twice that on a bloody night', () => {
    expect([3, 5, 6, 40].map(getChronoLoss)).toEqual([150, 250, 300, 300]);
    const round = { ...INITIAL_GAME_STATE.round, targetYear: 2010 };
    expect(scoreChronoTeam(round, 'team1', 2013, 3).delta).toBe(-150);
    const bloody = {
      ...round,
      chronoSubRound: 'CHRONO_SUB2_TRAP' as const,
      chronoActiveEvent: 'DOUBLE_BLOOD' as const,
      chronoTrapsPlaced: { team2: { team1: 1 } },
    } as typeof round;
    expect(scoreChronoTeam(bloody, 'team1', 1990, 20).delta).toBe(-600);
  });

  it('never takes more than a gang has', () => {
    const team = { coins: 120 };
    expect(takeCoins(team, 300)).toBe(120);
    expect(team.coins).toBe(0);
    const state = structuredClone(INITIAL_GAME_STATE);
    state.teams.team1.coins = 40;
    // The fine is told in full, though the gang had less
    expect(chargeNoAnswer(state, 'team1')).toBe(100);
    expect(state.teams.team1.coins).toBe(0);
  });

  it('gives back only what was really paid when the chairs are counted again', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    Object.assign(state.round, {
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
      yearMin: 2010,
      yearMax: 2019,
      targetYear: 2019,
      chairAssignments: { 0: ['team1'], 9: ['team2'] },
      chairAbsent: ['team3', 'team4'],
    });
    state.teams.team1.coins = 100;
    const first = applyOfflineChairRewardsToState(state, 1).nextState;
    expect(first.teams.team1.coins).toBe(0);
    const again = applyOfflineChairRewardsToState(first, 2, { allowReaward: true }).nextState;
    expect(again.teams).toEqual(first.teams);
  });
});
