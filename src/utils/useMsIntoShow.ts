import { getMsIntoShow } from '../logic/showStart';
import type { RoundConfig } from '../types/game';
import { getServerNow } from './serverClock';

/** For `useBeats`: where a page joins a show that the big screen is already playing. */
export const useMsIntoShow = (round: RoundConfig, key: string | null): number | null =>
  getMsIntoShow(round.showStart, key, getServerNow());
