import { KrampusGameState, PlayerActionEvent, RoundConfig, TeamId } from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getElfGame, hasElfPower, spendElfPower } from './elfPowers';

export const EXTRA_TIME_PRICE = 300;
export const EXTRA_TIME_SECONDS = 15;
/** The rule as the phones and the big screen tell it. */
export const EXTRA_TIME_RULE = `หมดเวลาแล้วยังซื้อเพิ่มได้ ${EXTRA_TIME_SECONDS} วิ จ่ายข้า ${EXTRA_TIME_PRICE} ฿ แก๊งที่กดก่อนได้ไปแก๊งเดียว`;
export const EXTRA_TIME_WINDOW_MS = 15_000;
/** A purchase tapped in the last instant still has to travel to the Host. */
const EXTRA_TIME_LATENCY_GRACE_MS = 1_000;

/** Elf Rain's team gets its first purchases in each game for free. */
export function getExtraTimePrice(state: KrampusGameState, teamId: TeamId): number {
  return hasElfPower(state.teams[teamId], 'FREE_TIME', getElfGame(state.round)) ? 0 : EXTRA_TIME_PRICE;
}

export type ExtraTimeBlock =
  | 'EXTRA_TIME_CLOSED'
  | 'EXTRA_TIME_TAKEN'
  | 'EXTRA_TIME_NOT_FOR_TEAM'
  | 'EXTRA_TIME_NOT_ENOUGH_COINS';

/** Answers that only the buying team may still send while its extra time runs. */
const ANSWER_ACTIONS = new Set<PlayerActionEvent['type']>([
  'SUBMIT_ANSWER',
  'CLAIM_CHRONO_YEAR',
  'TOY_SABOTEUR_SORT',
]);

/** Prank teams can't cut the lights during time that another team paid for. */
const isTeamAction = (type: PlayerActionEvent['type']) =>
  ANSWER_ACTIONS.has(type) || type === 'TOY_BLACKOUT';

/** Year guessing (Game 2), card sorting (Game 3) and the Part 1 questions (Game 4). */
export function isExtraTimePhase(round: RoundConfig): boolean {
  switch (round.gameStage) {
    case 'TIMEJINX':
      // Nobody buys time to sit down on a real chair
      if (round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') return false;
      return (
        round.chronoSubRound !== 'CHRONO_SUB2_TRAP' ||
        (round.chronoPhase || 'YEAR_GUESS') === 'YEAR_GUESS'
      );
    case 'QUIXORT':
      return round.toyFactory?.phase === 'ACTION';
    case 'TRIVIA_MURDER':
      return round.lastMan?.phase === 'PART1_TRIVIA';
    default:
      return false;
  }
}

/** Identifies one question, because some games keep the same round id across several of them. */
function getQuestionKey(round: RoundConfig): string {
  return [
    round.id,
    round.presetId,
    round.chronoSubRound,
    round.toyFactory?.roundIndex,
    round.lastMan?.part1Round,
  ].join('|');
}

function withoutExtraTime(state: KrampusGameState): KrampusGameState {
  if (!('extraTime' in state.round)) return state;
  const round = { ...state.round };
  delete round.extraTime;
  return { ...state, round };
}

/**
 * Host-side bookkeeping on every state change: opens the buying window when a question's clock
 * runs out, and forgets it once the answer is revealed or another question starts.
 */
export function trackExtraTimeWindow(
  prev: KrampusGameState,
  next: KrampusGameState,
  now: number
): KrampusGameState {
  const { round } = next;
  if (!isExtraTimePhase(round)) return withoutExtraTime(next);
  const key = getQuestionKey(round);
  const current = round.extraTime?.questionKey === key ? round.extraTime : null;

  if (round.status === 'ACTIVE') return current?.teamId ? next : withoutExtraTime(next);
  if (round.status !== 'LOCKED') return withoutExtraTime(next);
  if (current) return next;

  const clockJustRanOut =
    prev.round.status === 'ACTIVE' &&
    isExtraTimePhase(prev.round) &&
    getQuestionKey(prev.round) === key &&
    Boolean(prev.round.timerStartedAt || prev.round.timerEndAt) &&
    !round.timerRemainingMs;
  if (!clockJustRanOut) return withoutExtraTime(next);
  return {
    ...next,
    round: { ...round, extraTime: { questionKey: key, openedAt: now, teamId: null } },
  };
}

/** Milliseconds left to buy, or 0 when the window is closed or somebody has bought already. */
export function getExtraTimeWindowMs(round: RoundConfig, now: number): number {
  const extra = round.extraTime;
  if (!extra || extra.teamId || round.status !== 'LOCKED' || !isExtraTimePhase(round)) return 0;
  return Math.min(EXTRA_TIME_WINDOW_MS, Math.max(0, extra.openedAt + EXTRA_TIME_WINDOW_MS - now));
}

/** The team whose bought time is running right now. */
export function getExtraTimeRunningTeam(round: RoundConfig): TeamId | null {
  return round.status === 'ACTIVE' && isExtraTimePhase(round)
    ? round.extraTime?.teamId ?? null
    : null;
}

/** Whether the team still has something to answer in this question. */
function canStillAnswer(state: KrampusGameState, teamId: TeamId): boolean {
  const { round } = state;
  if (!getActiveTeamIds(state.teams).includes(teamId)) return false;
  if (round.gameStage === 'QUIXORT') {
    const tf = round.toyFactory;
    const pair = tf?.pairings[tf.roundIndex - 1];
    if (!tf || !pair || teamId === pair.holdingTeamId) return false;
    return !tf.saboteurSubmissions?.[teamId];
  }
  if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan?.teamStates?.[teamId]?.isGhost) {
    return false;
  }
  const submission = state.submissions?.[teamId];
  return !submission || Boolean(submission.isAutoTimeout);
}

