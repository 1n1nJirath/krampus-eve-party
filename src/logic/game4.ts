import { hasElfPower, spendElfPower } from './elfPowers';
import { getStairsShowMs } from './stairsShow';
import {
  collectBribes,
  getSparedStep,
  getStairsClimbers,
  getStairsPranks,
  openMysterySteps,
  pickEyeTricks,
  STAIRS_PULL_SECONDS,
  THRONE_FALL_STEP,
  THRONE_KICKERS,
} from './stairsPranks';
import { walkStairs } from './stairsWalk';
import { getQuestionsForMode } from './questionModeLogic';
import { getStairsQuestionLabel, STAIRS_LABEL } from './stageNames';
import { getActiveTeamIds, TEAM_ORDER } from '../data/initialData';
import {
  KrampusGameState,
  LastManMinigameId,
  LastManPart1Question,
  LastManPart2Question,
  LastManPart2Statement,
  Part2RevealBreakdownEntry,
  SplitStealOutcome,
  StairsShowExtras,
  Team,
  TeamId,
} from '../types/game';
import {
  AMIDAKUJI_GAPS,
  AMIDAKUJI_LANES,
  canPlaceAmidakujiRung,
  generateAmidakujiState,
  getRopeOwner,
  traceRope,
} from './amidakuji';
import { LMS_PART2_DURATION_SECONDS } from './lastManLogic';

export const GAME4_STARTING_HEARTS = 3;
export const GAME4_CURSED_HEARTS = 2;
export const GAME4_PART1_TRIVIA_REWARD = 250;
export const GAME4_PART1_SOLE_SURVIVOR = 500;
export const GAME4_PART1_ALL_SAFE_BONUS = 100;
export const GAME4_MINIGAME_SURVIVE_BONUS = 150;

export interface DareWheelSlice {
  id: string;
  shortLabel: string;
  taunt: string;
  result: 'SURVIVE' | 'EXECUTE';
  color: string;
}

/**
 * 10 cheeky Game-2.2-style Krampus Troll Wheel slices for Dare Vote tie-breakers
 * (strictly alternating SURVIVE / EXECUTE around the wheel).
 */
export const DARE_WHEEL_SLICES: readonly DareWheelSlice[] = [
  {
    id: 'dw_spare_1',
    shortLabel: '💚 รอดเฉย!',
    taunt: 'วันนี้ข้าใจดี ปล่อยไปก็ได้~',
    result: 'SURVIVE',
    color: '#10B981',
  },
  {
    id: 'dw_exec_1',
    shortLabel: '💀 หมั่นไส้!',
    taunt: 'ข้าหมั่นไส้เป็นการส่วนตัว~',
    result: 'EXECUTE',
    color: '#991B1B',
  },
  {
    id: 'dw_spare_2',
    shortLabel: '💚 ดวงแข็ง!',
    taunt: 'ดวงแข็งชะมัด รอดหวุดหวิดเลยนะ',
    result: 'SURVIVE',
    color: '#059669',
  },
  {
    id: 'dw_exec_2',
    shortLabel: '💀 เกือบรอด!',
    taunt: 'เกือบรอดแล้วเชียว... แต่ไม่!',
    result: 'EXECUTE',
    color: '#7F1D1D',
  },
  {
    id: 'dw_spare_3',
    shortLabel: '💚 ติดสินบน!',
    taunt: 'ติดสินบนกวางข้าไว้ใช่ไหม ยอมก็ได้!',
    result: 'SURVIVE',
    color: '#0D9488',
  },
  {
    id: 'dw_exec_3',
    shortLabel: '💀 ดวงกุด!',
    taunt: 'ดวงกุดที่สุดในลานเลยนะเนี่ย~',
    result: 'EXECUTE',
    color: '#B91C1C',
  },
  {
    id: 'dw_spare_4',
    shortLabel: '💚 สวรรค์เมตตา!',
    taunt: 'สวรรค์ดันเมตตาเด็กดื้อซะงั้น',
    result: 'SURVIVE',
    color: '#16A34A',
  },
  {
    id: 'dw_exec_4',
    shortLabel: '💀 เพื่อนไม่รัก!',
    taunt: 'เพื่อนไม่รัก ข้าก็ไม่รัก~',
    result: 'EXECUTE',
    color: '#881337',
  },
  {
    id: 'dw_spare_5',
    shortLabel: '💚 รอดแบบงงๆ!',
    taunt: 'รอดแบบงง ๆ ข้าก็งงเหมือนกัน',
    result: 'SURVIVE',
    color: '#047857',
  },
  {
    id: 'dw_exec_5',
    shortLabel: '💀 หมดโปร!',
    taunt: 'โปรความใจดีหมดแล้วจ้ะ~',
    result: 'EXECUTE',
    color: '#9F1239',
  },
] as const;

/**
 * Selects a strictly non-repeating Dare Vote Troll Wheel slice.
 * Only resets the used pool once every slice in `DARE_WHEEL_SLICES` has been spun.
 */
export function selectNextDareWheelSlice(
  usedIds: string[] = [],
  rng: () => number = Math.random
): { slice: DareWheelSlice; nextUsedIds: string[] } {
  const usedSet = new Set(usedIds);
  const available = DARE_WHEEL_SLICES.filter((s) => !usedSet.has(s.id));
  const pool = available.length > 0 ? available : [...DARE_WHEEL_SLICES];
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  const slice = pool[idx];
  const nextUsedIds = available.length > 0 ? [...usedIds, slice.id] : [slice.id];
  return { slice, nextUsedIds };
}

/**
 * Authoritatively spins the Dare Vote Troll Wheel on a tie, records non-repeating slice ID,
 * applies SURVIVE (+150฿, 0❤️) or EXECUTE (-1❤️) to all Killing Floor teams, and reveals.
 */
export function spinDareVoteTieBreakerWheel(
  state: KrampusGameState,
  now: number = Date.now(),
  rng: () => number = Math.random
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms) return next;
  ensureGame4TeamStates(lms, next.teams);

  const active = getActiveTeamIds(next.teams);
  const kfTeams = active.filter(
    (tid) => !(lms.teamStates?.[tid]?.isGhost) && Boolean(lms.teamStates?.[tid]?.inKillingFloor)
  );

  const { slice, nextUsedIds } = selectNextDareWheelSlice(lms.usedDareWheelSliceIds || [], rng);
  lms.usedDareWheelSliceIds = nextUsedIds;
  lms.activeDareWheelSliceId = slice.id;
  lms.dareTieBreakerActive = true;
  const results: Partial<Record<TeamId, 'SURVIVE' | 'EXECUTE'>> = {};

  kfTeams.forEach((tid) => {
    results[tid] = slice.result;
    if (slice.result === 'EXECUTE') {
      loseMinigameHeart(next, tid);
    } else if (next.teams[tid]) {
      next.teams[tid].coins += GAME4_MINIGAME_SURVIVE_BONUS;
    }
  });
  lms.dareTieBreakResults = results;

  active.forEach((tid) => {
    lms.teamStates[tid].inKillingFloor = false;
    if (next.teams[tid]) next.teams[tid].isInKillingFloor = false;
  });

  lms.lastMinigame = 'DARE_VOTE';
  const prevUsed = lms.usedMinigames || [];
  if (!prevUsed.includes('DARE_VOTE')) {
    lms.usedMinigames = [...prevUsed, 'DARE_VOTE'];
  }
  lms.phase = 'PART1_MINIGAME_REVEAL';
  next.round.status = 'REVEALED';
  next.round.isTimerRunning = false;
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  next.updatedAt = now;
  return next;
}
/** Takes one heart after a lost minigame, unless Elf To steps in (once per game). Mutates `next`. */
function loseMinigameHeart(next: KrampusGameState, tid: TeamId): void {
  const lms = next.round.lastMan!;
  if (hasElfPower(next.teams[tid], 'HEART_GUARD', 4)) {
    spendElfPower(next.teams[tid], 'HEART_GUARD');
    lms.elfBlockedTeamId = tid;
    return;
  }
  const ts = lms.teamStates[tid];
  ts.hearts = Math.max(0, ts.hearts - 1);
  if (ts.hearts <= 0) ts.isGhost = true;
}

