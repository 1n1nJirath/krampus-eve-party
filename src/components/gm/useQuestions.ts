import { useGame } from '../../context/GameContext';
import { getQuestionsForMode } from '../../logic/questionModeLogic';
import { getPart2QuestionByIndex } from '../../logic/game4';

/** Room 4's question lists, and the ones that are up now. */
export function useLastManQuestions() {
  const { state } = useGame();
  const bank = getQuestionsForMode(state.gameMode || 'live');
  const part1 = state.lastManPart1Questions || bank.lastManPart1Questions;
  const part2 = state.lastManPart2Questions || bank.lastManPart2Questions;
  const lms = state.round.lastMan;
  return {
    part1,
    part2,
    now1: part1[(Math.max(1, lms?.part1Round ?? 1) - 1) % part1.length],
    now2: getPart2QuestionByIndex(part2, lms?.part2QuestionIndex ?? 0, lms?.part2QuestionOrder),
  };
}
