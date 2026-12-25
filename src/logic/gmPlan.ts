import { CHRONO_GACHA_EFFECTS, isBrutalEventEligible } from './chronoLogic';
import { getAutoMatchedMinigamePool } from './game4';
import {
  ChronoBrutalEventId,
  ChronoGachaEffectId,
  ChronoSpinSpeed,
  DoorRevealMode,
  KrampusGameState,
  LastManMinigameId,
  PlayerActionEvent,
  RoundConfig,
  TeamId,
} from '../types/game';

/**
 * What the GM decided ahead of time. It stays in the GM computer's own storage and never goes into
 * the game state, so neither the projector nor a phone can receive it.
 */
export interface GmPlan {
  /** How the 2.2 wheel misbehaves, see `getWheelKey`. The prize itself is always random. */
  wheelStyle: Partial<Record<string, ChronoGachaEffectId>>;
  spinSpeed?: ChronoSpinSpeed;
  /** By question, see `getPlanKey` */
  events: Partial<Record<string, ChronoBrutalEventId>>;
  seconds: Partial<Record<string, number>>;
  doorReveal: Partial<Record<string, DoorRevealMode>>;
  /** By gallows round, 1 to 5 */
  minigames: Partial<Record<number, LastManMinigameId>>;
  /** YouTube links, by the keys of `getMusicKey` */
  music: Partial<Record<string, string>>;
}

export const EMPTY_GM_PLAN: GmPlan = {
  wheelStyle: {},
  events: {},
  seconds: {},
  doorReveal: {},
  minigames: {},
  music: {},
};

/** `seconds` key for sorting in room 3, which has one length for all four rounds. */
export const TOYS_PLAN_KEY = 'toys';

const STORAGE_KEY = 'krampus_gm_plan_v1';

/** Rehearsal questions share the plan of the real question in the same place. */
export function getPlanKey(presetId: string | undefined): string {
  return (presetId ?? '').replace(/^demo-/, '');
}

/** One gang's turn at the wheel of one question. */
export function getWheelKey(presetId: string | undefined, tid: TeamId): string {
  return `${getPlanKey(presetId)}:${tid}`;
}

let cached: GmPlan | null = null;
const listeners = new Set<() => void>();

export function getGmPlan(): GmPlan {
  if (cached) return cached;
  let stored: Partial<GmPlan> = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch {
    // Unreadable or blocked storage: start from an empty plan
  }
  cached = { ...EMPTY_GM_PLAN, ...stored };
  return cached;
}

export function setGmPlan(next: GmPlan): void {
  cached = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the plan still works until this page is reloaded
  }
  listeners.forEach((listener) => listener());
}

export function subscribeGmPlan(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Returns `map` with `key` set, or without it when `value` is undefined. */
export function withPlanValue<T extends object, K extends keyof T>(
  map: T,
  key: K,
  value: T[K] | undefined
): T {
  const next = { ...map };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

export function countPlanned(plan: GmPlan): number {
  return (
    [plan.wheelStyle, plan.events, plan.seconds, plan.doorReveal, plan.minigames, plan.music].reduce(
      (sum, map) => sum + Object.keys(map).length,
      0
    ) + (plan.spinSpeed ? 1 : 0)
  );
}

/** Adds the planned wheel style to a spin, whoever pressed it: GM, projector or the gang's phone. */
export function withPlannedWheelStyle(
  event: PlayerActionEvent,
  presetId: string | undefined,
  plan: GmPlan
): PlayerActionEvent {
  const style =
    event.type === 'SPIN_WHEEL' ? plan.wheelStyle[getWheelKey(presetId, event.teamId)] : undefined;
  if (!style || !CHRONO_GACHA_EFFECTS.some((e) => e.id === style)) return event;
  return { ...event, payload: { ...event.payload, forcedEffect: style } };
}

/** The planned event for this question, or undefined to draw one, also when no gang would feel it. */
export function getPlannedEvent(
  state: KrampusGameState,
  plan: GmPlan
): ChronoBrutalEventId | undefined {
  const event = plan.events[getPlanKey(state.round.presetId)];
  if (!event || state.round.chronoUsedEvents?.includes(event)) return undefined;
  return isBrutalEventEligible(state, event) ? event : undefined;
}

/** Whether `game` can be played with this many gangs on the floor and has not been played yet. */
export function canPlayMinigame(
  game: LastManMinigameId,
  floorCount: number,
  used: LastManMinigameId[]
): boolean {
  if (used.includes(game) || floorCount <= 0) return false;
  const pool = getAutoMatchedMinigamePool(floorCount);
  // Same order as the automatic pick: other minigames open up only once the fitting ones are gone
  if (pool.some((id) => !used.includes(id))) return pool.includes(game);
  return game !== 'SPLIT_OR_STEAL' || floorCount >= 2;
}

export const MINIGAME_IDS: LastManMinigameId[] = [
  'DEATH_DICE',
  'POISONED_WINE',
  'AMIDAKUJI',
  'DARE_VOTE',
  'SPLIT_OR_STEAL',
];

/** Swaps the automatically picked minigame for the planned one, if it can be played now. */
export function applyPlannedMinigame(state: KrampusGameState, plan: GmPlan): KrampusGameState {
  const lms = state.round.lastMan;
  const game = lms ? plan.minigames[lms.part1Round] : undefined;
  if (!lms?.activeMinigame || !game) return state;
  const floorCount = Object.values(lms.teamStates).filter(
    (t) => t.inKillingFloor && !t.isGhost
  ).length;
  if (!canPlayMinigame(game, floorCount, lms.usedMinigames ?? [])) return state;
  return {
    ...state,
    round: { ...state.round, lastMan: { ...lms, activeMinigame: game } },
  };
}

/** Changes when the plan has a new moment to be applied to. */
export function getPlanMoment(round: RoundConfig): string {
  return [round.id, round.presetId, round.chronoPhase, round.toyFactory?.roundIndex].join('|');
}

/** Settings the plan puts on a question that has not started yet, or null when nothing changes. */
export function getPlannedRoundPatch(
  round: RoundConfig,
  plan: GmPlan
): Partial<RoundConfig> | null {
  if (round.status !== 'IDLE') return null;
  const patch: Partial<RoundConfig> = {};
  const key = getPlanKey(round.presetId);

  if (round.gameStage === 'POLL_MINE' || round.gameStage === 'TIMEJINX') {
    const isOwnClock = round.gameStage === 'POLL_MINE' || round.chronoPhase === 'YEAR_GUESS';
    const seconds = plan.seconds[key];
    if (isOwnClock && seconds && seconds !== round.durationSeconds) {
      patch.durationSeconds = seconds;
      patch.timerRemainingMs = seconds * 1000;
    }
  }
  if (round.gameStage === 'POLL_MINE') {
    const mode = plan.doorReveal[key];
    if (mode && mode !== round.doorRevealMode && !round.snakeDraftPicks?.length) {
      patch.doorRevealMode = mode;
    }
  }
  if (
    round.gameStage === 'TIMEJINX' &&
    plan.spinSpeed &&
    plan.spinSpeed !== round.chronoSpinSpeed
  ) {
    patch.chronoSpinSpeed = plan.spinSpeed;
  }
  const sorting = plan.seconds[TOYS_PLAN_KEY];
  if (round.toyFactory && sorting && sorting !== round.toyFactory.sortingDurationSec) {
    patch.toyFactory = { ...round.toyFactory, sortingDurationSec: sorting };
  }
  return Object.keys(patch).length > 0 ? patch : null;
}
