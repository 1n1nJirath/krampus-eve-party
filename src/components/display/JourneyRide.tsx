import React from 'react';
import type { GameStage } from '../../types/game';
import { JOURNEY_STAGES, type Journey, PLACES } from '../../logic/journey';
import { JourneyMap } from './JourneyMap';

/** The ride to the next place, over the whole big screen. */
export const JourneyRide: React.FC<{
  journey: Journey;
  clearedStages: GameStage[];
  mapStop?: number;
}> = ({
  journey,
  clearedStages,
  mapStop,
}) => {
  const { name, taunt } = PLACES[JOURNEY_STAGES[journey.to - 1]];
  return (
    <div className="jm jm-ride" role="img" aria-label={`เดินทางไป${name}`}>
      <JourneyMap clearedStages={clearedStages} mapStop={mapStop} journey={journey} hasTitle />
      <div className="jm-caption">
        <strong>{name}</strong>
        <span>{taunt}</span>
      </div>
    </div>
  );
};
