import type {
  KrampusGameState,
  LastManStandingState,
  StairsMystery,
  StairsPranks,
  StairsShowExtras,
  Team,
  TeamId,
} from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { hasElfPower, spendElfPower } from './elfPowers';
import { LAST_STEP, OCCUPIED_LAST_STEP } from './stairsWalk';

/*
 * The pranks on the way to the throne: steps with a surprise, gangs that pull each other down, run for double or
 * nothing, haunt each other's phones and bribe Krampus, and a throne that has to be held for one more question.
 */

export const MYSTERY_STEPS: readonly number[] = [6, 11, 16, 21];
const MYSTERY_MOVE = 2;
export const STAIRS_RUNS = 2;
export const STAIRS_PULL_SECONDS = 10;
export const STAIRS_HAUNT_SECONDS = 10;
/** A gang must have time left to answer after the ghost is gone. */
const HAUNT_MIN_SECONDS_LEFT = 20;
export const STAIRS_BRIBE_STEP = 50;
/** Where a gang lands that is thrown off the throne, and how many gangs that takes. */
export const THRONE_FALL_STEP = 22;
export const THRONE_KICKERS = 2;
const TIRED_CHANCE = 0.5;
const FLIP_CHANCE = 0.4;
const DARK_CHANCE = 0.4;

/** The rules as the phones, the big screen and the MC page tell them. */
export const STAIRS_RUN_RULE = `ก่อนขึ้นคำถาม เลือกได้ว่าจะเดินหรือวิ่ง วิ่งได้แก๊งละ ${STAIRS_RUNS} ครั้ง ถูกหมดขึ้น 2 เท่า พลาดข้อเดียวตกลง 1 ขั้น`;
export const STAIRS_PULL_RULE = `ตอบถูกหมด ได้ดึงแก๊งอื่นลง 1 ขั้น มีเวลาเลือก ${STAIRS_PULL_SECONDS} วิ`;
export const STAIRS_HAUNT_RULE = `วิญญาณหลอกแก๊งที่รอดได้ข้อละครั้ง บังจอมือถือ ${STAIRS_HAUNT_SECONDS} วิ`;
export const STAIRS_BRIBE_RULE = 'แอบยัดเงินให้ข้าได้ก่อนขึ้นคำถาม จ่ายหนักสุดข้าไม่จับ แต่ข้าเก็บเงินทุกแก๊งนะ';
export const STAIRS_MYSTERY_RULE = `ขั้น ${MYSTERY_STEPS.join(', ')} มีของแถม ใครหยุดตรงนั้น เดี๋ยวก็รู้~`;
export const STAIRS_THRONE_RULE = `ถึงขั้น ${LAST_STEP} แล้วต้องนั่งให้รอดอีก 1 ข้อ ถ้าแก๊งอื่นถูกหมด ${THRONE_KICKERS} แก๊งขึ้นไป โดนถีบลงขั้น ${THRONE_FALL_STEP}`;

const NO_PRANKS: StairsPranks = {
  runs: [],
  runsUsed: {},
  bribes: {},
  haunts: [],
  pullers: [],
  pulls: [],
  pullEndsAt: null,
  throne: null,
  hasFlipped: false,
  hasDarkened: false,
  show: null,
};

/** The pranks with everything that syncing leaves out while it is empty. */
export const getStairsPranks = (lms: LastManStandingState | undefined): StairsPranks => ({
  ...NO_PRANKS,
  ...lms?.stairs,
});

const update = (lms: LastManStandingState, change: Partial<StairsPranks>) => {
  lms.stairs = { ...getStairsPranks(lms), ...change };
};

/** Everybody but the gang on the throne has to answer. */
export const getStairsClimbers = (lms: LastManStandingState | undefined, active: TeamId[]) =>
  active.filter((tid) => tid !== getStairsPranks(lms).throne);

/** Between two questions, gangs make up their minds about the next one. */
export const isStairsChoiceOpen = (lms: LastManStandingState) =>
  lms.phase === 'PART2_STAIRCASE_PREVIEW' || lms.phase === 'PART2_REVEAL';

export const getRunsLeft = (lms: LastManStandingState, tid: TeamId) =>
  STAIRS_RUNS - (getStairsPranks(lms).runsUsed[tid] ?? 0);

