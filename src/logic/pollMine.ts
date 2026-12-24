import { TEAM_ORDER } from '../data/initialData';
import {
  ChoiceOption,
  EightDoorsSubRound,
  KrampusGameState,
  QuestionPreset,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';
import { cloneGameState } from './lobbyLogic';

export const POLL_MINE_START_COINS = 1000;
export const POLL_MINE_START_TORCHES = 3;
export const POLL_MINE_TARGET_REWARD = 200;
export const POLL_MINE_ALL_TRAPS_PENALTY = -200;
export const POLL_MINE_REVIVAL_COST = 500;
export const POLL_MINE_REVIVAL_TORCHES = 2;
export const POLL_MINE_Q3_MAX_ROUNDS = 3;

export function getPollMineActiveTeams(teams: Record<TeamId, Team>): TeamId[] {
  const reg = TEAM_ORDER.filter((tid) => teams[tid]?.isRegistered);
  return reg.length >= 2 ? reg : [...TEAM_ORDER];
}

export function buildPollMineCyclicOrder(
  teams: Record<TeamId, Team>,
  questionNumber: 1 | 2 | 3,
  startTeamIndex: number = 0
): TeamId[] {
  const active = getPollMineActiveTeams(teams);
  if (active.length === 0) return [];
  const start = ((startTeamIndex % active.length) + active.length) % active.length;
  if (questionNumber === 3) {
    // Q3: Continuous cyclic base order 1 -> 2 -> 3 -> 4 (pointer starts at startTeamIndex)
    return [...active];
  }
  // Q1 & Q2: Continuous cyclic 8 turns starting from carried-over startTeamIndex
  const turns: TeamId[] = [];
  for (let i = 0; i < 8; i++) {
    turns.push(active[(start + i) % active.length]);
  }
  return turns;
}

/**
 * A question loaded straight from the question bank arrives without a turn queue. Without one, neither
 * the players nor the Host can open a door, so build the queue here and carry the turn over from `prev`.
 */
export function ensurePollMineTurnOrder(
  prev: KrampusGameState,
  next: KrampusGameState
): KrampusGameState {
  const r = next.round;
  const questionNumber =
    r.eightDoorsSubRound === 'SUB1_SURVIVAL'
      ? 1
      : r.eightDoorsSubRound === 'SUB2_SNAKE_DRAFT'
      ? 2
      : r.eightDoorsSubRound === 'SUB3_POLARITY'
      ? 3
      : null;
  if (
    !questionNumber ||
    r.gameStage !== 'POLL_MINE' ||
    r.inputMode !== 'MODE_A_CHOICE' ||
    (r.status !== 'IDLE' && r.status !== 'ACTIVE') ||
    (r.snakeDraftOrder?.length ?? 0) > 0 ||
    (r.snakeDraftPicks?.length ?? 0) > 0
  ) {
    return next;
  }
  const activeCount = Math.max(1, getPollMineActiveTeams(next.teams).length);
  const carried =
    r.nextTurnTeamIndex ??
    (prev.round.gameStage === 'POLL_MINE' ? prev.round.nextTurnTeamIndex : undefined) ??
    0;
  const startTurnIdx = carried % activeCount;
  return {
    ...next,
    round: {
      ...r,
      snakeDraftOrder: buildPollMineCyclicOrder(next.teams, questionNumber, startTurnIdx),
      snakeDraftIndex: questionNumber === 3 ? startTurnIdx : 0,
      nextTurnTeamIndex: startTurnIdx,
      pollMineTurnPhase: r.pollMineTurnPhase ?? 'PICKING',
      pollMineExpectedRank: questionNumber === 3 ? r.pollMineExpectedRank ?? 12 : undefined,
      pollMineEliminatedTeams: questionNumber === 3 ? r.pollMineEliminatedTeams ?? [] : undefined,
      pollMineStartCoins: r.pollMineStartCoins ?? {
        team1: next.teams.team1?.coins ?? 0,
        team2: next.teams.team2?.coins ?? 0,
        team3: next.teams.team3?.coins ?? 0,
        team4: next.teams.team4?.coins ?? 0,
      },
    },
  };
}

/** Why no door can be opened right now, for the Host's proxy pickers. Null when picking is open. */
export function getPollMinePickBlockReason(round: RoundConfig): string | null {
  if (round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' || round.doorZoomPaused) {
    return round.pollMinePendingQuestionEnd
      ? 'จบข้อนี้แล้ว กด "▶ เฉลยอันดับทั้งหมด"'
      : 'กำลังเฉลยประตู กด "▶ คิวทีมถัดไป" ก่อน';
  }
  if (round.status === 'IDLE') return 'กด "▶ เริ่มจับเวลาเทิร์น" ก่อน จึงจะเลือกแทนได้';
  if (round.status === 'LOCKED') return 'เวลาหยุดอยู่ เริ่มจับเวลาต่อก่อน จึงจะเลือกแทนได้';
  if (round.status !== 'ACTIVE') return 'ข้อนี้เฉลยแล้ว';
  return null;
}

/** Backwards-compatible alias */
export function buildPollMineSnakeOrder(
  teams: Record<TeamId, Team>,
  questionNumber: 1 | 2 | 3,
  startTeamIndex: number = 0
): TeamId[] {
  return buildPollMineCyclicOrder(teams, questionNumber, startTeamIndex);
}

export function getPollMineTargetRange(subRound: EightDoorsSubRound): { min: number; max: number } {
  if (subRound === 'SUB2_SNAKE_DRAFT') {
    return { min: 3, max: 7 }; // Q2: Middle 5 (#3-#7)
  }
  return { min: 1, max: 5 }; // Q1: Top 5 (#1-#5)
}

export function isPollMineTargetRank(rank: number, subRound: EightDoorsSubRound): boolean {
  const { min, max } = getPollMineTargetRange(subRound);
  return rank >= min && rank <= max;
}

/**
 * Initializes all teams for Game 1 (The Poll Mine):
 * - 1,000 Coins each
 * - 3 Torches (shields = 3) each
 */
export function initPollMineGame(state: KrampusGameState): KrampusGameState {
  const next = cloneGameState(state);
  TEAM_ORDER.forEach((tid) => {
    const t = next.teams[tid];
    if (t) {
      next.teams[tid] = {
        ...t,
        coins: POLL_MINE_START_COINS,
        shields: POLL_MINE_START_TORCHES,
        candles: POLL_MINE_START_TORCHES,
      };
    }
  });
  return next;
}

/**
 * Configures a Poll Mine question (1, 2, or 3) on `next.round`.
 */
export function startPollMineQuestion(
  state: KrampusGameState,
  questionNumber: 1 | 2 | 3,
  choices: ChoiceOption[],
  turnSeconds: 20 | 25 | 30 = 25,
  now: number = Date.now(),
  meta?: { title?: string; questionText?: string; presetId?: string }
): KrampusGameState {
  const next = cloneGameState(state);
  const subRound: EightDoorsSubRound =
    questionNumber === 1
      ? 'SUB1_SURVIVAL'
      : questionNumber === 2
      ? 'SUB2_SNAKE_DRAFT'
      : 'SUB3_POLARITY';
  const active = getPollMineActiveTeams(next.teams);
  const startTurnIdx =
    questionNumber === 1
      ? 0
      : ((next.round.nextTurnTeamIndex ?? 0) % Math.max(1, active.length));
  const order = buildPollMineCyclicOrder(next.teams, questionNumber, startTurnIdx);
  const { min, max } = getPollMineTargetRange(subRound);
  const cleanChoices = choices.slice(0, 12).map((c) => ({ ...c, isOpened: false }));

  next.submissions = {};
  next.round = {
    ...next.round,
    id: `poll-mine-q${questionNumber}-${now}`,
    presetId: meta?.presetId ?? next.round.presetId,
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: subRound,
    title:
      meta?.title ||
      (questionNumber === 1
        ? 'เกม 1 · ข้อที่ 1 (Top 5)'
        : questionNumber === 2
        ? 'เกม 1 · ข้อที่ 2 (Middle 5)'
        : 'เกม 1 · ข้อที่ 3 (Final #12 ➔ #1)'),
    subtitle:
      questionNumber === 3
        ? 'เปิดประตูเรียงจากอันดับน้อยสุด (#12) ไล่ขึ้นไปหา (#1)!'
        : `ตามหา 5 อันดับเป้าหมาย (#${min}–#${max})`,
    questionText: meta?.questionText ?? next.round.questionText,
    choiceCount: cleanChoices.length,
    choices: cleanChoices,
    safeRankMin: min,
    safeRankMax: max,
    snakeDraftOrder: order,
    snakeDraftIndex: questionNumber === 3 ? startTurnIdx : 0,
    snakeDraftPicks: [],
    doorRevealMode: 'instant',
    lastOpenedDoorKey: null,
    nextTurnTeamIndex: startTurnIdx,
    pollMineExpectedRank: questionNumber === 3 ? 12 : undefined,
    pollMineEliminatedTeams: questionNumber === 3 ? [] : undefined,
    pollMineTrapExhausted: false,
    pollMineWinnerTeamId: null,
    pollMineLastFeedback: null,
    pollMineLastTurnOutcome: null,
    pollMineTurnPhase: 'PICKING',
    pollMineActiveRevealDoorKey: null,
    pollMinePendingQuestionEnd: false,
    pollMineStartCoins: {
      team1: next.teams.team1?.coins ?? 0,
      team2: next.teams.team2?.coins ?? 0,
      team3: next.teams.team3?.coins ?? 0,
      team4: next.teams.team4?.coins ?? 0,
    },
    durationSeconds: turnSeconds,
    timerStartedAt: now,
    timerEndAt: now + turnSeconds * 1000,
    timerRemainingMs: turnSeconds * 1000,
    isTimerRunning: true,
    status: 'ACTIVE',
    rewardsApplied: false,
  };
  return next;
}

/**
 * Determines the Game 1 winner among surviving teams:
 * Highest coins (tie-breaker: most remaining torches).
 */
export function getPollMineWinner(state: KrampusGameState): TeamId {
  const eliminated = new Set(state.round.pollMineEliminatedTeams || []);
  const active = getPollMineActiveTeams(state.teams);
  const survivors = active.filter((tid) => !eliminated.has(tid));
  const pool = survivors.length > 0 ? survivors : active;
  return [...pool].sort((a, b) => {
    const ta = state.teams[a];
    const tb = state.teams[b];
    if (tb.coins !== ta.coins) return tb.coins - ta.coins;
    return tb.shields - ta.shields;
  })[0];
}

function advanceQ3TurnIndex(
  order: TeamId[],
  currentIdx: number,
  eliminated: Set<TeamId>
): number {
  const len = order.length;
  for (let offset = 1; offset <= len; offset++) {
    const candidateIdx = (currentIdx + offset) % len;
    if (!eliminated.has(order[candidateIdx])) {
      return candidateIdx;
    }
  }
  return currentIdx;
}

/**
 * Applies a single Poll Mine turn (doorKey = 'A'..'L', or null for turn timeout).
 * Handles Q1/Q2 (Top 5 / Middle 5, 7-trap exhaustion -200 all teams, 0-torch -500/+2 revival, Phase B full reveal)
 * and Q3 (Sequential #12 -> #1, close-back on miss, <3 doors elimination vs revival).
 */
export function applyPollMinePick(
  state: KrampusGameState,
  teamId: TeamId,
  doorKey: string | null,
  now: number = Date.now()
): { applied: boolean; nextState: KrampusGameState } {
  const r = state.round;
  if (r.gameStage !== 'POLL_MINE' || r.status !== 'ACTIVE') {
    return { applied: false, nextState: state };
  }
  if (r.pollMineTurnPhase === 'AWAITING_NEXT_TURN') {
    return { applied: false, nextState: state };
  }

  const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const active = getPollMineActiveTeams(state.teams);
  const order = r.snakeDraftOrder && r.snakeDraftOrder.length > 0
    ? r.snakeDraftOrder
    : buildPollMineCyclicOrder(
        state.teams,
        subRound === 'SUB2_SNAKE_DRAFT' ? 2 : subRound === 'SUB3_POLARITY' ? 3 : 1,
        r.nextTurnTeamIndex ?? 0
      );
  const idx = r.snakeDraftIndex ?? 0;
  const activeTid = order[idx % order.length];
  if (activeTid !== teamId) {
    return { applied: false, nextState: state };
  }

  const next = cloneGameState(state);
  const nr = next.round;
  const team = next.teams[teamId];
  const turnSec = nr.durationSeconds || 90;
  const currentTeamPos = Math.max(0, active.indexOf(teamId));
  const nextCyclicTeamIdx = (currentTeamPos + 1) % Math.max(1, active.length);

  // -------------------------------------------------------------------------
  // QUESTION 3 (FINAL ROUND): Sequential #12 -> #1 (Online via /play)
  // -------------------------------------------------------------------------
  if (subRound === 'SUB3_POLARITY') {
    const eliminated = new Set<TeamId>(nr.pollMineEliminatedTeams || []);
    if (eliminated.has(teamId)) {
      return { applied: false, nextState: state };
    }

    const expectedRank = nr.pollMineExpectedRank ?? 12;
    const openedCount = nr.choices.filter((c) => c.isOpened).length;
    let doorIdx = doorKey
      ? nr.choices.findIndex((c) => c.key === doorKey && !c.isOpened)
      : -1;

    if (doorKey !== null && doorIdx === -1) {
      return { applied: false, nextState: state };
    }

    // Timeout auto-pick: guaranteed wrong-order door (fallback to any unopened door)
    if (doorKey === null) {
      const wrongDoors = nr.choices
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => !c.isOpened && c.rank !== expectedRank);
      const anyUnopened = nr.choices
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => !c.isOpened);
      const pool = wrongDoors.length > 0 ? wrongDoors : anyUnopened;
      if (pool.length > 0) {
        doorIdx = pool[Math.floor(Math.random() * pool.length)].i;
      }
    }

    const door = doorIdx >= 0 ? nr.choices[doorIdx] : null;
    const isExactMatch = Boolean(door && door.rank === expectedRank);
    const q3Picks = [...(nr.snakeDraftPicks || [])];
    q3Picks.push({
      teamId,
      doorKey: door?.key || 'TIMEOUT',
      rank: door?.rank ?? 0,
      isSafe: isExactMatch,
      applied: true,
    });
    nr.snakeDraftPicks = q3Picks;
    const maxQ3Turns = POLL_MINE_Q3_MAX_ROUNDS * Math.max(1, order.length);
    const reachedQ3RoundCap = q3Picks.length >= maxQ3Turns;

    if (isExactMatch && door) {
      // Exact match: door stays open with big #rank & opening team avatar, pause in AWAITING_NEXT_TURN
      nr.choices[doorIdx] = { ...door, isOpened: true, openedByTeamId: teamId };
      nr.lastOpenedDoorKey = door.key;
      nr.pollMineExpectedRank = expectedRank - 1;
      const nextQ3Idx = advanceQ3TurnIndex(order, idx, eliminated);
      nr.nextTurnTeamIndex = nextQ3Idx;
      nr.pollMineLastTurnOutcome = {
        teamId,
        doorIndex: doorIdx,
        doorKey: door.key,
        isCorrect: true,
        coinDelta: 0,
        torchDelta: 0,
        revealedRank: door.rank,
        timestamp: now,
      };
      nr.pollMineLastFeedback = {
        teamId,
        doorKey: door.key,
        isSafe: true,
        rank: door.rank,
        deltaCoins: 0,
        deltaTorches: 0,
        message: `✅ ถูกต้อง! #${door.rank}`,
      };

      const remainingDoors = nr.choices.filter((c) => !c.isOpened).length;
      const questionEnded =
        door.rank === 1 ||
        nr.pollMineExpectedRank < 1 ||
        remainingDoors <= 2 ||
        reachedQ3RoundCap;
      nr.pollMineTurnPhase = 'AWAITING_NEXT_TURN';
      nr.pollMineActiveRevealDoorKey = door.key;
      nr.pollMinePendingQuestionEnd = questionEnded;
      nr.isTimerRunning = false;
      nr.timerStartedAt = null;
      nr.timerEndAt = null;
      nr.timerRemainingMs = 0;
      if (questionEnded) {
        nr.pollMineWinnerTeamId = getPollMineWinner(next);
      }
      return { applied: true, nextState: next };
    }

    // Wrong rank or timeout: -1 torch immediately, door closes back (isOpened = false, NO rank revealed!)
    team.shields = Math.max(0, team.shields - 1);
    team.candles = team.shields;

    const revived = false;
    let wasEliminated = false;

    // Game 1.3: Zero-Torch Instant Elimination (NO -500 bailout, NO +2 torches)
    if (team.shields <= 0) {
      team.shields = 0;
      team.candles = 0;
      eliminated.add(teamId);
      nr.pollMineEliminatedTeams = Array.from(eliminated);
      wasEliminated = true;
    }

    const nextQ3Idx = advanceQ3TurnIndex(order, idx, eliminated);
    nr.nextTurnTeamIndex = nextQ3Idx;
    nr.lastOpenedDoorKey = door?.key ?? null;
    nr.pollMineLastTurnOutcome = {
      teamId,
      doorIndex: doorIdx,
      doorKey: door?.key ?? null,
      isCorrect: false,
      coinDelta: 0,
      torchDelta: -1,
      revived,
      eliminated: wasEliminated,
      isTimeout: doorKey === null,
      timestamp: now,
    };
    nr.pollMineLastFeedback = {
      teamId,
      doorKey,
      isSafe: false,
      deltaCoins: 0,
      deltaTorches: -1,
      revived,
      eliminated: wasEliminated,
      message: wasEliminated
        ? `💀 คบเพลิงหมด · ตายทันที!`
        : doorKey === null
        ? `⏰ หมดเวลา — สุ่มเปิดให้อัตโนมัติ! -1 🔥`
        : `❌ ผิดลำดับ! -1 🔥`,
    };

    const survivors = order.filter((tid) => !eliminated.has(tid));
    const questionEnded = survivors.length <= 1 || reachedQ3RoundCap;
    nr.pollMineTurnPhase = 'AWAITING_NEXT_TURN';
    nr.pollMineActiveRevealDoorKey = door?.key ?? null;
    nr.pollMinePendingQuestionEnd = questionEnded;
    nr.isTimerRunning = false;
    nr.timerStartedAt = null;
    nr.timerEndAt = null;
    nr.timerRemainingMs = 0;
    if (questionEnded) {
      nr.pollMineWinnerTeamId = survivors[0] ?? getPollMineWinner(next);
    }
    return { applied: true, nextState: next };
  }

  // -------------------------------------------------------------------------
  // QUESTIONS 1 & 2 (Top 5 / Middle 5, Snake Draft 8 turns)
  // -------------------------------------------------------------------------
  if (idx >= order.length) {
    return { applied: false, nextState: state };
  }

  let doorIdx = doorKey
    ? nr.choices.findIndex((c) => c.key === doorKey && !c.isOpened)
    : -1;
  if (doorKey !== null && doorIdx === -1) {
    return { applied: false, nextState: state };
  }

  // Timeout auto-pick: guaranteed trap door (fallback to any unopened door)
  if (doorKey === null) {
    const trapPool = nr.choices
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => !c.isOpened && !isPollMineTargetRank(c.rank ?? 0, subRound));
    const anyUnopened = nr.choices
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => !c.isOpened);
    const pool = trapPool.length > 0 ? trapPool : anyUnopened;
    if (pool.length > 0) {
      doorIdx = pool[Math.floor(Math.random() * pool.length)].i;
    }
  }

  const door = doorIdx >= 0 ? nr.choices[doorIdx] : null;
  const rank = door?.rank ?? 0;
  const isSafe = Boolean(door && isPollMineTargetRank(rank, subRound));

  if (door) {
    nr.choices[doorIdx] = { ...door, isOpened: true, openedByTeamId: teamId };
    nr.lastOpenedDoorKey = door.key;
  }

  const picks = [...(nr.snakeDraftPicks || [])];
  picks.push({
    teamId,
    doorKey: door?.key || 'TIMEOUT',
    rank,
    isSafe,
    applied: true,
  });
  nr.snakeDraftPicks = picks;

  let deltaCoins = 0;
  let deltaTorches = 0;
  let revived = false;

  if (isSafe) {
    deltaCoins = POLL_MINE_TARGET_REWARD;
    deltaTorches = 1;
    team.coins += POLL_MINE_TARGET_REWARD;
    team.shields += 1;
    team.candles = team.shields;
  } else {
    deltaTorches = -1;
    team.shields = Math.max(0, team.shields - 1);
    team.candles = team.shields;
    if (team.shields === 0) {
      team.coins -= POLL_MINE_REVIVAL_COST;
      team.shields = POLL_MINE_REVIVAL_TORCHES;
      team.candles = team.shields;
      revived = true;
    }
  }

  nr.nextTurnTeamIndex = nextCyclicTeamIdx;
  nr.pollMineLastFeedback = {
    teamId,
    doorKey: door?.key || null,
    isSafe,
    deltaCoins,
    deltaTorches,
    revived,
    message: isSafe
      ? `✅ ถูกเป้าหมาย (+200 ฿, +1 🔥)`
      : revived
      ? `❌ พลาด/กับดัก (-1 🔥) ➔ กู้ชีพ -500 ฿ (+2 🔥)`
      : `❌ พลาด/กับดัก (-1 🔥)`,
  };

  // Count opened targets & traps
  const targetCount = nr.choices.filter(
    (c) => c.isOpened && isPollMineTargetRank(c.rank ?? 0, subRound)
  ).length;
  const trapCount = nr.choices.filter(
    (c) => c.isOpened && !isPollMineTargetRank(c.rank ?? 0, subRound)
  ).length;

  const nextIdx = idx + 1;
  const trapExhausted = trapCount >= 7;

  // "หลบคำตอบหมด!" — All 7 trap doors opened: -200 to ALL 4 teams immediately
  if (trapExhausted) {
    nr.pollMineTrapExhausted = true;
    TEAM_ORDER.forEach((tid) => {
      if (next.teams[tid]) {
        next.teams[tid].coins += POLL_MINE_ALL_TRAPS_PENALTY;
      }
    });
  }

  nr.pollMineLastTurnOutcome = {
    teamId,
    doorIndex: doorIdx,
    doorKey: door?.key ?? null,
    isCorrect: isSafe,
    coinDelta: deltaCoins,
    torchDelta: deltaTorches,
    revived,
    allTrapsTriggered: trapExhausted,
    isTimeout: doorKey === null,
    timestamp: now,
  };

  // Pause cleanly in AWAITING_NEXT_TURN — NEVER auto-advance without Admin's ▶ คิวทีมถัดไป
  const questionEnded = trapExhausted || targetCount >= 5 || nextIdx >= order.length;
  nr.pollMineTurnPhase = 'AWAITING_NEXT_TURN';
  nr.pollMineActiveRevealDoorKey = door?.key ?? null;
  nr.pollMinePendingQuestionEnd = questionEnded;
  nr.isTimerRunning = false;
  nr.timerStartedAt = null;
  nr.timerEndAt = null;
  nr.timerRemainingMs = 0;
  return { applied: true, nextState: next };
}

