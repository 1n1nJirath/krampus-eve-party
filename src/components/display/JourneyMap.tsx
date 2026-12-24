import React, { useEffect, useRef } from 'react';
import type { GameStage } from '../../types/game';
import {
  getNextPlace,
  getSleighStop,
  JOURNEY_STAGES,
  type Journey,
  PLACES,
  RIDE_MS,
  stopOf,
} from '../../logic/journey';
import { WaxSeal } from './gateParts';
import { CinemaPlace, DoorsPlace, FactoryPlace, Land, MansionPlace, PeakPlace, Sleigh } from './journeyArt';
import '../../styles/journeyMap.css';

/** Where the road touches each stop: the mansion, then the four places. */
export const STOPS: Array<[x: number, y: number]> = [
  [215, 770],
  [480, 622],
  [800, 780],
  [1110, 622],
  [1330, 560],
];

/** Pieces of the road, each from one stop to the next. */
const ROADS = [
  'M215 770C330 806 372 654 480 622',
  'M480 622C610 584 650 806 800 780',
  'M800 780C950 756 970 640 1110 622',
  'M1110 622C1200 612 1230 580 1330 560',
];

const DRAWINGS: Array<{ Drawing: React.FC; x: number; y: number; halo: number }> = [
  { Drawing: MansionPlace, x: 180, y: 748, halo: 150 },
  { Drawing: DoorsPlace, x: 480, y: 598, halo: 250 },
  { Drawing: CinemaPlace, x: 800, y: 752, halo: 250 },
  { Drawing: FactoryPlace, x: 1110, y: 596, halo: 250 },
  { Drawing: PeakPlace, x: 1386, y: 528, halo: 330 },
];

/** The mountain stands behind the factory. */
const FAR_TO_NEAR = [4, 0, 1, 2, 3];

/** Signs under the stops: middle and top. */
const SIGNS: Array<[x: number, y: number]> = [
  [180, 806],
  [480, 660],
  [800, 818],
  [1110, 660],
  [1390, 590],
];

const Sign: React.FC<{ stop: number; name: string }> = ({ stop, name }) => {
  const [x, y] = SIGNS[stop];
  // Marks above and below Thai letters take no width
  const letters = name.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length;
  const w = letters * 17 + 56;
  return (
    <g transform={`translate(${x} ${y})`} className="jm-sign">
      <path d={`M${-w / 2} 2 ${w / 2} 0l-6 25 6 25-${w} 2 8-26z`} />
      <text y="38" textAnchor="middle">
        {name}
      </text>
    </g>
  );
};

/** Puts the sleigh on the road: standing at a stop, or riding from one to another. */
const SleighOnRoad: React.FC<{ stop: number; journey: Journey | null }> = ({ stop, journey }) => {
  const sleigh = useRef<SVGGElement>(null);
  const roads = useRef<Array<SVGPathElement | null>>([]);

  useEffect(() => {
    if (!journey || journey.from === journey.to) {
      const [x, y] = STOPS[journey ? journey.to : stop];
      sleigh.current?.setAttribute('transform', `translate(${x} ${y}) scale(0.9)`);
      return;
    }
    const isBack = journey.to < journey.from;
    const first = Math.min(journey.from, journey.to);
    const way = roads.current.slice(first, Math.max(journey.from, journey.to)) as SVGPathElement[];
    const lengths = way.map((road) => road.getTotalLength());
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const pointAt = (distance: number) => {
      let rest = isBack ? total - distance : distance;
      let i = 0;
      while (i < way.length - 1 && rest > lengths[i]) rest -= lengths[i++];
      return way[i].getPointAtLength(rest);
    };
    const start = performance.now();
    let frame = 0;
    const move = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / RIDE_MS));
      const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      const here = pointAt(eased * total);
      const ahead = pointAt(Math.min(total, eased * total + 6));
      const behind = pointAt(Math.max(0, eased * total - 6));
      const slope = Math.atan2(ahead.y - behind.y, Math.abs(ahead.x - behind.x));
      const tilt = Math.max(-22, Math.min(22, (slope * 180) / Math.PI));
      sleigh.current?.setAttribute(
        'transform',
        `translate(${here.x} ${here.y}) scale(${isBack ? -0.9 : 0.9} 0.9) rotate(${tilt})`
      );
      if (t < 1) frame = requestAnimationFrame(move);
    };
    move(start);
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [journey, stop]);

  return (
    <>
      {ROADS.map((d, i) => (
        <path key={d} ref={(el) => void (roads.current[i] = el)} d={d} fill="none" />
      ))}
      <g ref={sleigh} className={journey ? 'is-riding' : ''}>
        <Sleigh />
      </g>
    </>
  );
};

interface JourneyMapProps {
  clearedStages: GameStage[];
  journey?: Journey | null;
}

/** Krampus's land: four places far apart, one road, and the gangs' sleigh on it. */
export const JourneyMap: React.FC<JourneyMapProps> = ({ clearedStages, journey = null }) => {
  const next = journey ? JOURNEY_STAGES[journey.to - 1] : getNextPlace(clearedStages);
  const stop = getSleighStop(clearedStages);
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="jm-land" aria-hidden="true">
      <Land />
      {ROADS.map((d, i) => (
        <g key={d} fill="none" strokeLinecap="round">
          <path d={d} stroke="#7681ad" strokeWidth="34" />
          <path d={d} stroke="#f6f9ff" strokeWidth="25" />
          <path d={d} className={`jm-track ${i < stop ? 'is-done' : ''}`} />
        </g>
      ))}
      {FAR_TO_NEAR.map((i) => {
        const { Drawing, x, y, halo } = DRAWINGS[i];
        const stage = JOURNEY_STAGES[i - 1];
        const isCleared = Boolean(stage && clearedStages.includes(stage));
        const isNext = Boolean(stage) && stage === next;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {isNext && <circle cy="-90" r={halo} fill="url(#jm-halo)" className="jm-halo" />}
            <g className={isCleared ? 'jm-dark' : undefined}>
              <Drawing />
            </g>
            {isCleared && (
              <svg x="36" y="-96" width="92" height="92" viewBox="0 0 100 100" className="jm-seal">
                <WaxSeal />
              </svg>
            )}
          </g>
        );
      })}
      <SleighOnRoad stop={stop} journey={journey} />
      {JOURNEY_STAGES.map((stage) => (
        <Sign key={stage} stop={stopOf(stage)} name={PLACES[stage].name} />
      ))}
    </svg>
  );
};
