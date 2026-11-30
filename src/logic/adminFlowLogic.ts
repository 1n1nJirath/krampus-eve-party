import {
  DOOR_LABELS,
  getActiveTeamIds,
  getSuggestedSafeRange,
  scoreChronoTeam,
  TEAM_ORDER,
} from '../data/initialData';
import {
  EightDoorsSubRound,
  GameStage,
  KrampusGameState,
  QuestionPreset,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';

export type AdminTabId = 'LOBBY' | 'GAME1' | 'GAME2' | 'GAME3' | 'GAME4' | 'FINALE';

export type LiveScreenPhase = 'BRIEFING' | 'STANDBY' | 'LIVE' | 'LOCKED' | 'REVEALED';

export function stageToAdminTab(stage: GameStage): AdminTabId {
  switch (stage) {
    case 'LOBBY':
    case 'WORLD_MAP':
      return 'LOBBY';
    case 'POLL_MINE':
      return 'GAME1';
    case 'TIMEJINX':
      return 'GAME2';
    case 'QUIXORT':
      return 'GAME3';
    case 'TRIVIA_MURDER':
      return 'GAME4';
    case 'FINALE':
      return 'FINALE';
  }
}

export function deriveLiveScreenPhase(round: RoundConfig): LiveScreenPhase {
  if (
    round.briefingOpen &&
    round.gameStage !== 'LOBBY' &&
    round.gameStage !== 'WORLD_MAP' &&
    round.gameStage !== 'FINALE'
  ) {
    return 'BRIEFING';
  }

  if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan) {
    const phase = round.lastMan.phase;
    if (
      phase === 'KRAMPUS_TWIST' ||
      phase === 'PART2_CLUE' ||
      (phase === 'PART1_TRIVIA' && round.status === 'IDLE')
    ) {
      return 'STANDBY';
    }
    if (
      phase === 'PART1_TRIVIA_REVEAL' ||
      phase === 'PART1_MINIGAME_REVEAL' ||
      phase === 'PART1_GREED_TAX' ||
      phase === 'PART2_REVEAL' ||
      phase === 'CHAMPION'
    ) {
      return 'REVEALED';
    }
    if (round.status === 'LOCKED') {
      return 'LOCKED';
    }
    return 'LIVE';
  }

  if (round.gameStage === 'QUIXORT' && round.toyFactory) {
    if (round.status === 'IDLE') {
      return 'STANDBY';
    }
    if (round.toyFactory.phase === 'REVEAL_JUDGE') {
      return round.rewardsApplied ? 'REVEALED' : 'LOCKED';
    }
    if (round.toyFactory.phase === 'SHUFFLE_BUFFER_10S') {
      return 'LOCKED';
    }
    return 'LIVE';
  }

  switch (round.status) {
    case 'IDLE':
      return 'STANDBY';
    case 'ACTIVE':
      return 'LIVE';
    case 'LOCKED':
      return 'LOCKED';
    case 'REVEALED':
      return 'REVEALED';
  }
}

export function getNextGame1SubRound(current?: EightDoorsSubRound): EightDoorsSubRound | null {
  switch (current) {
    case 'SUB1_SURVIVAL':
      return 'SUB2_SNAKE_DRAFT';
    case 'SUB2_SNAKE_DRAFT':
    case 'SUB2_AUCTION':
    case 'SUB2_DOOR_AND_BET':
      return 'SUB3_POLARITY';
    case 'SUB3_POLARITY':
      return null;
    default:
      return 'SUB1_SURVIVAL';
  }
}

export function getNextChronoPreset(
  presets: QuestionPreset[],
  currentPresetId?: string
): QuestionPreset | null {
  const chronoPresets = presets.filter((p) => p.gameStage === 'TIMEJINX');
  if (chronoPresets.length === 0) return null;
  if (!currentPresetId) return chronoPresets[0];
  const idx = chronoPresets.findIndex((p) => p.id === currentPresetId);
  if (idx === -1) return chronoPresets[0];
  return idx + 1 < chronoPresets.length ? chronoPresets[idx + 1] : null;
}

