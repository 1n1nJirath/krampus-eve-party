import React from 'react';
import { DARE_WHEEL_SLICES } from '../../logic/game4';
import { KrampusHead } from '../FilmReel';
import { INK } from './castleParts';
import { withoutLeadingEmoji } from './DoorsRoomDisplay';
import { PLATFORM } from './executionArt';
import { CandleIcon, SkullIcon } from './gallowsIcons';

/** Middle and size of the wheel in the execution hall, in stage units. */
export const WHEEL = { x: 66, y: 27.6, r: 18 };
const WEDGE = 360 / DARE_WHEEL_SLICES.length;
const RIM = 1.9;
const FACE = WHEEL.r - RIM;

const at = (deg: number, r: number) =>
  `${(Math.sin((deg * Math.PI) / 180) * r).toFixed(2)} ${(-Math.cos((deg * Math.PI) / 180) * r).toFixed(2)}`;

/** The part that turns, around its own middle. Drawn once: turning it is a transform. */
export const WheelFace = React.memo(() => (
  <g>
    <circle r={WHEEL.r} fill="#76492a" stroke={INK} strokeWidth=".4" />
    <circle r={WHEEL.r - 0.5} fill="none" stroke="#9a6438" strokeWidth=".4" />
    <circle r={FACE} fill={INK} />
    {DARE_WHEEL_SLICES.map((slice, i) => {
      const isSpared = slice.result === 'SURVIVE';
      const label = withoutLeadingEmoji(slice.shortLabel);
      // Vowels and tone marks above or below a letter take no width
      const letters = label.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length;
      return (
        <g key={slice.id} transform={`rotate(${(i + 0.5) * WEDGE})`}>
          <path
            d={`M0 0L${at(-WEDGE / 2, FACE - 0.2)}A${FACE} ${FACE} 0 0 1 ${at(WEDGE / 2, FACE - 0.2)}z`}
            fill={isSpared ? '#2f6741' : '#94131f'}
            stroke="#d9a441"
            strokeWidth=".34"
          />
          <path
            d={`M${at(-WEDGE / 2 + 2.5, FACE - 1)}A${FACE} ${FACE} 0 0 1 ${at(WEDGE / 2 - 2.5, FACE - 1)}`}
            fill="none"
            stroke={isSpared ? '#79b27a' : '#e0525a'}
            strokeWidth=".3"
            strokeLinecap="round"
          />
          <svg x="-2.7" y={-FACE + 1.7} width="5.4" height="5.4" viewBox="0 0 12 12" fontSize="10">
            {isSpared ? <CandleIcon /> : <SkullIcon />}
          </svg>
          <text y={-FACE + 8.8} textAnchor="middle" fontSize={Math.min(1.3, 8.4 / letters)} fill="#fff3d6">
            {label}
          </text>
          <g transform={`rotate(${WEDGE / 2})`}>
            <circle cy={-(WHEEL.r - RIM / 2)} r=".62" fill="#e9b64a" stroke={INK} strokeWidth=".2" />
            <circle cx="-.16" cy={-(WHEEL.r - RIM / 2) - 0.18} r=".18" fill="#fff6d2" />
          </g>
        </g>
      );
    })}
  </g>
));
WheelFace.displayName = 'WheelFace';

