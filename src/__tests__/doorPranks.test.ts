import { afterEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import {
  DOOR_CURSE_SECONDS,
  beginDoorTurn,
  canBetOnDoor,
  getCrackLight,
  getCurseTargets,
  getRollingRanks,
  takeFalseLight,
} from '../logic/doorPranks';
import { undoLastTeamSnakePick } from '../logic/doorsLogic';
import { getMcCue } from '../logic/mcCues';
import {
  advancePollMineNextTurn,
  applyPollMinePick,
  initPollMineGame,
  isPollMineTargetRank,
  startPollMineQuestion,
} from '../logic/pollMine';
import { applyPlayerAction, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState, PlayerActionType, TeamId } from '../types/game';

const CHOICES = [...'ABCDEFGHIJKL'].map((key, i) => ({ key, label: `ข้อ ${key}`, rank: i + 1 }));

function start(question: 1 | 2 | 3, mode: 'instant' | 'after_all' = 'instant'): KrampusGameState {
  const base = structuredClone(INITIAL_GAME_STATE);
  for (const tid of Object.keys(base.teams) as TeamId[]) {
    Object.assign(base.teams[tid], { isRegistered: true, elf: null });
  }
  base.round.doorRevealMode = mode;
  const state = startPollMineQuestion(initPollMineGame(base), question, CHOICES, 25, 1000);
  if (question === 3) {
    state.round.snakeDraftOrder = ['team1', 'team2', 'team3', 'team4', 'team2', 'team1', 'team4', 'team3'];
  }
  return state;
}

let id = 0;
function act(state: KrampusGameState, type: PlayerActionType, teamId: TeamId, payload: Record<string, unknown>) {
  return applyPlayerAction(state, { type, teamId, payload, clientTimestamp: 1, actionId: `a${++id}` }, 2000);
}
const pick = (state: KrampusGameState, teamId: TeamId, doorKey: string, isDouble = false) =>
  act(state, 'POLL_MINE_PICK', teamId, { doorKey, isDouble }).nextState;

afterEach(() => vi.restoreAllMocks());

describe('Bets of the waiting gangs', () => {
  it('pays 50 for a right guess and takes nothing for a wrong one', () => {
    let state = start(1);
    expect(act(state, 'DOOR_BET', 'team1', { bet: 'SAFE' }).status).toBe('REJECTED');
    expect(act(state, 'DOOR_BET', 'team2', { bet: 'MAYBE' }).status).toBe('REJECTED');
    state = act(state, 'DOOR_BET', 'team2', { bet: 'SAFE' }).nextState;
    state = act(state, 'DOOR_BET', 'team2', { bet: 'TRAP' }).nextState;
    state = act(state, 'DOOR_BET', 'team3', { bet: 'SAFE' }).nextState;
    state = pick(state, 'team1', 'L');
    expect(state.round.pollMineLastTurnOutcome?.betWinners).toEqual(['team2']);
    expect([state.teams.team2.coins, state.teams.team3.coins, state.teams.team4.coins]).toEqual([2050, 2000, 2000]);
    expect(canBetOnDoor(state.round, 'team3')).toBe(false);
    expect(advancePollMineNextTurn(state, 3000).round.doorBets).toEqual({});
  });

  it('lets a gang without torches go on betting in the last question', () => {
    let state = start(3);
    state.teams.team1.shields = 1;
    state = advancePollMineNextTurn(pick(state, 'team1', 'A'), 3000);
    expect(state.round.pollMineEliminatedTeams).toEqual(['team1']);
    state = act(state, 'DOOR_BET', 'team1', { bet: 'SAFE' }).nextState;
    expect(pick(state, 'team2', 'L').teams.team1.coins).toBe(2_050);
  });

  it('settles bets and doubles when all doors open together', () => {
    let state = start(1, 'after_all');
    state = act(state, 'DOOR_BET', 'team2', { bet: 'SAFE' }).nextState;
    state = pick(state, 'team1', 'A', true);
    expect(state.teams.team2.coins).toBe(2_000);
    for (const [tid, key] of [['team2', 'F'], ['team3', 'G'], ['team4', 'H'], ['team1', 'I'], ['team2', 'J'], ['team3', 'K'], ['team4', 'B']] as const) {
      state = pick(state, tid, key);
      expect(getCurseTargets(state.round, tid)).toEqual([]);
    }
    state = advancePollMineNextTurn(state, 9000);
    expect(state.round.status).toBe('REVEALED');
    expect([state.teams.team1.coins, state.teams.team2.coins]).toEqual([2_400, 2_050]);
  });
});

describe('Double or nothing', () => {
  it('pays 400 or costs 2 torches, once per gang', () => {
    const state = start(1);
    const won = pick(state, 'team1', 'A', true);
    expect([won.teams.team1.coins, won.teams.team1.shields]).toEqual([2_400, 4]);
    const lost = pick(state, 'team1', 'L', true);
    expect([lost.teams.team1.coins, lost.teams.team1.shields]).toEqual([2_000, 1]);
    won.round.snakeDraftOrder = ['team1', 'team1'];
    const again = pick(advancePollMineNextTurn(won, 3000), 'team1', 'B', true);
    expect(again.teams.team1.coins).toBe(2_600);
  });

  it('keeps the doubling of elf Omsin for another turn', () => {
    const state = start(1);
    state.teams.team1.elf = 'OMSIN';
    const won = pick(state, 'team1', 'A', true);
    expect(won.teams.team1.coins).toBe(2_400);
    won.round.snakeDraftOrder = ['team1', 'team1'];
    expect(pick(advancePollMineNextTurn(won, 3000), 'team1', 'B').teams.team1.coins).toBe(2_800);
  });

  it('is not there in the last question', () => {
    expect(pick(start(3), 'team1', 'L', true).teams.team1.coins).toBe(2_100);
  });
});

describe('The curse', () => {
  it('leaves the target 10 seconds in its next turn only', () => {
    let state = pick(start(1), 'team1', 'L');
    expect(getCurseTargets(state.round, 'team1')).toEqual(['team2', 'team3', 'team4']);
    expect(act(state, 'DOOR_CURSE', 'team2', { target: 'team3' }).status).toBe('REJECTED');
    state = act(state, 'DOOR_CURSE', 'team1', { target: 'team3' }).nextState;
    expect(act(state, 'DOOR_CURSE', 'team1', { target: 'team2' }).status).toBe('REJECTED');
    state = advancePollMineNextTurn(state, 10_000);
    expect(state.round.timerEndAt).toBe(35_000);
    // Only one curse at a time
    state = pick(state, 'team2', 'K');
    expect(getCurseTargets(state.round, 'team2')).toEqual([]);
    state = advancePollMineNextTurn(state, 40_000);
    expect(state.round.timerEndAt).toBe(40_000 + DOOR_CURSE_SECONDS * 1000);
    state = advancePollMineNextTurn(pick(state, 'team3', 'A'), 60_000);
    expect(state.round.timerEndAt).toBe(85_000);
    expect(state.round.doorCurse).toBeNull();
  });

  it('is not offered for a right door', () => {
    expect(getCurseTargets(pick(start(1), 'team1', 'A').round, 'team1')).toEqual([]);
  });
});

describe('What Krampus makes them believe', () => {
  it('whispers a door that is still closed, true or not', () => {
    const { round } = start(1);
    round.choices[0].isOpened = true;
    const isGood = (rank: number) => rank <= 5;
    const names = Array.from({ length: 400 }, () => (beginDoorTurn(round, 25, isGood), round.doorWhisper));
    const said = names.filter(Boolean) as string[];
    const honest = said.filter((key) => 'ABCDE'.includes(key));
    expect(said).not.toContain('A');
    expect(said.length / 400).toBeGreaterThan(0.35);
    expect(said.length / 400).toBeLessThan(0.65);
    expect(honest.length / said.length).toBeGreaterThan(0.35);
    expect(honest.length / said.length).toBeLessThan(0.65);
  });

  it('shines the wrong light twice at most, once in each colour', () => {
    const { round } = start(1);
    expect(takeFalseLight(round, true, () => 0)).toBe(true);
    expect(takeFalseLight(round, true, () => 0)).toBe(false);
    expect(takeFalseLight(round, false, () => 0)).toBe(true);
    expect(takeFalseLight(round, false, () => 0)).toBe(false);
    const outcome = { teamId: 'team1', doorIndex: 0, doorKey: 'A', coinDelta: 0, torchDelta: 0, timestamp: 1 } as const;
    expect(getCrackLight({ ...outcome, isCorrect: true })).toBe('SAFE');
    expect(getCrackLight({ ...outcome, isCorrect: true, isFalseLight: true })).toBe('TRAP');
    expect(getCrackLight({ ...outcome, isCorrect: false, isFalseLight: true })).toBe('SAFE');
  });

  it('rolls only ranks that were still shut, between money and a trap, whatever the door hides', () => {
    const roll = (question: 1 | 2, opened: number[], picked: number) => {
      const { round } = start(question);
      round.choices = round.choices.map((c) => ({ ...c, isOpened: [...opened, picked].includes(c.rank!) }));
      const key = round.choices.find((c) => c.rank === picked)!.key;
      // As the big screen gets it
      round.choices = round.choices.map((c) => (c.isOpened ? c : { ...c, rank: undefined }));
      return getRollingRanks(round, key, (r) => isPollMineTargetRank(r, round.eightDoorsSubRound!));
    };
    expect(roll(1, [], 1)).toEqual({ shut: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], border: [5, 6] });
    expect(roll(1, [5, 6, 7], 9)).toEqual({ shut: [1, 2, 3, 4, 8, 9, 10, 11, 12], border: [4, 8] });
    expect(roll(1, [5, 6, 7], 2).border).toEqual([4, 8]);
    expect(roll(2, [2, 3, 7], 5).border).toEqual([6, 8]);
    expect([[2, 3], [7, 8]]).toContainEqual(roll(2, [], 5).border);
    expect(roll(1, [1, 2, 3, 4, 5], 12).border).not.toContain(5);
  });

  it('tells the phones and the big screen about a turn, but not how often the light has lied', () => {
    const state = start(1);
    Object.assign(state.round, { doorWhisper: 'C', doorFalseLights: ['SAFE'], doorDoublesUsed: ['team1'] });
    const wire = stripStaticDataForSync(state);
    expect(wire.round).toMatchObject({ doorWhisper: 'C', doorDoublesUsed: ['team1'] });
    expect(wire.round).not.toHaveProperty('doorFalseLights');
  });
});

it('undoes a door together with its bets and its double', () => {
  let state = act(start(1), 'DOOR_BET', 'team2', { bet: 'SAFE' }).nextState;
  state = pick(state, 'team1', 'A', true);
  expect(undoLastTeamSnakePick(state, 'team1')).toBe(true);
  expect([state.teams.team1.coins, state.teams.team1.shields, state.teams.team2.coins]).toEqual([2_000, 3, 2_000]);
  expect(state.round.doorDoublesUsed).toEqual([]);
});

it('tells the MC to wait for the curse and who is cursed', () => {
  let state = pick(start(1), 'team1', 'L');
  expect(JSON.stringify(getMcCue(state))).toContain('จะสาปใคร');
  state = act(state, 'DOOR_CURSE', 'team1', { target: 'team2' }).nextState;
  state = advancePollMineNextTurn(state, 5000);
  expect(JSON.stringify(getMcCue(state))).toContain('มีเวลาแค่ 10 วิ');
});
