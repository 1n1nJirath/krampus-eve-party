import { TEAM_ORDER } from '../data/initialData';
import {
  ChoiceOption,
  EightDoorsSubRound,
  KrampusGameState,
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
  const turnSec = nr.durationSeconds || 25;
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
    const unopenedDoors = nr.choices.filter((c) => !c.isOpened).length;
    const doorIdx = doorKey
      ? nr.choices.findIndex((c) => c.key === doorKey && !c.isOpened)
      : -1;

    if (doorKey !== null && doorIdx === -1) {
      return { applied: false, nextState: state };
    }

    const door = doorIdx >= 0 ? nr.choices[doorIdx] : null;
    const isExactMatch = Boolean(door && door.rank === expectedRank);

    if (isExactMatch && door) {
      // Exact match: 0 coins, 0 torches, door stays open with big #rank
      nr.choices[doorIdx] = { ...door, isOpened: true };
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

      // End immediately if #1 was opened
      if (door.rank === 1 || nr.pollMineExpectedRank < 1) {
        nr.status = 'REVEALED';
        nr.isTimerRunning = false;
        nr.timerStartedAt = null;
        nr.timerEndAt = null;
        nr.timerRemainingMs = 0;
        nr.rewardsApplied = true;
        nr.pollMineWinnerTeamId = getPollMineWinner(next);
        return { applied: true, nextState: next };
      }

      nr.snakeDraftIndex = nextQ3Idx;
      nr.timerStartedAt = now;
      nr.timerEndAt = now + turnSec * 1000;
      nr.timerRemainingMs = turnSec * 1000;
      return { applied: true, nextState: next };
    }

    // Wrong rank or timeout: 0 coins, -1 torch, door closes back (not opened!)
    team.shields = Math.max(0, team.shields - 1);
    team.candles = team.shields;

    let revived = false;
    let wasEliminated = false;

    if (team.shields === 0) {
      if (unopenedDoors >= 3) {
        // Mandatory revival: -500 coins (negative allowed) -> +2 torches
        team.coins -= POLL_MINE_REVIVAL_COST;
        team.shields = POLL_MINE_REVIVAL_TORCHES;
        team.candles = team.shields;
        revived = true;
      } else {
        // Late-final (< 3 unopened doors: only #2 & #1 left): Eliminated with NO -500 deduction!
        eliminated.add(teamId);
        nr.pollMineEliminatedTeams = Array.from(eliminated);
        wasEliminated = true;
      }
    }

    const nextQ3Idx = advanceQ3TurnIndex(order, idx, eliminated);
    nr.nextTurnTeamIndex = nextQ3Idx;
    nr.lastOpenedDoorKey = door?.key ?? null;
    nr.pollMineLastTurnOutcome = {
      teamId,
      doorIndex: doorIdx,
      doorKey: door?.key ?? null,
      isCorrect: false,
      coinDelta: revived ? -POLL_MINE_REVIVAL_COST : 0,
      torchDelta: -1,
      revived,
      eliminated: wasEliminated,
      timestamp: now,
    };
    nr.pollMineLastFeedback = {
      teamId,
      doorKey,
      isSafe: false,
      deltaCoins: revived ? -POLL_MINE_REVIVAL_COST : 0,
      deltaTorches: -1,
      revived,
      eliminated: wasEliminated,
      message: wasEliminated
        ? `💀 ไฟหมดช่วง 2 ประตูสุดท้าย — ตกรอบ!`
        : revived
        ? `❌ ผิดลำดับ (-1 🔥) ➔ กู้ชีพ -500 ฿ (+2 🔥)`
        : `❌ ผิดลำดับ (-1 🔥)`,
    };

    const survivors = order.filter((tid) => !eliminated.has(tid));
    if (survivors.length <= 1) {
      nr.status = 'REVEALED';
      nr.isTimerRunning = false;
      nr.timerStartedAt = null;
      nr.timerEndAt = null;
      nr.timerRemainingMs = 0;
      nr.rewardsApplied = true;
      nr.pollMineWinnerTeamId = survivors[0] ?? getPollMineWinner(next);
      return { applied: true, nextState: next };
    }

    nr.snakeDraftIndex = nextQ3Idx;
    nr.timerStartedAt = now;
    nr.timerEndAt = now + turnSec * 1000;
    nr.timerRemainingMs = turnSec * 1000;
    return { applied: true, nextState: next };
  }

  // -------------------------------------------------------------------------
  // QUESTIONS 1 & 2 (Top 5 / Middle 5, Snake Draft 8 turns)
  // -------------------------------------------------------------------------
  if (idx >= order.length) {
    return { applied: false, nextState: state };
  }

  const doorIdx = doorKey
    ? nr.choices.findIndex((c) => c.key === doorKey && !c.isOpened)
    : -1;
  if (doorKey !== null && doorIdx === -1) {
    return { applied: false, nextState: state };
  }

  const door = doorIdx >= 0 ? nr.choices[doorIdx] : null;
  const rank = door?.rank ?? 0;
  const isSafe = Boolean(door && isPollMineTargetRank(rank, subRound));

  if (door) {
    nr.choices[doorIdx] = { ...door, isOpened: true };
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
  nr.snakeDraftIndex = nextIdx;

  // "หลบคำตอบหมด!" — All 7 trap doors opened: -200 to ALL 4 teams immediately & end question
  if (trapCount >= 7) {
    nr.pollMineTrapExhausted = true;
    TEAM_ORDER.forEach((tid) => {
      if (next.teams[tid]) {
        next.teams[tid].coins += POLL_MINE_ALL_TRAPS_PENALTY;
      }
    });
    nr.pollMineLastTurnOutcome = {
      teamId,
      doorIndex: doorIdx,
      doorKey: door?.key ?? null,
      isCorrect: isSafe,
      coinDelta: deltaCoins,
      torchDelta: deltaTorches,
      revived,
      allTrapsTriggered: true,
      timestamp: now,
    };
    nr.choices = nr.choices.map((c) => ({ ...c, isOpened: true }));
    nr.status = 'REVEALED';
    nr.isTimerRunning = false;
    nr.timerStartedAt = null;
    nr.timerEndAt = null;
    nr.timerRemainingMs = 0;
    nr.rewardsApplied = true;
    return { applied: true, nextState: next };
  }

  nr.pollMineLastTurnOutcome = {
    teamId,
    doorIndex: doorIdx,
    doorKey: door?.key ?? null,
    isCorrect: isSafe,
    coinDelta: deltaCoins,
    torchDelta: deltaTorches,
    revived,
    allTrapsTriggered: false,
    timestamp: now,
  };

  // End immediately if all 5 target doors opened OR 8 turns completed -> Phase B full reveal
  if (targetCount >= 5 || nextIdx >= order.length) {
    nr.choices = nr.choices.map((c) => ({ ...c, isOpened: true }));
    nr.status = 'REVEALED';
    nr.isTimerRunning = false;
    nr.timerStartedAt = null;
    nr.timerEndAt = null;
    nr.timerRemainingMs = 0;
    nr.rewardsApplied = true;
    return { applied: true, nextState: next };
  }

  nr.timerStartedAt = now;
  nr.timerEndAt = now + turnSec * 1000;
  nr.timerRemainingMs = turnSec * 1000;
  return { applied: true, nextState: next };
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