export const submitGame1DoorPick = applyPollMinePick;

/**
 * Host-authoritative turn timeout auto-pick for Game 1 (1.1, 1.2, and 1.3):
 * Picks one random currently unopened door on behalf of the active turn team
 * and transitions into the exact same AWAITING_NEXT_TURN Zoom-In Reveal state
 * WITHOUT prematurely ending the question or game.
 */
export function resolveGame1TurnTimeout(
  state: KrampusGameState,
  now: number = Date.now()
): { applied: boolean; nextState: KrampusGameState } {
  const r = state.round;
  if (r.gameStage !== 'POLL_MINE' || r.inputMode !== 'MODE_A_CHOICE') {
    return { applied: false, nextState: state };
  }
  if (
    r.pollMineTurnPhase === 'AWAITING_NEXT_TURN' ||
    r.pollMineTurnPhase === 'QUESTION_REVEAL' ||
    r.pollMineTurnPhase === 'GAME1_SUMMARY'
  ) {
    return { applied: false, nextState: state };
  }
  const hasUnopened = r.choices.some((c) => !c.isOpened);
  if (!hasUnopened) {
    return { applied: false, nextState: state };
  }
  const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const order =
    r.snakeDraftOrder && r.snakeDraftOrder.length > 0
      ? r.snakeDraftOrder
      : buildPollMineCyclicOrder(
          state.teams,
          subRound === 'SUB2_SNAKE_DRAFT' ? 2 : subRound === 'SUB3_POLARITY' ? 3 : 1,
          r.nextTurnTeamIndex ?? 0
        );
  if (order.length === 0) {
    return { applied: false, nextState: state };
  }
  const idx = r.snakeDraftIndex ?? 0;
  const activeTid = order[idx % order.length];
  if (!activeTid) {
    return { applied: false, nextState: state };
  }
  return applyPollMinePick(state, activeTid, null, now);
}

