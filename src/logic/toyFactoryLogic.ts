import { chargeNoAnswer } from './noAnswer';
import { getActiveTeamIds } from '../data/initialData';
import { getRoom3Label } from './stageNames';
import { getCardHolders } from './cardHolders';
import { ELF_BONUS } from './elfMoney';
import { getToyFactoryElfHelp, hasElfPower, spendElfPower, type ToyFactoryHelp } from './elfPowers';
import { getQuestionsForMode } from './questionModeLogic';
import {
  KrampusGameState,
  TeamId,
  ToyFactoryAssignment,
  ToyFactoryItem,
  ToyFactoryPhase,
  ToyFactoryRevealSlot,
  ToyFactoryState,
} from '../types/game';

export const TOY_FACTORY_PREP_SECONDS = 60;
export const TOY_FACTORY_PREP_MS = 60000;
export const SORTING_DURATION_SEC = 120;
export const TOY_FACTORY_SORTING_DEFAULT_SECONDS = SORTING_DURATION_SEC;
export const GAME3_CATEGORY_REVEAL_MS = 3200;
export const BLACKOUT_DURATION_SEC = 20;
export const GAME3_BLACKOUT_DURATION_MS = BLACKOUT_DURATION_SEC * 1000;
export const GAME3_SECRET_TIME_CUT_MS = 10000;
export const GAME3_BLACKOUT_LOCKOUT_SECONDS = 60;
export const GAME3_KRAMPUS_BLACKOUT_AT_SECONDS = 75;
export const GAME3_BASE_REWARD = 600;
export const GAME3_PERFECT_BONUS = 200;
export const GAME3_MAX_REWARD = GAME3_BASE_REWARD + GAME3_PERFECT_BONUS;
export const GAME3_PENALTY_PER_WRONG_SLOT = 50;
export const GAME3_HOLDING_REWARD = 300;
export const GAME3_MAX_WRONG_FOR_HOLDING_REWARD = 2;
export const GAME3_MAX_WRONG_WITHOUT_CURSE = 3;
export const GAME3_SABOTEUR_CO_SORT_REWARD = Math.floor(GAME3_MAX_REWARD * 0.5); // +400 ฿ (all-or-nothing 12/12)

/**
 * Formats Game 3 sorting direction without duplicating "เรียงจาก" or the unit suffix `(ตร.ม.)`.
 */
export function formatToyFactoryDirection(direction?: string, unitLabel?: string): string {
  const rawDir = (direction || '').trim();
  const cleanDir = rawDir
    ? rawDir.startsWith('เรียงจาก')
      ? rawDir
      : `เรียงจาก ${rawDir}`
    : 'เรียงจาก น้อยสุด ➔ มากสุด';
  const unit = (unitLabel || '').trim();
  if (!unit) return cleanDir;
  if (cleanDir.includes(`(${unit})`)) {
    return cleanDir;
  }
  return `${cleanDir} (${unit})`;
}

/** "เรียงจาก น้อยสุด ➔ มากสุด (คน)" as it would be said aloud. */
export function sayToyFactoryDirection(direction: string): string {
  return direction
    .replace(/(\d)\s*➔\s*(\d)/, '$1 ถึง $2')
    .replace(/\s*➔\s*/, 'ไป')
    .replace(/^เรียงจาก\s+(เรียง)?/, (_, repeated) => repeated ?? 'เรียงจาก');
}

/**
 * Pure check for whether the Toy Factory 60s Memorization timer window is currently open (> 0s left).
 * The exact moment the 60s prep timer reaches 0 (`nowMs >= prepEndsAt`), returns false.
 */
export function isToyFactoryPeekWindowOpen(
  phase: ToyFactoryPhase | undefined,
  nowMs: number,
  prepEndsAt: number | null | undefined
): boolean {
  if (phase === 'PREP_10S') {
    return typeof prepEndsAt === 'number' && nowMs < prepEndsAt;
  }
  return false;
}

/**
 * Pure check for whether the 12-second Clock Blackout visual effect is currently active.
 */
export function isToyFactoryBlackoutActive(
  tf: Pick<ToyFactoryState, 'blackoutEndAt'> | null | undefined,
  nowMs: number
): boolean {
  return typeof tf?.blackoutEndAt === 'number' && nowMs < tf.blackoutEndAt;
}

/**
 * Pure check for whether assigned Toy Factory item text is allowed to be mounted in the `/play` DOM.
 */
