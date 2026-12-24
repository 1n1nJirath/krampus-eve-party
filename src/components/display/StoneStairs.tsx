import React from 'react';

/*
 * The 25 stone steps to the throne, seen from the side and slightly above. All sizes are stage units
 * (100 x 56.25, y up), so the climbers stand on what is drawn.
 */
const LAST_STEP = 25;
const STEPS = Array.from({ length: LAST_STEP }, (_, i) => i + 1);
const INK = '#170c08';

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

const Flame: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${56.25 - y}) scale(0.8)`}>
    <circle r="3.4" cy="-1" fill="url(#sc-glow)" />
    <path d="M0 .3C-1 .2-1.1-.9-.5-1.7C-.3-2.2-.2-2.6 0-3.1C.3-2.2 1.2-1.3.9-.5C.8 0 .5 .3 0 .3Z" fill="#ff8a24" />
    <path d="M0 .2C-.5 .1-.5-.6-.1-1.4C.4-.9.6-.1 0 .2Z" fill="#ffe58a" />
  </g>
);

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

const Moon: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${56.25 - y})`}>
    <circle r="2.7" fill="#f3e6bd" />
    <path d="M.6-2.6a2.7 2.7 0 0 1 0 5.2a3.6 3.6 0 0 0 0-5.2" fill="#c9b98d" />
    <circle cx="-.9" cy="-.6" r=".5" fill="#dccd9f" />
    <circle cx="-.2" cy="1" r=".34" fill="#dccd9f" />
  </g>
);

const GothicWindow: React.FC<{ x: number; y: number; hasMoon?: boolean }> = ({ x, y, hasMoon }) => (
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
      <radialGradient id="sc-glow">
        <stop offset="0" stopColor="#ffb84a" stopOpacity="0.75" />
        <stop offset="1" stopColor="#ff8a24" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sc-throne-glow">
        <stop offset="0" stopColor="#ffc868" stopOpacity="0.62" />
        <stop offset="1" stopColor="#ffb040" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="sc-embers" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e65a18" stopOpacity="0" />
        <stop offset="1" stopColor="#ff6a1c" stopOpacity="0.8" />
      </linearGradient>
      <Masonry />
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
            <path d={poly(back(a, 0.2), back(a, 0.8), back(c, 0.8), back(c, 0.2))} fill="#6f0d18" />
            <path d={poly(back(a, 0.2), back(b, 0.2), back(b, 0.8), back(a, 0.8))} fill="#b32130" />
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
            <StepNumber step={step} x={x + WIDTH / 2} y={y - (step % 5 === 0 ? 2.75 : 2.3)} />
          </Step>
        );
      })}
    </Scene>
  );
};
