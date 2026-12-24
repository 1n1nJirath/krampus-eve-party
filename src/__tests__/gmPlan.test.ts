import { describe, expect, it } from 'vitest';
import { createRoundFromPreset, INITIAL_GAME_STATE } from '../data/initialData';
import {
  applyPlannedMinigame,
  canPlayMinigame,
  EMPTY_GM_PLAN,
  getPlannedEvent,
  getPlannedRoundPatch,
  GmPlan,
  withPlannedWheelStyle,
} from '../logic/gmPlan';
import { applyPresetEditToRound, normalizeEditedPreset } from '../logic/presetEdit';
import { getQuestionsForMode } from '../logic/questionModeLogic';
import {
  applyPlayerAction,
  sanitizeRemotePlayerEvent,
  stripStaticDataForSync,
} from '../logic/syncLogic';
import { createInitialLastManState } from '../data/initialData';
import { KrampusGameState, PlayerActionEvent } from '../types/game';

const plan = (patch: Partial<GmPlan>): GmPlan => ({ ...EMPTY_GM_PLAN, ...patch });
const presets = getQuestionsForMode('live').presets;

function wheelState(): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.teamSessionTokens = undefined;
  state.round = {
    ...createRoundFromPreset(presets.find((p) => p.id === 'tj-4')!),
    chronoPhase: 'SPIN_WHEEL',
    wheelActiveTeamId: 'team2',
    wheelSpinUnlocked: true,
    chronoSpinOrder: ['team2', 'team1', 'team3', 'team4'],
    chronoSpinIndex: 0,
  };
  return state;
}

const spin = (payload: Record<string, unknown> = {}): PlayerActionEvent => ({
  type: 'SPIN_WHEEL',
  teamId: 'team2',
  payload,
  clientTimestamp: 1,
  actionId: 'a1',
  roundId: '',
});

describe('what the GM set ahead', () => {
  it('gives a gang the wheel style chosen for it, and leaves other gangs alone', () => {
    const p = plan({ wheelStyle: { 'tj-4:team2': 'GLITCH' } });
    const state = wheelState();
    const event = withPlannedWheelStyle(spin(), 'demo-tj-4', p);
    const res = applyPlayerAction(state, event, 1000);
    expect(res.nextState.round.chronoLastSpin?.gachaEffect).toBe('GLITCH');
    expect(withPlannedWheelStyle({ ...spin(), teamId: 'team1' }, 'tj-4', p).payload).toEqual({});
    expect(withPlannedWheelStyle(spin(), 'tj-5', p).payload).toEqual({});
  });

  it('never lets a phone or the projector pick the style', () => {
    const state = wheelState();
    expect(sanitizeRemotePlayerEvent(spin({ forcedEffect: 'GLITCH' }), state)?.payload).toEqual({});
  });

  it('is not part of what goes to the screens before the wheel turns', () => {
    const state = wheelState();
    state.round.chronoForcedGachaEffect = 'GLITCH';
    expect(JSON.stringify(stripStaticDataForSync(state))).not.toContain('GLITCH');
  });

  it('uses the planned event only when some gang would feel it', () => {
    const state = wheelState();
    const p = plan({ events: { 'tj-4': 'HOARDER_TAX' } });
    expect(getPlannedEvent(state, p)).toBeUndefined();
    state.round.chronoQuotas = { team1: 9 };
    expect(getPlannedEvent(state, p)).toBe('HOARDER_TAX');
    state.round.presetId = 'demo-tj-4';
    expect(getPlannedEvent(state, p)).toBe('HOARDER_TAX');
    state.round.chronoUsedEvents = ['HOARDER_TAX'];
    expect(getPlannedEvent(state, p)).toBeUndefined();
  });

  it('plays the planned minigame only if it fits the gangs on the floor', () => {
    expect(canPlayMinigame('DARE_VOTE', 1, [])).toBe(true);
    expect(canPlayMinigame('DARE_VOTE', 1, ['DARE_VOTE'])).toBe(false);
    expect(canPlayMinigame('SPLIT_OR_STEAL', 1, [])).toBe(false);
    expect(canPlayMinigame('POISONED_WINE', 4, [])).toBe(false);

    const state = structuredClone(INITIAL_GAME_STATE);
    const lms = createInitialLastManState(state.teams);
    lms.activeMinigame = 'DEATH_DICE';
    lms.teamStates.team1.inKillingFloor = true;
    state.round.lastMan = lms;
    const p = plan({ minigames: { [lms.part1Round]: 'AMIDAKUJI' } });
    expect(applyPlannedMinigame(state, p).round.lastMan?.activeMinigame).toBe('AMIDAKUJI');
    lms.usedMinigames = ['AMIDAKUJI'];
    expect(applyPlannedMinigame(state, p).round.lastMan?.activeMinigame).toBe('DEATH_DICE');
  });

  it('sets time and door mode on a question that has not started', () => {
    const round = createRoundFromPreset(presets.find((x) => x.id === 'pm-2')!);
    const p = plan({ seconds: { 'pm-2': 60 }, doorReveal: { 'pm-2': 'after_all' } });
    expect(getPlannedRoundPatch(round, p)).toEqual({
      durationSeconds: 60,
      timerRemainingMs: 60000,
      doorRevealMode: 'after_all',
    });
    expect(getPlannedRoundPatch({ ...round, status: 'ACTIVE' }, p)).toBeNull();
  });
});

describe('editing a question ahead', () => {
  const pm1 = presets.find((p) => p.id === 'pm-1')!;

  it('works out the right doors again when ranks change', () => {
    const choices = pm1.choices!.map((c) => ({ ...c, rank: 13 - (c.rank ?? 1) }));
    const edited = normalizeEditedPreset({ ...pm1, choices });
    const right = edited.choices!.filter((c) => c.isCorrect).map((c) => c.rank);
    expect(right.sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('leaves the big screen alone unless that question is up and untouched', () => {
    const edited = { ...pm1, questionText: 'ใหม่' };
    const other = createRoundFromPreset(presets.find((p) => p.id === 'pm-2')!);
    const same = createRoundFromPreset(pm1);
    expect(applyPresetEditToRound(other, edited)).toBe(other);
    expect(applyPresetEditToRound({ ...same, status: 'ACTIVE' }, edited).questionText).toBe(
      pm1.questionText
    );
    expect(applyPresetEditToRound(same, edited).questionText).toBe('ใหม่');
  });
});