export function shouldMountToyFactoryItems(params: {
  phase: ToyFactoryPhase | undefined;
  nowMs: number;
  prepEndsAt: number | null | undefined;
  isHoldingReveal?: boolean;
  isWindowFocused?: boolean;
  game3CardsUnlocked?: boolean;
}): boolean {
  if (params.game3CardsUnlocked) {
    return true;
  }
  if (params.isWindowFocused === false) {
    return false;
  }
  if (params.isHoldingReveal === false) {
    return false;
  }
  return isToyFactoryPeekWindowOpen(params.phase, params.nowMs, params.prepEndsAt);
}

/**
 * Pure check for whether an item is a `? ตัวป่วน` Chaos Disruptor wildcard.
 */
export function isToyFactoryWildcard(
  item: { isMysteryWildcard?: boolean; isMystery?: boolean } | null | undefined
): boolean {
  return Boolean(item?.isMysteryWildcard ?? item?.isMystery);
}

export function buildToyFactoryAssignments(
  roster: string[],
  items: ToyFactoryItem[]
): ToyFactoryAssignment[] {
  const cleanRoster = roster.map((s) => s.trim()).filter(Boolean);
  const members: string[] = [];
  for (let i = 0; i < items.length; i++) {
    if (cleanRoster.length > 0) {
      members.push(cleanRoster[i % cleanRoster.length]);
    } else {
      members.push(`สมาชิก #${i + 1}`);
    }
  }
  const shuffledItems = [...items];
  for (let i = shuffledItems.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledItems[i], shuffledItems[j]] = [shuffledItems[j], shuffledItems[i]];
  }
  return members.map((memberName, idx) => {
    const item = shuffledItems[idx];
    const wildcard = isToyFactoryWildcard(item);
    return {
      memberName,
      itemId: item.id,
      label: item.label,
      realValue: item.realValue,
      isMystery: wildcard,
      isMysteryWildcard: wildcard,
      mysteryClue: item.mysteryClue,
    };
  });
}

/**
 * Phase 1 -> Phase 1.5: Category Picker chooses one of the 5 Blind Mystery Gift Boxes.
 * Transitions to `TOPIC_REVEAL` so the box shakes and pops open on `/display` before 60s Memorization.
 */
export function applyToyDatasetSelection(
  next: KrampusGameState,
  teamId: TeamId,
  datasetId: string,
  now: number,
  force: boolean = false,
  boxIndex?: number
): boolean {
  const tf = next.round.toyFactory;
  if (!force && next.round.status !== 'ACTIVE') return false;
  if (!tf || (!force && tf.phase !== 'TOPIC_SELECT')) return false;
  const currentPair = tf.pairings[tf.roundIndex - 1];
  if (!currentPair || (!force && currentPair.sortingTeamId !== teamId)) return false;
  if (!force && tf.usedDatasetIds.includes(datasetId)) return false;

  const datasets =
    next.toyFactoryDatasets || getQuestionsForMode(next.gameMode || 'live').toyFactoryDatasets;
  const dsIdx = datasets.findIndex((d) => d.id === datasetId);
  const ds = dsIdx >= 0 ? datasets[dsIdx] : null;
  if (!ds) return false;

  const assignments = buildToyFactoryAssignments(
    getCardHolders(next, currentPair.holdingTeamId).names,
    ds.items
  );

  tf.selectedDatasetId = datasetId;
  tf.categoryBoxIndex = boxIndex ?? dsIdx + 1;
  // Admin-controlled gate: stay on TOPIC_REVEAL with timer paused until Admin advances!
  tf.categoryRevealEndsAt = null;
  tf.topicTimeoutMessage = null;
  if (!tf.usedDatasetIds.includes(datasetId)) {
    tf.usedDatasetIds = [...tf.usedDatasetIds, datasetId];
  }
  tf.phase = 'TOPIC_REVEAL';
  tf.prepEndsAt = null;
  tf.assignments = assignments;
  tf.saboteurSubmissions = {};
  next.round.status = 'ACTIVE';
  next.round.isTimerRunning = false;
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = null;
  next.round.briefingOpen = false;
  next.round.title = getRoom3Label(tf.roundIndex);
  next.round.subtitle = ds.direction;
  next.round.questionText = ds.title;
  return true;
}

