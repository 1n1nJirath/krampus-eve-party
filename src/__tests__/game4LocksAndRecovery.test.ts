import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { INITIAL_GAME_STATE, INITIAL_TEAMS, createInitialLastManState } from '../data/initialData';
import { KrampusGameState, PlayerActionEvent } from '../types/game';
import { applyPlayerAction, getCanonicalRoundId, stripStaticDataForSync } from '../logic/syncLogic';
import { applyLmsMinigameAction } from '../logic/lastManLogic';
import { generateAmidakujiState } from '../logic/amidakuji';
import {
  cleanPart2ClueText,
  enterGame4AutoMinigame,
  enterGame4MinigamePoster,
  enterGame4MinigameRules,
  evaluatePart2Selection,
  getPart2EligibleIndices,
  getPart2Statements,
  resolveGame4Part2Round,
  startGame4Part2Escape,
  getCoinsTradedForSteps,
} from '../logic/game4';
import { sanitizeGameState } from '../logic/sanitizeState';
import { MINIGAME_POSTER_SPECS } from '../components/manor/MinigamePosterIntro';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { DEFAULT_LAST_MAN_PART2_QUESTIONS } from '../data/initialData';
import {
  applyEmergencyAutoSanitize,
  applyEmergencyForceSafeHub,
  applyEmergencyResetCurrentPhase,
  applyEmergencyRestoreCheckpoint,
  applyEmergencyUndo,
  exportStateBackupJson,
  loadAutoCheckpoints,
  loadPersistedUndoStack,
  parseAndSanitizeImportedBackup,
  popPersistedUndoSnapshot,
  saveAutoCheckpoint,
  savePersistedUndoSnapshot,
} from '../logic/emergencyRecovery';

function makeGame4BaseState(): KrampusGameState {
  const base = structuredClone(INITIAL_GAME_STATE);
  base.teams.team1.name = 'แก๊งหิมะแดง';
  base.teams.team1.coins = 1450;
  base.teams.team1.shields = 2;
  base.teams.team2.coins = 900;
  base.teams.team2.toyFactoryCurse = true;
  base.teamSessionTokens = {
    team1: 'TOK111',
    team2: 'TOK222',
    team3: 'TOK333',
    team4: 'TOK444',
  };
  base.round.gameStage = 'TRIVIA_MURDER';
  base.round.status = 'ACTIVE';
  base.round.isTimerRunning = true;
  base.round.timerEndAt = Date.now() + 30000;
  base.round.lastMan = createInitialLastManState(base.teams);
  return base;
}

