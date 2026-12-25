import { describe, expect, it } from 'vitest';
import {
  createInitialLastManState,
  DEFAULT_LAST_MAN_PART1_QUESTIONS,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import {
  AMIDAKUJI_GAPS,
  AMIDAKUJI_LANES,
  AMIDAKUJI_ROWS,
  canPlaceAmidakujiRung,
} from '../logic/amidakuji';
import {
  applyGame4Part1TriviaReveal,
  enterGame4AutoMinigame,
  evaluatePart2Statements,
  GAME4_CURSED_HEARTS,
  GAME4_STARTING_HEARTS,
  getAutoMatchedMinigamePool,
  getDeathDiceReadiness,
  getPart2Statements,
  isTeamTwoChoiceRestricted,
  KRAMPUS_BLOOD_DIE_FACES,
  KRAMPUS_ILLUSION_DIE_FACES,
  resolveGame4Minigame,
  resolveGame4Part2Round,
  rollKrampusTwoCursedDice,
  selectAutoMatchedMinigame,
  startGame4Part2Escape,
  triggerKrampusDeathDiceRoll,
} from '../logic/game4';
import { applyLmsMinigameAction } from '../logic/lastManLogic';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { KrampusGameState } from '../types/game';

function makeLastManState(toyFactoryCurseTeamId?: 'team1' | 'team2' | 'team3' | 'team4'): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.lastManPart1Questions = structuredClone(DEFAULT_LAST_MAN_PART1_QUESTIONS);
  state.lastManPart2Questions = structuredClone(DEFAULT_LAST_MAN_PART2_QUESTIONS);
  state.round.gameStage = 'TRIVIA_MURDER';
  state.round.status = 'ACTIVE';
  if (toyFactoryCurseTeamId) {
    state.teams[toyFactoryCurseTeamId].toyFactoryCurse = true;
  }
  state.round.lastMan = createInitialLastManState(state.teams);
  return state;
}

