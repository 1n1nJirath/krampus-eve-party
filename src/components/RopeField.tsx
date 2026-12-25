import React from 'react';
import type { AmidakujiHole, AmidakujiRung, TeamId } from '../types/game';
import { AMIDAKUJI_LANES, getAmidakujiEnds, getAmidakujiX, getAmidakujiY } from '../logic/amidakuji';

const HOLES = [
  { rim: '#b06cf5', sign: 'M0-.62.18-.2.62-.18.28.12.4.58 0 .32-.4.58-.28.12-.62-.18-.18-.2z' },
  { rim: '#ff6fae', sign: 'M.2-.6A.62.62 0 1 0 .56.3.5.5 0 0 1 .2-.6z' },
  { rim: '#c4ec4f', sign: 'M0-.62.5 0 0 .62-.5 0z' },
  { rim: '#4fd8f0', sign: 'M0-.6.6.45H-.6z' },
  { rim: '#ff9340', sign: 'M-.2-.6h.4v.4h.4v.4H.2v.4H-.2V.2H-.6v-.4h.4z' },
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

/** An iron chain to the rope after next; it hops over the one in between. */
export const Chain: React.FC<{ x: number; y1: number; y2: number; size: number }> = ({
  x,
  y1,
  y2,
  size,
}) => {
  const middle = (y1 + y2) / 2;
  const hop = size * 1.15;
  const d = `M${x} ${y1}V${middle - hop}a${hop * 0.8} ${hop} 0 0 1 0 ${hop * 2}V${y2}`;
  return (
    <g fill="none">
      <path d={d} stroke="#0c0d11" strokeWidth={size * 1.05} />
      <path d={d} stroke="#a9b7c9" strokeWidth={size * 0.66} />
      <path
        d={d}
        stroke="#3d4757"
        strokeWidth={size * 0.26}
        strokeDasharray={`${size * 0.62} ${size * 0.3}`}
      />
      {[y1, y2].map((y) => (
        <circle key={y} cx={x} cy={y} r={size * 0.58} fill="#a9b7c9" stroke="#0c0d11" strokeWidth={size * 0.2} />
      ))}
    </g>
  );
};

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

/** Six ropes from left to right, with bridges, chains and holes, on a board of `width` x `height`. */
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
  const place = (r: AmidakujiRung) => {
    const [low, high] = getAmidakujiEnds(r);
    return {
      key: `${r.row}-${r.gap}`,
      x: getAmidakujiX(r.row) * width,
      y1: getAmidakujiY(low) * height,
      y2: getAmidakujiY(high) * height,
      size,
    };
  };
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
      {rungs.map((r) => {
        const { key, ...at } = place(r);
        return r.isChain ? <Chain key={key} {...at} /> : <Bridge key={key} {...at} />;
      })}
      <g className="gl-friend-bridges">
        {friends.map((r) => {
          const { key, ...at } = place(r);
          return <Bridge key={key} {...at} isNew />;
        })}
      </g>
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

/** A runner that crosses a bridge, a hole and a chain over and over, to show how the ropes work. */
export const LadderExample: React.FC = () => (
  <svg viewBox="0 0 47 21" aria-hidden="true" className="gl-rules-paths">
    {[4, 10.5, 17].map((y) => (
      <Rope key={y} x1={0} x2={43} y={y} size={0.9} />
    ))}
    <Bridge x={12} y1={4} y2={10.5} size={0.95} />
    <Bridge x={17} y1={10.5} y2={17} size={0.95} />
    <Hole pair={1} x={21} y={4} size={1.1} />
    <Hole pair={1} x={25} y={17} size={1.1} />
    <Chain x={34} y1={4} y2={17} size={0.95} />
    <text x="8" y="0.6">1. เจอสะพาน ต้องข้าม</text>
    <text x="20" y="21">2. เจอหลุม โผล่หลุมสีเดียวกัน</text>
    <text x="34" y="0.6">3. เจอโซ่ ข้ามไป 2 เส้น</text>
    <g className="gl-demo-runner">
      <circle r="1.9" fill="#171211" stroke="#f59e0b" strokeWidth="0.35" />
      <image href="/art/char-3.png" x="-1.6" y="-1.6" width="3.2" height="3.2" />
    </g>
  </svg>
);