/**
 * Host-authoritative Box-Selection timeout auto-pick for Game 3 (`TOPIC_SELECT`):
 * Selects one random currently unopened gift box from the first 6 boxes,
 * routes it through `applyToyDatasetSelection`, and sets `topicTimeoutMessage`.
 * Write-once guarded: returns `{ applied: false }` if no longer in `TOPIC_SELECT`.
 */
export function resolveToyFactoryTopicTimeout(
  state: KrampusGameState,
  now: number = Date.now(),
  rng: () => number = Math.random,
  /** The box that Krampus has already said he takes */
  krampusBox?: number
): { applied: boolean; nextState: KrampusGameState } {
  const tf = state.round.toyFactory;
  if (state.round.gameStage !== 'QUIXORT' || !tf || tf.phase !== 'TOPIC_SELECT') {
    return { applied: false, nextState: state };
  }
  const currentPair = tf.pairings[tf.roundIndex - 1];
  if (!currentPair) {
    return { applied: false, nextState: state };
  }
  const datasets =
    state.toyFactoryDatasets || getQuestionsForMode(state.gameMode || 'live').toyFactoryDatasets;
  const available = datasets
    .slice(0, 6)
    .map((ds, idx) => ({ ds, boxIndex: idx + 1 }))
    .filter(({ ds }) => !tf.usedDatasetIds.includes(ds.id));
  if (available.length === 0) {
    return { applied: false, nextState: state };
  }
  const picked =
    available.find(({ boxIndex }) => boxIndex === krampusBox) ??
    available[Math.floor(rng() * available.length)];
  const next = structuredClone(state);
  const ok = applyToyDatasetSelection(
    next,
    currentPair.sortingTeamId,
    picked.ds.id,
    now,
    true,
    picked.boxIndex
  );
  if (!ok || !next.round.toyFactory) {
    return { applied: false, nextState: state };
  }
  next.round.toyFactory.topicTimeoutMessage = `⏰ มัวแต่เลือก ข้าเปิดกล่อง ${picked.boxIndex} ให้เองเลยละกัน~`;
  return { applied: true, nextState: next };
}

/**
 * Step 1 (Admin-controlled): Enters `PREP_10S` (60s Memorization) with timer PAUSED by default.
 * Pass `autoStartTimer = true` only when explicitly starting the timer immediately.
 */
export function startToyFactoryMemorizePhase(
  next: KrampusGameState,
  now: number = Date.now(),
  autoStartTimer: boolean = false
): boolean {
  const tf = next.round.toyFactory;
  if (!tf || (tf.phase !== 'TOPIC_REVEAL' && tf.phase !== 'TOPIC_SELECT' && tf.phase !== 'PREP_10S')) {
    return false;
  }
  tf.phase = 'PREP_10S';
  tf.categoryRevealEndsAt = null;
  tf.prepEndsAt = autoStartTimer ? now + TOY_FACTORY_PREP_MS : null;
  next.round.durationSeconds = TOY_FACTORY_PREP_SECONDS;
  next.round.status = 'ACTIVE';
  next.round.isTimerRunning = autoStartTimer;
  next.round.timerStartedAt = autoStartTimer ? now : null;
  next.round.timerEndAt = autoStartTimer ? now + TOY_FACTORY_PREP_MS : null;
  next.round.timerRemainingMs = TOY_FACTORY_PREP_MS;
  return true;
}

/**
 * Step 2 (Admin-controlled): Starts the 60s Memorization countdown timer.
 */
export function startToyFactoryMemorizeTimer(
  next: KrampusGameState,
  now: number = Date.now()
): boolean {
  const tf = next.round.toyFactory;
  if (!tf || tf.phase !== 'PREP_10S') return false;
  tf.prepEndsAt = now + TOY_FACTORY_PREP_MS;
  next.round.durationSeconds = TOY_FACTORY_PREP_SECONDS;
  next.round.status = 'ACTIVE';
  next.round.isTimerRunning = true;
  next.round.timerStartedAt = now;
  next.round.timerEndAt = now + TOY_FACTORY_PREP_MS;
  next.round.timerRemainingMs = TOY_FACTORY_PREP_MS;
  return true;
}

/**
 * Step 3 (Admin-controlled): Enters `ACTION` (120s Sorting) with `SORTING_DURATION_SEC = 120`
 * and timer PAUSED by default (NEVER inherits 20s from TOPIC_SELECT!).
 */
