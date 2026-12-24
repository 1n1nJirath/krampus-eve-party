import React from 'react';
import { KrampusHead } from '../FilmReel';

/* Drawings for the map of Krampus's land, on a 1600 x 900 grid. Every place stands on 0 0. */
const LINE = '#21131c';
const SNOW = '#eef3fb';
const GLOW = '#ffcf6b';

const PINE = 'M0-74 20-44H10L28-20H14L36 8H-36L-14-20H-28L-10-44H-20z';

export const Pine: React.FC<{ x: number; y: number; size: number }> = ({ x, y, size }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-5 6H5v14H-5z" fill="#3a2222" />
    <path d={PINE} fill="#20434a" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
    <path d="M0-74 20-44Q8-50 0-42-8-50-20-44zM-14-20-28-20-10-44Q-8-32 0-34 10-32 10-44L28-20Q14-26 6-16-4-24-14-20z" fill={SNOW} opacity="0.92" />
  </g>
);

/** The house they come from. */
export const MansionPlace: React.FC = () => (
  <g stroke={LINE} strokeWidth="4" strokeLinejoin="round">
    <path d="M-92 0v-84h184V0z" fill="#7a3a35" />
    <path d="M-34 0v-122h68V0z" fill="#8a443c" />
    <path d="M-104-82-66-136h40l-10 54zM104-82 66-136H26l10 54z" fill={SNOW} />
    <path d="M-46-118 0-176l46 58z" fill={SNOW} />
    <path d="M-14 0v-36Q-14-52 0-52t14 16V0z" fill={GLOW} />
    <path d="M-10-84v-20q0-10 10-10t10 10v20zM-76-22v-28h22v28zM54-22v-28h22v28z" fill={GLOW} />
  </g>
);

/** Twelve doors in a cliff face. */
export const DoorsPlace: React.FC = () => (
  <>
    <path
      d="M-168 6q4-60 26-86-8-40 26-74 4-46 46-58 30-32 66-18 44-16 70 22 42 14 42 56 34 32 24 74 28 30 34 84z"
      fill="#5a5068"
      stroke={LINE}
      strokeWidth="5"
    />
    <path d="M-168 6q4-60 26-86 30 10 22 40t10 46zM166 6q-6-54-34-84-28 16-18 42t-12 42z" fill="#443b54" />
    <path
      d="M-116-154q4-46 46-58 30-32 66-18 44-16 70 22 42 14 42 56-16-18-32-4-10-26-30-12-18-24-40-6-22-22-44 0-22-14-34 8-20-10-44 12z"
      fill={SNOW}
    />
    {Array.from({ length: 12 }, (_, i) => {
      const row = Math.floor(i / 4);
      return (
        <g key={i} transform={`translate(${-75 + (i % 4) * 50} ${-104 + row * 52})`}>
          <path d="M-15 0v-24Q-15-40 0-40t15 16V0z" fill="#9a6236" stroke={LINE} strokeWidth="3.4" />
          <path d="M-5-2v-34M5-2v-34" stroke="#5f3719" strokeWidth="2" />
          <circle cx="9" cy="-17" r="2.6" fill={GLOW} />
          <path d="M-20 0h40v5h-40z" fill={SNOW} />
        </g>
      );
    })}
  </>
);

/** A small-town picture house with a lit sign. */
export const CinemaPlace: React.FC = () => (
  <>
    {[-1, 1].map((side) => (
      <g key={side} transform={`translate(${side * 138} 0)`} stroke={LINE} strokeWidth="4">
        <path d="M-40 2v-84h80V2z" fill={side < 0 ? '#4b5a78' : '#6d4a5e'} />
        <path d="M-52-78 0-128l52 50z" fill={SNOW} strokeLinejoin="round" />
        <path d="M-24-30v-28h18v28zM8-30v-28h18v28z" fill={GLOW} />
      </g>
    ))}
    <path d="M-102 4v-160h204V4z" fill="#8c2f35" stroke={LINE} strokeWidth="5" />
    <path d="M-112-154q14-14 40-10 24-20 72-18 50-4 74 18 26-4 38 10v10h-224z" fill={SNOW} stroke={LINE} strokeWidth="4" />
    <path d="M-86-140H86v46H-86z" fill="#fff3d2" stroke={LINE} strokeWidth="4" />
    <g fill="#a5121e">
      <path d="M-66-130h26v26h-26zM40-130h26v26H40z" />
      <circle cx="-53" cy="-117" r="6" fill="#fff3d2" />
      <circle cx="53" cy="-117" r="6" fill="#fff3d2" />
      <g transform="translate(0 -115) scale(0.62)">
        <KrampusHead fill="#a5121e" cut="#fff3d2" />
      </g>
    </g>
    <path d="M-118-92h236l-14 26h-208z" fill="#3a1a22" stroke={LINE} strokeWidth="4" />
    <g className="jm-bulbs" fill={GLOW}>
      {Array.from({ length: 11 }, (_, i) => (
        <circle key={i} cx={-100 + i * 20} cy="-79" r="5.4" style={{ animationDelay: `${(i % 2) * 0.5}s` }} />
      ))}
    </g>
    <path d="M-40 4v-62h80V4z" fill={GLOW} stroke={LINE} strokeWidth="4" />
    <path d="M0-58V4" stroke={LINE} strokeWidth="4" />
    <path d="M-90-10v-44h36v44zM54-10v-44h36v44z" fill="#d8c08a" stroke={LINE} strokeWidth="3.4" />
  </>
);