describe('Game 4 Universal Write-Once Immutability (Host Reducer)', () => {
  it('locks Game 4 Part 1 Trivia SUBMIT_ANSWER after first confirmation, while allowing overwrite of isAutoTimeout', () => {
    const state = makeGame4BaseState();
    const roundId = getCanonicalRoundId(state);

    const firstAction: PlayerActionEvent = {
      actionId: 'a1',
      teamId: 'team1',
      teamToken: 'TOK111',
      roundId,
      type: 'SUBMIT_ANSWER',
      payload: { value: 'A' },
      sentAt: Date.now(),
    };
    const res1 = applyPlayerAction(state, firstAction, Date.now());
    expect(res1.status).toBe('APPLIED');
    expect(res1.nextState.submissions.team1?.value).toBe('A');

    // Second attempt to change from A -> B must be rejected with ALREADY_LOCKED
    const secondAction: PlayerActionEvent = {
      actionId: 'a2',
      teamId: 'team1',
      teamToken: 'TOK111',
      roundId,
      type: 'SUBMIT_ANSWER',
      payload: { value: 'B' },
      sentAt: Date.now() + 500,
    };
    const res2 = applyPlayerAction(res1.nextState, secondAction, Date.now() + 500);
    expect(res2.status).toBe('REJECTED');
    expect(res2.reason).toBe('ALREADY_LOCKED');
    expect(res2.nextState.submissions.team1?.value).toBe('A');

    // If team2 had an isAutoTimeout placeholder (e.g. before Admin pressed +15s), real submission can overwrite it
    const withTimeoutPlaceholder = structuredClone(res1.nextState);
    withTimeoutPlaceholder.submissions.team2 = {
      teamId: 'team2',
      value: 'D',
      submittedAt: Date.now(),
      isAutoTimeout: true,
    };
    const overwriteTimeoutAction: PlayerActionEvent = {
      actionId: 'a3',
      teamId: 'team2',
      teamToken: 'TOK222',
      roundId,
      type: 'SUBMIT_ANSWER',
      payload: { value: 'C' },
      sentAt: Date.now() + 1000,
    };
    const res3 = applyPlayerAction(withTimeoutPlaceholder, overwriteTimeoutAction, Date.now() + 1000);
    expect(res3.status).toBe('APPLIED');
    expect(res3.nextState.submissions.team2?.value).toBe('C');
  });

  it('enforces write-once lock across ALL Game 4 minigame actions (Death Dice, Poisoned Wine, Amidakuji, Dare Vote, Split or Steal)', () => {
    // 1. Death Dice (KF roll + Spectator vote)
    const ddState = makeGame4BaseState();
    ddState.round.lastMan!.phase = 'PART1_MINIGAME';
    ddState.round.lastMan!.activeMinigame = 'DEATH_DICE';
    ddState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    expect(applyLmsMinigameAction(ddState, 'team1', { subType: 'DEATH_DICE' })).toBe(true);
    const firstRoll = ddState.round.lastMan!.teamDiceRolls.team1;
    expect(typeof firstRoll).toBe('number');
    expect(applyLmsMinigameAction(ddState, 'team1', { subType: 'DEATH_DICE' })).toBe(false);
    expect(ddState.round.lastMan!.teamDiceRolls.team1).toBe(firstRoll);

    expect(applyLmsMinigameAction(ddState, 'team2', { subType: 'DEATH_DICE_VOTE', modifier: 1 })).toBe(true);
    expect(applyLmsMinigameAction(ddState, 'team2', { subType: 'DEATH_DICE_VOTE', modifier: -1 })).toBe(false);
    expect(ddState.round.lastMan!.deathDiceSpectatorVotes?.team2).toBe(1);

    // 2. Poisoned Wine (poisoner + chalice drinker)
    const pwState = makeGame4BaseState();
    pwState.round.lastMan!.phase = 'PART1_MINIGAME';
    pwState.round.lastMan!.activeMinigame = 'POISONED_WINE';
    pwState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    expect(applyLmsMinigameAction(pwState, 'team2', { subType: 'POISON_SET', chalices: [3], confirm: true })).toBe(true);
    expect(applyLmsMinigameAction(pwState, 'team2', { subType: 'POISON_SET', chalices: [2], confirm: true })).toBe(false);
    expect(pwState.round.lastMan!.poisonConfirmedTeams?.team2).toBe(true);

    expect(applyLmsMinigameAction(pwState, 'team1', { subType: 'CHALICE_PICK', chalice: 2 })).toBe(true);
    expect(applyLmsMinigameAction(pwState, 'team1', { subType: 'CHALICE_PICK', chalice: 4 })).toBe(false);
    expect(pwState.round.lastMan!.chalicePicks.team1).toBe(2);

    // 3. Amidakuji (KF lane pick + Spectator rung place)
    const amState = makeGame4BaseState();
    amState.round.lastMan!.phase = 'PART1_MINIGAME';
    amState.round.lastMan!.activeMinigame = 'AMIDAKUJI';
    amState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    amState.round.lastMan!.amidakuji = generateAmidakujiState();
    // Amidakuji KF lane pick: switchable while remainingSec > 15, locked strictly at <= 15s
    amState.round.timerEndAt = 100_000;
    expect(applyLmsMinigameAction(amState, 'team1', { subType: 'AMIDAKUJI_PICK_LANE', lane: 2 }, 50_000)).toBe(true);
    expect(applyLmsMinigameAction(amState, 'team1', { subType: 'AMIDAKUJI_PICK_LANE', lane: 4 }, 80_000)).toBe(true);
    expect(amState.round.lastMan!.amidakuji.lanePicks.team1).toBe(4);
    expect(applyLmsMinigameAction(amState, 'team1', { subType: 'AMIDAKUJI_PICK_LANE', lane: 1 }, 85_000)).toBe(false);
    expect(amState.round.lastMan!.amidakuji.lanePicks.team1).toBe(4);

    // Find an unoccupied (row, gap) slot to place a rung
    const existing = new Set(
      (amState.round.lastMan!.amidakuji.rungs || []).map((r) => `${r.row}:${r.gap}`)
    );
    let openRow = 0;
    let openGap = 0;
    outer: for (let r = 0; r < 6; r += 1) {
      for (let g = 0; g < 5; g += 1) {
        if (!existing.has(`${r}:${g}`) && !existing.has(`${r}:${g - 1}`) && !existing.has(`${r}:${g + 1}`)) {
          openRow = r;
          openGap = g;
          break outer;
        }
      }
    }
    expect(
      applyLmsMinigameAction(amState, 'team2', { subType: 'AMIDAKUJI_PLACE_RUNG', row: openRow, gap: openGap })
    ).toBe(true);
    expect(
      applyLmsMinigameAction(amState, 'team2', { subType: 'AMIDAKUJI_PLACE_RUNG', row: openRow, gap: openGap })
    ).toBe(false);
    expect(amState.round.lastMan!.amidakuji.teamRungs.team2?.gap).toBe(openGap);

    // 4. Dare Vote (SPARE / EXECUTE)
    const dvState = makeGame4BaseState();
    dvState.round.lastMan!.phase = 'PART1_MINIGAME';
    dvState.round.lastMan!.activeMinigame = 'DARE_VOTE';
    dvState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    expect(applyLmsMinigameAction(dvState, 'team2', { subType: 'DARE_VOTE', vote: 'SPARE' })).toBe(true);
    expect(applyLmsMinigameAction(dvState, 'team2', { subType: 'DARE_VOTE', vote: 'EXECUTE' })).toBe(false);
    expect(dvState.round.lastMan!.dareVotes.team2).toBe('SPARE');

    // 5. Split or Steal (KF choice + Spectator prediction)
    const ssState = makeGame4BaseState();
    ssState.round.lastMan!.phase = 'PART1_MINIGAME';
    ssState.round.lastMan!.activeMinigame = 'SPLIT_OR_STEAL';
    ssState.round.lastMan!.teamStates.team1.inKillingFloor = true;
    ssState.round.lastMan!.teamStates.team2.inKillingFloor = true;
    expect(applyLmsMinigameAction(ssState, 'team1', { subType: 'SPLIT_STEAL', choice: 'SPLIT' })).toBe(true);
    expect(applyLmsMinigameAction(ssState, 'team1', { subType: 'SPLIT_STEAL', choice: 'STEAL' })).toBe(false);
    expect(ssState.round.lastMan!.splitStealPicks.team1).toBe('SPLIT');

    expect(
      applyLmsMinigameAction(ssState, 'team3', { subType: 'SPLIT_STEAL_PREDICT', prediction: 'ALL_SPLIT' })
    ).toBe(true);
    expect(
      applyLmsMinigameAction(ssState, 'team3', { subType: 'SPLIT_STEAL_PREDICT', prediction: 'ALL_STEAL' })
    ).toBe(false);
    expect(ssState.round.lastMan!.splitStealPredictions?.team3).toBe('ALL_SPLIT');
  });
});