export function enterToyFactorySortingPhase(
  next: KrampusGameState,
  now: number = Date.now(),
  autoStartTimer: boolean = false
): boolean {
  const tf = next.round.toyFactory;
  if (!tf) return false;
  const dur =
    typeof tf.sortingDurationSec === 'number' && tf.sortingDurationSec >= 60
      ? tf.sortingDurationSec
      : SORTING_DURATION_SEC;
  tf.phase = 'ACTION';
  tf.sortingDurationSec = dur;
  tf.prepEndsAt = null;
  tf.blackoutEndAt = null;
  tf.saboteurSubmissions = tf.saboteurSubmissions || {};
  next.round.durationSeconds = dur;
  next.round.status = 'ACTIVE';
  next.round.isTimerRunning = autoStartTimer;
  next.round.timerStartedAt = autoStartTimer ? now : null;
  next.round.timerEndAt = autoStartTimer ? now + dur * 1000 : null;
  next.round.timerRemainingMs = dur * 1000;
  return true;
}

/**
 * Step 4 (Admin-controlled): Starts the 120s Sorting countdown timer.
 */
export function startToyFactorySortingTimer(
  next: KrampusGameState,
  now: number = Date.now()
): boolean {
  const tf = next.round.toyFactory;
  if (!tf || tf.phase !== 'ACTION') return false;
  const dur =
    typeof tf.sortingDurationSec === 'number' && tf.sortingDurationSec >= 60
      ? tf.sortingDurationSec
      : SORTING_DURATION_SEC;
  tf.sortingDurationSec = dur;
  next.round.durationSeconds = dur;
  next.round.status = 'ACTIVE';
  next.round.isTimerRunning = true;
  next.round.timerStartedAt = now;
  next.round.timerEndAt = now + dur * 1000;
  next.round.timerRemainingMs = dur * 1000;
  return true;
}

/**
 * Grades a 12-item Game 3 order against `trueItems` by normalized `label` string,
 * so items with identical labels (e.g. duplicate ministry titles) score identically if swapped.
 */
export function gradeToyFactoryOrder(
  trueItems: ToyFactoryItem[],
  orderedItemIds: string[]
): number {
  if (trueItems.length === 0 || !Array.isArray(orderedItemIds) || orderedItemIds.length !== trueItems.length) {
    return 0;
  }
  const itemById = new Map(trueItems.map((it) => [it.id, it]));
  let correctCount = 0;
  for (let i = 0; i < trueItems.length; i++) {
    const submittedItem = itemById.get(orderedItemIds[i]);
    if (submittedItem && submittedItem.label.trim() === trueItems[i].label.trim()) {
      correctCount += 1;
    }
  }
  return correctCount;
}

/**
 * Parallel Saboteur Co-Sorting submission (write-once per saboteur team during ACTION).
 * Evaluates all-or-nothing: 12/12 exact match => +400 ฿ (50% of +800 ฿); <12 => 0 ฿.
 */
export function applyToyFactorySaboteurSort(
  next: KrampusGameState,
  saboteurTeamId: TeamId,
  orderedItemIds: string[],
  now: number = Date.now(),
  /** Sent by the GM for a gang without a phone, who may still type it in after the clock stops */
  force = false
): boolean {
  const tf = next.round.toyFactory;
  if (!tf || tf.phase !== 'ACTION') return false;
  if (!force) {
    if (next.round.status !== 'ACTIVE' || next.round.isTimerRunning === false) return false;
    if (typeof next.round.timerEndAt === 'number' && now > next.round.timerEndAt) return false;
  }

  const currentPair = tf.pairings[tf.roundIndex - 1];
  if (!currentPair) return false;
  if (
    saboteurTeamId === currentPair.sortingTeamId ||
    saboteurTeamId === currentPair.holdingTeamId
  ) {
    return false;
  }

  const existing = tf.saboteurSubmissions || {};
  if (existing[saboteurTeamId]) return false; // Write-once lock

  const datasets =
    next.toyFactoryDatasets || getQuestionsForMode(next.gameMode || 'live').toyFactoryDatasets;
  const ds = datasets.find((d) => d.id === tf.selectedDatasetId);
  const trueItems = ds?.items || [];
  if (trueItems.length === 0 || !Array.isArray(orderedItemIds) || orderedItemIds.length !== trueItems.length) {
    return false;
  }
  const submittedIds = new Set(orderedItemIds);
  if (!trueItems.every((it) => submittedIds.has(it.id))) return false;

  const correctCount = gradeToyFactoryOrder(trueItems, orderedItemIds);
  const rewardCoins = correctCount === trueItems.length ? GAME3_SABOTEUR_CO_SORT_REWARD : 0;

  tf.saboteurSubmissions = {
    ...existing,
    [saboteurTeamId]: {
      orderedItemIds: [...orderedItemIds],
      submittedAt: now,
      correctCount,
      rewardCoins,
    },
  };
  return true;
}

