import type { RoundConfig, TeamId } from '../types/game';
import { getGallowsShow } from '../logic/gallowsShow';
import { useBeats } from './useBeats';
import { useMsIntoShow } from './useMsIntoShow';

/** True while the big screen plays the answer, a minigame or the tax, until the (gang's) fate shows. */
export function useGallowsShow(round: RoundConfig, teamId?: TeamId | null): boolean {
  const show = getGallowsShow(round, teamId);
  const key = show?.key ?? null;
  return useBeats(key, show ? [show.resultMs] : [], useMsIntoShow(round, key)) === 0;
}
