import { describe, expect, it } from 'vitest';
import { createInitialLastManState, getChronoNetTraps, INITIAL_GAME_STATE, TEAM_ORDER } from '../data/initialData';
import { resolveChronoTacticalPhase } from '../logic/chronoLogic';
import { withElfStart } from '../logic/elfAuction';
import { hasElfPower, trackElfPowers } from '../logic/elfPowers';
import { getElfPresses, pressElf } from '../logic/elfPress';
import { canDoubleDoor } from '../logic/doorPranks';
import { getCoinsTradedForSteps, getPart2QuestionByIndex, getPart2Statements, startGame4Part2Escape } from '../logic/game4';
import { getStairsPranks, pullOnStairs } from '../logic/stairsPranks';
import { computeTeamRoundCoinDelta } from '../logic/adminFlowLogic';
import { computeRoundScoring } from '../context/GameContext';
import { applyLmsGreedTax } from '../logic/lastManLogic';
import {
  advancePollMineNextTurn,
  applyPollMinePick,
  isPollMineTargetRank,
  POLL_MINE_START,
  revealPollMineDeferredPicks,
  startPollMineQuestion,
} from '../logic/pollMine';
import { getQuestionsForMode } from '../logic/questionModeLogic';
import { applyPlayerAction, rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { applyToyFactoryBlackout, applyToyFactoryFinalize, createToyFactoryRound } from '../logic/toyFactoryLogic';
import { ElfId, ElfPowerId, GameStage, KrampusGameState, RoundConfig, TeamId, ToyFactoryState } from '../types/game';

const first = () => 0;

function withElves(elves: Partial<Record<TeamId, ElfId>>): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  for (const team of Object.values(state.teams)) {
    team.coins = 1_000;
    team.shields = 3;
    team.elf = elves[team.id];
  }
  return state;
}

const doors = Array.from({ length: 12 }, (_, i) => ({
  key: String.fromCharCode(65 + i),
  label: `ข้อ ${i + 1}`,
  rank: i + 1,
}));
/** Question 1 wants ranks 1 to 5, so A to E are good and F to L are traps. */
function game1(elf: ElfId, question: 1 | 2 | 3 = 1) {
  const state = withElves({ team1: elf });
  const started = startPollMineQuestion(state, question, doors as never, 25, 0);
  Object.assign(started.round, { status: 'ACTIVE', briefingOpen: false, elfIntro: false });
  if (question === 3) started.round.snakeDraftOrder = [...TEAM_ORDER, ...TEAM_ORDER, ...TEAM_ORDER];
  return started;
}
const open = (state: KrampusGameState, key: string, teamId: TeamId = 'team1') => {
  const result = applyPollMinePick(state, teamId, key, 1);
  expect(result.applied).toBe(true);
  return result.nextState;
};

/** Asks the elf like a phone does, on a copy. */
const press = (state: KrampusGameState, tid: TeamId, power: ElfPowerId, target?: string) => {
  const next = structuredClone(state);
  expect(pressElf(next, tid, power, target, first)).toBe(true);
  return next;
};
const refuses = (state: KrampusGameState, tid: TeamId, power: ElfPowerId, target?: string) =>
  !pressElf(structuredClone(state), tid, power, target, first);

