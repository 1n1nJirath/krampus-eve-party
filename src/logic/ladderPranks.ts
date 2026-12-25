import type { RoundConfig } from '../types/game';
import { knockAmidakuji } from './amidakuji';
import { AMIDAKUJI_LANE_LOCK_SECONDS } from './game4';

/*
 * What Krampus does to the ghost ladder while the gangs choose. All of it follows the clock on the screen, so
 * it stops with it. The blows move pieces for real; the pranks only get in the way of looking.
 */

/** Every so many seconds Krampus hits the board, and pieces of it hang somewhere else. */
export const LADDER_BLOW_EVERY_SECONDS = 30;
/** He lifts his mallet so long before. */
export const LADDER_BLOW_WARNING_MS = 3500;

/** When Krampus hits the board next. Never once the gangs can no longer change their rope. */
export function getLadderBlowAt(round: RoundConfig): number | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || lms?.phase !== 'PART1_MINIGAME') return null;
  if (lms.activeMinigame !== 'AMIDAKUJI' || !lms.amidakuji) return null;
  if (round.status !== 'ACTIVE' || !round.isTimerRunning || !round.timerEndAt) return null;
  const from = Math.min(round.durationSeconds, lms.amidakuji.lastBlow ?? Infinity);
  const secondsLeft = (Math.ceil(from / LADDER_BLOW_EVERY_SECONDS) - 1) * LADDER_BLOW_EVERY_SECONDS;
  if (secondsLeft <= AMIDAKUJI_LANE_LOCK_SECONDS) return null;
  return round.timerEndAt - secondsLeft * 1000;
}

/** Hits the board if it is time. A clock that was cut short past two blows gets only one. */
export function applyLadderBlow(
  round: RoundConfig,
  now: number,
  rng: () => number = Math.random
): boolean {
  const dueAt = getLadderBlowAt(round);
  const board = round.lastMan?.amidakuji;
  if (!board || dueAt === null || now < dueAt) return false;
  const secondsLeft = ((round.timerEndAt as number) - now) / 1000;
  if (secondsLeft <= AMIDAKUJI_LANE_LOCK_SECONDS) return false;
  board.rungs = knockAmidakuji(board, rng);
  board.lastBlow = Math.ceil(secondsLeft / LADDER_BLOW_EVERY_SECONDS) * LADDER_BLOW_EVERY_SECONDS;
  return true;
}

/** Smoke over a few ropes, the whole board upside down, or no light but his lantern. */
export type LadderPrank = 'smoke' | 'flip' | 'dark';
export const LADDER_PRANK_MS: Record<LadderPrank, number> = { smoke: 6000, flip: 4600, dark: 5400 };
/** Seconds left on the clock when each begins; none of them is still going when he lifts his mallet. */
export const LADDER_PRANKS: ReadonlyArray<{ secondsLeft: number; prank: LadderPrank }> = [
  { secondsLeft: 85, prank: 'smoke' },
  { secondsLeft: 78, prank: 'flip' },
  { secondsLeft: 71, prank: 'dark' },
  { secondsLeft: 55, prank: 'flip' },
  { secondsLeft: 49, prank: 'smoke' },
  { secondsLeft: 41, prank: 'dark' },
  { secondsLeft: 25, prank: 'smoke' },
  { secondsLeft: 18, prank: 'flip' },
];
