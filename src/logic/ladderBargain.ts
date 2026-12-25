import { getActiveTeamIds } from '../data/initialData';
import type { KrampusGameState, LadderBargain, RoundConfig, TeamId } from '../types/game';

/*
 * Before the ghost ladder, the gangs that answered wrong pull others onto it. One gang is offered money for
 * it, two gangs must drag one friend each, and three beg the last gang, which has to buy itself out.
 */

export const BARGAIN_SECONDS = { BRIBE: 30, DRAG: 30, BEG: 40, GIVE: 45 } as const;
/** The poorer the gang, the harder it is to say no. */
export const BRIBE_OFFER = { POOREST: 2000, BETWEEN: 1500, RICHEST: 1000 } as const;
/** Nobody may beg for more than this, or for more than half of what they have. */
export const BEG_MAX = 1000;

export type BargainAction =
  | { subType: 'BARGAIN_ANSWER'; answer?: 'TAKE' | 'REFUSE' }
  | { subType: 'BARGAIN_DRAG'; target?: TeamId }
  | { subType: 'BARGAIN_ASK'; amount?: number }
  | { subType: 'BARGAIN_GIVE'; gifts?: Partial<Record<TeamId, number>> };

export function getBribeOffer(state: Pick<KrampusGameState, 'teams'>, teamId: TeamId): number {
  const mine = state.teams[teamId].coins;
  const others = getActiveTeamIds(state.teams)
    .filter((tid) => tid !== teamId)
    .map((tid) => state.teams[tid].coins);
  if (others.every((coins) => coins > mine)) return BRIBE_OFFER.POOREST;
  if (others.every((coins) => coins < mine)) return BRIBE_OFFER.RICHEST;
  return BRIBE_OFFER.BETWEEN;
}

/** The most a gang may beg for. A gang in debt counts as if it had that much. */
export const getBegLimit = (coins: number): number => Math.min(BEG_MAX, Math.floor(Math.abs(coins) / 2));

/** What the last gang can give away in all. */
export const getGiftBudget = (coins: number): number => Math.max(0, coins);

/** Friends that nobody has dragged down yet. */
export const getFreeFriends = ({ safe, drags = {} }: LadderBargain): TeamId[] =>
  safe.filter((tid) => !Object.values(drags).includes(tid));

/** Whether the last gang offered a gang at least what it had begged for. */
export const isBegMet = ({ asks = {}, gifts = {} }: LadderBargain, teamId: TeamId): boolean =>
  (gifts[teamId] ?? 0) >= (asks[teamId] ?? 0);

/** The gangs that end up on the ladder besides those that answered wrong. */
export function getDragged(bargain: LadderBargain): TeamId[] {
  const { kind, step, fallen, safe, drags = {} } = bargain;
  if (kind === 'DRAG') return safe.filter((tid) => Object.values(drags).includes(tid));
  if (step !== 'DONE') return [];
  return kind === 'BRIBE' || !fallen.every((tid) => isBegMet(bargain, tid)) ? safe : [];
}

/** Everybody the bargain waits for. */
export function getBargainDeciders({ kind, step, fallen, safe }: LadderBargain): TeamId[] {
  if (step === 'DONE') return [];
  return kind === 'BEG' && step === 'GIVE' ? safe : fallen;
}

export function hasDecided({ kind, step, answer, drags, asks, gifts }: LadderBargain, teamId: TeamId): boolean {
  if (step === 'DONE') return true;
  if (kind === 'BRIBE') return answer !== undefined;
  if (kind === 'DRAG') return drags?.[teamId] !== undefined;
  return step === 'GIVE' ? gifts !== undefined : asks?.[teamId] !== undefined;
}

/** The bargain that the answers just revealed lead to, if there is one. */
export function getNextBargain(state: KrampusGameState): LadderBargain | null {
  const lms = state.round.lastMan;
  if (lms?.phase !== 'PART1_TRIVIA_REVEAL' || lms.activeMinigame !== 'AMIDAKUJI') return null;
  const living = getActiveTeamIds(state.teams).filter((tid) => !lms.teamStates[tid].isGhost);
  const fallen = living.filter((tid) => lms.teamStates[tid].inKillingFloor);
  const safe = living.filter((tid) => !lms.teamStates[tid].inKillingFloor);
  if (fallen.length === 0 || safe.length === 0) return null;
  if (fallen.length === 1) {
    return { kind: 'BRIBE', step: 'CHOOSE', fallen, safe, offer: getBribeOffer(state, fallen[0]) };
  }
  return { kind: fallen.length === 2 ? 'DRAG' : 'BEG', step: 'CHOOSE', fallen, safe };
}

function startClock(round: RoundConfig, seconds: number, now: number): void {
  round.status = 'ACTIVE';
  round.durationSeconds = seconds;
  round.isTimerRunning = true;
  round.timerStartedAt = now;
  round.timerEndAt = now + seconds * 1000;
  round.timerRemainingMs = seconds * 1000;
}

/** Opens the bargain. Without one to be had, the state comes back unchanged. */
export function startLadderBargain(state: KrampusGameState, now: number = Date.now()): KrampusGameState {
  const bargain = getNextBargain(state);
  if (!bargain) return state;
  const next = structuredClone(state);
  next.round.lastMan!.phase = 'PART1_BARGAIN';
  next.round.lastMan!.bargain = bargain;
  startClock(next.round, BARGAIN_SECONDS[bargain.kind], now);
  next.updatedAt = now;
  return next;
}

