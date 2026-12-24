import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESETS, INITIAL_GAME_STATE, createRoundFromPreset } from '../data/initialData';
import { getPlayerRulesForRound } from '../logic/adminFlowLogic';
import {
  advancePollMineNextTurn,
  appendQ3MissedDoorLog,
  applyPollMinePick,
  buildPollMineSnakeOrder,
  buildSavedPresetFromRound,
  ensurePollMineTurnOrder,
  enterPollMineSummary,
  getPollMinePickBlockReason,
  initPollMineGame,
  mergeGame1CustomPresets,
  resolveGame1TurnTimeout,
  startPollMineQuestion,
  submitGame1DoorPick,
} from '../logic/pollMine';
import { applyPlayerAction, rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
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

  it('builds continuous cyclic order (1->2->3->4) and carries over nextTurnTeamIndex across Q1 -> Q2 -> Q3', () => {
    const state = makeReadyState();
    expect(buildPollMineSnakeOrder(state.teams, 1, 0)).toEqual([
      'team1',
      'team2',
      'team3',
      'team4',
      'team1',
      'team2',
      'team3',
      'team4',
    ]);

    // Q1 ends after 2 picks (team1, team2) -> nextTurnTeamIndex = 2 (team3)
    let q1 = startPollMineQuestion(state, 1, make12Choices(), 25, 1000);
    q1 = applyPollMinePick(q1, 'team1', 'A', 1100).nextState;
    expect(q1.round.status).toBe('ACTIVE'); // Does NOT end after 1 pick!
    expect(q1.round.pollMineTurnPhase).toBe('AWAITING_NEXT_TURN'); // Paused until Admin clicks Next Turn
    expect(q1.round.isTimerRunning).toBe(false);
    expect(q1.round.choices.find((c) => c.key === 'A')?.openedByTeamId).toBe('team1');
    // Second pick while paused is rejected until Admin advances
    expect(applyPollMinePick(q1, 'team2', 'B', 1150).applied).toBe(false);
    expect(q1.round.pollMineLastTurnOutcome).toMatchObject({
      teamId: 'team1',
      doorKey: 'A',
      isCorrect: true,
      coinDelta: 200,
      torchDelta: 1,
    });
    expect(q1.round.pollMineLastTurnOutcome?.revealedRank).toBeUndefined();

    // Admin advances to Team 2
    q1 = advancePollMineNextTurn(q1, 1180);
    expect(q1.round.pollMineTurnPhase).toBe('PICKING');
    q1 = applyPollMinePick(q1, 'team2', 'B', 1200).nextState;
    q1 = advancePollMineNextTurn(q1, 1250);
    expect(q1.round.nextTurnTeamIndex).toBe(2); // Next is team3

    // Q2 starts directly at team3 (nextTurnTeamIndex = 2)
    let q2 = startPollMineQuestion(q1, 2, make12Choices(), 25, 2000);
    expect(q2.round.snakeDraftOrder?.[0]).toBe('team3');
    expect(q2.round.snakeDraftOrder?.[1]).toBe('team4');
    expect(q2.round.snakeDraftOrder?.[2]).toBe('team1');

    // Finish Q2 on team3's turn -> nextTurnTeamIndex = 3 (team4) -> Q3 starts at team4!
    q2 = applyPollMinePick(q2, 'team3', 'C', 2100).nextState;
    q2 = advancePollMineNextTurn(q2, 2150);
    expect(q2.round.nextTurnTeamIndex).toBe(3);
    const q3 = startPollMineQuestion(q2, 3, make12Choices(), 25, 3000);
    expect(q3.round.snakeDraftIndex).toBe(3);
    expect(q3.round.snakeDraftOrder?.[q3.round.snakeDraftIndex!]).toBe('team4');
  });

  it('Q1 rewards +200 Coins & +1 Torch on Top 5 (#1-#5), and Q2 treats #1-#2 as traps while rewarding #3-#7', () => {
    let state = startPollMineQuestion(makeReadyState(), 1, make12Choices(), 25, 1000);
    // Q1 Turn 1: team1 picks rank #1 (A) -> +200 Coins, +1 Torch
    let res = applyPollMinePick(state, 'team1', 'A', 1100);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team1.coins).toBe(1200);
    expect(state.teams.team1.shields).toBe(4);
    expect(state.round.pollMineLastTurnOutcome?.isCorrect).toBe(true);

    // Phase A sync hides rank on opened Q1 door before full reveal
    const compactPhaseA = stripStaticDataForSync(state);
    expect(compactPhaseA.round.choices.find((c) => c.key === 'A')?.rank).toBeUndefined();

    // Q2: starts at team2 (carried over from Q1 Turn 1) -> picks rank #1 (A) -> TRAP in Q2! (-1 Torch, 0 Coins)
    state = advancePollMineNextTurn(state, 1200);
    state = startPollMineQuestion(state, 2, make12Choices(), 25, 2000);
    res = applyPollMinePick(state, 'team2', 'A', 2100);
    expect(res.applied).toBe(true);
    state = advancePollMineNextTurn(res.nextState, 2150);
    expect(state.teams.team2.coins).toBe(1000);
    expect(state.teams.team2.shields).toBe(2);
    expect(state.round.pollMineLastTurnOutcome?.isCorrect).toBe(false);

    // Q2 Turn 2: team3 picks rank #3 (C) -> TARGET in Q2! (+200 Coins, +1 Torch)
    res = applyPollMinePick(state, 'team3', 'C', 2200);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team3.coins).toBe(1200);
    expect(state.teams.team3.shields).toBe(4);
    expect(state.round.pollMineLastTurnOutcome?.isCorrect).toBe(true);
    expect(state.round.choices.find((c) => c.key === 'C')?.openedByTeamId).toBe('team3');
  });

  it('triggers "หลบคำตอบหมด!" (-200 Coins to ALL 4 teams) on 7th trap opened and opens all doors for Phase B', () => {
    let state = startPollMineQuestion(makeReadyState(), 1, make12Choices(), 25, 1000);
    const trapKeys = ['F', 'G', 'H', 'I', 'J', 'K', 'L']; // ranks 6..12 (7 traps)
    const order = state.round.snakeDraftOrder!;

    for (let i = 0; i < 7; i++) {
      const res = applyPollMinePick(state, order[i], trapKeys[i], 1000 + i * 100);
      expect(res.applied).toBe(true);
      state = advancePollMineNextTurn(res.nextState, 1050 + i * 100);
    }

    expect(state.round.pollMineTrapExhausted).toBe(true);
    expect(state.round.status).toBe('REVEALED');
    expect(state.round.choices.every((c) => c.isOpened)).toBe(true);
    // Enter summary stage cleanly
    const summaryState = enterPollMineSummary(state);
    expect(summaryState.round.pollMineTurnPhase).toBe('GAME1_SUMMARY');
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

  it('Q3 sequential #12 -> #1 keeps exact doors open with openedByTeamId, closes wrong doors back, and eliminates when <3 doors opened', () => {
    let state = startPollMineQuestion(makeReadyState(), 3, make12Choices(), 25, 1000);

    // Turn 1 (team1): picks wrong door A (#1 instead of #12) -> -1 Torch, door closes back!
    let res = applyPollMinePick(state, 'team1', 'A', 1100);
    expect(res.applied).toBe(true);
    state = advancePollMineNextTurn(res.nextState, 1150);
    expect(state.teams.team1.shields).toBe(2);
    expect(state.round.choices.find((c) => c.key === 'A')?.isOpened).toBe(false);
    expect(state.round.pollMineExpectedRank).toBe(12);

    // Turn 2 (team2): picks exact #12 (L) -> +100 Coins (or 0), door stays open with openedByTeamId = 'team2', expectedRank -> 11
    res = applyPollMinePick(state, 'team2', 'L', 1200);
    expect(res.applied).toBe(true);
    state = advancePollMineNextTurn(res.nextState, 1250);
    expect(state.round.choices.find((c) => c.key === 'L')?.isOpened).toBe(true);
    expect(state.round.choices.find((c) => c.key === 'L')?.openedByTeamId).toBe('team2');
    expect(state.round.pollMineExpectedRank).toBe(11);

    // Still only 1 opened door -> now open 3 more doors so >= 3 doors are opened and verify
    // Game 1.3 STILL eliminates immediately at 0 torches (NO -500 bailout, NO +2 torches!)
    state.round.choices[10].isOpened = true; // #11
    state.round.choices[9].isOpened = true;  // #10
    state.round.choices[8].isOpened = true;  // #9
    state.round.pollMineExpectedRank = 8;
    state.round.snakeDraftIndex = 0; // team1
    state.teams.team1.shields = 1;
    state.teams.team1.coins = 1000;

    // team1 misses #8 -> 0 torches in Game 1.3 -> Instant death with NO -500 deduction!
    res = applyPollMinePick(state, 'team1', 'A', 1300);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team1.shields).toBe(0);
    expect(state.teams.team1.coins).toBe(1000); // NO -500 deduction
    expect(state.round.pollMineEliminatedTeams).toContain('team1');
    expect(state.round.pollMineLastFeedback?.eliminated).toBe(true);
    expect(state.round.pollMineLastFeedback?.revived).toBe(false);
    expect(state.round.pollMineLastFeedback?.message).toContain('คบเพลิงหมด · ตายทันที!');

    // Advance turn skips eliminated team1 cleanly
    const afterElim = advancePollMineNextTurn(state, 1350);
    expect(afterElim.round.snakeDraftOrder?.[afterElim.round.snakeDraftIndex ?? 0]).not.toBe('team1');

    // STATE_SYNC payload stays < 3 KB
    const syncBytes = new TextEncoder().encode(JSON.stringify(stripStaticDataForSync(state))).length;
    expect(syncBytes).toBeLessThan(3072);
  });

  it('Q3 ends automatically after 3 full rounds (12 turns) via pollMinePendingQuestionEnd', () => {
    let state = startPollMineQuestion(makeReadyState(), 3, make12Choices(), 25, 1000);
    // Give plenty of torches so nobody dies early
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      state.teams[tid].shields = 10;
      state.teams[tid].candles = 10;
    });
    for (let t = 0; t < 12; t++) {
      const activeTid = state.round.snakeDraftOrder![state.round.snakeDraftIndex ?? 0];
      const pick = applyPollMinePick(state, activeTid, 'A', 2000 + t * 100);
      expect(pick.applied).toBe(true);
      state = pick.nextState;
      if (t < 11) {
        expect(state.round.pollMinePendingQuestionEnd).toBe(false);
        state = advancePollMineNextTurn(state, 2050 + t * 100);
      } else {
        expect(state.round.pollMinePendingQuestionEnd).toBe(true);
      }
    }
  });

  it('tracks Host-only Q3 (1.3) missed doors log without leaking ranks into STATE_SYNC', () => {
    let state = startPollMineQuestion(makeReadyState(), 3, make12Choices(), 25, 1000);
    // team1 misses rank #12 by picking A (#1)
    state = applyPollMinePick(state, 'team1', 'A', 1100).nextState;
    const log1 = appendQ3MissedDoorLog([], state.round);
    expect(log1).toHaveLength(1);
    expect(log1[0]).toMatchObject({
      turnNumber: 1,
      teamId: 'team1',
      doorKey: 'A',
      actualRank: 1,
    });
    // Duplicate timestamp is ignored
    expect(appendQ3MissedDoorLog(log1, state.round)).toHaveLength(1);
    // Exact pick does not append to missed log
    state = advancePollMineNextTurn(state, 1150);
    state = applyPollMinePick(state, 'team2', 'L', 1200).nextState;
    expect(appendQ3MissedDoorLog(log1, state.round)).toHaveLength(1);
  });

  it('ships 3 score-free 12-item ranked default questions and persists score-free edits cleanly', () => {
    const g1Presets = DEFAULT_PRESETS.filter((p) => p.gameStage === 'POLL_MINE');
    expect(g1Presets).toHaveLength(3);
    expect(g1Presets.map((p) => p.questionText)).toEqual([
      'สาเหตุยอดฮิตที่ทำให้มาเรียน / มานัดสายที่สุด',
      'พฤติกรรมที่เกิดขึ้นบ่อยที่สุดเวลาไปกินบุฟเฟ่ต์กับเพื่อน',
      'แอปพลิเคชันที่เปิดใช้งานบ่อยที่สุดในชีวิตประจำวัน',
    ]);
    for (const p of g1Presets) {
      expect(p.choices).toHaveLength(12);
      const ranks = p.choices.map((c) => c.rank).sort((a, b) => (a ?? 0) - (b ?? 0));
      expect(ranks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      expect(p.choices.every((c) => c.votes === undefined)).toBe(true);
    }

    // Simulate editing Q1 title & item label without any score field and saving
    const editedRound = createRoundFromPreset(g1Presets[0]);
    editedRound.questionText = 'คำถามทดสอบที่แก้ไขแล้ว';
    editedRound.choices[0] = { ...editedRound.choices[0], label: 'คำตอบแก้ไขใหม่', rank: 1 };
    const saved = buildSavedPresetFromRound(editedRound, g1Presets[0]);
    const merged = mergeGame1CustomPresets(DEFAULT_PRESETS, { [saved.id]: saved });
    const reloaded = merged.find((p) => p.id === 'pm-1')!;
    expect(reloaded.questionText).toBe('คำถามทดสอบที่แก้ไขแล้ว');
    expect(reloaded.choices[0].label).toBe('คำตอบแก้ไขใหม่');

    // Verify updated finalized Game 1 rules copy on /play modal
    const r1 = getPlayerRulesForRound(createRoundFromPreset(g1Presets[0]));
    const r2 = getPlayerRulesForRound(createRoundFromPreset(g1Presets[1]));
    const r3 = getPlayerRulesForRound(createRoundFromPreset(g1Presets[2]));
    expect(r1.goal).toContain('#1–#5');
    expect(r1.goal).toContain('+200 ฿');
    expect(r2.goal).toContain('#3–#7');
    expect(r3.goal).toContain('#12');
    expect(r3.penalty).not.toContain('+300');
  });

  it('routes /play POLL_MINE_PICK and /admin submitGame1DoorPick through one unified reveal state and rejects duplicate turn triggers', () => {
    const base = startPollMineQuestion(makeReadyState(), 1, make12Choices(), 25, 1000);

    // 1. /play action path
    const playRes = applyPlayerAction(
      base,
      {
        type: 'POLL_MINE_PICK',
        teamId: 'team1',
        actionId: 'play-door-a',
        clientTimestamp: 1100,
        payload: { doorKey: 'A' },
      },
      1100
    );
    expect(playRes.status).toBe('APPLIED');
    expect(playRes.nextState.round.pollMineTurnPhase).toBe('AWAITING_NEXT_TURN');
    expect(playRes.nextState.round.pollMineActiveRevealDoorKey).toBe('A');
    expect(playRes.nextState.round.pollMineLastTurnOutcome).toMatchObject({
      teamId: 'team1',
      doorKey: 'A',
      isCorrect: true,
    });

    // Duplicate trigger in the same turn is rejected while AWAITING_NEXT_TURN
    const dupRes = applyPlayerAction(
      playRes.nextState,
      {
        type: 'POLL_MINE_PICK',
        teamId: 'team1',
        actionId: 'play-door-b-dup',
        clientTimestamp: 1150,
        payload: { doorKey: 'B' },
      },
      1150
    );
    expect(dupRes.status).toBe('REJECTED');

    // 2. /admin proxy / Simulate path produces the exact same unified reveal state
    const adminRes = submitGame1DoorPick(base, 'team1', 'A', 1100);
    expect(adminRes.applied).toBe(true);
    expect(adminRes.nextState.round.pollMineTurnPhase).toBe('AWAITING_NEXT_TURN');
    expect(adminRes.nextState.round.pollMineActiveRevealDoorKey).toBe('A');
    expect(adminRes.nextState.round.pollMineLastTurnOutcome).toMatchObject({
      teamId: 'team1',
      doorKey: 'A',
      isCorrect: true,
    });
  });

  it('auto-picks a random unopened door on turn timeout in 1.1, 1.2, and 1.3 without prematurely ending the game, and preserves openedByTeamId across STATE_SYNC', () => {
    for (const qNum of [1, 2, 3] as const) {
      let state = startPollMineQuestion(makeReadyState(), qNum, make12Choices(), 25, 1000);
      const tRes = resolveGame1TurnTimeout(state, 1200);
      expect(tRes.applied).toBe(true);
      state = tRes.nextState;

      // Never ends the question/game prematurely on turn 1 timeout!
      expect(state.round.pollMineTurnPhase).toBe('AWAITING_NEXT_TURN');
      expect(state.round.pollMinePendingQuestionEnd).toBe(false);
      expect(state.round.pollMineLastTurnOutcome?.isTimeout).toBe(true);
      expect(state.round.pollMineLastTurnOutcome?.doorKey).toBeTruthy();

      // Write-once idempotency: second timeout call during AWAITING_NEXT_TURN is ignored
      const dupTimeout = resolveGame1TurnTimeout(state, 1250);
      expect(dupTimeout.applied).toBe(false);

      // Advances cleanly to turn 2 (team2)
      state = advancePollMineNextTurn(state, 1300);
      expect(state.round.pollMineTurnPhase).toBe('PICKING');
      expect(state.round.status).toBe('ACTIVE');
    }

    // Verify openedByTeamId survives compact STATE_SYNC (< 3 KB) for 1.1/1.2 mid-game & final reveal
    const pm1Preset = DEFAULT_PRESETS.find((p) => p.id === 'pm-1')!;
    let syncState = startPollMineQuestion(makeReadyState(), 1, pm1Preset.choices, 25, 1000);
    syncState.round.presetId = pm1Preset.id;
    syncState = submitGame1DoorPick(syncState, 'team1', pm1Preset.choices[0].key, 1100).nextState;

    const compact = stripStaticDataForSync(syncState);
    expect(new TextEncoder().encode(JSON.stringify(compact)).length).toBeLessThan(3072);
    const hydrated = rehydrateStateFromLocal(compact);
    const openedDoor = hydrated.round.choices.find((c) => c.key === pm1Preset.choices[0].key);
    expect(openedDoor?.isOpened).toBe(true);
    expect(openedDoor?.openedByTeamId).toBe('team1');
  });
});

