import React, { useEffect, useState } from 'react';
import type { GameStage } from '../../types/game';
import {
  getNextPlace,
  getSleighStop,
  JOURNEY_STAGES,
  type Journey,
  PLACES,
  stopOf,
} from '../../logic/journey';
import { JourneyMap, STOPS } from '../display/JourneyMap';

/** Width and height of the part of the map a phone shows */
const VIEW_W = 660;
const VIEW_H = 640;
const TOP = 250;

const leftOf = (x: number) => Math.max(0, Math.min(1600 - VIEW_W, x - VIEW_W / 2));

/** The big screen's map on a phone: close to the sleigh, and moving along with it on a ride. */
export const JourneyPhone: React.FC<{ clearedStages: GameStage[]; journey: Journey | null }> = ({
  clearedStages,
  journey,
}) => {
  const next = getNextPlace(clearedStages);
  const stop = journey?.from ?? getSleighStop(clearedStages);
  const target = journey?.to ?? (next ? stopOf(next) : stop);
  const startX = (STOPS[stop][0] + STOPS[target][0]) / 2;
  const [left, setLeft] = useState(() => leftOf(startX));

  useEffect(() => {
    setLeft(leftOf(journey ? STOPS[journey.to][0] : startX));
  }, [journey, startX]);

  const place = journey ? PLACES[JOURNEY_STAGES[journey.to - 1]] : next ? PLACES[next] : null;
  return (
    <div className="kp-board flex-1 flex flex-col justify-center kp-ink p-4 text-center my-2 space-y-4">
      <div className="jm jm-phone" style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }}>
        <div
          className={`jm-pan ${journey ? 'is-riding' : ''}`}
          style={{
            width: `${(1600 / VIEW_W) * 100}%`,
            transform: `translate(${(-left / 1600) * 100}%, ${(-TOP / 900) * 100}%)`,
          }}
        >
          <JourneyMap clearedStages={clearedStages} journey={journey} />
        </div>
      </div>
      <div>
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
