import type { RoundConfig, Team } from '../types/game';

/** One step of a loss in room 2, and the most one question can take. */
export const CHRONO_LOSS_PER_UNIT = 50;
export const CHRONO_LOSS_MAX = 300;
/** Chairs (2.3): every unit off costs a step. */
export const getChronoLoss = (diff: number): number =>
  Math.min(CHRONO_LOSS_MAX, diff * CHRONO_LOSS_PER_UNIT);

type GuessRule = Pick<RoundConfig, 'nearMiss' | 'lossEvery'>;
/** Guesses (2.1 and 2.2): how far off still earns, and how many units past that each step covers. */
export const getGuessRule = ({ nearMiss, lossEvery }: GuessRule) => ({
  nearMiss: Math.max(0, nearMiss ?? 5),
  lossEvery: Math.max(1, lossEvery ?? 1),
});
export function getGuessLoss(round: GuessRule, diff: number): number {
  const { nearMiss, lossEvery } = getGuessRule(round);
  const steps = Math.ceil(Math.max(0, diff - nearMiss) / lossEvery);
  return Math.min(CHRONO_LOSS_MAX, steps * CHRONO_LOSS_PER_UNIT);
}

/**
 * Takes money from a gang, but never more than it has. Changes `team` in place and returns what it
 * really paid. A gang the GM set below zero stays there.
 */
export function takeCoins(team: Pick<Team, 'coins'>, amount: number): number {
  const paid = Math.min(amount, Math.max(0, team.coins));
  team.coins -= paid;
  return paid;
}
