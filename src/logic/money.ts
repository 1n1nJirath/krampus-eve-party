import type { Team } from '../types/game';

/** What a gang pays per unit it is off in room 2, from 3 units on, and at most for one question. */
export const CHRONO_LOSS_PER_UNIT = 50;
export const CHRONO_LOSS_MAX = 300;
export const getChronoLoss = (diff: number): number =>
  Math.min(CHRONO_LOSS_MAX, diff * CHRONO_LOSS_PER_UNIT);

/**
 * Takes money from a gang, but never more than it has. Changes `team` in place and returns what it
 * really paid. A gang the GM set below zero stays there.
 */
export function takeCoins(team: Pick<Team, 'coins'>, amount: number): number {
  const paid = Math.min(amount, Math.max(0, team.coins));
  team.coins -= paid;
  return paid;
}
