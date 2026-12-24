import React from 'react';
import { KrampusHead } from '../FilmReel';
import '../../styles/doorsDisplay.css';

/*
 * The doors of the twelve-door hall, drawn on a 150 x 178 grid. `DoorDefs` holds the shared
 * gradients and has to be on the page once for the other parts to find them.
 */
const OPENING = 'M15 178V74Q15 17 75 17T135 74V178z';

export const DoorDefs: React.FC = () => (
  <svg width="0" height="0" aria-hidden="true" className="dr-defs">
    <defs>
      <radialGradient id="dr-inside-good" cx="50%" cy="58%" r="75%">
        <stop offset="0" stopColor="#ffd98a" />
        <stop offset="0.4" stopColor="#d08a2e" />
        <stop offset="1" stopColor="#4a240c" />
      </radialGradient>
      <radialGradient id="dr-inside-trap" cx="50%" cy="55%" r="75%">
        <stop offset="0" stopColor="#a5121e" />
        <stop offset="0.5" stopColor="#560a10" />
        <stop offset="1" stopColor="#1c0507" />
      </radialGradient>
      <linearGradient id="dr-inside-plain" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1b1214" />
        <stop offset="1" stopColor="#3a2a28" />
      </linearGradient>
      <linearGradient id="dr-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8f5a30" />
        <stop offset="1" stopColor="#65391b" />
      </linearGradient>
    </defs>
  </svg>
);

/** Stones around the doorway, with snow on the sill of the arch. */
export const DoorFrame: React.FC = () => (
  <g>
    <path
      d="M2 178V72Q2 3 75 3T148 72V178H135V74Q135 17 75 17T15 74V178z"
      fill="#8a7a70"
      stroke="#1a1012"
      strokeWidth="2.5"
    />
    <path
      d="M2 150h13M2 122h13M2 94h13M4 62l13 4M13 38l11 8M31 18l7 11M55 6l3 12M95 6l-3 12M119 18l-7 11M137 38l-11 8M146 62l-13 4M148 94h-13M148 122h-13M148 150h-13"
      stroke="#3b2c2c"
      strokeWidth="2"
    />
    <path
      d="M28 19Q46 3 75 2t47 17q-8-3-13-5t-11 0-10-4-13 2-13-2-11 4-11 1-12 4z"
      fill="#eef3fa"
    />
  </g>
);

/** What shows behind an open door. */
export const DoorInside: React.FC<{ look: 'good' | 'trap' | 'plain' }> = ({ look }) => (
  <g>
    <path d={OPENING} fill={`url(#dr-inside-${look})`} />
    {look === 'good' && (
      <path
        d="M75 104 40 20l16-3zM75 104l-9-88h18zM75 104l19-87 16 4zM75 104 16 62l5-14zM75 104l59-42-5-14z"
        fill="#fff3c4"
        opacity="0.28"
      />
    )}
    {look === 'trap' && (
      <g transform="translate(75 92) scale(1.5)" opacity="0.75">
        <KrampusHead fill="#1c0507" cut="#ff6a4d" />
      </g>
    )}
  </g>
);

/** The leaf after it has swung in, seen edge on. */
export const DoorLeafAjar: React.FC = () => (
  <g>
    <path d="M15 178V74q0-18 6-30l13 16V170z" fill="#5a3218" stroke="#1a1012" strokeWidth="2" />
    <path d="M24 56V174M15 92l19 6M15 150l19-4" stroke="#24140c" strokeWidth="2.5" fill="none" />
  </g>
);

/** Marks that earlier visitors left. They only follow the door's place, never its answer. */
const MARKS: React.ReactNode[] = [
  <path key="claws" d="M104 118q-10 20-15 44M114 120q-9 20-14 44M124 124q-8 18-13 40" />,
  <path key="bolts" d="M30 164h16M38 156v16" />,
  <path key="hoof" d="M34 172c-8-2-10-14-4-22 5 3 7 12 4 22zM42 172c8-2 10-14 4-22-5 3-7 12-4 22z" />,
  <path key="tally" d="M100 154v14M106 154v14M112 154v14M118 154v14M96 166l26-10" />,
  <path key="crack" d="M46 178l5-14-7-8 6-12" />,
];