describe('Emergency Recovery & Safe Mode Helpers', () => {
  const memStore = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
    setItem: (k: string, v: string) => {
      memStore.set(k, String(v));
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
    clear: () => {
      memStore.clear();
    },
  };

  beforeEach(() => {
    memStore.clear();
    (globalThis as unknown as { window?: unknown }).window = globalThis;
    (globalThis as unknown as { localStorage?: unknown }).localStorage = mockLocalStorage;
  });

  afterEach(() => {
    memStore.clear();
  });

  it('Force Safe Hub & Reset Current Phase preserve 100% of team names, cash, torches, hearts & tokens', () => {
    const state = makeGame4BaseState();
    state.completedStages = ['POLL_MINE', 'TIMEJINX'];

    const hubState = applyEmergencyForceSafeHub(state);
    expect(hubState.round.gameStage).toBe('LOBBY');
    expect(hubState.storySlideIndex).toBe(1);
    expect(hubState.round.isTimerRunning).toBe(false);
    expect(hubState.teams.team1.name).toBe('แก๊งหิมะแดง');
    expect(hubState.teams.team1.coins).toBe(1450);
    expect(hubState.teams.team1.shields).toBe(2);
    expect(hubState.round.lastMan?.teamStates.team2.hearts).toBe(2);
    expect(hubState.completedStages).toEqual(['POLL_MINE', 'TIMEJINX']);
    expect(hubState.teamSessionTokens?.team1).toBe('TOK111');

    const resetPhase = applyEmergencyResetCurrentPhase(state);
    expect(resetPhase.round.gameStage).toBe('TRIVIA_MURDER');
    expect(resetPhase.round.status).toBe('IDLE');
    expect(resetPhase.round.isTimerRunning).toBe(false);
    expect(resetPhase.teams.team1.coins).toBe(1450);
    expect(resetPhase.round.lastMan?.teamStates.team2.hearts).toBe(2);
  });

  it('Auto-Sanitize repairs corrupted/missing nested team maps without losing scores', () => {
    const corrupted = makeGame4BaseState() as unknown as Record<string, unknown>;
    (corrupted.round as Record<string, unknown>).lastMan = {
      phase: 'PART2_QUESTION',
      part1Round: 5,
      part2QuestionIndex: 1,
      // intentionally missing teamStates!
    };
    const healed = applyEmergencyAutoSanitize(corrupted as unknown as KrampusGameState);
    expect(healed.teams.team1.coins).toBe(1450);
    expect(healed.round.lastMan?.teamStates.team1).toBeDefined();
    expect(healed.round.lastMan?.teamStates.team2).toBeDefined();
    expect(healed.round.lastMan?.teamStates.team3).toBeDefined();
    expect(healed.round.lastMan?.teamStates.team4).toBeDefined();
  });

  it('Persisted Undo stack (cap 5), Auto-Checkpoints, and JSON Export/Import round-trip cleanly', () => {
    const s1 = makeGame4BaseState();
    s1.stateVersion = 10;
    for (let i = 1; i <= 7; i += 1) {
      const snap = structuredClone(s1);
      snap.stateVersion = 10 + i;
      savePersistedUndoSnapshot(snap, 5);
    }
    expect(loadPersistedUndoStack().length).toBe(5);
    const { popped } = popPersistedUndoSnapshot();
    expect(popped?.stateVersion).toBe(17);

    const undone = applyEmergencyUndo(s1, popped!.state);
    expect(undone.teamSessionTokens?.team1).toBe('TOK111');

    saveAutoCheckpoint(s1, 'Test CP');
    const cps = loadAutoCheckpoints();
    expect(cps.length).toBe(1);
    const restoredCp = applyEmergencyRestoreCheckpoint(s1, cps[0].state);
    expect(restoredCp.teams.team1.coins).toBe(1450);

    const json = exportStateBackupJson(s1);
    const imported = parseAndSanitizeImportedBackup(json, s1);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.teams.team1.name).toBe('แก๊งหิมะแดง');
      expect(imported.state.teams.team1.coins).toBe(1450);
    }

    const badImport = parseAndSanitizeImportedBackup('{"notValid": true}');
    expect(badImport.ok).toBe(false);

    // Verify compact STATE_SYNC stays strictly under 3 KB
    const compact = stripStaticDataForSync(s1);
    const byteSize = new TextEncoder().encode(JSON.stringify(compact)).length;
    expect(byteSize).toBeLessThan(3072);
  });
});

