import type { RoundConfig } from '../types/game';
import { getDareShow } from '../logic/dareShow';
import { useBeats } from './useBeats';

/** True while the big screen opens the ballots or spins the wheel, until the gangs' fate shows. */
export function useDareShow(round: RoundConfig): boolean {
  const show = getDareShow(round);
  return useBeats(show?.key ?? null, show ? [show.resultMs] : []) === 0;
}
