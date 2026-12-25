import type { RoundConfig } from '../types/game';
import { knockAmidakuji, moveCrown } from './amidakuji';
import { AMIDAKUJI_LANE_LOCK_SECONDS } from './game4';

/*
 * What Krampus does to the ghost ladder while the gangs choose. All of it follows the clock on the screen, so
 * it stops with it. The blows move pieces for real; the pranks only get in the way of looking.
 */

/** Every so many seconds Krampus hits the board: pieces of it hang somewhere else, and so does the crown. */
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
  board.outcomes = moveCrown(board.outcomes, rng);
  board.lastBlow = Math.ceil(secondsLeft / LADDER_BLOW_EVERY_SECONDS) * LADDER_BLOW_EVERY_SECONDS;
  return true;
}

/**
 * smoke: over a few ropes. flip: the board upside down. dark: no light but his lantern. sway: it rocks like a
 * ship. swarm: a crowd of him runs along the ropes. steal: he carries the board off and brings it back.
 * lies: every end promises the crown. feint: the mallet goes up for nothing. tease: he owns up to the last two.
 */
export type LadderPrank = 'smoke' | 'flip' | 'dark' | 'sway' | 'swarm' | 'steal' | 'lies' | 'feint' | 'tease';
export const LADDER_PRANK_MS: Record<LadderPrank, number> = {
  smoke: 6000,
  flip: 4600,
  dark: 4400,
  sway: 7000,
  swarm: 5000,
  steal: 4800,
  lies: 4500,
  feint: 3000,
  tease: 2200,
};
/**
 * Seconds left on the clock when each begins. Two of them may go on at once, but none when he really lifts his
 * mallet, and nothing hides the ropes for the first seconds after a blow, while the moved pieces shine.
 */
export const LADDER_PRANKS: ReadonlyArray<{ secondsLeft: number; prank: LadderPrank }> = [
  { secondsLeft: 88, prank: 'sway' },
  { secondsLeft: 86, prank: 'smoke' },
  { secondsLeft: 80, prank: 'lies' },
  { secondsLeft: 75.5, prank: 'tease' },
  { secondsLeft: 73, prank: 'flip' },
  { secondsLeft: 68.6, prank: 'swarm' },
  { secondsLeft: 57, prank: 'sway' },
  { secondsLeft: 55, prank: 'smoke' },
  { secondsLeft: 54, prank: 'smoke' },
  { secondsLeft: 48.5, prank: 'feint' },
  { secondsLeft: 45.5, prank: 'tease' },
  { secondsLeft: 43, prank: 'steal' },
  { secondsLeft: 38, prank: 'dark' },
  { secondsLeft: 26, prank: 'swarm' },
  { secondsLeft: 22, prank: 'sway' },
  { secondsLeft: 20, prank: 'flip' },
  { secondsLeft: 13, prank: 'lies' },
  { secondsLeft: 8.5, prank: 'tease' },
];