/**
 * Step B (Admin clicks ▶ คิวทีมถัดไป or ▶ เฉลยอันดับทั้งหมด):
 * Advances from AWAITING_NEXT_TURN -> PICKING (next eligible team) or QUESTION_REVEAL (end of question).
 */
export function advancePollMineNextTurn(
  state: KrampusGameState,
  now: number = Date.now()
): KrampusGameState {
  const r = state.round;
  if (r.gameStage !== 'POLL_MINE') return state;

  const next = cloneGameState(state);
  const nr = next.round;
  const subRound = nr.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const order = nr.snakeDraftOrder && nr.snakeDraftOrder.length > 0
    ? nr.snakeDraftOrder
    : buildPollMineCyclicOrder(
        next.teams,
        subRound === 'SUB2_SNAKE_DRAFT' ? 2 : subRound === 'SUB3_POLARITY' ? 3 : 1,
        nr.nextTurnTeamIndex ?? 0
      );
  const idx = nr.snakeDraftIndex ?? 0;
  const turnSec = nr.durationSeconds || 90;

  nr.pollMineActiveRevealDoorKey = null;

  if (nr.pollMinePendingQuestionEnd) {
    nr.pollMinePendingQuestionEnd = false;
    nr.pollMineTurnPhase = 'QUESTION_REVEAL';
    nr.choices = nr.choices.map((c) => ({ ...c, isOpened: true }));
    nr.status = 'REVEALED';
    nr.isTimerRunning = false;
    nr.timerStartedAt = null;
    nr.timerEndAt = null;
    nr.timerRemainingMs = 0;
    nr.rewardsApplied = true;
    if (subRound === 'SUB3_POLARITY' && !nr.pollMineWinnerTeamId) {
      nr.pollMineWinnerTeamId = getPollMineWinner(next);
    }
    return next;
  }

  if (subRound === 'SUB3_POLARITY') {
    const eliminated = new Set<TeamId>(nr.pollMineEliminatedTeams || []);
    const nextQ3Idx = advanceQ3TurnIndex(order, idx, eliminated);
    nr.snakeDraftIndex = nextQ3Idx;
    nr.nextTurnTeamIndex = nextQ3Idx;
  } else {
    nr.snakeDraftIndex = idx + 1;
  }

  nr.pollMineTurnPhase = 'PICKING';
  nr.status = 'ACTIVE';
  nr.isTimerRunning = true;
  nr.timerStartedAt = now;
  nr.timerEndAt = now + turnSec * 1000;
  nr.timerRemainingMs = turnSec * 1000;
  return next;
}