/**
 * Phase 3 Saboteur Action: `⚙️ Clock Blackout (ฟันเฟืองดับไฟ)`
 * - 1 charge per saboteur team per round
 * - Strictly locked once remaining time <= 60s, or while another blackout is active
 * - Secretly shifts `timerEndAt` earlier by 10s (clamped so remaining >= 60s)
 * - Triggers 12s visual blackout (`blackoutEndAt = now + 12000`) while timer continues running
 */
export function applyToyFactoryBlackout(
  next: KrampusGameState,
  saboteurTeamId: TeamId,
  now: number,
  force: boolean = false
): boolean {
  const tf = next.round.toyFactory;
  if (!tf) return false;
  if (!force && (tf.phase !== 'ACTION' || next.round.status !== 'ACTIVE')) return false;
  // A blackout must never start a clock the Host has not started, or resume a paused one
  if (next.round.isTimerRunning === false && !next.round.timerEndAt) return false;

  const currentPair = tf.pairings[tf.roundIndex - 1];
  if (!currentPair) return false;
  if (
    !force &&
    (saboteurTeamId === currentPair.sortingTeamId ||
      saboteurTeamId === currentPair.holdingTeamId)
  ) {
    return false;
  }

  const usedBy = tf.blackoutUsedByTeams || [];
  if (!force && usedBy.includes(saboteurTeamId)) return false;
  if (!force && isToyFactoryBlackoutActive(tf, now)) return false;

  const remainingMs =
    next.round.timerEndAt !== null && next.round.timerEndAt !== undefined
      ? Math.max(0, next.round.timerEndAt - now)
      : next.round.timerStartedAt
      ? Math.max(0, next.round.durationSeconds * 1000 - Math.max(0, now - next.round.timerStartedAt))
      : next.round.durationSeconds * 1000;

  if (!force && remainingMs <= GAME3_BLACKOUT_LOCKOUT_SECONDS * 1000) {
    return false;
  }

  if (hasElfPower(next.teams[currentPair.sortingTeamId], 'DARK_GUARD', 3)) {
    spendElfPower(next.teams[currentPair.sortingTeamId], 'DARK_GUARD');
    tf.darkGuard = { by: currentPair.sortingTeamId, at: now };
  } else {
    cutToyFactoryLights(next.round, tf, remainingMs, now);
  }
  tf.blackoutUsedByTeams = usedBy.includes(saboteurTeamId)
    ? usedBy
    : [...usedBy, saboteurTeamId];
  tf.lastBlackoutTeamId = saboteurTeamId;
  return true;
}

/** Hides the clock for 20s and secretly takes 10s, never leaving less than 60s. */
function cutToyFactoryLights(
  round: KrampusGameState['round'],
  tf: ToyFactoryState,
  remainingMs: number,
  now: number
): void {
  const minRemainingMs = GAME3_BLACKOUT_LOCKOUT_SECONDS * 1000;
  const newRemainingMs =
    remainingMs > minRemainingMs
      ? Math.max(minRemainingMs, remainingMs - GAME3_SECRET_TIME_CUT_MS)
      : remainingMs;
  const deductedMs = Math.max(0, remainingMs - newRemainingMs);

  round.timerEndAt = now + newRemainingMs;
  round.timerRemainingMs = newRemainingMs;
  if (typeof round.timerStartedAt === 'number' && deductedMs > 0) {
    round.timerStartedAt -= deductedMs;
  }
  round.isTimerRunning = true;
  tf.blackoutEndAt = now + GAME3_BLACKOUT_DURATION_MS;
}

/** When Krampus cuts the lights himself (epoch ms), or null when a team has or the clock is stopped. */
export function getKrampusBlackoutAt(round: KrampusGameState['round']): number | null {
  const tf = round.toyFactory;
  if (round.gameStage !== 'QUIXORT' || !tf || tf.phase !== 'ACTION') return null;
  if (round.status !== 'ACTIVE' || !round.isTimerRunning || !round.timerEndAt) return null;
  if (tf.lastBlackoutTeamId || (tf.blackoutUsedByTeams || []).length > 0) return null;
  return round.timerEndAt - GAME3_KRAMPUS_BLACKOUT_AT_SECONDS * 1000;
}

