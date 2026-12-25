import React from 'react';
import type { AmidakujiHole, AmidakujiRung, TeamId } from '../types/game';
import {
  AMIDAKUJI_CROSS_REACH,
  AMIDAKUJI_LANES,
  getAmidakujiEnds,
  getAmidakujiX,
  getAmidakujiY,
} from '../logic/amidakuji';

const HOLES = [
  { rim: '#b06cf5', sign: 'M0-.62.18-.2.62-.18.28.12.4.58 0 .32-.4.58-.28.12-.62-.18-.18-.2z' },
  { rim: '#ff6fae', sign: 'M.2-.6A.62.62 0 1 0 .56.3.5.5 0 0 1 .2-.6z' },
  { rim: '#c4ec4f', sign: 'M0-.62.5 0 0 .62-.5 0z' },
  { rim: '#4fd8f0', sign: 'M0-.6.6.45H-.6z' },
  { rim: '#ff9340', sign: 'M-.2-.6h.4v.4h.4v.4H.2v.4H-.2V.2H-.6v-.4h.4z' },
  { rim: '#f6efe2', sign: 'M-.5-.5h1v1h-1z' },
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

/** An iron chain between two ropes further apart; it hops over those in between, `apart` from each other. */
export const Chain: React.FC<{ x: number; y1: number; y2: number; apart: number; size: number }> = ({
  x,
  y1,
  y2,
  apart,
  size,
}) => {
  const hop = size * 1.15;
  let d = `M${x} ${y1}`;
  for (let y = y1 + apart; y < y2 - apart / 2; y += apart) {
    d += `V${y - hop}a${hop * 0.8} ${hop} 0 0 1 0 ${hop * 2}`;
  }
  d += `V${y2}`;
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

/** A piece of rope; `isOver` gives it a dark edge, so it reads as lying on top of another one. */
export const Rope: React.FC<{
  x1: number;
  x2: number;
  y: number;
  /** Where it ends when it slants */
  y2?: number;
  size: number;
  isOver?: boolean;
}> = ({ x1, x2, y, y2 = y, size, isOver }) => {
  const line = { x1, x2, y1: y, y2 };
  // The dark edge stops short of the ends, where the rope is alone again
  const at = (from: number, to: number, share: number) => from + (to - from) * share;
  return (
    <g fill="none">
      {isOver && (
        <line
          x1={at(x1, x2, 0.25)}
          x2={at(x1, x2, 0.75)}
          y1={at(y, y2, 0.25)}
          y2={at(y, y2, 0.75)}
          stroke="#120d0b"
          strokeWidth={size * 1.7}
        />
      )}
      <line {...line} stroke="#a08560" strokeWidth={size * 0.62} strokeLinecap="round" />
      <line {...line} stroke="#5f4a30" strokeWidth={size * 0.62} strokeDasharray={`${size * 0.22} ${size * 0.5}`} />
    </g>
  );
};

/** Two ropes that change places, one over the other. */
export const Crossing: React.FC<{ x1: number; x2: number; y1: number; y2: number; size: number }> = ({
  x1,
  x2,
  y1,
  y2,
  size,
}) => (
  <>
    <Rope x1={x1} x2={x2} y={y1} y2={y2} size={size} />
    <Rope x1={x1} x2={x2} y={y2} y2={y1} size={size} isOver />
  </>
);

/** The ropes from left to right, with everything that hangs on them, on a board of `width` x `height`. */
export const RopeField: React.FC<{
  width: number;
  height: number;
  /** Thickness of everything */
  size: number;
  rungs: AmidakujiRung[];
  holes: AmidakujiHole[];
  /** The gangs' own bridges fall into place */
  friends?: Array<AmidakujiRung & { placedBy?: TeamId }>;
  /** Pieces that Krampus knocked off, and the ones that hang somewhere new since; those shine for a while. */
  gone?: AmidakujiRung[];
  moved?: AmidakujiRung[];
}> = React.memo(({ width, height, size, rungs, holes, friends = [], gone = [], moved = [] }) => {
  const place = (r: AmidakujiRung) => {
    const [low, high] = getAmidakujiEnds(r);
    return {
      x: getAmidakujiX(r.row) * width,
      y1: getAmidakujiY(low) * height,
      y2: getAmidakujiY(high) * height,
      size,
    };
  };
  const cross = (r: AmidakujiRung) => ({
    ...place(r),
    x1: getAmidakujiX(r.row - AMIDAKUJI_CROSS_REACH) * width,
    x2: getAmidakujiX(r.row + AMIDAKUJI_CROSS_REACH) * width,
  });
  const drawPiece = (r: AmidakujiRung) =>
    r.kind === 'CROSS' ? (
      <Crossing {...cross(r)} />
    ) : r.kind ? (
      <Chain {...place(r)} apart={height / AMIDAKUJI_LANES} />
    ) : (
      <Bridge {...place(r)} />
    );
  const isMoved = (r: AmidakujiRung) => moved.some((m) => m.row === r.row && m.gap === r.gap);
  const crossings = rungs
    .filter((r) => r.kind === 'CROSS')
    .sort((a, b) => a.row - b.row)
    .map((r) => ({ ...cross(r), key: `${r.row}-${r.gap}`, lanes: getAmidakujiEnds(r) }));
  return (
    <>
      {moved.map((r) => {
        const { x, x1, x2, y1, y2 } = cross(r);
        const d = r.kind === 'CROSS' ? `M${x1} ${y1}L${x2} ${y2}M${x1} ${y2}L${x2} ${y1}` : `M${x} ${y1}V${y2}`;
        return (
          <path key={`${r.row}-${r.gap}`} className="gl-glow" d={d} strokeWidth={size * 2.8} strokeLinecap="round" />
        );
      })}
      {Array.from({ length: AMIDAKUJI_LANES }, (_, i) => {
        // The rope runs straight from one crossing to the next
        const own = crossings.filter((c) => c.lanes.includes(i + 1));
        return [...own, null].map((c, k) => (
          <Rope
            key={`${i}-${k}`}
            x1={k === 0 ? 0 : own[k - 1].x2}
            x2={c ? c.x1 : width}
            y={getAmidakujiY(i + 1) * height}
            size={size}
          />
        ));
      })}
      {crossings.map(({ key, x1, x2, y1, y2 }) => (
        <Crossing key={key} x1={x1} x2={x2} y1={y1} y2={y2} size={size} />
      ))}
      {rungs.map((r) => {
        if (r.kind === 'CROSS') return null;
        return (
          <g key={`${r.row}-${r.gap}`} className={isMoved(r) ? 'gl-hung' : undefined}>
            {drawPiece(r)}
          </g>
        );
      })}
      <g className="gl-friend-bridges">
        {friends.map((r) => (
          <Bridge key={`${r.row}-${r.gap}`} {...place(r)} isNew />
        ))}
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
      {gone.map((r) => (
        <g key={`${r.row}-${r.gap}`} className="gl-gone">
          {drawPiece(r)}
        </g>
      ))}
    </>
  );
});

/** A runner on a short ladder that has one of everything, with a hole that leads back, over and over. */
export const LadderExample: React.FC = () => (
  <svg viewBox="0 0 56 21" aria-hidden="true" className="gl-rules-paths">
    <Rope x1={0} x2={38} y={4} size={0.9} />
    <Rope x1={0} x2={38} y={10.5} size={0.9} />
    <Rope x1={44} x2={54} y={4} size={0.9} />
    <Rope x1={44} x2={54} y={10.5} size={0.9} />
    <Rope x1={0} x2={54} y={17} size={0.9} />
    <Crossing x1={38} x2={44} y1={4} y2={10.5} size={0.9} />
    <Bridge x={9} y1={4} y2={10.5} size={0.95} />
    <Bridge x={13} y1={10.5} y2={17} size={0.95} />
    <Hole pair={1} x={25} y={4} size={1.1} />
    <Hole pair={1} x={18} y={17} size={1.1} />
    <Chain x={30} y1={4} y2={17} apart={6.5} size={0.95} />
    <text x="9.5" y="0.6">1. ข้ามสะพาน</text>
    <text x="20" y="21.6">2. หลุมพาย้อนกลับก็มี</text>
    <text x="29" y="0.6">3. ไปให้สุดโซ่</text>
    <text x="44" y="21.6">4. ตามเส้นที่ไขว้</text>
    <g className="gl-demo-runner">
      <circle r="1.9" fill="#171211" stroke="#f59e0b" strokeWidth="0.35" />
      <image href="/art/char-3.png" x="-1.6" y="-1.6" width="3.2" height="3.2" />
    </g>
  </svg>
);
