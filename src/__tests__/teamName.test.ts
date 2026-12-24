import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { applyPlayerAction } from '../logic/syncLogic';
import { findTeamUsingName, rollTeamName } from '../logic/teamName';
import { TeamId } from '../types/game';

const register = (state: typeof INITIAL_GAME_STATE, teamId: TeamId, name: string) =>
  applyPlayerAction(
    state,
    { actionId: `${teamId}-${name}`, type: 'REGISTER_TEAM', teamId, clientTimestamp: 1000, payload: { name } },
    1000
  );

describe('unique team names', () => {
  it('rejects a name another team registered, even with other spacing or case', () => {
    const first = register(structuredClone(INITIAL_GAME_STATE), 'team1', 'Santa มาช้า');
    expect(first.status).toBe('APPLIED');
    const second = register(first.nextState, 'team2', ' santaมาช้า! ');
    expect(second.status).toBe('REJECTED');
    expect(second.reason).toBe('TEAM_NAME_TAKEN');
    expect(second.nextState.teams.team2.isRegistered).toBeFalsy();
  });

  it('lets a team resubmit its own name, and frees a name once its team changes it', () => {
    let s = register(structuredClone(INITIAL_GAME_STATE), 'team1', 'ก').nextState;
    s = register({ ...s, processedActionIds: [] }, 'team1', 'ก').nextState;
    expect(findTeamUsingName(s.teams, 'ก', 'team1')).toBeNull();
    s = register(s, 'team1', 'ข').nextState;
    expect(register(s, 'team2', 'ก').status).toBe('APPLIED');
  });

  it('keeps Thai names that differ only by a vowel or tone mark apart', () => {
    const s = register(structuredClone(INITIAL_GAME_STATE), 'team1', 'ป่า').nextState;
    expect(findTeamUsingName(s.teams, 'ป้า', 'team2')).toBeNull();
  });

  it('rolls every free name once before repeating, never a taken one', () => {
    const { teams } = register(structuredClone(INITIAL_GAME_STATE), 'team1', 'A').nextState;
    const rolled: string[] = [];
    for (let i = 0; i < 3; i++) rolled.push(rollTeamName(['A', 'B', 'C', 'D'], teams, 'team2', rolled)!);
    expect([...rolled].sort()).toEqual(['B', 'C', 'D']);
    expect(rollTeamName(['A', 'B', 'C', 'D'], teams, 'team2', rolled)).not.toBe(rolled[2]);
    expect(rollTeamName(['A'], teams, 'team2', [])).toBeNull();
  });
});