export const GAME4_HEADSTART_COINS_PER_STEP = 1000;
export const GAME4_HEADSTART_MAX_STEPS = 5;
/** Elf Omsin gets the first step for half the price. */
const GAME4_HEADSTART_ELF_DISCOUNT = 500;

/** What the gang paid for its first steps on the stairs. */
export const getHeadStartPrice = (team: Pick<Team, 'elfSpent'>, steps: number): number =>
  steps * GAME4_HEADSTART_COINS_PER_STEP -
  (steps > 0 && team.elfSpent?.includes('STEP_HALF') ? GAME4_HEADSTART_ELF_DISCOUNT : 0);

/**
 * Escalating Krampus staircase speed:
 * - Rounds 1–3 (questionIndex 0..2) while no living team has passed step 12: +1.5 steps/round
 * - Round 4+ (questionIndex >= 3) OR once any living team passes step 12: +2.0 steps/round
 */
export function getDefaultPart2KrampusSpeed(
  part2QuestionIndex: number,
  teamStates?: Partial<Record<TeamId, LastManTeamState>>,
  activeTeams: TeamId[] = TEAM_ORDER
): number {
  const anyLivingPast12 = activeTeams.some((tid) => {
    const ts = teamStates?.[tid];
    return ts && !ts.isGhost && ts.step > 12;
  });
  return part2QuestionIndex >= 3 || anyLivingPast12 ? 2.0 : 1.5;
}

export const KRAMPUS_BLOOD_DIE_FACES = [1, 1, 2, 2, 3, 3] as const;
export const KRAMPUS_ILLUSION_DIE_FACES = [0, 1, 2, 2, 3, 4] as const;

export interface DeathDiceReadiness {
  kfTeams: TeamId[];
  spectatorTeams: TeamId[];
  rolledKfTeams: TeamId[];
  votedSpectatorTeams: TeamId[];
  missingKfTeams: TeamId[];
  missingSpectatorTeams: TeamId[];
  allKfRolled: boolean;
  allSpectatorsVoted: boolean;
  timerExpired: boolean;
  canRollKrampusDice: boolean;
}

export function ensureGame4TeamStates(
  lms: KrampusGameState['round']['lastMan'],
  teams?: Partial<Record<TeamId, KrampusGameState['teams'][TeamId]>>
): void {
  if (!lms) return;
  if (!lms.teamStates) {
    lms.teamStates = {} as NonNullable<KrampusGameState['round']['lastMan']>['teamStates'];
  }
  for (const tid of TEAM_ORDER) {
    const existing = lms.teamStates[tid];
    const cursed = Boolean(teams?.[tid]?.toyFactoryCurse);
    if (!existing) {
      lms.teamStates[tid] = {
        hearts: cursed ? GAME4_CURSED_HEARTS : GAME4_STARTING_HEARTS,
        isGhost: false,
        inKillingFloor: false,
        mirrorShield: false,
        activeCurse: null,
        jetpacks: 0,
        step: 0,
        isDarkFogged: false,
      };
    } else {
      existing.hearts = typeof existing.hearts === 'number' ? existing.hearts : GAME4_STARTING_HEARTS;
      existing.isGhost = Boolean(existing.isGhost);
      existing.inKillingFloor = Boolean(existing.inKillingFloor);
      existing.mirrorShield = Boolean(existing.mirrorShield);
      existing.activeCurse = existing.activeCurse ?? null;
      existing.jetpacks = typeof existing.jetpacks === 'number' ? existing.jetpacks : 0;
      existing.step = typeof existing.step === 'number' ? existing.step : 0;
      existing.isDarkFogged = Boolean(existing.isDarkFogged);
    }
  }
}

export function getDeathDiceReadiness(
  state: KrampusGameState,
  now: number = Date.now()
): DeathDiceReadiness {
  const lms = state.round.lastMan;
  if (!lms || !lms.teamStates) {
    return {
      kfTeams: [],
      spectatorTeams: [],
      rolledKfTeams: [],
      votedSpectatorTeams: [],
      missingKfTeams: [],
      missingSpectatorTeams: [],
      allKfRolled: false,
      allSpectatorsVoted: false,
      timerExpired: false,
      canRollKrampusDice: false,
    };
  }
  const active = getActiveTeamIds(state.teams);
  const kfTeams = active.filter(
    (tid) => !lms.teamStates?.[tid]?.isGhost && Boolean(lms.teamStates?.[tid]?.inKillingFloor)
  );
  const spectatorTeams = active.filter(
    (tid) => Boolean(lms.teamStates?.[tid]?.isGhost) || !lms.teamStates?.[tid]?.inKillingFloor
  );
  const rolledKfTeams = kfTeams.filter((tid) => typeof lms.teamDiceRolls?.[tid] === 'number');
  const votedSpectatorTeams = spectatorTeams.filter(
    (tid) =>
      lms.deathDiceSpectatorVotes?.[tid] === 1 || lms.deathDiceSpectatorVotes?.[tid] === -1
  );
  const missingKfTeams = kfTeams.filter((tid) => typeof lms.teamDiceRolls?.[tid] !== 'number');
  const missingSpectatorTeams = spectatorTeams.filter(
    (tid) =>
      lms.deathDiceSpectatorVotes?.[tid] !== 1 && lms.deathDiceSpectatorVotes?.[tid] !== -1
  );
  const allKfRolled = missingKfTeams.length === 0;
  const allSpectatorsVoted = missingSpectatorTeams.length === 0;
  const timerExpired =
    state.round.status === 'LOCKED' ||
    state.round.isTimerRunning === false ||
    (state.round.timerEndAt !== null &&
      state.round.timerEndAt !== undefined &&
      now >= state.round.timerEndAt);
  const canRollKrampusDice =
    !lms.krampusRolled && ((allKfRolled && allSpectatorsVoted) || timerExpired);

  return {
    kfTeams,
    spectatorTeams,
    rolledKfTeams,
    votedSpectatorTeams,
    missingKfTeams,
    missingSpectatorTeams,
    allKfRolled,
    allSpectatorsVoted,
    timerExpired,
    canRollKrampusDice,
  };
}