export const canRun = (lms: LastManStandingState, tid: TeamId) =>
  isStairsChoiceOpen(lms) && getStairsPranks(lms).throne !== tid && getRunsLeft(lms, tid) > 0;

export function setStairsRun(lms: LastManStandingState, tid: TeamId, isRunning: unknown): boolean {
  if (!canRun(lms, tid)) return false;
  const others = getStairsPranks(lms).runs.filter((t) => t !== tid);
  update(lms, { runs: isRunning === true ? [...others, tid] : others });
  return true;
}

/** Krampus only takes money from those he could catch. */
export const canBribe = (lms: LastManStandingState, tid: TeamId) =>
  isStairsChoiceOpen(lms) && getStairsPranks(lms).throne !== tid && !lms.teamStates[tid]?.isGhost;

export function setStairsBribe(
  lms: LastManStandingState,
  tid: TeamId,
  coins: number,
  amount: unknown
): boolean {
  if (!canBribe(lms, tid) || typeof amount !== 'number') return false;
  if (amount < 0 || amount > coins || amount % STAIRS_BRIBE_STEP !== 0) return false;
  update(lms, { bribes: { ...getStairsPranks(lms).bribes, [tid]: amount } });
  return true;
}

/** Living gangs that a ghost may still haunt during this question. */
export function getHauntTargets(state: KrampusGameState, by: TeamId, now: number): TeamId[] {
  const { round, teams, submissions } = state;
  const lms = round.lastMan;
  if (!lms || lms.phase !== 'PART2_QUESTION' || round.status !== 'ACTIVE') return [];
  const { haunts, throne } = getStairsPranks(lms);
  const secondsLeft = ((round.timerEndAt ?? 0) - now) / 1000;
  if (!lms.teamStates[by]?.isGhost || haunts.some((h) => h.by === by)) return [];
  if (secondsLeft < HAUNT_MIN_SECONDS_LEFT) return [];
  return getActiveTeamIds(teams).filter(
    (tid) =>
      !lms.teamStates[tid]?.isGhost &&
      tid !== throne &&
      !submissions[tid] &&
      !haunts.some((h) => h.target === tid)
  );
}

export function hauntOnStairs(
  state: KrampusGameState,
  by: TeamId,
  target: unknown,
  now: number
): boolean {
  if (!getHauntTargets(state, by, now).includes(target as TeamId)) return false;
  const lms = state.round.lastMan!;
  const haunt = { by, target: target as TeamId, endsAt: now + STAIRS_HAUNT_SECONDS * 1000 };
  update(lms, { haunts: [...getStairsPranks(lms).haunts, haunt] });
  return true;
}

const stepDown = (lms: LastManStandingState, tid: TeamId) => {
  const { step, isGhost } = lms.teamStates[tid];
  // Ghosts float above the rubble
  return Math.max(isGhost ? Math.min(step, lms.krampusStep) : 0, step - 1);
};

/** Gangs that one with every statement right may still pull down a step. */
export function getPullTargets(
  lms: LastManStandingState,
  active: TeamId[],
  by: TeamId,
  now: number
): TeamId[] {
  const { pullers, pulls, pullEndsAt, throne } = getStairsPranks(lms);
  if (lms.phase !== 'PART2_REVEAL' || !pullers.includes(by) || pulls.some((p) => p.by === by)) return [];
  if (pullEndsAt === null || now > pullEndsAt) return [];
  return active.filter(
    (tid) =>
      tid !== by &&
      tid !== throne &&
      !pulls.some((p) => p.target === tid) &&
      stepDown(lms, tid) < lms.teamStates[tid].step
  );
}

/** Gangs that are still choosing whom to pull. */
export const getWaitingPullers = (lms: LastManStandingState, active: TeamId[], now: number) =>
  active.filter((tid) => getPullTargets(lms, active, tid, now).length > 0);