/** When whoever has not decided yet is out of time, or null while nobody has to decide. */
export function getBargainDeadline(round: RoundConfig): number | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || lms?.phase !== 'PART1_BARGAIN') return null;
  if (!lms.bargain || lms.bargain.step === 'DONE') return null;
  return round.status === 'ACTIVE' && round.isTimerRunning ? round.timerEndAt ?? null : null;
}

/** The clock was stopped while somebody still had to decide, and Krampus isn't choosing for them already. */
export const isBargainOutOfTime = ({ gameStage, lastMan, status, autoPick }: RoundConfig): boolean =>
  gameStage === 'TRIVIA_MURDER' &&
  lastMan?.phase === 'PART1_BARGAIN' &&
  Boolean(lastMan.bargain) &&
  lastMan.bargain?.step !== 'DONE' &&
  status === 'LOCKED' &&
  !autoPick;

/**
 * Ends the current step with what there is. Whoever has not decided refuses, begs for nothing or gives nothing,
 * and Krampus chooses the friend that has to be dragged along. Mutates `next`.
 */
export function closeBargainStep(
  next: KrampusGameState,
  now: number,
  random: () => number = Math.random
): boolean {
  const lms = next.round.lastMan;
  const bargain = lms?.bargain;
  if (lms?.phase !== 'PART1_BARGAIN' || !bargain || bargain.step === 'DONE') return false;
  const fill = <T,>(given: Partial<Record<TeamId, T>> | undefined, otherwise: T) =>
    Object.fromEntries(bargain.fallen.map((tid) => [tid, given?.[tid] ?? otherwise]));

  if (bargain.kind === 'BEG' && bargain.step === 'CHOOSE') {
    bargain.asks = fill(bargain.asks, 0);
    bargain.step = 'GIVE';
    startClock(next.round, BARGAIN_SECONDS.GIVE, now);
    return true;
  }

  if (bargain.kind === 'BRIBE') {
    bargain.answer ??= 'REFUSE';
    if (bargain.answer === 'TAKE') next.teams[bargain.fallen[0]].coins += bargain.offer ?? 0;
  } else if (bargain.kind === 'DRAG') {
    for (const tid of bargain.fallen.filter((id) => !hasDecided(bargain, id))) {
      const free = getFreeFriends(bargain);
      const target = free[Math.floor(random() * free.length)] ?? 'NOBODY';
      bargain.drags = { ...bargain.drags, [tid]: target };
    }
  } else {
    bargain.gifts = fill(bargain.gifts, 0);
    // Whoever begged for too much gets nothing at all
    for (const tid of bargain.fallen.filter((id) => isBegMet(bargain, id))) {
      next.teams[tid].coins += bargain.gifts[tid] ?? 0;
      next.teams[bargain.safe[0]].coins -= bargain.gifts[tid] ?? 0;
    }
  }
  bargain.step = 'DONE';
  for (const tid of getDragged(bargain)) {
    lms.teamStates[tid].inKillingFloor = true;
    next.teams[tid].isInKillingFloor = true;
  }
  Object.assign(next.round, {
    status: 'REVEALED',
    isTimerRunning: false,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: 0,
  });
  return true;
}

const isAmount = (value: unknown, most: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= most;

/** A gang decides. Everything is final, and the last decision ends the step. Mutates `next`. */
export function applyBargainAction(
  next: KrampusGameState,
  teamId: TeamId,
  action: BargainAction,
  now: number
): boolean {
  const bargain = next.round.lastMan?.bargain;
  if (next.round.lastMan?.phase !== 'PART1_BARGAIN' || !bargain) return false;
  if (!getBargainDeciders(bargain).includes(teamId) || hasDecided(bargain, teamId)) return false;
  const { kind, step } = bargain;

  if (action.subType === 'BARGAIN_ANSWER' && kind === 'BRIBE') {
    if (action.answer !== 'TAKE' && action.answer !== 'REFUSE') return false;
    bargain.answer = action.answer;
  } else if (action.subType === 'BARGAIN_DRAG' && kind === 'DRAG') {
    if (!action.target || !getFreeFriends(bargain).includes(action.target)) return false;
    bargain.drags = { ...bargain.drags, [teamId]: action.target };
  } else if (action.subType === 'BARGAIN_ASK' && kind === 'BEG' && step === 'CHOOSE') {
    if (!isAmount(action.amount, getBegLimit(next.teams[teamId].coins))) return false;
    bargain.asks = { ...bargain.asks, [teamId]: action.amount };
  } else if (action.subType === 'BARGAIN_GIVE' && kind === 'BEG' && step === 'GIVE') {
    const budget = getGiftBudget(next.teams[teamId].coins);
    const gifts = bargain.fallen.map((tid) => action.gifts?.[tid] ?? 0);
    if (!gifts.every((gift) => isAmount(gift, budget))) return false;
    if (gifts.reduce((sum, gift) => sum + gift, 0) > budget) return false;
    bargain.gifts = Object.fromEntries(bargain.fallen.map((tid, i) => [tid, gifts[i]]));
  } else {
    return false;
  }

  const isSettled =
    getBargainDeciders(bargain).every((tid) => hasDecided(bargain, tid)) ||
    // With nobody left to drag there is nothing left to choose
    (kind === 'DRAG' && getFreeFriends(bargain).length === 0);
  if (isSettled) closeBargainStep(next, now);
  return true;
}
