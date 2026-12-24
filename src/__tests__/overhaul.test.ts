import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESETS, INITIAL_GAME_STATE, scoreChronoTeam } from '../data/initialData';
import {
  areAllActiveTeamsSubmitted,
  canExtendRoundTimer,
  cutRoundTimerState,
  extendRoundTimerState,
  parseExtendSeconds,
  finishMainGameToLobby,
  getDisplayTeamLabel,
  scoreGame13ChairAssignment,
  setExclusiveTeamOnChair,
  setTeamOnChairWithLimit,
  shouldShowQuestionOnPlayerScreen,
} from '../logic/adminFlowLogic';
import { createInitialLastManState } from '../data/initialData';
import {
  applyGame4Part1TriviaReveal,
  resolveGame4Minigame,
  startGame4Part2Escape,
} from '../logic/game4';
import { applyPollMinePick } from '../logic/pollMine';
import { applyToyFactoryBlackout, shouldMaskPlayClockForBlackout } from '../logic/toyFactoryLogic';
import {
  applyChronoWheelSpinToState,
  getChronoSub2PhaseSequence,
  getInitialContinuingSub2Phase,
  settleChronoWheelSpinToState,
  shouldSpinChronoEventBeforeQuestion,
  unlockChronoWheelTeamToState,
} from '../logic/chronoLogic';
import {
  applyPlayerAction,
  getCanonicalRoundId,
  rehydrateStateFromLocal,
  stripStaticDataForSync,
} from '../logic/syncLogic';

