import { describe, expect, it } from 'vitest';
import {
  buildToyFactoryPairings,
  DEFAULT_TOY_FACTORY_DATASETS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import {
  applyToyDatasetSelection,
  applyToyFactoryBlackout,
  applyToyFactoryFinalize,
  applyToyFactorySaboteurSort,
  BLACKOUT_DURATION_SEC,
  enterToyFactorySortingPhase,
  formatToyFactoryDirection,
  GAME3_BLACKOUT_DURATION_MS,
  GAME3_BLACKOUT_LOCKOUT_SECONDS,
  GAME3_SABOTEUR_CO_SORT_REWARD,
  GAME3_SECRET_TIME_CUT_MS,
  isToyFactoryBlackoutActive,
  isToyFactoryPeekWindowOpen,
  isToyFactoryWildcard,
  resolveToyFactoryTopicTimeout,
  shouldMountToyFactoryItems,
  SORTING_DURATION_SEC,
  startToyFactoryMemorizePhase,
  startToyFactoryMemorizeTimer,
  startToyFactorySortingTimer,
  TOY_FACTORY_PREP_MS,
} from '../logic/toyFactoryLogic';
import { sanitizeGameState } from '../logic/sanitizeState';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { KrampusGameState } from '../types/game';

function makeToyFactoryState(): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.teams.team2.roster = ['บอล', 'มายด์', 'เต้', 'พลอย', 'ต้น', 'แนน'];
  state.round.gameStage = 'QUIXORT';
  state.round.status = 'ACTIVE';
  state.round.durationSeconds = 120;
  state.round.timerStartedAt = 1000;
  state.round.timerEndAt = 121000;
  state.round.toyFactory = {
    roundIndex: 1,
    pairings: [
      { sortingTeamId: 'team1', holdingTeamId: 'team2' },
      ...buildToyFactoryPairings(['team1', 'team2', 'team3', 'team4']).slice(1),
    ],
    usedDatasetIds: [],
    selectedDatasetId: null,
    categoryBoxIndex: null,
    categoryRevealEndsAt: null,
    phase: 'TOPIC_SELECT',
    prepEndsAt: null,
    assignments: [],
    blackoutUsedByTeams: [],
    blackoutEndAt: null,
    lastBlackoutTeamId: null,
    revealSlots: [],
  };
  return state;
}