describe('elf powers in game 1', () => {
  it('uses the ranks the tests assume', () => {
    expect(isPollMineTargetRank(1, 'SUB1_SURVIVAL')).toBe(true);
    expect(isPollMineTargetRank(6, 'SUB1_SURVIVAL')).toBe(false);
  });

  it('gives every gang the same torches to start with', () => {
    const state = withElves({ team1: 'AI' });
    expect(withElfStart(state, state.teams.team1, POLL_MINE_START).shields).toBe(3);
  });

  it('Omsin doubles only the door the gang asked for', () => {
    expect(open(game1('OMSIN'), 'A').teams.team1.coins).toBe(1_200);
    const asked = press(game1('OMSIN'), 'team1', 'DOOR_DOUBLE');
    expect(canDoubleDoor(asked.round, 'team1')).toBe(false);
    const once = open(asked, 'A');
    expect(once.teams.team1.coins).toBe(1_400);
    expect(once.round.pollMineLastTurnOutcome).toMatchObject({ coinDelta: 400, elfHelp: 'OMSIN' });
    const again = advancePollMineNextTurn(once, 2);
    again.round.snakeDraftIndex = 0;
    expect(getElfPresses(again, 'team1')).toEqual([]);
    expect(open(again, 'B').teams.team1.coins).toBe(1_600);
  });

  it('Omsin also doubles a door that stays closed until the end, and is spent on a trap', () => {
    const asked = press(game1('OMSIN'), 'team1', 'DOOR_DOUBLE');
    asked.round.doorRevealMode = 'after_all';
    const picked = open(asked, 'A');
    revealPollMineDeferredPicks(picked);
    expect(picked.teams.team1.coins).toBe(1_400);
    const trapped = open(press(game1('OMSIN'), 'team1', 'DOOR_DOUBLE'), 'F');
    expect(trapped.teams.team1).toMatchObject({ coins: 1_000, shields: 2 });
    expect(trapped.round.elfArmed?.team1).toBeUndefined();
  });

  it('AI looks behind one door, on the gang\'s own turn only', () => {
    const state = game1('AI');
    expect(getElfPresses(state, 'team1')[0].targets).toHaveLength(12);
    expect(press(state, 'team1', 'DOOR_PEEK', 'F').round.elfHint).toEqual({ teamId: 'team1', text: 'ประตู F มีกับดัก!' });
    const good = press(state, 'team1', 'DOOR_PEEK', 'A');
    expect(good.round.elfHint!.text).toBe('ประตู A เปิดได้เลย!');
    expect(getElfPresses(good, 'team1')).toEqual([]);
    expect(refuses(state, 'team1', 'DOOR_PEEK', 'Z')).toBe(true);
    state.round.snakeDraftIndex = 1;
    expect(getElfPresses(state, 'team1')).toEqual([]);
  });

  it('Rain gives the turn back after the first trap only', () => {
    const trapped = open(game1('RAIN'), 'F');
    expect(trapped.teams.team1.shields).toBe(2);
    const again = advancePollMineNextTurn(trapped, 2);
    expect(again.round.snakeDraftOrder![again.round.snakeDraftIndex!]).toBe('team1');
    const next = advancePollMineNextTurn(open(again, 'G'), 3);
    expect(next.round.snakeDraftOrder![next.round.snakeDraftIndex!]).toBe('team2');
    expect(next.teams.team1.shields).toBe(1);
  });

  it('Rain keeps the question open when the trap was the very last turn', () => {
    const state = game1('RAIN');
    state.round.snakeDraftOrder = ['team2', 'team1'];
    state.round.snakeDraftIndex = 1;
    const trapped = open(state, 'F');
    expect(trapped.round.pollMinePendingQuestionEnd).toBe(false);
    expect(open(advancePollMineNextTurn(trapped, 2), 'A').round.pollMinePendingQuestionEnd).toBe(true);
  });

  it('Rain also gives the turn back when doors stay closed until the end', () => {
    const state = game1('RAIN');
    state.round.doorRevealMode = 'after_all';
    const once = open(state, 'F');
    expect(once.round.snakeDraftIndex).toBe(0);
    expect(once.round.elfHint).toMatchObject({ teamId: 'team1' });
    const twice = open(once, 'A');
    expect(twice.round.snakeDraftIndex).toBe(1);
    revealPollMineDeferredPicks(twice);
    expect(twice.teams.team1).toMatchObject({ coins: 1_200, shields: 3 });
  });

  it('To keeps the torch on the first trap, then the gang pays', () => {
    const state = game1('TO');
    state.teams.team1.shields = 1;
    const saved = open(state, 'F');
    expect(saved.teams.team1).toMatchObject({ coins: 1_000, shields: 1 });
    expect(saved.round.pollMineLastTurnOutcome).toMatchObject({ torchDelta: 0, elfHelp: 'TO' });
    const again = advancePollMineNextTurn(saved, 2);
    again.round.snakeDraftIndex = 0;
    expect(open(again, 'G').teams.team1).toMatchObject({ coins: 500, shields: 2 });
  });

  it('To keeps a team alive in the last part', () => {
    const state = game1('TO', 3);
    state.teams.team1.shields = 1;
    const saved = open(state, 'A');
    expect(saved.teams.team1.shields).toBe(1);
    expect(saved.round.pollMineLastTurnOutcome).toMatchObject({ torchDelta: 0 });
    expect(saved.round.pollMineEliminatedTeams).toEqual([]);
  });

  it('Rain gives another door in the last part', () => {
    const trapped = open(game1('RAIN', 3), 'A');
    expect(advancePollMineNextTurn(trapped, 2).round.snakeDraftIndex).toBe(0);
  });
});

