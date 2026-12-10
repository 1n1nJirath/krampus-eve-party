import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import {
  applyPollMinePick,
  buildPollMineSnakeOrder,
  initPollMineGame,
  startPollMineQuestion,
} from '../logic/pollMine';
import { stripStaticDataForSync } from '../logic/syncLogic';
import { ChoiceOption, KrampusGameState } from '../types/game';

function make12Choices(): ChoiceOption[] {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  return letters.map((k, idx) => ({
    key: k,
    label: `Option ${k}`,
    rank: idx + 1,
    votes: Math.max(2, 20 - idx),
    isOpened: false,
  }));
}

function makeReadyState(): KrampusGameState {
  const base = structuredClone(INITIAL_GAME_STATE);
  (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
    base.teams[tid].isRegistered = true;
  });
  return initPollMineGame(base);
}

describe('Game 1: The Poll Mine (12 Doors / 4 Teams / Inflation Control)', () => {
  it('initializes all 4 teams with 1,000 Coins and 3 Torches', () => {
    const state = makeReadyState();
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      expect(state.teams[tid].coins).toBe(1000);
      expect(state.teams[tid].shields).toBe(3);
    });
  });

  it('builds Q1 Snake Draft (1-2-3-4-4-3-2-1) and Q2 Reverse Snake Draft (4-3-2-1-1-2-3-4)', () => {
    const state = makeReadyState();
    expect(buildPollMineSnakeOrder(state.teams, 1)).toEqual([
      'team1',
      'team2',
      'team3',
      'team4',
      'team4',
      'team3',
      'team2',
      'team1',
    ]);
    expect(buildPollMineSnakeOrder(state.teams, 2)).toEqual([
      'team4',
      'team3',
      'team2',
      'team1',
      'team1',
      'team2',
      'team3',
      'team4',
    ]);
  });

  it('Q1 rewards +200 Coins & +1 Torch on Top 5 (#1-#5), and Q2 treats #1-#2 as traps while rewarding #3-#7', () => {
    let state = startPollMineQuestion(makeReadyState(), 1, make12Choices(), 25, 1000);
    // Q1 Turn 1: team1 picks rank #1 (A) -> +200 Coins, +1 Torch
    let res = applyPollMinePick(state, 'team1', 'A', 1100);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team1.coins).toBe(1200);
    expect(state.teams.team1.shields).toBe(4);

    // Phase A sync hides rank on opened Q1 door before full reveal
    const compactPhaseA = stripStaticDataForSync(state);
    expect(compactPhaseA.round.choices.find((c) => c.key === 'A')?.rank).toBeUndefined();

    // Q2: team4 picks rank #1 (A) -> TRAP in Q2! (-1 Torch, 0 Coins)
    state = startPollMineQuestion(state, 2, make12Choices(), 25, 2000);
    res = applyPollMinePick(state, 'team4', 'A', 2100);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team4.coins).toBe(1000);
    expect(state.teams.team4.shields).toBe(2);

    // Q2 Turn 2: team3 picks rank #3 (C) -> TARGET in Q2! (+200 Coins, +1 Torch)
    res = applyPollMinePick(state, 'team3', 'C', 2200);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team3.coins).toBe(1200);
    expect(state.teams.team3.shields).toBe(4);
  });

  it('triggers "หลบคำตอบหมด!" (-200 Coins to ALL 4 teams) on 7th trap opened and opens all doors for Phase B', () => {
    let state = startPollMineQuestion(makeReadyState(), 1, make12Choices(), 25, 1000);
    const trapKeys = ['F', 'G', 'H', 'I', 'J', 'K', 'L']; // ranks 6..12 (7 traps)
    const order = state.round.snakeDraftOrder!;

    for (let i = 0; i < 7; i++) {
      const res = applyPollMinePick(state, order[i], trapKeys[i], 1000 + i * 100);
      expect(res.applied).toBe(true);
      state = res.nextState;
    }

    expect(state.round.pollMineTrapExhausted).toBe(true);
    expect(state.round.status).toBe('REVEALED');
    expect(state.round.choices.every((c) => c.isOpened)).toBe(true);
    // Every team lost -200 on the 7th trap
    expect(state.teams.team1.coins).toBe(800);
    expect(state.teams.team2.coins).toBe(800);
    expect(state.teams.team3.coins).toBe(800);
    expect(state.teams.team4.coins).toBe(800);
  });

  it('enforces mandatory -500 Coins -> +2 Torches revival on 0 Torches and allows negative coin balances', () => {
    let state = makeReadyState();
    state.teams.team1.coins = 300;
    state.teams.team1.shields = 1;
    state = startPollMineQuestion(state, 1, make12Choices(), 25, 1000);

    // team1 picks trap F -> 0 torches -> mandatory revival -500 => -200 Coins, +2 Torches
    const res = applyPollMinePick(state, 'team1', 'F', 1100);
    expect(res.applied).toBe(true);
    expect(res.nextState.teams.team1.coins).toBe(-200);
    expect(res.nextState.teams.team1.shields).toBe(2);
    expect(res.nextState.round.pollMineLastFeedback?.revived).toBe(true);
  });

  it('Q3 sequential #12 -> #1 keeps exact doors open, closes wrong doors back, and eliminates at <3 unopened doors without -500', () => {
    let state = startPollMineQuestion(makeReadyState(), 3, make12Choices(), 25, 1000);

    // Turn 1 (team1): picks wrong door A (#1 instead of #12) -> -1 Torch, door closes back!
    let res = applyPollMinePick(state, 'team1', 'A', 1100);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team1.shields).toBe(2);
    expect(state.round.choices.find((c) => c.key === 'A')?.isOpened).toBe(false);
    expect(state.round.pollMineExpectedRank).toBe(12);

    // Turn 2 (team2): picks exact #12 (L) -> 0 Coins, 0 Torches, door stays open, expectedRank -> 11
    res = applyPollMinePick(state, 'team2', 'L', 1200);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team2.coins).toBe(1000);
    expect(state.teams.team2.shields).toBe(3);
    expect(state.round.choices.find((c) => c.key === 'L')?.isOpened).toBe(true);
    expect(state.round.pollMineExpectedRank).toBe(11);

    // Fast-forward to only 2 unopened doors (#2 B and #1 A)
    state.round.choices = state.round.choices.map((c) =>
      c.rank && c.rank >= 3 ? { ...c, isOpened: true } : { ...c, isOpened: false }
    );
    state.round.pollMineExpectedRank = 2;
    state.round.snakeDraftIndex = 0; // team1's turn
    state.teams.team1.shields = 1;
    state.teams.team1.coins = 1000;

    // team1 misses #2 -> 0 torches with <3 unopened doors -> Eliminated immediately with NO -500!
    res = applyPollMinePick(state, 'team1', 'A', 1300);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team1.shields).toBe(0);
    expect(state.teams.team1.coins).toBe(1000); // NO -500 deduction
    expect(state.round.pollMineEliminatedTeams).toContain('team1');
    expect(state.round.pollMineLastFeedback?.eliminated).toBe(true);

    // STATE_SYNC payload stays < 3 KB
    const syncBytes = new TextEncoder().encode(JSON.stringify(stripStaticDataForSync(state))).length;
    expect(syncBytes).toBeLessThan(3072);
  });
});
