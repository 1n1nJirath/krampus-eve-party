import { START_COINS } from './money';
import { ElfAuctionState, ElfId, ElfSale, KrampusGameState, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getOpeningBonus } from './openingMoney';

export const ELF_BUDGET = 300;
export const ELF_START_PRICE = 100;
export const ELF_BID_STEP = 10;
export const ELF_COUNTDOWN_MS = 5_000;
/** How long the screens shuffle the elves before one is lit. */
export const ELF_DRAW_MS = 4_500;

export const ELF_ORDER: ElfId[] = ['AI', 'OMSIN', 'RAIN', 'TO'];

/** `verse` is a riddle in four lines. It only hints at what the elf is good at; the power itself is shown when each game starts. */
export const ELVES: Record<ElfId, { name: string; verse: string[] }> = {
  AI: {
    name: 'เอลฟ์ไอ๊',
    verse: [
      'ยามฟ้ามืดคนหลับเธอกลับตื่น',
      'พลิกทั้งคืนแผ่นบางอย่างสงสัย',
      'ใครหลงทางตรงไหนอยู่ไม่ไกล',
      'เห็นแสงไฟแล้วเงี่ยหูจะรู้เอง',
    ],
  },
  OMSIN: {
    name: 'เอลฟ์ออมสิน',
    verse: [
      'เสียงกรุ๊งกริ๊งกลิ้งไกลเขาได้ยิน',
      'เก็บทุกชิ้นใส่ถุงจนตุงหนา',
      'ของกลมกลมก้มหยิบเพียงพริบตา',
      'ยิ่งนานมาถุงยิ่งหนักน่ารักจัง',
    ],
  },
  RAIN: {
    name: 'เอลฟ์เรน',
    verse: [
      'เม็ดละเอียดร่วงรินไม่สิ้นสาย',
      'ใครวุ่นวายเขาเอนนอนผ่อนใจเฉย',
      'เพื่อนร้องว่าช้าไปแล้วไม่ทันเลย',
      'เขาก็เอ่ยว่ายังอีกตั้งนาน',
    ],
  },
  TO: {
    name: 'เอลฟ์โต้',
    verse: [
      'ยืนขวางหน้าตาขวางอยู่กลางฝน',
      'ลมพัดจนคนวิ่งเขานิ่งเฉย',
      'เขี้ยวก็มาเล็บก็มาไม่ว่าเลย',
      'แผลที่เคยเป็นของเราเขาเอาไป',
    ],
  },
};

export const ELF_BLOCKED_HEART_TEXT = '🛡️ เอลฟ์โต้รับแทน! หัวใจอยู่ครบ';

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

/**
 * What the last team pays for the last elf: as much as the dearest one so far, the bid on the table
 * included. Waiting for the others to finish is then never the cheap way to get an elf.
 */
