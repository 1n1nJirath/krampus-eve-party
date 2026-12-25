import type { LastManStandingState, RoundConfig, TeamId } from '../types/game';
import {
  AMIDAKUJI_LANES,
  getAmidakujiX,
  getAmidakujiY,
  traceRope,
  type AmidakujiTraceResult,
  type AmidakujiWaypoint,
} from './amidakuji';
import { getDareShow } from './dareShow';

/*
 * What the big screen plays in the killing floor before a result may show anywhere else. All times
 * are in ms from the moment the GM reveals it.
 */

// ---------- Answer to the question ----------

/** How Krampus gets rid of the wrong choices: another way in every round. */
export type AnswerTrick = 'blow' | 'chains' | 'axe' | 'fire' | 'mallet';
const ANSWER_TRICKS: AnswerTrick[] = ['blow', 'chains', 'axe', 'fire', 'mallet'];

const FIRST_TURN_MS = 1300;
/** From one choice to the next, and how long Krampus winds up before he strikes. */
const TURN_MS: Record<AnswerTrick, { every: number; windUp: number }> = {
  blow: { every: 2500, windUp: 1150 },
  chains: { every: 2600, windUp: 1200 },
  axe: { every: 2300, windUp: 1000 },
  fire: { every: 2700, windUp: 950 },
  mallet: { every: 2300, windUp: 1050 },
};
const BEFORE_RIGHT_MS = 700;
/** The right choice shines alone before the gangs' fate shows. */
const BEFORE_FATE_MS = 1900;

export interface AnswerTurn {
  key: string;
  /** Krampus turns to this choice. */
  atMs: number;
  /** It is hit. */
  hitMs: number;
  /** He only pretends, and lets it live. */
  isFeint: boolean;
}

export interface AnswerShow {
  key: string;
  trick: AnswerTrick;
  turns: AnswerTurn[];
  rightMs: number;
  resultMs: number;
}

/** The same order on every screen, and another one for every question. */
function shuffleBySeed(keys: string[], seed: string): string[] {
  const weigh = (key: string) => {
    let hash = 2166136261;
    for (const char of seed + key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    // The last letters alone would hardly change the order
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    return (hash ^ (hash >>> 13)) >>> 0;
  };
  return [...keys].sort((a, b) => weigh(a) - weigh(b));
}

export function getAnswerShow(round: RoundConfig): AnswerShow | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || lms?.phase !== 'PART1_TRIVIA_REVEAL') return null;
  const choices = (round.choices ?? []).slice(0, round.choiceCount || undefined);
  const isRight = (key: string) =>
    Boolean(round.correctChoices?.includes(key) || choices.find((c) => c.key === key)?.isCorrect);
  const right = choices.find((c) => isRight(c.key));
  if (!right || choices.length < 2) return null;

  const trick = ANSWER_TRICKS[(Math.max(1, lms.part1Round) - 1) % ANSWER_TRICKS.length];
  const { every, windUp } = TURN_MS[trick];
  const order = shuffleBySeed(
    choices.filter((c) => !isRight(c.key)).map((c) => c.key),
    `${lms.part1Round}${right.key}${right.label}`
  ).map((key) => ({ key, isFeint: false }));
  // In the last round the mallet hangs over the right one first
  if (trick === 'mallet') order.splice(-1, 0, { key: right.key, isFeint: true });

  const turns = order.map((turn, i) => {
    const atMs = FIRST_TURN_MS + i * every;
    return { ...turn, atMs, hitMs: atMs + windUp };
  });
  const rightMs = FIRST_TURN_MS + turns.length * every + BEFORE_RIGHT_MS;
  return {
    key: `answer-${lms.part1Round}`,
    trick,
    turns,
    rightMs,
    resultMs: rightMs + BEFORE_FATE_MS,
  };
}

// ---------- Death dice ----------

/** How long a die tumbles before it shows its face; `dice-roll.mp3` is made for it. */
export const DICE_ROLL_MS = 2800;

export const DICE_SCRIPT = {
  teamsRoll: 0,
  teamsLanded: DICE_ROLL_MS,
  bloodRolls: 4100,
  bloodLanded: 4100 + DICE_ROLL_MS,
  illusionRolls: 7700,
  illusionLanded: 7700 + DICE_ROLL_MS,
  illusionResolves: 11900,
  total: 12900,
  votes: 13800,
  verdict: 15500,
} as const;

// ---------- Poisoned wine ----------

const WINE_FIRST_MS = 1500;
const WINE_TURN_MS = 3000;
/** The cup is at their lips for this long before it tells. */
export const WINE_SIP_MS = 1700;

export interface WineShow {
  key: string;
  /** Cups that somebody drinks from, in the order they are drunk. */
  cups: Array<{ cup: number; drinkMs: number; tellMs: number }>;
  /** The cups nobody took show what was in them. */
  restMs: number;
  resultMs: number;
}