/** The closed leaf: planks, iron straps, a ring to pull. */
export const DoorLeaf: React.FC<{ variant?: number }> = ({ variant = 0 }) => (
  <g>
    <path d={OPENING} fill="url(#dr-wood)" />
    <path
      d="M35 178V37M55 178V22M75 178V17M95 178V22M115 178V37"
      stroke="#3d2110"
      strokeWidth="2"
    />
    <path
      d="M25 90v30M45 60v22M65 130v36M85 40v26M105 92v40M125 70v26"
      stroke="#4b2912"
      strokeWidth="1"
    />
    <g fill="none" stroke="#2f190b" strokeWidth="2.6" strokeLinecap="round">
      {MARKS[variant % MARKS.length]}
    </g>
    <g fill="#241b1c" stroke="#0f090a" strokeWidth="1">
      <path d="M15 60h78q10 0 10-7-6 3-10-1 9-7 15 1 3 9-7 15H15z" />
      <path d="M15 152h78q10 0 10-7-6 3-10-1 9-7 15 1 3 9-7 15H15z" />
    </g>
    <g fill="#75676a">
      {[24, 46, 68, 88].map((x) => (
        <React.Fragment key={x}>
          <circle cx={x} cy="64" r="2.2" />
          <circle cx={x} cy="156" r="2.2" />
        </React.Fragment>
      ))}
    </g>
    <path d={OPENING} fill="none" stroke="#1a1012" strokeWidth="2" />
  </g>
);

const CROSSED = ['M17 76 133 168', 'M133 76 17 168'];
const HANGING = ['M16 134Q75 178 134 134'];

/** Chains over a shut door: crossed, or hanging low so that a note above them stays readable. */
export const DoorChains: React.FC<{ isLow?: boolean }> = ({ isLow = false }) => (
  <g>
    {(isLow ? HANGING : CROSSED).map((d) => (
      <g key={d} fill="none" strokeLinecap="round">
        <path d={d} stroke="#120c0d" strokeWidth="9" />
        <path d={d} stroke="#a79c98" strokeWidth="6" strokeDasharray="7 8" />
        <path d={d} stroke="#6d6262" strokeWidth="2.5" />
      </g>
    ))}
  </g>
);

export const DoorSvg: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <svg viewBox="0 0 150 178" aria-hidden="true" className={`dr-svg ${className}`}>
    {children}
  </svg>
);

const Flame: React.FC<{ isLit: boolean }> = ({ isLit }) => (
  <svg viewBox="0 0 20 34" aria-hidden="true">
    <path d="M8 18h4l-1 15H9z" fill="#7a4a26" stroke="#1a1012" />
    {isLit ? (
      <>
        <path d="M10 0q8 8 7 13-1 7-7 7t-7-7q0-3 3-6 1 2 2 2 2-4 2-9z" fill="#f0761c" />
        <path d="M10 8q4 4 4 7t-4 4-4-4q0-3 4-7z" fill="#ffe07a" />
      </>
    ) : (
      <path d="M5 13h10v6H5zM9 11q-3-3 0-5t0-5" fill="#4b4142" stroke="#8d8385" strokeWidth="1.5" />
    )}
  </svg>
);

const MAX_DRAWN_TORCHES = 6;

/** A team's torches, one drawing each while they fit. */
export const Torches: React.FC<{ count: number }> = ({ count }) => (
  <span className={`dr-torches ${count <= 1 ? 'is-low' : ''}`} aria-label={`ไฟ ${count} ดวง`}>
    {count > MAX_DRAWN_TORCHES ? (
      <>
        <Flame isLit />
        <b>{count} ดวง</b>
      </>
    ) : count > 0 ? (
      Array.from({ length: count }, (_, i) => <Flame key={i} isLit />)
    ) : (
      <>
        <Flame isLit={false} />
        <b>ไฟดับ</b>
      </>
    )}
  </span>
);

/** Rows of rough stones, lit from the middle. */
export const HallWall: React.FC = () => (
  <svg className="dr-wall" aria-hidden="true" preserveAspectRatio="none">
    <defs>
      <pattern id="dr-stones" width="160" height="96" patternUnits="userSpaceOnUse">
        <path fill="#1d1518" d="M0 0h160v96H0z" />
        <g fill="#33272b">
          <path d="M2 3 51 2l1 27-49 1zM56 3l44-1 1 28-45-1zM105 2l52 1v26l-51 1z" />
          <path d="M-22 34h46v28h-46zM28 35l57-1v28l-56-1zM90 34l44 1-1 27H90zM138 35h46v27h-46z" />
          <path d="M3 67l60-1v27l-60 1zM68 66l37 1v27H68zM110 67l47-1v27l-46 1z" />
        </g>
        <g fill="#3e3034">
          <path d="M56 3l44-1 1 28-45-1zM90 34l44 1-1 27H90zM3 67l60-1v27l-60 1z" />
        </g>
      </pattern>
      <radialGradient id="dr-wall-light" cx="50%" cy="45%" r="70%">
        <stop offset="0" stopColor="#e08a35" stopOpacity="0.28" />
        <stop offset="0.6" stopColor="#5a2a18" stopOpacity="0.12" />
        <stop offset="1" stopColor="#080406" stopOpacity="0.75" />
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#dr-stones)" />
    <rect width="100%" height="100%" fill="url(#dr-wall-light)" />
  </svg>
);