describe('elf powers in games 2 to 4', () => {
  it('To catches the first trap that gets past the shields', () => {
    const state = withElves({ team1: 'TO' });
    Object.assign(state.round, {
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB2_TRAP',
      chronoPhase: 'GAME2_2_TACTICAL_ALLOCATE',
      chronoActiveEvent: null,
      chronoQuotas: { team1: 0, team2: 2, team3: 0, team4: 0 },
      chronoShieldInventory: { team1: 0, team2: 0, team3: 0, team4: 0 },
      chronoTrapsPlaced: { team2: { team1: 2 } },
      chronoShieldsActivated: {},
    });
    resolveChronoTacticalPhase(state);
    expect(getChronoNetTraps(state.round, 'team1')).toBe(1);
    expect(state.teams.team1.elfSpent).toEqual(['TRAP_GUARD']);
    expect(state.round.chronoEventEffects).toContainEqual(expect.objectContaining({ type: 'ELF', teamId: 'team1' }));
  });

  const guess = (elf: ElfId, year: number, power?: ElfPowerId) => {
    const state = withElves({ team1: elf });
    Object.assign(state.round, {
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB1_CLASSIC',
      chronoPhase: 'YEAR_GUESS',
      inputMode: 'MODE_B_YEAR',
      status: 'ACTIVE',
      yearMin: 1940,
      yearMax: 2026,
      targetYear: 2000,
    });
    const asked = power ? press(state, 'team1', power) : state;
    asked.submissions = { team1: { teamId: 'team1', value: year, submittedAt: 1, elapsedMs: 1, locked: true } };
    expect(getElfPresses(asked, 'team1')).toEqual([]);
    const { nextState } = computeRoundScoring(asked);
    expect(computeTeamRoundCoinDelta(nextState, 'team1')).toBe(nextState.teams.team1.coins - 1_000);
    return nextState.teams.team1.coins - 1_000;
  };

  it('Omsin adds to a guess that earns, To takes the loss of one that does not', () => {
    expect(guess('OMSIN', 2000)).toBe(600);
    expect(guess('OMSIN', 2000, 'GUESS_BONUS')).toBe(800);
    expect(guess('OMSIN', 1950, 'GUESS_BONUS')).toBe(guess('OMSIN', 1950));
    expect(guess('TO', 1950)).toBeLessThan(0);
    expect(guess('TO', 1950, 'GUESS_GUARD')).toBe(0);
    expect(guess('TO', 2000, 'GUESS_GUARD')).toBe(600);
  });

  const factory = (elves: Partial<Record<TeamId, ElfId>>, wrong: number, asked: RoundConfig['elfArmed'] = {}) => {
    const state = withElves(elves);
    const tf = createToyFactoryRound(
      { pairings: [{ sortingTeamId: 'team1', holdingTeamId: 'team2' }], usedDatasetIds: [] } as unknown as ToyFactoryState,
      1
    );
    tf.phase = 'REVEAL_JUDGE';
    tf.revealSlots = doors.map((d, i) => ({ itemId: d.key, verdict: i < wrong ? 'WRONG' : 'CORRECT' })) as never;
    state.round = { ...state.round, gameStage: 'QUIXORT', rewardsApplied: false, toyFactory: tf, elfArmed: asked };
    expect(applyToyFactoryFinalize(state)).toBe(true);
    return state.teams;
  };

  it('Omsin adds 200 when at most 2 are wrong, whether the gang sorts or holds', () => {
    expect(factory({}, 2).team1.coins).toBe(1_500);
    expect(factory({ team1: 'OMSIN' }, 2, { team1: 'SORT_BONUS' }).team1.coins).toBe(1_700);
    expect(factory({ team1: 'OMSIN' }, 3, { team1: 'SORT_BONUS' }).team1.coins).toBe(1_450);
    expect(factory({ team2: 'OMSIN' }, 2, { team2: 'SORT_BONUS' }).team2.coins).toBe(1_500);
  });

  it('To keeps the curse off the gang that holds the cards', () => {
    expect(factory({}, 4).team2.toyFactoryCurse).toBe(true);
    expect(factory({ team2: 'TO' }, 4).team2.toyFactoryCurse).toBeFalsy();
  });

  it('To keeps the lights on once while the gang sorts', () => {
    const state = withElves({ team1: 'TO' });
    const tf = createToyFactoryRound(
      { pairings: [{ sortingTeamId: 'team1', holdingTeamId: 'team2' }], usedDatasetIds: [] } as unknown as ToyFactoryState,
      1
    );
    tf.phase = 'ACTION';
    const end = 200_000;
    state.round = { ...state.round, gameStage: 'QUIXORT', status: 'ACTIVE', isTimerRunning: true, timerEndAt: end, toyFactory: tf };
    expect(applyToyFactoryBlackout(state, 'team3', 1_000)).toBe(true);
    expect(tf).toMatchObject({ darkGuard: { by: 'team1' }, blackoutEndAt: null, blackoutUsedByTeams: ['team3'] });
    expect(state.round.timerEndAt).toBe(end);
    expect(applyToyFactoryBlackout(state, 'team4', 2_000)).toBe(true);
    expect(tf.blackoutEndAt).toBeGreaterThan(2_000);
    expect(state.round.timerEndAt).toBeLessThan(end);
  });

  it('Omsin pays full price for the steps, and restarting gives back what was paid', () => {
    const climb = (elf: ElfId | undefined, coins: number) => {
      const state = withElves({ team1: elf });
      state.teams.team1.coins = coins;
      state.round = { ...state.round, gameStage: 'TRIVIA_MURDER', lastMan: createInitialLastManState(state.teams) };
      const next = startGame4Part2Escape(state, getQuestionsForMode('live').lastManPart2Questions[0], 1);
      expect(next.teams.team1.coins + getCoinsTradedForSteps(next, 'team1')).toBe(coins);
      return [next.round.lastMan!.teamStates.team1.step, next.teams.team1.coins];
    };
    expect(climb(undefined, 2_500)).toEqual([2, 500]);
    expect(climb('OMSIN', 2_500)).toEqual([2, 500]);
    expect(climb('OMSIN', 400)).toEqual([0, 400]);
    expect(climb('OMSIN', 9_000)).toEqual([5, 4_000]);
  });

  it('To stops one pull on the stairs', () => {
    const state = withElves({ team1: 'TO' });
    const lms = createInitialLastManState(state.teams);
    lms.phase = 'PART2_REVEAL';
    lms.teamStates.team1.step = 5;
    lms.stairs = { ...getStairsPranks(lms), pullers: ['team2', 'team3'], pullEndsAt: 100 };
    expect(pullOnStairs(lms, TEAM_ORDER, 'team2', 'team1', 1, state.teams)).toBe(true);
    expect(lms.teamStates.team1.step).toBe(5);
    expect(lms.stairs.pulls).toEqual([{ by: 'team2', target: 'team1', isBlocked: true }]);
    lms.stairs.pulls = [];
    expect(pullOnStairs(lms, TEAM_ORDER, 'team3', 'team1', 1, state.teams)).toBe(true);
    expect(lms.teamStates.team1.step).toBe(4);
  });

  it('Omsin pays half of what Krampus takes from the rich', () => {
    const state = withElves({ team1: 'OMSIN' });
    state.teams.team1.coins = 3_000;
    state.teams.team2.coins = 3_000;
    state.teams.team3.coins = 2_000;
    state.teams.team4.coins = 2_020;
    state.round = { ...state.round, gameStage: 'TRIVIA_MURDER', lastMan: createInitialLastManState(state.teams) };
    applyLmsGreedTax(state, 1);
    expect(state.teams.team1.coins).toBe(2_750);
    expect(state.teams.team2.coins).toBe(2_500);
    // Money up to 2,000 ฿ is left alone, so the tax never changes the ranking
    expect(state.teams.team3.coins).toBe(2_000);
    expect(state.teams.team4.coins).toBe(2_010);
    expect(state.round.lastMan!.greedTaxReport.map((r) => r.teamId)).toEqual(['team1', 'team2', 'team4']);
  });
});

