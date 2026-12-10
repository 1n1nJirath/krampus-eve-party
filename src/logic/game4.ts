import { getActiveTeamIds, TEAM_ORDER } from '../data/initialData';
import {
  KrampusGameState,
  LastManMinigameId,
  LastManPart1Question,
  LastManPart2Question,
  LastManPart2Statement,
  Part2RevealBreakdownEntry,
  TeamId,
} from '../types/game';
import {
  generateAmidakujiState,
  getCombinedAmidakujiRungs,
  traceAmidakujiPath,
} from './amidakuji';
import { cloneGameState } from './lobbyLogic';

export const GAME4_STARTING_HEARTS = 3;
export const GAME4_CURSED_HEARTS = 2;
export const GAME4_PART1_TRIVIA_REWARD = 250;
export const GAME4_PART1_SOLE_SURVIVOR = 500;
export const GAME4_PART1_ALL_SAFE_BONUS = 100;
export const GAME4_MINIGAME_SURVIVE_BONUS = 150;
export const GAME4_HEADSTART_COINS_PER_STEP = 700;
export const GAME4_HEADSTART_MAX_STEPS = 5;

export function getPart2Statements(q: LastManPart2Question): LastManPart2Statement[] {
  if (q.statements && q.statements.length === 3) {
    return q.statements;
  }
  return ([0, 1, 2] as const).map((idx) => {
    const ch = q.choices[idx];
    return {
      index: idx,
      text: ch?.label || `ข้อความที่ ${idx + 1}`,
      isTrue: ch?.key === q.correctKey,
    };
  });
}

