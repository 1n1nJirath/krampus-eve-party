import React from 'react';
import type { Team, TeamId } from '../../types/game';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import '../../styles/executionHall.css';
import {
  GallowsBack,
  GallowsBlade,
  GallowsFront,
  HallBack,
  HallSvg,
  PLATFORM,
  Platform,
} from './executionArt';

export interface Shot {
  zoom: number;
  /** What the camera looks at, in stage units from the top left. */
  x: number;
  y: number;
}
export const WIDE: Shot = { zoom: 1, x: 50, y: 28.125 };

export const spot = (x: number, y: number) => ({ '--x': x, '--y': y }) as React.CSSProperties;

export type Fate = 'dead' | 'saved' | null;

/**
 * The room of the execution vote and of its tie-break wheel, seen through a camera that moves in on
 * whatever is happening. `light` colours the whole room.
 */
export const ExecutionHall: React.FC<{
  shot: Shot;
  light?: Fate;
  isShaking?: boolean;
  windows: number[];
  children: React.ReactNode;
  /** Text over the picture, which the camera doesn't move. */
  caption?: React.ReactNode;
}> = ({ shot, light, isShaking, windows, children, caption }) => (
  <div className={`ex ${light ? `is-${light}` : ''}`}>
    <div className={`ex-shake ${isShaking ? 'is-shaking' : ''}`}>
      <div
        className="ex-camera"
        style={
          {
            '--zoom': shot.zoom,
            '--cx': 50 / shot.zoom - shot.x,
            // A close-up leaves room for the caption below
            '--cy': (shot.zoom === 1 ? 28.125 : 24) / shot.zoom - shot.y,
          } as React.CSSProperties
        }
      >
        <HallBack centers={windows} />
        {children}
      </div>
    </div>
    <div className="ex-light" />
    {caption}
  </div>
);

const ACCUSED_WIDTH = 7.4;
export const getGallowsHalf = (accusedCount: number) =>
  Math.max(1, accusedCount) * (ACCUSED_WIDTH / 2) + 2;

/** Where the accused with this number stands under a gallows at `x`. */
export const getAccusedX = (x: number, index: number, count: number) =>
  x + (index - (count - 1) / 2) * ACCUSED_WIDTH;

interface GallowsProps {
  x: number;
  top: number;
  accused: TeamId[];
  teams: Record<TeamId, Team>;
  /** How far the edge of the blade is below the crossbeam. */
  drop: number;
  /** null while nobody knows. */
  fate: Fate;
}

/** How deep the blade falls: down to the heads of the accused, who duck under it. */
export const getFallenDrop = (top: number) => PLATFORM.stand - 3.2 - top;

/** The frame on its platform with the accused under the blade. */
export const Gallows: React.FC<GallowsProps> = ({ x, top, accused, teams, drop, fate }) => {
  const half = getGallowsHalf(accused.length);
  const frame = { x, half, top };
  return (
    <div className={`ex-gallows ${fate ? `is-${fate}` : ''}`}>
      <HallSvg>
        <Platform x={x} half={half + 14} />
        <GallowsBack {...frame} />
      </HallSvg>
      {accused.map((tid, i) => (
        <div
          key={tid}
          className="ex-gang is-accused"
          style={spot(getAccusedX(x, i, accused.length), PLATFORM.stand)}
        >
          <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
        </div>
      ))}
      <div
        className="ex-blade"
        style={{ ...spot(x - half + 0.1, top), '--half': half, '--drop': drop } as React.CSSProperties}
      >
        <GallowsBlade half={half} />
      </div>
      <HallSvg>
        <GallowsFront {...frame} />
      </HallSvg>
    </div>
  );
};
