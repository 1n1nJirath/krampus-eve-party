import React from 'react';
import { getRoundLadderShow } from '../logic/gallowsShow';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  createInitialLastManState,
  DEFAULT_LAST_MAN_PART1_QUESTIONS,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import {
  buildBalancedPart2QuestionDeck,
  countPart2TrueStatements,
  DARE_WHEEL_SLICES,
  enterGame4AutoMinigame,
  enterGame4MinigamePoster,
  enterGame4Part2StaircasePreview,
  getDefaultPart2KrampusSpeed,
  getPart2QuestionByIndex,
  MINIGAME_DURATION_SEC,
  openAmidakujiSummary,
  resolveGame4Minigame,
  resolveGame4Part2Round,
  selectNextDareWheelSlice,
  spinDareVoteTieBreakerWheel,
  startGame4Part2Escape,
} from '../logic/game4';
import { applyLmsMinigameAction } from '../logic/lastManLogic';
import { sanitizeGameState } from '../logic/sanitizeState';
import { getPlayerRulesForRound } from '../logic/adminFlowLogic';
import {
  applyPlayerAction,
  computeSecondsLeft,
  getCanonicalRoundId,
  rehydrateStateFromLocal,
  stripStaticDataForSync,
} from '../logic/syncLogic';
import { AmidakujiBoard } from '../components/AmidakujiBoard';
import { Game4Part2StaircaseDisplay } from '../components/Game4Part2StaircaseDisplay';
import { GothicWineChalice } from '../components/GothicWineChalice';
import { PoisonedWineTable } from '../components/PoisonedWineTable';
import { KrampusGameState, LastManPart2Question } from '../types/game';

/**
 * Recursively simulates Firebase Realtime Database serialization:
 * strips all empty objects `{}`, empty arrays `[]`, and `undefined` keys.
 */