export function getAutoMatchedMinigamePool(kfCount: number): LastManMinigameId[] {
  if (kfCount <= 0) return [];
  if (kfCount === 1) return ['DARE_VOTE', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE'];
  if (kfCount <= 3) return ['SPLIT_OR_STEAL', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE'];
  return ['SPLIT_OR_STEAL', 'DEATH_DICE'];
}

/**
 * Selects a minigame matching the exact Killing Floor count while preventing
 * the same minigame from repeating two rounds in a row.
 */
export function selectAutoMatchedMinigame(
  kfCount: number,
  lastMinigame?: LastManMinigameId | null,
  rng: () => number = Math.random
): LastManMinigameId | null {
  const pool = getAutoMatchedMinigamePool(kfCount);
  if (pool.length === 0) return null;
  const filtered =
    lastMinigame && pool.length > 1 ? pool.filter((m) => m !== lastMinigame) : pool;
  const idx = Math.min(filtered.length - 1, Math.floor(rng() * filtered.length));
  return filtered[idx];
}

export function isTeamTwoChoiceRestricted(
  lms: NonNullable<KrampusGameState['round']['lastMan']>,
  tid: TeamId
): boolean {
  const ts = lms.teamStates[tid];
  if (!ts) return true;
  if (!ts.isGhost) return true; // Living teams always see 2 statements (max +2)
  return Boolean(ts.isDarkFogged || ts.step <= lms.krampusStep);
}

export function generateHiddenStatementsMap(
  rng: () => number = Math.random
): Partial<Record<TeamId, 0 | 1 | 2>> {
  const map: Partial<Record<TeamId, 0 | 1 | 2>> = {};
  TEAM_ORDER.forEach((tid) => {
    map[tid] = (Math.floor(rng() * 3) % 3) as 0 | 1 | 2;
  });
  return map;
}

/**
 * Evaluates a team's Part 2 True/False submission strictly on visible statements.
 * - Checked = TRUE, Unchecked = FALSE.
 * - Each correctly evaluated visible statement = +1 step.
 * - No submission = -1 step (clamped >= 0).
 */
export function evaluatePart2Statements(
  statements: LastManPart2Statement[],
  hiddenIndex: 0 | 1 | 2 | null,
  checkedIndices: number[] | null
): { stepsClimbed: number; correctCount: number; visibleCount: number } {
  if (checkedIndices === null) {
    return { stepsClimbed: -1, correctCount: 0, visibleCount: hiddenIndex === null ? 3 : 2 };
  }
  const checkedSet = new Set(checkedIndices);
  const visible = statements.filter((s) => s.index !== hiddenIndex);
  let correctCount = 0;
  visible.forEach((s) => {
    const teamThinksTrue = checkedSet.has(s.index);
    if (teamThinksTrue === s.isTrue) {
      correctCount += 1;
    }
  });
  return { stepsClimbed: correctCount, correctCount, visibleCount: visible.length };
}

/**
 * Resolves Part 1 Trivia & auto-selects the Killing Floor minigame (or skips with +100 all bonus if 0 fall).
 */
export function applyGame4Part1TriviaReveal(
  state: KrampusGameState,
  question: LastManPart1Question,
  now: number = Date.now(),
  rng: () => number = Math.random
): KrampusGameState {
  const next = cloneGameState(state);
  const lms = next.round.lastMan;
  if (!lms) return next;

  const active = getActiveTeamIds(next.teams);
  const living = active.filter((tid) => !lms.teamStates[tid].isGhost);
  const correctTeams: TeamId[] = [];
  const wrongTeams: TeamId[] = [];

  living.forEach((tid) => {
    const val = String(next.submissions[tid]?.value || '');
    if (val === question.correctKey) {
      correctTeams.push(tid);
      lms.teamStates[tid].inKillingFloor = false;
    } else {
      wrongTeams.push(tid);
      lms.teamStates[tid].inKillingFloor = true;
    }
    next.teams[tid].isInKillingFloor = lms.teamStates[tid].inKillingFloor;
  });

  // Ghosts are never placed on Killing Floor as victims
  active.forEach((tid) => {
    if (lms.teamStates[tid].isGhost) {
      lms.teamStates[tid].inKillingFloor = false;
      next.teams[tid].isInKillingFloor = false;
    }
  });

  const isSoleSurvivor = correctTeams.length === 1;
  const reward = isSoleSurvivor ? GAME4_PART1_SOLE_SURVIVOR : GAME4_PART1_TRIVIA_REWARD;
  correctTeams.forEach((tid) => {
    next.teams[tid].coins += reward;
  });

  lms.part1RoundBonusAll = 0;
  if (wrongTeams.length === 0) {
    // 0 teams on Killing Floor -> Skip Killing Floor & +100 to ALL 4 teams!
    active.forEach((tid) => {
      next.teams[tid].coins += GAME4_PART1_ALL_SAFE_BONUS;
    });
    lms.activeMinigame = null;
    lms.part1RoundBonusAll = GAME4_PART1_ALL_SAFE_BONUS;
  } else {
    lms.activeMinigame = selectAutoMatchedMinigame(wrongTeams.length, lms.lastMinigame, rng);
  }

  lms.phase = 'PART1_TRIVIA_REVEAL';
  next.round.status = 'REVEALED';
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  next.updatedAt = now;
  return next;
}

/**
 * Transitions into the auto-matched Killing Floor minigame (or prepares Amidakuji/Dice state).
 */
export function enterGame4AutoMinigame(
  state: KrampusGameState,
  now: number = Date.now(),
  durationSec: number = 30
): KrampusGameState {
  const next = cloneGameState(state);
  const lms = next.round.lastMan;
  if (!lms || !lms.activeMinigame) return next;

  lms.phase = 'PART1_MINIGAME';
  lms.poisonedChalices = [];
  lms.poisonConfirmedTeams = {};
  lms.chalicePicks = {};
  lms.splitStealPicks = {};
  lms.dareVotes = {};
  lms.dareTieBreakerActive = false;
  lms.dareTieBreakResults = {};
  lms.krampusDiceRoll = null;
  lms.teamDiceRolls = {};

  if (lms.activeMinigame === 'AMIDAKUJI') {
    const { rungs, outcomes } = generateAmidakujiState();
    lms.amidakuji = { rungs, outcomes, lanePicks: {}, teamRungs: {} };
  } else {
    lms.amidakuji = undefined;
  }

  next.round.status = 'ACTIVE';
  next.round.durationSeconds = durationSec;
  next.round.timerStartedAt = now;
  next.round.timerEndAt = now + durationSec * 1000;
  next.round.timerRemainingMs = durationSec * 1000;
  next.round.isTimerRunning = true;
  return next;
}

/**
 * Resolves the active Killing Floor minigame, updates hearts/Ghost status, and clears Killing Floor.
 */
export function resolveGame4Minigame(
  state: KrampusGameState,
  now: number = Date.now(),
  rng: () => number = Math.random
): KrampusGameState {
  const next = cloneGameState(state);
  const lms = next.round.lastMan;
  if (!lms) return next;

  const active = getActiveTeamIds(next.teams);
  const kfTeams = active.filter(
    (tid) => !lms.teamStates[tid].isGhost && lms.teamStates[tid].inKillingFloor
  );
  const mg = lms.activeMinigame;

  const hurt = (tid: TeamId) => {
    const ts = lms.teamStates[tid];
    ts.hearts = Math.max(0, ts.hearts - 1);
    if (ts.hearts <= 0) ts.isGhost = true;
  };
  const survive = (tid: TeamId, bonus = GAME4_MINIGAME_SURVIVE_BONUS) => {
    next.teams[tid].coins += bonus;
  };

  if (mg === 'DEATH_DICE') {
    const kRoll = lms.krampusDiceRoll ?? Math.floor(rng() * 6) + 1;
    lms.krampusDiceRoll = kRoll;
    kfTeams.forEach((tid) => {
      const tRoll = lms.teamDiceRolls[tid] ?? Math.floor(rng() * 6) + 1;
      lms.teamDiceRolls[tid] = tRoll;
      if (tRoll < kRoll) hurt(tid);
      else survive(tid);
    });
  } else if (mg === 'POISONED_WINE') {
    let poisoned = lms.poisonedChalices;
    if (poisoned.length === 0) {
      const first = Math.floor(rng() * 4) + 1;
      const remaining = [1, 2, 3, 4].filter((c) => c !== first);
      const second = remaining[Math.floor(rng() * remaining.length)];
      poisoned = [first, second];
    }
    lms.poisonedChalices = poisoned;
    kfTeams.forEach((tid) => {
      const pick = lms.chalicePicks[tid] || 1;
      if (poisoned.includes(pick)) hurt(tid);
      else survive(tid);
    });
  } else if (mg === 'AMIDAKUJI' && lms.amidakuji) {
    const allRungs = getCombinedAmidakujiRungs(lms.amidakuji.rungs, lms.amidakuji.teamRungs);
    const used = new Set(
      Object.values(lms.amidakuji.lanePicks || {}).filter((n): n is number => typeof n === 'number')
    );
    kfTeams.forEach((tid) => {
      let lane = lms.amidakuji!.lanePicks?.[tid];
      if (!lane) {
        const avail = [1, 2, 3, 4, 5, 6].filter((l) => !used.has(l));
        const pool = avail.length > 0 ? avail : [1, 2, 3, 4, 5, 6];
        lane = pool[Math.floor(rng() * pool.length)];
        used.add(lane);
        lms.amidakuji!.lanePicks = { ...(lms.amidakuji!.lanePicks || {}), [tid]: lane };
      }
      const traced = traceAmidakujiPath(lane, allRungs, lms.amidakuji!.outcomes);
      if (traced.outcome === 'EXECUTE') hurt(tid);
      else if (traced.outcome === 'JACKPOT_300') survive(tid, 300);
      else survive(tid, 150);
    });
  } else if (mg === 'DARE_VOTE') {
    const nonFloorTeams = active.filter((tid) => !kfTeams.includes(tid));
    let execCount = 0;
    let spareCount = 0;
    nonFloorTeams.forEach((tid) => {
      const v = lms.dareVotes[tid];
      if (v === 'EXECUTE') execCount += 1;
      else if (v === 'SPARE') spareCount += 1;
    });
    const executeAll = execCount > spareCount;
    kfTeams.forEach((tid) => {
      if (executeAll) hurt(tid);
      else survive(tid);
    });
  } else if (mg === 'SPLIT_OR_STEAL') {
    const stealers = kfTeams.filter((tid) => lms.splitStealPicks?.[tid] === 'STEAL');
    if (stealers.length === 0) {
      kfTeams.forEach((tid) => survive(tid, 150));
    } else if (stealers.length === kfTeams.length && kfTeams.length > 1) {
      kfTeams.forEach((tid) => hurt(tid));
    } else {
      kfTeams.forEach((tid) => {
        if (lms.splitStealPicks?.[tid] === 'STEAL') survive(tid, 300);
        else hurt(tid);
      });
    }
  }

  active.forEach((tid) => {
    lms.teamStates[tid].inKillingFloor = false;
    next.teams[tid].isInKillingFloor = false;
  });

  lms.lastMinigame = mg ?? lms.lastMinigame;
  lms.phase = 'PART1_MINIGAME_REVEAL';
  next.round.status = 'REVEALED';
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  next.updatedAt = now;
  return next;
}

/**
 * Transitions from Part 1 to Part 2 (25-Step Staircase):
 * - Head Start: 500 Coins = +1 step (max +5 steps at 2,500 Coins), resets coins to 0
 * - Ghosts start at Step 0
 * - Pre-Part 2 All-Ghost Fail-Safe: if all 4 teams are Ghosts, revive all to Living (1 heart) at Step 0
 */
export function startGame4Part2Escape(
  state: KrampusGameState,
  firstQuestion: LastManPart2Question,
  now: number = Date.now(),
  rng: () => number = Math.random
): KrampusGameState {
  const next = cloneGameState(state);
  const lms = next.round.lastMan;
  if (!lms) return next;

  const active = getActiveTeamIds(next.teams);
  const allGhosts = active.every((tid) => lms.teamStates[tid].isGhost || lms.teamStates[tid].hearts <= 0);
  const startSteps: Partial<Record<TeamId, number>> = {};

  active.forEach((tid) => {
    const ts = lms.teamStates[tid];
    ts.inKillingFloor = false;
    ts.isDarkFogged = false;
    next.teams[tid].isInKillingFloor = false;

    if (allGhosts) {
      ts.isGhost = false;
      ts.hearts = 1;
      ts.step = 0;
    } else if (ts.isGhost || ts.hearts <= 0) {
      ts.isGhost = true;
      ts.hearts = 0;
      ts.step = 0;
    } else {
      ts.step = Math.min(
        GAME4_HEADSTART_MAX_STEPS,
        Math.floor(Math.max(0, next.teams[tid].coins) / GAME4_HEADSTART_COINS_PER_STEP)
      );
    }
    startSteps[tid] = ts.step;
    next.teams[tid].coins = 0;
  });

  lms.phase = 'PART2_QUESTION';
  lms.part2QuestionIndex = 0;
  lms.krampusStep = 0;
  lms.winnerTeamId = null;
  lms.part2StartSteps = startSteps;
  lms.part2HiddenStatementByTeam = generateHiddenStatementsMap(rng);
  lms.part2PossessionPairs = [];
  lms.part2CollapsedCaughtTeams = [];
  lms.part2RevealBreakdown = undefined;

  next.submissions = {};
  next.round = {
    ...next.round,
    id: `lms-p2-q0-${now}`,
    inputMode: 'MODE_A_CHOICE',
    title: 'ช่วงที่ 2 • บันไดสู่บัลลังก์ 25 ขั้น',
    subtitle: firstQuestion.clueText || '',
    questionText: firstQuestion.questionText,
    durationSeconds: firstQuestion.durationSeconds || 40,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: (firstQuestion.durationSeconds || 40) * 1000,
    status: 'IDLE',
    rewardsApplied: false,
    lastMan: lms,
  };
  return next;
}

/**
 * Resolves a Part 2 Asymmetric True/False question:
 * 1. Evaluates visible statements (Living & Dark-Fogged Ghosts = 2; Clear Ghosts = 3)
 * 2. Moves teams (Ghosts cap at 24.5); timeout = -1 step (clamped >= 0)
 * 3. Ghost Possession (faster answeredInMs wins body)
 * 4. Krampus Collapse (+1 step/round): Living <= krampusStep -> Ghost; Ghost <= krampusStep -> clamped & isDarkFogged
 * 5. Mid-Game All-Ghost Revival (highest step, faster answeredInMs tie-breaker)
 * 6. Champion check (first living >= 25; tie-breaker: highest step, fastest answeredInMs)
 */
export function resolveGame4Part2Round(
  state: KrampusGameState,
  question: LastManPart2Question,
  now: number = Date.now(),
  rng: () => number = Math.random
): KrampusGameState {
  const next = cloneGameState(state);
  const lms = next.round.lastMan;
  if (!lms) return next;

  const active = getActiveTeamIds(next.teams);
  const statements = getPart2Statements(question);
  const hiddenMap = lms.part2HiddenStatementByTeam || {};

  const prevSteps: Record<TeamId, number> = {} as Record<TeamId, number>;
  const wasGhostMap: Record<TeamId, boolean> = {} as Record<TeamId, boolean>;
  const answeredMsMap: Record<TeamId, number | null> = {} as Record<TeamId, number | null>;
  const climbedMap: Record<TeamId, number> = {} as Record<TeamId, number>;

  active.forEach((tid) => {
    const ts = lms.teamStates[tid];
    prevSteps[tid] = ts.step;
    wasGhostMap[tid] = ts.isGhost;

    const sub = next.submissions[tid];
    const elapsed =
      sub && typeof sub.elapsedMs === 'number'
        ? sub.elapsedMs
        : sub && typeof sub.submittedAt === 'number' && typeof next.round.timerStartedAt === 'number'
        ? Math.max(0, sub.submittedAt - next.round.timerStartedAt)
        : null;
    answeredMsMap[tid] = sub ? elapsed : null;

    let checkedIndices: number[] | null = null;
    if (sub && sub.value !== undefined && sub.value !== null && sub.value !== '') {
      if (Array.isArray(sub.value)) {
        checkedIndices = sub.value.map(Number).filter((n) => !Number.isNaN(n));
      } else {
        const raw = String(sub.value).trim();
        if (raw === 'NONE' || raw === '[]') {
          checkedIndices = [];
        } else {
          checkedIndices = raw
            .split(',')
            .map((s) => Number(s.trim()))
            .filter((n) => !Number.isNaN(n));
        }
      }
    }

    const restricted = isTeamTwoChoiceRestricted(lms, tid);
    const hiddenIdx = restricted ? (hiddenMap[tid] ?? 0) : null;
    const { stepsClimbed } = evaluatePart2Statements(statements, hiddenIdx, checkedIndices);
    climbedMap[tid] = stepsClimbed;

    if (ts.isGhost) {
      ts.step = Math.min(24.5, Math.max(0, ts.step + stepsClimbed));
    } else {
      ts.step = Math.max(0, ts.step + stepsClimbed);
    }
  });

  // 2. Ghost Possession (sorted by faster submission timestamp)
  const possessionPairs: Array<{ ghostTeamId: TeamId; humanTeamId: TeamId; atStep: number }> = [];
  const ghostsSorted = active
    .filter((tid) => lms.teamStates[tid].isGhost)
    .sort((a, b) => (answeredMsMap[a] ?? Number.MAX_SAFE_INTEGER) - (answeredMsMap[b] ?? Number.MAX_SAFE_INTEGER));

  ghostsSorted.forEach((gTid) => {
    const gState = lms.teamStates[gTid];
    if (!gState.isGhost) return;
    const victimTid = active.find((hTid) => {
      const hState = lms.teamStates[hTid];
      return !hState.isGhost && hState.step < 25 && gState.step >= hState.step;
    });
    if (victimTid) {
      const hState = lms.teamStates[victimTid];
      gState.isGhost = false;
      gState.hearts = 1;
      hState.isGhost = true;
      hState.hearts = 0;
      possessionPairs.push({ ghostTeamId: gTid, humanTeamId: victimTid, atStep: gState.step });
    }
  });

  // 3. Krampus Collapse (+1 step/question)
  lms.krampusStep = Math.min(25, lms.krampusStep + 1);
  const collapsedCaught: TeamId[] = [];
  active.forEach((tid) => {
    const ts = lms.teamStates[tid];
    if (!ts.isGhost && ts.step < 25 && ts.step <= lms.krampusStep) {
      ts.isGhost = true;
      ts.hearts = 0;
      ts.isDarkFogged = true;
      collapsedCaught.push(tid);
    } else if (ts.isGhost) {
      if (ts.step <= lms.krampusStep) {
        ts.step = lms.krampusStep;
        ts.isDarkFogged = true;
      } else {
        ts.isDarkFogged = false;
      }
    } else {
      ts.isDarkFogged = false;
    }
  });

  // 4. Mid-Game All-Ghost Revival (highest step, tie-break fastest answeredInMs)
  if (active.every((tid) => lms.teamStates[tid].isGhost)) {
    const bestGhost = [...active].sort((a, b) => {
      const diff = lms.teamStates[b].step - lms.teamStates[a].step;
      if (diff !== 0) return diff;
      return (answeredMsMap[a] ?? Number.MAX_SAFE_INTEGER) - (answeredMsMap[b] ?? Number.MAX_SAFE_INTEGER);
    })[0];
    if (bestGhost) {
      lms.teamStates[bestGhost].isGhost = false;
      lms.teamStates[bestGhost].hearts = 1;
      lms.teamStates[bestGhost].isDarkFogged = false;
    }
  }

  // 5. Champion Check (living >= 25, tie-breaker: highest step then fastest answeredInMs)
  const winners = active
    .filter((tid) => !lms.teamStates[tid].isGhost && lms.teamStates[tid].step >= 25)
    .sort((a, b) => {
      const diff = lms.teamStates[b].step - lms.teamStates[a].step;
      if (diff !== 0) return diff;
      return (answeredMsMap[a] ?? Number.MAX_SAFE_INTEGER) - (answeredMsMap[b] ?? Number.MAX_SAFE_INTEGER);
    });

  const breakdown: Part2RevealBreakdownEntry[] = active.map((tid) => {
    const pos = possessionPairs.find((p) => p.ghostTeamId === tid || p.humanTeamId === tid);
    return {
      teamId: tid,
      isCorrect: climbedMap[tid] > 0,
      answeredInMs: answeredMsMap[tid],
      stepsClimbed: climbedMap[tid],
      prevStep: prevSteps[tid],
      targetStep: lms.teamStates[tid].step,
      wasGhostBefore: wasGhostMap[tid],
      isGhostAfter: lms.teamStates[tid].isGhost,
      possessedWith: pos ? (pos.ghostTeamId === tid ? pos.humanTeamId : pos.ghostTeamId) : undefined,
      caughtByCollapse: collapsedCaught.includes(tid),
    };
  });

  lms.part2RevealBreakdown = breakdown;
  lms.part2PossessionPairs = possessionPairs;
  lms.part2CollapsedCaughtTeams = collapsedCaught;
  lms.part2HiddenStatementByTeam = generateHiddenStatementsMap(rng);

  if (winners.length > 0) {
    lms.winnerTeamId = winners[0];
    lms.phase = 'CHAMPION';
  } else {
    lms.phase = 'PART2_REVEAL';
  }

  next.round.status = 'REVEALED';
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  next.updatedAt = now;
  return next;
}