export function rollKrampusTwoCursedDice(rng: () => number = Math.random): {
  krampusDie1: number;
  krampusDie2: number;
  die2FakeFace: number | null;
  krampusBaseTotal: number;
} {
  const idx1 = Math.min(5, Math.max(0, Math.floor(rng() * 6)));
  const idx2 = Math.min(5, Math.max(0, Math.floor(rng() * 6)));
  const krampusDie1 = KRAMPUS_BLOOD_DIE_FACES[idx1];
  const krampusDie2 = KRAMPUS_ILLUSION_DIE_FACES[idx2];
  let die2FakeFace: number | null = null;
  if (krampusDie2 === 4) {
    die2FakeFace = rng() < 0.5 ? 1 : 2;
  } else if (krampusDie2 === 0) {
    die2FakeFace = 3;
  }
  return {
    krampusDie1,
    krampusDie2,
    die2FakeFace,
    krampusBaseTotal: krampusDie1 + krampusDie2,
  };
}

/**
 * Strict Roll-Last Gate for Death Dice:
 * Refuses to roll Krampus's 2 Cursed Dice unless every Killing Floor team has rolled
 * AND every Safe/Ghost spectator has voted, OR the timer has expired (unless `force` is passed).
 */
export function triggerKrampusDeathDiceRoll(
  state: KrampusGameState,
  now: number = Date.now(),
  rng: () => number = Math.random,
  options?: { force?: boolean }
): KrampusGameState {
  const lms = state.round.lastMan;
  if (!lms || lms.activeMinigame !== 'DEATH_DICE' || lms.krampusRolled) return state;
  const readiness = getDeathDiceReadiness(state, now);
  if (!readiness.canRollKrampusDice && !options?.force) {
    return state;
  }
  return resolveGame4Minigame(state, now, rng);
}

export function cleanPart2ClueText(clue?: string | null): string {
  if (!clue) return '';
  return clue.replace(/^(?:(?:💡\s*)?(?:คำใบ้|เบาะแส)\s*[:：]\s*)+/i, '').trim();
}

export function getPart2Statements(q: LastManPart2Question): LastManPart2Statement[] {
  if (q.statements && q.statements.length === 3) {
    return q.statements.map((st, idx) => {
      const matched = typeof st.isMatch === 'boolean' ? st.isMatch : Boolean(st.isTrue);
      return {
        index: idx as 0 | 1 | 2,
        text: st.text,
        isMatch: matched,
        isTrue: matched,
      };
    });
  }
  return ([0, 1, 2] as const).map((idx) => {
    const ch = q.choices?.[idx];
    const matched = ch?.key === q.correctKey;
    return {
      index: idx,
      text: ch?.label || `ตัวเลือกที่ ${idx + 1}`,
      isMatch: matched,
      isTrue: matched,
    };
  });
}

/**
 * Part 2 eligible choice indices by role:
 * - Living team (!isGhost): indices [0, 1] (2 options, max +2 steps)
 * - Ghost team (isGhost): indices [0, 1, 2] (3 options, max +3 steps)
 */
export function getPart2EligibleIndices(isGhost: boolean): Array<0 | 1 | 2> {
  return isGhost ? [0, 1, 2] : [0, 1];
}

