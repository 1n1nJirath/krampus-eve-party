import { ROOM_NAMES, STAIRS } from '../../logic/stageNames';
import React from 'react';
import type { GameStage } from '../../types/game';
import { KrampusHead } from '../FilmReel';
import { Nail, Paper, WaxSeal } from './gateParts';

/*
 * Krampus's floor plan of the castle, in ink on old paper. The drawing uses a 580 x 510 grid;
 * the sheet is 58 x 51 stage units, so 10 grid steps are 1 unit.
 */
const INK = '#3b2412';
const FLOOR = '#efdfb8';

interface MapRoom {
  stage: GameStage;
  title: string;
  subtitle: string;
  /** Top left corner of the room, on the grid */
  x: number;
  y: number;
  tint: string;
  Drawing: React.FC;
}

const ROOM_W = 195;
const ROOM_H = 193;

/** Twelve doors in two rows. */
const DoorsDrawing: React.FC = () => (
  <>
    {Array.from({ length: 12 }, (_, i) => (
      <g key={i} transform={`translate(${23 + (i % 6) * 26} ${19 + Math.floor(i / 6) * 51})`}>
        <path d="M0 42V14Q0 0 9.5 0T19 14V42z" fill="#a8703a" stroke={INK} strokeWidth="2" />
        <path d="M6.5 5V42M12.5 5V42" stroke={INK} strokeWidth="0.8" />
        <circle cx="15.5" cy="25" r="1.5" fill={INK} />
      </g>
    ))}
  </>
);

/** A lit screen, a projector and three rows of seats. */
const CinemaDrawing: React.FC = () => (
  <>
    <path d="M97 112 42 24h110z" fill="#f6d88a" opacity="0.6" />
    <path d="M40 13h114v32H40z" fill="#fff6dc" stroke={INK} strokeWidth="2" />
    <path d="M40 10q-9 20-14 40h15zM154 10q9 20 14 40h-15z" fill="#a5121e" stroke={INK} strokeWidth="1.5" />
    {[60, 77, 94].map((y, row) => (
      <g key={y}>
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d="M0 11V4q0-4 4-4h7q4 0 4 4v7z"
            transform={`translate(${(row % 2 ? 36 : 30) + i * 21} ${y})`}
            fill="#a5121e"
            stroke={INK}
            strokeWidth="1.4"
          />
        ))}
      </g>
    ))}
  </>
);

const GEAR =
  'M-3-16h6l1 5 5 2 4-3 4 4-3 4 2 5 5 1v6l-5 1-2 5 3 4-4 4-4-3-5 2-1 5h-6l-1-5-5-2-4 3-4-4 3-4-2-5-5-1V2l5-1 2-5-3-4 4-4 4 3 5-2z';

/** A conveyor belt that turns back on itself, with presents on it, and two gears. */
const FactoryDrawing: React.FC = () => (
  <>
    <path
      d="M22 38h112q26 0 26 25t-26 25H22"
      fill="none"
      stroke={INK}
      strokeWidth="21"
    />
    <path d="M22 38h112q26 0 26 25t-26 25H22" fill="none" stroke="#9aa3a8" strokeWidth="17" />
    <path
      d="M22 38h112q26 0 26 25t-26 25H22"
      fill="none"
      stroke={INK}
      strokeWidth="17"
      strokeDasharray="1.2 9"
      opacity="0.6"
    />
    {[
      [38, 20, '#b3262a'],
      [78, 20, '#2f7a4c'],
      [116, 20, '#d9992b'],
      [92, 70, '#b3262a'],
      [52, 70, '#d9992b'],
    ].map(([x, y, fill]) => (
      <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
        <path d="M0 3h20v19H0z" fill={String(fill)} stroke={INK} strokeWidth="1.6" />
        <path d="M10 3v19M0 9h20M10 3Q3-5 2 0t8 3Q17-5 18 0t-8 3" fill="none" stroke="#fbeed0" strokeWidth="1.8" />
      </g>
    ))}
    <g fill="#c9a85a" stroke={INK} strokeWidth="1.6">
      <path d={GEAR} transform="translate(106 58) scale(0.72)" />
      <path d={GEAR} transform="translate(81 57) rotate(20) scale(0.5)" />
    </g>
  </>
);

