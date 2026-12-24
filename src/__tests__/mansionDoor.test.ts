import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, TEAM_ORDER } from '../data/initialData';
import { getKnocks, haveAllKnocked } from '../logic/mansionDoor';
import { getMcCue } from '../logic/mcCues';
import { getScreenSounds } from '../logic/screenSounds';
import { applyPlayerAction, rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState, TeamId } from '../types/game';

const atDoor = (): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, { gameStage: 'WORLD_MAP', introStep: 'MANSION', status: 'IDLE' });
  return state;
};
let presses = 0;
const knock = (state: KrampusGameState, teamId: TeamId) =>
  applyPlayerAction(
    state,
    {
      type: 'KNOCK_MANSION_DOOR',
      teamId,
      payload: {},
      actionId: `knock-${presses++}`,
      clientTimestamp: Date.now(),
    },
    Date.now()
  );

describe('knocking on the mansion door', () => {
  it('counts every knock and reaches the other screens', () => {
    const { nextState } = knock(knock(atDoor(), 'team2').nextState, 'team2');
    const synced = rehydrateStateFromLocal(stripStaticDataForSync(nextState));
    expect(getKnocks(synced.round, 'team2')).toBe(2);
    expect(haveAllKnocked(synced.round)).toBe(false);
    expect(getMcCue(nextState).waitingFor).toEqual(['team1', 'team3', 'team4']);
  });

  it('is refused anywhere but at the door', () => {
    const inside = atDoor();
    inside.round.introStep = 'HALL';
    expect(knock(inside, 'team1').status).toBe('REJECTED');
  });

  it('is heard, and the door opens once, after the last gang', () => {
    let state = atDoor();
    const heard = [...TEAM_ORDER, 'team1' as const].map((tid) => {
      const before = state;
      state = knock(state, tid).nextState;
      return getScreenSounds(before, state).map((s) => s.name);
    });
    expect(heard).toEqual([
      ['mansion-knock'],
      ['mansion-knock'],
      ['mansion-knock'],
      ['mansion-knock', 'mansion-ajar'],
      ['mansion-knock'],
    ]);
  });
});
