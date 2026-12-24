import { useGame } from '../../context/GameContext';
import { getQuestionsForMode } from '../../logic/questionModeLogic';
import { getNextChronoPreset, getNextGame1SubRound } from '../../logic/adminFlowLogic';
import { formatChronoRevealAnswer } from '../../logic/chronoLogic';
import { getPart2QuestionByIndex, getPart2Statements } from '../../logic/game4';
import {
  LastManPart1Question,
  LastManPart2Question,
  QuestionPreset,
  RoundConfig,
} from '../../types/game';
import { isOnStairs } from './useNextStep';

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

export interface SecretQuestion {
  text: string;
  /** Only ever shown to the GM */
  answer?: string;
}

function fromPreset(p: QuestionPreset | RoundConfig): SecretQuestion {
  if (p.gameStage === 'TIMEJINX') {
    return {
      text: p.questionText,
      answer:
        p.targetYear === undefined
          ? undefined
          : formatChronoRevealAnswer(p.targetYear, p as Parameters<typeof formatChronoRevealAnswer>[1]),
    };
  }
  return { text: p.questionText };
}

function fromTrivia(q: LastManPart1Question): SecretQuestion {
  const right = q.choices.find((c) => c.key === q.correctKey);
  return { text: q.questionText, answer: `${q.correctKey}. ${right?.label ?? ''}` };
}

function fromStatements(q: LastManPart2Question): SecretQuestion {
  const right = getPart2Statements(q).filter((s) => s.isMatch ?? s.isTrue);
  return {
    text: q.questionText,
    answer: right.length ? right.map((s) => `${s.index + 1}. ${s.text}`).join(' / ') : 'ไม่มีข้อที่ใช่',
  };
}

/** The question that is up, and the one after it, with their answers. */
export function useNowAndNext(): { now?: SecretQuestion; next?: SecretQuestion } {
  const { state } = useGame();
  const { round, presets } = state;
  const { part1, part2, now1, now2 } = useLastManQuestions();
  const lms = round.lastMan;

  switch (round.gameStage) {
    case 'POLL_MINE': {
      const nextSub = getNextGame1SubRound(round.eightDoorsSubRound);
      const next = presets.find(
        (p) => p.gameStage === 'POLL_MINE' && nextSub && p.eightDoorsSubRound === nextSub
      );
      return { now: fromPreset(round), next: next && fromPreset(next) };
    }
    case 'TIMEJINX': {
      const next = getNextChronoPreset(presets, round.presetId);
      return { now: fromPreset(round), next: next ? fromPreset(next) : undefined };
    }
    case 'TRIVIA_MURDER': {
      if (!lms) return { now: fromPreset(round) };
      if (!isOnStairs(lms.phase)) {
        return {
          now: fromTrivia(now1),
          next: lms.part1Round < 5 ? fromTrivia(part1[lms.part1Round % part1.length]) : undefined,
        };
      }
      if (lms.phase === 'CHAMPION') return {};
      const next = getPart2QuestionByIndex(
        part2,
        (lms.part2QuestionIndex ?? 0) + 1,
        lms.part2QuestionOrder
      );
      return { now: fromStatements(now2), next: fromStatements(next) };
    }
    case 'QUIXORT':
      return round.toyFactory ? {} : { now: fromPreset(round) };
    default:
      return {};
  }
}