/** Krampus cuts the lights once when both saboteur teams were too busy sorting to do it. */
export function applyKrampusBlackout(next: KrampusGameState, now: number): boolean {
  const tf = next.round.toyFactory;
  const dueAt = getKrampusBlackoutAt(next.round);
  if (!tf || dueAt === null || now < dueAt) return false;
  const remainingMs = (next.round.timerEndAt as number) - now;
  if (remainingMs <= GAME3_BLACKOUT_LOCKOUT_SECONDS * 1000) return false;
  cutToyFactoryLights(next.round, tf, remainingMs, now);
  tf.lastBlackoutTeamId = 'KRAMPUS';
  return true;
}

/**
 * During the Clock Blackout every phone shows `??`, including the team that triggered it:
 * a visible clock would give away the secret time cut.
 */
export function shouldMaskPlayClockForBlackout(
  round: KrampusGameState['round'],
  now: number
): boolean {
  if (round.gameStage !== 'QUIXORT' || !round.toyFactory) return false;
  return isToyFactoryBlackoutActive(round.toyFactory, now);
}

/**
 * Pays each saboteur team its co-sorting bonus (all 12 correct = +400 ฿, otherwise nothing).
 * Mutates `teams` and returns the teams that were paid.
 */
export function applySaboteurCoSortRewards(
  teams: KrampusGameState['teams'],
  tf: ToyFactoryState
): Array<{ teamId: TeamId; reward: number }> {
  const pair = tf.pairings[tf.roundIndex - 1];
  if (!pair) return [];
  const paid: Array<{ teamId: TeamId; reward: number }> = [];
  for (const [tid, sub] of Object.entries(tf.saboteurSubmissions || {})) {
    const teamId = tid as TeamId;
    if (teamId === pair.sortingTeamId || teamId === pair.holdingTeamId) continue;
    const reward = sub?.rewardCoins ?? 0;
    if (reward <= 0 || !teams[teamId]) continue;
    teams[teamId].coins += reward;
    paid.push({ teamId, reward });
  }
  return paid;
}

/** The prank gangs that have not handed in their own order this round. */
export function getSilentPranksters(state: Pick<KrampusGameState, 'teams' | 'round'>): TeamId[] {
  const tf = state.round.toyFactory;
  const pair = tf?.pairings[tf.roundIndex - 1];
  if (!tf || !pair) return [];
  return getActiveTeamIds(state.teams).filter(
    (tid) =>
      tid !== pair.sortingTeamId && tid !== pair.holdingTeamId && !tf.saboteurSubmissions?.[tid]
  );
}

export type ToyFactoryTimerStage = 'NOT_STARTED' | 'RUNNING' | 'PAUSED' | 'EXPIRED';

/**
 * Tells a timer that was never started from one that is paused or has run out. All three have
 * `isTimerRunning === false`, but only the first should offer "start the clock" again.
 */
export function getToyFactoryTimerStage(
  round: Pick<KrampusGameState['round'], 'status' | 'isTimerRunning' | 'timerStartedAt'>
): ToyFactoryTimerStage {
  if (round.status === 'LOCKED' || round.status === 'REVEALED') return 'EXPIRED';
  if (round.isTimerRunning) return 'RUNNING';
  return round.timerStartedAt ? 'PAUSED' : 'NOT_STARTED';
}

/** Seconds left to memorize; before the Host starts the clock, or while paused, what is left on it. */
export function getToyFactoryPrepSeconds(round: KrampusGameState['round'], nowMs: number): number {
  const prepEndsAt = round.toyFactory?.prepEndsAt;
  const ms =
    round.isTimerRunning && typeof prepEndsAt === 'number'
      ? prepEndsAt - nowMs
      : round.timerRemainingMs ?? 0;
  return Math.max(0, Math.ceil(ms / 1000));
}

export interface ToyFactoryPayout {
  sortingReward: number;
  holdingReward: number;
  isHoldingCursed: boolean;
  /** Too many slots were wrong, but Elf To kept the curse away */
  isCurseBlocked: boolean;
}

