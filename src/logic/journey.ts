import type { GameStage, KrampusGameState } from '../types/game';
import { ROOM_NAMES, STAIRS } from './stageNames';

/** Places on Krampus's map, in the order they are visited. The gangs set out from the mansion. */
export const JOURNEY_STAGES = ['POLL_MINE', 'TIMEJINX', 'QUIXORT', 'TRIVIA_MURDER'] as const;
export type JourneyStage = (typeof JOURNEY_STAGES)[number];

export const PLACES: Record<JourneyStage, { name: string; taunt: string }> = {
  POLL_MINE: { name: ROOM_NAMES[1], taunt: 'หลังประตูมีอะไร ลองเปิดดูสิ~' },
  TIMEJINX: { name: ROOM_NAMES[2], taunt: 'จำได้ไหมว่าเรื่องนี้เกิดปีไหน?' },
  QUIXORT: { name: ROOM_NAMES[3], taunt: 'เรียงของเล่นให้ถูกล่ะ~' },
  TRIVIA_MURDER: { name: STAIRS, taunt: 'ปีนให้ไว ข้าตามมาติดๆ~' },
};

/** The ride, in ms from the start. The `journey-*.mp3` sounds have the same beats. */
export const LINE_FROM_MS = 600;
export const LINE_TO_MS = 3500;
/** The place's painting fills the screen, with its name */
export const ARRIVE_MS = 4500;
export const JOURNEY_MS = 6200;

export interface Journey {
  /** Stops on the road: 0 is the mansion, 1 to 4 the places */
  from: number;
  to: number;
}

export const stopOf = (stage: GameStage): number =>
  JOURNEY_STAGES.indexOf(stage as JourneyStage) + 1;

/** Where the red line ends: at the furthest place the gangs have been to, even if they left it early. */
export function getCurrentStop(clearedStages: GameStage[] = [], mapStop = 0): number {
  return Math.max(0, mapStop, ...clearedStages.map(stopOf));
}

/** Remembers which place the gangs come from, so that the next ride goes on from there. */
export function trackMapStop(prev: KrampusGameState, next: KrampusGameState): KrampusGameState {
  const left = stopOf(prev.round.gameStage);
  return left > 0 && next.round.gameStage !== prev.round.gameStage && next.round.gameStage !== 'LOBBY'
    ? { ...next, mapStop: left }
    : next;
}

/** The next place to play, or null when all are done. */
export function getNextPlace(clearedStages: GameStage[] = []): JourneyStage | null {
  return JOURNEY_STAGES.find((stage) => !clearedStages.includes(stage)) ?? null;
}

/** The ride between two moments of the game: only from the map to a place. */
export function getJourney(
  before: GameStage,
  after: GameStage,
  clearedStages: GameStage[] = [],
  mapStop = 0
): Journey | null {
  const to = stopOf(after);
  if (before !== 'WORLD_MAP' || to === 0) return null;
  // Places that the GM skips are not visited on the way
  return { from: Math.max(getCurrentStop(clearedStages, mapStop), to - 1), to };
}