/** Saw-tooth roofs, two chimneys and presents coming out on a belt. */
export const FactoryPlace: React.FC = () => (
  <>
    {[-92, -44].map((x, i) => (
      <g key={x} className="jm-smoke" style={{ animationDelay: `${-i * 1.4}s` }} fill="#9fd08a" opacity="0.7">
        <circle cx={x} cy="-228" r="16" />
        <circle cx={x + 16} cy="-250" r="21" />
        <circle cx={x + 40} cy="-272" r="26" />
      </g>
    ))}
    <g stroke={LINE} strokeWidth="4.4" strokeLinejoin="round">
      <path d="M-106 0v-206h28V0zM-58 0v-182h28V0z" fill="#7b4b43" />
      <path d="M-110-206h36v-12h-36zM-62-182h36v-12h-36z" fill={SNOW} />
      <path d="M-134 4v-112l60-36v36l60-36v36l60-36v36l60-36V4z" fill="#4f6b70" />
      <path d="M-134-108l60-36v14l-60 34zM-14-108-74-108l60-36v14zM46-108H-14l60-36v14zM106-108H46l60-36v14z" fill={SNOW} />
      <path d="M-116-30v-40h34v40zM-64-30v-40h34v40zM-12-30v-40h34v40z" fill={GLOW} />
      <path d="M44 4v-64h50V4z" fill="#22343a" />
      <path d="M56-16h96v16H56z" fill="#8d979c" />
      <path d="M70-42h26v26H70z" fill="#b3262a" />
      <path d="M112-38h22v22h-22z" fill="#2f7a4c" />
    </g>
    <path d="M83-42v26M70-29h26M123-38v22M112-27h22" stroke="#fbeed0" strokeWidth="4" />
  </>
);

/** Steps winding up a mountain to a black castle, with the gallows at its foot. */
export const PeakPlace: React.FC = () => (
  <>
    <path d="M-250 20-130-150-92-118 0-300 78-160l40-36L236 20z" fill="#4a4468" stroke={LINE} strokeWidth="5" strokeLinejoin="round" />
    <path d="M0-300 78-160l40-36L236 20H70Q90-110 0-300z" fill="#373052" />
    <path d="M0-300 44-222Q22-206 12-226-2-196-20-218-38-198-44-212zM-130-150-92-118-78-146-104-132zM118-196 90-172l34 12 14-10z" fill={SNOW} />
    <path
      d="M-96 14Q90-6 84-48T-58-92 44-150-14-206 6-262"
      fill="none"
      stroke={LINE}
      strokeWidth="21"
      strokeLinecap="round"
    />
    <path
      d="M-96 14Q90-6 84-48T-58-92 44-150-14-206 6-262"
      fill="none"
      stroke="#b9a99a"
      strokeWidth="14"
      strokeDasharray="7 3"
    />
    <g transform="translate(4 -262)" stroke={LINE} strokeWidth="4" strokeLinejoin="round">
      <path d="M-62 6v-60h22v14h16v-46h48v46h16v-14h22V6z" fill="#2a2036" />
      <path d="M-68-54-51-92l17 38zM34-54 51-92l17 38zM-30-98 0-152l30 54z" fill="#7d1a22" />
      <path d="M-10 6v-24q0-12 10-12t10 12V6zM-8-60v-16q0-9 8-9t8 9v16zM-56-26v-14h10v14zM46-26v-14h10v14z" fill="#ff8a4a" />
    </g>
    <g transform="translate(-112 16)" stroke={LINE} strokeWidth="5" fill="none" strokeLinecap="round">
      <path d="M-20 0h52M-8 0v-78h46M-8-54 14-78" stroke="#6b4a34" strokeWidth="8" />
      <path d="M34-78v22" strokeWidth="3.4" />
      <circle cx="34" cy="-46" r="9" strokeWidth="3.6" />
    </g>
  </>
);

