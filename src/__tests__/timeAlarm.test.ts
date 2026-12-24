import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { didClockRunOut, getAlarmDeadline } from '../logic/timeAlarm';
import type { KrampusGameState, TeamSubmission } from '../types/game';

function running(round: Partial<KrampusGameState['round']> = {}): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, {
    gameStage: 'TIMEJINX',
    status: 'ACTIVE',
    isTimerRunning: true,
    timerStartedAt: 0,
    timerEndAt: 30_000,
    ...round,
  });
  return state;
}

describe('time alarm', () => {
  it('counts to the end of the running clock', () => {
    expect(getAlarmDeadline(running())).toBe(30_000);
    expect(getAlarmDeadline(running({ timerEndAt: null, durationSeconds: 20 }))).toBe(20_000);
  });

  it('stays quiet while the clock is stopped or everyone is on a break', () => {
    expect(getAlarmDeadline(running({ isTimerRunning: false }))).toBeNull();
    expect(getAlarmDeadline(running({ status: 'LOCKED' }))).toBeNull();
    expect(getAlarmDeadline(running({ isIntermission: true }))).toBeNull();
  });

  it('stays quiet in 2.2 once every team has thrown', () => {
    const state = running({ chronoPhase: 'TRAP_PLACEMENT' });
    expect(getAlarmDeadline(state)).toBe(30_000);
    for (const id of ['team1', 'team2', 'team3', 'team4'] as const) {
      state.teams[id].isRegistered = true;
      state.submissions[id] = { teamId: id } as TeamSubmission;
    }
    expect(getAlarmDeadline(state)).toBeNull();
  });

  it('tells a clock that ran out from one the GM stopped early', () => {
    expect(didClockRunOut(30_000, 30_050)).toBe(true);
    expect(didClockRunOut(30_000, 29_700)).toBe(true);
    expect(didClockRunOut(30_000, 26_000)).toBe(false);
  });
});
