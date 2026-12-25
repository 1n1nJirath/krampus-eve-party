import { getActiveTeamIds } from '../data/initialData';
import type { DareGift, KrampusGameState, LastManStandingState, TeamId } from '../types/game';

export const DARE_GIFT_RULE = 'แก๊งที่โดน โอนเงินให้แก๊งอื่นได้ จะให้เท่าไหร่ก็ไปตกลงกันเอง~';

/** Only a gang under the blade can hand out money, for as long as the others can still vote. */
export const canGiveDareMoney = (lms: LastManStandingState, tid: TeamId): boolean =>
  lms.phase === 'PART1_MINIGAME' &&
  lms.activeMinigame === 'DARE_VOTE' &&
  !lms.dareTieBreakerActive &&
  Boolean(lms.teamStates?.[tid]?.inKillingFloor) &&
  !lms.teamStates[tid].isGhost;

/** Moves the money at once: what they promise each other for it is up to them. */
export function giveDareMoney(
  next: KrampusGameState,
  from: TeamId,
  to: unknown,
  amount: unknown
): boolean {
  const lms = next.round.lastMan;
  if (!lms || !canGiveDareMoney(lms, from)) return false;
  const taker = getActiveTeamIds(next.teams).find((tid) => tid === to);
  if (!taker || taker === from) return false;
  if (typeof amount !== 'number' || !Number.isInteger(amount)) return false;
  if (amount < 1 || amount > next.teams[from].coins) return false;
  next.teams[from].coins -= amount;
  next.teams[taker].coins += amount;
  const gifts = lms.dareGifts ?? [];
  lms.dareGifts = [...gifts, { id: (gifts[gifts.length - 1]?.id ?? 0) + 1, from, to: taker, amount }];
  return true;
}

/** What one gang handed to another so far, in one sum for each pair. */
export function sumDareGifts(gifts: DareGift[] = []): Array<Omit<DareGift, 'id'>> {
  const sums: Array<Omit<DareGift, 'id'>> = [];
  for (const { from, to, amount } of gifts) {
    const sum = sums.find((s) => s.from === from && s.to === to);
    if (sum) sum.amount += amount;
    else sums.push({ from, to, amount });
  }
  return sums;
}