/**
 * Transitions from QUESTION_REVEAL -> GAME1_SUMMARY (4-Mascot Torch & Cash Summary Stage).
 */
export function enterPollMineSummary(state: KrampusGameState): KrampusGameState {
  if (state.round.gameStage !== 'POLL_MINE') return state;
  const next = cloneGameState(state);
  next.round.pollMineTurnPhase = 'GAME1_SUMMARY';
  next.round.pollMineActiveRevealDoorKey = null;
  next.round.status = 'REVEALED';
  next.round.isTimerRunning = false;
  return next;
}

export interface Q3MissedDoorLogEntry {
  turnNumber: number;
  teamId: TeamId;
  doorIndex: number;
  doorKey: string;
  actualRank: number;
  timestamp: number;
}

/**
 * Host/Admin-only helper to append a missed Q3 (1.3) door pick to the private MC log
 * without ever leaking missed door ranks into STATE_SYNC.
 */
export function appendQ3MissedDoorLog(
  existing: Q3MissedDoorLogEntry[],
  round: Pick<KrampusGameState['round'], 'eightDoorsSubRound' | 'pollMineLastTurnOutcome' | 'choices'>
): Q3MissedDoorLogEntry[] {
  if (round.eightDoorsSubRound !== 'SUB3_POLARITY') return existing;
  const out = round.pollMineLastTurnOutcome;
  if (!out || out.isCorrect || !out.doorKey || out.doorIndex < 0) return existing;
  if (existing.some((e) => e.timestamp === out.timestamp)) return existing;
  const choice = round.choices[out.doorIndex];
  const actualRank = choice?.rank ?? 0;
  return [
    ...existing,
    {
      turnNumber: existing.length + 1,
      teamId: out.teamId,
      doorIndex: out.doorIndex,
      doorKey: out.doorKey,
      actualRank,
      timestamp: out.timestamp,
    },
  ];
}