describe('Game 4 Part 2 Select / Don\'t Select (เลือกเฉพาะข้อที่ใช่)', () => {
  it('scores Living ([0, 1]) and Ghost ([0, 1, 2]) via Option 1 exact decision match, including intentional 0-selection and timeout -1', () => {
    const qAllFalse = DEFAULT_LAST_MAN_PART2_QUESTIONS.find((q) =>
      getPart2Statements(q).every((s) => !s.isMatch)
    )!;
    expect(qAllFalse).toBeDefined();
    const stAllFalse = getPart2Statements(qAllFalse);

    // Living team intentionally confirms 0 selections on all-false question => +2 steps (NOT timeout!)
    const livingEmpty = evaluatePart2Selection(stAllFalse, false, []);
    expect(livingEmpty.stepsClimbed).toBe(2);
    expect(livingEmpty.visibleCount).toBe(2);

    // Ghost team intentionally confirms 0 selections on all-false question => +3 steps
    const ghostEmpty = evaluatePart2Selection(stAllFalse, true, []);
    expect(ghostEmpty.stepsClimbed).toBe(3);
    expect(ghostEmpty.visibleCount).toBe(3);

    // Unconfirmed timeout => -1 step
    expect(evaluatePart2Selection(stAllFalse, false, null).stepsClimbed).toBe(-1);
    expect(evaluatePart2Selection(stAllFalse, true, null).stepsClimbed).toBe(-1);

    // Mixed question: [true, false, true] (Bodyslam)
    const qMixed = DEFAULT_LAST_MAN_PART2_QUESTIONS[1];
    const stMixed = getPart2Statements(qMixed);
    expect(getPart2EligibleIndices(false)).toEqual([0, 1]);
    expect(getPart2EligibleIndices(true)).toEqual([0, 1, 2]);
    // Living selects [0] => matches #0 (true) and skips #1 (false) => +2
    expect(evaluatePart2Selection(stMixed, false, [0]).stepsClimbed).toBe(2);
    // Living selects [0, 1] => matches #0 (+1), wrongly selects #1 (0) => +1
    expect(evaluatePart2Selection(stMixed, false, [0, 1]).stepsClimbed).toBe(1);
    // Ghost selects [0, 2] => matches #0, skips #1, matches #2 => +3
    expect(evaluatePart2Selection(stMixed, true, [0, 2]).stepsClimbed).toBe(3);
  });

  it('remembers the coins traded for steps, so restarting game 4 can give them back', () => {
    const base = makeGame4BaseState();
    expect(getCoinsTradedForSteps(base, 'team1')).toBe(0);
    base.teams.team2.coins = 2900;
    const stairs = startGame4Part2Escape(base, DEFAULT_LAST_MAN_PART2_QUESTIONS[0], Date.now());
    expect(stairs.teams.team1.coins).toBe(450);
    expect(getCoinsTradedForSteps(sanitizeGameState(stairs), 'team1')).toBe(1000);
    expect(getCoinsTradedForSteps(sanitizeGameState(stairs), 'team2')).toBe(2000);
  });

  it('forgets old poisoned cups when the minigame is started again', () => {
    const base = makeGame4BaseState();
    const lms = base.round.lastMan!;
    lms.activeMinigame = 'POISONED_WINE';
    lms.teamStates.team3.inKillingFloor = true;
    const poison = (state: KrampusGameState, chalice: number) => {
      applyLmsMinigameAction(state, 'team1', { subType: 'POISON_SET', chalices: [chalice] });
      return state;
    };

    const first = poison(enterGame4AutoMinigame(base), 1);
    expect(first.round.lastMan!.poisonedChalices).toEqual([1]);
    const again = poison(enterGame4AutoMinigame(first), 4);
    expect(again.round.lastMan!.poisonedChalices).toEqual([4]);
  });

  it('resolves Part 2 round cleanly with NONE submission, timeout penalty, and Host write-once lock', () => {
    const base = makeGame4BaseState();
    base.teams.team1.coins = 500; // starts at step 1
    base.teams.team2.coins = 500; // starts at step 1
    base.round.lastMan!.teamStates.team3.isGhost = true;
    base.round.lastMan!.teamStates.team3.hearts = 0;

    const qAllFalse = DEFAULT_LAST_MAN_PART2_QUESTIONS.find((q) =>
      getPart2Statements(q).every((s) => !s.isMatch)
    )!;
    const p2 = startGame4Part2Escape(base, qAllFalse, Date.now());
    p2.round.status = 'ACTIVE';
    p2.round.isTimerRunning = true;
    p2.round.timerEndAt = Date.now() + 30000;

    const roundId = getCanonicalRoundId(p2);
    // team1 (Living) intentionally confirms 'NONE' (0 selections)
    const sub1 = applyPlayerAction(
      p2,
      {
        actionId: 'p2-t1',
        teamId: 'team1',
        teamToken: 'TOK111',
        roundId,
        type: 'SUBMIT_ANSWER',
        payload: { value: 'NONE' },
        sentAt: Date.now(),
      },
      Date.now()
    );
    expect(sub1.status).toBe('APPLIED');

    // Second submission from team1 must be rejected (write-once lock)
    const sub1Dup = applyPlayerAction(
      sub1.nextState,
      {
        actionId: 'p2-t1-dup',
        teamId: 'team1',
        teamToken: 'TOK111',
        roundId,
        type: 'SUBMIT_ANSWER',
        payload: { value: '0' },
        sentAt: Date.now() + 200,
      },
      Date.now() + 200
    );
    expect(sub1Dup.status).toBe('REJECTED');
    expect(sub1Dup.reason).toBe('ALREADY_LOCKED');

    // team3 (Ghost) intentionally confirms 'NONE' => +3 steps
    const sub3 = applyPlayerAction(
      sub1.nextState,
      {
        actionId: 'p2-t3',
        teamId: 'team3',
        teamToken: 'TOK333',
        roundId,
        type: 'SUBMIT_ANSWER',
        payload: { value: 'NONE' },
        sentAt: Date.now() + 300,
      },
      Date.now() + 300
    );
    expect(sub3.status).toBe('APPLIED');

    // team2 did NOT submit (timeout => -1 step from 1 -> 0)
    const resolved = resolveGame4Part2Round(sub3.nextState, qAllFalse, Date.now() + 500);
    const b1 = resolved.round.lastMan?.part2RevealBreakdown?.find((b) => b.teamId === 'team1');
    const b2 = resolved.round.lastMan?.part2RevealBreakdown?.find((b) => b.teamId === 'team2');
    const b3 = resolved.round.lastMan?.part2RevealBreakdown?.find((b) => b.teamId === 'team3');
    expect(b1?.stepsClimbed).toBe(2);
    expect(b2?.stepsClimbed).toBe(-1);
    expect(b3?.stepsClimbed).toBe(3);

    // Verify cleanPart2ClueText strips single & duplicate prefixes
    expect(cleanPart2ClueText('คำใบ้: คำใบ้: ทดสอบ')).toBe('ทดสอบ');
    expect(cleanPart2ClueText('💡 เบาะแส: ตัวอย่าง')).toBe('ตัวอย่าง');
    // Verify default Part 2 question bank has >= 12 crisp questions and zero leading "คำใบ้:" prefixes
    expect(DEFAULT_LAST_MAN_PART2_QUESTIONS.length).toBeGreaterThanOrEqual(12);
    for (const q of DEFAULT_LAST_MAN_PART2_QUESTIONS) {
      expect(q.clueText.startsWith('คำใบ้:')).toBe(false);
      expect(getPart2Statements(q)).toHaveLength(3);
    }
  });

  it('transitions cleanly through PART1_MINIGAME_POSTER -> MINIGAME_RULES -> PART1_MINIGAME with < 3 KB STATE_SYNC', () => {
    const base = makeGame4BaseState();
    base.round.lastMan!.phase = 'PART1_TRIVIA_REVEAL';
    base.round.lastMan!.activeMinigame = 'DARE_VOTE';
    base.round.lastMan!.teamStates.team1.inKillingFloor = true;

    // Step 1: Poster Intro (timer paused)
    const posterState = sanitizeGameState(enterGame4MinigamePoster(base, Date.now()));
    expect(posterState.round.lastMan?.phase).toBe('PART1_MINIGAME_POSTER');
    expect(posterState.round.isTimerRunning).toBe(false);
    expect(posterState.round.status).toBe('IDLE');
    const posterSyncBytes = new TextEncoder().encode(
      JSON.stringify(stripStaticDataForSync(posterState))
    ).length;
    expect(posterSyncBytes).toBeLessThan(3072);

    // Step 2: Minigame Rules (timer still paused)
    const rulesState = sanitizeGameState(enterGame4MinigameRules(posterState, Date.now()));
    expect(rulesState.round.lastMan?.phase).toBe('MINIGAME_RULES');
    expect(rulesState.round.isTimerRunning).toBe(false);

    // Step 3: Active Playable Minigame
    const playState = sanitizeGameState(enterGame4AutoMinigame(rulesState, Date.now(), 30));
    expect(playState.round.lastMan?.phase).toBe('PART1_MINIGAME');
    expect(playState.round.status).toBe('ACTIVE');

    // Verify all 5 poster specs use "ทีม" (never "บ้าน") and valid KRAMPUS_SPRITES
    const ids = ['POISONED_WINE', 'SPLIT_OR_STEAL', 'DARE_VOTE', 'DEATH_DICE', 'AMIDAKUJI'] as const;
    for (const id of ids) {
      const spec = MINIGAME_POSTER_SPECS[id];
      expect(spec).toBeDefined();
      expect(spec.subtitle).not.toContain('บ้าน');
      expect(KRAMPUS_SPRITES[spec.krampusPose]).toMatch(/^\/assets\/krampus\/krampus_\d+_/);
    }
  });
});
