import { withElfStart } from './elfAuction';
import { hasElfPower, spendElfPower } from './elfPowers';
import { getRoom1Label } from './stageNames';
import { TEAM_ORDER } from '../data/initialData';
import {
  ChoiceOption,
  EightDoorsSubRound,
  KrampusGameState,
  QuestionPreset,
  RoundConfig,
  Team,
  TeamId,
  ElfId,
} from '../types/game';
import {
  beginDoorTurn,
  canDoubleDoor,
  DOOR_CURSE_RULE,
  DOOR_DOUBLE_REWARD,
  DOOR_DOUBLE_TORCHES,
  DOOR_BET_REWARD,
  payDoorBets,
  takeFalseLight,
} from './doorPranks';
import { cloneGameState } from './lobbyLogic';
import { START_COINS } from './money';

export const POLL_MINE_START_COINS = START_COINS;
export const POLL_MINE_START_TORCHES = 3;
/** What every team starts Game 1 with, before anything the elf auction adds. */
export const POLL_MINE_START = {
  coins: POLL_MINE_START_COINS,
  torches: POLL_MINE_START_TORCHES,
};
export const POLL_MINE_TARGET_REWARD = 200;
export const POLL_MINE_ALL_TRAPS_PENALTY = -200;
export const POLL_MINE_REVIVAL_COST = 500;
export const POLL_MINE_REVIVAL_TORCHES = 2;
export const POLL_MINE_Q1_Q2_ROUNDS = 2;
/** Coins for each door opened in the right order in 1.3. */
export const POLL_MINE_Q3_CORRECT_REWARD = 100;
export const POLL_MINE_Q3_MAX_ROUNDS = 2;

