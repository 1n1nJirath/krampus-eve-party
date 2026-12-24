import React from 'react';
import { KrampusHead } from '../FilmReel';

const LINE = '#21120d';

/** Half of the front door, hinged on its outer edge. Drawn for the left; the right one is mirrored. */
const Leaf: React.FC = () => (
  <>
    <path d="M-150 520V150Q-150 0 0 0v520z" fill="#7a4524" stroke={LINE} strokeWidth="6" />
    <path d="M-150 520V150Q-150 76-112 38v482z" fill="#5f331a" opacity="0.55" />
    <path d="M-112 34v486M-75 12v508M-37 3v517" stroke="#4a2612" strokeWidth="4" />
    <g fill="#d9b27a" opacity="0.13">
      <path d="M-108 60h30v440h-30zM-33 30h29v480h-29z" />
    </g>
    {[118, 408].map((y) => (
      <g key={y} fill="#2c2624" stroke={LINE} strokeWidth="3">
        <path d={`M-147 ${y - 13}h104q20 0 30 13-10 13-30 13h-104z`} />
        {[-128, -92, -56].map((x) => (
          <circle key={x} cx={x} cy={y} r="5" fill="#6d6259" stroke="none" />
        ))}
      </g>
    ))}
  </>
);

/** The ring hangs from Krampus's own iron face; `ringClass` swings it. */
export const DoorKnocker: React.FC<{ ringClass?: string }> = ({ ringClass = '' }) => (
  <>
    <circle r="33" fill="#2c2624" stroke={LINE} strokeWidth="3" />
    <g transform="translate(0 -3) scale(0.86)">
      <KrampusHead fill="#8b7f70" cut="#1c1311" />
    </g>
    <g className={ringClass}>
      <path d="M-24 10a25 27 0 1 0 48 0" fill="none" stroke={LINE} strokeWidth="13" strokeLinecap="round" />
      <path d="M-24 10a25 27 0 1 0 48 0" fill="none" stroke="#b9a88f" strokeWidth="7" strokeLinecap="round" />
      <circle cy="37" r="8" fill="#d8c8ac" stroke={LINE} strokeWidth="3" />
    </g>
  </>
);

interface FrontDoorProps {
  isAjar?: boolean;
  /** Class for each ring, left and right */
  rings?: [string, string];
}

/** The mansion's double door, 300 wide and 520 high, with its top middle at 0 0. */
export const FrontDoor: React.FC<FrontDoorProps> = ({ isAjar = false, rings = ['', ''] }) => (
  <g className={`po-door ${isAjar ? 'is-ajar' : ''}`}>
    <path d="M-150 520V150Q-150 0 0 0t150 150v370z" fill="#160b0d" />
    <path d="M-150 520 -44 270h88l106 250z" fill="url(#po-hall)" className="po-hall" />
    <g className="po-eyes" fill="#ffcf5a">
      <path d="M-30 196l24 10q-3 12-14 9t-10-19zM30 196l-24 10q3 12 14 9t10-19z" />
    </g>
    <g className="po-leaf is-left">
      <Leaf />
      <g transform="translate(-38 236)">
        <DoorKnocker ringClass={rings[0]} />
      </g>
    </g>
    <g className="po-leaf is-right">
      <g transform="scale(-1 1)">
        <Leaf />
      </g>
      <g transform="translate(38 236)">
        <DoorKnocker ringClass={rings[1]} />
      </g>
    </g>
  </g>
);

/** Rows of bricks as one path per shade, so the wall stays cheap to draw. */
const BRICKS = (() => {
  const paths = ['', '', ''];
  for (let row = 0; row < 22; row++) {
    for (let col = -1; col < 20; col++) {
      const shade = (row * 7 + col * 13 + row * col) % 9;
      const x = col * 86 + (row % 2 ? 43 : 0);
      paths[shade < 6 ? 0 : shade < 8 ? 1 : 2] += `M${x + 2} ${row * 36 + 2}h82v32h-82z`;
    }
  }
  return paths;
})();

const Lantern: React.FC<{ x: number }> = ({ x }) => (
  <g transform={`translate(${x} 330)`}>
    <circle r="190" cy="42" fill="url(#po-lamp)" className="po-lamp" />
    <path d="M-7-62h14v26H-7z" fill="#2c2624" />
    <path d="M-34 0 0-40 34 0z" fill="#2c2624" stroke={LINE} strokeWidth="4" />
    <path d="M-28 0h56l-9 78h-38z" fill="#ffd98a" stroke={LINE} strokeWidth="6" />
    <path d="M0 0v78M-26 26h52" stroke={LINE} strokeWidth="4" />
    <path d="M-24 78h48v10h-48z" fill="#2c2624" />
    <path d="M-36-2Q-16-24 0-46 16-24 36-2 18-12 0-8T-36-2z" fill="#eef3f8" />
  </g>
);

