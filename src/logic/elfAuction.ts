import { ElfAuctionState, ElfId, ElfSale, KrampusGameState, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';

export const ELF_BUDGET = 300;
export const ELF_START_PRICE = 100;
export const ELF_BID_STEP = 10;
export const ELF_COUNTDOWN_MS = 5_000;
/** A bid tapped in the last instant still has to travel to the Host. */
export const ELF_COUNTDOWN_GRACE_MS = 700;
/** How long the screens shuffle the elves before one is lit. */
export const ELF_DRAW_MS = 4_500;

export const ELF_ORDER: ElfId[] = ['AI', 'OMSIN', 'RAIN', 'TO'];

export const ELVES: Record<ElfId, { name: string; power: string; when: string }> = {
  AI: { name: 'เอลฟ์ไอ๊', power: 'แถมไฟให้อีก 1\u00a0ดวง', when: 'ใช้ในเกม 1 โถงประตู' },
  OMSIN: { name: 'เอลฟ์ออมสิน', power: 'ทายพลาดครั้งแรก เสียแค่ครึ่งเดียว', when: 'ใช้ในเกม 2 โรงหนัง' },
  RAIN: { name: 'เอลฟ์เรน', power: 'ซื้อเวลาเพิ่มฟรี 1\u00a0ครั้ง', when: 'ใช้ในเกม 2, 3 หรือ 4' },
  TO: { name: 'เอลฟ์โต้', power: 'รับเจ็บแทน 1\u00a0ครั้ง ไม่เสียหัวใจ', when: 'ใช้ในเกม 4 ลานประหาร' },
};

export const ELF_BLOCKED_HEART_TEXT = '🛡️ เอลฟ์โต้รับแทน! หัวใจอยู่ครบ';

export type ElfBidBlock = 'ELF_BID_CLOSED' | 'ELF_BID_HAS_ELF' | 'ELF_BID_LEADING' | 'ELF_BID_OUTBID';

/** Whether the team's elf still has its one-time help to give. */
export function hasElfPower(team: Team | undefined, elf: ElfId): boolean {
  return Boolean(team && team.elf === elf && !team.elfUsed);
}

export function getUnsoldElves(auction: ElfAuctionState): ElfId[] {
  return ELF_ORDER.filter((id) => !auction.sales[id]);
}

export function getTeamsWithoutElf(state: Pick<KrampusGameState, 'teams'>): TeamId[] {
  return TEAM_ORDER.filter((tid) => !state.teams[tid].elf);
}

/** The lowest price a new bid may name: the opening price first, then 10 above the leader. */
export function getNextElfBid(auction: ElfAuctionState): number {
  return auction.price ? auction.price + ELF_BID_STEP : ELF_START_PRICE;
}

function getSaleOf(
  state: Pick<KrampusGameState, 'elfAuction'>,
  teamId: TeamId
): ElfSale | undefined {
  return Object.values(state.elfAuction?.sales ?? {}).find((sale) => sale?.teamId === teamId);
}

/** Money left from the auction budget, which joins the team's starting money. */
export function getElfLeftover(
  state: Pick<KrampusGameState, 'elfAuction'>,
  teamId: TeamId
): number {
  const sale = getSaleOf(state, teamId);
  return sale ? ELF_BUDGET - sale.price : 0;
}

/**
 * Money the team's phone shows. The starting 1,000 ฿ is only introduced once the mansion opens, so
 * until then the phone shows the auction money alone, or nothing (null) when there is none.
 */
export function getShownMoney(state: KrampusGameState, teamId: TeamId): number | null {
  const { round, elfAuction, teams, clearedStages } = state;
  const isIntro =
    !clearedStages?.length &&
    (round.gameStage === 'LOBBY' ||
      (round.gameStage === 'WORLD_MAP' &&
        (round.introStep === 'AUCTION' || round.introStep === 'MANSION')));
  if (!isIntro) return teams[teamId].coins ?? 0;
  if (!elfAuction || round.gameStage === 'LOBBY') return null;
  return teams[teamId].elf ? getElfLeftover(state, teamId) : ELF_BUDGET;
}

/** Entering Game 1 resets every team, so what the auction gave them is added back here. */
export function withElfStart(
  state: Pick<KrampusGameState, 'elfAuction'>,
  team: Team,
  base: { coins: number; torches: number }
): Team {
  const torches = base.torches + (team.elf === 'AI' ? 1 : 0);
  return {
    ...team,
    coins: base.coins + getElfLeftover(state, team.id),
    shields: torches,
    candles: torches,
    elfUsed: false,
  };
}

/** Opens the auction from the start, taking back anything an earlier run handed out. */
export function startElfAuction(prev: KrampusGameState): KrampusGameState {
  const next = clearElfAuction(prev);
  return {
    ...next,
    elfAuction: {
      phase: 'OVERVIEW',
      current: null,
      drawnAt: null,
      price: 0,
      leader: null,
      countdownEndsAt: null,
      sales: {},
    },
  };
}

export function clearElfAuction(prev: KrampusGameState): KrampusGameState {
  const next = structuredClone(prev);
  for (const tid of TEAM_ORDER) {
    const team = next.teams[tid];
    team.coins -= getElfLeftover(prev, tid);
    delete team.elf;
    delete team.elfUsed;
  }
  next.elfAuction = null;
  return next;
}

/** Picks the next elf at random; which one comes out is not decided any earlier. */
export function drawNextElf(
  prev: KrampusGameState,
  now: number,
  rng: () => number = Math.random
): KrampusGameState {
  const auction = prev.elfAuction;
  if (!auction || (auction.phase !== 'OVERVIEW' && auction.phase !== 'SOLD')) return prev;
  const pool = getUnsoldElves(auction);
  if (pool.length === 0) return prev;
  return {
    ...prev,
    elfAuction: {
      ...auction,
      phase: 'DRAWING',
      current: pool[Math.floor(rng() * pool.length)],
      drawnAt: now,
      price: 0,
      leader: null,
      countdownEndsAt: null,
    },
  };
}

function sell(prev: KrampusGameState, sale: ElfSale, now: number): KrampusGameState {
  const elf = prev.elfAuction?.current;
  if (!elf) return prev;
  const next = structuredClone(prev);
  const team = next.teams[sale.teamId];
  const leftover = ELF_BUDGET - sale.price;
  team.elf = elf;
  team.elfUsed = false;
  team.coins += leftover;
  next.elfAuction = {
    ...next.elfAuction!,
    phase: 'SOLD',
    price: sale.price,
    leader: sale.teamId,
    countdownEndsAt: null,
    sales: { ...next.elfAuction!.sales, [elf]: sale },
  };
  next.transactions = [
    {
      id: `tx-elf-${elf}-${now}`,
      timestamp: now,
      teamId: sale.teamId,
      delta: leftover,
      reason: `ได้${ELVES[elf].name}มาในราคา ${sale.price} ฿`,
      prevBalances: {
        team1: prev.teams.team1.coins,
        team2: prev.teams.team2.coins,
        team3: prev.teams.team3.coins,
        team4: prev.teams.team4.coins,
      },
    },
    ...next.transactions,
  ].slice(0, 50);
  return next;
}

/** Opens bidding for the drawn elf. The last team has no rival, so it pays the opening price. */
export function openElfBidding(prev: KrampusGameState, now: number): KrampusGameState {
  const auction = prev.elfAuction;
  if (auction?.phase !== 'DRAWING') return prev;
  const buyers = getTeamsWithoutElf(prev);
  if (buyers.length === 1) {
    return sell(prev, { teamId: buyers[0], price: ELF_START_PRICE, how: 'LAST' }, now);
  }
  return { ...prev, elfAuction: { ...auction, phase: 'BIDDING' } };
}

/** Why the team can't bid now, or null when it can. */
export function getElfBidBlock(state: KrampusGameState, teamId: TeamId): ElfBidBlock | null {
  const auction = state.elfAuction;
  if (state.round.introStep !== 'AUCTION' || auction?.phase !== 'BIDDING') return 'ELF_BID_CLOSED';
  if (state.teams[teamId].elf) return 'ELF_BID_HAS_ELF';
  if (auction.leader === teamId) return 'ELF_BID_LEADING';
  return null;
}

/** Whether a team may name this price: any step of 10 from the lowest allowed up to the budget. */
export function isElfBidPriceValid(auction: ElfAuctionState, price: number): boolean {
  return (
    price >= getNextElfBid(auction) && price <= ELF_BUDGET && price % ELF_BID_STEP === 0
  );
}

/** `price` is what the team picked. It is refused once another team has reached or passed it. */
export function placeElfBid(
  prev: KrampusGameState,
  teamId: TeamId,
  price: number,
  now: number
): { state: KrampusGameState; block: ElfBidBlock | null } {
  const block = getElfBidBlock(prev, teamId);
  if (block) return { state: prev, block };
  const auction = prev.elfAuction!;
  if (!isElfBidPriceValid(auction, price)) return { state: prev, block: 'ELF_BID_OUTBID' };
  if (price >= ELF_BUDGET) {
    return { state: sell(prev, { teamId, price, how: 'BID' }, now), block: null };
  }
  return {
    state: {
      ...prev,
      elfAuction: {
        ...auction,
        price,
        leader: teamId,
        countdownEndsAt: auction.countdownEndsAt === null ? null : now + ELF_COUNTDOWN_MS,
      },
    },
    block: null,
  };
}

export function startElfCountdown(prev: KrampusGameState, now: number): KrampusGameState {
  const auction = prev.elfAuction;
  if (auction?.phase !== 'BIDDING' || auction.countdownEndsAt !== null) return prev;
  return { ...prev, elfAuction: { ...auction, countdownEndsAt: now + ELF_COUNTDOWN_MS } };
}

/** Closes the sale once the call has run out. With no bid at all, the elf picks a team itself. */
export function settleElfCountdown(
  prev: KrampusGameState,
  now: number,
  rng: () => number = Math.random
): KrampusGameState {
  const auction = prev.elfAuction;
  if (auction?.phase !== 'BIDDING' || auction.countdownEndsAt === null) return prev;
  if (now < auction.countdownEndsAt) return prev;
  if (auction.leader) {
    return sell(prev, { teamId: auction.leader, price: auction.price, how: 'BID' }, now);
  }
  const buyers = getTeamsWithoutElf(prev);
  const teamId = buyers[Math.floor(rng() * buyers.length)];
  return sell(prev, { teamId, price: ELF_START_PRICE, how: 'ELF_PICK' }, now);
}

export function finishElfAuction(prev: KrampusGameState): KrampusGameState {
  const auction = prev.elfAuction;
  if (auction?.phase !== 'SOLD' || getUnsoldElves(auction).length > 0) return prev;
  return { ...prev, elfAuction: { ...auction, phase: 'DONE' } };
}