export function getLastElfPrice(auction: ElfAuctionState): number {
  const sold = Object.values(auction.sales).map((sale) => sale?.price ?? 0);
  return Math.max(ELF_START_PRICE, auction.price, ...sold);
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

/** Nothing has been played yet: the gangs are at the gate, in the auction or on the first map. */
export function isBeforeFirstGame({ round, clearedStages, mapStop }: KrampusGameState): boolean {
  return (
    !clearedStages?.length &&
    !mapStop &&
    (round.gameStage === 'LOBBY' || round.gameStage === 'WORLD_MAP')
  );
}

/**
 * Before the money page after the auction the gangs only hold their auction money. A skipped auction
 * has no such page, so there the starting money counts from the end of the auction.
 */
export function isBeforeStartMoney(state: KrampusGameState): boolean {
  const { round, elfAuction } = state;
  const isAtGate =
    round.gameStage === 'LOBBY' || round.introStep === 'AUCTION' || round.introStep === 'MANSION';
  const isSkipped = elfAuction?.phase === 'DONE' && Object.keys(elfAuction.sales ?? {}).length === 0;
  return isBeforeFirstGame(state) && isAtGate && !elfAuction?.opening && !isSkipped;
}

/** What the GM has given to or taken from a gang by hand before the first game. */
export function getGmOpeningChange(
  { teams, elfAuction }: Pick<KrampusGameState, 'teams' | 'elfAuction'>,
  teamId: TeamId
): number {
  const handedOut =
    START_COINS + getElfLeftover({ elfAuction }, teamId) + getOpeningBonus(elfAuction, teamId);
  return teams[teamId].coins - handedOut;
}

/**
 * Money every screen shows: only what the big screen has handed out so far, and what the GM has
 * changed by hand. `coins` holds the starting 2,000 ฿ from the beginning; the auction money comes
 * when the auction opens.
 */
export function getShownMoney(state: KrampusGameState, teamId: TeamId): number {
  if (!isBeforeStartMoney(state)) return state.teams[teamId].coins ?? 0;
  const auctionMoney = getSaleOf(state, teamId)
    ? getElfLeftover(state, teamId)
    : state.elfAuction
      ? ELF_BUDGET
      : 0;
  return auctionMoney + getGmOpeningChange(state, teamId);
}

/** The gangs with the money the screens show, for pages that compare them. */
export function getTeamsWithShownMoney(state: KrampusGameState): Record<TeamId, Team> {
  if (!isBeforeStartMoney(state)) return state.teams;
  const teams = { ...state.teams };
  for (const tid of TEAM_ORDER) teams[tid] = { ...teams[tid], coins: getShownMoney(state, tid) };
  return teams;
}

/**
 * Entering Game 1 the first time, a gang keeps the money it came with. Playing it again starts from
 * the starting money and what the auction and the announcements gave.
 */
export function withElfStart(
  state: KrampusGameState,
  team: Team,
  base: { coins: number; torches: number }
): Team {
  const torches = base.torches + (team.elf === 'AI' ? 1 : 0);
  return {
    ...team,
    coins: isBeforeFirstGame(state)
      ? team.coins
      : base.coins + getElfLeftover(state, team.id) + getOpeningBonus(state.elfAuction, team.id),
    shields: torches,
    candles: torches,
    elfUsedIn: [],
  };
}

/**
 * Opens the auction from the start, taking back anything an earlier run handed out. After a game has
 * been played, every gang goes in with the starting money again.
 */
export function startElfAuction(prev: KrampusGameState): KrampusGameState {
  const next = clearElfAuction(prev);
  if (!isBeforeFirstGame(prev)) {
    for (const tid of TEAM_ORDER) next.teams[tid].coins = START_COINS;
  }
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
    team.coins -= getElfLeftover(prev, tid) + getOpeningBonus(prev.elfAuction, tid);
    delete team.elf;
    delete team.elfUsedIn;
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
  team.elfUsedIn = [];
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

/** Opens bidding for the drawn elf. The last team has no rival, so its price is set. */
export function openElfBidding(prev: KrampusGameState, now: number): KrampusGameState {
  const auction = prev.elfAuction;
  if (auction?.phase !== 'DRAWING') return prev;
  const buyers = getTeamsWithoutElf(prev);
  if (buyers.length === 1) {
    return sell(prev, { teamId: buyers[0], price: getLastElfPrice(auction), how: 'LAST' }, now);
  }
  return { ...prev, elfAuction: { ...auction, phase: 'BIDDING' } };
}

export function canTeamBid(state: KrampusGameState, teamId: TeamId): boolean {
  const auction = state.elfAuction;
  return (
    state.round.introStep === 'AUCTION' &&
    auction?.phase === 'BIDDING' &&
    !state.teams[teamId].elf &&
    auction.leader !== teamId
  );
}

/** Whether a team may name this price: any step of 10 from the lowest allowed up to the budget. */
export function isElfBidPriceValid(auction: ElfAuctionState, price: number): boolean {
  return (
    price >= getNextElfBid(auction) && price <= ELF_BUDGET && price % ELF_BID_STEP === 0
  );
}

/** The GM enters what a team called out. A bid that isn't allowed changes nothing. */
export function placeElfBid(
  prev: KrampusGameState,
  teamId: TeamId,
  price: number,
  now: number
): KrampusGameState {
  const auction = prev.elfAuction;
  if (!auction || !canTeamBid(prev, teamId) || !isElfBidPriceValid(auction, price)) return prev;
  if (price >= ELF_BUDGET) return sell(prev, { teamId, price, how: 'BID' }, now);
  return {
    ...prev,
    elfAuction: {
      ...auction,
      price,
      leader: teamId,
      countdownEndsAt: auction.countdownEndsAt === null ? null : now + ELF_COUNTDOWN_MS,
    },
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

/** Goes on without elves: the auction counts as done, with nothing sold. */
export function skipElfAuction(prev: KrampusGameState): KrampusGameState {
  const next = startElfAuction(prev);
  return { ...next, elfAuction: { ...next.elfAuction!, phase: 'DONE' } };
}
