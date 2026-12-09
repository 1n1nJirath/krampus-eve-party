import { describe, expect, it } from 'vitest';
import {
  createInitialLastManState,
  DEFAULT_LAST_MAN_PART1_QUESTIONS,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import {
  applyLmsBuyItem,
  applyLmsGreedTax,
  applyLmsMinigameAction,
  applyLmsPart1TriviaReveal,
  applyLmsPart2Reveal,
  applyLmsSoulSacrifice,
  applyLmsStartPart2Escape,
  applyLmsUseJetpack,
  isLmsDareVoteTied,
  resolveGhostPossessions,
} from '../logic/lastManLogic';
import { stripStaticDataForSync } from '../logic/syncLogic';
import { KrampusGameState } from '../types/game';

function makeLastManState(): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.lastManPart1Questions = structuredClone(DEFAULT_LAST_MAN_PART1_QUESTIONS);
  state.lastManPart2Questions = structuredClone(DEFAULT_LAST_MAN_PART2_QUESTIONS);
  state.round.gameStage = 'TRIVIA_MURDER';
  state.round.status = 'ACTIVE';
  state.round.lastMan = createInitialLastManState(state.teams);
  return state;
}

describe('Suite 5: Game 4 — THE LAST MAN STANDING', () => {
  it('Part 1: Soul Sacrifice trades -1 heart for +500 coins, locks to once per round (anti-exploit), and rejects at 1 heart or Ghost', () => {
    const state = makeLastManState();
    state.round.lastMan!.phase = 'PART1_BLACK_MARKET';

    expect(applyLmsSoulSacrifice(state, 'team1', 1000)).toBe(true);
    expect(state.round.lastMan!.teamStates.team1.hearts).toBe(3);
    expect(state.teams.team1.coins).toBe(1500);

    // Anti-exploit: reject second Sell Soul in the same round even if hearts > 1
    expect(applyLmsSoulSacrifice(state, 'team1', 1001)).toBe(false);
    expect(state.teams.team1.coins).toBe(1500);

    // Reject at 1 heart
    state.round.lastMan!.teamStates.team3.hearts = 1;
    expect(applyLmsSoulSacrifice(state, 'team3', 1002)).toBe(false);

    // Reject if ghost
    state.round.lastMan!.teamStates.team2.isGhost = true;
    state.round.lastMan!.teamStates.team2.hearts = 0;
    expect(applyLmsSoulSacrifice(state, 'team2', 1003)).toBe(false);
  });

  it('Part 1: Standard Trivia gives +250 (+500 Sole Survivor) and triggers PART1_MISERY_PULL when 1 team is wrong', () => {
    const s1 = makeLastManState();
    s1.round.lastMan!.phase = 'PART1_TRIVIA';
    const correctKey = s1.lastManPart1Questions![0].correctKey;
    const wrongKey = correctKey === 'A' ? 'B' : 'A';
    s1.submissions = {
      team1: { teamId: 'team1', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team2: { teamId: 'team2', value: wrongKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team3: { teamId: 'team3', value: wrongKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team4: { teamId: 'team4', value: wrongKey, submittedAt: 1000, elapsedMs: 100, locked: true },
    };
    applyLmsPart1TriviaReveal(s1, 2000);
    expect(s1.teams.team1.coins).toBe(1500); // +500 Sole Survivor
    expect(s1.round.lastMan!.phase).toBe('PART1_TRIVIA_REVEAL');

    const s2 = makeLastManState();
    s2.round.lastMan!.phase = 'PART1_TRIVIA';
    s2.submissions = {
      team1: { teamId: 'team1', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team2: { teamId: 'team2', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team3: { teamId: 'team3', value: correctKey, submittedAt: 1000, elapsedMs: 100, locked: true },
      team4: { teamId: 'team4', value: wrongKey, submittedAt: 1000, elapsedMs: 100, locked: true },
    };
    applyLmsPart1TriviaReveal(s2, 2000);
    expect(s2.teams.team1.coins).toBe(1250); // +250 normal
    expect(s2.round.lastMan!.phase).toBe('PART1_MISERY_PULL');
    expect(s2.round.lastMan!.miseryPullTeamId).toBe('team4');
  });

  it('Part 1 Minigames: Poison confirmation, Darevote tie detection, and Round 5 Amidakuji under 3 KB', () => {
    const state = makeLastManState();
    state.round.lastMan!.phase = 'PART1_MINIGAME';
    expect(
      applyLmsMinigameAction(
        state,
        'team1',
        { subType: 'POISON_SET', chalices: [2, 4], confirm: true },
        1500
      )
    ).toBe(true);
    expect(state.round.lastMan!.poisonConfirmedTeams?.team1).toBe(true);
    expect(state.round.lastMan!.poisonedChalices).toEqual([2, 4]);

    state.round.lastMan!.dareVotes = { team1: 'SPARE', team2: 'EXECUTE' };
    expect(isLmsDareVoteTied(state.round.lastMan!)).toBe(true);
    state.round.lastMan!.dareVotes = { team1: 'SPARE', team2: 'SPARE', team3: 'EXECUTE' };
    expect(isLmsDareVoteTied(state.round.lastMan!)).toBe(false);

    // Round 5 Amidakuji
    state.round.lastMan!.part1Round = 5;
    state.round.lastMan!.teamStates.team1.inKillingFloor = true;
    state.round.lastMan!.teamStates.team2.inKillingFloor = false;
    state.round.lastMan!.amidakuji = {
      rungs: [{ row: 0, gap: 1 }],
      outcomes: ['EXECUTE', 'SAFE_150', 'EXECUTE', 'JACKPOT_300', 'EXECUTE', 'SAFE_150'],
      lanePicks: {},
      teamRungs: {},
    };
    expect(
      applyLmsMinigameAction(state, 'team1', { subType: 'AMIDAKUJI_PICK_LANE', lane: 3 }, 1600)
    ).toBe(true);
    expect(
      applyLmsMinigameAction(state, 'team2', { subType: 'AMIDAKUJI_PLACE_RUNG', row: 2, gap: 0 }, 1700)
    ).toBe(true);
    expect(state.round.lastMan!.amidakuji.lanePicks.team1).toBe(3);
    expect(state.round.lastMan!.amidakuji.teamRungs.team2).toMatchObject({ row: 2, gap: 0 });

    const compact = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(compact)).length).toBeLessThan(3072);
  });

  it('Part 1 Black Market: atomic stock lock, Mirror Shield reflection vs Hell Chains, Ghost freeze, and Greed Tax', () => {
    const state = makeLastManState();
    state.round.lastMan!.phase = 'PART1_BLACK_MARKET';

    // Concurrency: stock = 1 for MIRROR_SHIELD -> team1 succeeds, team2 rejected with no deduction
    expect(applyLmsBuyItem(state, 'team1', 'MIRROR_SHIELD', undefined, 1000)).toBe(true);
    expect(state.teams.team1.coins).toBe(850);
    expect(applyLmsBuyItem(state, 'team2', 'MIRROR_SHIELD', undefined, 1001)).toBe(false);
    expect(state.teams.team2.coins).toBe(1000);

    // Mirror Shield reflects SNIPER_SHOT back to team2
    expect(applyLmsBuyItem(state, 'team2', 'SNIPER_SHOT', 'team1', 1002)).toBe(true);
    expect(state.round.lastMan!.teamStates.team1.hearts).toBe(4);
    expect(state.round.lastMan!.teamStates.team1.mirrorShield).toBe(false);
    expect(state.round.lastMan!.teamStates.team2.hearts).toBe(3);

    // Mirror Shield CANNOT block HELL_CHAINS
    expect(applyLmsBuyItem(state, 'team3', 'MIRROR_SHIELD', undefined, 1003)).toBe(false); // stock 0
    state.round.lastMan!.teamStates.team3.mirrorShield = true;
    expect(applyLmsBuyItem(state, 'team2', 'HELL_CHAINS', undefined, 1004)).toBe(true);
    expect(state.round.lastMan!.teamStates.team3.inKillingFloor).toBe(true);

    // Ghost cannot buy anything
    state.round.lastMan!.teamStates.team4.isGhost = true;
    state.round.lastMan!.teamStates.team4.hearts = 0;
    expect(applyLmsBuyItem(state, 'team4', 'CURSE_BOX', 'team3', 1005)).toBe(false);

    // Greed Tax (> 1,000 loses 50%, <= 1,000 unaffected)
    state.teams.team1.coins = 1400;
    state.teams.team2.coins = 1000;
    applyLmsGreedTax(state, 2000);
    expect(state.teams.team1.coins).toBe(700);
    expect(state.teams.team2.coins).toBe(1000);
  });

  it('Part 2: All-Ghost Safeguard & Head-Start (400 = +1 step, max 3, coins reset to 0)', () => {
    // All ghosts -> revive all at step 0
    const allDead = makeLastManState();
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      allDead.round.lastMan!.teamStates[tid].isGhost = true;
      allDead.round.lastMan!.teamStates[tid].hearts = 0;
    });
    applyLmsStartPart2Escape(allDead, 1000);
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      expect(allDead.round.lastMan!.teamStates[tid].isGhost).toBe(false);
      expect(allDead.round.lastMan!.teamStates[tid].step).toBe(0);
    });

    // Head-start conversion
    const rich = makeLastManState();
    rich.teams.team1.coins = 2500; // capped at +3
    rich.teams.team2.coins = 850;  // +2
    rich.teams.team3.coins = 399;  // +0
    rich.round.lastMan!.teamStates.team4.isGhost = true;
    rich.round.lastMan!.teamStates.team4.hearts = 0;
    applyLmsStartPart2Escape(rich, 1000);
    expect(rich.round.lastMan!.teamStates.team1.step).toBe(3);
    expect(rich.round.lastMan!.teamStates.team2.step).toBe(2);
    expect(rich.round.lastMan!.teamStates.team3.step).toBe(0);
    expect(rich.round.lastMan!.teamStates.team4.step).toBe(0);
    expect(rich.teams.team1.coins).toBe(0);
  });

  it('Part 2: Speed ranking, Ghost Possession, Krampus Pursuit (+1.5), Jetpack, and Champion at step >= 25', () => {
    const state = makeLastManState();
    applyLmsStartPart2Escape(state, 1000);
    const lms = state.round.lastMan!;
    lms.phase = 'PART2_QUESTION';
    lms.teamStates.team1.step = 5;
    lms.teamStates.team2.step = 5;
    lms.teamStates.team3.step = 5;
    lms.teamStates.team4.step = 1; // will be caught by Krampus or left behind

    const correct = state.lastManPart2Questions![0].correctKey;
    const wrong = correct === 'A' ? 'B' : 'A';
    state.submissions = {
      team1: { teamId: 'team1', value: correct, submittedAt: 1100, elapsedMs: 100, locked: true },
      team2: { teamId: 'team2', value: correct, submittedAt: 1200, elapsedMs: 200, locked: true },
      team3: { teamId: 'team3', value: wrong, submittedAt: 1300, elapsedMs: 300, locked: true },
      // team4 did not answer -> -1 (1 - 1 = 0)
    };

    applyLmsPart2Reveal(state, 2000);
    expect(lms.teamStates.team1.step).toBe(8); // +3
    expect(lms.teamStates.team2.step).toBe(7); // +2
    expect(lms.teamStates.team3.step).toBe(5); // +0
    expect(lms.part2RevealBreakdown?.[0]).toMatchObject({
      teamId: 'team1',
      isCorrect: true,
      answeredInMs: 100,
      stepsClimbed: 3,
    });
    expect(lms.part2RevealBreakdown?.[1]).toMatchObject({
      teamId: 'team2',
      isCorrect: true,
      answeredInMs: 200,
      stepsClimbed: 2,
    });
    // Krampus moved 0 -> 1.5, caught team4 at step 0 -> turns Ghost and kicked to 2.5!
    expect(lms.krampusStep).toBe(1.5);
    expect(lms.teamStates.team4.isGhost).toBe(true);
    expect(lms.teamStates.team4.step).toBe(2.5);

    // Ghost possession: ghost team4 advances to step 5 -> swaps with living team3 (step 5)
    lms.teamStates.team4.step = 5;
    resolveGhostPossessions(state, 3000);
    expect(lms.teamStates.team4.isGhost).toBe(false);
    expect(lms.teamStates.team3.isGhost).toBe(true);

    // Jetpack pushes living team to >= 25 -> immediate CHAMPION!
    lms.teamStates.team1.step = 23;
    lms.teamStates.team1.jetpacks = 1;
    expect(applyLmsUseJetpack(state, 'team1', 4000)).toBe(true);
    expect(lms.teamStates.team1.step).toBe(25);
    expect(lms.phase).toBe('CHAMPION');
    expect(lms.winnerTeamId).toBe('team1');
  });

  it('Chronological Kill Feed accumulates ALL actions in order without overwriting and stays < 3 KB in STATE_SYNC', () => {
    const state = makeLastManState();
    state.round.lastMan!.phase = 'PART1_BLACK_MARKET';
    state.round.lastMan!.teamStates.team3.inKillingFloor = true;

    expect(applyLmsSoulSacrifice(state, 'team1', 1000)).toBe(true);
    expect(applyLmsBuyItem(state, 'team1', 'MIRROR_SHIELD', undefined, 1100)).toBe(true);
    expect(applyLmsBuyItem(state, 'team2', 'SNIPER_SHOT', 'team1', 1200)).toBe(true);
    expect(applyLmsBuyItem(state, 'team1', 'CURSE_BOX', 'team3', 1300)).toBe(true);
    expect(applyLmsBuyItem(state, 'team4', 'HELL_CHAINS', undefined, 1400)).toBe(true);

    const feed = state.round.lastMan!.killFeed;
    expect(feed).toHaveLength(5);
    // Chronological newest-first order with every earlier entry intact
    expect(feed[0].timestamp).toBe(1400);
    expect(feed[1].timestamp).toBe(1300);
    expect(feed[2].timestamp).toBe(1200);
    expect(feed[3].timestamp).toBe(1100);
    expect(feed[4].timestamp).toBe(1000);

    const compact = stripStaticDataForSync(state);
    expect(compact.round.lastMan?.killFeed).toHaveLength(5);
    const payloadBytes = new TextEncoder().encode(JSON.stringify(compact)).length;
    expect(payloadBytes).toBeLessThan(3072);
  });
});
