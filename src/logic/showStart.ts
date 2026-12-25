import type { KrampusGameState, RoundConfig } from '../types/game';
import { getCinemaShow } from './cinemaShow';
import { getGallowsShow } from './gallowsShow';
import { getStairsShowKey } from './stairsShow';

/** Up to here a page simply got the news a little late, so it plays the show from the start. */
const LATE_MS = 2500;

/** Changes with every result that the big screen tells bit by bit. */
export const getShowKey = (round: RoundConfig): string | null =>
  getCinemaShow(round)?.key ?? getGallowsShow(round)?.key ?? getStairsShowKey(round);

/** The host notes when the big screen started to tell a result, for phones that open in the middle of it. */
export function trackShowStart(
  prev: KrampusGameState,
  next: KrampusGameState,
  now: number
): KrampusGameState {
  const key = getShowKey(next.round);
  if (key === getShowKey(prev.round)) return next;
  return { ...next, round: { ...next.round, showStart: key === null ? null : { key, at: now } } };
}

/** How far into its show a page is that sees it for the first time, or null when nobody noted it. */
export function getMsIntoShow(
  showStart: RoundConfig['showStart'],
  key: string | null,
  now: number
): number | null {
  if (key === null || showStart?.key !== key) return null;
  const ms = now - showStart.at;
  return ms < LATE_MS ? 0 : ms;
}
