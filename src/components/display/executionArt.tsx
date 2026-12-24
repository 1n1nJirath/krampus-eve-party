import React from 'react';
import { CastleDefs, Flame, GothicWindow, INK } from './castleParts';

/*
 * The execution hall of game 4, drawn as one room. Sizes are stage units (100 x 56.25, y down), and
 * everything stands on the stone platform, whose top runs from PLATFORM.back to PLATFORM.front.
 */
export const PLATFORM = { back: 41, stand: 44.4, front: 46.4 };
const WOOD = '#76492a';
const WOOD_LIGHT = '#9a6438';
const WOOD_DARK = '#4a2b18';
const IRON = '#3b3634';
const IRON_LIGHT = '#7f7671';
const GOLD = '#d9a441';

export const HallSvg: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <svg aria-hidden="true" viewBox="0 0 100 56.25" className={`ex-layer ${className}`}>
    {children}
  </svg>
);

/** A Christmas garland hanging between two points. */
const Garland: React.FC<{ from: number; to: number; y: number; sag: number }> = ({
  from,
  to,
  y,
  sag,
}) => {
  const curve = `M${from} ${y}Q${(from + to) / 2} ${y + sag * 2} ${to} ${y}`;
  const count = Math.max(3, Math.round((to - from) / 3.2));
  return (
    <g fill="none" strokeLinecap="round">
      <path d={curve} stroke={INK} strokeWidth="1.9" />
      <path d={curve} stroke="#23452c" strokeWidth="1.4" />
      <path d={curve} stroke="#3f6f41" strokeWidth="1.7" strokeDasharray=".3 .75" />
      <path d={curve} stroke="#6b9a57" strokeWidth=".9" strokeDasharray=".22 1.1" />
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        const x = from + (to - from) * t;
        const drop = 4 * sag * t * (1 - t);
        return (
          <g key={i} transform={`translate(${x} ${y + drop + 0.7})`}>
            <circle r=".62" fill={i % 2 ? GOLD : '#c02330'} stroke={INK} strokeWidth=".18" />
            <circle cx="-.2" cy="-.22" r=".16" fill="#fff" opacity=".75" />
          </g>
        );
      })}
    </g>
  );
};

const Pillar: React.FC<{ x: number }> = ({ x }) => (
  <g stroke={INK} strokeWidth=".32" strokeLinejoin="round">
    <path d={`M${x - 3} -30V38H${x + 3}V-30Z`} fill="url(#ex-pillar)" />
    {[-20, -11, -2, 7, 16, 25, 34].map((y) => (
      <path key={y} d={`M${x - 3} ${y}Q${x} ${y + 1} ${x + 3} ${y}`} fill="none" stroke="#2b1d18" strokeWidth=".24" />
    ))}
    <path d={`M${x - 4} 37H${x + 4}L${x + 4.6} 41H${x - 4.6}Z`} fill="#6e5d52" />
    <path d={`M${x - 3.8} 37.5H${x + 3.8}`} stroke="#a08c7b" strokeWidth=".3" />
  </g>
);

const WallCandle: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g>
    <g stroke={INK} strokeWidth=".24" strokeLinejoin="round">
      <path d={`M${x} ${y + 3.6}Q${x + 0.2} ${y + 1.6} ${x} ${y + 0.4}`} fill="none" stroke={IRON_LIGHT} strokeWidth=".7" />
      <path d={`M${x - 1.7} ${y}H${x + 1.7}L${x + 1} ${y + 0.9}H${x - 1}Z`} fill={IRON} />
      <path d={`M${x - 0.65} ${y - 2.4}H${x + 0.65}V${y}H${x - 0.65}Z`} fill="#efe2c2" />
    </g>
    <Flame x={x} y={56.25 - y + 2.7} />
  </g>
);

const FLOOR_LINES = Array.from({ length: 27 }, (_, i) => (i - 13) * 9);
const FLOOR_ROWS = [41.6, 43.2, 45.6, 49, 54, 61, 71];