/** The spiral stair of the last tower, seen from above, with the throne's crown in the middle. */
const StairsDrawing: React.FC = () => (
  <>
    <circle cx="97" cy="63" r="53" fill="#8d8279" stroke={INK} strokeWidth="2.4" />
    {Array.from({ length: 25 }, (_, i) => {
      const a = (i / 25) * Math.PI * 2 - Math.PI / 2;
      const b = ((i + 1) / 25) * Math.PI * 2 - Math.PI / 2;
      const at = (r: number, t: number) =>
        `${(97 + Math.cos(t) * r).toFixed(1)} ${(63 + Math.sin(t) * r).toFixed(1)}`;
      return (
        <path
          key={i}
          d={`M${at(22, a)}L${at(52, a)}A52 52 0 0 1 ${at(52, b)}L${at(22, b)}z`}
          fill={`hsl(24 12% ${34 + i * 1.6}%)`}
          stroke={INK}
          strokeWidth="1.2"
        />
      );
    })}
    <circle cx="97" cy="63" r="22" fill="#9c1c1c" stroke={INK} strokeWidth="2" />
    <path
      d="M83 73 81 54l9 7 7-11 7 11 9-7-2 19z"
      fill="#eab63f"
      stroke={INK}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </>
);

const ROOMS: MapRoom[] = [
  {
    stage: 'POLL_MINE',
    title: ROOM_NAMES[1],
    subtitle: 'หลังประตูมีอะไร ลองเปิดดูสิ~',
    x: 40,
    y: 238,
    tint: '#d9a35f',
    Drawing: DoorsDrawing,
  },
  {
    stage: 'TIMEJINX',
    title: ROOM_NAMES[2],
    subtitle: 'จำได้ไหมว่าเรื่องนี้เกิดปีไหน?',
    x: 40,
    y: 45,
    tint: '#cf7d6c',
    Drawing: CinemaDrawing,
  },
  {
    stage: 'QUIXORT',
    title: ROOM_NAMES[3],
    subtitle: 'เรียงของเล่นให้ถูกล่ะ~',
    x: 345,
    y: 238,
    tint: '#8fa8a6',
    Drawing: FactoryDrawing,
  },
  {
    stage: 'TRIVIA_MURDER',
    title: STAIRS,
    subtitle: 'ปีนให้ไว ข้าตามมาติดๆ~',
    x: 345,
    y: 45,
    tint: '#a393a0',
    Drawing: StairsDrawing,
  },
];

/* ---------- Hoof prints ---------- */
const HOOF =
  'M-.08-.78C-.36-.66-.6-.2-.5.3c.06.26.38.24.42 0zM.08-.78C.36-.66.6-.2.5.3c-.06.26-.38.24-.42 0zM-.34.62a.13.17 0 1 0 .01 0zM.34.62a.13.17 0 1 0 .01 0z';

export const Hoof: React.FC = () => (
  <svg viewBox="-0.9 -0.9 1.8 1.9" aria-hidden="true">
    <path d={HOOF} fill="currentColor" />
  </svg>
);

type Point = [x: number, y: number];

/** Prints along a curve from `a` to `c`, bending towards `b`, as [x, y, degrees]. */
function walk(a: Point, b: Point, c: Point, count: number): Array<[number, number, number]> {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const s = 1 - t;
    const dx = 2 * s * (b[0] - a[0]) + 2 * t * (c[0] - b[0]);
    const dy = 2 * s * (b[1] - a[1]) + 2 * t * (c[1] - b[1]);
    const len = Math.hypot(dx, dy);
    const side = i % 2 ? 5 : -5;
    return [
      s * s * a[0] + 2 * s * t * b[0] + t * t * c[0] - (dy / len) * side,
      s * s * a[1] + 2 * s * t * b[1] + t * t * c[1] + (dx / len) * side,
      (Math.atan2(dy, dx) * 180) / Math.PI + 90,
    ];
  });
}

