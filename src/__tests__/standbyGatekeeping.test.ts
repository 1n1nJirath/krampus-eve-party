import { describe, expect, it } from 'vitest';
import {
  buildToyFactoryPairings,
  createInitialLastManState,
  DEFAULT_PRESETS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import {
  applyOfflineChairRewardsToState,
  canRevealCurrentRound,
  clearSingleChair,
  closeLeaderboardOverlay,
  closeLeaderboardToMansionMap,
  computeTeamRoundCoinDelta,
  deriveLiveScreenPhase,
  expireRoundTimerState,
  extendRoundTimerState,
  finishMainGameToLobby,
  getAnswerOutcomeFeedbackStyle,
  getNextChronoPreset,
  getNextGame1SubRound,
  getNormalizedChairAssignments,
  getOnAirMirrorLabel,
  openLeaderboardOverlay,
  pauseRoundTimerState,
  pushHostUndoSnapshot,
  resumeRoundTimerState,
  scoreGame13ChairAssignment,
  scoreGame23ChairAssignment,
  shouldShowQuestionOnPlayerScreen,
  stageToAdminTab,
  toggleIntermissionWithTimerPause,
  toggleRulesOverlayWithTimerPause,
  toggleTeamOnChair,
} from '../logic/adminFlowLogic';
import { applyPlayerAction } from '../logic/syncLogic';
import { applyToyDatasetSelection } from '../logic/toyFactoryLogic';
import { stripStaticDataForSync } from '../logic/syncLogic';
import { getPhaseBriefingKey } from '../components/PhaseBriefingModal';
import { resolveInitialGame4RuleSlide } from '../components/Game4RulesOverlay';

describe('Suite 7: Admin Flow & Strict Standby Gatekeeping', () => {
  it('stageToAdminTab maps all 7 GameStage values to the 6 broadcast deck tabs', () => {
    expect(stageToAdminTab('LOBBY')).toBe('LOBBY');
    expect(stageToAdminTab('WORLD_MAP')).toBe('LOBBY');
    expect(stageToAdminTab('POLL_MINE')).toBe('GAME1');
    expect(stageToAdminTab('TIMEJINX')).toBe('GAME2');
    expect(stageToAdminTab('QUIXORT')).toBe('GAME3');
    expect(stageToAdminTab('TRIVIA_MURDER')).toBe('GAME4');
    expect(stageToAdminTab('FINALE')).toBe('FINALE');
  });

  it('deriveLiveScreenPhase resolves BRIEFING, STANDBY, LIVE, LOCKED, and REVEALED across all games', () => {
    const baseRound = structuredClone(INITIAL_GAME_STATE.round);
    baseRound.gameStage = 'POLL_MINE';
    baseRound.status = 'IDLE';
    baseRound.briefingOpen = true;
    expect(deriveLiveScreenPhase(baseRound)).toBe('BRIEFING');

    baseRound.briefingOpen = false;
    expect(deriveLiveScreenPhase(baseRound)).toBe('STANDBY');

    baseRound.status = 'ACTIVE';
    expect(deriveLiveScreenPhase(baseRound)).toBe('LIVE');

    baseRound.status = 'LOCKED';
    expect(deriveLiveScreenPhase(baseRound)).toBe('LOCKED');

    baseRound.status = 'REVEALED';
    expect(deriveLiveScreenPhase(baseRound)).toBe('REVEALED');

    // Game 3 Toy Factory states
    const g3Round = structuredClone(INITIAL_GAME_STATE.round);
    g3Round.gameStage = 'QUIXORT';
    g3Round.briefingOpen = false;
    g3Round.status = 'IDLE';
    g3Round.toyFactory = {
      roundIndex: 1,
      pairings: buildToyFactoryPairings(['team1', 'team2', 'team3', 'team4']),
      usedDatasetIds: [],
      selectedDatasetId: null,
      phase: 'TOPIC_SELECT',
      prepEndsAt: null,
      assignments: [],
      blackoutUsedByTeams: [],
      blackoutEndAt: null,
      lastBlackoutTeamId: null,
      revealSlots: [],
    };
    expect(deriveLiveScreenPhase(g3Round)).toBe('STANDBY');

    g3Round.status = 'ACTIVE';
    expect(deriveLiveScreenPhase(g3Round)).toBe('LIVE');

    g3Round.toyFactory.phase = 'REVEAL_JUDGE';
    g3Round.rewardsApplied = false;
    expect(deriveLiveScreenPhase(g3Round)).toBe('LOCKED');
    g3Round.rewardsApplied = true;
    expect(deriveLiveScreenPhase(g3Round)).toBe('REVEALED');

    // Game 4 Last Man Standing states
    const g4Round = structuredClone(INITIAL_GAME_STATE.round);
    g4Round.gameStage = 'TRIVIA_MURDER';
    g4Round.briefingOpen = false;
    g4Round.lastMan = createInitialLastManState(INITIAL_GAME_STATE.teams);
    g4Round.lastMan.phase = 'KRAMPUS_TWIST';
    expect(deriveLiveScreenPhase(g4Round)).toBe('STANDBY');

    g4Round.lastMan.phase = 'PART1_TRIVIA';
    g4Round.status = 'IDLE';
    expect(deriveLiveScreenPhase(g4Round)).toBe('STANDBY');

    g4Round.status = 'ACTIVE';
    expect(deriveLiveScreenPhase(g4Round)).toBe('LIVE');

    g4Round.lastMan.phase = 'PART2_CLUE';
    expect(deriveLiveScreenPhase(g4Round)).toBe('STANDBY');

    g4Round.lastMan.phase = 'PART2_QUESTION';
    g4Round.status = 'ACTIVE';
    expect(deriveLiveScreenPhase(g4Round)).toBe('LIVE');

    g4Round.lastMan.phase = 'CHAMPION';
    expect(deriveLiveScreenPhase(g4Round)).toBe('REVEALED');
  });

  it('getNextGame1SubRound and getNextChronoPreset step cleanly through rounds and return null at end', () => {
    expect(getNextGame1SubRound('SUB1_SURVIVAL')).toBe('SUB2_SNAKE_DRAFT');
    expect(getNextGame1SubRound('SUB2_SNAKE_DRAFT')).toBe('SUB3_POLARITY');
    expect(getNextGame1SubRound('SUB3_POLARITY')).toBeNull();

    expect(getNextChronoPreset(DEFAULT_PRESETS, 'tj-1')?.id).toBe('tj-2');
    expect(getNextChronoPreset(DEFAULT_PRESETS, 'tj-3')?.id).toBe('tj-4');
    expect(getNextChronoPreset(DEFAULT_PRESETS, 'tj-8')?.id).toBe('tj-9');
    expect(getNextChronoPreset(DEFAULT_PRESETS, 'tj-9')).toBeNull();
  });

  it('canRevealCurrentRound enforces Standby, all-submitted/timer-expired, and Lock rules', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TIMEJINX';
    state.round.durationSeconds = 30;
    state.round.status = 'IDLE';
    expect(canRevealCurrentRound(state, 5000).allowed).toBe(false);

    // Active with timer running and only 1 submission -> blocked
    state.round.status = 'ACTIVE';
    state.round.timerStartedAt = 1000;
    state.submissions.team1 = {
      teamId: 'team1',
      value: 2020,
      submittedAt: 2000,
      elapsedMs: 1000,
      locked: true,
    };
    const earlyCheck = canRevealCurrentRound(state, 5000);
    expect(earlyCheck.allowed).toBe(false);
    expect(earlyCheck.submittedCount).toBe(1);
    expect(earlyCheck.activeTeamCount).toBe(4);

    // Timer expired -> allowed
    expect(canRevealCurrentRound(state, 31000).allowed).toBe(true);

    // Locked by Host -> allowed immediately
    state.round.status = 'LOCKED';
    expect(canRevealCurrentRound(state, 5000).allowed).toBe(true);

    // All 4 active teams submitted -> allowed even with time remaining
    state.round.status = 'ACTIVE';
    for (const tid of ['team2', 'team3', 'team4'] as const) {
      state.submissions[tid] = {
        teamId: tid,
        value: 2021,
        submittedAt: 3000,
        elapsedMs: 2000,
        locked: true,
      };
    }
    expect(canRevealCurrentRound(state, 5000).allowed).toBe(true);
  });

  it('applyToyDatasetSelection enforces Standby gatekeeping (rejects IDLE, accepts ACTIVE)', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'QUIXORT';
    state.round.status = 'IDLE';
    state.round.toyFactory = {
      roundIndex: 1,
      pairings: [{ sortingTeamId: 'team1', holdingTeamId: 'team2' }],
      usedDatasetIds: [],
      selectedDatasetId: null,
      phase: 'TOPIC_SELECT',
      prepEndsAt: null,
      assignments: [],
      blackoutUsedByTeams: [],
      blackoutEndAt: null,
      lastBlackoutTeamId: null,
      revealSlots: [],
    };

    // Blocked in STANDBY (IDLE)
    expect(applyToyDatasetSelection(state, 'team1', 'tf-1', 2000)).toBe(false);
    expect(state.round.toyFactory.phase).toBe('TOPIC_SELECT');

    // Allowed once Host unlocks round (ACTIVE) -> transitions to Blind Box Reveal (TOPIC_REVEAL)
    state.round.status = 'ACTIVE';
    expect(applyToyDatasetSelection(state, 'team1', 'tf-1', 2000)).toBe(true);
    expect(state.round.toyFactory.phase).toBe('TOPIC_REVEAL');
  });

  it('shouldShowQuestionOnPlayerScreen hides questions on LOBBY, WORLD_MAP, STANDBY, and Game 2.2 pre-question phases', () => {
    const r = structuredClone(INITIAL_GAME_STATE.round);
    r.gameStage = 'LOBBY';
    r.status = 'ACTIVE';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(false);

    r.gameStage = 'WORLD_MAP';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(false);

    r.gameStage = 'POLL_MINE';
    r.status = 'IDLE';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(false);

    r.status = 'ACTIVE';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(true);

    // Game 2.2 hides question during SPIN_WHEEL, GAME2_2_EVENT, and GAME2_2_TACTICAL_ALLOCATE
    r.gameStage = 'TIMEJINX';
    r.chronoSubRound = 'CHRONO_SUB2_TRAP';
    r.chronoPhase = 'SPIN_WHEEL';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(false);
    r.chronoPhase = 'GAME2_2_EVENT';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(false);
    r.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(false);
    r.chronoPhase = 'YEAR_GUESS';
    r.status = 'ACTIVE';
    expect(shouldShowQuestionOnPlayerScreen(r)).toBe(true);
  });

  it('getAnswerOutcomeFeedbackStyle & computeTeamRoundCoinDelta return emerald (>0), rose (<0), or slate (0) feedback', () => {
    const pos = getAnswerOutcomeFeedbackStyle(300);
    expect(pos.outcome).toBe('POSITIVE');
    expect(pos.badgeText).toBe('✅ +300 ฿');
    expect(pos.containerClass).toContain('border-emerald-500');

    const neg = getAnswerOutcomeFeedbackStyle(-200);
    expect(neg.outcome).toBe('NEGATIVE');
    expect(neg.badgeText).toBe('❌ -200 ฿');
    expect(neg.containerClass).toContain('border-rose-500');

    const zero = getAnswerOutcomeFeedbackStyle(0);
    expect(zero.outcome).toBe('NEUTRAL');
    expect(zero.badgeText).toBe('➖ 0 ฿');
    expect(zero.containerClass).toContain('border-slate-500');

    const s = structuredClone(INITIAL_GAME_STATE);
    s.round.gameStage = 'TIMEJINX';
    s.round.chronoSubRound = 'CHRONO_SUB1_CLASSIC';
    s.round.targetYear = 2000;
    s.submissions.team1 = { teamId: 'team1', value: 2000, submittedAt: 1, elapsedMs: 1, locked: true };
    s.submissions.team2 = { teamId: 'team2', value: 2002, submittedAt: 1, elapsedMs: 1, locked: true };
    s.submissions.team3 = { teamId: 'team3', value: 2008, submittedAt: 1, elapsedMs: 1, locked: true };
    expect(computeTeamRoundCoinDelta(s, 'team1')).toBe(600);
    expect(computeTeamRoundCoinDelta(s, 'team2')).toBe(300);
    expect(computeTeamRoundCoinDelta(s, 'team3')).toBe(-300);
  });

  it('closeLeaderboardToMansionMap closes leaderboard overlay and transitions to WORLD_MAP', () => {
    const s = structuredClone(INITIAL_GAME_STATE);
    s.showLeaderboardOverlay = true;
    s.round.gameStage = 'LOBBY';
    const next = closeLeaderboardToMansionMap(s);
    expect(next.showLeaderboardOverlay).toBe(false);
    expect(next.round.gameStage).toBe('WORLD_MAP');
    expect(next.round.status).toBe('IDLE');
  });

  it('Context-aware Leaderboard Return Navigation restores previousPhase mid-game vs routes to WORLD_MAP at end-of-game', () => {
    // 1. Mid-Game Leaderboard Open -> Close returns directly to active phase without resetting round
    const mid = structuredClone(INITIAL_GAME_STATE);
    mid.round.gameStage = 'TIMEJINX';
    mid.round.status = 'ACTIVE';
    mid.round.questionText = 'Mid-game active question';
    mid.round.timerEndAt = 99000;

    const openedMid = openLeaderboardOverlay(mid);
    expect(openedMid.showLeaderboardOverlay).toBe(true);
    expect(openedMid.leaderboardReturnPhase).toBe('TIMEJINX');
    expect(openedMid.isEndOfGameLeaderboard).toBe(false);

    const closedMid = closeLeaderboardOverlay(openedMid);
    expect(closedMid.showLeaderboardOverlay).toBe(false);
    expect(closedMid.round.gameStage).toBe('TIMEJINX');
    expect(closedMid.round.status).toBe('ACTIVE');
    expect(closedMid.round.questionText).toBe('Mid-game active question');
    expect(closedMid.round.timerEndAt).toBe(99000);
    expect(closedMid.leaderboardReturnPhase).toBeNull();

    // 2. End-of-Game Leaderboard -> Close routes to Staircase / Mansion Map Hub (WORLD_MAP)
    const finished = finishMainGameToLobby(mid, 'TIMEJINX');
    expect(finished.showLeaderboardOverlay).toBe(true);
    expect(finished.isEndOfGameLeaderboard).toBe(true);
    expect(finished.leaderboardReturnPhase).toBeNull();

    const closedEnd = closeLeaderboardOverlay(finished);
    expect(closedEnd.showLeaderboardOverlay).toBe(false);
    expect(closedEnd.isEndOfGameLeaderboard).toBe(false);
    expect(closedEnd.round.gameStage).toBe('WORLD_MAP');
  });

  it('scoreGame13ChairAssignment, scoreGame23ChairAssignment, and applyOfflineChairRewardsToState calculate chair matrix rewards accurately', () => {
    const s1 = structuredClone(INITIAL_GAME_STATE);
    s1.round.gameStage = 'POLL_MINE';
    s1.round.eightDoorsSubRound = 'SUB3_POLARITY';
    s1.round.choiceCount = 8;
    // Let A = rank #1, H = rank #8, B..G = rank #2..#7
    s1.round.choices = s1.round.choices.map((c, idx) => ({
      ...c,
      rank: idx + 1,
    }));
    // team1 sits on A (#1) -> +300
    // team2 sits on both A (#1) & H (#8) -> +700
    // team3 sits on C (#3) -> 0
    s1.round.offlineChairAssignments = {
      A: 'team1',
      C: 'team3',
    };
    expect(scoreGame13ChairAssignment(s1.round, 'team1').delta).toBe(300);
    expect(scoreGame13ChairAssignment(s1.round, 'team3').delta).toBe(0);
    expect(scoreGame13ChairAssignment(s1.round, 'team4').delta).toBe(0);

    s1.round.offlineChairAssignments = { A: 'team2', H: 'team2' };
    expect(scoreGame13ChairAssignment(s1.round, 'team2').delta).toBe(700);

    // Game 2.3 (10 chairs: 2012..2021, targetYear = 2016)
    const s2 = structuredClone(INITIAL_GAME_STATE);
    s2.round.gameStage = 'TIMEJINX';
    s2.round.chronoSubRound = 'CHRONO_SUB3_FAST_FINGER';
    s2.round.yearMin = 2012;
    s2.round.yearMax = 2021;
    s2.round.targetYear = 2016;
    s2.round.offlineChairAssignments = {
      '2016': 'team1', // exact -> +1000
      '2018': 'team2', // diff 2 -> +400
      '2012': 'team3', // diff 4 -> -400
    };
    s2.round.chairAbsent = ['team4'];
    expect(scoreGame23ChairAssignment(s2.round, 'team1').delta).toBe(1000);
    expect(scoreGame23ChairAssignment(s2.round, 'team2').delta).toBe(400);
    expect(scoreGame23ChairAssignment(s2.round, 'team3').delta).toBe(-400);
    expect(scoreGame23ChairAssignment(s2.round, 'team4').delta).toBe(0);

    const applied = applyOfflineChairRewardsToState(s2, 5000);
    expect(applied.nextState.teams.team1.coins).toBe(3000);
    expect(applied.nextState.teams.team2.coins).toBe(2400);
    expect(applied.nextState.teams.team3.coins).toBe(1600);
    expect(applied.nextState.round.status).toBe('REVEALED');
  });

  it('Game 1.3 (Polarity) supports multi-team chairAssignments across ACTIVE and REVEALED phases, double-award guard, and allowReaward override', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'POLL_MINE';
    state.round.eightDoorsSubRound = 'SUB3_POLARITY';
    state.round.choiceCount = 8;
    state.round.status = 'REVEALED'; // Host already clicked Step 3 (Reveal) before assigning chairs!
    state.round.rewardsApplied = true;
    state.round.offlineChairsAwarded = false;
    state.round.choices = state.round.choices.slice(0, 8).map((c, idx) => ({
      ...c,
      rank: idx + 1, // Chair 0 ('A') = #1 Most Popular, Chair 7 ('H') = #8 Least Popular
    }));

    // Toggle teams onto chairs while already in REVEALED phase:
    // Chair 0 (#1): shared by team1 AND team2
    // Chair 7 (#8): occupied by team2 (so team2 hits BOTH #1 and #8 -> +700!)
    // Chair 3 (#4): occupied by team3 (-> 0)
    // team4 occupies 0 chairs (-> 0)
    let chairs = toggleTeamOnChair(undefined, 0, 'team1');
    chairs = toggleTeamOnChair(chairs, 0, 'team2');
    chairs = toggleTeamOnChair(chairs, 7, 'team2');
    chairs = toggleTeamOnChair(chairs, 3, 'team3');
    state.round.chairAssignments = chairs;

    expect(getNormalizedChairAssignments(state.round)).toEqual({
      0: ['team1', 'team2'],
      7: ['team2'],
      3: ['team3'],
    });

    expect(scoreGame13ChairAssignment(state.round, 'team1')).toMatchObject({ delta: 300, chairs: ['A'], chairCount: 1 });
    expect(scoreGame13ChairAssignment(state.round, 'team2')).toMatchObject({ delta: 700, chairs: ['A', 'H'], chairCount: 2 });
    expect(scoreGame13ChairAssignment(state.round, 'team3')).toMatchObject({ delta: 0, chairs: ['D'], chairCount: 1 });
    expect(scoreGame13ChairAssignment(state.round, 'team4')).toMatchObject({ delta: 0, chairs: [], chairCount: 0 });

    // First Calculate & Award succeeds even though round.status === 'REVEALED' and rewardsApplied === true
    const firstAward = applyOfflineChairRewardsToState(state, 6000);
    expect(firstAward.entries).toHaveLength(4);
    expect(firstAward.nextState.round.offlineChairsAwarded).toBe(true);
    expect(firstAward.nextState.teams.team1.coins).toBe(2300);
    expect(firstAward.nextState.teams.team2.coins).toBe(2700);
    expect(firstAward.nextState.teams.team3.coins).toBe(2000);
    expect(firstAward.nextState.teams.team4.coins).toBe(2000);
    expect(computeTeamRoundCoinDelta(firstAward.nextState, 'team2')).toBe(700);

    // Accidental second click without allowReaward is blocked (no double-awarding)
    const duplicateClick = applyOfflineChairRewardsToState(firstAward.nextState, 6500);
    expect(duplicateClick.entries).toHaveLength(0);
    expect(duplicateClick.nextState.teams.team2.coins).toBe(2700);

    // Host clicks "แก้ไขและคำนวณใหม่": removes team2 from Chair 0, clears Chair 3, puts team4 on Chair 7 (#8)
    const editedState = structuredClone(firstAward.nextState);
    let updatedChairs = toggleTeamOnChair(editedState.round.chairAssignments, 0, 'team2'); // unselect team2 from Chair 0
    updatedChairs = clearSingleChair(updatedChairs, 3);
    updatedChairs = toggleTeamOnChair(updatedChairs, 7, 'team4'); // team4 shares Chair 7 (#8) -> +300
    editedState.round.chairAssignments = updatedChairs;

    const reawarded = applyOfflineChairRewardsToState(editedState, 7000, { allowReaward: true });
    expect(reawarded.entries).toHaveLength(4);
    // team1 still on #1 -> 2000 + 300 = 2300
    // team2 now only on #8 (reverted +700, applied +300) -> 2000 + 300 = 2300
    // team3 -> 2000
    // team4 now on #8 -> 2000 + 300 = 2300
    expect(reawarded.nextState.teams.team1.coins).toBe(2300);
    expect(reawarded.nextState.teams.team2.coins).toBe(2300);
    expect(reawarded.nextState.teams.team3.coins).toBe(2000);
    expect(reawarded.nextState.teams.team4.coins).toBe(2300);
  });

  it('preserves WORLD_MAP introStep across closeLeaderboardOverlay & STATE_SYNC (<3KB) and maps Game 1-4 rule slides', () => {
    const baseState = structuredClone(INITIAL_GAME_STATE);
    baseState.round.gameStage = 'WORLD_MAP';
    baseState.round.introStep = 'MANSION';

    const compactMansion = stripStaticDataForSync(baseState);
    expect(compactMansion.round.introStep).toBe('MANSION');
    expect(new TextEncoder().encode(JSON.stringify(compactMansion)).length).toBeLessThan(3072);

    const hallState = closeLeaderboardOverlay({
      ...baseState,
      isEndOfGameLeaderboard: true,
    });
    expect(hallState.round.gameStage).toBe('WORLD_MAP');
    expect(hallState.round.introStep).toBe('HALL');

    const g1Round = structuredClone(INITIAL_GAME_STATE.round);
    g1Round.gameStage = 'POLL_MINE';
    g1Round.game1SubRound = 'SUB3_POLARITY';
    expect(getPhaseBriefingKey(g1Round)).toBe('POLL_MINE:SUB3_POLARITY');

    const g3Round = structuredClone(INITIAL_GAME_STATE.round);
    g3Round.gameStage = 'QUIXORT';
    expect(getPhaseBriefingKey(g3Round)).toBe('QUIXORT:MAIN');

    const g4Round = structuredClone(INITIAL_GAME_STATE.round);
    g4Round.gameStage = 'TRIVIA_MURDER';
    g4Round.lastMan = createInitialLastManState(INITIAL_GAME_STATE.teams);
    expect(resolveInitialGame4RuleSlide(g4Round)).toBe(0);
    g4Round.lastMan.phase = 'PART1_MINIGAME';
    g4Round.lastMan.activeMinigame = 'AMIDAKUJI';
    expect(resolveInitialGame4RuleSlide(g4Round)).toBe(3);
    g4Round.lastMan.activeMinigame = 'SPLIT_OR_STEAL';
    expect(resolveInitialGame4RuleSlide(g4Round)).toBe(4);
    g4Round.lastMan.activeMinigame = 'DARE_VOTE';
    expect(resolveInitialGame4RuleSlide(g4Round)).toBe(5);
    g4Round.lastMan.phase = 'PART2_QUESTION';
    expect(resolveInitialGame4RuleSlide(g4Round)).toBe(6);
  });

  it('supports Host Undo stack (max 8), emergency timer controls, non-destructive Rules/Intermission pause, ON AIR mirror, and PLAYER_HEARTBEAT', () => {
    // 1. Host Undo circular stack capped at 8
    let stack: typeof INITIAL_GAME_STATE[] = [];
    for (let i = 1; i <= 10; i++) {
      const snap = structuredClone(INITIAL_GAME_STATE);
      snap.stateVersion = i;
      stack = pushHostUndoSnapshot(stack, snap, 8);
    }
    expect(stack).toHaveLength(8);
    expect(stack[0].stateVersion).toBe(3);
    expect(stack[7].stateVersion).toBe(10);

    // 2. Emergency timer pause / +15s / resume / expire
    let activeRound = structuredClone(INITIAL_GAME_STATE.round);
    activeRound.gameStage = 'POLL_MINE';
    activeRound.status = 'ACTIVE';
    activeRound.isTimerRunning = true;
    activeRound.durationSeconds = 30;
    activeRound.timerStartedAt = 10000;
    activeRound.timerEndAt = 40000;
    activeRound.timerRemainingMs = 30000;

    expect(getOnAirMirrorLabel(activeRound)).toBe('📺 ON AIR: ห้อง 1 · ข้อ 1 (1.1)');

    activeRound = extendRoundTimerState(activeRound, 15, 20000);
    expect(activeRound.timerEndAt).toBe(55000);

    // 3. Non-destructive Rules overlay pauses timer & resumes on close
    activeRound = toggleRulesOverlayWithTimerPause(activeRound, 25000);
    expect(activeRound.briefingOpen).toBe(true);
    expect(activeRound.isTimerRunning).toBe(false);
    expect(activeRound.timerRemainingMs).toBe(30000);
    expect(getOnAirMirrorLabel(activeRound)).toBe('📖 ON AIR: สไลด์กติกา');

    activeRound = toggleRulesOverlayWithTimerPause(activeRound, 35000);
    expect(activeRound.briefingOpen).toBe(false);
    expect(activeRound.isTimerRunning).toBe(true);
    expect(activeRound.timerEndAt).toBe(65000);

    // 4. Non-destructive Intermission pauses timer & resumes on close
    activeRound = toggleIntermissionWithTimerPause(activeRound, 40000);
    expect(activeRound.isIntermission).toBe(true);
    expect(activeRound.isTimerRunning).toBe(false);
    expect(activeRound.timerRemainingMs).toBe(25000);
    expect(getOnAirMirrorLabel(activeRound)).toBe('☕ ON AIR: พักเบรก');

    activeRound = toggleIntermissionWithTimerPause(activeRound, 50000);
    expect(activeRound.isIntermission).toBe(false);
    expect(activeRound.isTimerRunning).toBe(true);
    expect(activeRound.timerEndAt).toBe(75000);

    // Pause / Resume / Expire directly
    activeRound = pauseRoundTimerState(activeRound, 55000);
    expect(activeRound.isTimerRunning).toBe(false);
    expect(activeRound.timerRemainingMs).toBe(20000);
    activeRound = resumeRoundTimerState(activeRound, 60000);
    expect(activeRound.isTimerRunning).toBe(true);
    expect(activeRound.timerEndAt).toBe(80000);
    activeRound = expireRoundTimerState(activeRound);
    expect(activeRound.status).toBe('LOCKED');
    expect(activeRound.timerRemainingMs).toBe(0);

    // 5. PLAYER_HEARTBEAT validates token without mutating game state
    const hbState = structuredClone(INITIAL_GAME_STATE);
    const token = hbState.teamSessionTokens?.team1;
    const hbRes = applyPlayerAction(
      hbState,
      {
        type: 'PLAYER_HEARTBEAT',
        teamId: 'team1',
        payload: {},
        clientTimestamp: 1000,
        actionId: 'hb-1',
        teamToken: token,
      },
      1000
    );
    expect(hbRes.status).toBe('APPLIED');
  });
});