export function getAutoMatchedMinigamePool(kfCount: number): LastManMinigameId[] {
  if (kfCount <= 0) return [];
  if (kfCount === 1) return ['DARE_VOTE', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE'];
  if (kfCount <= 3) return ['SPLIT_OR_STEAL', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE'];
  return ['SPLIT_OR_STEAL', 'DEATH_DICE'];
}

/**
 * Selects an unused minigame matching the Killing Floor count so none of the 5
 * minigames repeat across the 5 rounds of Part 1.
 */
export function selectAutoMatchedMinigame(
  kfCount: number,
  lastMinigame?: LastManMinigameId | null,
  rng: () => number = Math.random,
  usedMinigames: LastManMinigameId[] = []
): LastManMinigameId | null {
  if (kfCount <= 0) return null;
  const usedSet = new Set(usedMinigames);
  const pool = getAutoMatchedMinigamePool(kfCount);
  let candidates = pool.filter((m) => !usedSet.has(m) && m !== lastMinigame);
  if (candidates.length === 0) {
    candidates = pool.filter((m) => !usedSet.has(m));
  }
  if (candidates.length === 0) {
    // Fallback to any remaining unused minigame across all 5 (SPLIT_OR_STEAL requires >= 2)
    const allEligible: LastManMinigameId[] =
      kfCount >= 2
        ? ['SPLIT_OR_STEAL', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE', 'DARE_VOTE']
        : ['DARE_VOTE', 'POISONED_WINE', 'AMIDAKUJI', 'DEATH_DICE'];
    candidates = allEligible.filter((m) => !usedSet.has(m) && m !== lastMinigame);
    if (candidates.length === 0) {
      candidates = allEligible.filter((m) => !usedSet.has(m));
    }
  }
  if (candidates.length === 0) {
    candidates = lastMinigame && pool.length > 1 ? pool.filter((m) => m !== lastMinigame) : pool;
  }
  const idx = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
  return candidates[idx];
}

export function isTeamTwoChoiceRestricted(
  lms: NonNullable<KrampusGameState['round']['lastMan']>,
  tid: TeamId
): boolean {
  const ts = lms.teamStates?.[tid];
  if (!ts) return true;
  // Living teams always evaluate indices [0, 1] (2 options, max +2);
  // Ghost teams always evaluate indices [0, 1, 2] (3 options, max +3).
  return !ts.isGhost;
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
 * Evaluates a team's Part 2 "Select / Don't Select" submission strictly on eligible choices
 * using Option 1 (Exact Decision Match per Eligible Choice):
 * - For each eligible index i:
 *   - isSelected === isMatch => +1 step (both "ใช่ + เลือก" and "ไม่ใช่ + ไม่เลือก" earn +1 step!)
 *   - else => +0 steps
 * - Intentional empty confirmed submission (`selectedIndices: []`) is 100% VALID.
 * - Unconfirmed / timeout (`selectedIndices === null`) => -1 step (clamped >= 0).
 */
export function evaluatePart2Statements(
  statements: LastManPart2Statement[],
  hiddenIndex: 0 | 1 | 2 | null,
  checkedIndices: number[] | null
): { stepsClimbed: number; correctCount: number; visibleCount: number; hits: boolean[] | null } {
  const visible = hiddenIndex === null ? statements : statements.filter((s) => s.index !== hiddenIndex);
  if (checkedIndices === null) {
    return { stepsClimbed: -1, correctCount: 0, visibleCount: visible.length, hits: null };
  }
  const checkedSet = new Set(checkedIndices);
  const hits = visible.map((s) => {
    const isMatch = typeof s.isMatch === 'boolean' ? s.isMatch : Boolean(s.isTrue);
    return checkedSet.has(s.index) === isMatch;
  });
  const correctCount = hits.filter(Boolean).length;
  return { stepsClimbed: correctCount, correctCount, visibleCount: visible.length, hits };
}

export function evaluatePart2Selection(
  statements: LastManPart2Statement[],
  isGhost: boolean,
  selectedIndices: number[] | null
): { stepsClimbed: number; correctCount: number; visibleCount: number } {
  const hiddenIndex: 0 | 1 | 2 | null = isGhost ? null : 2;
  return evaluatePart2Statements(statements, hiddenIndex, selectedIndices);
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
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms) return next;

  const active = getActiveTeamIds(next.teams);
  const living = active.filter((tid) => !lms.teamStates[tid].isGhost);
  const correctTeams: TeamId[] = [];
  const wrongTeams: TeamId[] = [];

  living.forEach((tid) => {
    if (!next.submissions[tid]) {
      const wrongChoices = question.choices.filter((c) => c.key !== question.correctKey);
      const picked =
        wrongChoices[Math.floor(rng() * Math.max(1, wrongChoices.length))]?.key ||
        (question.correctKey === 'A' ? 'B' : 'A');
      next.submissions[tid] = {
        teamId: tid,
        value: picked,
        submittedAt: now,
        elapsedMs: (next.round.durationSeconds || 45) * 1000,
        locked: true,
        isAutoTimeout: true,
      };
    }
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
    lms.activeMinigame = selectAutoMatchedMinigame(
      wrongTeams.length,
      lms.lastMinigame,
      rng,
      lms.usedMinigames || []
    );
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
 * Step 1 of Killing Floor Minigame flow:
 * Transitions into `PART1_MINIGAME_POSTER` (Minigame Intro Poster stage, timer paused).
 */
export function enterGame4MinigamePoster(
  state: KrampusGameState,
  now: number = Date.now()
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms || !lms.activeMinigame) return next;
  ensureGame4TeamStates(lms, next.teams);
  lms.phase = 'PART1_MINIGAME_POSTER';
  lms.bargain = null;
  lms.killFeed = [];
  next.round.status = 'IDLE';
  next.round.isTimerRunning = false;
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 30 * 1000;
  next.updatedAt = now;
  return next;
}

/**
 * Step 2 of Killing Floor Minigame flow:
 * Transitions from `PART1_MINIGAME_POSTER` into `MINIGAME_RULES` (timer stays paused).
 */
export function enterGame4MinigameRules(
  state: KrampusGameState,
  now: number = Date.now()
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms || !lms.activeMinigame) return next;
  ensureGame4TeamStates(lms, next.teams);
  lms.phase = 'MINIGAME_RULES';
  lms.killFeed = [];
  next.round.status = 'IDLE';
  next.round.isTimerRunning = false;
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 30 * 1000;
  next.updatedAt = now;
  return next;
}

/**
 * Step 3 of Killing Floor Minigame flow:
 * Transitions into the auto-matched Killing Floor minigame (or prepares Amidakuji/Dice state).
 */
export const MINIGAME_DURATION_SEC = 60;
/** The ghost ladder takes longer to follow, and Krampus moves it about while the clock runs. */
export const AMIDAKUJI_DURATION_SEC = 90;
/** A gang may run to another rope until then, so it can still answer the last trick of Krampus. */
export const AMIDAKUJI_LANE_LOCK_SECONDS = 5;

export function enterGame4AutoMinigame(
  state: KrampusGameState,
  now: number = Date.now(),
  durationSec: number = state.round.lastMan?.activeMinigame === 'AMIDAKUJI'
    ? AMIDAKUJI_DURATION_SEC
    : MINIGAME_DURATION_SEC
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms || !lms.activeMinigame) return next;
  ensureGame4TeamStates(lms, next.teams);

  lms.phase = 'PART1_MINIGAME';
  lms.killFeed = [];
  lms.elfBlockedTeamId = null;
  lms.poisonedChalices = [];
  lms.poisonConfirmedTeams = {};
  lms.poisonSources = {};
  lms.chalicePicks = {};
  lms.splitStealPicks = {};
  lms.splitStealPredictions = {};
  lms.splitStealOutcome = null;
  lms.dareVotes = {};
  lms.dareGifts = [];
  lms.dareTieBreakerActive = false;
  lms.dareTieBreakResults = {};
  lms.activeDareWheelSliceId = null;
  lms.krampusDiceRoll = null;
  lms.deathDiceBaseKrampusRoll = null;
  lms.deathDiceModifier = 0;
  lms.deathDiceSpectatorVotes = {};
  lms.teamDiceRolls = {};
  lms.krampusRolled = false;
  lms.krampusDie1 = null;
  lms.krampusDie2 = null;
  lms.die2FakeFace = null;
  lms.krampusRollStartedAt = null;

  const active = getActiveTeamIds(next.teams);
  const nonFloorCount = active.filter(
    (tid) => lms.teamStates[tid].isGhost || !lms.teamStates[tid].inKillingFloor
  ).length;

  if (lms.activeMinigame === 'AMIDAKUJI') {
    const { rungs, holes, outcomes } = generateAmidakujiState();
    lms.amidakuji = { rungs, holes, outcomes, lanePicks: {}, showSummary: false };
  } else {
    lms.amidakuji = undefined;
  }

  if (lms.activeMinigame === 'POISONED_WINE' && nonFloorCount === 0) {
    // All 4 teams on Killing Floor -> Krampus auto-poisons 2 random chalices
    const first = Math.floor(Math.random() * 4) + 1;
    const rem = [1, 2, 3, 4].filter((c) => c !== first);
    const second = rem[Math.floor(Math.random() * rem.length)];
    lms.poisonedChalices = [first, second];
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
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms) return next;
  ensureGame4TeamStates(lms, next.teams);
  lms.teamDiceRolls = lms.teamDiceRolls || {};
  lms.chalicePicks = lms.chalicePicks || {};
  lms.poisonedChalices = Array.isArray(lms.poisonedChalices) ? lms.poisonedChalices : [];
  lms.splitStealPicks = lms.splitStealPicks || {};
  lms.dareVotes = lms.dareVotes || {};
  lms.deathDiceSpectatorVotes = lms.deathDiceSpectatorVotes || {};

  const active = getActiveTeamIds(next.teams);
  const kfTeams = active.filter(
    (tid) => !(lms.teamStates?.[tid]?.isGhost) && Boolean(lms.teamStates?.[tid]?.inKillingFloor)
  );
  const mg = lms.activeMinigame;

  const hurt = (tid: TeamId) => loseMinigameHeart(next, tid);
  const survive = (tid: TeamId, bonus = GAME4_MINIGAME_SURVIVE_BONUS) => {
    next.teams[tid].coins += bonus;
  };

  if (mg === 'DEATH_DICE') {
    let baseRoll: number;
    if (
      typeof lms.krampusDie1 === 'number' &&
      typeof lms.krampusDie2 === 'number'
    ) {
      baseRoll = lms.krampusDie1 + lms.krampusDie2;
    } else if (typeof lms.krampusDiceRoll === 'number') {
      baseRoll = lms.krampusDiceRoll;
      const d1 = Math.min(3, Math.max(1, Math.ceil(baseRoll / 2)));
      const d2 = Math.min(4, Math.max(0, baseRoll - d1));
      lms.krampusDie1 = d1;
      lms.krampusDie2 = d2;
      lms.die2FakeFace = d2 === 4 ? (rng() < 0.5 ? 1 : 2) : d2 === 0 ? 3 : null;
    } else {
      const rolled = rollKrampusTwoCursedDice(rng);
      lms.krampusDie1 = rolled.krampusDie1;
      lms.krampusDie2 = rolled.krampusDie2;
      lms.die2FakeFace = rolled.die2FakeFace;
      baseRoll = rolled.krampusBaseTotal;
    }
    const votes = Object.values(lms.deathDiceSpectatorVotes || {});
    const plusVotes = votes.filter((v) => v === 1).length;
    const minusVotes = votes.filter((v) => v === -1).length;
    const modifier: -1 | 0 | 1 =
      plusVotes > minusVotes ? 1 : minusVotes > plusVotes ? -1 : 0;
    // Uncapped upper ceiling: totals of 7 or 8 are intentional KRAMPUS CRITICALS!
    const finalKrampusRoll = Math.max(1, baseRoll + modifier);
    lms.krampusRolled = true;
    lms.krampusRollStartedAt = lms.krampusRollStartedAt ?? now;
    lms.deathDiceBaseKrampusRoll = baseRoll;
    lms.deathDiceModifier = modifier;
    lms.krampusDiceRoll = finalKrampusRoll;
    kfTeams.forEach((tid) => {
      const hadRoll = typeof lms.teamDiceRolls[tid] === 'number';
      const tRoll = hadRoll ? lms.teamDiceRolls[tid]! : 1;
      lms.teamDiceRolls[tid] = tRoll;
      if (!hadRoll || tRoll < finalKrampusRoll) hurt(tid);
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
      const hadPick = typeof lms.chalicePicks[tid] === 'number';
      const pick = hadPick ? lms.chalicePicks[tid]! : poisoned[0];
      if (!hadPick) {
        lms.chalicePicks[tid] = pick;
      }
      if (poisoned.includes(pick)) hurt(tid);
      else survive(tid);
    });
  } else if (mg === 'AMIDAKUJI' && lms.amidakuji) {
    kfTeams.forEach((tid) => {
      let lane = lms.amidakuji!.lanePicks?.[tid];
      if (!lane) {
        // Krampus picks for it: a rope to a skull if one is left, but never one that another gang holds
        const freeLanes = Array.from({ length: AMIDAKUJI_LANES }, (_, i) => i + 1).filter(
          (l) => !getRopeOwner(lms.amidakuji!.lanePicks, l)
        );
        const executeLanes = freeLanes.filter(
          (l) => traceRope(l, lms.amidakuji!).outcome === 'EXECUTE'
        );
        const pool = executeLanes.length > 0 ? executeLanes : freeLanes;
        lane = pool[Math.floor(rng() * pool.length)];
        lms.amidakuji!.lanePicks = { ...(lms.amidakuji!.lanePicks || {}), [tid]: lane };
      }
      const traced = traceRope(lane, lms.amidakuji!);
      if (traced.outcome === 'EXECUTE') hurt(tid);
      else if (traced.outcome === 'JACKPOT_300') survive(tid, 300);
      else survive(tid, 150);
    });
    // Strictly keep showSummary = false on reveal; Admin manually opens the Summary screen
    lms.amidakuji.showSummary = false;
  } else if (mg === 'DARE_VOTE') {
    const nonFloorTeams = active.filter((tid) => !kfTeams.includes(tid));
    let execCount = 0;
    let spareCount = 0;
    nonFloorTeams.forEach((tid) => {
      const v = lms.dareVotes?.[tid];
      if (v === 'EXECUTE') execCount += 1;
      else if (v === 'SPARE') spareCount += 1;
    });
    // TIE (e.g. 1 vs 1, 2 vs 2, 0 vs 0) -> Trigger DarevoteTrollWheel Tie-Breaker!
    if (execCount === spareCount && kfTeams.length > 0) {
      if (!lms.dareTieBreakerActive) {
        lms.dareTieBreakerActive = true;
        lms.activeDareWheelSliceId = null;
        lms.dareTieBreakResults = {};
        next.round.status = 'LOCKED';
        next.round.isTimerRunning = false;
        next.round.timerStartedAt = null;
        next.round.timerEndAt = null;
        next.round.timerRemainingMs = 0;
        next.updatedAt = now;
        return next;
      }
      // If wheel is already armed and Admin clicks Reveal/Spin, spin the authoritative wheel now!
      return spinDareVoteTieBreakerWheel(state, now, rng);
    }
    const executeAll = execCount > spareCount;
    // The floor is emptied below, so the screens learn from this who was judged
    lms.dareTieBreakResults = Object.fromEntries(
      kfTeams.map((tid) => [tid, executeAll ? 'EXECUTE' : 'SURVIVE'])
    );
    kfTeams.forEach((tid) => {
      if (executeAll) hurt(tid);
      else survive(tid);
    });
  } else if (mg === 'SPLIT_OR_STEAL') {
    const stealers = kfTeams.filter((tid) => lms.splitStealPicks?.[tid] === 'STEAL');
    const splitters = kfTeams.filter((tid) => lms.splitStealPicks?.[tid] === 'SPLIT');

    // Case A (ALL_SPLIT): 0 stealers -> split 300฿ pot (+150฿ for 2 teams, +100฿ for 3-4 teams)
    // Case B (MIXED): exactly 1 stealer & >=1 splitter -> sole stealer takes +300฿, splitters lose -1❤️
    // Case C (ALL_STEAL / Pot Bust): 2+ stealers (or 1 stealer with 0 splitters) -> ALL lose -1❤️ & 0฿
    const outcome: SplitStealOutcome =
      stealers.length === 0
        ? 'ALL_SPLIT'
        : stealers.length === 1 && splitters.length >= 1
        ? 'MIXED'
        : 'ALL_STEAL';
    lms.splitStealOutcome = outcome;

    if (outcome === 'ALL_SPLIT') {
      const splitShare = kfTeams.length >= 3 ? 100 : 150;
      kfTeams.forEach((tid) => {
        if (lms.splitStealPicks?.[tid] === 'SPLIT') survive(tid, splitShare);
        else hurt(tid);
      });
    } else if (outcome === 'MIXED') {
      kfTeams.forEach((tid) => {
        if (lms.splitStealPicks?.[tid] === 'STEAL') survive(tid, 300);
        else hurt(tid);
      });
    } else {
      // 2+ stealers collide -> pot busts! Everyone on Killing Floor gets 0฿ and -1❤️
      kfTeams.forEach((tid) => hurt(tid));
    }

    // Approach 1 Spectator Prediction (+100 ฿ on exact match)
    const nonFloorTeams = active.filter((tid) => !kfTeams.includes(tid));
    nonFloorTeams.forEach((tid) => {
      if (lms.splitStealPredictions?.[tid] === outcome) {
        next.teams[tid].coins += 100;
      }
    });
  }

  active.forEach((tid) => {
    lms.teamStates[tid].inKillingFloor = false;
    next.teams[tid].isInKillingFloor = false;
  });

  if (mg) {
    lms.lastMinigame = mg;
    const prevUsed = lms.usedMinigames || [];
    if (!prevUsed.includes(mg)) {
      lms.usedMinigames = [...prevUsed, mg];
    }
  }
  lms.phase = 'PART1_MINIGAME_REVEAL';
  next.round.status = 'REVEALED';
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  next.updatedAt = now;
  return next;
}

/**
 * Strictly manual Admin transition to display the Amidakuji round summary (`ใครโดนอะไร`).
 * Never triggered by timers or auto-advance.
 */
export function openAmidakujiSummary(
  state: KrampusGameState,
  now: number = Date.now()
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms || !lms.amidakuji) return next;
  lms.amidakuji = {
    ...lms.amidakuji,
    showSummary: true,
  };
  next.updatedAt = now;
  return next;
}

const EMERGENCY_PART2_QUESTION: LastManPart2Question = {
  id: 'p2-emergency',
  clueText: 'เลือกเฉพาะข้อที่ใช่ให้ถูกต้อง',
  questionText: 'สำนวนไทยที่ถูกต้อง',
  choices: [
    { key: 'A', label: 'น้ำขึ้นให้รีบตัก' },
    { key: 'B', label: 'ทำดีได้ดี ทำชั่วได้ชั่ว' },
    { key: 'C', label: 'ตบมือข้างเดียว... ดังแปะ' },
  ],
  statements: [
    { index: 0, text: 'น้ำขึ้นให้รีบตัก', isMatch: true, isTrue: true },
    { index: 1, text: 'ทำดีได้ดี ทำชั่วได้ชั่ว', isMatch: true, isTrue: true },
    { index: 2, text: 'ตบมือข้างเดียว... ดังแปะ', isMatch: false, isTrue: false },
  ],
  correctKey: 'A',
  durationSeconds: 90,
};

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/** Count how many statements (0..3) are true/match on a Part 2 question. */
export function countPart2TrueStatements(question: LastManPart2Question): 0 | 1 | 2 | 3 {
  const statements = getPart2Statements(question);
  const count = statements.reduce((acc, s) => acc + (s.isMatch ?? s.isTrue ? 1 : 0), 0);
  return Math.max(0, Math.min(3, count)) as 0 | 1 | 2 | 3;
}

/**
 * Host-authoritative Balanced Stratified Random Deck for Game 4 Part 2.
 * Partitions questions into 4 buckets by true-statement count (0, 1, 2, 3),
 * shuffles each bucket, and emits balanced 4-question blocks ([0,1,2,3] shuffled)
 * while avoiding adjacent-block boundary repeats whenever an alternative exists.
 */
export function buildBalancedPart2QuestionDeck(
  questions: LastManPart2Question[],
  rng: () => number = Math.random
): string[] {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const buckets: Record<0 | 1 | 2 | 3, string[]> = { 0: [], 1: [], 2: [], 3: [] };
  const seen = new Set<string>();

  for (const q of questions) {
    if (!q?.id || seen.has(q.id)) continue;
    seen.add(q.id);
    const count = countPart2TrueStatements(q);
    buckets[count].push(q.id);
  }

  ([0, 1, 2, 3] as const).forEach((k) => {
    shuffleInPlace(buckets[k], rng);
  });

  const deck: string[] = [];
  let lastBucketKey: (0 | 1 | 2 | 3) | null = null;

  while (true) {
    const activeKeys = ([0, 1, 2, 3] as const).filter((k) => buckets[k].length > 0);
    if (activeKeys.length === 0) break;

    const blockKeys = shuffleInPlace([...activeKeys], rng);
    if (lastBucketKey !== null && blockKeys.length > 1 && blockKeys[0] === lastBucketKey) {
      const swapIdx = blockKeys.findIndex((k, idx) => idx > 0 && k !== lastBucketKey);
      if (swapIdx > 0) {
        const tmp = blockKeys[0];
        blockKeys[0] = blockKeys[swapIdx];
        blockKeys[swapIdx] = tmp;
      }
    }

    for (const k of blockKeys) {
      const nextId = buckets[k].pop();
      if (nextId !== undefined) {
        deck.push(nextId);
        lastBucketKey = k;
      }
    }
  }

  return deck;
}

/**
 * Single authoritative lookup for the active Game 4 Part 2 question across Host, Display, Play, and Admin.
 * Never shuffles locally — always follows Host's `part2QuestionOrder` with safe modulo & emergency fallback.
 */
export function getPart2QuestionByIndex(
  questions: LastManPart2Question[] | undefined,
  index: number | undefined,
  orderIds?: string[]
): LastManPart2Question {
  const list = Array.isArray(questions) && questions.length > 0 ? questions : [EMERGENCY_PART2_QUESTION];
  const safeIdx = typeof index === 'number' && Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0;

  if (Array.isArray(orderIds) && orderIds.length > 0) {
    const targetId = orderIds[safeIdx % orderIds.length];
    if (targetId) {
      const found = list.find((q) => q.id === targetId);
      if (found) return found;
    }
  }

  return list[safeIdx % list.length] || EMERGENCY_PART2_QUESTION;
}

/**
 * Transitions from Part 1 to Part 2 (25-Step Staircase):
 * - Head Start: 1,000 Coins = +1 step (max +5 steps at 5,000 Coins); the rest stays for bribes
 * - Ghosts start at Step 0
 * - Pre-Part 2 All-Ghost Fail-Safe: if all 4 teams are Ghosts, revive all to Living (1 heart) at Step 0
 */
export function startGame4Part2Escape(
  state: KrampusGameState,
  firstQuestion: LastManPart2Question,
  now: number = Date.now(),
  rng: () => number = Math.random,
  questionOrder?: string[]
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms) return next;
  ensureGame4TeamStates(lms, next.teams);

  // Write-once idempotency guard: if Part 2 was already initialized in an entry phase,
  // never double-deduct coins or overwrite starting steps/positions.
  if (
    lms.part2Initialized &&
    (lms.phase === 'PART2_INTRO' ||
      lms.phase === 'PART2_STAIRCASE_PREVIEW' ||
      lms.phase === 'PART2_CLUE')
  ) {
    return next;
  }

  lms.killFeed = [];

  const active = getActiveTeamIds(next.teams);
  const allGhosts = active.every(
    (tid) => (lms.teamStates?.[tid]?.isGhost ?? false) || (lms.teamStates?.[tid]?.hearts ?? 0) <= 0
  );
  const startSteps: Partial<Record<TeamId, number>> = {
    team1: 0,
    team2: 0,
    team3: 0,
    team4: 0,
  };
  const startingStepBreakdown: Partial<Record<TeamId, { moneyBefore: number; bonusSteps: number }>> = {
    team1: { moneyBefore: 0, bonusSteps: 0 },
    team2: { moneyBefore: 0, bonusSteps: 0 },
    team3: { moneyBefore: 0, bonusSteps: 0 },
    team4: { moneyBefore: 0, bonusSteps: 0 },
  };

  active.forEach((tid) => {
    const ts = lms.teamStates[tid];
    const moneyBefore = Math.max(0, next.teams[tid]?.coins ?? 0);
    ts.inKillingFloor = false;
    ts.isDarkFogged = false;
    if (next.teams[tid]) {
      next.teams[tid].isInKillingFloor = false;
    }

    if (allGhosts) {
      ts.isGhost = false;
      ts.hearts = 1;
      ts.step = 0;
      startingStepBreakdown[tid] = { moneyBefore, bonusSteps: 0 };
    } else if (ts.isGhost || ts.hearts <= 0) {
      ts.isGhost = true;
      ts.hearts = 0;
      ts.step = 0;
      startingStepBreakdown[tid] = { moneyBefore, bonusSteps: 0 };
    } else {
      const elfDiscount = hasElfPower(next.teams[tid], 'STEP_HALF', 4) ? GAME4_HEADSTART_ELF_DISCOUNT : 0;
      const bonusSteps = Math.min(
        GAME4_HEADSTART_MAX_STEPS,
        Math.floor((moneyBefore + elfDiscount) / GAME4_HEADSTART_COINS_PER_STEP)
      );
      ts.step = bonusSteps;
      startingStepBreakdown[tid] = { moneyBefore, bonusSteps };
      if (next.teams[tid]) {
        if (elfDiscount && bonusSteps > 0) spendElfPower(next.teams[tid], 'STEP_HALF');
        next.teams[tid].coins = moneyBefore - getHeadStartPrice(next.teams[tid], bonusSteps);
      }
    }
    startSteps[tid] = ts.step;
  });

  lms.phase = 'PART2_INTRO';
  lms.part2Initialized = true;
  lms.startingStepBreakdown = startingStepBreakdown;
  lms.part2QuestionIndex = 0;
  const fallbackPool =
    Array.isArray(next.lastManPart2Questions) && next.lastManPart2Questions.length > 0
      ? next.lastManPart2Questions
      : [firstQuestion];
  let resolvedOrder =
    Array.isArray(questionOrder) && questionOrder.length > 0
      ? [...questionOrder]
      : buildBalancedPart2QuestionDeck(fallbackPool, rng);
  if (firstQuestion?.id && resolvedOrder[0] !== firstQuestion.id) {
    resolvedOrder = [firstQuestion.id, ...resolvedOrder.filter((id) => id !== firstQuestion.id)];
  }
  lms.part2QuestionOrder = resolvedOrder;
  lms.krampusStep = 0;
  lms.winnerTeamId = null;
  lms.part2StartSteps = startSteps;
  lms.part2HiddenStatementByTeam = generateHiddenStatementsMap(rng);
  lms.part2PossessionPairs = [];
  lms.part2CollapsedCaughtTeams = [];
  lms.part2RevealBreakdown = undefined;
  lms.stairs = undefined;

  next.submissions = {};
  next.round = {
    ...next.round,
    id: `lms-p2-intro-${now}`,
    inputMode: 'MODE_A_CHOICE',
    title: STAIRS_LABEL,
    subtitle: firstQuestion.clueText || '',
    questionText: firstQuestion.questionText,
    durationSeconds: firstQuestion.durationSeconds || 90,
    isTimerRunning: false,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: (firstQuestion.durationSeconds || 90) * 1000,
    status: 'IDLE',
    rewardsApplied: false,
    lastMan: lms,
  };
  return next;
}

/** Coins each team traded for starting steps, so restarting game 4 can give them back. */
export function getCoinsTradedForSteps(state: KrampusGameState, tid: TeamId): number {
  const lms = state.round.lastMan;
  const steps = lms?.part2Initialized ? lms.startingStepBreakdown?.[tid]?.bonusSteps ?? 0 : 0;
  return getHeadStartPrice(state.teams[tid], steps);
}

/**
 * Transitions from Stage 1 (PART2_INTRO / PART2_CLUE) to Stage 2 (PART2_STAIRCASE_PREVIEW),
 * showing all 4 teams standing on their real starting rungs on the 25-step staircase before Q1.
 */
export function enterGame4Part2StaircasePreview(
  state: KrampusGameState,
  now: number = Date.now()
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms) return next;
  ensureGame4TeamStates(lms, next.teams);

  lms.phase = 'PART2_STAIRCASE_PREVIEW';
  lms.part2RevealBreakdown = [];
  lms.part2PossessionPairs = [];
  lms.part2CollapsedCaughtTeams = [];
  next.submissions = {};
  next.round = {
    ...next.round,
    id: `lms-p2-preview-${now}`,
    title: STAIRS_LABEL,
    subtitle: 'พร้อมวิ่งหรือยัง~',
    isTimerRunning: false,
    timerStartedAt: null,
    timerEndAt: null,
    status: 'IDLE',
    rewardsApplied: false,
    lastMan: lms,
  };
  return next;
}

