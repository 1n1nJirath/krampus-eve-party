import { useEffect, useState } from 'react';
import type { KrampusGameState } from '../types/game';
import { playSceneMove } from './playSceneMove';
import { getJourney, JOURNEY_MS, type Journey } from '../logic/journey';

/**
 * The ride that is on right now, on the big screen and on phones. It starts when the GM opens a place
 * from the map, and gives way at once when a clock starts.
 */
export function useJourney({ round, clearedStages, mapStop }: KrampusGameState): Journey | null {
  const stage = round.gameStage;
  const [seen, setSeen] = useState<{ stage: typeof stage; journey: Journey | null }>({
    stage,
    journey: null,
  });
  // Set while rendering, so the room is never on the screen before the ride
  if (seen.stage !== stage) {
    setSeen({ stage, journey: getJourney(seen.stage, stage, clearedStages, mapStop) });
  }
  const { journey } = seen;
  useEffect(() => {
    if (!journey) return;
    const timer = window.setTimeout(
      () =>
        playSceneMove('FADE', () =>
          setSeen((now) => (now.journey === journey ? { ...now, journey: null } : now))
        ),
      JOURNEY_MS
    );
    return () => window.clearTimeout(timer);
  }, [journey]);
  return seen.stage === stage && round.status !== 'ACTIVE' ? journey : null;
}
