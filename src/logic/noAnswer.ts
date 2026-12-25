import type { KrampusGameState, TeamId } from '../types/game';
import { takeCoins } from './money';

/** Game 2: the first question left without an answer costs as much as a bad guess, later ones more. */
const FINES = [300, 600, 1000] as const;

export const NO_ANSWER_RULE =
  'ไม่ตอบครั้งแรกเสีย 300 ฿ ครั้งที่สองเสีย 600 ฿ ครั้งที่สามเป็นต้นไปเสียครั้งละ 1,000 ฿';

type Charged = Pick<KrampusGameState, 'teams' | 'round'>;

/** What the next unanswered question costs a gang that has already missed `missed` of them. */
export function getNoAnswerFine(missed: number = 0): number {
  return FINES[Math.min(Math.max(0, missed), FINES.length - 1)];
}

/** Charges a gang for this question and returns the fine, even if it had less. Changes `state` in place. */
export function chargeNoAnswer(state: Charged, tid: TeamId): number {
  const team = state.teams[tid];
  const fine = getNoAnswerFine(team.noAnswers);
  takeCoins(team, fine);
  team.noAnswers = (team.noAnswers ?? 0) + 1;
  state.round.noAnswerFines = { ...state.round.noAnswerFines, [tid]: fine };
  return fine;
}

/** Uncounts this question's misses before it is scored again. The caller gives the money back. */
export function forgetNoAnswers(state: Charged): void {
  for (const tid of Object.keys(state.round.noAnswerFines ?? {}) as TeamId[]) {
    state.teams[tid].noAnswers = Math.max(0, (state.teams[tid].noAnswers ?? 0) - 1);
  }
  state.round.noAnswerFines = {};
}