/** Wall, pillars, garlands and floor, with a moonlit window at every center. */
export const HallBack: React.FC<{ centers: number[] }> = ({ centers }) => (
  <HallSvg>
    <defs>
      <CastleDefs />
      <linearGradient id="ex-pillar">
        <stop offset="0" stopColor="#3b2e28" />
        <stop offset=".35" stopColor="#8b786a" />
        <stop offset="1" stopColor="#372a25" />
      </linearGradient>
      <linearGradient id="ex-floor" x1="0" y1="40" x2="0" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#3a2d27" />
        <stop offset="1" stopColor="#6d5a4e" />
      </linearGradient>
      <linearGradient id="ex-top" x1="0" y1={PLATFORM.back} x2="0" y2={PLATFORM.front} gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#7d6b5e" />
        <stop offset="1" stopColor="#b09c89" />
      </linearGradient>
      <linearGradient id="ex-moonbeam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#cfe6f2" stopOpacity=".42" />
        <stop offset="1" stopColor="#cfe6f2" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="ex-wall-light" cx="50" cy="26" r="62" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#120a08" stopOpacity=".12" />
        <stop offset="1" stopColor="#0b0605" stopOpacity=".86" />
      </radialGradient>
    </defs>
    <rect x="-60" y="-40" width="220" height="82" fill="url(#sc-wall)" />
    <rect x="-60" y="-40" width="220" height="82" fill="url(#ex-wall-light)" />
    {centers.map((x) => (
      <g key={x} transform={`translate(${x} 32) scale(1.72)`}>
        <g transform="translate(0 -56.25)">
          <GothicWindow x={0} y={0} hasMoon />
        </g>
      </g>
    ))}
    {[-8, 33, 67, 108].map((x) => (
      <WallCandle key={x} x={x} y={27} />
    ))}
    {[-24, 5, 95, 124].map((x) => (
      <Pillar key={x} x={x} />
    ))}
    <Garland from={-24} to={5} y={4} sag={4} />
    <Garland from={5} to={95} y={2} sag={2.6} />
    <Garland from={95} to={124} y={4} sag={4} />

    {/* flagstones running to the back wall */}
    <rect x="-60" y={PLATFORM.back - 0.4} width="220" height="60" fill="url(#ex-floor)" />
    <g stroke="#241913" strokeWidth=".26" fill="none">
      <path d={FLOOR_ROWS.map((y) => `M-60 ${y}H160`).join('')} />
      <path d={FLOOR_LINES.map((x) => `M${50 + x} 40.6L${50 + x * 3} 74`).join('')} />
      <path d={`M-60 ${PLATFORM.back - 0.4}H160`} stroke={INK} strokeWidth=".4" />
    </g>
  </HallSvg>
);

