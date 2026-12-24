import type { RoundConfig } from '../types/game';
import { useBeats } from './useBeats';

const CRANE_MS = 2000;
const SHAKE_MS = 2300;

/**
 * Game 3: a crane fetches the chosen present, it shakes, and it bursts open. null when no present is
 * being opened; `open` also on a page that was opened later.
 */
export function useGiftShow(round: RoundConfig): 'crane' | 'shake' | 'open' | null {
  const tf = round.gameStage === 'QUIXORT' ? round.toyFactory : null;
  const key =
    tf?.phase === 'TOPIC_REVEAL' ? `${tf.roundIndex}-${tf.selectedDatasetId ?? ''}` : null;
  const passed = useBeats(key, [CRANE_MS, CRANE_MS + SHAKE_MS]);
  if (key === null) return null;
  return passed === 0 ? 'crane' : passed === 1 ? 'shake' : 'open';
}