describe('Suite 4: Game 3 — THE TOY FACTORY (Blind Box + 60s Memorize + Clock Blackout)', () => {
  it('Blind Mystery Box selection -> TOPIC_REVEAL -> 60s Memorization (PREP_10S)', () => {
    const state = makeToyFactoryState();
    const dsId = DEFAULT_TOY_FACTORY_DATASETS[0].id;

    // Non-sorting team rejected
    expect(applyToyDatasetSelection(state, 'team2', dsId, 2000, false, 1)).toBe(false);

    // Already used dataset rejected
    state.round.toyFactory!.usedDatasetIds.push('tf-2');
    expect(applyToyDatasetSelection(state, 'team1', 'tf-2', 2000, false, 2)).toBe(false);

    // Valid Blind Box pick -> TOPIC_REVEAL (Admin-gated: NO auto-advance, timer PAUSED!)
    expect(applyToyDatasetSelection(state, 'team1', dsId, 2000, false, 1)).toBe(true);
    const tf = state.round.toyFactory!;
    expect(tf.phase).toBe('TOPIC_REVEAL');
    expect(tf.categoryBoxIndex).toBe(1);
    expect(tf.categoryRevealEndsAt).toBeNull();
    expect(state.round.isTimerRunning).toBe(false);
    expect(tf.assignments).toHaveLength(12);
    expect(tf.assignments.filter((a) => isToyFactoryWildcard(a))).toHaveLength(3);

    // Step 1: Admin enters Memorize (timer PAUSED)
    expect(startToyFactoryMemorizePhase(state, 5200)).toBe(true);
    expect(tf.phase).toBe('PREP_10S');
    expect(state.round.isTimerRunning).toBe(false);
    expect(tf.prepEndsAt).toBeNull();

    // Step 2: Admin explicitly starts 60s Memorize timer
    expect(startToyFactoryMemorizeTimer(state, 5200)).toBe(true);
    expect(TOY_FACTORY_PREP_MS).toBe(60000);
    expect(state.round.isTimerRunning).toBe(true);
    expect(tf.prepEndsAt).toBe(5200 + 60000);
  });

  it('auto-hides and unmounts item data immediately when the 60s prep timer reaches 0 or Hold-to-Reveal / focus is lost', () => {
    const state = makeToyFactoryState();
    const dsId = DEFAULT_TOY_FACTORY_DATASETS[0].id;
    applyToyDatasetSelection(state, 'team1', dsId, 2000, false, 1);
    startToyFactoryMemorizePhase(state, 5200, true);
    const tf = state.round.toyFactory!;

    // During 60s prep window (before 65200ms)
    expect(isToyFactoryPeekWindowOpen(tf.phase, 65199, tf.prepEndsAt)).toBe(true);
    expect(
      shouldMountToyFactoryItems({
        phase: tf.phase,
        nowMs: 21999,
        prepEndsAt: tf.prepEndsAt,
        isHoldingReveal: true,
        isWindowFocused: true,
      })
    ).toBe(true);

    // Releasing Hold-to-Reveal or losing window focus immediately unmounts items
    expect(
      shouldMountToyFactoryItems({
        phase: tf.phase,
        nowMs: 10000,
        prepEndsAt: tf.prepEndsAt,
        isHoldingReveal: false,
        isWindowFocused: true,
      })
    ).toBe(false);
    expect(
      shouldMountToyFactoryItems({
        phase: tf.phase,
        nowMs: 10000,
        prepEndsAt: tf.prepEndsAt,
        isHoldingReveal: true,
        isWindowFocused: false,
      })
    ).toBe(false);

    // Timer hits 0 -> immediately unmounts
    expect(isToyFactoryPeekWindowOpen(tf.phase, 65200, tf.prepEndsAt)).toBe(false);
    expect(
      shouldMountToyFactoryItems({
        phase: tf.phase,
        nowMs: 65200,
        prepEndsAt: tf.prepEndsAt,
        isHoldingReveal: true,
        isWindowFocused: true,
      })
    ).toBe(false);
  });

  it('Clock Blackout: 1 charge per saboteur, strict >60s gate, secret -10s clamped >=60s, 12s visual blackout & overlap lock', () => {
    const state = makeToyFactoryState();
    const dsId = DEFAULT_TOY_FACTORY_DATASETS[0].id;
    applyToyDatasetSelection(state, 'team1', dsId, 1000, false, 1);
    startToyFactoryMemorizePhase(state, 4200);
    const tf = state.round.toyFactory!;
    tf.phase = 'ACTION';
    tf.prepEndsAt = null;
    // Set remaining = 90s at now = 10000 -> timerEndAt = 100000
    state.round.timerEndAt = 100000;

    // Non-saboteurs (sorting team1, holding team2) rejected
    expect(applyToyFactoryBlackout(state, 'team1', 10000)).toBe(false);
    expect(applyToyFactoryBlackout(state, 'team2', 10000)).toBe(false);

    // Saboteur team3 triggers Clock Blackout at remaining 90s:
    // - secret -10s cut -> remaining 80s (timerEndAt = 90000)
    // - 20s visual blackout -> blackoutEndAt = 30000
    expect(BLACKOUT_DURATION_SEC).toBe(20);
    expect(GAME3_BLACKOUT_DURATION_MS).toBe(20000);
    expect(applyToyFactoryBlackout(state, 'team3', 10000)).toBe(true);
    expect(state.round.timerEndAt).toBe(100000 - GAME3_SECRET_TIME_CUT_MS);
    expect(tf.blackoutEndAt).toBe(10000 + GAME3_BLACKOUT_DURATION_MS);
    expect(isToyFactoryBlackoutActive(tf, 29999)).toBe(true);
    expect(isToyFactoryBlackoutActive(tf, 30000)).toBe(false);
    expect(tf.blackoutUsedByTeams).toEqual(['team3']);
    expect(tf.lastBlackoutTeamId).toBe('team3');

    // Overlapping blackout from team4 rejected while team3's 20s blackout is active
    expect(applyToyFactoryBlackout(state, 'team4', 25000)).toBe(false);
    // team3 cannot use a second charge in the same round even after 20s
    expect(applyToyFactoryBlackout(state, 'team3', 31000)).toBe(false);

    // team4 triggers at remaining = 65s (now = 31000, timerEndAt = 96000):
    // secret -10s cut MUST clamp at >= 60s (31000 + 60000 = 91000, NOT 86000!)
    state.round.timerEndAt = 96000;
    expect(applyToyFactoryBlackout(state, 'team4', 31000)).toBe(true);
    expect(state.round.timerEndAt).toBe(31000 + GAME3_BLACKOUT_LOCKOUT_SECONDS * 1000);

    // Strict <= 60s lockout: if remaining <= 60s, saboteur is rejected
    const lateState = makeToyFactoryState();
    applyToyDatasetSelection(lateState, 'team1', dsId, 1000, false, 1);
    lateState.round.toyFactory!.phase = 'ACTION';
    lateState.round.timerEndAt = 70000; // at now=10000, remaining is exactly 60s
    expect(applyToyFactoryBlackout(lateState, 'team3', 10000)).toBe(false);

    // Payload stays < 3 KB
    const compact = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(compact)).length).toBeLessThan(3072);
  });

  it('applyToyFactoryFinalize grants +800/+300 on 0 errors and curses Holding team (-1 ❤️ Game 4) on >=1 error', () => {
    const perfect = makeToyFactoryState();
    perfect.round.toyFactory!.phase = 'REVEAL_JUDGE';
    perfect.round.toyFactory!.revealSlots = [
      { index: 0, itemId: '1', holderName: 'A', label: 'X', realValue: '10', isMystery: false, revealed: true, verdict: 'CORRECT' },
      { index: 1, itemId: '2', holderName: 'B', label: 'Y', realValue: '20', isMystery: false, revealed: true, verdict: 'CORRECT' },
    ];
    applyToyFactoryFinalize(perfect);
    expect(perfect.round.toyFactory!.phase).toBe('ROUND_SUMMARY');
    expect(perfect.teams.team1.coins).toBe(1800);
    expect(perfect.teams.team2.coins).toBe(1300);
    expect(perfect.teams.team2.toyFactoryCurse).toBeFalsy();

    const flawed = makeToyFactoryState();
    flawed.round.toyFactory!.phase = 'REVEAL_JUDGE';
    flawed.round.toyFactory!.revealSlots = [
      { index: 0, itemId: '1', holderName: 'A', label: 'X', realValue: '10', isMystery: false, revealed: true, verdict: 'CORRECT' },
      { index: 1, itemId: '2', holderName: 'B', label: 'Y', realValue: '20', isMystery: false, revealed: true, verdict: 'WRONG' },
      { index: 2, itemId: '3', holderName: 'C', label: 'Z', realValue: '30', isMystery: false, revealed: true, verdict: 'WRONG' },
    ];
    applyToyFactoryFinalize(flawed);
    expect(flawed.round.toyFactory!.phase).toBe('ROUND_SUMMARY');
    expect(flawed.teams.team1.coins).toBe(800);
    expect(flawed.teams.team2.toyFactoryCurse).toBe(true);
  });

  it('Chaos Disruptor (? ตัวป่วน) sync split: normal items keep name only, wildcards mask name as ? and keep secret numeric value', () => {
    const state = makeToyFactoryState();
    const dsId = DEFAULT_TOY_FACTORY_DATASETS[0].id;
    applyToyDatasetSelection(state, 'team1', dsId, 1000, false, 1);
    startToyFactoryMemorizePhase(state, 4200);

    const compact = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(compact)).length).toBeLessThan(3072);

    const hydrated = rehydrateStateFromLocal(compact, state);
    const assignments = hydrated.round.toyFactory!.assignments;
    expect(assignments).toHaveLength(12);

    const wildcards = assignments.filter((a) => isToyFactoryWildcard(a));
    const normals = assignments.filter((a) => !isToyFactoryWildcard(a));
    expect(wildcards).toHaveLength(3);
    expect(normals).toHaveLength(9);

    wildcards.forEach((w) => {
      expect(w.label).toBe('?');
      expect(w.realValue.length).toBeGreaterThan(0);
    });
    normals.forEach((n) => {
      expect(n.label).not.toBe('?');
      expect(n.label.length).toBeGreaterThan(0);
      expect(n.realValue).toBe('');
    });
  });

  it('auto-picks an unopened gift box on TOPIC_SELECT timeout once and never duplicates direction units', () => {
    // 1. Subtitle unit formatter never duplicates (ตร.ม.) (ตร.ม.)
    expect(formatToyFactoryDirection('เรียงจาก น้อยสุด ➔ มากสุด (ตร.ม.)', 'ตร.ม.')).toBe(
      'เรียงจาก น้อยสุด ➔ มากสุด (ตร.ม.)'
    );
    expect(formatToyFactoryDirection('น้อยสุด ➔ มากสุด', 'คน')).toBe(
      'เรียงจาก น้อยสุด ➔ มากสุด (คน)'
    );

    // 2. Box Selection timeout auto-picks an unopened box and rejects duplicate calls
    const state = makeToyFactoryState();
    state.round.toyFactory!.usedDatasetIds = [
      DEFAULT_TOY_FACTORY_DATASETS[0].id,
      DEFAULT_TOY_FACTORY_DATASETS[1].id,
    ];
    const timeoutRes = resolveToyFactoryTopicTimeout(state, 5000, () => 0);
    expect(timeoutRes.applied).toBe(true);
    const nextTf = timeoutRes.nextState.round.toyFactory!;
    expect(nextTf.phase).toBe('TOPIC_REVEAL');
    expect(nextTf.selectedDatasetId).toBe(DEFAULT_TOY_FACTORY_DATASETS[2].id);
    expect(nextTf.categoryBoxIndex).toBe(3);
    expect(nextTf.topicTimeoutMessage).toContain('สุ่มเปิดกล่อง 3');

    // Duplicate timeout trigger is ignored once in TOPIC_REVEAL
    const dupRes = resolveToyFactoryTopicTimeout(timeoutRes.nextState, 5100);
    expect(dupRes.applied).toBe(false);
  });

  it('Enforces 120s Sorting (never 20s) + Parallel Saboteur Co-Sorting (12/12 = +400 ฿, 11/12 = 0 ฿) + 20s Blackout + <3KB RTDB Sync', () => {
    const state = makeToyFactoryState();
    // Simulate TOPIC_SELECT having set durationSeconds = 20 before Sorting!
    state.round.durationSeconds = 20;
    const ds = DEFAULT_TOY_FACTORY_DATASETS[0];
    expect(applyToyDatasetSelection(state, 'team1', ds.id, 1000, false, 1)).toBe(true);
    expect(state.round.isTimerRunning).toBe(false);

    // Admin enters Sorting -> MUST enforce 120s with timer paused
    expect(enterToyFactorySortingPhase(state, 5000, false)).toBe(true);
    expect(state.round.durationSeconds).toBe(SORTING_DURATION_SEC);
    expect(state.round.durationSeconds).toBe(120);
    expect(state.round.isTimerRunning).toBe(false);

    // Saboteur cannot submit before Admin starts the 120s timer
    const exactOrder = ds.items.map((it) => it.id);
    expect(applyToyFactorySaboteurSort(state, 'team3', exactOrder, 5500)).toBe(false);

    // Admin starts 120s Sorting timer
    expect(startToyFactorySortingTimer(state, 10000)).toBe(true);
    expect(state.round.durationSeconds).toBe(120);
    expect(state.round.isTimerRunning).toBe(true);
    expect(state.round.timerEndAt).toBe(130000);

    // Saboteur team3 triggers 20s Clock Blackout AND submits exact 12/12 order
    expect(applyToyFactoryBlackout(state, 'team3', 15000)).toBe(true);
    expect(state.round.toyFactory!.blackoutEndAt).toBe(35000);
    expect(applyToyFactorySaboteurSort(state, 'team3', exactOrder, 20000)).toBe(true);
    // Write-once lock rejects duplicate submission from team3
    expect(applyToyFactorySaboteurSort(state, 'team3', exactOrder, 21000)).toBe(false);

    // Saboteur team4 submits 10/12 (2 swapped items) -> 0 ฿ (all-or-nothing!)
    const almostOrder = [...exactOrder];
    [almostOrder[0], almostOrder[1]] = [almostOrder[1], almostOrder[0]];
    expect(applyToyFactorySaboteurSort(state, 'team4', almostOrder, 22000)).toBe(true);

    // Active sorting team1 & holding team2 cannot submit via saboteur co-sort
    expect(applyToyFactorySaboteurSort(state, 'team1', exactOrder, 23000)).toBe(false);
    expect(applyToyFactorySaboteurSort(state, 'team2', exactOrder, 23000)).toBe(false);

    // Verify compact STATE_SYNC < 3 KB and RTDB empty-object survival
    const compactDuringAction = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(compactDuringAction)).length).toBeLessThan(3072);
    const syncedDuringAction = sanitizeGameState(rehydrateStateFromLocal(compactDuringAction, state));
    expect(syncedDuringAction.round.toyFactory?.saboteurSubmissions?.team3?.submittedAt).toBe(20000);
    // Zero-leak during ACTION: correctCount/rewardCoins stripped before reveal
    expect(syncedDuringAction.round.toyFactory?.saboteurSubmissions?.team3?.rewardCoins).toBeUndefined();

    // Finalize round: team3 gets +400 ฿, team4 gets 0 ฿
    state.round.toyFactory!.phase = 'REVEAL_JUDGE';
    state.round.toyFactory!.revealSlots = ds.items.map((it, idx) => ({
      index: idx,
      itemId: it.id,
      holderName: 'M',
      label: it.label,
      realValue: it.realValue,
      isMystery: false,
      revealed: true,
      verdict: 'CORRECT',
    }));
    const t3Before = state.teams.team3.coins;
    const t4Before = state.teams.team4.coins;
    expect(applyToyFactoryFinalize(state)).toBe(true);
    expect(state.teams.team3.coins).toBe(t3Before + GAME3_SABOTEUR_CO_SORT_REWARD);
    expect(GAME3_SABOTEUR_CO_SORT_REWARD).toBe(400);
    expect(state.teams.team4.coins).toBe(t4Before);

    const compactAfterReveal = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(compactAfterReveal)).length).toBeLessThan(3072);
    const syncedAfterReveal = sanitizeGameState(rehydrateStateFromLocal(compactAfterReveal, state));
    expect(syncedAfterReveal.round.toyFactory?.saboteurSubmissions?.team3?.rewardCoins).toBe(400);
    expect(syncedAfterReveal.round.toyFactory?.saboteurSubmissions?.team4?.rewardCoins).toBe(0);
  });
});