/** `after` is the room that has to be finished before Krampus walks this way. */
const TRAILS: Array<{ after: GameStage | null; steps: Array<[number, number, number]> }> = [
  { after: null, steps: walk([290, 492], [290, 372], [243, 356], 9) },
  { after: 'POLL_MINE', steps: walk([246, 318], [276, 240], [246, 170], 8) },
  { after: 'TIMEJINX', steps: walk([250, 138], [305, 190], [336, 350], 11) },
  { after: 'QUIXORT', steps: walk([336, 312], [330, 236], [336, 140], 8) },
];

/* ---------- The building ---------- */
const WALLS =
  'M40 45H235M345 45H540V431H345M235 431H40V45M235 45H345M235 45V128M235 172V312M235 368V431M345 45V118M345 162V300M345 362V431M40 238H235M345 238H540M235 431H262M318 431H345';

const TOWERS: Point[] = [
  [40, 45],
  [540, 45],
  [40, 431],
  [540, 431],
];

/** Doors stand open into the hall: hinge, direction of the leaf, and the swing. */
const DOORWAYS = [
  'M235 128h30A32 32 0 0 1 235 172',
  'M235 312h30A34 34 0 0 1 235 368',
  'M345 118h-30A32 32 0 0 0 345 162',
  'M345 300h-30A34 34 0 0 0 345 362',
];

const PINE = 'M0-17 8-5H4L11 6H2v5h-4V6h-9L-4-5h-4z';
const PINES: Array<[x: number, y: number, size: number]> = [
  [388, 480, 1.1],
  [414, 489, 0.85],
  [440, 476, 1.25],
  [470, 488, 0.95],
  [500, 482, 1.1],
  [213, 484, 1],
  [188, 491, 0.8],
];

