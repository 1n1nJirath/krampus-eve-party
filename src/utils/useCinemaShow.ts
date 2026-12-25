import type { RoundConfig } from '../types/game';
import { getCinemaShow } from '../logic/cinemaShow';
import { useBeats } from './useBeats';
import { useMsIntoShow } from './useMsIntoShow';

/** True while the big screen tells an answer of room 2, until every gang has its money. */
export function useCinemaShow(round: RoundConfig): boolean {
  const show = getCinemaShow(round);
  const key = show?.key ?? null;
  return useBeats(key, show ? [show.resultMs] : [], useMsIntoShow(round, key)) === 0;
}