export function getPollMineActiveTeams(teams: Record<TeamId, Team>): TeamId[] {
  const reg = TEAM_ORDER.filter((tid) => teams[tid]?.isRegistered);
  return reg.length >= 2 ? reg : [...TEAM_ORDER];
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Random turn order for 1.3, round after round. No team keeps the same place in two rounds, and the
 * team that closes a round never opens the next one.
 */
function buildShuffledRounds(active: TeamId[], roundCount: number): TeamId[] {
  // With two teams those rules can't both hold, so they simply alternate
  if (active.length < 3) {
    const first = shuffle(active);
    return Array.from({ length: roundCount }, () => first).flat();
  }
  for (;;) {
    const rounds: TeamId[][] = [shuffle(active)];
    for (let tries = 0; rounds.length < roundCount && tries < 100; tries++) {
      const candidate = shuffle(active);
      const previous = rounds[rounds.length - 1];
      if (
        candidate[0] !== previous[previous.length - 1] &&
        candidate.every((tid, place) => rounds.every((r) => r[place] !== tid))
      ) {
        rounds.push(candidate);
      }
    }
    if (rounds.length === roundCount) return rounds.flat();
  }
}

/** Every turn of a question in order: 1.1 is 1-2-3-4 twice, 1.2 is 4-3-2-1 twice, 1.3 is random. */
export function buildPollMineTurnOrder(
  teams: Record<TeamId, Team>,
  questionNumber: 1 | 2 | 3
): TeamId[] {
  const active = getPollMineActiveTeams(teams);
  if (questionNumber === 3) return buildShuffledRounds(active, POLL_MINE_Q3_MAX_ROUNDS);
  const oneRound = questionNumber === 2 ? [...active].reverse() : active;
  return Array.from({ length: POLL_MINE_Q1_Q2_ROUNDS }, () => oneRound).flat();
}

/** What a team has to find in rooms 1.1 and 1.2, in words. */
export function getPollMineTargetText(subRound: EightDoorsSubRound): string {
  return subRound === 'SUB2_SNAKE_DRAFT' ? 'หาอันดับ 3 ถึง 7 ให้เจอ' : 'หา 5 อันดับแรกให้เจอ';
}

/** Splits a question's turns into rounds in which every team plays once. */
export function getPollMineTurnRounds(order: TeamId[]): TeamId[][] {
  const perRound = new Set(order).size;
  const rounds: TeamId[][] = [];
  for (let i = 0; i < order.length; i += perRound) rounds.push(order.slice(i, i + perRound));
  return rounds;
}

/**
 * A question loaded straight from the question bank arrives without a turn queue. Without one, neither
 * the players nor the Host can open a door, so build the queue here.
 */
export function ensurePollMineTurnOrder(next: KrampusGameState): KrampusGameState {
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
  return {
    ...next,
    round: {
      ...r,
      snakeDraftOrder: buildPollMineTurnOrder(next.teams, questionNumber),
      snakeDraftIndex: 0,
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

/** 1.1 and 1.2 can keep every picked door closed until the Host reveals them together. */
export function isPollMineWaitMode(round: RoundConfig): boolean {
  return round.doorRevealMode === 'after_all' && round.eightDoorsSubRound !== 'SUB3_POLARITY';
}

const INSTANT_REVEAL_TEXT = 'เปิดปุ๊บรู้ปั๊บว่าอยู่อันดับไหน~';
const FIVE_FOUND_TEXT = 'เจอครบ 5 บานก็จบเลย';

/** Rule text for 1.1 and 1.2 is written for instant reveal; this rewords the parts wait mode changes. */
export function getPollMineRuleText(text: string, round?: RoundConfig): string {
  if (!round || !isPollMineWaitMode(round)) return text;
  return text
    .replace(INSTANT_REVEAL_TEXT, 'แต่ข้าจะรอให้เลือกครบก่อน แล้วเปิดพร้อมกันทีเดียว~')
    .replace(FIVE_FOUND_TEXT, 'เลือกครบเมื่อไหร่ ข้าถึงจะเปิด')
    // Nobody knows who hit a trap until the end, so there is nobody to curse
    .replace(`\n${DOOR_CURSE_RULE}`, '');
}

/** Why no door can be opened right now, for the Host's proxy pickers. Null when picking is open. */
export function getPollMinePickBlockReason(round: RoundConfig): string | null {
  if (round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' || round.doorZoomPaused) {
    return round.pollMinePendingQuestionEnd
      ? 'จบข้อนี้แล้ว กด "▶ เฉลยอันดับทั้งหมด"'
      : 'กำลังเฉลยประตู กด "▶ คิวแก๊งถัดไป" ก่อน';
  }
  if (round.status === 'IDLE') return 'กด "▶ เริ่มจับเวลาเทิร์น" ก่อน จึงจะเลือกแทนได้';
  if (round.status === 'LOCKED') return 'เวลาหยุดอยู่ เริ่มจับเวลาต่อก่อน จึงจะเลือกแทนได้';
  if (round.status !== 'ACTIVE') return 'ข้อนี้เฉลยแล้ว';
  return null;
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
 * - 2,000 Coins each, plus what is left of the elf auction budget
 * - 3 Torches (shields = 3) each, 4 for Elf Ai's team
 */
export function initPollMineGame(state: KrampusGameState): KrampusGameState {
  const next = cloneGameState(state);
  TEAM_ORDER.forEach((tid) => {
    const t = next.teams[tid];
    if (t) {
      next.teams[tid] = withElfStart(state, t, POLL_MINE_START);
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
  const order = buildPollMineTurnOrder(next.teams, questionNumber);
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
      getRoom1Label(questionNumber),
    subtitle:
      questionNumber === 3
        ? 'เปิดอันดับ 12 ให้เจอก่อน แล้วค่อยหา 11, 10, 9 ต่อไปเรื่อย ๆ'
        : getPollMineTargetText(subRound),
    questionText: meta?.questionText ?? next.round.questionText,
    choiceCount: cleanChoices.length,
    choices: cleanChoices,
    safeRankMin: min,
    safeRankMax: max,
    snakeDraftOrder: order,
    snakeDraftIndex: 0,
    snakeDraftPicks: [],
    doorRevealMode: questionNumber === 3 ? 'instant' : next.round.doorRevealMode ?? 'instant',
    lastOpenedDoorKey: null,
    pollMineExpectedRank: questionNumber === 3 ? 12 : undefined,
    pollMineEliminatedTeams: questionNumber === 3 ? [] : undefined,
    pollMineTrapExhausted: false,
    doorBets: {},
    doorCurse: null,
    doorWhisper: null,
    pollMineWinnerTeamIds: null,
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
 * The Game 1 winners among surviving teams: most coins, then most torches.
 * Teams level on both win together.
 */
export function getPollMineWinners(state: KrampusGameState): TeamId[] {
  const eliminated = new Set(state.round.pollMineEliminatedTeams || []);
  const active = getPollMineActiveTeams(state.teams);
  const survivors = active.filter((tid) => !eliminated.has(tid));
  const pool = survivors.length > 0 ? survivors : active;
  const topCoins = Math.max(...pool.map((tid) => state.teams[tid].coins));
  const richest = pool.filter((tid) => state.teams[tid].coins === topCoins);
  const topTorches = Math.max(...richest.map((tid) => state.teams[tid].shields));
  return richest.filter((tid) => state.teams[tid].shields === topTorches);
}

/** The next 1.3 turn whose team is still in, or null when all rounds are played. */
function findNextQ3TurnIndex(
  order: TeamId[],
  currentIdx: number,
  eliminated: Set<TeamId>
): number | null {
  const next = order.findIndex((tid, i) => i > currentIdx && !eliminated.has(tid));
  return next === -1 ? null : next;
}

/** The question's turn queue. States always carry one; an empty queue means nobody can pick. */
function getTurnOrder(round: RoundConfig): TeamId[] {
  return round.snakeDraftOrder ?? [];
}

/** What the screens say when an elf steps in at a door. */
export const ELF_DOOR_TEXT: Record<ElfId, string> = {
  AI: '',
  OMSIN: 'เอลฟ์ออมสินให้เงิน 2 เท่า!',
  RAIN: 'เอลฟ์เรนให้เปิดอีกบาน!',
  TO: 'เอลฟ์โต้กันไว้ให้ ไฟไม่ดับ!',
};

/** Elf To takes a gang's first trap in Game 1, so that no torch goes out. Mutates `team`. */
function guardDoorWithElf(team: Team): boolean {
  if (!hasElfPower(team, 'DOOR_GUARD', 1)) return false;
  spendElfPower(team, 'DOOR_GUARD');
  return true;
}

/** Whether the gang asked Elf Omsin to double the door it opens now. The request is over either way. */
function takeElfDouble(round: RoundConfig, teamId: TeamId): boolean {
  if (round.elfArmed?.[teamId] !== 'DOOR_DOUBLE') return false;
  const { [teamId]: _asked, ...rest } = round.elfArmed;
  round.elfArmed = rest;
  return true;
}

/** Pays a team for one opened door in 1.1 or 1.2, or takes its torch and sells it two when it runs out. */
function scorePollMineDoor(
  team: Team,
  isSafe: boolean,
  isDoubleOrNothing = false,
  isElfDouble = false
): { deltaCoins: number; deltaTorches: number; revived: boolean; elfHelp?: ElfId } {
  if (isSafe) {
    const deltaCoins = isDoubleOrNothing ? DOOR_DOUBLE_REWARD : POLL_MINE_TARGET_REWARD * (isElfDouble ? 2 : 1);
    team.coins += deltaCoins;
    team.shields += 1;
    team.candles = team.shields;
    return { deltaCoins, deltaTorches: 1, revived: false, ...(isElfDouble ? { elfHelp: 'OMSIN' } : {}) };
  }
  if (guardDoorWithElf(team)) return { deltaCoins: 0, deltaTorches: 0, revived: false, elfHelp: 'TO' };
  const deltaTorches = -(isDoubleOrNothing ? DOOR_DOUBLE_TORCHES : 1);
  team.shields = Math.max(0, team.shields + deltaTorches);
  const revived = team.shields === 0;
  if (revived) {
    team.coins -= POLL_MINE_REVIVAL_COST;
    team.shields = POLL_MINE_REVIVAL_TORCHES;
  }
  team.candles = team.shields;
  return { deltaCoins: 0, deltaTorches, revived };
}

/** All 7 traps of 1.1 or 1.2 are open: every team pays. Changes `state` in place. */
function applyTrapExhaustion(state: KrampusGameState, subRound: EightDoorsSubRound): boolean {
  const trapCount = state.round.choices.filter(
    (c) => c.isOpened && !isPollMineTargetRank(c.rank ?? 0, subRound)
  ).length;
  if (trapCount < 7) return false;
  state.round.pollMineTrapExhausted = true;
  TEAM_ORDER.forEach((tid) => {
    if (state.teams[tid]) state.teams[tid].coins += POLL_MINE_ALL_TRAPS_PENALTY;
  });
  return true;
}

/**
 * Opens and scores, in turn order, every door that wait mode kept closed. Changes `next` in place.
 * Picks that were already scored are left alone, so calling it twice is safe.
 */
export function revealPollMineDeferredPicks(next: KrampusGameState): string[] {
  const r = next.round;
  const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const picks = r.snakeDraftPicks || [];
  if (!picks.some((p) => p.applied === false)) return [];
  const summary: string[] = [];
  r.snakeDraftPicks = picks.map((pick) => {
    if (pick.applied !== false) return pick;
    r.choices = r.choices.map((c) =>
      c.key === pick.doorKey ? { ...c, isOpened: true, openedByTeamId: pick.teamId } : c
    );
    r.lastOpenedDoorKey = pick.doorKey;
    const team = next.teams[pick.teamId] as Team;
    const before = { coins: team.coins, torches: team.shields };
    const { deltaCoins, deltaTorches, revived, elfHelp } = scorePollMineDoor(
      team,
      pick.isSafe,
      pick.isDouble,
      pick.isElfDouble
    );
    const change = { coins: team.coins - before.coins, torches: team.shields - before.torches };
    const betWinners = payDoorBets(next.teams, pick.bets, pick.isSafe);
    summary.push(
      pick.isSafe
        ? `${team.name} เปิดประตู ${pick.doorKey} (#${pick.rank}) +${deltaCoins} ฿ +1 🔥`
        : `${team.name} เปิดประตู ${pick.doorKey} (#${pick.rank}) กับดัก ${elfHelp === 'TO' ? 'เอลฟ์โต้กันไว้' : `${deltaTorches} 🔥`}${revived ? ' ไฟหมด -500 ฿ แลก 2 🔥' : ''}`
    );
    if (betWinners.length > 0) {
      summary.push(`${betWinners.map((tid) => next.teams[tid].name).join(', ')} ทายถูก +${DOOR_BET_REWARD} ฿`);
    }
    return { ...pick, applied: true, betWinners, ...change };
  });
  if (applyTrapExhaustion(next, subRound)) summary.push('เปิดโดนกับดักครบ 7 บาน ทุกแก๊ง -200 ฿');
  return summary;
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
  now: number = Date.now(),
  wantsDouble = false,
  /** The door that Krampus has already said he takes at a timeout */
  krampusDoor?: string
): { applied: boolean; nextState: KrampusGameState } {
  const r = state.round;
  if (r.gameStage !== 'POLL_MINE' || r.status !== 'ACTIVE') {
    return { applied: false, nextState: state };
  }
  if (r.pollMineTurnPhase === 'AWAITING_NEXT_TURN') {
    return { applied: false, nextState: state };
  }

  const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const order = getTurnOrder(r);
  const idx = r.snakeDraftIndex ?? 0;
  const activeTid = order[idx];
  if (activeTid !== teamId) {
    return { applied: false, nextState: state };
  }

  const next = cloneGameState(state);
  const nr = next.round;
  const team = next.teams[teamId] as unknown as Team;
  const turnSec = nr.durationSeconds || 90;
  const bets = nr.doorBets ?? {};
  nr.doorBets = {};
  nr.doorWhisper = null;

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
        doorIdx = (pool.find(({ c }) => c.key === krampusDoor) ?? pool[Math.floor(Math.random() * pool.length)]).i;
      }
    }

    const door = doorIdx >= 0 ? nr.choices[doorIdx] : null;
    const isExactMatch = Boolean(door && door.rank === expectedRank);
    const betWinners = payDoorBets(next.teams, bets, isExactMatch);
    const isFalseLight = Boolean(door) && takeFalseLight(nr, isExactMatch);
    const notePick = (coins: number, torches: number) => {
      nr.snakeDraftPicks = [
        ...(nr.snakeDraftPicks || []),
        {
          teamId,
          doorKey: door?.key || 'TIMEOUT',
          rank: door?.rank ?? 0,
          isSafe: isExactMatch,
          applied: true,
          betWinners,
          coins,
          torches,
        },
      ];
    };

    if (isExactMatch && door) {
      // Exact match: door stays open with big #rank & opening team avatar, pause in AWAITING_NEXT_TURN
      nr.choices[doorIdx] = { ...door, isOpened: true, openedByTeamId: teamId };
      const isDouble = takeElfDouble(nr, teamId);
      const reward = POLL_MINE_Q3_CORRECT_REWARD * (isDouble ? 2 : 1);
      team.coins += reward;
      notePick(reward, 0);
      nr.lastOpenedDoorKey = door.key;
      nr.pollMineExpectedRank = expectedRank - 1;
      nr.pollMineLastTurnOutcome = {
        teamId,
        doorIndex: doorIdx,
        doorKey: door.key,
        isCorrect: true,
        coinDelta: reward,
        torchDelta: 0,
        ...(isDouble ? { elfHelp: 'OMSIN' as const } : {}),
        revealedRank: door.rank,
        betWinners,
        isFalseLight,
        timestamp: now,
      };
      nr.pollMineLastFeedback = {
        teamId,
        doorKey: door.key,
        isSafe: true,
        rank: door.rank,
        deltaCoins: reward,
        deltaTorches: 0,
        message: `✅ ถูกบาน! อันดับ ${door.rank} ได้ ${reward} ฿${isDouble ? ` ${ELF_DOOR_TEXT.OMSIN}` : ''}`,
      };

      const remainingDoors = nr.choices.filter((c) => !c.isOpened).length;
      const questionEnded =
        door.rank === 1 ||
        nr.pollMineExpectedRank < 1 ||
        remainingDoors <= 2 ||
        findNextQ3TurnIndex(order, idx, eliminated) === null;
      nr.pollMineTurnPhase = 'AWAITING_NEXT_TURN';
      nr.pollMineActiveRevealDoorKey = door.key;
      nr.pollMinePendingQuestionEnd = questionEnded;
      nr.isTimerRunning = false;
      nr.timerStartedAt = null;
      nr.timerEndAt = null;
      nr.timerRemainingMs = 0;
      if (questionEnded) {
        nr.pollMineWinnerTeamIds = getPollMineWinners(next);
      }
      return { applied: true, nextState: next };
    }

    // Wrong rank or timeout: -1 torch immediately, door closes back (isOpened = false, NO rank revealed!)
    takeElfDouble(nr, teamId);
    const torchesBefore = team.shields;
    const isGuarded = guardDoorWithElf(team);
    team.shields = Math.max(0, team.shields - (isGuarded ? 0 : 1));
    team.candles = team.shields;

    const revived = false;
    let wasEliminated = false;
    let elfHelp: ElfId | undefined = isGuarded ? 'TO' : undefined;

    // Game 1.3: Zero-Torch Instant Elimination (NO -500 bailout, NO +2 torches)
    if (team.shields <= 0) {
      team.shields = 0;
      team.candles = 0;
      eliminated.add(teamId);
      nr.pollMineEliminatedTeams = Array.from(eliminated);
      wasEliminated = true;
    }

    notePick(0, team.shields - torchesBefore);
    const survivors = [...new Set(order)].filter((tid) => !eliminated.has(tid));
    if (!wasEliminated && survivors.length > 1 && hasElfPower(team, 'DOOR_AGAIN', 1)) {
      spendElfPower(team, 'DOOR_AGAIN');
      elfHelp = 'RAIN';
    }

    nr.lastOpenedDoorKey = door?.key ?? null;
    nr.pollMineLastTurnOutcome = {
      teamId,
      doorIndex: doorIdx,
      doorKey: door?.key ?? null,
      isCorrect: false,
      coinDelta: 0,
      torchDelta: isGuarded ? 0 : -1,
      revived,
      eliminated: wasEliminated,
      ...(elfHelp ? { elfHelp } : {}),
      isTimeout: doorKey === null,
      betWinners,
      isFalseLight,
      timestamp: now,
    };
    nr.pollMineLastFeedback = {
      teamId,
      doorKey,
      isSafe: false,
      deltaCoins: 0,
      deltaTorches: isGuarded ? 0 : -1,
      revived,
      eliminated: wasEliminated,
      message: wasEliminated
        ? `💀 ไฟหมดแล้ว ตายทันที!`
        : `${
            `${doorKey === null ? '⏰ มัวแต่คิด ข้าเปิดให้เอง' : '❌ ผิดบาน!'}${isGuarded ? '' : ' เสียไฟ 1 ดวง'}`
          }${elfHelp ? ` ${ELF_DOOR_TEXT[elfHelp]}` : ''}`,
    };

    const questionEnded =
      survivors.length <= 1 ||
      (elfHelp !== 'RAIN' && findNextQ3TurnIndex(order, idx, eliminated) === null);
    nr.pollMineTurnPhase = 'AWAITING_NEXT_TURN';
    nr.pollMineActiveRevealDoorKey = door?.key ?? null;
    nr.pollMinePendingQuestionEnd = questionEnded;
    nr.isTimerRunning = false;
    nr.timerStartedAt = null;
    nr.timerEndAt = null;
    nr.timerRemainingMs = 0;
    if (questionEnded) {
      nr.pollMineWinnerTeamIds = getPollMineWinners(next);
    }
    return { applied: true, nextState: next };
  }

  // -------------------------------------------------------------------------
  // QUESTIONS 1 & 2 (Top 5 / Middle 5, two rounds)
  // -------------------------------------------------------------------------
  if (idx >= order.length) {
    return { applied: false, nextState: state };
  }

  const pickedKeys = new Set((nr.snakeDraftPicks || []).map((p) => p.doorKey));
  const isFree = (c: ChoiceOption) => !c.isOpened && !pickedKeys.has(c.key);
  let doorIdx = doorKey ? nr.choices.findIndex((c) => c.key === doorKey && isFree(c)) : -1;
  if (doorKey !== null && doorIdx === -1) {
    return { applied: false, nextState: state };
  }

  // Timeout auto-pick: guaranteed trap door (fallback to any unopened door)
  if (doorKey === null) {
    const trapPool = nr.choices
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => isFree(c) && !isPollMineTargetRank(c.rank ?? 0, subRound));
    const anyUnopened = nr.choices
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => isFree(c));
    const pool = trapPool.length > 0 ? trapPool : anyUnopened;
    if (pool.length > 0) {
      doorIdx = (pool.find(({ c }) => c.key === krampusDoor) ?? pool[Math.floor(Math.random() * pool.length)]).i;
    }
  }

  const door = doorIdx >= 0 ? nr.choices[doorIdx] : null;
  const rank = door?.rank ?? 0;
  const isSafe = Boolean(door && isPollMineTargetRank(rank, subRound));
  const isDouble = wantsDouble && doorKey !== null && canDoubleDoor(nr, teamId);
  if (isDouble) nr.doorDoublesUsed = [...(nr.doorDoublesUsed ?? []), teamId];
  const isElfDouble = takeElfDouble(nr, teamId);

  // Wait mode: note the pick, show nothing, and go to the next team. The Host reveals after the last one.
  if (isPollMineWaitMode(nr)) {
    nr.snakeDraftPicks = [
      ...(nr.snakeDraftPicks || []),
      { teamId, doorKey: door?.key || 'TIMEOUT', rank, isSafe, applied: false, bets, ...(isDouble ? { isDouble } : {}), ...(isElfDouble ? { isElfDouble } : {}) },
    ];
    nr.pollMineLastFeedback = null;
    nr.pollMineLastTurnOutcome = null;
    nr.pollMineActiveRevealDoorKey = null;
    // Elf Rain gives the turn back at once, so the team knows this door was a trap
    const goesAgain = !isSafe && hasElfPower(team, 'DOOR_AGAIN', 1);
    if (goesAgain) {
      spendElfPower(team, 'DOOR_AGAIN');
      nr.elfHint = { teamId, text: `ประตู ${door?.key ?? ''} เป็นกับดัก เปิดอีกบานได้เลย` };
    }
    const allPicked = !goesAgain && idx + 1 >= order.length;
    nr.pollMineTurnPhase = allPicked ? 'AWAITING_NEXT_TURN' : 'PICKING';
    nr.pollMinePendingQuestionEnd = allPicked;
    if (!allPicked && !goesAgain) nr.snakeDraftIndex = idx + 1;
    if (!allPicked) beginDoorTurn(nr, turnSec, (n) => isPollMineTargetRank(n, subRound));
    nr.isTimerRunning = !allPicked;
    nr.timerStartedAt = allPicked ? null : now;
    nr.timerEndAt = allPicked ? null : now + turnSec * 1000;
    nr.timerRemainingMs = allPicked ? 0 : turnSec * 1000;
    return { applied: true, nextState: next };
  }

  if (door) {
    nr.choices[doorIdx] = { ...door, isOpened: true, openedByTeamId: teamId };
    nr.lastOpenedDoorKey = door.key;
  }

  const before = { coins: team.coins, torches: team.shields };
  const score = scorePollMineDoor(team, isSafe, isDouble, isElfDouble);
  const change = { coins: team.coins - before.coins, torches: team.shields - before.torches };
  const betWinners = payDoorBets(next.teams, bets, isSafe);
  const isFalseLight = Boolean(door) && takeFalseLight(nr, isSafe);
  nr.snakeDraftPicks = [
    ...(nr.snakeDraftPicks || []),
    {
      teamId,
      doorKey: door?.key || 'TIMEOUT',
      rank,
      isSafe,
      applied: true,
      betWinners,
      ...change,
      ...(isDouble ? { isDouble } : {}),
    },
  ];

  const { deltaCoins, deltaTorches, revived } = score;
  const targetCount = nr.choices.filter(
    (c) => c.isOpened && isPollMineTargetRank(c.rank ?? 0, subRound)
  ).length;
  const nextIdx = idx + 1;
  const trapExhausted = applyTrapExhaustion(next, subRound);
  let elfHelp = score.elfHelp;
  if (!isSafe && !trapExhausted && hasElfPower(team, 'DOOR_AGAIN', 1)) {
    spendElfPower(team, 'DOOR_AGAIN');
    elfHelp = 'RAIN';
  }

  nr.pollMineLastFeedback = {
    teamId,
    doorKey: door?.key || null,
    isSafe,
    deltaCoins,
    deltaTorches,
    revived,
    message: `${isSafe
      ? `✅ ชิ เจอจนได้! ได้ ${deltaCoins} ฿ กับไฟ 1 ดวง`
      : revived
      ? `❌ ติดกับข้าแล้ว~ เสียไฟ ${-deltaTorches} ดวง ไฟหมดเลยต้องจ่าย 500 ฿ แลกไฟ 2 ดวง`
      : `❌ ติดกับข้าแล้ว~${deltaTorches ? ` เสียไฟ ${-deltaTorches} ดวง` : ''}`}${elfHelp ? ` ${ELF_DOOR_TEXT[elfHelp]}` : ''}`,
  };

  nr.pollMineLastTurnOutcome = {
    teamId,
    doorIndex: doorIdx,
    doorKey: door?.key ?? null,
    isCorrect: isSafe,
    coinDelta: deltaCoins,
    torchDelta: deltaTorches,
    revived,
    allTrapsTriggered: trapExhausted,
    ...(elfHelp ? { elfHelp } : {}),
    isTimeout: doorKey === null,
    ...(isDouble ? { isDouble } : {}),
    betWinners,
    isFalseLight,
    timestamp: now,
  };

  // Pause cleanly in AWAITING_NEXT_TURN — NEVER auto-advance without Admin's ▶ คิวทีมถัดไป
  const questionEnded =
    trapExhausted || targetCount >= 5 || (elfHelp !== 'RAIN' && nextIdx >= order.length);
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
  now: number = Date.now(),
  krampusDoor?: string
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
  const order = getTurnOrder(r);
  if (order.length === 0) {
    return { applied: false, nextState: state };
  }
  const idx = r.snakeDraftIndex ?? 0;
  const activeTid = order[idx];
  if (!activeTid) {
    return { applied: false, nextState: state };
  }
  return applyPollMinePick(state, activeTid, null, now, false, krampusDoor);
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
  const order = getTurnOrder(r);
  const idx = nr.snakeDraftIndex ?? 0;
  const turnSec = nr.durationSeconds || 90;

  nr.pollMineActiveRevealDoorKey = null;

  if (nr.pollMinePendingQuestionEnd) {
    revealPollMineDeferredPicks(next);
    nr.pollMinePendingQuestionEnd = false;
    nr.pollMineTurnPhase = 'QUESTION_REVEAL';
    nr.choices = nr.choices.map((c) => ({ ...c, isOpened: true }));
    nr.status = 'REVEALED';
    nr.isTimerRunning = false;
    nr.timerStartedAt = null;
    nr.timerEndAt = null;
    nr.timerRemainingMs = 0;
    nr.rewardsApplied = true;
    if (subRound === 'SUB3_POLARITY' && !nr.pollMineWinnerTeamIds?.length) {
      nr.pollMineWinnerTeamIds = getPollMineWinners(next);
    }
    return next;
  }

  if (nr.pollMineLastTurnOutcome?.elfHelp === 'RAIN') {
    // Same team again
  } else if (subRound === 'SUB3_POLARITY') {
    const eliminated = new Set<TeamId>(nr.pollMineEliminatedTeams || []);
    nr.snakeDraftIndex = findNextQ3TurnIndex(order, idx, eliminated) ?? idx;
  } else {
    nr.snakeDraftIndex = idx + 1;
  }

  const seconds = beginDoorTurn(nr, turnSec, (rank) =>
    subRound === 'SUB3_POLARITY' ? rank === nr.pollMineExpectedRank : isPollMineTargetRank(rank, subRound)
  );
  nr.pollMineTurnPhase = 'PICKING';
  nr.status = 'ACTIVE';
  nr.isTimerRunning = true;
  nr.timerStartedAt = now;
  nr.timerEndAt = now + seconds * 1000;
  nr.timerRemainingMs = seconds * 1000;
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
    title: round.title || existingPreset?.title || getRoom1Label(1),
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
