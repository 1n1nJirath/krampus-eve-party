import type { KrampusGameState, TeamId } from '../types/game';
import { takeCoins } from './money';

/** The first time a gang leaves something blank in a game costs as much as a bad guess, later ones more. */
const FINES = [300, 600, 1000] as const;

const sayRule = (what: string) =>
  `${what}ครั้งแรกเสีย 300 ฿ ครั้งที่สองเสีย 600 ฿ ครั้งที่สามเป็นต้นไปเสียครั้งละ 1,000 ฿`;
export const NO_ANSWER_RULE = sayRule('ไม่ตอบ');
/** Room 1: Krampus has to choose the door. */
export const NO_DOOR_RULE = sayRule('มัวแต่คิดจนข้าต้องเลือกประตูให้ ');
/** Room 3: a prank gang hands in no order. */
export const NO_ORDER_RULE = sayRule('แก๊งแกล้งไม่ส่งลำดับมา ');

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

/** Game 2 starts its own count. The others start one on the way in, so nothing is carried from game to game. */
export function trackNoAnswers(prev: KrampusGameState, next: KrampusGameState): KrampusGameState {
  const { gameStage } = next.round;
  if (gameStage === prev.round.gameStage) return next;
  if (gameStage !== 'POLL_MINE' && gameStage !== 'QUIXORT') return next;
  const teams = { ...next.teams };
  for (const tid of Object.keys(teams) as TeamId[]) teams[tid] = { ...teams[tid], noAnswers: undefined };
  return { ...next, teams, round: { ...next.round, noAnswerFines: undefined } };
}