export interface ToyFactoryRoundScore extends ToyFactoryPayout {
  correctCount: number;
  wrongCount: number;
  /** Slots the Host has not marked yet; the round cannot be paid out until this is 0 */
  unjudgedCount: number;
  isPerfect: boolean;
}

/**
 * Game 3 pay-out for a number of wrong slots. The sorting team gets 600 less 50 per wrong slot,
 * plus a 200 bonus when nothing is wrong. The holding team is paid up to 2 wrong and never loses money.
 * Elf Omsin adds to what its gang gets when at most 2 are wrong; Elf To keeps the curse off the holding team.
 */
export function getToyFactoryPayout(
  wrongCount: number,
  help: ToyFactoryHelp = { sortBonus: false, holdBonus: false, noCurse: false }
): ToyFactoryPayout {
  const isGood = wrongCount <= GAME3_MAX_WRONG_FOR_HOLDING_REWARD;
  const isTooWrong = wrongCount > GAME3_MAX_WRONG_WITHOUT_CURSE;
  return {
    sortingReward:
      (wrongCount === 0
        ? GAME3_MAX_REWARD
        : Math.max(0, GAME3_BASE_REWARD - wrongCount * GAME3_PENALTY_PER_WRONG_SLOT)) +
      (isGood && help.sortBonus ? ELF_BONUS : 0),
    holdingReward: isGood ? GAME3_HOLDING_REWARD + (help.holdBonus ? ELF_BONUS : 0) : 0,
    isHoldingCursed: isTooWrong && !help.noCurse,
    isCurseBlocked: isTooWrong && help.noCurse,
  };
}

/** Counts the Host's marks. The pay-out is final only once `unjudgedCount` is 0. */
export function getToyFactoryRoundScore(
  slots: ToyFactoryRevealSlot[],
  help?: ToyFactoryHelp
): ToyFactoryRoundScore {
  const correctCount = slots.filter((s) => s.verdict === 'CORRECT').length;
  const wrongCount = slots.filter((s) => s.verdict === 'WRONG').length;
  const isPerfect = slots.length > 0 && correctCount === slots.length;
  return {
    correctCount,
    wrongCount,
    unjudgedCount: slots.length - correctCount - wrongCount,
    isPerfect,
    ...getToyFactoryPayout(wrongCount, help),
  };
}

/** Opens every slot that is still closed. The Host still has to mark each one right or wrong. */
export function revealRemainingToyFactorySlots(slots: ToyFactoryRevealSlot[]): ToyFactoryRevealSlot[] {
  return slots.map((s) => ({ ...s, revealed: true }));
}

/** Clean state for a round; whatever the Host opened in the previous round is closed again. */
export function createToyFactoryRound(tf: ToyFactoryState, roundIndex: number): ToyFactoryState {
  return {
    ...tf,
    roundIndex,
    selectedDatasetId: null,
    categoryBoxIndex: null,
    categoryRevealEndsAt: null,
    phase: 'ROLE_ANNOUNCE',
    prepEndsAt: null,
    assignments: [],
    blackoutUsedByTeams: [],
    blackoutEndAt: null,
    lastBlackoutTeamId: null,
    darkGuard: null,
    saboteurSubmissions: {},
    revealSlots: [],
    mysterySpotlightActive: false,
    game3CardsUnlocked: false,
    imageZoomOpen: false,
  };
}

/** Pays out the round once. Refuses while any slot is still unmarked. */
export function applyToyFactoryFinalize(next: KrampusGameState): boolean {
  const tf = next.round.toyFactory;
  if (!tf || next.round.rewardsApplied) return false;
  const currentPair = tf.pairings[tf.roundIndex - 1];
  if (!currentPair) return false;
  const score = getToyFactoryRoundScore(tf.revealSlots, getToyFactoryElfHelp(next, currentPair));
  if (tf.revealSlots.length === 0 || score.unjudgedCount > 0) return false;

  next.teams[currentPair.sortingTeamId].coins += score.sortingReward;
  next.teams[currentPair.holdingTeamId].coins += score.holdingReward;
  if (score.isHoldingCursed) next.teams[currentPair.holdingTeamId].toyFactoryCurse = true;
  applySaboteurCoSortRewards(next.teams, tf);
  next.round.noAnswerFines = {};
  for (const tid of getSilentPranksters(next)) chargeNoAnswer(next, tid);

  tf.phase = 'ROUND_SUMMARY';
  next.round.status = 'REVEALED';
  next.round.rewardsApplied = true;
  return true;
}
