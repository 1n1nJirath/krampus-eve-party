import React from 'react';

const point = (radius: number, deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: 200 + radius * Math.cos(rad), y: 200 + radius * Math.sin(rad) };
};

const SPROCKETS = Array.from({ length: 36 }, (_, i) => i * 10 + 5);
const SPOKE_HOLES = [0, 60, 120, 180, 240, 300];

/** Film wound round the edge of a 400x400 reel, with its sprocket holes. */
export const FilmRim: React.FC = () => (
  <>
    <circle cx="200" cy="200" r="191" fill="none" stroke="#15110f" strokeWidth="16" />
    {SPROCKETS.map((deg) => {
      const { x, y } = point(191, deg);
      return (
        <rect
          key={deg}
          x={x - 5.5}
          y={y - 3.5}
          width="11"
          height="7"
          rx="1.6"
          fill="#e9dfc9"
          transform={`rotate(${deg} ${x} ${y})`}
        />
      );
    })}
  </>
);

/** Krampus's horned head, centred on 0,0 and about 64 wide. */
export const KrampusHead: React.FC<{ fill: string; cut: string }> = ({ fill, cut }) => (
  <g transform="translate(-32 -32)">
    <path
      fill={fill}
      d="M32 22c7 0 13 2 17 6 5-4 9-11 8-25 7 12 6 25-3 33 1 14-9 25-22 25S9 50 10 36C1 28 0 15 7 3 6 17 10 24 15 28c4-4 10-6 17-6z"
    />
    <path
      fill={cut}
      d="M17 36l12 5c-1 5-10 5-12-5zM47 36l-12 5c1 5 10 5 12-5zM19 48c8 5 18 5 26 0-3 8-8 10-13 10s-10-2-13-10z"
    />
  </g>
);

/** A full spool, as mounted on the projector. */
export const FilmReel: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 400 400" aria-hidden="true" className={className}>
    <circle cx="200" cy="200" r="198" fill="#6f6860" />
    <circle cx="200" cy="200" r="190" fill="#99917f" />
    {SPOKE_HOLES.map((deg) => {
      const { x, y } = point(118, deg);
      return <circle key={deg} cx={x} cy={y} r="47" fill="#15110f" stroke="#57514b" strokeWidth="5" />;
    })}
    <circle cx="200" cy="200" r="46" fill="#a5121e" stroke="#2b2826" strokeWidth="8" />
    <circle cx="200" cy="200" r="13" fill="#15110f" />
  </svg>
);

/** One of Krampus's horns, pointing right with its tip at 54,22. */
export const HornPointer: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 54 44" aria-hidden="true" className={className}>
    <path d="M0 2C20 2 40 8 54 22 40 32 20 40 0 42z" fill="#e8b64c" stroke="#3a2208" strokeWidth="2.5" />
    <path d="M10 3c5 12 5 26 0 38M22 5c4 11 4 21 0 31M33 10c3 7 3 14 0 20" fill="none" stroke="#7a4f16" strokeWidth="2.5" />
  </svg>
);
