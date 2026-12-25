import React from 'react';
import { MYSTERY_STEPS } from '../../logic/stairsPranks';
import { CastleDefs, Flame, GothicWindow, INK } from './castleParts';

/*
 * The 25 stone steps to the throne, seen from the side and slightly above. All sizes are stage units
 * (100 x 56.25, y up), so the climbers stand on what is drawn.
 */
const LAST_STEP = 25;
const STEPS = Array.from({ length: LAST_STEP }, (_, i) => i + 1);
type Point = readonly [number, number];
const poly = (...points: Point[]) =>
  `M${points.map(([x, y]) => `${x.toFixed(2)} ${(56.25 - y).toFixed(2)}`).join('L')}Z`;
const line = (...points: Point[]) => poly(...points).slice(0, -1);
const rand = (seed: number) => {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

const Scene: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg aria-hidden="true" viewBox="0 0 100 56.25" className="sc">
    {children}
  </svg>
);

const Step: React.FC<{ step: number; krampusStep: number; children: React.ReactNode }> = ({
  step,
  krampusStep,
  children,
}) => (
  <g
    className={`sc-step ${step < krampusStep ? 'is-broken' : ''}`}
    style={{ '--tilt': `${step % 2 ? -9 : 11}deg` } as React.CSSProperties}
  >
    {children}
  </g>
);

const StepNumber: React.FC<{ step: number; x: number; y: number }> = ({ step, x, y }) => (
  <text
    className="sc-number"
    x={x}
    y={56.25 - y}
    fontSize={step % 5 === 0 ? 2.1 : 1.4}
    fill={step % 5 === 0 ? '#ffd05c' : '#f0dfc4'}
  >
    {step}
  </text>
);

const WIDTH = 2.6;
const DEPTH: Point = [-6, 3];
const FIRST_LEFT = 20.6;
const FLOOR_CENTER = 16.6;
const LANDING_X = FIRST_LEFT + LAST_STEP * WIDTH;
const back = ([x, y]: Point, t = 1): Point => [x + DEPTH[0] * t, y + DEPTH[1] * t];

const stoneHeight = (step: number) => 2.4 + step * 1.08;

/** Where to stand on a step. Step 0 is the floor, and `depth` runs from the near edge (0) to the far one (1). */
export const stairSpot = (step: number, depth: number) => {
  const firstCenter = FIRST_LEFT + WIDTH / 2;
  const x =
    step >= 1
      ? firstCenter + (step - 1) * WIDTH
      : FLOOR_CENTER + step * (firstCenter - FLOOR_CENTER);
  const [sx, sy] = back([x, stoneHeight(step)], depth);
  return { x: sx, y: sy };
};
/** How far a team moves sideways when it stands at the far edge instead of the near one. */
export const STAIR_DEPTH_WIDTH = -DEPTH[0];
export const THRONE_SPOT = { x: 91.4, y: stoneHeight(LAST_STEP) + 0.6 };

const RUBBLE = poly(
  [FIRST_LEFT, -40],
  ...STEPS.flatMap((step): Point[] => {
    const x = FIRST_LEFT + (step - 1) * WIDTH;
    const y = 1.2 + rand(step + 20) * 2.6;
    return [
      [x, y],
      [x + 1.5 + rand(step + 50), y + (rand(step + 70) - 0.5) * 0.7],
    ];
  }),
  [LANDING_X, -40]
);
const LOOSE_BLOCKS = STEPS.filter((step) => step % 2 === 0).map((step) => ({
  x: FIRST_LEFT + (step - 1) * WIDTH + rand(step) * 1.6,
  y: 2.1 + rand(step + 30) * 1.2,
  turn: (rand(step + 60) - 0.5) * 60,
  size: 0.7 + rand(step + 90) * 0.5,
}));