export function pullOnStairs(
  lms: LastManStandingState,
  active: TeamId[],
  by: TeamId,
  target: unknown,
  now: number,
  teams?: Record<TeamId, Team>
): boolean {
  if (!getPullTargets(lms, active, by, now).includes(target as TeamId)) return false;
  const tid = target as TeamId;
  // Elf To holds on to its gang once
  const isBlocked = hasElfPower(teams?.[tid], 'PULL_GUARD', 4);
  if (isBlocked) spendElfPower(teams![tid], 'PULL_GUARD');
  else lms.teamStates[tid].step = stepDown(lms, tid);
  update(lms, { pulls: [...getStairsPranks(lms).pulls, { by, target: tid, ...(isBlocked ? { isBlocked } : {}) }] });
  return true;
}

/** Opens the surprise under every gang that has stopped on a mystery step, and moves them. */
export function openMysterySteps(
  lms: LastManStandingState,
  active: TeamId[],
  random: () => number
): StairsMystery[] {
  const stepOf = (tid: TeamId) => lms.teamStates[tid].step;
  const landed = active.filter((tid) => MYSTERY_STEPS.includes(stepOf(tid)));
  const moved = new Set<TeamId>();
  return landed.flatMap((teamId): StairsMystery[] => {
    // Swapped away by somebody else before its own step opened
    if (moved.has(teamId)) return [];
    const step = stepOf(teamId);
    const partner = active
      .filter((tid) => stepOf(tid) !== step && stepOf(tid) < LAST_STEP)
      .sort((a, b) => Math.abs(stepOf(a) - step) - Math.abs(stepOf(b) - step))[0];
    const effects = ['UP', 'DOWN', ...(partner ? ['SWAP'] : [])] as StairsMystery['effect'][];
    const effect = effects[Math.floor(random() * effects.length)];
    moved.add(teamId);
    if (effect === 'SWAP') {
      const to = stepOf(partner);
      lms.teamStates[teamId].step = to;
      lms.teamStates[partner].step = step;
      moved.add(partner);
      return [{ teamId, step, effect, to, withTeamId: partner }];
    }
    const to = step + (effect === 'UP' ? MYSTERY_MOVE : -MYSTERY_MOVE);
    lms.teamStates[teamId].step = to;
    return [{ teamId, step, effect, to }];
  });
}

/** Krampus takes everybody's money, but only spares the one that paid the most. Nobody, if two paid the same. */
export function collectBribes(
  teams: Record<string, { coins: number }>,
  bribes: Partial<Record<TeamId, number>>
): Pick<StairsShowExtras, 'bribes' | 'briber'> {
  const paid = Object.fromEntries(
    (Object.keys(bribes) as TeamId[])
      .map((tid) => [tid, Math.min(bribes[tid] ?? 0, Math.max(0, teams[tid].coins))] as const)
      .filter(([, amount]) => amount > 0)
  ) as Partial<Record<TeamId, number>>;
  const givers = Object.keys(paid) as TeamId[];
  if (givers.length === 0) return {};
  givers.forEach((tid) => {
    teams[tid].coins -= paid[tid]!;
  });
  const most = Math.max(...givers.map((tid) => paid[tid]!));
  const highest = givers.filter((tid) => paid[tid] === most);
  return { bribes: paid, briber: highest.length === 1 ? highest[0] : null };
}

/** The step in front of Krampus, where he puts a gang down that has paid him. */
export const getSparedStep = (krampusStep: number) =>
  Math.min(OCCUPIED_LAST_STEP, Math.floor(krampusStep) + 1);

/** Which tricks he plays on the eyes this time. The lie and the darkness come once per game, never together. */
export function pickEyeTricks(
  lms: LastManStandingState,
  isTrue: boolean[],
  random: () => number
): Pick<StairsShowExtras, 'isTired' | 'flip' | 'dark'> {
  const { hasFlipped, hasDarkened } = getStairsPranks(lms);
  const isLucky = (chance: number) => random() >= 1 - chance;
  const tricks: ReturnType<typeof pickEyeTricks> = isLucky(TIRED_CHANCE) ? { isTired: true } : {};
  // Statements that every gang gets to answer
  const lies = [0, 1].filter((i) => isTrue[i] === false);
  if (!hasFlipped && lies.length > 0 && isLucky(FLIP_CHANCE)) {
    tricks.flip = lies[Math.floor(random() * lies.length)];
  } else if (!hasDarkened && isLucky(DARK_CHANCE)) {
    tricks.dark = Math.floor(random() * 2);
  }
  return tricks;
}
