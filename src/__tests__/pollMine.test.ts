import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESETS, INITIAL_GAME_STATE, createRoundFromPreset } from '../data/initialData';
import { getPlayerRulesForRound } from '../logic/adminFlowLogic';
import {
  advancePollMineNextTurn,
  appendQ3MissedDoorLog,
  applyPollMinePick,
  buildPollMineTurnOrder,
  buildSavedPresetFromRound,
  ensurePollMineTurnOrder,
  enterPollMineSummary,
  getPollMinePickBlockReason,
  getPollMineTurnRounds,
  getPollMineWinners,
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

/** 1.3 with a fixed order, so a test can name the team whose turn it is. */
function startQ3(): KrampusGameState {
  const state = startPollMineQuestion(makeReadyState(), 3, make12Choices(), 25, 1000);
  state.round.snakeDraftOrder = [
    ...(['team1', 'team2', 'team3', 'team4'] as const),
    ...(['team2', 'team1', 'team4', 'team3'] as const),
    ...(['team4', 'team3', 'team1', 'team2'] as const),
  ];
  return state;
}

describe('Game 1: The Poll Mine (12 Doors / 4 Teams / Inflation Control)', () => {
  it('initializes all 4 teams with 2,000 Coins and 3 Torches', () => {
    const state = makeReadyState();
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      expect(state.teams[tid].coins).toBe(2000);
      expect(state.teams[tid].shields).toBe(3);
    });
  });

  it('runs 1.1 as 1-2-3-4 twice and 1.2 as 4-3-2-1 twice, whoever played last', () => {
    const state = makeReadyState();
    expect(buildPollMineTurnOrder(state.teams, 1).join()).toBe(
      'team1,team2,team3,team4,team1,team2,team3,team4'
    );
    expect(buildPollMineTurnOrder(state.teams, 2).join()).toBe(
      'team4,team3,team2,team1,team4,team3,team2,team1'
    );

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

    const q2 = startPollMineQuestion(q1, 2, make12Choices(), 25, 2000);
    expect(q2.round.snakeDraftIndex).toBe(0);
    expect(q2.round.snakeDraftOrder?.[0]).toBe('team4');
  });

  it('shuffles all 3 rounds of 1.3 without repeating a place or giving a team two turns in a row', () => {
    const { teams } = makeReadyState();
    const seen = new Set<string>();
    for (let n = 0; n < 200; n++) {
      const order = buildPollMineTurnOrder(teams, 3);
      seen.add(order.join());
      const rounds = getPollMineTurnRounds(order);
      expect(rounds.map((r) => [...r].sort().join())).toEqual(
        Array(3).fill('team1,team2,team3,team4')
      );
      for (let place = 0; place < 4; place++) {
        expect(new Set(rounds.map((r) => r[place])).size).toBe(3);
      }
      order.slice(1).forEach((tid, i) => expect(tid).not.toBe(order[i]));
    }
    expect(seen.size).toBeGreaterThan(20);
    // Fewer teams still get a complete order
    teams.team4.isRegistered = false;
    expect(buildPollMineTurnOrder(teams, 3)).toHaveLength(9);
    teams.team3.isRegistered = false;
    expect(buildPollMineTurnOrder(teams, 3)).toHaveLength(6);
  });

  it('makes teams level on coins and torches joint winners of 1.3', () => {
    const state = startQ3();
    for (const t of Object.values(state.teams)) Object.assign(t, { coins: 1000, shields: 2 });
    state.teams.team2.coins = 1500;
    state.teams.team4.coins = 1500;
    expect(getPollMineWinners(state)).toEqual(['team2', 'team4']);
    state.teams.team4.shields = 3;
    expect(getPollMineWinners(state)).toEqual(['team4']);
    state.round.pollMineEliminatedTeams = ['team4'];
    expect(getPollMineWinners(state)).toEqual(['team2']);
  });

  it('skips a team that is out of 1.3 without giving its turns to the others', () => {
    let state = startQ3();
    for (const tid of ['team2', 'team3', 'team4'] as const) state.teams[tid].shields = 10;
    state.teams.team1.shields = 1;
    state.teams.team3.coins = 5000;
    const played: string[] = [];
    while (!state.round.pollMinePendingQuestionEnd) {
      const tid = state.round.snakeDraftOrder![state.round.snakeDraftIndex!];
      played.push(tid);
      state = applyPollMinePick(state, tid, 'A', 2000).nextState;
      if (!state.round.pollMinePendingQuestionEnd) state = advancePollMineNextTurn(state, 2000);
    }
    expect(played).toHaveLength(10);
    expect(played.filter((tid) => tid === 'team1')).toHaveLength(1);
    expect(state.round.pollMineWinnerTeamIds).toEqual(['team3']);
    // Being out is final: no paid revival
    const revive = { type: 'BAILOUT_SHIELD', teamId: 'team1', payload: {}, clientTimestamp: 1, actionId: 'r' };
    expect(applyPlayerAction(state, revive as never, 3000).status).toBe('REJECTED');
  });

  it('Q1 rewards +200 Coins & +1 Torch on Top 5 (#1-#5), and Q2 treats #1-#2 as traps while rewarding #3-#7', () => {
    let state = startPollMineQuestion(makeReadyState(), 1, make12Choices(), 25, 1000);
    // Q1 Turn 1: team1 picks rank #1 (A) -> +200 Coins, +1 Torch
    let res = applyPollMinePick(state, 'team1', 'A', 1100);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team1.coins).toBe(2200);
    expect(state.teams.team1.shields).toBe(4);
    expect(state.round.pollMineLastTurnOutcome?.isCorrect).toBe(true);

    // Phones and the big screen learn the rank of the opened door, and of no other
    const phone = rehydrateStateFromLocal(stripStaticDataForSync(state));
    expect(phone.round.choices.filter((c) => c.rank !== undefined).map((c) => c.key)).toEqual(['A']);

    // Q2: always starts at team4 -> picks rank #1 (A) -> TRAP in Q2! (-1 Torch, 0 Coins)
    state = advancePollMineNextTurn(state, 1200);
    state = startPollMineQuestion(state, 2, make12Choices(), 25, 2000);
    res = applyPollMinePick(state, 'team4', 'A', 2100);
    expect(res.applied).toBe(true);
    state = advancePollMineNextTurn(res.nextState, 2150);
    expect(state.teams.team4.coins).toBe(2000);
    expect(state.teams.team4.shields).toBe(2);
    expect(state.round.pollMineLastTurnOutcome?.isCorrect).toBe(false);

    // Q2 Turn 2: team3 picks rank #3 (C) -> TARGET in Q2! (+200 Coins, +1 Torch)
    res = applyPollMinePick(state, 'team3', 'C', 2200);
    expect(res.applied).toBe(true);
    state = res.nextState;
    expect(state.teams.team3.coins).toBe(2200);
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
    expect(state.teams.team1.coins).toBe(1800);
    expect(state.teams.team2.coins).toBe(1800);
    expect(state.teams.team3.coins).toBe(1800);
    expect(state.teams.team4.coins).toBe(1800);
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
    let state = startQ3();

    // Turn 1 (team1): picks wrong door A (#1 instead of #12) -> -1 Torch, door closes back!
    let res = applyPollMinePick(state, 'team1', 'A', 1100);
    expect(res.applied).toBe(true);
    state = advancePollMineNextTurn(res.nextState, 1150);
    expect(state.teams.team1.shields).toBe(2);
    expect(state.round.choices.find((c) => c.key === 'A')?.isOpened).toBe(false);
    expect(state.round.pollMineExpectedRank).toBe(12);

    // Turn 2 (team2): picks exact #12 (L) -> +100 Coins, door stays open with openedByTeamId = 'team2', expectedRank -> 11
    const coinsBefore = state.teams.team2.coins;
    res = applyPollMinePick(state, 'team2', 'L', 1200);
    expect(res.applied).toBe(true);
    expect(res.nextState.teams.team2.coins).toBe(coinsBefore + 100);
    expect(res.nextState.round.pollMineLastTurnOutcome?.coinDelta).toBe(100);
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
    expect(state.round.pollMineLastFeedback?.message).toContain('ไฟหมดแล้ว ตายทันที!');

    // Advance turn skips eliminated team1 cleanly
    const afterElim = advancePollMineNextTurn(state, 1350);
    expect(afterElim.round.snakeDraftOrder?.[afterElim.round.snakeDraftIndex ?? 0]).not.toBe('team1');

    // STATE_SYNC payload stays < 3 KB
    const syncBytes = new TextEncoder().encode(JSON.stringify(stripStaticDataForSync(state))).length;
    expect(syncBytes).toBeLessThan(3072);
  });

  it('Q3 ends automatically after 3 full rounds (12 turns) via pollMinePendingQuestionEnd', () => {
    let state = startQ3();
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
    let state = startQ3();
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
    expect(r1.goal).toContain('5 คำตอบ');
    expect(r1.goal).toContain('200 ฿');
    expect(r2.goal).toContain('อันดับ 3 ถึง 7');
    expect(r3.goal).toContain('อันดับ 12');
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
      const preset = DEFAULT_PRESETS.find(
        (p) => p.gameStage === 'POLL_MINE' && p.eightDoorsSubRound === subRound
      )!;
      const loaded = { ...prev, round: createRoundFromPreset(preset) };
      expect(loaded.round.snakeDraftOrder).toEqual([]);

      const fixed = ensurePollMineTurnOrder(loaded);
      const r = fixed.round;
      expect(r.snakeDraftOrder).toHaveLength(subRound === 'SUB3_POLARITY' ? 12 : 8);
      const first = r.snakeDraftOrder![r.snakeDraftIndex!];
      expect(getPollMinePickBlockReason(r)).not.toBeNull();

      const active = { ...fixed, round: { ...r, status: 'ACTIVE' as const } };
      expect(getPollMinePickBlockReason(active.round)).toBeNull();
      const res = applyPollMinePick(active, first, r.choices[0].key);
      expect(res.applied).toBe(true);
      expect(getPollMinePickBlockReason(res.nextState.round)).not.toBeNull();
      // An existing queue is never rebuilt mid-question
      expect(ensurePollMineTurnOrder(res.nextState)).toBe(res.nextState);
    });
  });
});

describe('Game 1 opened doors on the other screens', () => {
  it.each([
    [1, 5],
    [2, 7],
  ] as const)('question %i shows rank %i, the last good one, as soon as its door is open', (question, rank) => {
    const preset = DEFAULT_PRESETS.filter((p) => p.gameStage === 'POLL_MINE')[question - 1];
    const door = preset.choices!.find((c) => c.rank === rank)!;
    let state = startPollMineQuestion(makeReadyState(), question, preset.choices!, 25, 1000, {
      presetId: preset.id,
      title: preset.title,
      questionText: preset.questionText,
    });
    state = applyPollMinePick(state, state.round.snakeDraftOrder![0], door.key, 1100).nextState;
    const { round } = rehydrateStateFromLocal(stripStaticDataForSync(state));
    const seen = round.choices.find((c) => c.key === door.key)!;
    expect([seen.isOpened, seen.rank]).toEqual([true, rank]);
  });
});