const CHARS: Array<[tid: number, x: number, ratio: number]> = [
  [4, -50, 0.646],
  [3, -17, 0.43],
  [2, 13, 0.472],
  [1, 45, 0.537],
];

/** All four gangs in one red sleigh, facing right. Its runners stand on 0 0. */
export const Sleigh: React.FC = () => (
  <g className="jm-sleigh">
    <ellipse cx="0" cy="6" rx="92" ry="9" fill="#120a1c" opacity="0.35" />
    {CHARS.map(([n, x, ratio]) => (
      <image key={n} href={`/art/char-${n}.png`} x={x - 40 * ratio} y="-108" width={80 * ratio} height="80" />
    ))}
    <path d="M-86-52q4 40 34 40h84q40 0 50-52 4 74-56 74h-62q-52 0-50-62z" fill="#a5121e" stroke={LINE} strokeWidth="5" strokeLinejoin="round" />
    <path d="M-76-36q8 16 28 16h80q26 0 36-22" fill="none" stroke="#f0c25a" strokeWidth="4.5" />
    <path d="M-50 2v-10M36 2v-10M-92 0H66q30 0 32-26" fill="none" stroke={LINE} strokeWidth="9" strokeLinecap="round" />
    <path d="M-92 0H66q30 0 32-26" fill="none" stroke="#e8c069" strokeWidth="4.4" strokeLinecap="round" />
    <path d="M82-64v-22" stroke={LINE} strokeWidth="4" />
    <circle cx="82" cy="-48" r="26" fill={GLOW} opacity="0.3" />
    <path d="M74-60h16l-3 20h-10z" fill={GLOW} stroke={LINE} strokeWidth="3.4" />
  </g>
);

/** Night sky, hills, a frozen river and woods. */
export const Land: React.FC = () => (
  <>
    <defs>
      <linearGradient id="jm-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#171331" />
        <stop offset="0.62" stopColor="#43335f" />
        <stop offset="1" stopColor="#a4586a" />
      </linearGradient>
      <linearGradient id="jm-snow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8d97c0" />
        <stop offset="1" stopColor="#dbe3f4" />
      </linearGradient>
      <radialGradient id="jm-halo">
        <stop offset="0" stopColor={GLOW} stopOpacity="0.62" />
        <stop offset="1" stopColor={GLOW} stopOpacity="0" />
      </radialGradient>
    </defs>
    <path d="M0 0h1600v520H0z" fill="url(#jm-sky)" />
    <circle cx="1130" cy="150" r="150" fill="#ffe9bd" opacity="0.1" />
    <circle cx="1130" cy="150" r="66" fill="#ffe9bd" />
    <circle cx="1112" cy="136" r="11" fill="#e6c88f" opacity="0.6" />
    <circle cx="1152" cy="172" r="16" fill="#e6c88f" opacity="0.5" />
    <path d="M0 420 130 330l90 70 150-120 130 130 120-70 150 90 140-120 120 90 150-110 170 120 120-60 130 70v200H0z" fill="#3a3158" />
    <path d="M0 470q160-90 340-40t330-10 330 0 330-40 270 60v520H0z" fill="#6b739f" />
    <path d="M0 560q220-110 470-40t520-30 610 20v390H0z" fill="url(#jm-snow)" />
    <path d="M610 520q90 60 20 120t60 120 20 140h130q20-90-70-150t10-130-60-104z" fill="#a9cbe6" stroke="#f4f8ff" strokeWidth="5" />
    <path d="M660 600l40 14M690 700l36-12M720 830l40 10" stroke="#f4f8ff" strokeWidth="4" strokeLinecap="round" />
    <path d="M0 860q200-70 420-20t440 14 380-12 360 6v52H0z" fill={SNOW} opacity="0.9" />
    {(
      [
        [60, 610, 0.8],
        [110, 640, 1],
        [300, 560, 0.75],
        [345, 660, 0.6],
        [590, 520, 0.62],
        [560, 690, 0.8],
        [606, 716, 1],
        [905, 560, 0.7],
        [945, 580, 0.9],
        [970, 780, 1],
        [1010, 806, 1.25],
        [1235, 700, 0.8],
        [1270, 726, 1.05],
        [40, 820, 1.3],
        [420, 830, 0.95],
        [1100, 822, 0.9],
      ] as const
    ).map(([x, y, size]) => (
      <Pine key={`${x}-${y}`} x={x} y={y} size={size} />
    ))}
  </>
);
