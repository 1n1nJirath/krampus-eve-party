import type { RoundConfig } from '../types/game';
import { getCinemaShow } from '../logic/cinemaShow';
import { useBeats } from './useBeats';

/** True while the big screen tells an answer of room 2, until every gang has its money. */
export function useCinemaShow(round: RoundConfig): boolean {
  const show = getCinemaShow(round);
  return useBeats(show?.key ?? null, show ? [show.resultMs] : []) === 0;
}
