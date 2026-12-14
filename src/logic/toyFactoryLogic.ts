import { getQuestionsForMode } from './questionModeLogic';
import {
  KrampusGameState,
  TeamId,
  ToyFactoryAssignment,
  ToyFactoryItem,
  ToyFactoryPhase,
  ToyFactoryState,
} from '../types/game';

export const TOY_FACTORY_PREP_SECONDS = 60;
export const TOY_FACTORY_PREP_MS = 60000;
export const TOY_FACTORY_SORTING_DEFAULT_SECONDS = 120;
export const GAME3_CATEGORY_REVEAL_MS = 3200;
export const GAME3_BLACKOUT_DURATION_MS = 12000;
export const GAME3_SECRET_TIME_CUT_MS = 10000;
export const GAME3_BLACKOUT_LOCKOUT_SECONDS = 60;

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

  const holdingTeam = next.teams[currentPair.holdingTeamId];
  const assignments = buildToyFactoryAssignments(holdingTeam?.roster || [], ds.items);

  tf.selectedDatasetId = datasetId;
  tf.categoryBoxIndex = boxIndex ?? dsIdx + 1;
  tf.categoryRevealEndsAt = now + GAME3_CATEGORY_REVEAL_MS;
  tf.topicTimeoutMessage = null;
  if (!tf.usedDatasetIds.includes(datasetId)) {
    tf.usedDatasetIds = [...tf.usedDatasetIds, datasetId];
  }
  tf.phase = 'TOPIC_REVEAL';
  tf.prepEndsAt = null;
  tf.assignments = assignments;
  next.round.status = 'ACTIVE';
  next.round.briefingOpen = false;
  next.round.title = `ห้อง 3 โรงงานของเล่น · รอบ ${tf.roundIndex}/${tf.pairings.length}`;
  next.round.subtitle = `${ds.title} (${ds.direction})`;
  next.round.questionText = `${ds.title} — ${ds.direction}`;
  return true;
}

/**
 * Host-authoritative Box-Selection timeout auto-pick for Game 3 (`TOPIC_SELECT`):
 * Selects one random currently unopened gift box from the first 5 boxes,
 * routes it through `applyToyDatasetSelection`, and sets `topicTimeoutMessage`.
 * Write-once guarded: returns `{ applied: false }` if no longer in `TOPIC_SELECT`.
 */
export function resolveToyFactoryTopicTimeout(
  state: KrampusGameState,
  now: number = Date.now(),
  rng: () => number = Math.random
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
    .slice(0, 5)
    .map((ds, idx) => ({ ds, boxIndex: idx + 1 }))
    .filter(({ ds }) => !tf.usedDatasetIds.includes(ds.id));
  if (available.length === 0) {
    return { applied: false, nextState: state };
  }
  const picked = available[Math.floor(rng() * available.length)];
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
  next.round.toyFactory.topicTimeoutMessage = `⏰ หมดเวลา — สุ่มเปิดกล่อง ${picked.boxIndex} ให้อัตโนมัติ`;
  return { applied: true, nextState: next };
}

/**
 * Transitions from `TOPIC_REVEAL` into `PREP_10S` (60s Memorization phase).
 */
export function startToyFactoryMemorizePhase(
  next: KrampusGameState,
  now: number = Date.now()
): boolean {
  const tf = next.round.toyFactory;
  if (!tf || (tf.phase !== 'TOPIC_REVEAL' && tf.phase !== 'TOPIC_SELECT')) return false;
  tf.phase = 'PREP_10S';
  tf.categoryRevealEndsAt = null;
  tf.prepEndsAt = now + TOY_FACTORY_PREP_MS;
  next.round.status = 'ACTIVE';
  next.round.isTimerRunning = true;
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

  // Secret -10s cut, clamped so remaining time never drops below 60s
  const minRemainingMs = GAME3_BLACKOUT_LOCKOUT_SECONDS * 1000;
  const newRemainingMs =
    remainingMs > minRemainingMs
      ? Math.max(minRemainingMs, remainingMs - GAME3_SECRET_TIME_CUT_MS)
      : remainingMs;
  const deductedMs = Math.max(0, remainingMs - newRemainingMs);

  next.round.timerEndAt = now + newRemainingMs;
  next.round.timerRemainingMs = newRemainingMs;
  if (typeof next.round.timerStartedAt === 'number' && deductedMs > 0) {
    next.round.timerStartedAt -= deductedMs;
  }
  next.round.isTimerRunning = true;

  tf.blackoutUsedByTeams = usedBy.includes(saboteurTeamId)
    ? usedBy
    : [...usedBy, saboteurTeamId];
  tf.blackoutEndAt = now + GAME3_BLACKOUT_DURATION_MS;
  tf.lastBlackoutTeamId = saboteurTeamId;
  return true;
}

/**
 * During the 12s Clock Blackout, mask the countdown timer as `??` on `/play`
 * for ALL teams except the triggering Saboteur team (`lastBlackoutTeamId`).
 */
export function shouldMaskPlayClockForBlackout(
  round: KrampusGameState['round'],
  teamId: TeamId | null | undefined,
  now: number
): boolean {
  if (round.gameStage !== 'QUIXORT' || !round.toyFactory) return false;
  if (!isToyFactoryBlackoutActive(round.toyFactory, now)) return false;
  return round.toyFactory.lastBlackoutTeamId !== teamId;
}

export function applyToyFactoryFinalize(next: KrampusGameState): boolean {
  const tf = next.round.toyFactory;
  if (!tf) return false;
  const currentPair = tf.pairings[tf.roundIndex - 1];
  if (!currentPair) return false;
  const wrongCount = tf.revealSlots.filter((s) => s.verdict === 'WRONG').length;
  const sortingTeam = next.teams[currentPair.sortingTeamId];
  const holdingTeam = next.teams[currentPair.holdingTeamId];

  if (wrongCount === 0) {
    sortingTeam.coins += 800;
    holdingTeam.coins += 300;
  } else {
    sortingTeam.coins = Math.max(0, sortingTeam.coins - wrongCount * 100);
    holdingTeam.toyFactoryCurse = true;
  }
  tf.phase = 'ROUND_SUMMARY';
  next.round.status = 'REVEALED';
  next.round.rewardsApplied = true;
  return true;
}
