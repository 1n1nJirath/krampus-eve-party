import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESETS, INITIAL_GAME_STATE } from '../data/initialData';
import {
  areAllActiveTeamsSubmitted,
  getDisplayTeamLabel,
  scoreGame13ChairAssignment,
  setExclusiveTeamOnChair,
  setTeamOnChairWithLimit,
  shouldShowQuestionOnPlayerScreen,
} from '../logic/adminFlowLogic';
import {
  applyChronoWheelSpinToState,
  getChronoSub2PhaseSequence,
  getInitialContinuingSub2Phase,
  settleChronoWheelSpinToState,
  shouldSpinChronoEventBeforeQuestion,
} from '../logic/chronoLogic';
import { applyPlayerAction, stripStaticDataForSync } from '../logic/syncLogic';

describe('Suite: Overhaul Mechanics, Anonymization, Profile Lock & Low-Egress', () => {
  it('blocks REGISTER_TEAM once isProfileLocked is true', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.isProfileLocked = true;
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
    expect(tj1.durationSeconds).toBe(60);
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

    expect(getDisplayTeamLabel(state.teams.team2)).toBe('Team 2');
  });

  it('handles DROP_AND_REPLACE secondaryWedgeIndex, ARROW_TROLL lockedArrowDeg, and event timing', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TIMEJINX';
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state.round.chronoPhase = 'SPIN_WHEEL';
    state.round.chronoSpinOrder = ['team1', 'team2', 'team3', 'team4'];
    state.round.chronoSpinIndex = 0;
    state.round.chronoForcedGachaEffect = 'DROP_AND_REPLACE';

    const spin1 = applyChronoWheelSpinToState(state, 'team1', 1000, {
      forcedWedgeIndex: 2,
      deferSettle: true,
    });
    expect(spin1.ok).toBe(true);
    expect(spin1.spinResult?.secondaryWedgeIndex).toBeDefined();
    expect(spin1.spinResult?.secondaryWedgeIndex).not.toBe(2);
    expect(state.round.chronoUsedAnimations).toContain('DROP_AND_REPLACE');

    settleChronoWheelSpinToState(state, 2000);
    expect(state.round.chronoSpunWedges?.team1).toBe(spin1.spinResult?.secondaryWedgeIndex);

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
});