/** The stone platform with a step in front, a carpet and a pool of moonlight on it. */
export const Platform: React.FC<{ x: number; half: number }> = ({ x, half }) => {
  const { back, front } = PLATFORM;
  const slabs = Math.round(half / 4);
  return (
    <g stroke={INK} strokeWidth=".32" strokeLinejoin="round">
      <ellipse cx={x} cy={front + 4.6} rx={half + 11} ry="3" fill="#0b0605" opacity=".5" stroke="none" />
      <path d={`M${x - half - 2} ${front + 1.6}H${x + half + 2}L${x + half + 5} ${front + 3.2}H${x - half - 5}Z`} fill="url(#ex-top)" />
      <path d={`M${x - half - 5} ${front + 3.2}H${x + half + 5}V${front + 5.2}H${x - half - 5}Z`} fill="#56463d" />
      <path d={`M${x - half + 3} ${back}H${x + half - 3}L${x + half} ${front}H${x - half}Z`} fill="url(#ex-top)" />
      <path d={`M${x - half} ${front}H${x + half}V${front + 2.4}H${x - half}Z`} fill="#62524a" />
      <path
        d={Array.from({ length: slabs * 2 - 1 }, (_, i) => {
          const dx = (i + 1 - slabs) * 4;
          return `M${x + dx * 0.93} ${back}L${x + dx} ${front}V${front + 2.4}M${x + dx * 1.1} ${front + 3.2}v2`;
        }).join('')}
        stroke="#33271f"
        strokeWidth=".22"
      />
      <path d={`M${x - half} ${front + 0.25}H${x + half}M${x - half - 5} ${front + 3.45}H${x + half + 5}`} stroke="#d8c5ae" strokeWidth=".24" />
      {/* carpet over the edge and out towards the players */}
      <path d={`M${x - 4.4} ${front - 1.4}H${x + 4.4}L${x + 4.8} ${front}V${front + 2.4}L${x + 5.2} ${front + 3.2}V${front + 5.2}L${x + 9} 75H${x - 9}L${x - 5.2} ${front + 5.2}V${front + 3.2}L${x - 4.8} ${front + 2.4}V${front}Z`} fill="#a31c2a" />
      <path d={`M${x - 4.8} ${front}H${x + 4.8}V${front + 2.4}H${x - 4.8}ZM${x - 5.2} ${front + 3.2}H${x + 5.2}V${front + 5.2}H${x - 5.2}Z`} fill="#6f0d18" stroke="none" />
      <path d={`M${x - 3.7} ${front - 1.4}L${x - 4} ${front}V${front + 2.4}L${x - 4.4} ${front + 3.2}V${front + 5.2}L${x - 7.8} 75M${x + 3.7} ${front - 1.4}L${x + 4} ${front}V${front + 2.4}L${x + 4.4} ${front + 3.2}V${front + 5.2}L${x + 7.8} 75`} fill="none" stroke="#e0ab48" strokeWidth=".3" />
      <ellipse cx={x} cy={(back + front) / 2 + 0.5} rx={half * 0.62} ry="1.9" fill="#d8ecf5" opacity=".28" stroke="none" />
    </g>
  );
};

interface GallowsProps {
  x: number;
  /** Half the width between the posts. */
  half: number;
  /** Where the crossbeam is. */
  top: number;
}

/** What is behind the accused: the far posts, the planks and the moonlight falling on them. */
export const GallowsBack: React.FC<GallowsProps> = ({ x, half, top }) => (
  <g stroke={INK} strokeWidth=".32" strokeLinejoin="round">
    <path d={`M${x - half - 1} ${top + 2}H${x + half + 1}L${x + half + 5} ${PLATFORM.front}H${x - half - 5}Z`} fill="url(#ex-moonbeam)" stroke="none" />
    {[-1, 1].map((side) => (
      <g key={side} transform={`translate(${x} 0) scale(${side} 1)`}>
        {/* the brace that keeps the frame from falling over */}
        <path d={`M${half + 1.6} ${top + 13}L${half + 6.4} ${PLATFORM.back + 1.4}H${half + 8.4}L${half + 1.6} ${top + 9.6}Z`} fill={WOOD_DARK} />
        <path d={`M${half - 0.6} ${top + 1}H${half + 0.6}V${PLATFORM.back + 1}H${half - 0.6}Z`} fill={WOOD_DARK} />
      </g>
    ))}
    <path d={`M${x - half - 0.4} ${top - 1.6}H${x + half + 0.4}V${top + 0.4}H${x - half - 0.4}Z`} fill={WOOD_DARK} />
  </g>
);