export const StairwellBack: React.FC = () => (
  <Scene>
    <defs>
      <CastleDefs />
      <radialGradient id="sc-throne-glow">
        <stop offset="0" stopColor="#ffc868" stopOpacity="0.62" />
        <stop offset="1" stopColor="#ffb040" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="sc-embers" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e65a18" stopOpacity="0" />
        <stop offset="1" stopColor="#ff6a1c" stopOpacity="0.8" />
      </linearGradient>
      <linearGradient id="sc-wall-shade" x1="0" y1="26" x2="0" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#120a08" stopOpacity="0" />
        <stop offset="1" stopColor="#120a08" stopOpacity="0.72" />
      </linearGradient>
    </defs>
    <GothicWindow x={44} y={24} hasMoon />
    <GothicWindow x={62} y={31} />
    <circle cx="92" cy="17" r="21" fill="url(#sc-throne-glow)" />
    <rect x="-60" y="36" width="220" height="60" fill="url(#sc-embers)" />
    {/* what is left of the steps Krampus has smashed */}
    <path d={RUBBLE} fill="url(#sc-wall)" stroke={INK} strokeWidth="0.3" strokeLinejoin="round" />
    {LOOSE_BLOCKS.map(({ x, y, turn, size }) => (
      <g key={x} transform={`translate(${x} ${56.25 - y}) rotate(${turn}) scale(${size})`}>
        <path d="M-1.3-.7L1.1-.8L1.4.6L-1.2.8Z" fill="#7d6b5e" stroke={INK} strokeWidth=".26" strokeLinejoin="round" />
        <path d="M-1-.4L.8-.5" stroke="#b5a18d" strokeWidth=".16" strokeLinecap="round" />
      </g>
    ))}
    {/* floor */}
    <path d={poly([-60, 2.4], [-60, 5.8], [16, 5.8], [22, 2.4])} fill="#6b594d" />
    <path d={poly([-60, 2.4], [22, 2.4], [22, -40], [-60, -40])} fill="url(#sc-wall)" />
    <path d={line([-60, 2.4], [21, 2.4])} stroke={INK} strokeWidth="0.35" />
    <path d={`${line([3, 2.4], [-3, 5.8])}${line([11, 2.4], [5, 5.8])}`} stroke="#33271f" strokeWidth="0.25" />
  </Scene>
);

/** The toothed edge of the wall where the steps before this one have been torn off. */
const tornEdge = (x: number, top: number) => {
  const points: Point[] = [[x + 0.1, top]];
  for (let y = top, i = 0; y > -8; y -= 2, i++) {
    const out = i % 2 === 0 ? 0.3 + rand(i + x) * 0.5 : 1.1 + rand(i + x) * 0.9;
    points.push([x - out, y], [x - out, y - 2]);
  }
  return poly(...points, [x + 0.1, -10]);
};