const Building: React.FC<{ clearedStages: GameStage[] }> = ({ clearedStages }) => (
  <svg viewBox="0 0 580 510" aria-hidden="true" className="gt-map-ink">
    <defs>
      {/* A shaky hand: moves every line by about a pixel */}
      <filter id="gt-shaky" x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="3" />
      </filter>
      <pattern id="gt-tiles" width="22" height="22" patternUnits="userSpaceOnUse">
        <path d="M0 0h11v11H0zM11 11h11v11H11z" fill="#b99b64" opacity="0.4" />
      </pattern>
    </defs>
    <g filter="url(#gt-shaky)">
      {/* Bridge over the ditch */}
      <path
        d="M14 449q130 26 246 7M320 456q116 19 246-7M14 458q130 26 246 7M320 465q116 19 246-7"
        fill="none"
        stroke="#6f93a3"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M262 436h56v64h-56z" fill="#b98a52" stroke={INK} strokeWidth="2.4" />
      <path d="M262 446h56M262 456h56M262 466h56M262 476h56M262 486h56" stroke={INK} strokeWidth="1.2" />

      {/* Floors */}
      <path d="M40 45h500v386H40z" fill={FLOOR} />
      <path d="M235 45h110v386H235z" fill="url(#gt-tiles)" />
      <path d="M268 62h44v369h-44z" fill="#b5433a" opacity="0.55" />
      <path d="M273 62v369M307 62v369" stroke="#7d1a16" strokeWidth="1.4" />
      {ROOMS.map((r) => (
        <g key={r.stage} className={clearedStages.includes(r.stage) ? 'gt-lights-out' : undefined}>
          <path d={`M${r.x} ${r.y}h${ROOM_W}v${ROOM_H}h-${ROOM_W}z`} fill={FLOOR} />
          <path d={`M${r.x} ${r.y}h${ROOM_W}v${ROOM_H}h-${ROOM_W}z`} fill={r.tint} opacity="0.42" />
        </g>
      ))}

      {/* Walls: a dark band, then stones laid along it */}
      {[
        { width: 13, stroke: INK, dash: undefined },
        { width: 9.5, stroke: '#c8ae7c', dash: '14 1.6' },
      ].map((line) => (
        <g
          key={line.width}
          fill="none"
          stroke={line.stroke}
          strokeWidth={line.width}
          strokeDasharray={line.dash}
        >
          <path d={WALLS} strokeLinecap={line.dash ? 'butt' : 'square'} />
        </g>
      ))}
      {TOWERS.map(([x, y]) => (
        <g key={`${x}-${y}`} fill="#e2cb98">
          <circle cx={x} cy={y} r="24" stroke={INK} strokeWidth="13" />
          <circle cx={x} cy={y} r="24" stroke="#c8ae7c" strokeWidth="9.5" strokeDasharray="14 1.6" />
        </g>
      ))}
      {TOWERS.map(([x, y]) => (
        <path
          key={`${x}-${y}`}
          d={`M${x} ${y + 13}V${y - 14}l15 5-15 6`}
          fill="#a5121e"
          stroke={INK}
          strokeWidth="1.8"
        />
      ))}
      <path d={DOORWAYS.join('')} fill="none" stroke={INK} strokeWidth="1.8" />

      {/* Furniture */}
      {ROOMS.map(({ stage, x, y, Drawing }) => (
        <g
          key={stage}
          transform={`translate(${x} ${y})`}
          className={clearedStages.includes(stage) ? 'gt-lights-out' : undefined}
        >
          <Drawing />
        </g>
      ))}

      {/* Outside */}
      {PINES.map(([x, y, size]) => (
        <path
          key={x}
          d={PINE}
          transform={`translate(${x} ${y}) scale(${size})`}
          fill="#5d7a5c"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      ))}
      <g transform="translate(104 480)">
        <circle r="19" fill={FLOOR} stroke={INK} strokeWidth="1.6" />
        <path d="M0-27 5-5 27 0 5 5 0 27-5 5-27 0-5-5z" fill="#c9a85a" stroke={INK} strokeWidth="1.6" />
        <path d="M0-27 5-5 0 0zM27 0 5 5 0 0zM0 27-5 5 0 0zM-27 0-5-5 0 0z" fill={INK} />
        <circle r="10" fill={FLOOR} stroke={INK} strokeWidth="1.4" />
        <g transform="scale(0.25)">
          <KrampusHead fill="#9c1c1c" cut={FLOOR} />
        </g>
      </g>
    </g>
  </svg>
);

export const CastleMap: React.FC<{ clearedStages: GameStage[] }> = ({ clearedStages }) => {
  const nextStage = ROOMS_IN_ORDER.find((stage) => !clearedStages.includes(stage));
  return (
    <div className="gt-map">
      <Paper w={58} h={51} seed={5} />
      <Nail className="is-left" />
      <Nail className="is-right" />
      <Building clearedStages={clearedStages} />
      {ROOMS.map((room) => {
        const isCleared = clearedStages.includes(room.stage);
        return (
          <div
            key={room.stage}
            className={`gt-room ${room.stage === nextStage ? 'is-next' : ''} ${isCleared ? 'is-cleared' : ''}`}
            style={
              {
                '--x': room.x / 10,
                '--y': room.y / 10,
                // The corner with the tower, which the glow leaves alone
                '--tower-x': room.x < 290 ? 0 : 1,
                '--tower-y': room.y < 200 ? 0 : 1,
              } as React.CSSProperties
            }
          >
            {isCleared && <WaxSeal />}
            <h2>{room.title}</h2>
            <p>{room.subtitle}</p>
          </div>
        );
      })}
      <svg viewBox="0 0 580 510" aria-hidden="true" className="gt-map-ink gt-map-trail">
        {TRAILS.map(({ after, steps }) => (
          <g key={after ?? 'gate'} className={!after || clearedStages.includes(after) ? 'is-walked' : ''}>
            {steps.map(([x, y, deg], i) => (
              <path key={i} d={HOOF} transform={`translate(${x} ${y}) rotate(${deg}) scale(9.5)`} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
};

const ROOMS_IN_ORDER = ROOMS.map((room) => room.stage);