/** The near posts and the crossbeam, in front of blade and accused. */
export const GallowsFront: React.FC<GallowsProps> = ({ x, half, top }) => {
  const foot = PLATFORM.front - 0.7;
  return (
    <g stroke={INK} strokeWidth=".34" strokeLinejoin="round">
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${x} 0) scale(${side} 1)`}>
          <path d={`M${half - 0.7} ${top}V${foot - 1.2}H${half}V${top}Z`} fill={WOOD_DARK} />
          <path d={`M${half} ${top}H${half + 2.6}V${foot}H${half}Z`} fill={WOOD} />
          <path d={`M${half + 0.45} ${top + 1}V${foot - 3}`} stroke={WOOD_LIGHT} strokeWidth=".4" />
          <path d={`M${half + 1.5} ${top + 4}q.5 5 0 9t.2 8M${half + 2} ${top + 16}v6`} fill="none" stroke={WOOD_DARK} strokeWidth=".22" />
          {[0.28, 0.72].map((t) => {
            const y = top + (foot - top) * t;
            return (
              <g key={t}>
                <path d={`M${half - 0.8} ${y}H${half + 2.8}V${y + 1.5}H${half - 0.8}Z`} fill={IRON} />
                <path d={`M${half} ${y + 0.4}H${half + 2.5}`} stroke={IRON_LIGHT} strokeWidth=".22" />
                <circle cx={half + 1.3} cy={y + 0.8} r=".32" fill={IRON_LIGHT} strokeWidth=".14" />
              </g>
            );
          })}
          <path d={`M${half - 1.2} ${foot - 2.4}H${half + 3.6}L${half + 4.2} ${foot + 0.4}H${half - 1.7}Z`} fill={WOOD_LIGHT} />
          <path d={`M${half - 1.7} ${foot + 0.4}H${half + 4.2}V${foot + 1.1}H${half - 1.7}Z`} fill={WOOD_DARK} />
        </g>
      ))}
      {/* crossbeam with snow on it, carved with Krampus's horns */}
      <path d={`M${x - half - 4} ${top - 2.6}H${x + half + 4}L${x + half + 3.2} ${top + 1.2}H${x - half - 3.2}Z`} fill={WOOD} />
      <path d={`M${x - half - 3.6} ${top - 1.9}H${x + half + 3.6}`} stroke={WOOD_LIGHT} strokeWidth=".5" />
      <path d={`M${x - half - 2} ${top + 0.2}q${half} -.7 ${half * 1.4} 0M${x + 1} ${top - 0.6}q${half * 0.5} .6 ${half} 0`} fill="none" stroke={WOOD_DARK} strokeWidth=".22" />
      <path
        d={`M${x - half - 4.3} ${top - 2.4}q1.2 -1.5 3 -1.2q${half * 0.5} -.9 ${half} -.1t${half} 0t${half * 0.6} .1q2.6 -.6 ${half * 0.4 + 3} 1.2q-1.2 1.1 -2.2 .2q-1.4 1.5 -2.6 0q-${half * 0.5} .8 -${half} 0q-1 1.6 -2 0q-${half * 0.4} .6 -${half * 0.7} 0q-1.6 1.4 -3 0Z`}
        fill="#eef4f6"
      />
    </g>
  );
};

/** Steel with weight to it. Its slanted edge is at the bottom of a box of `2 * half` by 8 units. */
export const GallowsBlade: React.FC<{ half: number }> = ({ half }) => {
  const w = half * 2 - 0.2;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} 38`} className="ex-blade-art" style={{ '--w': w } as React.CSSProperties}>
      <defs>
        <linearGradient id="ex-steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dfe6e6" />
          <stop offset=".45" stopColor="#8f999b" />
          <stop offset="1" stopColor="#566063" />
        </linearGradient>
      </defs>
      <g stroke={INK} strokeWidth=".32" strokeLinejoin="round">
        <path d={`M${w / 2} 0V30`} stroke={INK} strokeWidth="1.1" />
        <path d={`M${w / 2} 0V30`} stroke="#c8a468" strokeWidth=".75" />
        <path d={`M${w / 2} 0V30`} stroke="#846235" strokeWidth=".75" strokeDasharray=".3 .5" />
        <path d={`M.4 31.4H${w - 0.4}V37.4L.4 34.6Z`} fill="url(#ex-steel)" />
        <path d={`M.4 34.6L${w - 0.4} 37.4V36.5L.4 33.8Z`} fill="#f4f8f8" strokeWidth=".2" />
        <path d={`M${w * 0.2} 32.2l1.6 0l-1.1 2.1h-1.4zM${w * 0.62} 32.2l2.8 0l-1.2 2.9l-2.6-.4z`} fill="#fff" opacity=".4" stroke="none" />
        <path d={`M0 28.6H${w}V31.8H0Z`} fill={IRON} />
        <path d={`M.4 29.1H${w - 0.4}`} stroke={IRON_LIGHT} strokeWidth=".35" />
        {[0.12, 0.35, 0.65, 0.88].map((t) => (
          <circle key={t} cx={w * t} cy="30.4" r=".5" fill={IRON_LIGHT} strokeWidth=".2" />
        ))}
      </g>
    </svg>
  );
};