const Window: React.FC<{ x: number }> = ({ x }) => (
  <g transform={`translate(${x} 200)`}>
    <path d="M-92 330V70Q-92-28 0-28T92 70v260z" fill="#8d7767" stroke={LINE} strokeWidth="6" />
    <path d="M-68 318V72Q-68-4 0-4T68 72v246z" fill="#f2a44b" stroke={LINE} strokeWidth="6" />
    <path d="M-68 318V72Q-68-4 0-4v322z" fill="#ffd07a" opacity="0.5" />
    <path d="M0-4v322M-68 96H68M-68 210H68" stroke={LINE} strokeWidth="8" />
    <path d="M-106 330h212v20h-212z" fill="#a08a78" stroke={LINE} strokeWidth="5" />
    <path d="M-110 332q20-26 52-18t58-4 52 4 58 18z" fill="#eef3f8" />
  </g>
);

/** Everything around the door, on a 1600 x 900 grid. The door itself hangs at 800 210. */
export const PorchWall: React.FC = () => (
  <>
    <defs>
      <radialGradient id="po-lamp">
        <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.75" />
        <stop offset="0.4" stopColor="#f6a94a" stopOpacity="0.26" />
        <stop offset="1" stopColor="#f6a94a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="po-hall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f6a94a" stopOpacity="0" />
        <stop offset="1" stopColor="#f6a94a" />
      </linearGradient>
      <linearGradient id="po-dusk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#120a1c" stopOpacity="0.72" />
        <stop offset="0.55" stopColor="#120a1c" stopOpacity="0.12" />
        <stop offset="1" stopColor="#120a1c" stopOpacity="0.3" />
      </linearGradient>
    </defs>
    <path d="M0 0h1600v900H0z" fill="#3a1a1c" />
    <path d={BRICKS[0]} fill="#6a2f2c" />
    <path d={BRICKS[1]} fill="#7a3a33" />
    <path d={BRICKS[2]} fill="#582526" />
    <Window x={210} />
    <Window x={1390} />
    {/* Stone frame around the door */}
    <path
      d="M590 740V350Q590 140 800 140t210 210v390H950V360Q950 210 800 210T650 360v380z"
      fill="#a08a78"
      stroke={LINE}
      strokeWidth="6"
    />
    <path
      d="M590 640h60M590 540h60M590 440h60M950 640h60M950 540h60M950 440h60M606 290l58 24M664 196l34 50M936 196l-34 50M994 290l-58 24"
      stroke="#5d4a40"
      strokeWidth="5"
    />
    <path d="M762 132h76l-12 92h-52z" fill="#b9a491" stroke={LINE} strokeWidth="6" />
    <g transform="translate(800 178) scale(0.8)">
      <KrampusHead fill="#5d4a40" cut="#ffcf5a" />
    </g>
    <path
      d="M584 330Q590 128 760 122q40-16 80 0 170 6 176 208-14-22-22-4-8-150-150-166-44-18-88 0-142 16-150 166-8-18-22 4z"
      fill="#eef3f8"
    />
    <Lantern x={520} />
    <Lantern x={1080} />
    {/* Steps, then the snow of the yard */}
    {[
      [470, 730, 660, 40],
      [410, 768, 780, 44],
      [340, 810, 920, 50],
    ].map(([x, y, w, h]) => (
      <g key={y}>
        <path d={`M${x} ${y}h${w}v${h}H${x}z`} fill="#7f6c60" stroke={LINE} strokeWidth="6" />
        <path d={`M${x + 3} ${y + 3}h${w - 6}v12H${x + 3}z`} fill="#a89484" />
        <path d={`M${x - 4} ${y + 3}q60-18 130-4l-20 15q-50-6-110 4zM${x + w + 4} ${y + 3}q-60-18-130-4l20 15q50-6 110 4z`} fill="#eef3f8" />
      </g>
    ))}
    <path d="M0 740q170-34 330 22 60 40 40 98h860q-20-58 40-98 160-56 330-22v160H0z" fill="#b9c3da" />
    <path d="M0 780q150-30 290 16 90 54 130 64h760q40-10 130-64 140-46 290-16v120H0z" fill="#dbe3f1" />
    <path d="M0 0h1600v900H0z" fill="url(#po-dusk)" />
  </>
);
