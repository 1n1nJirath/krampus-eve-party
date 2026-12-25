import React from 'react';
import type { GameStage } from '../../types/game';
import { getNextPlace, JOURNEY_STAGES, type Journey, PLACES } from '../../logic/journey';
import { JourneyMap } from '../display/JourneyMap';

/** The big screen's map on a phone, closer to the gangs, with the same ride at the same time. */
export const JourneyPhone: React.FC<{
  clearedStages: GameStage[];
  mapStop?: number;
  journey: Journey | null;
}> = ({
  clearedStages,
  mapStop,
  journey,
}) => {
  const next = getNextPlace(clearedStages);
  const place = journey ? PLACES[JOURNEY_STAGES[journey.to - 1]] : next ? PLACES[next] : null;
  return (
    <div className="flex-1 flex flex-col gap-4 text-center my-2">
      <div className="jm-phone">
        <JourneyMap clearedStages={clearedStages} mapStop={mapStop} journey={journey} />
      </div>
      <div className="kp-board kp-ink p-4">
        <p className="text-sm font-bold kp-dim">
          {journey ? 'กำลังไปที่' : place ? 'ที่ต่อไป' : 'ครบทุกที่แล้ว'}
        </p>
        <h2 className="font-manor-display text-2xl font-bold kp-hl">
          {place ? place.name : 'เงยหน้าดูจอใหญ่'}
        </h2>
        {place && <p className="text-sm font-bold kp-ink mt-1">{place.taunt}</p>}
      </div>
    </div>
  );
};