/** Half the length of the beam of the scales. */
export const BEAM_HALF = 30;

/** The iron beam of the scales, drawn around its own pivot. */
export const ScaleBeam: React.FC = () => (
  <svg aria-hidden="true" viewBox="-34 -5 68 10" className="ex-beam-art">
    <g stroke={INK} strokeWidth=".36" strokeLinejoin="round">
      <path d="M-30.6-.5Q-16-1.4-2.4-1.9H2.4Q16-1.4 30.6-.5V.7Q16 1 2.4 1.7H-2.4Q-16 1-30.6.7Z" fill="#a97a2d" />
      <path d="M-30-.2Q-15-1 0-1.3Q15-1 30-.2" fill="none" stroke="#f3cf74" strokeWidth=".4" />
      <path d="M-20-.7l1.2 1.3M-14-.9l1.2 1.7M14-.9l-1.2 1.7M20-.7l-1.2 1.3" stroke="#6d4314" strokeWidth=".3" />
      {[-30, 30].map((x) => (
        <circle key={x} cx={x} cy="0" r="1.25" fill="#c98b2c" />
      ))}
      <circle r="3" fill="#7d4c17" />
      <circle r="2.3" fill="#d9a441" />
      <path d="M-1.5-.2C-3-1.6-2.8-3-2-4C-2-2.6-1.4-1.9-.7-1.6H.7C1.4-1.9 2-2.6 2-4C2.8-3 3-1.6 1.5-.2C1.4 1.2.7 1.9 0 1.9S-1.4 1.2-1.5-.2Z" fill="#4a0b12" strokeWidth=".2" />
      <path d="M-.9-.1l.7.4M.9-.1l-.7.4" stroke="#ffcb57" strokeWidth=".3" />
    </g>
  </svg>
);

/** One pan of the scales with what it means. The origin is the end of the beam. */
export const PAN_DROP = 21;
export const ScalePan: React.FC<{ kind: 'SPARE' | 'EXECUTE' }> = ({ kind }) => {
  const isSpare = kind === 'SPARE';
  const y = PAN_DROP;
  return (
    <svg aria-hidden="true" viewBox="-14 -1 28 30" className="ex-pan-art">
      <g strokeLinejoin="round">
        {[-10.6, 10.6].map((x) => (
          <g key={x} fill="none">
            <path d={`M0 .8L${x} ${y}`} stroke={INK} strokeWidth=".62" />
            <path d={`M0 .8L${x} ${y}`} stroke={GOLD} strokeWidth=".36" strokeDasharray=".9 .35" />
          </g>
        ))}
        <circle cy=".6" r=".9" fill={GOLD} stroke={INK} strokeWidth=".3" />
        <g stroke={INK} strokeWidth=".34">
          <ellipse cy={y} rx="11.6" ry="1.7" fill="#6d4314" />
          <path d={`M-11.6 ${y}Q-9 ${y + 5.6} 0 ${y + 5.6}T11.6 ${y}Q6 ${y + 2} 0 ${y + 1.9}T-11.6 ${y}Z`} fill={isSpare ? '#35602f' : '#8a1220'} />
          <path d={`M-11.6 ${y}Q-5 ${y + 1.9} 0 ${y + 1.8}T11.6 ${y}`} fill="none" stroke="#f3cf74" strokeWidth=".5" />
        </g>
      </g>
    </svg>
  );
};

/** A candle stand of the foreground, dark against the room, to give it depth. */
export const FrontCandles: React.FC<{ x: number }> = ({ x }) => (
  <g>
    <path d={`M${x - 0.5} 75V50H${x + 0.5}V75ZM${x - 5} 49Q${x} 53 ${x + 5} 49`} fill="none" stroke="#120b09" strokeWidth="1" />
    {[-5, 0, 5].map((dx) => (
      <g key={dx}>
        <path d={`M${x + dx - 0.7} ${46.4 - (dx ? 0 : 1.4)}h1.4v3.4h-1.4z`} fill="#cbb98e" stroke={INK} strokeWidth=".26" />
        <Flame x={x + dx} y={56.25 - 46.2 + (dx ? 0 : 1.4)} />
      </g>
    ))}
  </g>
);
