import React from 'react';

/*
 * What every drawn room of the castle is built from. Sizes are stage units; `y` counts up from the
 * bottom of the 100 x 56.25 stage. A picture that uses these needs `CastleDefs` in its <defs>.
 */
export const INK = '#170c08';


/* Uneven blocks, one tile of 14 x 6 units. */
const BLOCKS: Array<[number, number, number, string]> = [
  [0, 0, 4.6, '#62524a'],
  [4.6, 0, 3.4, '#54463f'],
  [8, 0, 6, '#6b5a50'],
  [-2, 2, 4.4, '#574841'],
  [2.4, 2, 5.4, '#6a594f'],
  [7.8, 2, 4.2, '#5b4b44'],
  [12, 2, 4.4, '#574841'],
  [0, 4, 6, '#5a4b43'],
  [6, 4, 3.6, '#6d5c52'],
  [9.6, 4, 4.4, '#52443d'],
];
const Masonry: React.FC = () => (
  <pattern id="sc-wall" width="14" height="6" patternUnits="userSpaceOnUse">
    <rect width="14" height="6" fill="#1d1310" />
    {BLOCKS.map(([x, y, w, fill]) => (
      <g key={`${x} ${y}`}>
        <rect x={x + 0.09} y={y + 0.09} width={w - 0.18} height="1.82" rx="0.32" fill={fill} />
        <path d={`M${x + 0.4} ${y + 0.32}h${w - 1.1}`} stroke="#93806f" strokeWidth="0.14" strokeLinecap="round" />
        <path d={`M${x + 0.5} ${y + 1.74}h${w - 0.8}`} stroke="#33271f" strokeWidth="0.2" strokeLinecap="round" />
      </g>
    ))}
    <path d="M10.6 .1l-.2 .5 .3 .4-.2 .5M4.4 3.9l.1-.5-.3-.3" fill="none" stroke="#2a1d18" strokeWidth="0.13" />
  </pattern>
);

/** Stone (`url(#sc-wall)`) and candle light (`url(#sc-glow)`). */
export const CastleDefs: React.FC = () => (
  <>
    <radialGradient id="sc-glow">
      <stop offset="0" stopColor="#ffb84a" stopOpacity="0.75" />
      <stop offset="1" stopColor="#ff8a24" stopOpacity="0" />
    </radialGradient>
    <Masonry />
  </>
);

export const Flame: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${56.25 - y}) scale(0.8)`}>
    <circle r="3.4" cy="-1" fill="url(#sc-glow)" />
    <path d="M0 .3C-1 .2-1.1-.9-.5-1.7C-.3-2.2-.2-2.6 0-3.1C.3-2.2 1.2-1.3.9-.5C.8 0 .5 .3 0 .3Z" fill="#ff8a24" />
    <path d="M0 .2C-.5 .1-.5-.6-.1-1.4C.4-.9.6-.1 0 .2Z" fill="#ffe58a" />
  </g>
);

const Moon: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${56.25 - y})`}>
    <circle r="2.7" fill="#f3e6bd" />
    <path d="M.6-2.6a2.7 2.7 0 0 1 0 5.2a3.6 3.6 0 0 0 0-5.2" fill="#c9b98d" />
    <circle cx="-.9" cy="-.6" r=".5" fill="#dccd9f" />
    <circle cx="-.2" cy="1" r=".34" fill="#dccd9f" />
  </g>
);

export const GothicWindow: React.FC<{ x: number; y: number; hasMoon?: boolean }> = ({ x, y, hasMoon }) => (
  <g>
    <g transform={`translate(${x} ${56.25 - y})`}>
      <path d="M-4.6 0V-9C-4.6-13-1.6-15.4 0-16.6C1.6-15.4 4.6-13 4.6-9V0Z" fill="#7a685b" stroke={INK} strokeWidth=".35" />
      <path d="M-3.7-.6V-9C-3.7-12.2-1.3-14.3 0-15.3C1.3-14.3 3.7-12.2 3.7-9V-.6Z" fill="#1d3448" stroke={INK} strokeWidth=".3" />
      <path d="M-3.6-3C-2-4.6 0-3 3.6-4.4V-.7H-3.6Z" fill="#c9dbe4" opacity=".8" />
    </g>
    {hasMoon && <Moon x={x + 0.4} y={y + 9.4} />}
    <g transform={`translate(${x} ${56.25 - y})`} fill="none" stroke={INK} strokeWidth=".38">
      <path d="M0-15.2V-.6M-3.7-5H3.7M-3.7-9.6H3.7" />
      <path d="M-5.2 0H5.2V.9H-5.2Z" fill="#8d7a6b" strokeWidth=".3" />
    </g>
  </g>
);
