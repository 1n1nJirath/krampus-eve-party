import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, INITIAL_TEAMS } from '../data/initialData';
import { LONG_BREAK_MS, clearTeamsForNewGame, hasBeenPlayed, isLeftBehind } from '../logic/newGame';

const played = () => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.teams.team1, {
    name: 'ชื่อที่ลองเล่น', motto: 'คำขวัญเก่า', icon: '🐐', isRegistered: true, coins: 2400, shields: 0,
  });
  state.teams.team1.members = [{ ...state.teams.team1.members![0], name: 'สมาชิกใหม่' }];
  state.teams.team1.roster = ['สมาชิกใหม่'];
  return state;
};

describe('a new game', () => {
  it('forgets what the gangs called themselves and own, but not who is in them', () => {
    const { team1 } = clearTeamsForNewGame(played().teams);
    const { name, motto, icon, coins, shields } = INITIAL_TEAMS.team1;
    expect(team1).toMatchObject({ name, motto, icon, coins, shields, isRegistered: false });
    expect(team1.roster).toEqual(['สมาชิกใหม่']);
    expect(team1.members!.map((m) => m.name)).toEqual(['สมาชิกใหม่']);
  });

  it('is offered after a long break, and only if there is something to go on with', () => {
    const state = played();
    expect(hasBeenPlayed(INITIAL_GAME_STATE)).toBe(false);
    expect(hasBeenPlayed(state)).toBe(true);
    expect(isLeftBehind(state, 0, LONG_BREAK_MS - 1)).toBe(false);
    expect(isLeftBehind(state, 0, LONG_BREAK_MS)).toBe(true);
    expect(isLeftBehind({ ...state, teams: clearTeamsForNewGame(state.teams) }, 0, LONG_BREAK_MS)).toBe(false);
  });
});