function getWineShow(lms: LastManStandingState): WineShow {
  const taken = [1, 2, 3, 4].filter((cup) => Object.values(lms.chalicePicks ?? {}).includes(cup));
  const cups = taken.map((cup, i) => {
    const drinkMs = WINE_FIRST_MS + i * WINE_TURN_MS;
    return { cup, drinkMs, tellMs: drinkMs + WINE_SIP_MS };
  });
  const restMs = WINE_FIRST_MS + cups.length * WINE_TURN_MS;
  return { key: `wine-${lms.part1Round}`, cups, restMs, resultMs: restMs + 500 };
}

// ---------- Split or steal ----------

const SPLIT_FIRST_MS = 1500;
const SPLIT_TURN_MS = 2300;

export interface SplitShow {
  key: string;
  /** Whoever steals opens their hand last. */
  hands: Array<{ teamId: TeamId; openMs: number }>;
  /** The pot is shared out, grabbed, or blows up. */
  potMs: number;
  resultMs: number;
}

function getSplitShow(lms: LastManStandingState): SplitShow {
  const picks = Object.entries(lms.splitStealPicks ?? {}) as Array<[TeamId, string | undefined]>;
  const hands = [
    ...picks.filter(([, pick]) => pick === 'SPLIT'),
    ...picks.filter(([, pick]) => pick === 'STEAL'),
  ].map(([teamId], i) => ({ teamId, openMs: SPLIT_FIRST_MS + i * SPLIT_TURN_MS }));
  const potMs = SPLIT_FIRST_MS + hands.length * SPLIT_TURN_MS;
  return { key: `split-${lms.part1Round}`, hands, potMs, resultMs: potMs + 1500 };
}

// ---------- Ghost ladder ----------

const LADDER_START_MS = 1500;
/** Length of the board in ropes-apart units, so turns take as long as they look. */
const LADDER_LENGTH = 14;
const LADDER_MS_PER_UNIT = 480;
const LADDER_HOLE_MS = 650;
/** Krampus gloats so long over a hole that leads back. */
const LADDER_SETBACK_MS = 2000;
/** The longest walk, by how many ropes are walked one after the other. */
const LADDER_MAX_WALK_MS = [20_000, 16_000, 13_000, 12_000];
/** What waited at the end sinks in before the next rope is walked. */
const LADDER_PAUSE_MS = 1700;
/** From one foot to the next. */
const LADDER_STEP_MS = 270;

export interface LadderStop extends AmidakujiWaypoint {
  /** Reached at this time. */
  atMs: number;
}

export interface LadderRunner extends Omit<AmidakujiTraceResult, 'waypoints'> {
  teamId: TeamId;
  stops: LadderStop[];
}

export interface LadderShow {
  key: string;
  runners: LadderRunner[];
  resultMs: number;
}

/** When a runner reaches every turn of its path. */
export function timeLadderPath(waypoints: AmidakujiWaypoint[], startMs: number, pace = 1): LadderStop[] {
  let atMs = startMs;
  return waypoints.map((point, i) => {
    const from = waypoints[i - 1];
    if (from && point.isJump) atMs += LADDER_HOLE_MS * pace;
    else if (from) {
      const along = Math.abs(getAmidakujiX(point.row) - getAmidakujiX(from.row)) * LADDER_LENGTH;
      const across = Math.abs(getAmidakujiY(point.lane) - getAmidakujiY(from.lane)) * AMIDAKUJI_LANES;
      atMs += Math.hypot(along, across) * LADDER_MS_PER_UNIT * pace;
    }
    return { ...point, atMs };
  });
}

/** One rope at a time, from the first to the last. */
function getLadderShow(lms: LastManStandingState): LadderShow | null {
  const board = lms.amidakuji;
  if (!board) return null;
  const picks = Object.entries(board.lanePicks ?? {}) as Array<[TeamId, number | undefined]>;
  const walks = picks
    .flatMap(([teamId, lane]) =>
      lane ? [{ teamId, path: traceRope(lane, board) }] : []
    )
    .sort((a, b) => a.path.startLane - b.path.startLane);
  const lastStop = (stops: LadderStop[]) => stops[stops.length - 1].atMs;
  const longest = Math.max(1, ...walks.map(({ path }) => lastStop(timeLadderPath(path.waypoints, 0))));
  const maxWalk = LADDER_MAX_WALK_MS[Math.min(walks.length, LADDER_MAX_WALK_MS.length) - 1] ?? 0;
  const pace = Math.min(1, maxWalk / longest);

  let startMs = LADDER_START_MS;
  const runners = walks.map(({ teamId, path: { waypoints, ...path } }) => {
    const stops = timeLadderPath(waypoints, startMs, pace);
    startMs = lastStop(stops) + LADDER_PAUSE_MS;
    return { ...path, teamId, stops };
  });
  return {
    key: `ladder-${lms.part1Round}`,
    runners,
    resultMs: Math.max(LADDER_START_MS, ...runners.map(({ stops }) => lastStop(stops))) + 900,
  };
}

