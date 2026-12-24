import React from 'react';
import type { GameStage } from '../../types/game';
import { JOURNEY_STAGES, type Journey, PLACES } from '../../logic/journey';
import { JourneyMap, STOPS } from './JourneyMap';

/** The ride to the next place, over the whole big screen. The view follows and then dives in. */
export const JourneyRide: React.FC<{ journey: Journey; clearedStages: GameStage[] }> = ({
  journey,
  clearedStages,
}) => {
  const { name, taunt } = PLACES[JOURNEY_STAGES[journey.to - 1]];
  const [x, y] = STOPS[journey.to];
  return (
    <div className="jm jm-ride" role="img" aria-label={`เดินทางไป${name}`}>
      <div
        className="jm-camera"
        style={{ transformOrigin: `${(x / 16).toFixed(1)}% ${((y - 100) / 9).toFixed(1)}%` }}
      >
        <JourneyMap clearedStages={clearedStages} journey={journey} />
      </div>
      <div className="jm-caption">
        <strong>{name}</strong>
        <span>{taunt}</span>
      </div>
    </div>
  );
};
