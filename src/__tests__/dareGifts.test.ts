import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import { sumDareGifts } from '../logic/dareGifts';
import { getScreenSounds } from '../logic/screenSounds';
import { applyPlayerAction, rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState, PlayerActionEvent, TeamId } from '../types/game';

const voting = (): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.teamTokenLockEnabled = false;
  Object.assign(state.round, { gameStage: 'TRIVIA_MURDER', status: 'ACTIVE', isTimerRunning: false });
  state.round.lastMan = {
    ...createInitialLastManState(state.teams),
    phase: 'PART1_MINIGAME',
    activeMinigame: 'DARE_VOTE',
  };
  state.round.lastMan.teamStates.team1.inKillingFloor = true;
  state.teams.team1.coins = 700;
  state.teams.team3.coins = 100;
  return state;
};
let nr = 0;
const give = (state: KrampusGameState, from: TeamId, toTeamId: unknown, amount: unknown, id = `g${nr++}`) =>
  applyPlayerAction(
    state,
    {
      actionId: id,
      type: 'LMS_MINIGAME_ACTION',
      teamId: from,
      payload: { subType: 'DARE_GIFT', toTeamId, amount },
      clientSentAt: 1,
    } as unknown as PlayerActionEvent,
    1000
  );

describe('Money from under the blade', () => {
  it('moves at once, as often as the gang likes, and never twice for one press', () => {
    const start = voting();
    const once = give(start, 'team1', 'team3', 250, 'same');
    expect(once.status).toBe('APPLIED');
    expect(give(once.nextState, 'team1', 'team3', 250, 'same').status).toBe('DUPLICATE');
    const twice = give(once.nextState, 'team1', 'team3', 450).nextState;
    expect([twice.teams.team1.coins, twice.teams.team3.coins]).toEqual([0, 800]);
    expect(sumDareGifts(twice.round.lastMan!.dareGifts)).toEqual([{ from: 'team1', to: 'team3', amount: 700 }]);
    expect(twice.round.lastMan!.dareGifts!.map((g) => g.id)).toEqual([1, 2]);
    // The coins on the big screen have their own sound
    expect(getScreenSounds(start, once.nextState).map((s) => s.name)).not.toContain('coin-up');
    const wire = JSON.parse(JSON.stringify(stripStaticDataForSync(twice)));
    expect(rehydrateStateFromLocal(wire).round.lastMan!.dareGifts).toHaveLength(2);
  });

  it('takes only money the gang has, and only from a gang under the blade', () => {
    for (const amount of [701, 0, -50, 10.5, '100', undefined, NaN]) {
      expect(give(voting(), 'team1', 'team3', amount).status).toBe('REJECTED');
    }
    expect(give(voting(), 'team1', 'team1', 100).status).toBe('REJECTED');
    expect(give(voting(), 'team1', 'team9', 100).status).toBe('REJECTED');
    expect(give(voting(), 'team3', 'team1', 50).status).toBe('REJECTED');
  });

  it('is over with the vote', () => {
    const tied = voting();
    tied.round.lastMan!.dareTieBreakerActive = true;
    expect(give(tied, 'team1', 'team3', 100).status).toBe('REJECTED');
    const late = voting();
    Object.assign(late.round, { isTimerRunning: true, timerEndAt: 500 });
    expect(give(late, 'team1', 'team3', 100).status).toBe('REJECTED');
  });
});