describe('telling the powers', () => {
  const enter = (state: KrampusGameState, gameStage: GameStage) =>
    trackElfPowers(state, { ...state, round: { ...state.round, gameStage, status: 'IDLE' } });
  const change = (state: KrampusGameState, round: Partial<KrampusGameState['round']>) =>
    trackElfPowers(state, { ...state, round: { ...state.round, ...round } });

  it('opens the page on entering every game, gives the power back, and closes it once play starts', () => {
    let state = withElves({ team1: 'RAIN' });
    state.round.gameStage = 'LOBBY';
    for (const [stage, game] of [['TIMEJINX', 2], ['QUIXORT', 3], ['TRIVIA_MURDER', 4]] as const) {
      state.teams.team1.elfSpent = ['FREE_TIME', 'FREE_TIME'];
      state = enter(state, stage);
      expect(state.round.elfIntro).toBe(true);
      expect(hasElfPower(state.teams.team1, 'FREE_TIME', game)).toBe(true);
      state = change(state, { status: 'ACTIVE' });
      expect(state.round.elfIntro).toBe(false);
    }
  });

  it('shows no page when nobody has an elf', () => {
    expect(enter(withElves({}), 'TIMEJINX').round.elfIntro).toBeFalsy();
  });

  it('whispers the right half when asked, once per question and twice in all', () => {
    let state = enter(withElves({ team2: 'AI' }), 'TIMEJINX');
    const question = { inputMode: 'MODE_B_YEAR', chronoPhase: 'YEAR_GUESS', yearMin: 2000, yearMax: 2010 } as const;
    state = change(state, { ...question, briefingOpen: false, questionText: 'ก', targetYear: 2006, status: 'ACTIVE' });
    expect(state.round.elfHint).toBeFalsy();
    const asked = press(state, 'team2', 'HALF');
    expect(asked.round.elfHint).toEqual({ teamId: 'team2', text: 'คำตอบอยู่ระหว่าง 2006 ถึง 2010' });
    expect(refuses(asked, 'team2', 'HALF')).toBe(true);
    expect(change(asked, { status: 'LOCKED' }).round.elfHint).toBeTruthy();
    const later = change(structuredClone(asked), { questionText: 'ข', targetYear: 2001, status: 'ACTIVE' });
    expect(later.round.elfHint).toBeNull();
    const twice = change(press(later, 'team2', 'HALF'), { questionText: 'ค' });
    expect(getElfPresses(twice, 'team2')).toEqual([]);
  });

  it('keeps what was asked until the answer is out, and drops it on the next question', () => {
    const state = enter(withElves({ team1: 'OMSIN' }), 'TIMEJINX');
    const asked = press(
      change(state, { inputMode: 'MODE_B_YEAR', chronoPhase: 'YEAR_GUESS', briefingOpen: false, questionText: 'ก', status: 'ACTIVE' }),
      'team1',
      'GUESS_BONUS'
    );
    expect(change(asked, { status: 'REVEALED' }).round.elfArmed).toEqual({ team1: 'GUESS_BONUS' });
    expect(change(structuredClone(asked), { questionText: 'ข' }).round.elfArmed).toBeUndefined();
  });

  it('tells the sorting gang where two cards go in game 3', () => {
    const dataset = getQuestionsForMode('live').toyFactoryDatasets[0];
    const state = enter(withElves({ team1: 'AI' }), 'QUIXORT');
    const tf = {
      roundIndex: 1,
      phase: 'ACTION',
      selectedDatasetId: dataset.id,
      pairings: [
        { sortingTeamId: 'team2', holdingTeamId: 'team1' },
        { sortingTeamId: 'team1', holdingTeamId: 'team2' },
      ],
    } as unknown as ToyFactoryState;
    state.toyFactoryDatasets = [dataset];
    const holding = change(state, { status: 'ACTIVE', briefingOpen: false, toyFactory: tf });
    expect(getElfPresses(holding, 'team1')).toEqual([]);
    const sorting = change(holding, { toyFactory: { ...tf, roundIndex: 2 } });
    const told = press(press(sorting, 'team1', 'SLOT'), 'team1', 'SLOT').round.elfHint!.text.split(' กับ "');
    expect(told).toHaveLength(2);
    for (const part of told) {
      const [, label, slot] = part.match(/^"?(.*)" อยู่ช่องที่ (\d+)$/)!;
      expect(dataset.items[Number(slot) - 1].label).toBe(label);
    }
  });

  it('crosses out a wrong choice in game 4 and reaches the phones', () => {
    const state = enter(withElves({ team1: 'AI' }), 'TRIVIA_MURDER');
    const lastMan = { ...createInitialLastManState(state.teams), phase: 'PART1_TRIVIA' as const, part1Round: 1 };
    const asked = press(change(state, { status: 'ACTIVE', briefingOpen: false, lastMan }), 'team1', 'CROSS_OUT');
    const list = asked.lastManPart1Questions ?? getQuestionsForMode('live').lastManPart1Questions;
    expect(asked.round.elfHint!.removedKey).toBeTruthy();
    expect(asked.round.elfHint!.removedKey).not.toBe(list[0].correctKey);

    const phone = rehydrateStateFromLocal(JSON.parse(JSON.stringify(stripStaticDataForSync(asked))));
    expect(phone!.round.elfHint).toEqual(asked.round.elfHint);
    expect(phone!.teams.team1.elfSpent).toEqual(['CROSS_OUT']);
  });

  it('checks one statement on the stairs', () => {
    const state = enter(withElves({ team1: 'AI' }), 'TRIVIA_MURDER');
    const lastMan = { ...createInitialLastManState(state.teams), phase: 'PART2_QUESTION' as const, part2QuestionIndex: 0, part2QuestionOrder: [] };
    const open = change(state, { status: 'ACTIVE', briefingOpen: false, lastMan });
    const questions = open.lastManPart2Questions ?? getQuestionsForMode('live').lastManPart2Questions;
    const statement = getPart2Statements(getPart2QuestionByIndex(questions, 0, []))[1];
    expect(getElfPresses(open, 'team1')[0].targets).toHaveLength(2);
    expect(press(open, 'team1', 'TRUTH', 'B').round.elfHint!.text).toBe(`ข้อ B ${statement.isTrue ? 'จริง' : 'ไม่จริง'}`);
  });

  it('takes a press from a phone and drops the armed power into the synced state', () => {
    const state = enter(withElves({ team1: 'OMSIN' }), 'TIMEJINX');
    const asking = change(state, { inputMode: 'MODE_B_YEAR', chronoPhase: 'YEAR_GUESS', briefingOpen: false, questionText: 'ก', status: 'ACTIVE' });
    asking.teamTokenLockEnabled = false;
    const event = { type: 'USE_ELF' as const, teamId: 'team1' as const, payload: { power: 'GUESS_BONUS' }, clientTimestamp: 1, actionId: 'a1' };
    const { status, nextState } = applyPlayerAction(asking, event, 1);
    expect(status).toBe('APPLIED');
    const phone = rehydrateStateFromLocal(JSON.parse(JSON.stringify(stripStaticDataForSync(nextState))));
    expect(phone!.round.elfArmed).toEqual({ team1: 'GUESS_BONUS' });
    expect(applyPlayerAction(nextState, { ...event, actionId: 'a2' }, 2).status).toBe('REJECTED');
    expect(applyPlayerAction(asking, { ...event, teamId: 'team2', actionId: 'a3' }, 2).status).toBe('REJECTED');
  });
});
