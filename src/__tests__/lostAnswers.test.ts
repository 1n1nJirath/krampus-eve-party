import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { restoreHostSnapshot } from '../logic/hostUndo';
import {
  getEditedLiveQuestions,
  getQuestionsForMode,
  saveLiveQuestionEdits,
  withLostAnswers,
} from '../logic/questionModeLogic';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';

const bank = getQuestionsForMode('live');
/** A screen's state: every answer of games 3 and 4 is blank in it. */
const onScreen = () => rehydrateStateFromLocal(stripStaticDataForSync(structuredClone(INITIAL_GAME_STATE)));

describe('answers that a screen saved as blank', () => {
  let stored: Record<string, string>;
  beforeEach(() => {
    stored = {};
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored[key] ?? null,
      setItem: (key: string, value: string) => void (stored[key] = value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('come back when the GM page loads its questions', () => {
    const screen = onScreen();
    expect(screen.lastManPart1Questions!.every((q) => !q.correctKey)).toBe(true);
    saveLiveQuestionEdits(screen);
    const questions = getEditedLiveQuestions();
    expect(questions.lastManPart1Questions).toEqual(bank.lastManPart1Questions);
    expect(questions.lastManPart2Questions).toEqual(bank.lastManPart2Questions);
    expect(questions.toyFactoryDatasets).toEqual(bank.toyFactoryDatasets);
  });

  it('come back in a saved game, a checkpoint and an undo', () => {
    const screen = onScreen();
    expect(withLostAnswers(screen).lastManPart1Questions).toEqual(bank.lastManPart1Questions);
    const restored = restoreHostSnapshot(screen, structuredClone(INITIAL_GAME_STATE));
    expect(restored.lastManPart2Questions).toEqual(bank.lastManPart2Questions);
    expect(restored.toyFactoryDatasets).toEqual(bank.toyFactoryDatasets);
  });

  it('do not touch what the GM has written', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    expect(withLostAnswers(state)).toBe(state);
    const [first, second] = state.lastManPart1Questions!;
    first.correctKey = first.correctKey === 'A' ? 'B' : 'A';
    second.correctKey = '' as never;
    second.questionText = 'คำถามใหม่';
    const mended = withLostAnswers(state).lastManPart1Questions!;
    expect(mended[0]).toEqual(first);
    expect(mended[1]).toEqual({ ...bank.lastManPart1Questions[1], questionText: 'คำถามใหม่' });
  });
});
