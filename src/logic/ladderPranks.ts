import type { RoundConfig } from '../types/game';
import { dragHole, knockAmidakuji, moveCrown, swapEnds, swapRopes } from './amidakuji';
import { AMIDAKUJI_LANE_LOCK_SECONDS } from './game4';

/*
 * What Krampus does to the ghost ladder while the gangs choose. All of it follows the clock on the screen, so
 * it stops with it. The moves change where the ropes lead; the pranks only get in the way of looking.
 */

/**
 * HOLE: drags a hole somewhere else. ROPES: swaps the heads of two ropes. BLOW: hits the board, and pieces hang
 * elsewhere, the crown too. ENDS: swaps what waits at two ends.
 */
export type LadderMove = 'HOLE' | 'ROPES' | 'BLOW' | 'ENDS';

/** Seconds left on the clock at each move. The last ones leave just enough time to run to another rope. */
export const LADDER_MOVES: ReadonlyArray<{ secondsLeft: number; move: LadderMove }> = [
  { secondsLeft: 75, move: 'HOLE' },
  { secondsLeft: 67, move: 'ROPES' },
  { secondsLeft: 60, move: 'BLOW' },
  { secondsLeft: 45, move: 'ROPES' },
  { secondsLeft: 30, move: 'BLOW' },
  { secondsLeft: 20, move: 'ENDS' },
  { secondsLeft: 14, move: 'ENDS' },
  { secondsLeft: 8, move: 'ENDS' },
];
/** Krampus turns up so long before he does it. */
export const LADDER_WARNING_MS: Record<LadderMove, number> = {
  HOLE: 1500,
  ROPES: 1500,
  BLOW: 3500,
  ENDS: 1200,
};
/** So long the screen shows a move; every rope is whole again afterwards. */
export const LADDER_MOVE_MS: Record<LadderMove, number> = { HOLE: 2400, ROPES: 1700, BLOW: 2600, ENDS: 1700 };

export interface NextLadderMove {
  move: LadderMove;
  secondsLeft: number;
  atMs: number;
}

/** What Krampus does to the board next, or null while its clock stands still. */
export function getNextLadderMove(round: RoundConfig): NextLadderMove | null {
  const lms = round.lastMan;
  const { timerEndAt } = round;
  if (round.gameStage !== 'TRIVIA_MURDER' || lms?.phase !== 'PART1_MINIGAME') return null;
  if (lms.activeMinigame !== 'AMIDAKUJI' || !lms.amidakuji) return null;
  if (round.status !== 'ACTIVE' || !round.isTimerRunning || !timerEndAt) return null;
  const from = Math.min(round.durationSeconds, lms.amidakuji.lastMove ?? Infinity);
  const next = LADDER_MOVES.find(({ secondsLeft }) => secondsLeft < from);
  return next ? { ...next, atMs: timerEndAt - next.secondsLeft * 1000 } : null;
}

/** Changes the board if it is time. A clock that was cut short past several moves gets only the last one. */
export function applyLadderMove(round: RoundConfig, now: number, rng: () => number = Math.random): boolean {
  const board = round.lastMan?.amidakuji;
  const next = getNextLadderMove(round);
  if (!board || !next || now < next.atMs) return false;
  const left = ((round.timerEndAt as number) - now) / 1000;
  if (left <= AMIDAKUJI_LANE_LOCK_SECONDS) return false;
  const due = LADDER_MOVES.filter(({ secondsLeft }) => secondsLeft >= left);
  const { move, secondsLeft } = due[due.length - 1];
  switch (move) {
    case 'HOLE':
      board.holes = dragHole(board, rng);
      break;
    case 'ROPES':
      board.starts = swapRopes(board, rng);
      break;
    case 'BLOW':
      board.rungs = knockAmidakuji(board, rng);
      board.outcomes = moveCrown(board.outcomes, rng);
      break;
    case 'ENDS':
      board.outcomes = swapEnds(board.outcomes, rng);
  }
  board.lastMove = secondsLeft;
  return true;
}

/**
 * wave: every rope heaves in turn. tangle: ropes creep over each other. bridges: some grow that aren't there,
 * and melt. swarm: a crowd of him runs along the ropes. smoke: over a few ropes. dark: no light but his lantern.
 * lies: every end promises the crown. feint: the mallet goes up for nothing. tease: he owns up to the last two.
 */
export type LadderPrank =
  | 'wave'
  | 'tangle'
  | 'bridges'
  | 'swarm'
  | 'smoke'
  | 'dark'
  | 'lies'
  | 'feint'
  | 'tease';
export const LADDER_PRANK_MS: Record<LadderPrank, number> = {
  wave: 3400,
  tangle: 5200,
  bridges: 5000,
  swarm: 4000,
  smoke: 5000,
  dark: 4000,
  lies: 4000,
  feint: 3000,
  tease: 2200,
};
/**
 * Seconds left on the clock when each begins. Some go on at once, but none when he really lifts his mallet, and
 * nothing hides the ropes for the first seconds after a blow, while the moved pieces shine.
 */
export const LADDER_PRANKS: ReadonlyArray<{ secondsLeft: number; prank: LadderPrank }> = [
  { secondsLeft: 88.5, prank: 'wave' },
  { secondsLeft: 85.5, prank: 'lies' },
  { secondsLeft: 82.5, prank: 'bridges' },
  { secondsLeft: 81.5, prank: 'tease' },
  { secondsLeft: 72.5, prank: 'swarm' },
  { secondsLeft: 56.5, prank: 'feint' },
  { secondsLeft: 53.5, prank: 'tease' },
  { secondsLeft: 52.5, prank: 'smoke' },
  { secondsLeft: 51.7, prank: 'smoke' },
  { secondsLeft: 42.8, prank: 'tangle' },
  { secondsLeft: 37.8, prank: 'dark' },
  { secondsLeft: 27.4, prank: 'lies' },
  { secondsLeft: 26.8, prank: 'tangle' },
  { secondsLeft: 23.4, prank: 'tease' },
  // Only waves near the end: they hide nothing, and the ends are swapped again and again
  { secondsLeft: 18.2, prank: 'wave' },
  { secondsLeft: 12.2, prank: 'wave' },
];
