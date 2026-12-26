import type { RoundConfig, Team } from '../types/game';

/** What every gang starts with. */
export const START_COINS = 2000;

/** One step of a loss in room 2, and the most one question can take. It gets worse from part to part. */
export const CHRONO_LOSS_PER_UNIT = 100;
export const CHRONO_LOSS_MAX = {
  CHRONO_SUB1_CLASSIC: 400,
  CHRONO_SUB2_TRAP: 500,
  CHRONO_SUB3_FAST_FINGER: 600,
} as const;
/** Chairs (2.3): every unit off costs a step. */
export const getChronoLoss = (diff: number): number =>
  Math.min(CHRONO_LOSS_MAX.CHRONO_SUB3_FAST_FINGER, diff * CHRONO_LOSS_PER_UNIT);

type GuessRule = Pick<RoundConfig, 'nearMiss' | 'lossEvery' | 'chronoSubRound'>;
/** Guesses (2.1 and 2.2): how far off still earns, and how many units past that each step covers. */
export const getGuessRule = ({ nearMiss, lossEvery, chronoSubRound }: GuessRule) => ({
  nearMiss: Math.max(0, nearMiss ?? 5),
  lossEvery: Math.max(1, lossEvery ?? 1),
  lossMax: CHRONO_LOSS_MAX[chronoSubRound ?? 'CHRONO_SUB1_CLASSIC'],
});
export function getGuessLoss(round: GuessRule, diff: number): number {
  const { nearMiss, lossEvery, lossMax } = getGuessRule(round);
  const steps = Math.ceil(Math.max(0, diff - nearMiss) / lossEvery);
  return Math.min(lossMax, steps * CHRONO_LOSS_PER_UNIT);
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

/** Krampus leaves this much alone when he taxes the rich. */
export const GREED_TAX_FREE_COINS = 2000;
export const GREED_TAX_RULE = `จบ 5 รอบ ใครมีเงินเกิน ${GREED_TAX_FREE_COINS.toLocaleString('en-US')} ฿ ข้าเก็บครึ่งนึงของส่วนที่เกิน`;