export interface LadderStep {
  atMs: number;
  /** What the foot lands on. */
  on: 'rope' | 'bridge' | 'chain';
}

/** Every footstep of a walk; there are none inside a hole. */
export function getLadderSteps(stops: LadderStop[]): LadderStep[] {
  const steps: LadderStep[] = [];
  let nextMs = stops[0].atMs;
  stops.slice(1).forEach((to, i) => {
    const from = stops[i];
    if (to.isJump) {
      nextMs = to.atMs;
      return;
    }
    const isAcross = to.row === from.row;
    const on = !isAcross ? 'rope' : Math.abs(to.lane - from.lane) > 1 ? 'chain' : 'bridge';
    // The first foot on something new is always heard
    if (isAcross) nextMs = from.atMs;
    for (; nextMs < to.atMs; nextMs += LADDER_STEP_MS) steps.push({ atMs: nextMs, on });
  });
  return steps;
}

/** Whether a hole has just thrown a runner back to an earlier place. */
export const isThrownBack = (stops: LadderStop[], ms: number): boolean =>
  stops.some(
    (to, i) => to.isJump && to.row < stops[i - 1].row && ms >= to.atMs && ms < to.atMs + LADDER_SETBACK_MS
  );

/** Between which two turns of its path a runner is at `ms`, and how far along, 0 to 1. */
export function getLadderLeg(
  stops: LadderStop[],
  ms: number
): { from: LadderStop; to: LadderStop; t: number } {
  const next = stops.findIndex((stop) => stop.atMs > ms);
  if (next === 0) return { from: stops[0], to: stops[0], t: 0 };
  const to = stops[next === -1 ? stops.length - 1 : next];
  const from = stops[next === -1 ? stops.length - 2 : next - 1];
  return { from, to, t: Math.min(1, (ms - from.atMs) / (to.atMs - from.atMs)) };
}

// ---------- Bargain before the ghost ladder ----------

export interface BargainShow {
  key: string;
  /** BRIBE: the money is taken. BEG: what each gang asked for and was offered, by turns. */
  openMs: number[];
  /** The chains tighten. */
  pullMs: number;
  resultMs: number;
}

export function getBargainShow(round: RoundConfig): BargainShow | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || lms?.phase !== 'PART1_BARGAIN') return null;
  if (lms.bargain?.step !== 'DONE') return null;
  const { kind, fallen } = lms.bargain;
  const key = `bargain-${lms.part1Round}`;
  if (kind === 'BRIBE') return { key, openMs: [1700], pullMs: 4200, resultMs: 5400 };
  if (kind === 'DRAG') return { key, openMs: [], pullMs: 1700, resultMs: 2900 };
  const openMs = fallen.flatMap((_, i) => [1200 + i * 3000, 2700 + i * 3000]);
  const pullMs = openMs[openMs.length - 1] + 1600;
  return { key, openMs, pullMs, resultMs: pullMs + 1100 };
}

// ---------- All of them ----------

const isResultOf = (round: RoundConfig, minigame: LastManStandingState['activeMinigame']) =>
  round.gameStage === 'TRIVIA_MURDER' &&
  round.lastMan?.phase === 'PART1_MINIGAME_REVEAL' &&
  round.lastMan.activeMinigame === minigame;

export const getRoundWineShow = (round: RoundConfig): WineShow | null =>
  isResultOf(round, 'POISONED_WINE') ? getWineShow(round.lastMan!) : null;
export const getRoundSplitShow = (round: RoundConfig): SplitShow | null =>
  isResultOf(round, 'SPLIT_OR_STEAL') ? getSplitShow(round.lastMan!) : null;
export const getRoundLadderShow = (round: RoundConfig): LadderShow | null =>
  isResultOf(round, 'AMIDAKUJI') ? getLadderShow(round.lastMan!) : null;

/** The show for the answer or the minigame that was just revealed, and when its result is out. */
export function getGallowsShow(round: RoundConfig): { key: string; resultMs: number } | null {
  if (isResultOf(round, 'DEATH_DICE')) {
    return {
      key: `dice-${round.lastMan!.krampusRollStartedAt ?? round.lastMan!.part1Round}`,
      resultMs: DICE_SCRIPT.verdict,
    };
  }
  return (
    getAnswerShow(round) ??
    getBargainShow(round) ??
    getDareShow(round) ??
    getRoundWineShow(round) ??
    getRoundSplitShow(round) ??
    getRoundLadderShow(round)
  );
}
