import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { getPlayerRulesForRound } from '../logic/adminFlowLogic';
import { revealAllGame1Doors, undoLastTeamSnakePick } from '../logic/doorsLogic';
import {
  advancePollMineNextTurn,
  applyPollMinePick,
  resolveGame1TurnTimeout,
  startPollMineQuestion,
} from '../logic/pollMine';
import { stripStaticDataForSync } from '../logic/syncLogic';
import { ChoiceOption, KrampusGameState } from '../types/game';

const DOORS = 'ABCDEFGHIJKL'.split('');

function startWaitMode(questionNumber: 1 | 2 = 1): KrampusGameState {
  const choices: ChoiceOption[] = DOORS.map((key, i) => ({
    key,
    label: `ตัวเลือก ${key}`,
    rank: i + 1,
    isOpened: false,
  }));
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.values(state.teams).forEach((t) => {
    t.isRegistered = true;
    t.coins = 1000;
    t.shields = 3;
  });
  state.round.doorRevealMode = 'after_all';
  return startPollMineQuestion(state, questionNumber, choices, 25, 0);
}

/** Picks the given doors in turn order. */
function pickAll(state: KrampusGameState, doorKeys: string[]): KrampusGameState {
  return doorKeys.reduce((s, key) => {
    const tid = s.round.snakeDraftOrder![s.round.snakeDraftIndex!];
    const res = applyPollMinePick(s, tid, key, 1000);
    expect(res.applied).toBe(true);
    return res.nextState;
  }, state);
}

describe('Game 1 wait mode: everyone picks, then the Host reveals together', () => {
  it('keeps doors, money and torches unchanged and moves to the next team after a pick', () => {
    const s = pickAll(startWaitMode(), ['A', 'L']);
    expect(s.round.choices.some((c) => c.isOpened)).toBe(false);
    expect(s.teams.team1.coins).toBe(1000);
    expect(s.teams.team2.shields).toBe(3);
    expect(s.round.pollMineLastTurnOutcome).toBeNull();
    expect(s.round.pollMineTurnPhase).toBe('PICKING');
    expect(s.round.snakeDraftOrder![s.round.snakeDraftIndex!]).toBe('team3');
    expect(s.round.timerEndAt).toBe(1000 + 25_000);
    expect(stripStaticDataForSync(s).round.snakeDraftPicks).toEqual([
      { teamId: 'team1', doorKey: 'A' },
      { teamId: 'team2', doorKey: 'L' },
    ]);
  });

  it('refuses a door another team already picked, and a timeout never takes one', () => {
    const s = pickAll(startWaitMode(), ['F', 'G', 'H', 'I', 'J', 'K']);
    expect(applyPollMinePick(s, 'team3', 'F', 1000).applied).toBe(false);
    // L is the only trap left
    expect(resolveGame1TurnTimeout(s, 1000).nextState.round.snakeDraftPicks!.at(-1)!.doorKey).toBe('L');
  });

  it('reveals and scores all eight picks once, after both rounds', () => {
    const waiting = pickAll(startWaitMode(), ['A', 'B', 'C', 'L', 'K', 'D', 'E', 'J']);
    expect(waiting.round.pollMineTurnPhase).toBe('AWAITING_NEXT_TURN');
    expect(waiting.round.choices.some((c) => c.isOpened)).toBe(false);

    const s = advancePollMineNextTurn(waiting, 2000);
    expect(s.round.status).toBe('REVEALED');
    expect(s.round.pollMineTurnPhase).toBe('QUESTION_REVEAL');
    expect(s.round.choices.every((c) => c.isOpened)).toBe(true);
    expect([s.teams.team1.coins, s.teams.team1.shields]).toEqual([1200, 3]);
    expect([s.teams.team2.coins, s.teams.team2.shields]).toEqual([1400, 5]);
    expect([s.teams.team4.coins, s.teams.team4.shields]).toEqual([1000, 1]);

    revealAllGame1Doors(s, 3000);
    expect(s.teams.team2.coins).toBe(1400);
  });

  it('takes 200 from every team when the picks hold all 7 traps, and sells torches at zero', () => {
    const start = startWaitMode();
    start.teams.team1.shields = 1;
    const s = advancePollMineNextTurn(pickAll(start, ['F', 'G', 'H', 'I', 'A', 'J', 'K', 'L']), 2000);
    expect(s.round.pollMineTrapExhausted).toBe(true);
    // team1: trap at 1 torch (-500, 2 torches), target (+200, +1), all traps (-200)
    expect([s.teams.team1.coins, s.teams.team1.shields]).toEqual([500, 3]);
    expect([s.teams.team2.coins, s.teams.team2.shields]).toEqual([800, 1]);
  });

  it('lets the Host reveal early with only the doors picked so far', () => {
    const s = pickAll(startWaitMode(), ['A', 'L']);
    revealAllGame1Doors(s, 2000);
    expect(s.round.status).toBe('REVEALED');
    expect(s.teams.team1.coins).toBe(1200);
    expect(s.teams.team2.shields).toBe(2);
    expect(s.teams.team3.coins).toBe(1000);
  });

  it('gives a team its turn back when the Host cancels its pick', () => {
    const s = pickAll(startWaitMode(), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(undoLastTeamSnakePick(s, 'team2', 5000)).toBe(true);
    expect(s.round.pollMineTurnPhase).toBe('PICKING');
    expect(s.round.snakeDraftOrder![s.round.snakeDraftIndex!]).toBe('team2');
    const again = pickAll(s, ['L']);
    expect(again.round.pollMinePendingQuestionEnd).toBe(true);
    expect(advancePollMineNextTurn(again, 6000).teams.team2.shields).toBe(3);
  });

  it('keeps the mode for 1.2, and tells players when doors open', () => {
    const s = startWaitMode(2);
    expect(s.round.doorRevealMode).toBe('after_all');
    expect(getPlayerRulesForRound(s.round).howToPlay.join()).not.toContain('เจอครบ 5 บานก็จบเลย');
    expect(getPlayerRulesForRound(startWaitMode().round).howToPlay.join()).toContain('เปิดพร้อมกัน');
    const instant = { ...s.round, doorRevealMode: 'instant' as const };
    expect(getPlayerRulesForRound(instant).howToPlay.join()).toContain('เจอครบ 5 บานก็จบเลย');
  });
});