describe('Suite: Overhaul Mechanics, Anonymization, Profile Lock & Low-Egress', () => {
  it('lets an unregistered team join after the lock without changing its locked profile', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.isProfileLocked = true;
    const before = structuredClone(state.teams.team2);
    const res = applyPlayerAction(
      state,
      {
        actionId: 'late-join-1',
        type: 'REGISTER_TEAM',
        teamId: 'team2',
        clientTimestamp: 1000,
        payload: { name: 'Renamed', icon: '🔥', motto: 'No', roster: ['A'], members: [] },
      },
      1000
    );
    expect(res.status).toBe('APPLIED');
    expect(res.nextState.teams.team2).toEqual({ ...before, isRegistered: true });
  });

  it('blocks a registered team from changing its profile once isProfileLocked is true', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.isProfileLocked = true;
    state.teams.team1.isRegistered = true;
    const res = applyPlayerAction(
      state,
      {
        id: 'reg-locked-1',
        type: 'REGISTER_TEAM',
        teamId: 'team1',
        payload: { name: 'Hacked', icon: '🔥', motto: 'No', roster: ['A'] },
      },
      1000
    );
    expect(res.status).toBe('REJECTED');
    expect(res.reason).toBe('PROFILE_LOCKED');
    expect(res.nextState.teams.team1.name).toBe(state.teams.team1.name);
  });

  it('auto-stops timer when all active teams submit in simultaneous rounds', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    const tj1 = DEFAULT_PRESETS.find((p) => p.id === 'tj-1')!;
    expect(tj1.durationSeconds).toBe(90);
    state.round = {
      ...state.round,
      ...tj1,
      status: 'ACTIVE',
      timerStartedAt: 1000,
      timerEndAt: 61000,
      timerRemainingMs: 60000,
    };

    for (const tid of ['team1', 'team2', 'team3'] as const) {
      const r = applyPlayerAction(
        state,
        { id: `sub-${tid}`, type: 'SUBMIT_ANSWER', teamId: tid, payload: { value: 2540 } },
        2000
      );
      expect(r.status).toBe('APPLIED');
      expect(r.nextState.round.timerEndAt).toBe(61000);
      Object.assign(state, r.nextState);
    }

    const r4 = applyPlayerAction(
      state,
      { id: 'sub-team4', type: 'SUBMIT_ANSWER', teamId: 'team4', payload: { value: 2545 } },
      3000
    );
    expect(r4.status).toBe('APPLIED');
    expect(areAllActiveTeamsSubmitted(r4.nextState)).toBe(true);
    expect(r4.nextState.round.timerEndAt).toBeNull();
  });

  it('enforces exclusive 1-team-per-chair assignment via setExclusiveTeamOnChair', () => {
    let chairs = setExclusiveTeamOnChair({}, 2, 'team1');
    expect(chairs[2]).toEqual(['team1']);
    // Assigning team2 to chair 2 replaces team1
    chairs = setExclusiveTeamOnChair(chairs, 2, 'team2');
    expect(chairs[2]).toEqual(['team2']);
    // Assigning team2 to chair 5 moves team2 off chair 2
    chairs = setExclusiveTeamOnChair(chairs, 5, 'team2');
    expect(chairs[2]).toBeUndefined();
    expect(chairs[5]).toEqual(['team2']);
  });

  it('supports Question-First Preview (questionPreviewOpen) and Team Name Anonymization', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'POLL_MINE';
    state.round.status = 'IDLE';
    state.round.questionPreviewOpen = false;
    expect(shouldShowQuestionOnPlayerScreen(state.round)).toBe(false);

    state.round.questionPreviewOpen = true;
    expect(shouldShowQuestionOnPlayerScreen(state.round)).toBe(true);

    expect(getDisplayTeamLabel(state.teams.team2)).toBe('แก๊ง 2');
  });

  it('handles ARROW_TROLL lockedArrowDeg, FALSE_STOP_BOUNCE, and event timing', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TIMEJINX';
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state.round.chronoPhase = 'SPIN_WHEEL';
    state.round.chronoSpinOrder = ['team1', 'team2', 'team3', 'team4'];
    state.round.chronoSpinIndex = 0;
    state.round.chronoForcedGachaEffect = 'FALSE_STOP_BOUNCE';

    const spin1 = applyChronoWheelSpinToState(state, 'team1', 1000, {
      forcedWedgeIndex: 2,
      deferSettle: true,
    });
    expect(spin1.ok).toBe(true);
    expect(state.round.chronoUsedAnimations).toContain('FALSE_STOP_BOUNCE');

    settleChronoWheelSpinToState(state, 2000);
    expect(state.round.chronoSpunWedges?.team1).toBe(2);

    // Admin must unlock Team 2 before Team 2 can spin
    expect(
      applyChronoWheelSpinToState(state, 'team2', 2500, {
        forcedWedgeIndex: 4,
        deferSettle: true,
      }).ok
    ).toBe(false);
    unlockChronoWheelTeamToState(state, 'team2');

    state.round.chronoForcedGachaEffect = 'ARROW_TROLL';
    const spin2 = applyChronoWheelSpinToState(state, 'team2', 3000, {
      forcedWedgeIndex: 4,
      deferSettle: true,
    });
    expect(spin2.ok).toBe(true);
    expect(spin2.spinResult?.lockedArrowDeg).toBe(60);

    expect(shouldSpinChronoEventBeforeQuestion({ ...state.round, presetId: 'tj-4' })).toBe(true);
    expect(shouldSpinChronoEventBeforeQuestion({ ...state.round, presetId: 'tj-5' })).toBe(true);
    expect(shouldSpinChronoEventBeforeQuestion({ ...state.round, presetId: 'tj-6' })).toBe(false);

    // Enforce exact 2.2.1–2.2.2 (Event -> Bomb) vs 2.2.3 (Bomb -> Event) sequences
    expect(getChronoSub2PhaseSequence({ ...state.round, presetId: 'tj-4' })).toEqual([
      'SPIN_WHEEL',
      'GAME2_2_EVENT',
      'GAME2_2_TACTICAL_ALLOCATE',
      'GAME2_2_TACTICAL_REVEAL',
      'YEAR_GUESS',
    ]);
    expect(getChronoSub2PhaseSequence({ ...state.round, presetId: 'tj-5' })).toEqual([
      'SPIN_WHEEL',
      'GAME2_2_EVENT',
      'GAME2_2_TACTICAL_ALLOCATE',
      'GAME2_2_TACTICAL_REVEAL',
      'YEAR_GUESS',
    ]);
    expect(getChronoSub2PhaseSequence({ ...state.round, presetId: 'tj-6' })).toEqual([
      'SPIN_WHEEL',
      'GAME2_2_TACTICAL_ALLOCATE',
      'GAME2_2_EVENT',
      'GAME2_2_TACTICAL_REVEAL',
      'YEAR_GUESS',
    ]);
    expect(getInitialContinuingSub2Phase({ ...state.round, presetId: 'tj-5' })).toBe('GAME2_2_EVENT');
    expect(getInitialContinuingSub2Phase({ ...state.round, presetId: 'tj-6' })).toBe('GAME2_2_TACTICAL_ALLOCATE');
  });

  it('allows up to 2 chairs per team in Game 1.3 Polarity and scores both answers', () => {
    let chairs = setTeamOnChairWithLimit({}, 0, 'team1', 2);
    chairs = setTeamOnChairWithLimit(chairs, 7, 'team1', 2);
    expect(chairs[0]).toEqual(['team1']);
    expect(chairs[7]).toEqual(['team1']);
    // Picking a 3rd chair replaces the oldest chair (0)
    chairs = setTeamOnChairWithLimit(chairs, 3, 'team1', 2);
    expect(chairs[0]).toBeUndefined();
    expect(chairs[3]).toEqual(['team1']);
    expect(chairs[7]).toEqual(['team1']);

    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'POLL_MINE';
    state.round.eightDoorsSubRound = 'SUB3_POLARITY';
    state.round.choiceCount = 8;
    state.round.choices = Array.from({ length: 8 }, (_, idx) => ({
      key: String.fromCharCode(65 + idx),
      label: `Option ${idx + 1}`,
      rank: idx + 1,
      isOpened: false,
    }));
    state.round.chairAssignments = setTeamOnChairWithLimit(
      setTeamOnChairWithLimit({}, 0, 'team1', 2),
      7,
      'team1',
      2
    );
    const scored = scoreGame13ChairAssignment(state.round, 'team1');
    expect(scored.chairCount).toBe(2);
    expect(scored.delta).toBe(700);
  });

  it('keeps STATE_SYNC payload strictly under 3 KB (< 3072 bytes) with timer fields preserved', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.status = 'ACTIVE';
    state.round.timerEndAt = Date.now() + 30000;
    state.round.isTimerRunning = true;
    const compact = stripStaticDataForSync(state);
    expect((compact as Record<string, unknown>).defaultRosters).toBeUndefined();
    expect(compact.round.timerEndAt).toBe(state.round.timerEndAt);
    expect(compact.round.isTimerRunning).toBe(true);
    const bytes = new TextEncoder().encode(JSON.stringify(compact)).length;
    expect(bytes).toBeLessThan(3072);
  });

  it('allows +15s extendRoundTimerState after timer hits 0 (LOCKED) and resumes ACTIVE', () => {
    const lockedRound = {
      ...INITIAL_GAME_STATE.round,
      status: 'LOCKED' as const,
      isTimerRunning: false,
      timerEndAt: null,
      timerRemainingMs: 0,
    };
    const extended = extendRoundTimerState(lockedRound, 15, 50000);
    expect(extended.status).toBe('ACTIVE');
    expect(extended.isTimerRunning).toBe(true);
    expect(extended.timerEndAt).toBe(65000);
    expect(extended.timerRemainingMs).toBe(15000);
  });

  it('cuts 15 s from a running clock but leaves the last 3 s', () => {
    const running = {
      ...INITIAL_GAME_STATE.round,
      status: 'ACTIVE' as const,
      isTimerRunning: true,
      timerStartedAt: 0,
      timerEndAt: 60_000,
    };
    expect(cutRoundTimerState(running, 15, 10_000).timerEndAt).toBe(45_000);
    expect(cutRoundTimerState(running, 15, 50_000).timerEndAt).toBe(53_000);
    // Never adds time back when under 3 s are left, and leaves a stopped clock alone
    expect(cutRoundTimerState(running, 15, 58_000)).toBe(running);
    const paused = { ...running, isTimerRunning: false };
    expect(cutRoundTimerState(paused, 15, 10_000)).toBe(paused);
  });

  it('lets the Host add a typed number of seconds only while the clock is counting down', () => {
    expect(['1', '45', '600'].map(parseExtendSeconds)).toEqual([1, 45, 600]);
    expect(['', '0', '601', '-5', '1.5', 'abc'].map(parseExtendSeconds)).toEqual(Array(6).fill(null));

    const running = {
      ...INITIAL_GAME_STATE.round,
      status: 'ACTIVE' as const,
      isTimerRunning: true,
      timerStartedAt: 0,
      timerEndAt: 30_000,
    };
    expect(canExtendRoundTimer(running, 29_999)).toBe(true);
    expect(canExtendRoundTimer(running, 30_000)).toBe(false);
    expect(canExtendRoundTimer({ ...running, isTimerRunning: false }, 10_000)).toBe(false);
    expect(canExtendRoundTimer({ ...running, status: 'LOCKED' }, 10_000)).toBe(false);
  });

  it('moves the Game 3 memorising deadline together with the round timer', () => {
    const round = structuredClone(INITIAL_GAME_STATE.round);
    round.status = 'ACTIVE';
    round.isTimerRunning = true;
    round.timerEndAt = 60_000;
    round.toyFactory = {
      phase: 'PREP_10S',
      prepEndsAt: 60_000,
    } as NonNullable<typeof round.toyFactory>;
    const extended = extendRoundTimerState(round, 40, 10_000);
    expect(extended.timerEndAt).toBe(100_000);
    expect(extended.toyFactory!.prepEndsAt).toBe(100_000);
  });

  it('scores Game 2.1 ±1 yr as +300 even when 3 teams are ±1 and 1 team is unanswered', () => {
    const tj1 = DEFAULT_PRESETS.find((p) => p.id === 'tj-1')!;
    const round = { ...INITIAL_GAME_STATE.round, ...tj1, targetYear: 2007 };
    expect(scoreChronoTeam(round, 'team1', 2006, 1).delta).toBe(300);
    expect(scoreChronoTeam(round, 'team2', 2008, 1).delta).toBe(300);
    expect(scoreChronoTeam(round, 'team3', 2006, 1).delta).toBe(300);
  });

  it('enforces guaranteed losing timeout auto-picks in Game 1 and Game 4', () => {
    // Game 1 timeout -> picks trap door (-1 🔥, 0 ฿)
    const g1State = structuredClone(INITIAL_GAME_STATE);
    const pm1 = DEFAULT_PRESETS.find((p) => p.id === 'pm-1')!;
    g1State.round = {
      ...g1State.round,
      ...pm1,
      gameStage: 'POLL_MINE',
      eightDoorsSubRound: 'SUB1_SURVIVAL',
      status: 'ACTIVE',
      snakeDraftOrder: ['team1', 'team2', 'team3', 'team4'],
      snakeDraftIndex: 0,
    };
    const g1Out = applyPollMinePick(g1State, 'team1', null, 5000, 25);
    expect(g1Out.applied).toBe(true);
    expect(g1Out.nextState.teams.team1.shields).toBe(2);
    expect(g1Out.nextState.teams.team1.coins).toBe(g1State.teams.team1.coins);

    // Game 4 Part 1 Trivia timeout -> assigns wrong choice with isAutoTimeout & sends to Killing Floor
    const g4State = structuredClone(INITIAL_GAME_STATE);
    g4State.round.gameStage = 'TRIVIA_MURDER';
    g4State.round.lastMan = createInitialLastManState(g4State.teams);
    const q = g4State.lastManPart1Questions![0];
    const rev = applyGame4Part1TriviaReveal(g4State, q, 6000, () => 0);
    expect(rev.submissions.team1?.isAutoTimeout).toBe(true);
    expect(rev.submissions.team1?.value).not.toBe(q.correctKey);
    expect(rev.round.lastMan!.teamStates.team1.inKillingFloor).toBe(true);

    // Game 4 Minigame (POISONED_WINE) timeout -> guaranteed poisoned chalice (-1 ❤️)
    rev.round.lastMan!.activeMinigame = 'POISONED_WINE';
    rev.round.lastMan!.poisonedChalices = [2, 4];
    rev.round.lastMan!.chalicePicks = {};
    const mgOut = resolveGame4Minigame(rev, 7000, () => 0);
    expect(mgOut.round.lastMan!.teamStates.team1.hearts).toBe(2);
  });

  it('masks Game 3 Clock Blackout countdown as ?? for all teams except triggering Saboteur', () => {
    const round = {
      ...INITIAL_GAME_STATE.round,
      gameStage: 'QUIXORT' as const,
      toyFactory: {
        roundIndex: 1,
        pairings: [{ sortingTeamId: 'team1' as const, holdingTeamId: 'team2' as const }],
        usedDatasetIds: [],
        selectedDatasetId: null,
        categoryBoxIndex: null,
        categoryRevealEndsAt: null,
        phase: 'ACTION' as const,
        prepEndsAt: null,
        assignments: [],
        revealSlots: [],
        blackoutActive: true,
        blackoutEndAt: 20000,
        lastBlackoutTeamId: 'team3' as const,
      },
    };
    // No exception for team3, which cut the lights: its clock would show the secret time cut
    expect(shouldMaskPlayClockForBlackout(round, 10000)).toBe(true);
    expect(shouldMaskPlayClockForBlackout(round, 25000)).toBe(false);
  });

  it('initializes Game 4 Part 2 safely for team1-team4 and keeps STATE_SYNC < 3KB', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TRIVIA_MURDER';
    state.round.lastMan = createInitialLastManState(state.teams);
    // Simulate a partial/corrupted teamStates missing team2
    delete (state.round.lastMan.teamStates as Record<string, unknown>).team2;

    const p2Q = state.lastManPart2Questions![0];
    const p2State = startGame4Part2Escape(state, p2Q, 5000, () => 0);

    expect(p2State.round.lastMan!.teamStates.team2).toBeDefined();
    expect(p2State.round.lastMan!.teamStates.team2.step).toBe(2);
    expect(p2State.round.lastMan!.part2StartSteps?.team2).toBe(2);
    expect(p2State.round.lastMan!.part2HiddenStatementByTeam?.team2).toBeDefined();

    const compact = stripStaticDataForSync(p2State);
    const jsonSize = new TextEncoder().encode(JSON.stringify(compact)).length;
    expect(jsonSize).toBeLessThan(3072);

    const hydrated = rehydrateStateFromLocal(compact, p2State);
    expect(hydrated.round.lastMan!.teamStates.team2).toBeDefined();
    expect(hydrated.round.lastMan!.part2HiddenStatementByTeam?.team2).toBeDefined();
  });

  it('preserves Game 3 -> Game 4 2-heart curse carryover across Hub and STATE_SYNC', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.teams.team3.toyFactoryCurse = true;

    const hubState = finishMainGameToLobby(state, 'QUIXORT');
    expect(hubState.teams.team3.toyFactoryCurse).toBe(true);

    const compact = stripStaticDataForSync(hubState);
    const hydrated = rehydrateStateFromLocal(compact, hubState);
    expect(hydrated.teams.team3.toyFactoryCurse).toBe(true);

    const lms = createInitialLastManState(hydrated.teams);
    expect(lms.teamStates.team3.hearts).toBe(2);
    expect(lms.teamStates.team1.hearts).toBe(3);
  });

  it('deducts secret -10s on Game 3 Clock Blackout clamped >= 60s remaining', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'QUIXORT';
    state.round.status = 'ACTIVE';
    state.round.isTimerRunning = true;
    state.round.durationSeconds = 120;
    state.round.timerStartedAt = 10000;
    state.round.timerEndAt = 10000 + 95000; // 95s left at now=10000
    state.round.toyFactory = {
      roundIndex: 1,
      pairings: [{ sortingTeamId: 'team1', holdingTeamId: 'team2' }],
      usedDatasetIds: [],
      selectedDatasetId: null,
      categoryBoxIndex: null,
      categoryRevealEndsAt: null,
      phase: 'ACTION',
      prepEndsAt: null,
      assignments: [],
      blackoutUsedByTeams: [],
      blackoutEndAt: null,
      lastBlackoutTeamId: null,
      revealSlots: [],
      mysterySpotlightActive: false,
    };

    const ok = applyToyFactoryBlackout(state, 'team3', 10000);
    expect(ok).toBe(true);
    expect(state.round.timerEndAt).toBe(10000 + 85000);
    expect(state.round.toyFactory.lastBlackoutTeamId).toBe('team3');

    // Clamp at 60s remaining when 64s left
    state.round.timerEndAt = 35000 + 64000;
    const ok2 = applyToyFactoryBlackout(state, 'team4', 35000);
    expect(ok2).toBe(true);
    expect(state.round.timerEndAt).toBe(35000 + 60000);
  });

  it('rejects late Game 4 submissions on Host once countdown has expired', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TRIVIA_MURDER';
    state.round.status = 'ACTIVE';
    state.round.isTimerRunning = true;
    state.round.timerStartedAt = 1000;
    state.round.timerEndAt = 10000;
    state.round.lastMan = createInitialLastManState(state.teams);
    state.round.lastMan.phase = 'PART1_MINIGAME';
    state.round.lastMan.activeMinigame = 'SPLIT_OR_STEAL';
    state.round.lastMan.teamStates.team1.inKillingFloor = true;

    const lateMinigame = applyPlayerAction(
      state,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'SPLIT_STEAL', choice: 'STEAL' },
        clientTimestamp: 10500,
        actionId: 'act-late-1',
        roundId: getCanonicalRoundId(state),
      },
      10500
    );
    expect(lateMinigame.status).toBe('REJECTED');
    expect(lateMinigame.reason).toBe('ROUND_TIMER_EXPIRED');

    state.round.lastMan.phase = 'PART2_QUESTION';
    const latePart2 = applyPlayerAction(
      state,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team1',
        payload: { value: '0,1' },
        clientTimestamp: 10500,
        actionId: 'act-late-2',
        roundId: getCanonicalRoundId(state),
      },
      10500
    );
    expect(latePart2.status).toBe('REJECTED');
    expect(latePart2.reason).toBe('ROUND_TIMER_EXPIRED');
  });
});
