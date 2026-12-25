import type {
  ElfAuctionState,
  KrampusGameState,
  OpeningMoney,
  OpeningMoneyStep,
  TeamId,
} from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { normalizeTeamMembers } from './rosterLogic';

/** Paid for each child in red or green. */
export const BRIGHT_REWARD = 50;
/** Taken for each child with nothing on its head. */
export const BARE_HEAD_FINE = 50;
/** Paid for each camper who came as the only one of their department. */
export const LONE_REWARD = 150;
export const LONE_CAMPERS = ['แสตมป์', 'โตโต้', 'หมิง'];
export const MAX_COUNTED = 30;

export const OPENING_STEPS: OpeningMoneyStep[] = [
  'START',
  'BRIGHT_CALL',
  'BRIGHT_PAID',
  'BARE_CALL',
  'BARE_PAID',
  'LONE',
];

const isAtLeast = (opening: OpeningMoney, step: OpeningMoneyStep) =>
  OPENING_STEPS.indexOf(opening.step) >= OPENING_STEPS.indexOf(step);

export const NO_COUNTS: Record<TeamId, number> = { team1: 0, team2: 0, team3: 0, team4: 0 };

export interface OpeningLine {
  id: 'BRIGHT' | 'BARE' | 'LONE';
  delta: number;
  /** How many children it is for */
  count: number;
}

/** What Krampus's announcements have given a gang and taken from it so far. */
export function getOpeningLines(
  auction: Pick<ElfAuctionState, 'opening'> | null | undefined,
  tid: TeamId
): OpeningLine[] {
  const opening = auction?.opening;
  if (!opening) return [];
  const lines: OpeningLine[] = [];
  const add = (id: OpeningLine['id'], step: OpeningMoneyStep, count: number, each: number) => {
    if (isAtLeast(opening, step)) lines.push({ id, count, delta: count * each });
  };
  add('BRIGHT', 'BRIGHT_PAID', opening.bright[tid] ?? 0, BRIGHT_REWARD);
  add('BARE', 'BARE_PAID', opening.bare[tid] ?? 0, -BARE_HEAD_FINE);
  add('LONE', 'LONE', opening.lone[tid]?.length ?? 0, LONE_REWARD);
  return lines;
}

export function getOpeningBonus(
  auction: Pick<ElfAuctionState, 'opening'> | null | undefined,
  tid: TeamId
): number {
  return getOpeningLines(auction, tid).reduce((sum, line) => sum + line.delta, 0);
}

/** The lone campers, wherever the GM has put them. */
export function findLoneCampers(
  state: Pick<KrampusGameState, 'teams' | 'defaultRosters'>
): Partial<Record<TeamId, string[]>> {
  const found: Partial<Record<TeamId, string[]>> = {};
  for (const tid of TEAM_ORDER) {
    const names = normalizeTeamMembers(state.teams[tid], state.defaultRosters?.[tid])
      .map((member) => member.name)
      .filter((name) => LONE_CAMPERS.includes(name));
    if (names.length) found[tid] = names;
  }
  return found;
}

const REASONS: Record<OpeningLine['id'], string> = {
  BRIGHT: 'ใส่สีแดงหรือสีเขียว',
  BARE: 'ไม่ใส่เครื่องหัว',
  LONE: 'ลูกค่ายที่มาคนเดียวในภาค',
};

/** Goes on to the next announcement, or to what it pays, and moves the money. */
export function advanceOpeningMoney(prev: KrampusGameState, now: number): KrampusGameState {
  const auction = prev.elfAuction;
  if (auction?.phase !== 'DONE') return prev;
  if (!auction.opening) {
    return {
      ...prev,
      elfAuction: {
        ...auction,
        opening: { step: 'START', bright: { ...NO_COUNTS }, bare: { ...NO_COUNTS }, lone: {} },
      },
    };
  }
  const step = OPENING_STEPS[OPENING_STEPS.indexOf(auction.opening.step) + 1];
  if (!step) return prev;
  const next = structuredClone(prev);
  const opening = next.elfAuction!.opening!;
  opening.step = step;
  if (step === 'LONE') opening.lone = findLoneCampers(prev);
  const prevBalances = Object.fromEntries(
    TEAM_ORDER.map((tid) => [tid, prev.teams[tid].coins])
  ) as Record<TeamId, number>;
  for (const tid of TEAM_ORDER) {
    const delta = getOpeningBonus(next.elfAuction, tid) - getOpeningBonus(auction, tid);
    if (!delta) continue;
    next.teams[tid].coins += delta;
    const line = getOpeningLines(next.elfAuction, tid).at(-1)!;
    next.transactions.unshift({
      id: `tx-opening-${line.id}-${tid}-${now}`,
      timestamp: now,
      teamId: tid,
      delta,
      reason: `${REASONS[line.id]} ${line.count} คน`,
      prevBalances,
    });
  }
  next.transactions = next.transactions.slice(0, 50);
  return next;
}

/** The GM's count of children for the announcement that is up. */
export function setOpeningCount(
  prev: KrampusGameState,
  tid: TeamId,
  count: number
): KrampusGameState {
  const auction = prev.elfAuction;
  const opening = auction?.opening;
  const key =
    opening?.step === 'BRIGHT_CALL' ? 'bright' : opening?.step === 'BARE_CALL' ? 'bare' : null;
  if (!auction || !opening || !key) return prev;
  const counted = Math.min(MAX_COUNTED, Math.max(0, Math.round(count)));
  return {
    ...prev,
    elfAuction: { ...auction, opening: { ...opening, [key]: { ...opening[key], [tid]: counted } } },
  };
}

/** The counts of the announcement that is up, or null when none is waiting for a count. */
export function getOpenCounts(opening?: OpeningMoney | null): Record<TeamId, number> | null {
  if (opening?.step === 'BRIGHT_CALL') return opening.bright;
  if (opening?.step === 'BARE_CALL') return opening.bare;
  return null;
}