function stripFirebaseEmptyNodes(value: unknown): unknown {
  if (Array.isArray(value)) {
    const cleaned = value
      .map((item) => stripFirebaseEmptyNodes(item))
      .filter((item) => item !== undefined);
    return cleaned.length === 0 ? undefined : cleaned;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = stripFirebaseEmptyNodes(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return Object.keys(out).length === 0 ? undefined : out;
  }
  return value;
}

function simulateRtdbRoundTrip(state: KrampusGameState): KrampusGameState {
  const compact = stripStaticDataForSync(state);
  const rtdbStripped = (stripFirebaseEmptyNodes(compact) || {}) as Partial<KrampusGameState>;
  const rehydrated = rehydrateStateFromLocal(rtdbStripped, INITIAL_GAME_STATE);
  return sanitizeGameState(rehydrated);
}

function makeGame4Base(): KrampusGameState {
  const base = sanitizeGameState(INITIAL_GAME_STATE);
  return {
    ...base,
    round: {
      ...base.round,
      id: 'g4-forensic-1',
      gameStage: 'TRIVIA_MURDER',
      status: 'ACTIVE',
      isTimerRunning: true,
      durationSeconds: 30,
      timerStartedAt: 10_000,
      timerEndAt: 40_000,
      lastMan: createInitialLastManState(base.teams),
    },
  };
}

const SAMPLE_P2_Q1: LastManPart2Question = {
  id: 'p2-q1',
  category: 'ภาพยนตร์ที่มีตัวละคร "Iron Man"',
  clue: 'คำใบ้: จักรวาล MCU',
  statements: [
    { text: 'The Avengers', isMatch: true, isTrue: true },
    { text: 'The Dark Knight', isMatch: false, isTrue: false },
    { text: 'Spider-Man: Homecoming', isMatch: true, isTrue: true },
  ],
};

const SAMPLE_P2_Q2: LastManPart2Question = {
  id: 'p2-q2',
  category: 'ประเทศที่อยู่ในทวีปยุโรป',
  clue: 'ไม่ใช่เอเชีย',
  statements: [
    { text: 'ญี่ปุ่น', isMatch: false, isTrue: false },
    { text: 'บราซิล', isMatch: false, isTrue: false },
    { text: 'ออสเตรเลีย', isMatch: false, isTrue: false },
  ],
};

describe('Game 4 Forensic Matrix (RTDB Round-Trip, Spoilers, Poisoned Wine, Race & Part 2)', () => {
  it('Case 1: Firebase RTDB empty-object/array stripping round-trip never crashes Game 4 display components', () => {
    // 1A. Amidakuji with empty lanePicks / teamRungs stripped by RTDB
    let amidakujiState = makeGame4Base();
    amidakujiState.round.lastMan!.activeMinigame = 'AMIDAKUJI';
    amidakujiState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    amidakujiState = enterGame4AutoMinigame(amidakujiState, 10_000, 30);
    const rtdbAmidakuji = simulateRtdbRoundTrip(amidakujiState);

    expect(rtdbAmidakuji.round.lastMan?.amidakuji?.lanePicks).toEqual({});
    expect(rtdbAmidakuji.round.lastMan?.amidakuji?.teamRungs).toEqual({});
    const amidakujiHtml = renderToStaticMarkup(
      React.createElement(AmidakujiBoard, {
        amidakuji: rtdbAmidakuji.round.lastMan!.amidakuji!,
        show: getRoundLadderShow(rtdbAmidakuji.round),
        isRevealed: false,
        teams: rtdbAmidakuji.teams,
        endsAt: null,
        blowAt: null,
        getNow: Date.now,
      })
    );
    expect(amidakujiHtml).toContain('บันไดผี 8 เส้น');

    // 1B. Poisoned Wine with empty chalicePicks stripped by RTDB
    let wineState = makeGame4Base();
    wineState.round.lastMan!.activeMinigame = 'POISONED_WINE';
    wineState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    wineState = enterGame4AutoMinigame(wineState, 10_000, 30);
    const rtdbWine = simulateRtdbRoundTrip(wineState);

    expect(rtdbWine.round.lastMan?.chalicePicks).toEqual({});
    const wineHtml = renderToStaticMarkup(
      React.createElement(PoisonedWineTable, {
        isRevealed: false,
        poisonedChalices: rtdbWine.round.lastMan!.poisonedChalices,
        chalicePicks: rtdbWine.round.lastMan!.chalicePicks,
        teams: rtdbWine.teams,
        teamIdsByChalice: { 1: [], 2: [], 3: [], 4: [] },
      })
    );
    expect(wineHtml).toContain('ถ้วยยาพิษ');

    // 1C. Part 2 Staircase (PART2_INTRO Rules, PART2_STAIRCASE_PREVIEW, PART2_QUESTION & PART2_REVEAL) after RTDB round-trip
    let p2State = startGame4Part2Escape(makeGame4Base(), SAMPLE_P2_Q1, 10_000, () => 0);
    expect(p2State.round.lastMan!.phase).toBe('PART2_INTRO');
    const rtdbP2Clue = simulateRtdbRoundTrip(p2State);
    const p2ClueHtml = renderToStaticMarkup(
      React.createElement(Game4Part2StaircaseDisplay, {
        round: rtdbP2Clue.round,
        lms: rtdbP2Clue.round.lastMan!,
        teams: rtdbP2Clue.teams,
        question: SAMPLE_P2_Q1,
        submissions: rtdbP2Clue.submissions,
        getAuthoritativeNow: () => 10_500,
      })
    );
    expect(p2ClueHtml).toContain('ก่อนออกวิ่ง');
    expect(p2ClueHtml).toContain('จุดเริ่มของแต่ละแก๊ง');

    p2State.round.lastMan!.phase = 'PART2_QUESTION';
    const rtdbP2Q = simulateRtdbRoundTrip(p2State);
    const p2QHtml = renderToStaticMarkup(
      React.createElement(Game4Part2StaircaseDisplay, {
        round: rtdbP2Q.round,
        lms: rtdbP2Q.round.lastMan!,
        teams: rtdbP2Q.teams,
        question: SAMPLE_P2_Q1,
        submissions: rtdbP2Q.submissions,
        getAuthoritativeNow: () => 11_000,
      })
    );
    expect(p2QHtml).toContain('The Avengers');

    p2State = resolveGame4Part2Round(p2State, SAMPLE_P2_Q1, 15_000, () => 0);
    const rtdbP2Rev = simulateRtdbRoundTrip(p2State);
    const p2RevHtml = renderToStaticMarkup(
      React.createElement(Game4Part2StaircaseDisplay, {
        round: rtdbP2Rev.round,
        lms: rtdbP2Rev.round.lastMan!,
        teams: rtdbP2Rev.teams,
        question: SAMPLE_P2_Q1,
        submissions: rtdbP2Rev.submissions,
        getAuthoritativeNow: () => 16_000,
      })
    );
    expect(p2RevHtml).toContain('จริง');
    expect(p2RevHtml).toContain('ไม่จริง');
  });

  it('Case 2: Zero poison spoilers in killFeed, CHALICE_PICK write-once lock, empty goblet SVG, and unpicked goblet copy', () => {
    let state = makeGame4Base();
    state.round.lastMan!.activeMinigame = 'POISONED_WINE';
    state.round.lastMan!.teamStates.team1.inKillingFloor = true;
    state.round.lastMan!.teamStates.team2.inKillingFloor = false;
    state.round.lastMan!.killFeed = [{ id: 'stale-1', icon: '☠️', message: 'old', ts: 1 }];

    // Entering poster & minigame clears stale killFeed
    state = enterGame4MinigamePoster(state, 10_000);
    expect(state.round.lastMan!.killFeed).toEqual([]);
    state = enterGame4AutoMinigame(state, 10_500, 30);
    expect(state.round.lastMan!.killFeed).toEqual([]);

    // Poisoning chalices MUST NOT leak into killFeed
    const poisonOk = applyLmsMinigameAction(
      state,
      'team2',
      { subType: 'POISON_SET', chalices: [4] },
      11_000
    );
    expect(poisonOk).toBe(true);
    expect(state.round.lastMan!.poisonedChalices).toEqual([4]);

    // One chalice per team, overlaps allowed, and every chalice counts
    const poison = (teamId: 'team3' | 'team4', chalices: number[]) =>
      applyLmsMinigameAction(state, teamId, { subType: 'POISON_SET', chalices }, 11_000);
    expect(poison('team3', [4])).toBe(true);
    expect(state.round.lastMan!.poisonedChalices).toEqual([4]);
    expect(poison('team4', [1, 2])).toBe(true);
    expect(state.round.lastMan!.poisonedChalices).toEqual([1, 4]);
    expect(state.round.lastMan!.killFeed).toEqual([]);

    // Drinker CHALICE_PICK is write-once locked and rejects invalid numbers
    expect(
      applyLmsMinigameAction(state, 'team1', { subType: 'CHALICE_PICK', chalice: 9 }, 11_100)
    ).toBe(false);
    expect(
      applyLmsMinigameAction(state, 'team1', { subType: 'CHALICE_PICK', chalice: 2 }, 11_200)
    ).toBe(true);
    expect(
      applyLmsMinigameAction(state, 'team1', { subType: 'CHALICE_PICK', chalice: 4 }, 11_300)
    ).toBe(false);
    expect(state.round.lastMan!.chalicePicks.team1).toBe(2);

    // Empty goblet SVG omits wine liquid gradient fill
    const emptySvg = renderToStaticMarkup(
      React.createElement(GothicWineChalice, { numeral: 2, variant: 'empty' })
    );
    expect(emptySvg).not.toContain('url(#chalice-2-empty-wine)');

    // Reveal table shows +150 ฿ ONLY on picked safe goblet (#2), and `ไม่มีทีมเลือก` on unpicked (#1, #3, #4)
    const revealHtml = renderToStaticMarkup(
      React.createElement(PoisonedWineTable, {
        isRevealed: true,
        poisonedChalices: [1, 3],
        chalicePicks: { team1: 2 },
        teams: state.teams,
        teamIdsByChalice: { 1: [], 2: ['team1'], 3: [], 4: [] },
      })
    );
    expect(revealHtml).toContain('รอด! ได้ 150 ฿');
    expect(revealHtml).toContain('ยาพิษ แต่ไม่มีใครดื่ม');
    expect(revealHtml).toContain('ไม่มีพิษ แต่ไม่มีใครดื่ม');
    expect(revealHtml).not.toContain('ยาพิษ! เสียหัวใจ 1 ดวง');
  });

  it('Case 3: Timer-expiry + duplicate/second submission race idempotency in Game 4', () => {
    const base = makeGame4Base();
    base.teamSessionTokens = {
      team1: 'T1',
      team2: 'T2',
      team3: 'T3',
      team4: 'T4',
    };
    const roundId = getCanonicalRoundId(base);

    // First valid submission succeeds
    const r1 = applyPlayerAction(
      base,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team1',
        payload: { value: 'A' },
        clientTimestamp: 12_000,
        actionId: 'g4-act-1',
        roundId,
        teamToken: 'T1',
      },
      12_050
    );
    expect(r1.status).toBe('APPLIED');

    // Duplicate actionId returns DUPLICATE without mutating
    const rDup = applyPlayerAction(
      r1.nextState,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team1',
        payload: { value: 'A' },
        clientTimestamp: 12_100,
        actionId: 'g4-act-1',
        roundId,
        teamToken: 'T1',
      },
      12_150
    );
    expect(rDup.status).toBe('DUPLICATE');

    // Attempt to overwrite locked answer returns ALREADY_LOCKED
    const rOverwrite = applyPlayerAction(
      r1.nextState,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team1',
        payload: { value: 'B' },
        clientTimestamp: 12_200,
        actionId: 'g4-act-2',
        roundId,
        teamToken: 'T1',
      },
      12_250
    );
    expect(rOverwrite.status).toBe('REJECTED');
    expect(rOverwrite.reason).toBe('ALREADY_LOCKED');

    // Submission arriving at/after timerEndAt (40_000) is rejected with ROUND_TIMER_EXPIRED
    const rExpired = applyPlayerAction(
      r1.nextState,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team2',
        payload: { value: 'C' },
        clientTimestamp: 40_000,
        actionId: 'g4-act-3',
        roundId,
        teamToken: 'T2',
      },
      40_001
    );
    expect(rExpired.status).toBe('REJECTED');
    expect(rExpired.reason).toBe('ROUND_TIMER_EXPIRED');
  });

  it('Case 4: Part 2 Q1 -> Reveal -> Q2 (0-select NONE, Living max +2, Ghost max +3) & STATE_SYNC < 3 KB', () => {
    let state = makeGame4Base();
    state.teams.team1.coins = 0;
    state.teams.team2.coins = 0;
    state.teams.team3.coins = 0;
    state.teams.team4.coins = 0;
    state.round.lastMan!.teamStates.team1 = {
      hearts: 2,
      isGhost: false,
      inKillingFloor: false,
      step: 0,
      isDarkFogged: false,
    };
    state.round.lastMan!.teamStates.team2 = {
      hearts: 0,
      isGhost: true,
      inKillingFloor: false,
      step: 0,
      isDarkFogged: false,
    };

    state = startGame4Part2Escape(state, SAMPLE_P2_Q1, 10_000, () => 0);

    // Living team1 sees indices [0, 1] (0=match, 1=no-match) -> picks [0] => +2 steps
    // Ghost team2 sees indices [0, 1, 2] (0=match, 1=no-match, 2=match) -> picks [0, 2] => +3 steps
    state.submissions = {
      team1: { teamId: 'team1', value: '0', submittedAt: 11_000, elapsedMs: 1000, locked: true },
      team2: { teamId: 'team2', value: '0,2', submittedAt: 11_500, elapsedMs: 1500, locked: true },
    };

    state = resolveGame4Part2Round(state, SAMPLE_P2_Q1, 12_000, () => 0);
    expect(state.round.lastMan!.part2RevealBreakdown?.find((b) => b.teamId === 'team1')?.stepsClimbed).toBe(2);
    expect(state.round.lastMan!.part2RevealBreakdown?.find((b) => b.teamId === 'team2')?.stepsClimbed).toBe(3);

    // Advance cleanly to Q2 where ALL 3 options are non-matching; confirming 'NONE' scores full marks!
    state.submissions = {};
    state.round.lastMan!.phase = 'PART2_QUESTION';
    state.round.lastMan!.part2QuestionIndex = 1;
    state.submissions = {
      team1: { teamId: 'team1', value: 'NONE', submittedAt: 21_000, elapsedMs: 1000, locked: true },
      team2: { teamId: 'team2', value: 'NONE', submittedAt: 21_200, elapsedMs: 1200, locked: true },
    };
    state = resolveGame4Part2Round(state, SAMPLE_P2_Q2, 22_000, () => 0);
    // team1 became Ghost on Q1 possession or stayed Living — check both scored full positive steps for NONE!
    const b1 = state.round.lastMan!.part2RevealBreakdown?.find((b) => b.teamId === 'team1');
    const b2 = state.round.lastMan!.part2RevealBreakdown?.find((b) => b.teamId === 'team2');
    expect((b1?.stepsClimbed ?? 0)).toBeGreaterThanOrEqual(2);
    expect((b2?.stepsClimbed ?? 0)).toBeGreaterThanOrEqual(2);

    // Verify compact STATE_SYNC payload stays strictly < 3 KB
    const compactBytes = new TextEncoder().encode(
      JSON.stringify(stripStaticDataForSync(state))
    ).length;
    expect(compactBytes).toBeLessThan(3072);

    // Also verify resolveGame4Minigame handles RTDB-stripped state cleanly
    let mgState = makeGame4Base();
    mgState.round.lastMan!.activeMinigame = 'POISONED_WINE';
    mgState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    mgState = enterGame4AutoMinigame(mgState, 30_000, 30);
    const strippedMg = simulateRtdbRoundTrip(mgState);
    const resolvedMg = resolveGame4Minigame(strippedMg, 35_000, () => 0);
    expect(resolvedMg.round.lastMan!.phase).toBe('PART1_MINIGAME_REVEAL');
  });

  it('Case 5: Split or Steal confirm syncs during PART1_MINIGAME, write-once locks, and 2/3/4-team scoring + rules', () => {
    const makeSplitState = (kfIds: Array<'team1' | 'team2' | 'team3' | 'team4'>) => {
      let s = makeGame4Base();
      s.teamSessionTokens = { team1: 'T1', team2: 'T2', team3: 'T3', team4: 'T4' };
      (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
        s.teams[tid].coins = 1000;
        s.round.lastMan!.teamStates[tid].hearts = 3;
        s.round.lastMan!.teamStates[tid].inKillingFloor = kfIds.includes(tid);
      });
      s.round.lastMan!.activeMinigame = 'SPLIT_OR_STEAL';
      s = enterGame4AutoMinigame(s, 10_000, 30);
      return s;
    };

    // (a) 3 SPLIT -> +100 ฿ each, 0 ♥ + verify STATE_SYNC preserves splitStealPicks BEFORE reveal!
    let sAllSplit = makeSplitState(['team1', 'team2', 'team3']);
    const rConfirm = applyPlayerAction(
      sAllSplit,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'SPLIT_STEAL', choice: 'SPLIT' },
        clientTimestamp: 11_000,
        actionId: 'ss-act-1',
        roundId: getCanonicalRoundId(sAllSplit),
        teamToken: 'T1',
      },
      11_050
    );
    expect(rConfirm.status).toBe('APPLIED');
    // Crucial: compact STATE_SYNC MUST include splitStealPicks during PART1_MINIGAME so /play shows locked receipt!
    const syncedDuringPlay = simulateRtdbRoundTrip(rConfirm.nextState);
    expect(syncedDuringPlay.round.lastMan?.splitStealPicks?.team1).toBe('SPLIT');

    // Write-once lock prevents changing SPLIT -> STEAL
    const rOverwrite = applyPlayerAction(
      rConfirm.nextState,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'SPLIT_STEAL', choice: 'STEAL' },
        clientTimestamp: 11_100,
        actionId: 'ss-act-2',
        roundId: getCanonicalRoundId(rConfirm.nextState),
        teamToken: 'T1',
      },
      11_150
    );
    expect(rOverwrite.status).toBe('REJECTED');

    sAllSplit = rConfirm.nextState;
    applyLmsMinigameAction(sAllSplit, 'team2', { subType: 'SPLIT_STEAL', choice: 'SPLIT' }, 11_200);
    applyLmsMinigameAction(sAllSplit, 'team3', { subType: 'SPLIT_STEAL', choice: 'SPLIT' }, 11_300);
    sAllSplit = resolveGame4Minigame(sAllSplit, 12_000, () => 0);
    expect(sAllSplit.round.lastMan!.splitStealOutcome).toBe('ALL_SPLIT');
    expect(sAllSplit.teams.team1.coins).toBe(1100);
    expect(sAllSplit.teams.team2.coins).toBe(1100);
    expect(sAllSplit.teams.team3.coins).toBe(1100);
    expect(sAllSplit.round.lastMan!.teamStates.team1.hearts).toBe(3);

    // (b) 1 STEAL + 2 SPLIT -> sole stealer +300 ฿ (0 ♥), splitters 0 ฿ (-1 ♥)
    let sOneSteal = makeSplitState(['team1', 'team2', 'team3']);
    applyLmsMinigameAction(sOneSteal, 'team1', { subType: 'SPLIT_STEAL', choice: 'STEAL' }, 11_000);
    applyLmsMinigameAction(sOneSteal, 'team2', { subType: 'SPLIT_STEAL', choice: 'SPLIT' }, 11_100);
    applyLmsMinigameAction(sOneSteal, 'team3', { subType: 'SPLIT_STEAL', choice: 'SPLIT' }, 11_200);
    sOneSteal = resolveGame4Minigame(sOneSteal, 12_000, () => 0);
    expect(sOneSteal.round.lastMan!.splitStealOutcome).toBe('MIXED');
    expect(sOneSteal.teams.team1.coins).toBe(1300);
    expect(sOneSteal.round.lastMan!.teamStates.team1.hearts).toBe(3);
    expect(sOneSteal.teams.team2.coins).toBe(1000);
    expect(sOneSteal.round.lastMan!.teamStates.team2.hearts).toBe(2);
    expect(sOneSteal.teams.team3.coins).toBe(1000);
    expect(sOneSteal.round.lastMan!.teamStates.team3.hearts).toBe(2);

    // (c) 2 STEAL + 1 SPLIT -> pot busts! ALL get 0 ฿ and -1 ♥ (nobody gets +300 ฿!)
    let sTwoSteal = makeSplitState(['team1', 'team2', 'team3']);
    applyLmsMinigameAction(sTwoSteal, 'team1', { subType: 'SPLIT_STEAL', choice: 'STEAL' }, 11_000);
    applyLmsMinigameAction(sTwoSteal, 'team2', { subType: 'SPLIT_STEAL', choice: 'STEAL' }, 11_100);
    applyLmsMinigameAction(sTwoSteal, 'team3', { subType: 'SPLIT_STEAL', choice: 'SPLIT' }, 11_200);
    sTwoSteal = resolveGame4Minigame(sTwoSteal, 12_000, () => 0);
    expect(sTwoSteal.round.lastMan!.splitStealOutcome).toBe('ALL_STEAL');
    expect(sTwoSteal.teams.team1.coins).toBe(1000);
    expect(sTwoSteal.teams.team2.coins).toBe(1000);
    expect(sTwoSteal.teams.team3.coins).toBe(1000);
    expect(sTwoSteal.round.lastMan!.teamStates.team1.hearts).toBe(2);
    expect(sTwoSteal.round.lastMan!.teamStates.team2.hearts).toBe(2);
    expect(sTwoSteal.round.lastMan!.teamStates.team3.hearts).toBe(2);

    // Rules modal returns explicit 2/3/4-team Split or Steal rules
    const rules = getPlayerRulesForRound(sTwoSteal.round);
    expect(rules.title).toContain('แบ่ง หรือ แย่ง');
    expect(rules.howToPlay.join(' ')).toContain('2 แก๊งขึ้นไป');
  });

  it('Case 6: Authoritative server-clock timer preserves timerEndAt/isTimerRunning over RTDB even under +/- 5min device clock skew', () => {
    // True server time = 1_700_000_000_000
    const trueServerNow = 1_700_000_000_000;
    // Host laptop clock is 5 minutes BEHIND server; phone clock is 5 minutes AHEAD of server
    const hostLocalClock = trueServerNow - 300_000;
    const phoneLocalClock = trueServerNow + 300_000;
    const hostServerOffset = trueServerNow - hostLocalClock; // +300_000
    const phoneServerOffset = trueServerNow - phoneLocalClock; // -300_000

    // Host starts 30s timer using shared server clock
    const hostAuthoritativeNow = hostLocalClock + hostServerOffset;
    let state = makeGame4Base();
    state.round.status = 'ACTIVE';
    state.round.isTimerRunning = true;
    state.round.durationSeconds = 30;
    state.round.timerStartedAt = hostAuthoritativeNow;
    state.round.timerEndAt = hostAuthoritativeNow + 30_000;
    state.round.timerRemainingMs = 30_000;

    // Round-trip through stripStaticDataForSync -> Firebase RTDB -> rehydrate -> sanitize
    const synced = simulateRtdbRoundTrip(state);
    expect(synced.round.isTimerRunning).toBe(true);
    expect(synced.round.timerEndAt).toBe(trueServerNow + 30_000);
    expect(synced.round.durationSeconds).toBe(30);

    // Phone computes remaining seconds using its shared server clock offset (NOT raw phoneLocalClock!)
    const phoneAuthoritativeNow = phoneLocalClock + phoneServerOffset;
    expect(computeSecondsLeft(synced.round.timerEndAt, phoneAuthoritativeNow)).toBe(30);
    expect(computeSecondsLeft(synced.round.timerEndAt, hostAuthoritativeNow)).toBe(30);
  });

  it('Case 7: Poisoned Wine hides pickers before reveal, Krampus speed escalates +1.5 -> +2.0, and Finale step stays < 3 KB', () => {
    const base = makeGame4Base();
    // Poisoned Wine before reveal MUST NOT leak team name on goblet
    const hiddenHtml = renderToStaticMarkup(
      React.createElement(PoisonedWineTable, {
        isRevealed: false,
        poisonedChalices: [],
        chalicePicks: { team1: 2 },
        teams: base.teams,
        teamIdsByChalice: { 1: [], 2: ['team1'], 3: [], 4: [] },
      })
    );
    expect(hiddenHtml).not.toContain('แก๊ง 1');
    expect(hiddenHtml).toContain('ดื่มไปแล้ว 1 แก๊ง');

    // Krampus speed: +1.5 in R1-3 (idx 0..2, steps <= 12), +2.0 in R4+ (idx >= 3) or living step > 12
    expect(getDefaultPart2KrampusSpeed(0, base.round.lastMan!.teamStates)).toBe(1.5);
    expect(getDefaultPart2KrampusSpeed(2, base.round.lastMan!.teamStates)).toBe(1.5);
    expect(getDefaultPart2KrampusSpeed(3, base.round.lastMan!.teamStates)).toBe(2.0);
    base.round.lastMan!.teamStates.team1.step = 13;
    expect(getDefaultPart2KrampusSpeed(1, base.round.lastMan!.teamStates)).toBe(2.0);

    // Finale revealStep sync stays strictly < 3 KB
    base.round.gameStage = 'FINALE';
    base.round.finaleRevealStep = 3;
    const finaleBytes = new TextEncoder().encode(
      JSON.stringify(stripStaticDataForSync(base))
    ).length;
    expect(finaleBytes).toBeLessThan(3072);
  });

  it('Case 8: Dare Vote tie (1 vs 1) triggers DarevoteTrollWheel, applies SURVIVE/EXECUTE, and never repeats slices until exhausted', () => {
    // 1. Tie (1 SPARE vs 1 EXECUTE) arms dareTieBreakerActive without prematurely resolving
    let state = makeGame4Base();
    state.teams.team1.coins = 1000;
    state.round.lastMan!.teamStates.team1.inKillingFloor = true;
    state.round.lastMan!.teamStates.team2.inKillingFloor = true;
    state.round.lastMan!.teamStates.team3.inKillingFloor = false;
    state.round.lastMan!.teamStates.team4.inKillingFloor = false;
    state.round.lastMan!.activeMinigame = 'DARE_VOTE';
    state = enterGame4AutoMinigame(state, 10_000, 30);
    applyLmsMinigameAction(state, 'team3', { subType: 'DARE_VOTE', vote: 'SPARE' }, 11_000);
    applyLmsMinigameAction(state, 'team4', { subType: 'DARE_VOTE', vote: 'EXECUTE' }, 11_100);

    const armed = resolveGame4Minigame(state, 12_000, () => 0);
    expect(armed.round.lastMan!.dareTieBreakerActive).toBe(true);
    expect(armed.round.lastMan!.phase).toBe('PART1_MINIGAME');
    expect(armed.round.status).toBe('LOCKED');

    // 2. Spinning the authoritative wheel picks a slice, applies outcome, records usedDareWheelSliceIds, and stays < 3 KB
    const spun = spinDareVoteTieBreakerWheel(armed, 13_000, () => 0); // index 0 = dw_spare_1 (SURVIVE)
    expect(spun.round.lastMan!.phase).toBe('PART1_MINIGAME_REVEAL');
    expect(spun.round.lastMan!.activeDareWheelSliceId).toBe(DARE_WHEEL_SLICES[0].id);
    expect(spun.round.lastMan!.usedDareWheelSliceIds).toEqual([DARE_WHEEL_SLICES[0].id]);
    expect(spun.teams.team1.coins).toBe(1150);
    expect(spun.round.lastMan!.teamStates.team1.hearts).toBe(3);

    const spunSynced = simulateRtdbRoundTrip(spun);
    expect(spunSynced.round.lastMan?.activeDareWheelSliceId).toBe(DARE_WHEEL_SLICES[0].id);
    expect(new TextEncoder().encode(JSON.stringify(stripStaticDataForSync(spun))).length).toBeLessThan(3072);

    // 3. Strictly non-repeating across all 10 consecutive spins even with deterministic rng = () => 0
    let used: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < DARE_WHEEL_SLICES.length; i++) {
      const { slice, nextUsedIds } = selectNextDareWheelSlice(used, () => 0);
      expect(seen.has(slice.id)).toBe(false);
      seen.add(slice.id);
      used = nextUsedIds;
    }
    expect(seen.size).toBe(DARE_WHEEL_SLICES.length);
  });

  it('Case 9: Vertical Amidakuji stays on board after reveal (never auto-advances) and renders manual Summary only when Admin triggers openAmidakujiSummary', () => {
    let state = makeGame4Base();
    state.round.lastMan!.activeMinigame = 'AMIDAKUJI';
    state.round.lastMan!.teamStates.team1.inKillingFloor = true;
    state.round.lastMan!.teamStates.team2.inKillingFloor = true;
    state.round.lastMan!.teamStates.team3.inKillingFloor = false;
    state.round.lastMan!.teamStates.team4.inKillingFloor = false;
    state = enterGame4AutoMinigame(state, 10_000, 30);
    applyLmsMinigameAction(state, 'team1', { subType: 'AMIDAKUJI_PICK_LANE', lane: 1 }, 10_500);
    applyLmsMinigameAction(state, 'team2', { subType: 'AMIDAKUJI_PICK_LANE', lane: 4 }, 10_600);

    // Reveal does NOT auto-open summary
    const revealed = resolveGame4Minigame(state, 12_000, () => 0);
    expect(revealed.round.lastMan!.phase).toBe('PART1_MINIGAME_REVEAL');
    expect(revealed.round.lastMan!.amidakuji?.showSummary).toBe(false);

    const boardHtml = renderToStaticMarkup(
      React.createElement(AmidakujiBoard, {
        amidakuji: revealed.round.lastMan!.amidakuji!,
        show: getRoundLadderShow(revealed.round),
        isRevealed: true,
        teams: revealed.teams,
        endsAt: null,
        blowAt: null,
        getNow: Date.now,
      })
    );
    expect(boardHtml).toContain('บันไดผี 8 เส้น');
    expect(boardHtml).not.toContain('ใครเจออะไรบ้างน้า~');

    // Manual Admin trigger opens Summary cleanly and survives RTDB round-trip < 3 KB
    const summaryState = openAmidakujiSummary(revealed, 15_000);
    expect(summaryState.round.lastMan!.amidakuji?.showSummary).toBe(true);
    const syncedSummary = simulateRtdbRoundTrip(summaryState);
    expect(syncedSummary.round.lastMan!.amidakuji?.showSummary).toBe(true);
    expect(
      new TextEncoder().encode(JSON.stringify(stripStaticDataForSync(summaryState))).length
    ).toBeLessThan(3072);

    const summaryHtml = renderToStaticMarkup(
      React.createElement(AmidakujiBoard, {
        amidakuji: syncedSummary.round.lastMan!.amidakuji!,
        show: getRoundLadderShow(syncedSummary.round),
        isRevealed: true,
        teams: syncedSummary.teams,
        endsAt: null,
        blowAt: null,
        getNow: Date.now,
      })
    );
    expect(summaryHtml).toContain('ใครเจออะไรบ้างน้า~');
    expect(summaryHtml).toContain('แก๊ง 1');
    expect(summaryHtml).toContain('แก๊ง 2');
    expect(summaryHtml).toContain('แก๊ง 3');
    expect(summaryHtml).toContain('แก๊ง 4');
    expect(summaryHtml).toContain('เริ่มเส้น 1');
    expect(summaryHtml).toContain('เริ่มเส้น 4');
  });

  it('Game 4 Part 1 (5 questions) & Part 2 (25 questions) Master Sheet bank + Balanced Stratified Deck + <3KB Zero-Leak RTDB Sync', () => {
    // 0. Validate all 5 imported Game 4.1 Trivia questions
    expect(DEFAULT_LAST_MAN_PART1_QUESTIONS).toHaveLength(5);
    for (const q1 of DEFAULT_LAST_MAN_PART1_QUESTIONS) {
      expect(q1.id).toBeTruthy();
      expect(q1.questionText.trim().length).toBeGreaterThan(0);
      expect(q1.choices).toHaveLength(4);
      expect(['A', 'B', 'C', 'D']).toContain(q1.correctKey);
    }

    // 1. Validate all 25 imported Part 2 questions & bucket distribution (0:6, 1:5, 2:8, 3:6)
    expect(DEFAULT_LAST_MAN_PART2_QUESTIONS).toHaveLength(25);
    const bucketCounts: Record<0 | 1 | 2 | 3, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const idSet = new Set<string>();
    for (const q of DEFAULT_LAST_MAN_PART2_QUESTIONS) {
      expect(q.id).toBeTruthy();
      expect(idSet.has(q.id)).toBe(false);
      idSet.add(q.id);
      expect(q.statements).toHaveLength(3);
      for (const st of q.statements!) {
        expect(typeof st.text).toBe('string');
        expect(st.text.trim().length).toBeGreaterThan(0);
        expect(typeof st.isMatch).toBe('boolean');
        expect(st.isTrue).toBe(st.isMatch);
      }
      bucketCounts[countPart2TrueStatements(q)] += 1;
    }
    expect(bucketCounts).toEqual({ 0: 6, 1: 5, 2: 8, 3: 6 });

    // 2. Deterministic seeded RNG helper to verify balanced 4-question blocks & different orders
    const makeRng = (seed: number) => {
      let s = seed >>> 0;
      return () => {
        s = (1664525 * s + 1013904223) >>> 0;
        return s / 4294967296;
      };
    };

    const byId = new Map(DEFAULT_LAST_MAN_PART2_QUESTIONS.map((q) => [q.id, q]));
    const deckA = buildBalancedPart2QuestionDeck(DEFAULT_LAST_MAN_PART2_QUESTIONS, makeRng(101));
    const deckB = buildBalancedPart2QuestionDeck(DEFAULT_LAST_MAN_PART2_QUESTIONS, makeRng(909));
    expect(deckA).toHaveLength(25);
    expect(new Set(deckA).size).toBe(25);
    expect(deckA).not.toEqual(deckB);

    // First 5 full blocks (20 questions) must each contain exactly one from each bucket [0,1,2,3]
    for (let block = 0; block < 5; block++) {
      const slice = deckA.slice(block * 4, block * 4 + 4);
      const countsInBlock = slice.map((id) => countPart2TrueStatements(byId.get(id)!)).sort();
      expect(countsInBlock).toEqual([0, 1, 2, 3]);
      if (block > 0) {
        const prevTail = countPart2TrueStatements(byId.get(deckA[block * 4 - 1])!);
        const currHead = countPart2TrueStatements(byId.get(deckA[block * 4])!);
        expect(currHead).not.toBe(prevTail);
      }
    }

    // Edge cases: empty bank & wrap-around index never return undefined
    expect(buildBalancedPart2QuestionDeck([])).toEqual([]);
    const fallbackQ = getPart2QuestionByIndex([], 99, []);
    expect(fallbackQ.statements).toHaveLength(3);
    const wrappedQ = getPart2QuestionByIndex(DEFAULT_LAST_MAN_PART2_QUESTIONS, 27, deckA);
    expect(wrappedQ.id).toBe(deckA[2]);

    // 3. Host-authoritative part2QuestionOrder survives RTDB sync < 3 KB with Zero-Leak before Reveal
    let state = makeGame4Base();
    const firstQ = getPart2QuestionByIndex(DEFAULT_LAST_MAN_PART2_QUESTIONS, 0, deckA);
    state = startGame4Part2Escape(state, firstQ, 50_000, makeRng(42), deckA);
    state.round.lastMan!.phase = 'PART2_QUESTION';
    state.round.status = 'ACTIVE';

    const compact = stripStaticDataForSync(state);
    const byteSize = new TextEncoder().encode(JSON.stringify(compact)).length;
    expect(byteSize).toBeLessThan(3072);

    const syncedBeforeReveal = simulateRtdbRoundTrip(state);
    expect(syncedBeforeReveal.round.lastMan?.part2QuestionOrder).toEqual(deckA);
    // Zero-Leak: statements must have isMatch/isTrue stripped to false before PART2_REVEAL
    for (const q of syncedBeforeReveal.lastManPart2Questions || []) {
      for (const st of q.statements || []) {
        expect(st.isMatch).toBe(false);
        expect(st.isTrue).toBe(false);
      }
    }

    // After PART2_REVEAL, true flags are restored cleanly
    const revealed = resolveGame4Part2Round(state, firstQ, 60_000, makeRng(7));
    const syncedAfterReveal = simulateRtdbRoundTrip(revealed);
    const syncedFirstQ = getPart2QuestionByIndex(
      syncedAfterReveal.lastManPart2Questions,
      0,
      syncedAfterReveal.round.lastMan?.part2QuestionOrder
    );
    expect(syncedFirstQ.id).toBe(firstQ.id);
    expect(countPart2TrueStatements(syncedFirstQ)).toBe(countPart2TrueStatements(firstQ));
  });

  it('Game 4.2 3-stage pre-question flow: PART2_INTRO (idempotent starting steps) -> PART2_STAIRCASE_PREVIEW -> PART2_QUESTION (< 3KB RTDB)', () => {
    const base = makeGame4Base();
    base.teams.team1.coins = 2800; // +5 (capped)
    base.teams.team2.coins = 2150; // +4
    base.teams.team3.coins = 1100; // +2
    base.teams.team4.coins = 1500;
    base.round.lastMan!.teamStates.team4.isGhost = true;
    base.round.lastMan!.teamStates.team4.hearts = 0; // Ghost -> 0

    // Stage 1: Enter PART2_INTRO
    const intro = startGame4Part2Escape(base, DEFAULT_LAST_MAN_PART2_QUESTIONS[0], 20_000, () => 0);
    expect(intro.round.lastMan!.phase).toBe('PART2_INTRO');
    expect(intro.round.lastMan!.part2Initialized).toBe(true);
    expect(intro.round.lastMan!.krampusStep).toBe(0);
    expect(intro.round.lastMan!.teamStates.team1.step).toBe(5);
    expect(intro.round.lastMan!.teamStates.team2.step).toBe(4);
    expect(intro.round.lastMan!.teamStates.team3.step).toBe(2);
    expect(intro.round.lastMan!.teamStates.team4.step).toBe(0);
    expect(intro.round.lastMan!.startingStepBreakdown?.team1).toEqual({ moneyBefore: 2800, bonusSteps: 5 });
    expect(intro.round.lastMan!.startingStepBreakdown?.team2).toEqual({ moneyBefore: 2150, bonusSteps: 4 });
    expect(intro.round.lastMan!.startingStepBreakdown?.team3).toEqual({ moneyBefore: 1100, bonusSteps: 2 });
    expect(intro.round.lastMan!.startingStepBreakdown?.team4).toEqual({ moneyBefore: 1500, bonusSteps: 0 });

    // Idempotency: re-calling startGame4Part2Escape does NOT reset steps or wipe startingStepBreakdown
    const reentered = startGame4Part2Escape(intro, DEFAULT_LAST_MAN_PART2_QUESTIONS[0], 21_000, () => 0);
    expect(reentered.round.lastMan!.teamStates.team1.step).toBe(5);
    expect(reentered.round.lastMan!.teamStates.team2.step).toBe(4);
    expect(reentered.round.lastMan!.teamStates.team3.step).toBe(2);
    expect(reentered.round.lastMan!.startingStepBreakdown?.team1).toEqual({ moneyBefore: 2800, bonusSteps: 5 });

    // RTDB round-trip & < 3KB on Stage 1
    expect(new TextEncoder().encode(JSON.stringify(stripStaticDataForSync(intro))).length).toBeLessThan(3072);
    const rtdbIntro = simulateRtdbRoundTrip(intro);
    const introHtml = renderToStaticMarkup(
      React.createElement(Game4Part2StaircaseDisplay, {
        round: rtdbIntro.round,
        lms: rtdbIntro.round.lastMan!,
        teams: rtdbIntro.teams,
        question: DEFAULT_LAST_MAN_PART2_QUESTIONS[0],
        submissions: rtdbIntro.submissions,
        getAuthoritativeNow: () => 22_000,
      })
    );
    expect(introHtml).toContain('ก่อนออกวิ่ง');
    expect(introHtml).toContain('จุดเริ่มของแต่ละแก๊ง');
    expect(introHtml).toContain('ข้าจะไล่ตามไปทุกขั้นเลย~');
    expect(introHtml).toContain('ขั้น 5');
    expect(introHtml).toContain('ขั้น 4');
    expect(introHtml).toContain('ขั้น 2');
    expect(introHtml).not.toContain('บ้าน ');

    // Stage 2: Enter PART2_STAIRCASE_PREVIEW (actual 25-step staircase before Q1)
    const preview = enterGame4Part2StaircasePreview(intro, 25_000);
    expect(preview.round.lastMan!.phase).toBe('PART2_STAIRCASE_PREVIEW');
    expect(preview.round.lastMan!.teamStates.team1.step).toBe(5);
    expect(preview.round.lastMan!.krampusStep).toBe(0);
    expect(new TextEncoder().encode(JSON.stringify(stripStaticDataForSync(preview))).length).toBeLessThan(3072);

    const rtdbPreview = simulateRtdbRoundTrip(preview);
    const previewHtml = renderToStaticMarkup(
      React.createElement(Game4Part2StaircaseDisplay, {
        round: rtdbPreview.round,
        lms: rtdbPreview.round.lastMan!,
        teams: rtdbPreview.teams,
        question: DEFAULT_LAST_MAN_PART2_QUESTIONS[0],
        submissions: rtdbPreview.submissions,
        getAuthoritativeNow: () => 26_000,
      })
    );
    expect(previewHtml).toContain('ใครยืนตรงไหนกันบ้าง?');
    expect(previewHtml).toContain('พร้อมออกวิ่ง');
    expect(previewHtml).toContain('ขั้น 5');
    expect(previewHtml).toContain('ขั้น 4');
    expect(previewHtml).toContain('ขั้น 2');
  });

  it('Game 4.1 Minigames default to 60s, Amidakuji to 90s, and it allows lane switching > 15s then locks strictly <= 15s', () => {
    expect(MINIGAME_DURATION_SEC).toBe(60);
    const base = makeGame4Base();
    base.teamSessionTokens = { team1: 'T1', team2: 'T2', team3: 'T3', team4: 'T4' };
    base.round.lastMan!.teamStates.team1.inKillingFloor = true;
    base.round.lastMan!.activeMinigame = 'AMIDAKUJI';

    const wine = structuredClone(base);
    wine.round.lastMan!.activeMinigame = 'POISONED_WINE';
    expect(enterGame4AutoMinigame(wine, 10_000).round.durationSeconds).toBe(60);

    // The ghost ladder takes 90s (timerEndAt = 10_000 + 90_000 = 100_000)
    let state = enterGame4AutoMinigame(base, 10_000);
    expect(state.round.durationSeconds).toBe(90);
    expect(state.round.timerEndAt).toBe(100_000);

    // At t = 20_000 (80s left > 15s): team1 picks lane #2
    const pick1 = applyPlayerAction(
      state,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'AMIDAKUJI_PICK_LANE', lane: 2 },
        clientTimestamp: 20_000,
        actionId: 'ami-pick-1',
        roundId: getCanonicalRoundId(state),
        teamToken: 'T1',
      },
      20_000
    );
    expect(pick1.status).toBe('APPLIED');
    expect(pick1.nextState.round.lastMan!.amidakuji?.lanePicks?.team1).toBe(2);

    // At t = 84_000 (16s left > 15s): team1 switches freely from lane #2 -> lane #5
    const pick2 = applyPlayerAction(
      pick1.nextState,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'AMIDAKUJI_PICK_LANE', lane: 5 },
        clientTimestamp: 84_000,
        actionId: 'ami-pick-2',
        roundId: getCanonicalRoundId(pick1.nextState),
        teamToken: 'T1',
      },
      84_000
    );
    expect(pick2.status).toBe('APPLIED');
    expect(pick2.nextState.round.lastMan!.amidakuji?.lanePicks?.team1).toBe(5);

    // At t = 85_000 (exactly 15s left <= 15s): lane switching is STRICTLY LOCKED
    const pickLocked = applyPlayerAction(
      pick2.nextState,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'AMIDAKUJI_PICK_LANE', lane: 1 },
        clientTimestamp: 85_000,
        actionId: 'ami-pick-3',
        roundId: getCanonicalRoundId(pick2.nextState),
        teamToken: 'T1',
      },
      85_000
    );
    expect(pickLocked.status).toBe('REJECTED');
    expect(pick2.nextState.round.lastMan!.amidakuji?.lanePicks?.team1).toBe(5);
  });
});