export const GAME1_CUSTOM_PRESETS_KEY = 'krampus_game1_custom_presets_v1';

/**
 * Loads Admin-saved custom Game 1 presets from localStorage (score-free: title + 12 ranked labels).
 */
export function loadCustomGame1Presets(): Record<string, QuestionPreset> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(GAME1_CUSTOM_PRESETS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, QuestionPreset>;
  } catch {
    return {};
  }
}

export function saveCustomGame1Preset(preset: QuestionPreset): Record<string, QuestionPreset> {
  const existing = loadCustomGame1Presets();
  const next = { ...existing, [preset.id]: preset };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GAME1_CUSTOM_PRESETS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function clearCustomGame1Presets(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(GAME1_CUSTOM_PRESETS_KEY);
    }
  } catch {
    // ignore
  }
}

export function mergeGame1CustomPresets(
  basePresets: QuestionPreset[],
  customMap: Record<string, QuestionPreset>
): QuestionPreset[] {
  if (!customMap || Object.keys(customMap).length === 0) return basePresets;
  return basePresets.map((p) => {
    const custom = customMap[p.id];
    if (!custom || p.gameStage !== 'POLL_MINE') return p;
    return {
      ...p,
      ...custom,
      id: p.id,
      gameStage: 'POLL_MINE',
      choices: (custom.choices || p.choices).map((c, idx) => ({
        key: c.key || p.choices[idx]?.key || String.fromCharCode(65 + idx),
        label: String(c.label ?? '').trim() || p.choices[idx]?.label || `ตัวเลือก ${idx + 1}`,
        rank: typeof c.rank === 'number' ? c.rank : idx + 1,
        ...(c.logoUrl ? { logoUrl: c.logoUrl } : p.choices[idx]?.logoUrl ? { logoUrl: p.choices[idx].logoUrl } : {}),
        isCorrect: Boolean(c.isCorrect),
        isTrap: Boolean(c.isTrap),
      })),
    };
  });
}

