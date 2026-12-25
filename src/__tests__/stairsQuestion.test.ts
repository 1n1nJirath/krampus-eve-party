import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import { showStairsQuestion } from '../logic/game4';

describe('a question on the stairs', () => {
  const build = () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TRIVIA_MURDER';
    state.round.lastMan = createInitialLastManState(state.teams);
    return state;
  };

  it('comes up before the clock starts', () => {
    const { round } = showStairsQuestion(build(), 0, 1000);
    expect(round).toMatchObject({ status: 'IDLE', questionPreviewOpen: true, isTimerRunning: false });
    expect(round.questionText).toBeTruthy();
    expect(round.lastMan).toMatchObject({ phase: 'PART2_QUESTION', part2QuestionIndex: 0 });
  });

  it('shuffles the deck again after the last question', () => {
    const first = showStairsQuestion(build(), 0, 1000);
    const deck = first.round.lastMan!.part2QuestionOrder!;
    const again = showStairsQuestion(first, deck.length, 2000).round.lastMan!;
    expect(again.part2QuestionIndex).toBe(0);
    expect(again.part2QuestionOrder).toHaveLength(deck.length);
  });
});
