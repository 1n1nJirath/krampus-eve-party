import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE } from '../data/initialData';
import {
  EXTRA_TIME_PRICE,
  getExtraTimeBlock,
  getExtraTimeWindowMs,
  getRoundForTeam,
  isExtraTimePhase,
  trackExtraTimeWindow,
} from '../logic/extraTime';
import { applyPlayerAction } from '../logic/syncLogic';
import { KrampusGameState, PlayerActionEvent, TeamId } from '../types/game';

const END = 61_000;

function running(): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, {
    gameStage: 'TIMEJINX',
    chronoSubRound: 'CHRONO_SUB1_CLASSIC',
    status: 'ACTIVE',
    isTimerRunning: true,
    durationSeconds: 60,
    timerStartedAt: 1_000,
    timerEndAt: END,
  });
  for (const team of Object.values(state.teams)) team.coins = 1_000;
  return state;
}

function runOut(state: KrampusGameState, at = END): KrampusGameState {
  const locked = structuredClone(state);
  Object.assign(locked.round, {
    status: 'LOCKED',
    isTimerRunning: false,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: 0,
  });
  return trackExtraTimeWindow(state, locked, at);
}

let seq = 0;
function act(
  state: KrampusGameState,
  type: PlayerActionEvent['type'],
  teamId: TeamId,
  now: number,
  payload: Record<string, unknown> = {}
) {
  const actionId = `x${++seq}`;
  const event = {
    type,
    teamId,
    payload,
    clientTimestamp: now,
    actionId,
    teamToken: state.teamSessionTokens?.[teamId],
  } as PlayerActionEvent;
  const result = applyPlayerAction(state, event, now);
  return { ...result, nextState: trackExtraTimeWindow(state, result.nextState, now) };
}

describe('Paid extra time', () => {
  it('sells 15 seconds for 300 to the first team only', () => {
    const open = runOut(running());
    const bought = act(open, 'BUY_EXTRA_TIME', 'team1', END + 5_000);
    expect(bought.status).toBe('APPLIED');
    expect(bought.nextState.teams.team1.coins).toBe(1_000 - EXTRA_TIME_PRICE);
    expect(bought.nextState.round.status).toBe('ACTIVE');
    expect(bought.nextState.round.timerEndAt).toBe(END + 20_000);

    const late = act(bought.nextState, 'BUY_EXTRA_TIME', 'team2', END + 5_001);
    expect(late.reason).toBe('EXTRA_TIME_TAKEN');
    expect(late.nextState.teams.team2.coins).toBe(1_000);
  });

  it('closes 15 seconds after the clock runs out', () => {
    const open = runOut(running());
    expect(getExtraTimeWindowMs(open.round, END + 14_999)).toBe(1);
    expect(getExtraTimeWindowMs(open.round, END + 15_000)).toBe(0);
    expect(act(open, 'BUY_EXTRA_TIME', 'team1', END + 17_000).reason).toBe('EXTRA_TIME_CLOSED');
  });

  it('accepts an answer from the buying team only, then locks without a second sale', () => {
    const open = runOut(running());
    const bought = act(open, 'BUY_EXTRA_TIME', 'team1', END + 1_000).nextState;
    expect(getRoundForTeam(bought.round, 'team2').status).toBe('LOCKED');
    expect(getRoundForTeam(bought.round, 'team1').status).toBe('ACTIVE');
    expect(act(bought, 'SUBMIT_ANSWER', 'team2', END + 2_000, { value: 1999 }).reason).toBe(
      'EXTRA_TIME_TAKEN'
    );

    const answered = act(bought, 'SUBMIT_ANSWER', 'team1', END + 2_000, { value: 1999 }).nextState;
    expect(answered.submissions.team1?.elapsedMs).toBeGreaterThan(60_000);
    expect(answered.round.status).toBe('LOCKED');
    expect(getExtraTimeBlock(answered, 'team2', END + 2_000)).toBe('EXTRA_TIME_TAKEN');

    const expired = runOut(bought, END + 16_000);
    expect(getExtraTimeBlock(expired, 'team2', END + 16_000)).toBe('EXTRA_TIME_TAKEN');
  });

  it('refuses teams that already answered or cannot pay', () => {
    const state = running();
    state.teams.team2.coins = 299;
    const answered = act(state, 'SUBMIT_ANSWER', 'team1', 5_000, { value: 1999 }).nextState;
    const open = runOut(answered);
    expect(getExtraTimeBlock(open, 'team1', END)).toBe('EXTRA_TIME_NOT_FOR_TEAM');
    expect(getExtraTimeBlock(open, 'team2', END)).toBe('EXTRA_TIME_NOT_ENOUGH_COINS');
    expect(getExtraTimeBlock(open, 'team3', END)).toBeNull();
  });

  it('ends at the reveal and starts fresh on the next question', () => {
    const open = runOut(running());
    const revealed = structuredClone(open);
    revealed.round.status = 'REVEALED';
    expect(trackExtraTimeWindow(open, revealed, END + 1).round.extraTime).toBeUndefined();

    const bought = act(open, 'BUY_EXTRA_TIME', 'team1', END + 1).nextState;
    const next = structuredClone(bought);
    next.round.id = 'another-question';
    const cleared = trackExtraTimeWindow(bought, next, END + 2);
    expect(cleared.round.extraTime).toBeUndefined();
    expect(getExtraTimeBlock(runOut(cleared), 'team2', END)).toBeNull();
  });

  it('is limited to guessing, card sorting and the Part 1 questions', () => {
    const { round } = running();
    const trap = { ...round, chronoSubRound: 'CHRONO_SUB2_TRAP' as const };
    expect(isExtraTimePhase({ ...trap, chronoPhase: 'YEAR_GUESS' })).toBe(true);
    expect(isExtraTimePhase({ ...trap, chronoPhase: 'TRAP_PLACEMENT' })).toBe(false);
    expect(isExtraTimePhase({ ...round, chronoSubRound: 'CHRONO_SUB3_FAST_FINGER' })).toBe(false);
    expect(isExtraTimePhase({ ...round, gameStage: 'POLL_MINE' })).toBe(false);

    const lastMan = createInitialLastManState(INITIAL_GAME_STATE.teams);
    const part1 = { ...round, gameStage: 'TRIVIA_MURDER' as const, lastMan };
    expect(isExtraTimePhase({ ...part1, lastMan: { ...lastMan, phase: 'PART1_TRIVIA' } })).toBe(true);
    for (const phase of ['PART1_MINIGAME', 'PART2_STAIRCASE_PREVIEW', 'PART2_QUESTION'] as const) {
      expect(isExtraTimePhase({ ...part1, lastMan: { ...lastMan, phase } })).toBe(false);
    }
  });

  it('in Game 3 sells to the sorting and prank teams, not the card holders', () => {
    const state = running();
    state.round.gameStage = 'QUIXORT';
    state.round.toyFactory = {
      roundIndex: 1,
      phase: 'ACTION',
      pairings: [{ sortingTeamId: 'team1', holdingTeamId: 'team2' }],
      saboteurSubmissions: { team3: {} },
    } as never;
    const open = runOut(state);
    expect(getExtraTimeBlock(open, 'team1', END)).toBeNull();
    expect(getExtraTimeBlock(open, 'team2', END)).toBe('EXTRA_TIME_NOT_FOR_TEAM');
    expect(getExtraTimeBlock(open, 'team3', END)).toBe('EXTRA_TIME_NOT_FOR_TEAM');
    expect(getExtraTimeBlock(open, 'team4', END)).toBeNull();
  });
});