/** The machine behind the wheel, and the rope from it to the blade over the accused. */
export const WheelFrame: React.FC<{ gallowsX: number; gallowsTop: number }> = ({
  gallowsX,
  gallowsTop,
}) => {
  const { x, y, r } = WHEEL;
  const foot = PLATFORM.front + 1.4;
  return (
    <g stroke={INK} strokeWidth=".36" strokeLinejoin="round">
      <defs>
        <radialGradient id="ex-wheel-shade" cx=".36" cy=".26" r=".8">
          <stop offset="0" stopColor="#ffe9bd" stopOpacity=".3" />
          <stop offset=".42" stopColor="#ffe9bd" stopOpacity="0" />
          <stop offset="1" stopColor="#0b0504" stopOpacity=".56" />
        </radialGradient>
      </defs>
      <ellipse cx={x + 1} cy={foot + 0.6} rx="23" ry="2.4" fill="#0b0605" opacity=".55" stroke="none" />
      {/* the rope over two pulleys */}
      <path d={`M${gallowsX} ${gallowsTop - 1}V${gallowsTop - 6}L${x - 4} ${y - r - 5.4}`} fill="none" strokeWidth="1" />
      <path d={`M${gallowsX} ${gallowsTop - 1}V${gallowsTop - 6}L${x - 4} ${y - r - 5.4}`} fill="none" stroke="#c8a468" strokeWidth=".6" strokeDasharray=".6 .2" />
      {[[gallowsX, gallowsTop - 6], [x - 4, y - r - 5.4]].map(([cx, cy]) => (
        <g key={cx}>
          <circle cx={cx} cy={cy} r="1.5" fill="#76492a" />
          <circle cx={cx} cy={cy} r=".5" fill="#d9a441" strokeWidth=".2" />
        </g>
      ))}
      {/* legs and top beam */}
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${x} 0) scale(${side} 1)`}>
          <path d={`M4 ${y - r - 4.6}H7L22.6 ${foot}H17.4Z`} fill="#4a2b18" />
          <path d={`M5.6 ${y - r - 4}L20 ${foot - 1}`} stroke="#76492a" strokeWidth=".7" />
        </g>
      ))}
      <path d={`M${x - 24.6} ${foot - 1.2}H${x + 24.6}L${x + 25.6} ${foot + 1.4}H${x - 25.6}Z`} fill="#76492a" />
      <path d={`M${x - 24} ${foot - 0.7}H${x + 24}`} stroke="#9a6438" strokeWidth=".4" />
      <path d={`M${x - 9} ${y - r - 6.6}H${x + 9}V${y - r - 3.6}H${x - 9}Z`} fill="#76492a" />
      <path d={`M${x - 8.6} ${y - r - 6}H${x + 8.6}`} stroke="#9a6438" strokeWidth=".4" />
      {/* the thickness of the wheel, turned a little away from us */}
      <circle cx={x + 1.5} cy={y + 0.7} r={r} fill="#3a2114" />
      <circle cx={x + 0.8} cy={y + 0.4} r={r} fill="#54331d" stroke="none" />
    </g>
  );
};

/** What stays still in front of the wheel: light on it, its hub, the pointer and the crank. */
export const WheelFront: React.FC<{
  pointerRef?: React.Ref<SVGGElement>;
  isTurning: boolean;
}> = ({ pointerRef, isTurning }) => {
  const { x, y, r } = WHEEL;
  return (
    <g stroke={INK} strokeWidth=".32" strokeLinejoin="round">
      <circle cx={x} cy={y} r={r} fill="url(#ex-wheel-shade)" stroke="none" />
      <g transform={`translate(${x} ${y})`}>
        <circle cx=".4" cy=".5" r="4.5" fill="#1c100b" stroke="none" opacity=".6" />
        <circle r="4.2" fill="#7d4c17" />
        <circle r="3.5" fill="#d9a441" />
        <circle r="2.9" fill="#4a0b12" strokeWidth=".2" />
        <g transform="translate(0 .1) scale(.078)" stroke="none">
          <KrampusHead fill="#f3cf74" cut="#4a0b12" />
        </g>
      </g>
      {/* belt and crank */}
      <g transform={`translate(${x + r + 5} ${PLATFORM.stand - 4.6})`}>
        <path d="M-1.4 0L-.6 8H1.6L1.4 0Z" fill="#4a2b18" />
        <g className={isTurning ? 'ex-crank' : undefined}>
          <circle r="2.1" fill="#3b3634" />
          <path d="M-.4 0H.4L.5-4.2H-.5Z" fill="#7f7671" />
          <path d="M-.9-4.8H1.9V-3.8H-.9Z" fill="#9a6438" />
        </g>
      </g>
      {/* snow on the beam */}
      <path d={`M${x - 9.4} ${y - r - 6.4}q1-1.4 3-1.1q3-.9 6.4-.2q4-.7 6.6 .1q2-.4 2.8 1.2q-1 1-2 .1q-1.6 1.4-3 0q-3 1-5.4 .1q-1.4 1.6-2.8 0q-2.4 .9-3.4-.1q-1.2 .9-2.2-.1Z`} fill="#eef4f6" />
      {/* a blade for a pointer: its tip is the only thing that counts */}
      <g transform={`translate(${x} ${y - r - 3.6})`}>
        <g ref={pointerRef}>
          <path d="M-1.7 0H1.7L1.5 3.6L0 6.4L-1.5 3.6Z" fill="#aab4b6" />
          <path d="M-1.7 0H1.7V1H-1.7Z" fill="#3b3634" />
          <path d="M0 1V6.2L-1.4 3.5L-1.5 1Z" fill="#eef4f4" strokeWidth=".14" />
          <circle cy=".5" r=".32" fill="#d9a441" strokeWidth=".12" />
        </g>
      </g>
    </g>
  );
};
