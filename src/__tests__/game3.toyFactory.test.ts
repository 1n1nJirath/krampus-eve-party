import { describe, expect, it } from 'vitest';
import {
  buildToyFactoryPairings,
  DEFAULT_TOY_FACTORY_DATASETS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import {
  applyToyDatasetSelection,
  applyToyFactoryBlackout,
  applyKrampusBlackout,
  applyToyFactoryFinalize,
  getKrampusBlackoutAt,
  applyToyFactorySaboteurSort,
  BLACKOUT_DURATION_SEC,
  createToyFactoryRound,
  enterToyFactorySortingPhase,
  formatToyFactoryDirection,
  GAME3_BLACKOUT_DURATION_MS,
  GAME3_BLACKOUT_LOCKOUT_SECONDS,
  GAME3_SECRET_TIME_CUT_MS,
  getToyFactoryPrepSeconds,
  getToyFactoryRoundScore,
  getToyFactoryTimerStage,
  gradeToyFactoryOrder,
  isToyFactoryBlackoutActive,
  isToyFactoryPeekWindowOpen,
  isToyFactoryWildcard,
  resolveToyFactoryTopicTimeout,
  revealRemainingToyFactorySlots,
  shouldMountToyFactoryItems,
  SORTING_DURATION_SEC,
  startToyFactoryMemorizePhase,
  startToyFactoryMemorizeTimer,
  startToyFactorySortingTimer,
  TOY_FACTORY_PREP_MS,
} from '../logic/toyFactoryLogic';
import {
  computeTeamRoundCoinDelta,
  expireRoundTimerState,
  pauseRoundTimerState,
} from '../logic/adminFlowLogic';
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

  function makeJudgedState(wrongCount: number, unjudgedCount = 0): KrampusGameState {
    const state = makeToyFactoryState();
    state.round.toyFactory!.phase = 'REVEAL_JUDGE';
    state.round.toyFactory!.revealSlots = DEFAULT_TOY_FACTORY_DATASETS[0].items.map((it, idx) => ({
      index: idx,
      itemId: it.id,
      holderName: 'M',
      label: it.label,
      realValue: it.realValue,
      isMystery: false,
      revealed: idx >= unjudgedCount,
      verdict: idx < unjudgedCount ? undefined : idx < unjudgedCount + wrongCount ? 'WRONG' : 'CORRECT',
    }));
    return state;
  }

  it.each([
    { wrong: 0, sorting: 800, holding: 300, cursed: false },
    { wrong: 1, sorting: 550, holding: 300, cursed: false },
    { wrong: 2, sorting: 500, holding: 300, cursed: false },
    { wrong: 3, sorting: 450, holding: 0, cursed: false },
    { wrong: 4, sorting: 400, holding: 0, cursed: true },
    { wrong: 12, sorting: 0, holding: 0, cursed: true },
  ])('pays 600 less 50 per wrong slot, 200 more when nothing is wrong, and the holding team up to 2 wrong ($wrong wrong)', (c) => {
    const state = makeJudgedState(c.wrong);
    expect(applyToyFactoryFinalize(state)).toBe(true);
    expect(state.round.toyFactory!.phase).toBe('ROUND_SUMMARY');
    expect(state.teams.team1.coins).toBe(2000 + c.sorting);
    expect(state.teams.team2.coins).toBe(2000 + c.holding);
    expect(Boolean(state.teams.team2.toyFactoryCurse)).toBe(c.cursed);
    expect(computeTeamRoundCoinDelta(state, 'team1')).toBe(c.sorting);
    expect(computeTeamRoundCoinDelta(state, 'team2')).toBe(c.holding);
    // A second tap never pays twice
    expect(applyToyFactoryFinalize(state)).toBe(false);
    expect(state.teams.team1.coins).toBe(2000 + c.sorting);
  });

  it('opening the remaining boxes does not mark them correct, and unmarked boxes block the pay-out', () => {
    const state = makeJudgedState(2, 3);
    const tf = state.round.toyFactory!;
    tf.revealSlots = revealRemainingToyFactorySlots(tf.revealSlots);
    expect(tf.revealSlots.every((s) => s.revealed)).toBe(true);
    expect(getToyFactoryRoundScore(tf.revealSlots)).toMatchObject({ correctCount: 7, unjudgedCount: 3 });
    expect(applyToyFactoryFinalize(state)).toBe(false);
    expect(state.teams.team1.coins).toBe(2000);
  });

  it('sends the real value of an opened box to the other screens, and only of an opened one', () => {
    const state = makeJudgedState(0, 1);
    state.round.toyFactory!.selectedDatasetId = DEFAULT_TOY_FACTORY_DATASETS[0].id;
    state.round.status = 'LOCKED';
    const synced = rehydrateStateFromLocal(stripStaticDataForSync(state));
    const [closed, opened] = synced.round.toyFactory!.revealSlots;
    expect(closed.realValue).toBe('');
    expect(opened.realValue).toBe(DEFAULT_TOY_FACTORY_DATASETS[0].items[1].realValue);
  });

  describe('Krampus cuts the lights when no prank team does', () => {
    function makeSortingState() {
      const state = makeToyFactoryState();
      applyToyDatasetSelection(state, 'team1', DEFAULT_TOY_FACTORY_DATASETS[0].id, 1000, false, 1);
      enterToyFactorySortingPhase(state, 2000, false);
      startToyFactorySortingTimer(state, 10000); // ends at 130000
      return state;
    }

    it('fires once at 75 s left, takes the same secret 10 s and uses no team charge', () => {
      const state = makeSortingState();
      expect(getKrampusBlackoutAt(state.round)).toBe(55000);
      expect(applyKrampusBlackout(state, 54999)).toBe(false);
      expect(applyKrampusBlackout(state, 55000)).toBe(true);
      const tf = state.round.toyFactory!;
      expect(tf).toMatchObject({
        lastBlackoutTeamId: 'KRAMPUS',
        blackoutEndAt: 55000 + GAME3_BLACKOUT_DURATION_MS,
        blackoutUsedByTeams: [],
      });
      expect(state.round.timerEndAt).toBe(130000 - GAME3_SECRET_TIME_CUT_MS);
      expect(applyKrampusBlackout(state, 56000)).toBe(false);
    });

    it('stays away after a team did it, while the clock is stopped, and in the last minute', () => {
      const pranked = makeSortingState();
      expect(applyToyFactoryBlackout(pranked, 'team3', 15000)).toBe(true);
      expect(applyKrampusBlackout(pranked, 60000)).toBe(false);

      const paused = makeSortingState();
      paused.round = pauseRoundTimerState(paused.round, 30000);
      expect(getKrampusBlackoutAt(paused.round)).toBeNull();

      expect(applyKrampusBlackout(makeSortingState(), 70000)).toBe(false);
    });
  });

  it('sends wildcard values to the phones only while sorting, and never the value of a named item', () => {
    const state = makeToyFactoryState();
    const dsId = DEFAULT_TOY_FACTORY_DATASETS[0].id;
    applyToyDatasetSelection(state, 'team1', dsId, 1000, false, 1);
    startToyFactoryMemorizePhase(state, 4200);
    const syncedItems = () =>
      rehydrateStateFromLocal(stripStaticDataForSync(state)).toyFactoryDatasets!.flatMap((d) =>
        d.items.map((it) => ({ ...it, datasetId: d.id }))
      );
    expect(syncedItems().every((it) => it.realValue === '')).toBe(true);

    enterToyFactorySortingPhase(state, 70000, false);
    for (const it of syncedItems()) {
      expect(it.realValue !== '').toBe(it.datasetId === dsId && isToyFactoryWildcard(it));
    }
  });

  it('closes the cards and the picture the Host opened when the next round starts', () => {
    const state = makeJudgedState(0);
    const tf = state.round.toyFactory!;
    Object.assign(tf, { game3CardsUnlocked: true, imageZoomOpen: true, sortingDurationSec: 150 });
    const next = createToyFactoryRound(tf, 2);
    expect(next).toMatchObject({
      roundIndex: 2,
      phase: 'ROLE_ANNOUNCE',
      game3CardsUnlocked: false,
      imageZoomOpen: false,
      sortingDurationSec: 150,
    });
    expect(next.pairings).toEqual(tf.pairings);
  });

  it('shows the full 60 s before the memorize clock starts, and holds still while paused', () => {
    const state = makeToyFactoryState();
    applyToyDatasetSelection(state, 'team1', DEFAULT_TOY_FACTORY_DATASETS[0].id, 1000, false, 1);
    startToyFactoryMemorizePhase(state, 2000, false);
    expect(getToyFactoryPrepSeconds(state.round, 50000)).toBe(60);
    startToyFactoryMemorizeTimer(state, 100000);
    expect(getToyFactoryPrepSeconds(state.round, 110000)).toBe(50);
    state.round = pauseRoundTimerState(state.round, 120000);
    expect(getToyFactoryPrepSeconds(state.round, 150000)).toBe(40);
    expect(getToyFactoryPrepSeconds(expireRoundTimerState(state.round), 150000)).toBe(0);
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
    expect(nextTf.topicTimeoutMessage).toContain('เปิดกล่อง 3');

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
    // The GM may type it in for a gang without a phone, also when the clock stands still
    expect(applyToyFactorySaboteurSort(structuredClone(state), 'team3', exactOrder, 5500, true)).toBe(true);

    // Admin starts 120s Sorting timer
    expect(startToyFactorySortingTimer(state, 10000)).toBe(true);
    expect(state.round.durationSeconds).toBe(120);
    expect(state.round.isTimerRunning).toBe(true);
    expect(state.round.timerEndAt).toBe(130000);

    // Saboteur team3 triggers 20s Clock Blackout
    expect(applyToyFactoryBlackout(state, 'team3', 15000)).toBe(true);
    expect(state.round.toyFactory!.blackoutEndAt).toBe(35000);

    // team3 sorts all 12 correctly, once
    expect(applyToyFactorySaboteurSort(state, 'team3', exactOrder, 20000)).toBe(true);
    expect(applyToyFactorySaboteurSort(state, 'team3', exactOrder, 21000)).toBe(false);
    // Repeating one item is not a valid order; two swapped items is valid but earns nothing
    const repeated = [...exactOrder.slice(0, 11), exactOrder[0]];
    expect(applyToyFactorySaboteurSort(state, 'team4', repeated, 21500)).toBe(false);
    const almostOrder = [...exactOrder];
    [almostOrder[0], almostOrder[1]] = [almostOrder[1], almostOrder[0]];
    expect(applyToyFactorySaboteurSort(state, 'team4', almostOrder, 22000)).toBe(true);
    // The playing and holding teams cannot use the saboteur board
    expect(applyToyFactorySaboteurSort(state, 'team1', exactOrder, 23000)).toBe(false);
    expect(applyToyFactorySaboteurSort(state, 'team2', exactOrder, 23000)).toBe(false);

    // Phones learn that a team submitted, but not how well, until the round is scored
    const during = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(during)).length).toBeLessThan(3072);
    expect(during.round.toyFactory?.saboteurSubmissions?.team3).toEqual({ submittedAt: 20000 });

    // Scoring pays +400 ฿ to team3 and nothing to team4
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
    expect(state.teams.team3.coins).toBe(t3Before + 400);
    expect(state.teams.team4.coins).toBe(t4Before);
    expect(computeTeamRoundCoinDelta(state, 'team3')).toBe(400);
    expect(computeTeamRoundCoinDelta(state, 'team4')).toBe(0);
    const synced = sanitizeGameState(rehydrateStateFromLocal(stripStaticDataForSync(state)));
    expect(synced.round.toyFactory?.saboteurSubmissions?.team4?.correctCount).toBe(10);
  });

  it('tells a clock that never started from one that is paused or has run out', () => {
    const state = makeToyFactoryState();
    applyToyDatasetSelection(state, 'team1', DEFAULT_TOY_FACTORY_DATASETS[0].id, 1000, false, 1);
    startToyFactoryMemorizePhase(state, 2000, false);
    expect(getToyFactoryTimerStage(state.round)).toBe('NOT_STARTED');
    startToyFactoryMemorizeTimer(state, 3000);
    expect(getToyFactoryTimerStage(state.round)).toBe('RUNNING');
    expect(getToyFactoryTimerStage(pauseRoundTimerState(state.round, 4000))).toBe('PAUSED');
    expect(
      getToyFactoryTimerStage({
        ...state.round,
        status: 'LOCKED',
        isTimerRunning: false,
        timerStartedAt: null,
      })
    ).toBe('EXPIRED');
  });

  it('a blackout cannot start the sorting clock before the Host does, or resume a paused one', () => {
    const state = makeToyFactoryState();
    applyToyDatasetSelection(state, 'team1', DEFAULT_TOY_FACTORY_DATASETS[0].id, 1000, false, 1);
    enterToyFactorySortingPhase(state, 2000, false);
    expect(applyToyFactoryBlackout(state, 'team3', 2500)).toBe(false);
    startToyFactorySortingTimer(state, 3000);
    state.round = pauseRoundTimerState(state.round, 4000);
    expect(applyToyFactoryBlackout(state, 'team3', 5000)).toBe(false);
    expect(state.round.isTimerRunning).toBe(false);
  });

  it('Cabinet poll category (tf-6) supports duplicate-label grading (#3<->#7 and #9<->#10 swapped = 12/12) and <3KB sync', () => {
    const cabDs = DEFAULT_TOY_FACTORY_DATASETS.find((d) => d.id === 'tf-6');
    expect(cabDs).toBeDefined();
    expect(cabDs!.unitLabel).toBe('ตำแหน่ง');
    expect(cabDs!.imageUrl).toBe('/images/game3-cabinet-poll.jpg');
    expect(cabDs!.items).toHaveLength(12);

    const state = makeToyFactoryState();
    expect(applyToyDatasetSelection(state, 'team1', 'tf-6', 1000, false, 6)).toBe(true);
    expect(enterToyFactorySortingPhase(state, 2000, false)).toBe(true);
    expect(startToyFactorySortingTimer(state, 3000)).toBe(true);

    // Swap #3 <-> #7 (both "รองนายกรัฐมนตรี") and #9 <-> #10 (both "กระทรวงดิจิทัลฯ (ดีอี)")
    const swappedIds = cabDs!.items.map((it) => it.id);
    [swappedIds[2], swappedIds[6]] = [swappedIds[6], swappedIds[2]];
    [swappedIds[8], swappedIds[9]] = [swappedIds[9], swappedIds[8]];

    expect(gradeToyFactoryOrder(cabDs!.items, swappedIds)).toBe(12);

    const compact = stripStaticDataForSync(state);
    expect(new TextEncoder().encode(JSON.stringify(compact)).length).toBeLessThan(3072);
  });

  it('exposes all 6 boxes in TOPIC_SELECT and timeout auto-pick can select box #6 (tf-6)', () => {
    const state = makeToyFactoryState();
    state.round.toyFactory!.usedDatasetIds = ['tf-1', 'tf-2', 'tf-3', 'tf-4', 'tf-5'];
    const res = resolveToyFactoryTopicTimeout(state, 5000, () => 0);
    expect(res.applied).toBe(true);
    expect(res.nextState.round.toyFactory?.selectedDatasetId).toBe('tf-6');
    expect(res.nextState.round.toyFactory?.categoryBoxIndex).toBe(6);
  });
});
