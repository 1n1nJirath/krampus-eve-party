import type { RoundConfig } from '../types/game';
import { getGallowsShow } from '../logic/gallowsShow';
import { useBeats } from './useBeats';

/** True while the big screen plays the answer or a minigame, until the gangs' fate shows. */
export function useGallowsShow(round: RoundConfig): boolean {
  const show = getGallowsShow(round);
  return useBeats(show?.key ?? null, show ? [show.resultMs] : []) === 0;
}