describe('Suite 5: Game 4 — THE LAST MAN STANDING (4 กลุ่ม 48 คน)', () => {
  it('Part 1 Init: starts with 3 hearts (2 if cursed from Game 3) and carries over coins', () => {
    const state = makeLastManState('team3');
    const lms = state.round.lastMan!;
    expect(lms.teamStates.team1.hearts).toBe(GAME4_STARTING_HEARTS);
    expect(lms.teamStates.team2.hearts).toBe(GAME4_STARTING_HEARTS);
    expect(lms.teamStates.team3.hearts).toBe(GAME4_CURSED_HEARTS);
    expect(lms.teamStates.team4.hearts).toBe(GAME4_STARTING_HEARTS);
    expect(state.teams.team1.coins).toBe(2000);
  });

  it('Part 1 Trivia: +250 normal, +500 Sole Survivor, and 0 KF skips Killing Floor with +100 ฿ all', () => {
    // Case A: Sole Survivor (+500)
    let s1 = makeLastManState();
    const q1 = s1.lastManPart1Questions![0];
    const correctKey = q1.correctKey;
    const wrongKey = correctKey === 'A' ? 'B' : 'A';
    s1.submissions = {
      team1: { teamId: 'team1', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team2: { teamId: 'team2', value: wrongKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team3: { teamId: 'team3', value: wrongKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team4: { teamId: 'team4', value: wrongKey, submittedAt: 1000, elapsedMs: 100, locked: true },
    };
    s1 = applyGame4Part1TriviaReveal(s1, q1, 2000);
    expect(s1.teams.team1.coins).toBe(2500); // +500 Sole Survivor
    expect(s1.round.lastMan!.teamStates.team1.inKillingFloor).toBe(false);
    expect(s1.round.lastMan!.teamStates.team2.inKillingFloor).toBe(true);
    expect(s1.round.lastMan!.phase).toBe('PART1_TRIVIA_REVEAL');

    // Case B: All 4 correct -> +250 each, enterGame4AutoMinigame skips Killing Floor with +100 ฿ all
    let s2 = makeLastManState();
    s2.submissions = {
      team1: { teamId: 'team1', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team2: { teamId: 'team2', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team3: { teamId: 'team3', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team4: { teamId: 'team4', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
    };
    s2 = applyGame4Part1TriviaReveal(s2, q1, 2000);
    expect(s2.teams.team1.coins).toBe(2350); // +250 trivia + 100 all-safe bonus
    expect(s2.round.lastMan!.activeMinigame).toBeNull();
    expect(s2.round.lastMan!.part1RoundBonusAll).toBe(100);
    expect(s2.teams.team4.coins).toBe(2350);
  });

  it('Auto-Matched Minigame pools match KF count (0/1/2-3/4) and never repeat consecutively', () => {
    expect(getAutoMatchedMinigamePool(0)).toEqual([]);
    expect(getAutoMatchedMinigamePool(1)).toEqual(['DARE_VOTE', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE']);
    expect(getAutoMatchedMinigamePool(2)).toEqual(['SPLIT_OR_STEAL', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE']);
    expect(getAutoMatchedMinigamePool(3)).toEqual(['SPLIT_OR_STEAL', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE']);
    expect(getAutoMatchedMinigamePool(4)).toEqual(['SPLIT_OR_STEAL', 'DEATH_DICE']);

    // Even with rng = 0, if lastMinigame matches pool[0], it picks another
    expect(selectAutoMatchedMinigame(1, 'DARE_VOTE', () => 0)).not.toBe('DARE_VOTE');
    expect(selectAutoMatchedMinigame(4, 'SPLIT_OR_STEAL', () => 0)).toBe('DEATH_DICE');
    expect(selectAutoMatchedMinigame(4, 'DEATH_DICE', () => 0)).toBe('SPLIT_OR_STEAL');
  });

  it('Part 1 Minigames: Split/Steal, Poisoned Wine, Dare Vote, Death Dice & Horizontal Amidakuji (<3 KB sync)', () => {
    let state = makeLastManState();
    state.round.lastMan!.phase = 'PART1_MINIGAME';

    // 1) SPLIT_OR_STEAL: team1 SPLIT vs team2 STEAL -> team1 -1 heart, team2 +300
    state.round.lastMan!.activeMinigame = 'SPLIT_OR_STEAL';
    state.round.lastMan!.teamStates.team1.inKillingFloor = true;
    state.round.lastMan!.teamStates.team2.inKillingFloor = true;
    state.round.lastMan!.splitStealPicks = { team1: 'SPLIT', team2: 'STEAL' };
    state = resolveGame4Minigame(state, 1000);
    expect(state.round.lastMan!.teamStates.team1.hearts).toBe(2);
    expect(state.teams.team2.coins).toBe(2300);

    // 2) POISONED_WINE: team1 drinks poisoned #2 -> -1 heart; team2 drinks safe #1 -> +150
    state.round.lastMan!.phase = 'PART1_MINIGAME';
    state.round.lastMan!.activeMinigame = 'POISONED_WINE';
    state.round.lastMan!.teamStates.team1.inKillingFloor = true;
    state.round.lastMan!.teamStates.team2.inKillingFloor = true;
    state.round.lastMan!.poisonedChalices = [2, 4];
    state.round.lastMan!.chalicePicks = { team1: 2, team2: 1 };
    state = resolveGame4Minigame(state, 2000);
    expect(state.round.lastMan!.teamStates.team1.hearts).toBe(1);
    expect(state.teams.team2.coins).toBe(2450);

    // 3) AMIDAKUJI: 6 lanes x 5 columns, valid rung placement & < 3 KB sync
    const lms = state.round.lastMan!;
    lms.phase = 'PART1_MINIGAME';
    lms.activeMinigame = 'AMIDAKUJI';
    lms.teamStates.team1.inKillingFloor = true;
    lms.teamStates.team2.inKillingFloor = false;
    lms.amidakuji = {
      rungs: [{ row: 0, gap: 1 }],
      outcomes: ['EXECUTE', 'SAFE_150', 'EXECUTE', 'JACKPOT_300', 'EXECUTE', 'SAFE_150'],
      lanePicks: {},
      playerRungs: {},
    };
    expect(AMIDAKUJI_LANES).toBe(6);
    expect(AMIDAKUJI_ROWS).toBe(10);
    expect(AMIDAKUJI_GAPS).toBe(5);
    expect(canPlaceAmidakujiRung(lms.amidakuji.rungs, 0, 2)).toBe(false); // adjacent in same col
    expect(
      applyLmsMinigameAction(state, 'team1', { subType: 'AMIDAKUJI_PICK_LANE', lane: 3 }, 2100)
    ).toBe(true);
    expect(
      applyLmsMinigameAction(state, 'team2', { subType: 'AMIDAKUJI_PLACE_RUNG', row: 2, gap: 0 }, 2200)
    ).toBe(true);

    const compact = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(compact)).length).toBeLessThan(3072);
    const hydrated = rehydrateStateFromLocal(compact, state);
    expect(hydrated.round.lastMan!.activeMinigame).toBe('AMIDAKUJI');
    expect(hydrated.round.lastMan!.amidakuji).toBeDefined();
  });

  it('Part 2 Head Start: 1,000 ฿ = +1 step (max +5 at 5,000 ฿), keeps the rest of the cash, and All-Ghost fail-safe revives at Step 0', () => {
    let rich = makeLastManState();
    rich.teams.team1.coins = 5300; // capped at +5 (5,000 ฿)
    rich.teams.team2.coins = 2200; // +2
    rich.teams.team3.coins = 999;  // +0
    rich.round.lastMan!.teamStates.team4.isGhost = true;
    rich.round.lastMan!.teamStates.team4.hearts = 0;

    rich = startGame4Part2Escape(rich, rich.lastManPart2Questions![0], 1000, () => 0);
    expect(rich.round.lastMan!.teamStates.team1.step).toBe(5);
    expect(rich.round.lastMan!.teamStates.team2.step).toBe(2);
    expect(rich.round.lastMan!.teamStates.team3.step).toBe(0);
    expect(rich.round.lastMan!.teamStates.team4.step).toBe(0);
    expect(rich.teams.team1.coins).toBe(300);
    expect(rich.teams.team2.coins).toBe(200);

    // Pre-Part 2 All-Ghost Fail-Safe -> all revive as Living (1 ❤️) at Step 0
    let allDead = makeLastManState();
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      allDead.round.lastMan!.teamStates[tid].isGhost = true;
      allDead.round.lastMan!.teamStates[tid].hearts = 0;
    });
    allDead = startGame4Part2Escape(allDead, allDead.lastManPart2Questions![0], 1000, () => 0);
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      expect(allDead.round.lastMan!.teamStates[tid].isGhost).toBe(false);
      expect(allDead.round.lastMan!.teamStates[tid].hearts).toBe(1);
      expect(allDead.round.lastMan!.teamStates[tid].step).toBe(0);
    });
  });

  it('Part 2 Asymmetric T/F, Krampus Collapse (+1 & Dark Fog), Ghost Possession (24.5 cap & speed tie-break), Mid-Game Revival & Step 25 Champion', () => {
    let state = makeLastManState();
    const q = state.lastManPart2Questions![0];
    const statements = getPart2Statements(q);
    // Find exact indices that are true vs false
    const trueIndices = statements.map((s, i) => (s.isTrue ? i : -1)).filter((i) => i >= 0);

    state = startGame4Part2Escape(state, q, 1000, () => 0); // hiddenIndex = 0 for all living/fogged teams
    state.round.lastMan!.phase = 'PART2_QUESTION';
    state.round.lastMan!.krampusStep = 2;

    // team1: Living -> restricted to 2 visible choices (statement 0 hidden)
    // team2: Clear Ghost (step 9 > krampusStep 2) -> sees all 3 choices
    // team3: Dark-Fogged Ghost (step 0 <= krampusStep 2) -> clamped & restricted to 2 choices
    // team4: Living at step 2 -> no answer (-1 => step 1) -> caught by Krampus Collapse (3)!
    state.round.lastMan!.teamStates.team1.step = 10;
    state.round.lastMan!.teamStates.team2 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 9, isDarkFogged: false };
    state.round.lastMan!.teamStates.team3 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 0, isDarkFogged: true };
    state.round.lastMan!.teamStates.team4.step = 2;

    expect(isTeamTwoChoiceRestricted(state.round.lastMan!, 'team1')).toBe(true);
    expect(isTeamTwoChoiceRestricted(state.round.lastMan!, 'team2')).toBe(false);
    expect(isTeamTwoChoiceRestricted(state.round.lastMan!, 'team3')).toBe(false);

    // Evaluate statement scoring directly
    const evalLiving = evaluatePart2Statements(
      statements,
      0,
      trueIndices.filter((i) => i !== 0)
    );
    expect(evalLiving.visibleCount).toBe(2);
    expect(evalLiving.stepsClimbed).toBe(2);

    const evalClearGhost = evaluatePart2Statements(statements, null, trueIndices);
    expect(evalClearGhost.visibleCount).toBe(3);
    expect(evalClearGhost.stepsClimbed).toBe(3);

    const wrongIndices = statements.map((s, i) => (!s.isTrue ? i : -1)).filter((i) => i >= 0);
    // team2 (Ghost at 9) reaches step 10 on the first statement while team1 (Living) still stands there -> Possession!
    state.submissions = {
      team1: {
        teamId: 'team1',
        value: trueIndices.filter((i) => i !== 0).join(',') || 'NONE',
        submittedAt: 1300,
        elapsedMs: 300,
        locked: true,
      },
      team2: {
        teamId: 'team2',
        value: trueIndices.join(',') || 'NONE',
        submittedAt: 1100,
        elapsedMs: 100,
        locked: true,
      },
      team3: {
        teamId: 'team3',
        value: wrongIndices.filter((i) => i !== 0).join(',') || 'NONE',
        submittedAt: 1200,
        elapsedMs: 200,
        locked: true,
      },
      // team4 no submission -> -1 (step 2 -> 1), then Krampus Collapse advances 2 -> 3 catching team4!
    };

    state = resolveGame4Part2Round(state, q, 2000, () => 0);

    // Possession: team2 revived as Living, team1 turned Ghost!
    expect(state.round.lastMan!.teamStates.team2.isGhost).toBe(false);
    expect(state.round.lastMan!.teamStates.team1.isGhost).toBe(true);
    expect(state.round.lastMan!.part2PossessionPairs).toEqual([
      { ghostTeamId: 'team2', humanTeamId: 'team1', atStep: 10 },
    ]);

    // Krampus Collapse: krampusStep 2 -> 3.5 (+1.5 in R1-3); team4 (step 1 <= 3.5) turned Ghost + Dark Fog
    expect(state.round.lastMan!.krampusStep).toBe(3.5);
    expect(state.round.lastMan!.teamStates.team4.isGhost).toBe(true);
    expect(state.round.lastMan!.teamStates.team4.step).toBe(1);
    expect(state.round.lastMan!.teamStates.team4.isDarkFogged).toBe(true);
    expect(state.round.lastMan!.part2CollapsedCaughtTeams).toContain('team4');

    // Mid-Game All-Ghost Revival + Champion at Step >= 25 tie-breaker
    state.round.lastMan!.phase = 'PART2_QUESTION';
    state.round.lastMan!.krampusStep = 22;
    state.round.lastMan!.teamStates.team1 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 23, isDarkFogged: false };
    state.round.lastMan!.teamStates.team2 = { hearts: 1, isGhost: false, inKillingFloor: false, step: 24, isDarkFogged: false };
    state.round.lastMan!.teamStates.team3 = { hearts: 1, isGhost: false, inKillingFloor: false, step: 24, isDarkFogged: false };
    state.round.lastMan!.teamStates.team4 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 20, isDarkFogged: true };

    state.submissions = {
      team1: { teamId: 'team1', value: trueIndices.join(',') || 'NONE', submittedAt: 1400, elapsedMs: 400, locked: true },
      team2: { teamId: 'team2', value: trueIndices.join(',') || 'NONE', submittedAt: 1300, elapsedMs: 300, locked: true },
      team3: { teamId: 'team3', value: trueIndices.join(',') || 'NONE', submittedAt: 1150, elapsedMs: 150, locked: true },
    };

    state = resolveGame4Part2Round(state, q, 3000, () => 0);
    // Ghost team1 caps at 24.5 (cannot win while ghost); team2 & team3 both hit 26, team3 faster (150ms < 300ms) -> takes the throne
    expect(state.round.lastMan!.teamStates.team1.step).toBeLessThanOrEqual(24.5);
    // but it still has to stay there for one more question
    expect(state.round.lastMan!.phase).toBe('PART2_REVEAL');
    expect(state.round.lastMan!.stairs!.throne).toBe('team3');
  });

  it('Strict no-repeat minigames across 5 rounds under all kfCount edge cases (0, 1, 2-3, 4)', () => {
    const used: Array<'DEATH_DICE' | 'POISONED_WINE' | 'AMIDAKUJI' | 'DARE_VOTE' | 'SPLIT_OR_STEAL'> = [];
    // kfCount === 0 skips without consuming a minigame
    expect(selectAutoMatchedMinigame(0, null, () => 0, used)).toBeNull();
    expect(used).toHaveLength(0);

    const kfCounts = [1, 2, 4, 3, 2];
    let last: (typeof used)[number] | null = null;
    for (const kf of kfCounts) {
      const picked = selectAutoMatchedMinigame(kf, last, () => 0, used);
      expect(picked).not.toBeNull();
      expect(used).not.toContain(picked!);
      used.push(picked!);
      last = picked;
    }
    expect(new Set(used).size).toBe(5);
  });

  it('Approach 1 Spectator Participation: Death Dice uncapped +1/-1 Krampus Critical & Split/Steal +100 prediction', () => {
    // 1. Death Dice: base roll 6 + majority (+1) -> UNCAPPED 7 (KRAMPUS CRITICAL defeats player's 6!)
    let diceState = makeLastManState();
    diceState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    diceState.round.lastMan!.teamStates.team2.inKillingFloor = false;
    diceState.round.lastMan!.teamStates.team3.inKillingFloor = false;
    diceState.round.lastMan!.teamStates.team4.inKillingFloor = false;
    diceState.round.lastMan!.activeMinigame = 'DEATH_DICE';
    diceState = enterGame4AutoMinigame(diceState, 1000, 30);
    diceState.round.lastMan!.krampusDiceRoll = 6;
    diceState.round.lastMan!.teamDiceRolls.team1 = 6;
    applyLmsMinigameAction(diceState, 'team2', { subType: 'DEATH_DICE_VOTE', modifier: 1 }, 1100);
    applyLmsMinigameAction(diceState, 'team3', { subType: 'DEATH_DICE_VOTE', modifier: 1 }, 1200);
    applyLmsMinigameAction(diceState, 'team4', { subType: 'DEATH_DICE_VOTE', modifier: -1 }, 1300);
    diceState = resolveGame4Minigame(diceState, 2000, () => 0);
    expect(diceState.round.lastMan!.deathDiceBaseKrampusRoll).toBe(6);
    expect(diceState.round.lastMan!.deathDiceModifier).toBe(1);
    expect(diceState.round.lastMan!.krampusDiceRoll).toBe(7); // uncapped KRAMPUS CRITICAL!
    expect(diceState.round.lastMan!.teamStates.team1.hearts).toBe(2); // 6 < 7 loses 1 heart!

    // Tie vote -> modifier = 0
    let tieState = makeLastManState();
    tieState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    tieState.round.lastMan!.teamStates.team2.inKillingFloor = true;
    tieState.round.lastMan!.activeMinigame = 'DEATH_DICE';
    tieState = enterGame4AutoMinigame(tieState, 1000, 30);
    tieState.round.lastMan!.krampusDiceRoll = 4;
    tieState.round.lastMan!.teamDiceRolls.team1 = 4;
    tieState.round.lastMan!.teamDiceRolls.team2 = 3;
    applyLmsMinigameAction(tieState, 'team3', { subType: 'DEATH_DICE_VOTE', modifier: 1 }, 1100);
    applyLmsMinigameAction(tieState, 'team4', { subType: 'DEATH_DICE_VOTE', modifier: -1 }, 1200);
    tieState = resolveGame4Minigame(tieState, 2000, () => 0);
    expect(tieState.round.lastMan!.deathDiceModifier).toBe(0);
    expect(tieState.round.lastMan!.krampusDiceRoll).toBe(4);

    // 2. Split or Steal spectator prediction (+100 on exact match, 0 on miss)
    let ssState = makeLastManState();
    ssState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    ssState.round.lastMan!.teamStates.team2.inKillingFloor = true;
    ssState.round.lastMan!.activeMinigame = 'SPLIT_OR_STEAL';
    ssState = enterGame4AutoMinigame(ssState, 1000, 30);
    applyLmsMinigameAction(ssState, 'team1', { subType: 'SPLIT_STEAL', choice: 'SPLIT' }, 1100);
    applyLmsMinigameAction(ssState, 'team2', { subType: 'SPLIT_STEAL', choice: 'STEAL' }, 1200);
    applyLmsMinigameAction(ssState, 'team3', { subType: 'SPLIT_STEAL_PREDICT', prediction: 'MIXED' }, 1300);
    applyLmsMinigameAction(ssState, 'team4', { subType: 'SPLIT_STEAL_PREDICT', prediction: 'ALL_SPLIT' }, 1400);
    ssState = resolveGame4Minigame(ssState, 2000, () => 0);
    expect(ssState.round.lastMan!.splitStealOutcome).toBe('MIXED');
    expect(ssState.teams.team3.coins).toBe(2100); // exact match +100
    expect(ssState.teams.team4.coins).toBe(2000); // miss +0
  });

  it('Death Dice Overhaul: Roll-Last Lock Gate, Blood+Illusion Dice, Fake-Out decoys, and Uncapped 8 Critical', () => {
    // 1. Verify exact custom die face distributions
    expect([...KRAMPUS_BLOOD_DIE_FACES]).toEqual([1, 1, 2, 2, 3, 3]);
    expect([...KRAMPUS_ILLUSION_DIE_FACES]).toEqual([0, 1, 2, 2, 3, 4]);

    // 2. Verify Illusion Die fake-out metadata:
    const critRoll = rollKrampusTwoCursedDice(() => 0.99);
    expect(critRoll.krampusDie1).toBe(3);
    expect(critRoll.krampusDie2).toBe(4);
    expect([1, 2]).toContain(critRoll.die2FakeFace);
    expect(critRoll.krampusBaseTotal).toBe(7);

    const miracleRoll = rollKrampusTwoCursedDice(() => 0.0);
    expect(miracleRoll.krampusDie1).toBe(1);
    expect(miracleRoll.krampusDie2).toBe(0);
    expect(miracleRoll.die2FakeFace).toBe(3);
    expect(miracleRoll.krampusBaseTotal).toBe(1);

    const normalRoll = rollKrampusTwoCursedDice(() => 0.5);
    expect(normalRoll.krampusDie1).toBe(2);
    expect(normalRoll.krampusDie2).toBe(2);
    expect(normalRoll.die2FakeFace).toBeNull();

    // 3. Strict Roll-Last Lock Gate
    let state = makeLastManState();
    state.round.lastMan!.teamStates.team1.inKillingFloor = true;
    state.round.lastMan!.teamStates.team2.inKillingFloor = true;
    state.round.lastMan!.teamStates.team3.inKillingFloor = false;
    state.round.lastMan!.teamStates.team4.inKillingFloor = false;
    state.round.lastMan!.activeMinigame = 'DEATH_DICE';
    state = enterGame4AutoMinigame(state, 1000, 30);

    expect(state.round.lastMan!.krampusRolled).toBe(false);
    expect(getDeathDiceReadiness(state, 5000).canRollKrampusDice).toBe(false);
    const blocked = triggerKrampusDeathDiceRoll(state, 5000, () => 0.99);
    expect(blocked.round.lastMan!.krampusRolled).toBe(false);

    applyLmsMinigameAction(state, 'team1', { subType: 'DEATH_DICE', value: 6 } as never, 6000);
    applyLmsMinigameAction(state, 'team2', { subType: 'DEATH_DICE', value: 6 } as never, 6100);
    applyLmsMinigameAction(state, 'team3', { subType: 'DEATH_DICE_VOTE', modifier: 1 }, 6200);
    expect(getDeathDiceReadiness(state, 6500).canRollKrampusDice).toBe(false);

    applyLmsMinigameAction(state, 'team4', { subType: 'DEATH_DICE_VOTE', modifier: 1 }, 6600);
    expect(getDeathDiceReadiness(state, 6700).canRollKrampusDice).toBe(true);

    const resolved = triggerKrampusDeathDiceRoll(state, 7000, () => 0.99);
    expect(resolved.round.lastMan!.krampusRolled).toBe(true);
    expect(resolved.round.lastMan!.krampusDie1).toBe(3);
    expect(resolved.round.lastMan!.krampusDie2).toBe(4);
    expect(resolved.round.lastMan!.deathDiceBaseKrampusRoll).toBe(7);
    expect(resolved.round.lastMan!.deathDiceModifier).toBe(1);
    expect(resolved.round.lastMan!.krampusDiceRoll).toBe(8);
    expect(resolved.round.lastMan!.teamStates.team1.hearts).toBe(2);
    expect(resolved.round.lastMan!.teamStates.team2.hearts).toBe(2);
  });
});