export interface RevealEligibility {
  allowed: boolean;
  reason?: string;
  submittedCount: number;
  activeTeamCount: number;
}

export function canRevealCurrentRound(
  state: KrampusGameState,
  nowMs: number
): RevealEligibility {
  const activeTeamIds = getActiveTeamIds(state.teams);
  const activeTeamCount = activeTeamIds.length;
  const submittedCount = activeTeamIds.filter((tid) => Boolean(state.submissions[tid])).length;
  const r = state.round;

  if (r.status === 'REVEALED') {
    return {
      allowed: false,
      reason: 'เฉลยรอบนี้ไปแล้ว',
      submittedCount,
      activeTeamCount,
    };
  }

  if (r.status === 'IDLE') {
    return {
      allowed: false,
      reason: 'ยังอยู่ในโหมด Standby กรุณากดเริ่มคำถามก่อน',
      submittedCount,
      activeTeamCount,
    };
  }

  if (r.status === 'LOCKED') {
    return {
      allowed: true,
      submittedCount,
      activeTeamCount,
    };
  }

  const isTimerExpired =
    r.timerEndAt !== null && r.timerEndAt !== undefined
      ? nowMs >= r.timerEndAt
      : r.timerStartedAt !== null && nowMs - r.timerStartedAt >= r.durationSeconds * 1000;

  if (
    r.gameStage === 'POLL_MINE' &&
    (r.eightDoorsSubRound === 'SUB1_SURVIVAL' || r.eightDoorsSubRound === 'SUB2_SNAKE_DRAFT')
  ) {
    const suggested = getSuggestedSafeRange(r.choiceCount, r.eightDoorsSubRound);
    const safeMin = r.safeRankMin ?? suggested.min;
    const safeMax = r.safeRankMax ?? suggested.max;
    const activeDoors = r.choices.slice(0, r.choiceCount);
    const allSafeOpened = activeDoors
      .filter((c) => {
        const cr = c.rank ?? 99;
        return cr >= safeMin && cr <= safeMax;
      })
      .every((c) => c.isOpened);
    const allTurnsUsed =
      (r.snakeDraftOrder?.length ?? 0) > 0 &&
      (r.snakeDraftIndex ?? 0) >= (r.snakeDraftOrder?.length ?? 0);

    if (isTimerExpired || allSafeOpened || allTurnsUsed) {
      return { allowed: true, submittedCount, activeTeamCount };
    }
    const turnsDone = r.snakeDraftIndex ?? 0;
    const turnsTotal = r.snakeDraftOrder?.length ?? activeTeamCount * 2;
    return {
      allowed: false,
      reason: `รอ Snake Draft ครบคิว (${turnsDone}/${turnsTotal}) หรือกดหยุด/ล็อกคำตอบก่อน`,
      submittedCount,
      activeTeamCount,
    };
  }

  if (
    (r.gameStage === 'POLL_MINE' && r.eightDoorsSubRound === 'SUB3_POLARITY') ||
    (r.gameStage === 'TIMEJINX' && r.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER')
  ) {
    return {
      allowed: true,
      reason: 'รอบเก้าอี้ดนตรีออฟไลน์ — พร้อมเฉลยเก้าอี้หน้าห้องได้ทันที',
      submittedCount,
      activeTeamCount,
    };
  }

  return {
    allowed: isTimerExpired || (activeTeamCount > 0 && submittedCount >= activeTeamCount),
    reason: `รอทีมตอบครบ (${submittedCount}/${activeTeamCount}) หรือกดหยุด/ล็อกคำตอบก่อน`,
    submittedCount,
    activeTeamCount,
  };
}

/**
 * Pure check for whether the Question Text & Choices are allowed to be displayed on `/play`.
 * Requirement 1: NEVER render any question text, choices, or Game 1 preview on `/play`
 * when in LOBBY / WORLD_MAP or while the round is still in Standby (`status === 'IDLE'`).
 */
export function shouldShowQuestionOnPlayerScreen(round: RoundConfig): boolean {
  if (
    round.gameStage === 'LOBBY' ||
    round.gameStage === 'WORLD_MAP' ||
    round.gameStage === 'FINALE'
  ) {
    return false;
  }
  if (
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    (round.chronoPhase || 'YEAR_GUESS') !== 'YEAR_GUESS'
  ) {
    return false;
  }
  if (round.status === 'IDLE') {
    return false;
  }
  return true;
}

export interface AnswerOutcomeBadgeStyle {
  delta: number;
  outcome: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  containerClass: string;
  badgeClass: string;
  badgeText: string;
}

/**
 * Requirement 4: Universal Answer Outcome Border & Icon Feedback (`/play`)
 * Maps a net Holy Coins (`฿`) change (`delta`) to consistent green/red/gray border and badge classes.
 */
export function getAnswerOutcomeFeedbackStyle(delta: number): AnswerOutcomeBadgeStyle {
  if (delta > 0) {
    return {
      delta,
      outcome: 'POSITIVE',
      containerClass:
        'border-2 border-emerald-500 bg-emerald-950/40 shadow-[0_0_30px_rgba(16,185,129,0.28)]',
      badgeClass: 'bg-emerald-500 text-slate-950 border-white',
      badgeText: `✅ +${delta.toLocaleString()} ฿`,
    };
  }
  if (delta < 0) {
    return {
      delta,
      outcome: 'NEGATIVE',
      containerClass:
        'border-2 border-rose-500 bg-rose-950/40 shadow-[0_0_30px_rgba(244,63,94,0.28)]',
      badgeClass: 'bg-rose-600 text-white border-rose-200',
      badgeText: `❌ ${delta.toLocaleString()} ฿`,
    };
  }
  return {
    delta: 0,
    outcome: 'NEUTRAL',
    containerClass: 'border-2 border-slate-500 bg-slate-800/40',
    badgeClass: 'bg-slate-700 text-slate-200 border-slate-500',
    badgeText: '➖ 0 ฿',
  };
}

/**
 * Pure calculator for a team's net Holy Coins (`฿`) change in the current revealed round across Games 1, 2, 3, and 4.
 */
export function computeTeamRoundCoinDelta(
  state: KrampusGameState,
  teamId: TeamId
): number {
  const r = state.round;
  const sub = state.submissions[teamId];

  // Game 1: The Doors of Doom
  if (r.gameStage === 'POLL_MINE') {
    const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
    if (subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') {
      const picks = (r.snakeDraftPicks || []).filter((p) => p.teamId === teamId);
      const safeCount = picks.filter((p) => p.isSafe).length;
      return safeCount * 300;
    }
    if (subRound === 'SUB2_DOOR_AND_BET') {
      const suggested = getSuggestedSafeRange(r.choiceCount, 'SUB2_DOOR_AND_BET');
      const safeMin = r.safeRankMin ?? suggested.min;
      const safeMax = r.safeRankMax ?? suggested.max;
      const winnerTid = r.auctionWinnerTeamId;
      const winnerSub = winnerTid ? state.submissions[winnerTid] : undefined;
      const doorKey = String(winnerSub?.value || r.lastOpenedDoorKey || '');
      const door = r.choices.find((c) => c.key === doorKey);
      const rank = door?.rank ?? r.choiceCount;
      const isSuccess = rank >= 1 && rank >= safeMin && rank <= safeMax;
      if (teamId === winnerTid) {
        if (!isSuccess) return 0;
        return r.cowardFreePick ? 0 : 700;
      }
      if (!sub) return 0;
      const betChoice = String(sub.value || sub.secondaryValue || 'SAFE');
      const betSafe = betChoice === 'SAFE';
      const betCorrect = (betSafe && isSuccess) || (!betSafe && !isSuccess);
      return betCorrect ? 200 : -100;
    }
    if (subRound === 'SUB3_POLARITY') {
      const chairMap = {
        ...(r.polarityChairs || {}),
        ...(r.offlineChairAssignments || {}),
      };
      const assignedChairs = Object.entries(chairMap)
        .filter(([, tid]) => tid === teamId)
        .map(([key]) => key);
      if (assignedChairs.length > 0) {
        return scoreGame13ChairAssignment(r, teamId).delta;
      }
      if (!sub) return 0;
      const lastRank = r.choiceCount || 8;
      const door1Key = r.choices.slice(0, lastRank).find((c) => c.rank === 1)?.key || 'A';
      const doorLastKey =
        r.choices.slice(0, lastRank).find((c) => c.rank === lastRank)?.key ||
        DOOR_LABELS[lastRank - 1] ||
        'H';
      const hit1 = String(sub.value || '') === door1Key;
      const hitLast = String(sub.secondaryValue || '') === doorLastKey;
      const hits = (hit1 ? 1 : 0) + (hitLast ? 1 : 0);
      return hits === 2 ? 700 : hits === 1 ? 300 : 0;
    }
  }

  // Game 2: The Chrono Crush
  if (r.gameStage === 'TIMEJINX' || r.inputMode === 'MODE_B_YEAR') {
    if (r.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') {
      const chairAssign = r.offlineChairAssignments || r.chronoFastFingerClaims || {};
      const hasChair = Object.values(chairAssign).includes(teamId);
      if (hasChair) {
        return scoreGame23ChairAssignment(r, teamId).delta;
      }
    }
    if (!sub) return 0;
    const guessedYear = Number(sub.value);
    if (!Number.isFinite(guessedYear)) return 0;
    let maxDiff = 0;
    for (const tid of TEAM_ORDER) {
      const s = state.submissions[tid];
      if (!s) continue;
      const d = Math.abs(Number(s.value) - r.targetYear);
      if (d > maxDiff) maxDiff = d;
    }
    return scoreChronoTeam(r, teamId, guessedYear, maxDiff).delta;
  }

  // Game 3: The Toy Factory Chaos
  if (r.gameStage === 'QUIXORT' && r.toyFactory) {
    const tf = r.toyFactory;
    const pair = tf.pairings[tf.roundIndex - 1];
    if (!pair) return 0;
    const wrongCount = tf.revealSlots.filter((s) => s.verdict === 'WRONG').length;
    if (teamId === pair.sortingTeamId) {
      return wrongCount === 0 ? 800 : -(wrongCount * 100);
    }
    if (teamId === pair.holdingTeamId) {
      return wrongCount === 0 ? 300 : 0;
    }
    return 0;
  }

  // Game 4: The Last Man Standing
  if (r.gameStage === 'TRIVIA_MURDER') {
    if (!sub) return 0;
    const chosenKey = String(sub.value);
    const isCorrect =
      r.correctChoices.includes(chosenKey) ||
      Boolean(r.choices.find((c) => c.key === chosenKey)?.isCorrect);
    if (r.lastMan?.phase.startsWith('PART1_')) {
      if (!isCorrect) return 0;
      const activeIds = getActiveTeamIds(state.teams);
      const correctCount = activeIds.filter((tid) => {
        const s = state.submissions[tid];
        if (!s) return false;
        const k = String(s.value);
        return (
          r.correctChoices.includes(k) || Boolean(r.choices.find((c) => c.key === k)?.isCorrect)
        );
      }).length;
      return correctCount === 1 ? 500 : 250;
    }
    return isCorrect ? r.rewardCoins : -r.penaltyCoins;
  }

  if (r.inputMode === 'MODE_A_CHOICE' && sub) {
    const k = String(sub.value);
    const isCorrect =
      r.correctChoices.includes(k) || Boolean(r.choices.find((c) => c.key === k)?.isCorrect);
    return isCorrect ? r.rewardCoins : -r.penaltyCoins;
  }

  return 0;
}

export interface OfflineChairScoreEntry {
  teamId: TeamId;
  chairs: string[];
  delta: number;
  reason: string;
}

/**
 * Requirement 11A: Pure score calculator for Offline Game 1.3 (8 Musical Chairs: A..H).
 * - Each physical chair corresponds to door key `'A'..'H'`.
 * - If a team sits on Rank #1 OR Rank #8 (or `choiceCount`), they earn `+300 ฿` (or `+700 ฿` if assigned to both #1 and #8).
 * - If a team sits on a non-winning chair (#2..#7), they earn `0 ฿`.
 */
export function scoreGame13ChairAssignment(
  round: RoundConfig,
  teamId: TeamId
): OfflineChairScoreEntry {
  const chairMap = {
    ...(round.polarityChairs || {}),
    ...(round.offlineChairAssignments || {}),
  };
  const lastRank = round.choiceCount || 8;
  const activeChoices = round.choices.slice(0, lastRank);
  const door1Key = activeChoices.find((c) => c.rank === 1)?.key || 'A';
  const doorLastKey =
    activeChoices.find((c) => c.rank === lastRank)?.key ||
    activeChoices.find((c) => c.rank === 8)?.key ||
    DOOR_LABELS[lastRank - 1] ||
    'H';

  const pickedKeys = Object.entries(chairMap)
    .filter(([, tid]) => tid === teamId)
    .map(([doorKey]) => doorKey);

  if (pickedKeys.length === 0) {
    return {
      teamId,
      chairs: [],
      delta: 0,
      reason: 'ไม่ได้นั่งเก้าอี้ (0 ฿)',
    };
  }

  const hit1 = pickedKeys.includes(door1Key);
  const hitLast = pickedKeys.includes(doorLastKey);
  const hits = (hit1 ? 1 : 0) + (hitLast ? 1 : 0);

  if (hits >= 2) {
    return {
      teamId,
      chairs: pickedKeys,
      delta: 700,
      reason: `นั่งเก้าอี้ ${pickedKeys.join(', ')} ถูกทั้ง #1 และ #${lastRank}! (+700 ฿)`,
    };
  }
  if (hits === 1) {
    const hitLabel = hit1 ? `#1 (${door1Key})` : `#${lastRank} (${doorLastKey})`;
    return {
      teamId,
      chairs: pickedKeys,
      delta: 300,
      reason: `นั่งเก้าอี้ ${pickedKeys.join(', ')} ตรงกับอันดับ ${hitLabel}! (+300 ฿)`,
    };
  }
  return {
    teamId,
    chairs: pickedKeys,
    delta: 0,
    reason: `นั่งเก้าอี้ ${pickedKeys.join(', ')} ไม่ตรงกับ #1 หรือ #${lastRank} (0 ฿)`,
  };
}

/**
 * Requirement 11B: Pure score calculator for Offline Game 2.3 (10 Musical Chairs: minY..maxY).
 * - Each chair key in `round.offlineChairAssignments` (or `chronoFastFingerClaims`) is the year string (e.g. `'2015'`).
 * - Exact targetYear chair: `+1,000 ฿`
 * - Within `<= 2` years of targetYear: `+400 ฿`
 * - `>= 3` years away: `-100 ฿` per year diff (max `-1,000 ฿`)
 */
export function scoreGame23ChairAssignment(
  round: RoundConfig,
  teamId: TeamId
): OfflineChairScoreEntry {
  const chairMap = {
    ...(round.chronoFastFingerClaims || {}),
    ...(round.offlineChairAssignments || {}),
  };
  const assignedYears = Object.entries(chairMap)
    .filter(([, tid]) => tid === teamId)
    .map(([yrStr]) => Number(yrStr))
    .filter((n) => Number.isFinite(n));

  if (assignedYears.length === 0) {
    return {
      teamId,
      chairs: [],
      delta: 0,
      reason: 'ไม่ได้นั่งเก้าอี้ (0 ฿)',
    };
  }

  // Pick the best chair if assigned multiple
  const bestYear = assignedYears.reduce((best, yr) =>
    Math.abs(yr - round.targetYear) < Math.abs(best - round.targetYear) ? yr : best
  );
  const scored = scoreChronoTeam(
    { ...round, chronoSubRound: 'CHRONO_SUB3_FAST_FINGER' },
    teamId,
    bestYear,
    0
  );

  return {
    teamId,
    chairs: assignedYears.map(String),
    delta: scored.delta,
    reason: `นั่งเก้าอี้ [${bestYear}] — ${scored.label}`,
  };
}

/**
 * Pure state reducer that calculates and applies Holy Coins for all 4 teams
 * from the spatial seat-assignment matrix in Offline Game 1.3 or Game 2.3.
 */
export function applyOfflineChairRewardsToState(
  prev: KrampusGameState,
  nowMs: number = Date.now()
): { nextState: KrampusGameState; entries: OfflineChairScoreEntry[]; summary: string[] } {
  const next = structuredClone(prev);
  const r = next.round;
  const isGame13 = r.gameStage === 'POLL_MINE' && r.eightDoorsSubRound === 'SUB3_POLARITY';
  const isGame23 =
    r.gameStage === 'TIMEJINX' && r.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER';

  const prevBalances: Record<TeamId, number> = {
    team1: prev.teams.team1.coins,
    team2: prev.teams.team2.coins,
    team3: prev.teams.team3.coins,
    team4: prev.teams.team4.coins,
  };

  const entries: OfflineChairScoreEntry[] = [];
  const summary: string[] = [];

  for (const tid of TEAM_ORDER) {
    const entry = isGame13
      ? scoreGame13ChairAssignment(r, tid)
      : isGame23
      ? scoreGame23ChairAssignment(r, tid)
      : { teamId: tid, chairs: [], delta: 0, reason: '0 ฿' };
    entries.push(entry);

    if (entry.chairs.length > 0) {
      next.teams[tid].coins += entry.delta;
      next.submissions[tid] = {
        teamId: tid,
        value: entry.chairs[0],
        secondaryValue: entry.chairs[1],
        submittedAt: nowMs,
        elapsedMs: 0,
        locked: true,
      };
      summary.push(`${next.teams[tid].name}: ${entry.reason}`);
    }
  }

  if (isGame13) {
    next.round.choices = next.round.choices.map((c) => ({ ...c, isOpened: true }));
  }

  next.round.status = 'REVEALED';
  next.round.rewardsApplied = true;
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;

  if (summary.length > 0) {
    next.transactions.unshift({
      id: `tx-chairs-${nowMs}`,
      timestamp: nowMs,
      teamId: 'ALL',
      delta: 0,
      reason: `ตัดสินเก้าอี้ดนตรีออฟไลน์: ${summary.join(' • ')}`,
      prevBalances,
    });
  }

  return { nextState: next, entries, summary };
}

/**
 * Pure transition when a main game (Game 1, Game 2, or Game 3) finishes:
 * - Marks the completed game stage in `clearedStages`
 * - Returns `round.gameStage` back to `'LOBBY'` (does NOT auto-launch the next game)
 * - Triggers the Cumulative Scoreboard Popup (`showLeaderboardOverlay: true`) on `/display`
 */
export function finishMainGameToLobby(
  prev: KrampusGameState,
  completedStage: GameStage
): KrampusGameState {
  const nextTeams = structuredClone(prev.teams);
  for (const tid of TEAM_ORDER) {
    if (!nextTeams[tid]) continue;
    // Enforce Global Resource Rule: ONLY Holy Coins (`coins`) persists across games!
    nextTeams[tid] = {
      ...nextTeams[tid],
      coins: nextTeams[tid].coins,
      shields: 3,
      candles: 3,
      isInKillingFloor: false,
      toyFactoryCurse: false,
    };
  }

  return {
    ...prev,
    teams: nextTeams,
    clearedStages: Array.from(new Set([...(prev.clearedStages || []), completedStage])),
    showLeaderboardOverlay: true,
    submissions: {},
    buzzerQueue: [],
    round: {
      ...prev.round,
      gameStage: 'LOBBY',
      status: 'IDLE',
      timerStartedAt: null,
      timerEndAt: null,
      timerRemainingMs: 0,
      briefingOpen: false,
      snakeDraftOrder: [],
      snakeDraftIndex: 0,
      snakeDraftPicks: [],
      chronoTrapsPlaced: {},
      chronoShields: {},
      chronoQuotas: {},
      chronoShieldInventory: {},
      chronoShieldsActivated: {},
      chronoSpinOrder: [],
      chronoSpinIndex: 0,
      chronoSpunWedges: {},
      chronoLastSpin: null,
      chronoActiveEvent: null,
      chronoUsedEvents: [],
      chronoEventLogs: [],
      chronoFastFingerClaims: {},
      toyFactory: undefined,
      lastMan: undefined,
    },
  };
}

/**
 * Pure transition when closing/dismissing the Cumulative Leaderboard Overlay:
 * Requirement 3: Transitions the game state back to the Mansion Map / Stage Hub (`WORLD_MAP`)
 * so the Host can prepare and launch the next stage cleanly.
 */
export function closeLeaderboardToMansionMap(prev: KrampusGameState): KrampusGameState {
  return {
    ...prev,
    roomLocked: true,
    showLeaderboardOverlay: false,
    showQrOverlay: false,
    round: {
      ...prev.round,
      gameStage: 'WORLD_MAP',
      status: 'IDLE',
      timerStartedAt: null,
      timerEndAt: null,
      timerRemainingMs: 0,
      briefingOpen: false,
      isDemoOpen: false,
      title: 'คฤหาสน์ครามปุส (Mansion World Map)',
      subtitle: 'เลือกด่านบททดสอบทั้ง 4 ห้องแห่งคฤหาสน์ครามปุส',
    },
  };
}

/**
 * Pure Finale Ranking Calculator:
 * Ranks teams 1st, 2nd, 3rd, 4th for the Simplified Final Leaderboard at the end of Game 4.
 */
export function computeFinaleTeamsRanking(state: KrampusGameState): Team[] {
  const championId = state.round.lastMan?.winnerTeamId;
  const lmsStates = state.round.lastMan?.teamStates;

  return TEAM_ORDER.map((tid) => state.teams[tid]).sort((a, b) => {
    if (a.id === championId) return -1;
    if (b.id === championId) return 1;

    if (lmsStates && lmsStates[a.id] && lmsStates[b.id]) {
      const tsA = lmsStates[a.id];
      const tsB = lmsStates[b.id];
      if (tsA.isGhost !== tsB.isGhost) {
        return tsA.isGhost ? 1 : -1;
      }
      if (tsB.step !== tsA.step) {
        return tsB.step - tsA.step;
      }
      if (tsB.hearts !== tsA.hearts) {
        return tsB.hearts - tsA.hearts;
      }
    }

    if (b.coins !== a.coins) return b.coins - a.coins;
    return b.shields - a.shields;
  });
}

export interface RankedTeamEntry {
  team: Team;
  /** Standard competition rank (1, 2, 3, or 4 — e.g. 1, 2, 2, 2 or 1, 1, 3, 4) */
  rank: number;
  /** True when 2 or more teams share this exact rank */
  isTied: boolean;
  /** Compact badge label, e.g. "#1" or "#1 ร่วม" */
  rankLabel: string;
  /** Ordinal badge label for Finale, e.g. "1ST" or "1ST ร่วม" */
  ordinalLabel: string;
  /** True when rank === 1 and team has positive coins & shields */
  isNiceLeader: boolean;
  /** True only when strictly sole 4th place (rank === 4) or coins <= 0 or shields <= 0 */
  isNaughty: boolean;
}

const ORDINAL_BY_RANK: Record<number, string> = {
  1: '1ST',
  2: '2ND',
  3: '3RD',
  4: '4TH',
};

/**
 * Pure Standard Competition Ranking ("1224" shared ranking) by Holy Coins.
 * - Teams with identical `coins` share the exact same `rank` number.
 * - Examples:
 *   - 1300, 1000, 1000, 1000 -> ranks #1, #2, #2, #2 (no team gets #4 / Naughty List)
 *   - 1500, 1500, 1000, 800  -> ranks #1, #1, #3, #4 (both #1 teams get Nice List)
 *   - 1000, 1000, 1000, 1000 -> ranks #1, #1, #1, #1 (all 4 teams share #1 ร่วม)
 */
export function computeSharedTeamsRanking(
  teams: Record<TeamId, Team>
): RankedTeamEntry[] {
  const sorted = TEAM_ORDER.map((id) => teams[id]).sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    if (b.shields !== a.shields) return b.shields - a.shields;
    return a.number - b.number;
  });

  const rawRanks: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0) {
      rawRanks.push(1);
    } else if (sorted[i].coins === sorted[i - 1].coins) {
      rawRanks.push(rawRanks[i - 1]);
    } else {
      rawRanks.push(i + 1);
    }
  }

  const rankCounts = new Map<number, number>();
  for (const r of rawRanks) {
    rankCounts.set(r, (rankCounts.get(r) || 0) + 1);
  }

  return sorted.map((team, idx) => {
    const rank = rawRanks[idx];
    const isTied = (rankCounts.get(rank) || 0) > 1;
    const baseOrdinal = ORDINAL_BY_RANK[rank] || `#${rank}`;
    const isNaughty = rank === 4 || team.coins <= 0 || team.shields <= 0;
    const isNiceLeader = rank === 1 && !isNaughty;

    return {
      team,
      rank,
      isTied,
      rankLabel: isTied ? `#${rank} ร่วม` : `#${rank}`,
      ordinalLabel: isTied ? `${baseOrdinal} ร่วม` : baseOrdinal,
      isNiceLeader,
      isNaughty,
    };
  });
}

