import { ElfGame, ElfId, ElfPowerId, GameStage, KrampusGameState, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';

const GAME_OF_STAGE: Partial<Record<GameStage, ElfGame>> = {
  POLL_MINE: 1,
  TIMEJINX: 2,
  QUIXORT: 3,
  TRIVIA_MURDER: 4,
};

/** What each elf does in each game. Told only once that game starts. */
export const ELF_POWERS: Record<ElfId, Record<ElfGame, string>> = {
  OMSIN: {
    1: 'กดก่อนเปิดประตู ถ้าถูก ได้เงิน\u00a02\u00a0เท่า ใช้ได้\u00a01\u00a0ครั้ง',
    2: 'กดก่อนตอบ ถ้าข้อนั้นได้เงิน แถมให้อีก 200\u00a0฿ ใช้ได้\u00a02\u00a0ครั้ง',
    3: 'ตอนเรียงหรือถือคำตอบ กดไว้ก่อนตรวจ ผิดไม่เกิน 2\u00a0ช่อง แถมให้ 200\u00a0฿ ใช้ได้\u00a01\u00a0ครั้ง',
    4: 'ภาษีคนงก จ่ายแค่ครึ่งเดียว บันไดขั้นแรก ซื้อได้ครึ่งราคา',
  },
  RAIN: {
    1: 'เจอกับดักครั้งแรก ได้เปิดอีกบาน',
    2: 'ซื้อเวลาเพิ่มฟรี 2\u00a0ครั้ง',
    3: 'ตอนเรียง ซื้อเวลาเพิ่มฟรี 1\u00a0ครั้ง',
    4: 'ตอนตอบคำถามบนลานประหาร ซื้อเวลาเพิ่มฟรี 2\u00a0ครั้ง',
  },
  TO: {
    1: 'เจอกับดักครั้งแรก ไฟไม่ดับ',
    2: 'รับกับดักแทนให้ 1\u00a0ลูก แล้วถ้ากดก่อนตอบ ทายพลาดก็ไม่เสียเงิน 1\u00a0ครั้ง',
    3: 'ตอนเรียง กันไฟดับให้ 1\u00a0ครั้ง ตอนถือคำตอบ ข้าสาปไม่ได้',
    4: 'แพ้มินิเกมครั้งแรก ไม่เสียหัวใจ โดนดึงขาบนบันได ก็กันให้ 1\u00a0ครั้ง',
  },
  AI: {
    1: 'ส่องประตูให้ 1\u00a0บาน ว่ามีกับดักรึเปล่า',
    2: 'กระซิบว่า คำตอบอยู่ครึ่งไหน ใช้ได้\u00a02\u00a0ข้อ',
    3: 'ตอนเรียง บอกช่องที่ถูก ให้ทีละใบ ใช้ได้\u00a02\u00a0ครั้ง',
    4: 'บนลานประหาร ตัดข้อผิดให้ 1\u00a0ข้อ บนบันได เช็คให้ 1\u00a0ข้อ ว่าจริงมั้ย',
  },
};

/** How often each power works, per game. The count starts again in every game. */
const ELF_KITS: Record<ElfId, Record<ElfGame, Partial<Record<ElfPowerId, number>>>> = {
  OMSIN: { 1: { DOOR_DOUBLE: 1 }, 2: { GUESS_BONUS: 2 }, 3: { SORT_BONUS: 1 }, 4: { TAX_HALF: 1, STEP_HALF: 1 } },
  RAIN: { 1: { DOOR_AGAIN: 1 }, 2: { FREE_TIME: 2 }, 3: { FREE_TIME: 1 }, 4: { FREE_TIME: 2 } },
  TO: {
    1: { DOOR_GUARD: 1 },
    2: { TRAP_GUARD: 1, GUESS_GUARD: 1 },
    3: { DARK_GUARD: 1, CURSE_GUARD: 1 },
    4: { HEART_GUARD: 1, PULL_GUARD: 1 },
  },
  AI: { 1: { DOOR_PEEK: 1 }, 2: { HALF: 2 }, 3: { SLOT: 2 }, 4: { CROSS_OUT: 1, TRUTH: 1 } },
};

/** What the button of each power says. The others work by themselves. */
export const ELF_BUTTONS: Partial<Record<ElfPowerId, string>> = {
  DOOR_DOUBLE: 'บานนี้ขอเงิน 2 เท่า',
  GUESS_BONUS: 'ข้อนี้ขอแถม 200 ฿',
  SORT_BONUS: 'รอบนี้ขอแถม 200 ฿',
  GUESS_GUARD: 'ข้อนี้ขอกันเสียเงิน',
  DOOR_PEEK: 'ส่องประตูบานไหนดี',
  HALF: 'ขอรู้ว่าอยู่ครึ่งไหน',
  SLOT: 'ขอรู้ช่องที่ถูก 1 ใบ',
  CROSS_OUT: 'ตัดข้อผิดให้ที',
  TRUTH: 'เช็คข้อไหนดี',
};

/** What the gang reads after it has asked for help with this question. */
export const ELF_ARMED_TEXT: Partial<Record<ElfPowerId, string>> = {
  DOOR_DOUBLE: 'บานนี้ถ้าถูก ได้เงิน 2 เท่า',
  GUESS_BONUS: 'ข้อนี้ถ้าได้เงิน แถมอีก 200 ฿',
  SORT_BONUS: 'รอบนี้ถ้าผิดไม่เกิน 2 ช่อง แถมอีก 200 ฿',
  GUESS_GUARD: 'ข้อนี้ทายพลาดก็ไม่เสียเงิน แต่ต้องตอบนะ',
};

export function getElfGame(round: Pick<RoundConfig, 'gameStage'>): ElfGame | null {
  return GAME_OF_STAGE[round.gameStage] ?? null;
}

type Helped = Pick<Team, 'elf' | 'elfSpent'>;

/** How often the gang's elf can still use this power in this game. */
export function countElfPower(team: Helped | undefined, power: ElfPowerId, game: ElfGame | null): number {
  if (!team?.elf || !game) return 0;
  const spent = (team.elfSpent ?? []).filter((p) => p === power).length;
  return Math.max(0, (ELF_KITS[team.elf][game][power] ?? 0) - spent);
}

export const hasElfPower = (team: Helped | undefined, power: ElfPowerId, game: ElfGame | null): boolean =>
  countElfPower(team, power, game) > 0;

/** Whether the elf has nothing left to give in this game. */
export const isElfTired = (team: Helped, game: ElfGame): boolean =>
  Boolean(team.elf) &&
  (Object.keys(ELF_KITS[team.elf!][game]) as ElfPowerId[]).every((power) => !hasElfPower(team, power, game));

/** Mutates `team`. */
export function spendElfPower(team: Pick<Team, 'elfSpent'>, power: ElfPowerId): void {
  team.elfSpent = [...(team.elfSpent ?? []), power];
}

export interface ToyFactoryHelp {
  sortBonus: boolean;
  holdBonus: boolean;
  noCurse: boolean;
}

/** The elves' help in a Game 3 round. The curse needs no counting: each gang holds the cards once. */
export function getToyFactoryElfHelp(
  { teams, round }: Pick<KrampusGameState, 'teams' | 'round'>,
  pair: { sortingTeamId: TeamId; holdingTeamId: TeamId } | undefined
): ToyFactoryHelp {
  const hasAsked = (tid: TeamId | undefined) => Boolean(tid && round.elfArmed?.[tid] === 'SORT_BONUS');
  return {
    sortBonus: hasAsked(pair?.sortingTeamId),
    holdBonus: hasAsked(pair?.holdingTeamId),
    noCurse: Boolean(pair && teams[pair.holdingTeamId]?.elf === 'TO'),
  };
}

/** Changes whenever the elves' help stops being about what is on screen. */
function getElfScope(round: RoundConfig): string {
  return [
    round.gameStage,
    round.questionText,
    round.eightDoorsSubRound,
    round.chronoSubRound,
    round.snakeDraftIndex,
    round.toyFactory?.roundIndex,
    round.lastMan?.part1Round,
    round.lastMan?.part2QuestionIndex,
  ].join('|');
}

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Runs on every Host commit: shows the elves' powers on entering a game, takes the page away once
 * play starts, and forgets what the elves were asked once the next question is up.
 */
export function trackElfPowers(prev: KrampusGameState, next: KrampusGameState): KrampusGameState {
  if (!TEAM_ORDER.some((tid) => next.teams[tid]?.elf)) return next;
  const game = getElfGame(next.round);
  const isEntering = game !== null && game !== getElfGame(prev.round);
  let { round, teams } = next;

  if (isEntering) {
    teams = { ...teams };
    for (const tid of TEAM_ORDER) teams[tid] = { ...teams[tid], elfSpent: [] };
    round = { ...round, elfIntro: true, elfHint: null, elfArmed: undefined };
  } else if (round.elfIntro && (game === null || round.status !== 'IDLE')) {
    round = { ...round, elfIntro: false };
  }

  if (!isEntering && getElfScope(prev.round) !== getElfScope(round)) {
    if (round.elfHint && isSame(round.elfHint, prev.round.elfHint)) round = { ...round, elfHint: null };
    if (round.elfArmed && isSame(round.elfArmed, prev.round.elfArmed)) round = { ...round, elfArmed: undefined };
  }

  return round === next.round && teams === next.teams ? next : { ...next, round, teams };
}