/**
 * Builds a clean, score-free QuestionPreset from the currently edited Game 1 round.
 */
export function buildSavedPresetFromRound(
  round: RoundConfig,
  existingPreset?: QuestionPreset
): QuestionPreset {
  const sub: EightDoorsSubRound =
    round.eightDoorsSubRound || existingPreset?.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const count = Math.max(8, Math.min(12, round.choiceCount || 12));
  const targetRange = getPollMineTargetRange(sub);

  const normalizedChoices: ChoiceOption[] = round.choices.slice(0, count).map((c, idx) => {
    const rank = typeof c.rank === 'number' && c.rank >= 1 && c.rank <= count ? c.rank : idx + 1;
    const isCorrect =
      sub === 'SUB3_POLARITY'
        ? rank === count
        : rank >= targetRange.min && rank <= targetRange.max;
    const isTrap = sub === 'SUB3_POLARITY' ? false : !isCorrect;
    return {
      key: c.key || String.fromCharCode(65 + idx),
      label: String(c.label ?? '').trim() || `ตัวเลือก ${idx + 1}`,
      rank,
      ...(c.logoUrl ? { logoUrl: c.logoUrl } : {}),
      isCorrect,
      isTrap,
    };
  });

  return {
    id:
      round.presetId ||
      existingPreset?.id ||
      (sub === 'SUB3_POLARITY' ? 'pm-3' : sub === 'SUB2_SNAKE_DRAFT' ? 'pm-2' : 'pm-1'),
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: sub,
    title: round.title || existingPreset?.title || 'ห้อง 1 · โถงประตู 12 บาน',
    subtitle: round.subtitle || existingPreset?.subtitle || '',
    questionText: round.questionText || existingPreset?.questionText || '',
    choiceCount: count,
    choices: normalizedChoices,
    correctChoices: normalizedChoices.filter((c) => c.isCorrect).map((c) => c.key),
    trapChoices: normalizedChoices.filter((c) => c.isTrap).map((c) => c.key),
    rewardCoins: POLL_MINE_TARGET_REWARD,
    penaltyCoins: 0,
    durationSeconds: round.durationSeconds || 25,
  };
}