/**
 * Pure Finale Standard Competition Ranking ("1224" shared ranking) for the end of Game 4.
 * Preserves shared ranks when non-champion teams tie on Game 4 progress & coins.
 */
export function computeFinaleSharedRanking(
  state: KrampusGameState
): RankedTeamEntry[] {
  const sorted = computeFinaleTeamsRanking(state);
  const championId = state.round.lastMan?.winnerTeamId;
  const lmsStates = state.round.lastMan?.teamStates;

  const isSameFinaleScore = (a: Team, b: Team): boolean => {
    if (a.id === championId || b.id === championId) {
      return a.id === b.id;
    }
    if (lmsStates && lmsStates[a.id] && lmsStates[b.id]) {
      const tsA = lmsStates[a.id];
      const tsB = lmsStates[b.id];
      return (
        tsA.isGhost === tsB.isGhost &&
        tsA.step === tsB.step &&
        tsA.hearts === tsB.hearts &&
        a.coins === b.coins
      );
    }
    return a.coins === b.coins;
  };

  const rawRanks: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0) {
      rawRanks.push(1);
    } else if (isSameFinaleScore(sorted[i], sorted[i - 1])) {
      rawRanks.push(rawRanks[i - 1]);
    } else {
      rawRanks.push(i + 1);
    }
  }

  const rankCounts = new Map<number, number>();
  for (const r of rawRanks) {
    rankCounts.set(r, (rankCounts.get(r) || 0) + 1);
  }

  return sorted.map((team, idx) => {
    const rank = rawRanks[idx];
    const isTied = (rankCounts.get(rank) || 0) > 1;
    const baseOrdinal = ORDINAL_BY_RANK[rank] || `#${rank}`;
    const isNaughty = rank === 4 || team.coins <= 0 || team.shields <= 0;
    const isNiceLeader = rank === 1 && !isNaughty;

    return {
      team,
      rank,
      isTied,
      rankLabel: isTied ? `#${rank} ร่วม` : `#${rank}`,
      ordinalLabel: isTied ? `${baseOrdinal} ร่วม` : baseOrdinal,
      isNiceLeader,
      isNaughty,
    };
  });
}