export const StoneStairs: React.FC<{ krampusStep: number }> = ({ krampusStep }) => {
  const firstStanding = Math.max(1, Math.ceil(krampusStep));
  return (
    <Scene>
      {/* the balustrade at the far edge */}
      {STEPS.map((step) => {
        const y = stoneHeight(step);
        const x = FIRST_LEFT + (step - 1) * WIDTH;
        const [bx, by] = back([x, y]);
        const isPost = step % 5 === 0;
        return (
          <Step key={step} step={step} krampusStep={krampusStep}>
            <g stroke={INK} strokeWidth="0.24" strokeLinejoin="round">
              <path d={poly([bx + 0.75, by], [bx + 1.85, by], [bx + 1.55, by + 1.4], [bx + 1.85, by + 3.2], [bx + 0.75, by + 3.2], [bx + 1.05, by + 1.4])} fill="#6f5e53" />
              <path d={poly([bx, by + 3], [bx + WIDTH, by + 4.08], [bx + WIDTH, by + 5], [bx, by + 3.95])} fill="#8f7c6d" />
              {isPost && (
                <>
                  <path d={poly([bx + 0.4, by - 0.2], [bx + 2.4, by - 0.2], [bx + 2.4, by + 5.6], [bx + 0.4, by + 5.6])} fill="#7d6b5e" />
                  <path d={poly([bx, by + 5.5], [bx + 2.8, by + 5.5], [bx + 2.5, by + 6.3], [bx + 0.3, by + 6.3])} fill="#a08c7b" />
                  <path d={poly([bx + 0.9, by + 6.3], [bx + 1.9, by + 6.3], [bx + 1.9, by + 8], [bx + 0.9, by + 7.8])} fill="#efe2c2" />
                </>
              )}
            </g>
            {isPost && <Flame x={bx + 1.4} y={by + 8.2} />}
          </Step>
        );
      })}
      {/* landing */}
      <g strokeLinejoin="round">
        <path d={poly([LANDING_X, stoneHeight(25)], back([LANDING_X, stoneHeight(25)]), [150, stoneHeight(25) + 3], [150, stoneHeight(25)])} fill="#8f7c6d" />
        <path d={poly([LANDING_X, stoneHeight(25)], [150, stoneHeight(25)], [150, -40], [LANDING_X, -40])} fill="url(#sc-wall)" />
        <path d={poly([LANDING_X, stoneHeight(25)], [150, stoneHeight(25)], [150, -40], [LANDING_X, -40])} fill="url(#sc-wall-shade)" />
        <path d={poly([LANDING_X, stoneHeight(25)], [150, stoneHeight(25)], [150, stoneHeight(25) - 0.9], [LANDING_X, stoneHeight(25) - 0.9])} fill="#b09c89" stroke={INK} strokeWidth="0.24" />
      </g>
      {[...STEPS].reverse().map((step) => {
        const y = stoneHeight(step);
        const low = y - 1.08;
        const x = FIRST_LEFT + (step - 1) * WIDTH;
        const a: Point = [x, y];
        const b: Point = [x + WIDTH + 0.04, y];
        const c: Point = [x, low];
        const chip = 0.15 + rand(step) * 0.35;
        const isMystery = MYSTERY_STEPS.includes(step);
        return (
          <Step key={step} step={step} krampusStep={krampusStep}>
            {step > 1 && step === firstStanding && (
              <path d={tornEdge(x, y - 0.9)} fill="url(#sc-wall)" stroke={INK} strokeWidth="0.3" strokeLinejoin="round" />
            )}
            <path d={poly(b, [b[0], -40], [x, -40], a)} fill="url(#sc-wall)" />
            <path d={poly(b, [b[0], -40], [x, -40], a)} fill="url(#sc-wall-shade)" />
            {/* riser, tread and the carpet over both */}
            <path d={poly(a, back(a), back(c), c)} fill="#4b3c35" />
            <path d={poly(a, b, back(b), back(a))} fill={step % 2 ? '#a28e7d' : '#998573'} />
            <path d={poly(back(a, 0.2), back(a, 0.8), back(c, 0.8), back(c, 0.2))} fill={isMystery ? '#3b1a63' : '#6f0d18'} />
            <path d={poly(back(a, 0.2), back(b, 0.2), back(b, 0.8), back(a, 0.8))} fill={isMystery ? '#7a3fc0' : '#b32130'} />
            <path
              d={`${line(back(c, 0.26), back(a, 0.26), back(b, 0.26))}${line(back(c, 0.74), back(a, 0.74), back(b, 0.74))}`}
              fill="none"
              stroke="#e0ab48"
              strokeWidth="0.2"
            />
            <path d={`${line(a, back(a))}${line(c, back(c))}`} stroke={INK} strokeWidth="0.2" />
            <path d={line(mix(a, back(a), 0.02), mix(a, back(a), 0.19))} stroke="#dcc9b2" strokeWidth="0.2" />
            {/* the slab end */}
            <path
              d={poly([x - 0.3, y], [b[0], y], [b[0], y - 0.85], [x + chip, y - 0.85], [x - 0.3, y - 0.6])}
              fill="#b5a18d"
              stroke={INK}
              strokeWidth="0.24"
              strokeLinejoin="round"
            />
            <path d={line([x, y - 0.24], [x + 1.4 + rand(step + 9) * 0.8, y - 0.24])} stroke="#e8d8c0" strokeWidth="0.16" strokeLinecap="round" />
            {isMystery && (
              <text className="sc-number sc-what" x={x + WIDTH / 2 - 3} y={56.25 - y - 1}>
                ?
              </text>
            )}
            <StepNumber step={step} x={x + WIDTH / 2} y={y - (step % 5 === 0 ? 2.75 : 2.3)} />
          </Step>
        );
      })}
    </Scene>
  );
};
