import React from 'react';
import type { AmidakujiHole, AmidakujiRung, TeamId } from '../types/game';
import { AMIDAKUJI_LANES, getAmidakujiX, getAmidakujiY } from '../logic/amidakuji';

const HOLES = [
  { rim: '#b06cf5', sign: 'M0-.62.18-.2.62-.18.28.12.4.58 0 .32-.4.58-.28.12-.62-.18-.18-.2z' },
  { rim: '#ff6fae', sign: 'M.2-.6A.62.62 0 1 0 .56.3.5.5 0 0 1 .2-.6z' },
  { rim: '#c4ec4f', sign: 'M0-.62.5 0 0 .62-.5 0z' },
];

/** A hole in the air. The two of a pair have the same colour and the same sign in them. */
export const Hole: React.FC<{ pair: number; x: number; y: number; size: number }> = ({
  pair,
  x,
  y,
  size,
}) => {
  const { rim, sign } = HOLES[pair % HOLES.length];
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <circle r="1.32" fill={rim} opacity="0.3" />
      <circle r="1.1" fill="#0b0608" stroke={rim} strokeWidth="0.32" />
      <path d={sign} fill={rim} />
    </g>
  );
};

/** Planks tied between two ropes. */
export const Bridge: React.FC<{ x: number; y1: number; y2: number; size: number; isNew?: boolean }> = ({
  x,
  y1,
  y2,
  size,
  isNew,
}) => (
  <g fill="none">
    <line x1={x} x2={x} y1={y1} y2={y2} stroke="#1c110a" strokeWidth={size * 1.25} />
    <line x1={x} x2={x} y1={y1} y2={y2} stroke={isNew ? '#f7c948' : '#b98a55'} strokeWidth={size * 0.85} />
    <line
      x1={x}
      x2={x}
      y1={y1}
      y2={y2}
      stroke={isNew ? '#8a5b0c' : '#6a4526'}
      strokeWidth={size * 0.85}
      strokeDasharray={`${size * 0.16} ${size * 0.6}`}
    />
  </g>
);

export const Rope: React.FC<{ x1: number; x2: number; y: number; size: number; isLit?: boolean }> = ({
  x1,
  x2,
  y,
  size,
  isLit,
}) => (
  <g fill="none">
    <line x1={x1} x2={x2} y1={y} y2={y} stroke={isLit ? '#ffcb57' : '#a08560'} strokeWidth={size * 0.62} />
    <line
      x1={x1}
      x2={x2}
      y1={y}
      y2={y}
      stroke={isLit ? '#a86a10' : '#5f4a30'}
      strokeWidth={size * 0.62}
      strokeDasharray={`${size * 0.22} ${size * 0.5}`}
    />
  </g>
);

/** Six ropes from left to right, with bridges and holes, on a board of `width` x `height`. */
export const RopeField: React.FC<{
  width: number;
  height: number;
  /** Thickness of everything */
  size: number;
  rungs: AmidakujiRung[];
  holes: AmidakujiHole[];
  lit?: number[];
  /** The gangs' own bridges fall into place */
  friends?: Array<AmidakujiRung & { placedBy?: TeamId }>;
}> = React.memo(({ width, height, size, rungs, holes, lit = [], friends = [] }) => {
  const bridge = (r: AmidakujiRung, isNew: boolean) => (
    <Bridge
      key={`${r.row}-${r.gap}`}
      x={getAmidakujiX(r.row) * width}
      y1={getAmidakujiY(r.gap + 1) * height}
      y2={getAmidakujiY(r.gap + 2) * height}
      size={size}
      isNew={isNew}
    />
  );
  return (
    <>
      {Array.from({ length: AMIDAKUJI_LANES }, (_, i) => (
        <Rope
          key={i}
          x1={0}
          x2={width}
          y={getAmidakujiY(i + 1) * height}
          size={size}
          isLit={lit.includes(i + 1)}
        />
      ))}
      {rungs.map((r) => bridge(r, false))}
      <g className="gl-friend-bridges">{friends.map((r) => bridge(r, true))}</g>
      {holes.map((h) => (
        <Hole
          key={`${h.row}-${h.lane}`}
          pair={h.pair}
          x={getAmidakujiX(h.row) * width}
          y={getAmidakujiY(h.lane) * height}
          size={size * 1.25}
        />
      ))}
    </>
  );
});