/** Shows a question alone. Its statements stay hidden until the GM starts the clock. */
export function showStairsQuestion(
  state: KrampusGameState,
  index: number,
  now: number = Date.now()
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms) return next;
  const list = next.lastManPart2Questions?.length
    ? next.lastManPart2Questions
    : getQuestionsForMode(next.gameMode || 'live').lastManPart2Questions;
  let position = index;
  if (!lms.part2QuestionOrder?.length || position >= lms.part2QuestionOrder.length) {
    // Every question has been asked, so the deck is shuffled again
    position = lms.part2QuestionOrder?.length ? 0 : position;
    lms.part2QuestionOrder = buildBalancedPart2QuestionDeck(list);
  }
  const question = getPart2QuestionByIndex(list, position, lms.part2QuestionOrder);
  const durationSeconds = question.durationSeconds || LMS_PART2_DURATION_SECONDS;
  lms.part2QuestionIndex = position;
  lms.phase = 'PART2_QUESTION';
  lms.part2RevealBreakdown = [];
  lms.part2PossessionPairs = [];
  lms.part2CollapsedCaughtTeams = [];
  next.submissions = {};
  next.round = {
    ...next.round,
    id: `lms-p2-q${position}-${now}`,
    title: getStairsQuestionLabel(position + 1),
    subtitle: 'อ่านไปก่อน เดี๋ยวข้าเปิดตัวเลือกให้',
    questionText: question.questionText,
    durationSeconds,
    isTimerRunning: false,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: durationSeconds * 1000,
    status: 'IDLE',
    questionPreviewOpen: true,
    rewardsApplied: false,
  };
  return next;
}