/** Why the team can't buy extra time now, or null when it can. */
export function getExtraTimeBlock(
  state: KrampusGameState,
  teamId: TeamId,
  now: number
): ExtraTimeBlock | null {
  if (state.round.extraTime?.teamId) return 'EXTRA_TIME_TAKEN';
  if (getExtraTimeWindowMs(state.round, now) <= 0) return 'EXTRA_TIME_CLOSED';
  if (!canStillAnswer(state, teamId)) return 'EXTRA_TIME_NOT_FOR_TEAM';
  if (state.teams[teamId].coins < getExtraTimePrice(state, teamId)) return 'EXTRA_TIME_NOT_ENOUGH_COINS';
  return null;
}

/** Charges the team and restarts the clock for it alone. Mutates `next`. */
export function applyBuyExtraTime(
  next: KrampusGameState,
  teamId: TeamId,
  now: number
): ExtraTimeBlock | null {
  const block = getExtraTimeBlock(next, teamId, now - EXTRA_TIME_LATENCY_GRACE_MS);
  if (block) return block;
  const { round } = next;
  const extra = round.extraTime!;
  const price = getExtraTimePrice(next, teamId);
  next.teams[teamId].coins -= price;
  if (price === 0) spendElfPower(next.teams[teamId], 'FREE_TIME');
  round.extraTime = { ...extra, teamId, ...(price === 0 ? { isFree: true } : {}) };
  round.status = 'ACTIVE';
  round.isTimerRunning = true;
  // Counts from the original start, so a late answer never wins a fastest-answer bonus.
  round.timerStartedAt = extra.openedAt - (round.durationSeconds || 0) * 1000;
  round.timerEndAt = now + EXTRA_TIME_SECONDS * 1000;
  round.timerRemainingMs = EXTRA_TIME_SECONDS * 1000;
  return null;
}

/** True when another team's bought time is running, so this team's answer must be refused. */
export function isAnswerBlockedByExtraTime(
  round: RoundConfig,
  type: PlayerActionEvent['type'],
  teamId: TeamId
): boolean {
  const buyer = getExtraTimeRunningTeam(round);
  return Boolean(buyer && buyer !== teamId && isTeamAction(type));
}

/** Nobody else can answer, so the clock stops as soon as the buying team has. Mutates `next`. */
export function endExtraTimeAfterAnswer(
  next: KrampusGameState,
  type: PlayerActionEvent['type'],
  teamId: TeamId
): void {
  const { round } = next;
  if (getExtraTimeRunningTeam(round) !== teamId || !ANSWER_ACTIONS.has(type)) return;
  round.status = 'LOCKED';
  round.isTimerRunning = false;
  round.timerStartedAt = null;
  round.timerEndAt = null;
  round.timerRemainingMs = 0;
}

/** The round as one team's phone should treat it: still locked while another team's time runs. */
export function getRoundForTeam(round: RoundConfig, teamId: TeamId | null): RoundConfig {
  const buyer = getExtraTimeRunningTeam(round);
  if (!buyer || buyer === teamId) return round;
  return {
    ...round,
    status: 'LOCKED',
    isTimerRunning: false,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: 0,
  };
}
