import { describe, expect, it } from 'vitest';
import { createInitialLastManState, getChronoNetTraps, INITIAL_GAME_STATE, TEAM_ORDER } from '../data/initialData';
import { resolveChronoTacticalPhase } from '../logic/chronoLogic';
import { withElfStart } from '../logic/elfAuction';
import { hasElfPower, trackElfPowers } from '../logic/elfPowers';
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
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { applyToyFactoryFinalize, createToyFactoryRound } from '../logic/toyFactoryLogic';
import { ElfId, GameStage, KrampusGameState, TeamId, ToyFactoryState } from '../types/game';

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
  if (question === 3) started.round.snakeDraftOrder = [...TEAM_ORDER, ...TEAM_ORDER, ...TEAM_ORDER];
  return started;
}
const open = (state: KrampusGameState, key: string, teamId: TeamId = 'team1') => {
  const result = applyPollMinePick(state, teamId, key, 1);
  expect(result.applied).toBe(true);
  return result.nextState;
};

describe('elf powers in game 1', () => {
  it('uses the ranks the tests assume', () => {
    expect(isPollMineTargetRank(1, 'SUB1_SURVIVAL')).toBe(true);
    expect(isPollMineTargetRank(6, 'SUB1_SURVIVAL')).toBe(false);
  });

  it('AI starts with one more torch', () => {
    const state = withElves({ team1: 'AI' });
    expect(withElfStart(state, state.teams.team1, POLL_MINE_START).shields).toBe(4);
    expect(withElfStart(state, state.teams.team2, POLL_MINE_START).shields).toBe(3);
  });

  it('Omsin doubles only the first good door', () => {
    const once = open(game1('OMSIN'), 'A');
    expect(once.teams.team1.coins).toBe(1_400);
    expect(once.round.pollMineLastTurnOutcome).toMatchObject({ coinDelta: 400, elfHelp: 'OMSIN' });
    const again = advancePollMineNextTurn(once, 2);
    again.round.snakeDraftIndex = 0;
    expect(open(again, 'B').teams.team1.coins).toBe(1_600);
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

  it('To relights one torch for free, then the team pays', () => {
    const state = game1('TO');
    state.teams.team1.shields = 1;
    const saved = open(state, 'F');
    expect(saved.teams.team1).toMatchObject({ coins: 1_000, shields: 1 });
    const again = advancePollMineNextTurn(saved, 2);
    again.round.snakeDraftIndex = 0;
    expect(open(again, 'G').teams.team1).toMatchObject({ coins: 500, shields: 2 });
  });

  it('To keeps a team alive in the last part', () => {
    const state = game1('TO', 3);
    state.teams.team1.shields = 1;
    const saved = open(state, 'A');
    expect(saved.teams.team1.shields).toBe(1);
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
    expect(state.teams.team1.elfUsedIn).toEqual([2]);
    expect(state.round.chronoEventEffects).toContainEqual(expect.objectContaining({ type: 'ELF', teamId: 'team1' }));
  });

  it('Omsin halves the penalty and To keeps the curse off in game 3', () => {
    const play = (elves: Partial<Record<TeamId, ElfId>>) => {
      const state = withElves(elves);
      const tf = createToyFactoryRound(
        { pairings: [{ sortingTeamId: 'team1', holdingTeamId: 'team2' }], usedDatasetIds: [] } as unknown as ToyFactoryState,
        1
      );
      tf.phase = 'REVEAL_JUDGE';
      tf.revealSlots = doors.map((d, i) => ({ itemId: d.key, verdict: i < 4 ? 'WRONG' : 'CORRECT' })) as never;
      state.round = { ...state.round, gameStage: 'QUIXORT', rewardsApplied: false, toyFactory: tf };
      expect(applyToyFactoryFinalize(state)).toBe(true);
      return state.teams;
    };
    const plain = play({});
    expect(plain.team1.coins).toBe(1_400);
    expect(plain.team2.toyFactoryCurse).toBe(true);
    const helped = play({ team1: 'OMSIN', team2: 'TO' });
    expect(helped.team1.coins).toBe(1_500);
    expect(helped.team2.toyFactoryCurse).toBeFalsy();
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
    trackElfPowers(state, { ...state, round: { ...state.round, gameStage, status: 'IDLE' } }, first);
  const change = (state: KrampusGameState, round: Partial<KrampusGameState['round']>) =>
    trackElfPowers(state, { ...state, round: { ...state.round, ...round } }, first);

  it('opens the page on entering every game, gives the power back, and closes it once play starts', () => {
    let state = withElves({ team1: 'RAIN' });
    state.round.gameStage = 'LOBBY';
    for (const [stage, game] of [['POLL_MINE', 1], ['TIMEJINX', 2], ['QUIXORT', 3], ['TRIVIA_MURDER', 4]] as const) {
      state.teams.team1.elfUsedIn = [1, 2, 3, 4];
      state = enter(state, stage);
      expect(state.round.elfIntro).toBe(true);
      expect(hasElfPower(state.teams.team1, 'RAIN', game)).toBe(true);
      expect(state.teams.team1.elfUsedIn).toHaveLength(3);
      state = change(state, { status: 'ACTIVE' });
      expect(state.round.elfIntro).toBe(false);
    }
  });

  it('shows no page when nobody has an elf', () => {
    expect(enter(withElves({}), 'TIMEJINX').round.elfIntro).toBeFalsy();
  });

  it('whispers the right half once in game 2, and forgets it on the next question', () => {
    const state = enter(withElves({ team2: 'AI' }), 'TIMEJINX');
    const question = { inputMode: 'MODE_B_YEAR', chronoPhase: 'YEAR_GUESS', yearMin: 2000, yearMax: 2010 } as const;
    const asked = change(state, { ...question, questionText: 'ก', targetYear: 2006, status: 'ACTIVE' });
    expect(asked.round.elfHint).toEqual({ teamId: 'team2', text: 'คำตอบอยู่ระหว่าง 2006 ถึง 2010' });
    expect(change(asked, { status: 'LOCKED' }).round.elfHint).toBeTruthy();
    const later = change(asked, { questionText: 'ข', targetYear: 2001, status: 'ACTIVE' });
    expect(later.round.elfHint).toBeNull();
  });

  it('tells the sorting team where one card goes in game 3', () => {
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
    const holding = change(state, { status: 'ACTIVE', toyFactory: tf });
    expect(holding.round.elfHint).toBeFalsy();
    const sorting = change(holding, { toyFactory: { ...tf, roundIndex: 2 } });
    const [, label, slot] = sorting.round.elfHint!.text.match(/^"(.*)" อยู่ช่องที่ (\d+)$/)!;
    expect(dataset.items[Number(slot) - 1].label).toBe(label);
  });

  it('crosses out a wrong choice in game 4 and reaches the phones', () => {
    const state = enter(withElves({ team1: 'AI' }), 'TRIVIA_MURDER');
    const lastMan = { ...createInitialLastManState(state.teams), phase: 'PART1_TRIVIA' as const, part1Round: 1 };
    const asked = change(state, { status: 'ACTIVE', lastMan });
    const list = asked.lastManPart1Questions ?? getQuestionsForMode('live').lastManPart1Questions;
    expect(asked.round.elfHint!.removedKey).toBeTruthy();
    expect(asked.round.elfHint!.removedKey).not.toBe(list[0].correctKey);

    const phone = rehydrateStateFromLocal(JSON.parse(JSON.stringify(stripStaticDataForSync(asked))));
    expect(phone!.round.elfHint).toEqual(asked.round.elfHint);
    expect(phone!.teams.team1.elfUsedIn).toEqual([4]);
  });
});