/**
 * Resolves a Part 2 Asymmetric True/False question:
 * 1. Evaluates visible statements (Living & Dark-Fogged Ghosts = 2; Clear Ghosts = 3)
 * 2. Moves all teams at once, statement by statement (`walkStairs`): Ghosts cap at 24.5; timeout = -1 step
 * 3. Ghost Possession, during the walk: a ghost on the same step as a living team swaps with it at once
 * 4. Mystery steps open under whoever has stopped on one
 * 5. The throne: whoever sat on it wins, unless two other gangs had every statement right. A living gang that
 *    reaches step 25 only sits down, and wins at once if there is no question left
 * 6. Krampus Collapse: Living <= krampusStep -> Ghost, but not the highest briber; Ghost <= krampusStep -> clamped & isDarkFogged
 * 7. Mid-Game All-Ghost Revival (highest step, faster answeredInMs tie-breaker)
 */
export function resolveGame4Part2Round(
  state: KrampusGameState,
  question: LastManPart2Question,
  now: number = Date.now(),
  rng: () => number = Math.random
): KrampusGameState {
  const next = structuredClone(state);
  const lms = next.round.lastMan;
  if (!lms) return next;
  ensureGame4TeamStates(lms, next.teams);
  lms.killFeed = [];

  const active = getActiveTeamIds(next.teams);
  const statements = getPart2Statements(question);
  const pranks = getStairsPranks(lms);
  // Whoever sits on the throne has nothing to answer
  const climbers = getStairsClimbers(lms, active);

  const prevSteps: Record<TeamId, number> = {} as Record<TeamId, number>;
  const wasGhostMap: Record<TeamId, boolean> = {} as Record<TeamId, boolean>;
  const answeredMsMap: Record<TeamId, number | null> = {} as Record<TeamId, number | null>;
  const climbedMap: Record<TeamId, number> = {} as Record<TeamId, number>;
  const hitsMap: Partial<Record<TeamId, boolean[] | null>> = {};

  climbers.forEach((tid) => {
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
    if (sub && !sub.isAutoTimeout && sub.value !== undefined && sub.value !== null && sub.value !== '') {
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

    // Living (!isGhost): indices [0, 1] (hide index 2); Ghost (isGhost): indices [0, 1, 2]
    const hiddenIdx: 0 | 1 | 2 | null = ts.isGhost ? null : 2;
    const { stepsClimbed, hits } = evaluatePart2Statements(statements, hiddenIdx, checkedIndices);
    climbedMap[tid] =
      hits && pranks.runs.includes(tid)
        ? hits.every(Boolean)
          ? 2 * stepsClimbed
          : -1
        : stepsClimbed;
    hitsMap[tid] = hits;
  });
  const perfect = climbers.filter((tid) => hitsMap[tid]?.every(Boolean));

  // 2. Everybody climbs together, and ghosts take the bodies they run into
  const strides = walkStairs(
    climbers.map((tid) => ({
      teamId: tid,
      step: prevSteps[tid],
      isGhost: wasGhostMap[tid],
      hits: hitsMap[tid] ?? null,
      answeredInMs: answeredMsMap[tid],
      isRun: pranks.runs.includes(tid),
    })),
    pranks.throne !== null
  );
  const possessionPairs = strides.flatMap((stride) => stride.swaps);
  const { steps: climbedTo, ghostsAfter } = strides[strides.length - 1];
  climbers.forEach((tid) => {
    const ts = lms.teamStates[tid];
    ts.step = climbedTo[tid] ?? ts.step;
    ts.isGhost = Boolean(ghostsAfter[tid]);
  });
  possessionPairs.forEach(({ ghostTeamId, humanTeamId }) => {
    lms.teamStates[ghostTeamId].hearts = 1;
    lms.teamStates[humanTeamId].hearts = 0;
  });

  // 3. Surprises under the mystery steps
  const extras: StairsShowExtras = {
    krampusFrom: lms.krampusStep,
    ...pickEyeTricks(lms, statements.map((s) => s.isTrue), rng),
  };
  const mysteries = openMysterySteps(lms, climbers, rng);
  if (mysteries.length > 0) extras.mysteries = mysteries;

  // 4. The throne
  let throne = pranks.throne;
  let winner: TeamId | null = null;
  if (throne) {
    extras.throneBefore = throne;
    if (perfect.length >= THRONE_KICKERS) {
      extras.kickedBy = perfect;
      lms.teamStates[throne].step = THRONE_FALL_STEP;
      throne = null;
    } else {
      winner = throne;
    }
  } else {
    throne = climbers.find((tid) => !lms.teamStates[tid].isGhost && lms.teamStates[tid].step >= 25) ?? null;
    const questionCount = lms.part2QuestionOrder?.length;
    if (questionCount && lms.part2QuestionIndex + 1 >= questionCount) winner = throne;
  }

  // 5. Krampus Collapse (+1.5 steps/round in R1-3, +2.0 steps/round from R4+ or once any living team passes step 12)
  const collapsedCaught: TeamId[] = [];
  if (!winner) {
    Object.assign(extras, collectBribes(next.teams, pranks.bribes));
    const krampusAdvance = getDefaultPart2KrampusSpeed(lms.part2QuestionIndex, lms.teamStates, active);
    lms.krampusStep = Math.min(25, Math.round((lms.krampusStep + krampusAdvance) * 10) / 10);
    active.forEach((tid) => {
      const ts = lms.teamStates[tid];
      if (!ts.isGhost && tid !== throne && ts.step <= lms.krampusStep) {
        if (tid === extras.briber) {
          extras.isBriberSpared = true;
          ts.step = getSparedStep(lms.krampusStep);
          ts.isDarkFogged = false;
          return;
        }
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
  }

  // 6. Mid-Game All-Ghost Revival (highest step, tie-break fastest answeredInMs)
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

  const breakdown: Part2RevealBreakdownEntry[] = climbers.map((tid) => ({
    teamId: tid,
    isCorrect: climbedMap[tid] > 0,
    answeredInMs: answeredMsMap[tid],
    stepsClimbed: climbedMap[tid],
    hits: hitsMap[tid]?.map((hit) => (hit ? '1' : '0')).join(''),
    ...(pranks.runs.includes(tid) ? { isRun: true } : {}),
    prevStep: prevSteps[tid],
    wasGhostBefore: wasGhostMap[tid],
  }));

  lms.part2RevealBreakdown = breakdown;
  lms.part2PossessionPairs = possessionPairs;
  lms.part2CollapsedCaughtTeams = collapsedCaught;
  lms.part2HiddenStatementByTeam = generateHiddenStatementsMap(rng);

  const runsUsed = { ...pranks.runsUsed };
  pranks.runs.forEach((tid) => {
    runsUsed[tid] = (runsUsed[tid] ?? 0) + 1;
  });
  lms.stairs = {
    runs: [],
    runsUsed,
    bribes: {},
    haunts: [],
    pullers: winner ? [] : perfect,
    pulls: [],
    pullEndsAt: null,
    throne,
    hasFlipped: pranks.hasFlipped || extras.flip !== undefined,
    hasDarkened: pranks.hasDarkened || extras.dark !== undefined,
    show: extras,
  };
  lms.winnerTeamId = winner;
  lms.phase = winner ? 'CHAMPION' : 'PART2_REVEAL';
  if (lms.stairs.pullers.length > 0) {
    // The gangs choose once the big screen has shown everything
    const showMs = getStairsShowMs(next.round, next.teams);
    lms.stairs.pullEndsAt = now + showMs + STAIRS_PULL_SECONDS * 1000;
  }

  next.round.status = 'REVEALED';
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  next.updatedAt = now;
  return next;
}