describe('Game 1: Host proxy pick', () => {
  (['SUB1_SURVIVAL', 'SUB2_SNAKE_DRAFT', 'SUB3_POLARITY'] as const).forEach((subRound) => {
    it(`${subRound}: a question loaded from the bank gets a turn queue, so a pick opens a door`, () => {
      const prev = makeReadyState();
      prev.round.gameStage = 'POLL_MINE';
      prev.round.nextTurnTeamIndex = 2;
      const preset = DEFAULT_PRESETS.find(
        (p) => p.gameStage === 'POLL_MINE' && p.eightDoorsSubRound === subRound
      )!;
      const loaded = { ...prev, round: createRoundFromPreset(preset) };
      expect(loaded.round.snakeDraftOrder).toEqual([]);

      const fixed = ensurePollMineTurnOrder(prev, loaded);
      const r = fixed.round;
      expect(r.snakeDraftOrder![r.snakeDraftIndex!]).toBe('team3');
      expect(getPollMinePickBlockReason(r)).not.toBeNull();

      const active = { ...fixed, round: { ...r, status: 'ACTIVE' as const } };
      expect(getPollMinePickBlockReason(active.round)).toBeNull();
      const res = applyPollMinePick(active, 'team3', r.choices[0].key);
      expect(res.applied).toBe(true);
      expect(getPollMinePickBlockReason(res.nextState.round)).not.toBeNull();
      // An existing queue is never rebuilt mid-question
      expect(ensurePollMineTurnOrder(active, res.nextState)).toBe(res.nextState);
    });
  });
});
