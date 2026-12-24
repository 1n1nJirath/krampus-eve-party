import type { KrampusGameState, RoundConfig, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';

/** One turn at the door, in ms from the press. `mansion-knock.mp3` has its three raps at the same times. */
export const KNOCK_RAPS_MS = [450, 720, 990];
export const KNOCK_MS = 1700;
/** From the last gang's press until the door comes open a little, with `mansion-ajar.mp3`. */
export const DOOR_AJAR_MS = 1900;

export function isAtMansionDoor(round: RoundConfig): boolean {
  return round.gameStage === 'WORLD_MAP' && round.introStep === 'MANSION';
}

export function getKnocks(round: RoundConfig, tid: TeamId): number {
  return round.doorKnocks?.[tid] ?? 0;
}

export function haveAllKnocked(round: RoundConfig): boolean {
  return TEAM_ORDER.every((tid) => getKnocks(round, tid) > 0);
}

/** Counts one gang's knock. Changes `state`; false when nobody is standing at the door. */
export function knockMansionDoor(state: KrampusGameState, tid: TeamId): boolean {
  if (!isAtMansionDoor(state.round)) return false;
  state.round.doorKnocks = { ...state.round.doorKnocks, [tid]: getKnocks(state.round, tid) + 1 };
  return true;
}
