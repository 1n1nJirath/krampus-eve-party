import React, { useEffect, useRef, useState } from 'react';
import { AXE_FALL_MS, DARE_SPIN_MS, DARE_WHEEL_HANGS, getDareWheelRot } from '../logic/dareShow';
import { DARE_WHEEL_SLICES } from '../logic/game4';
import { soundFX } from '../utils/sound';
import { KrampusHead } from './FilmReel';
import { BladePointer } from './display/dareArt';
import { CandleIcon, SkullIcon } from './display/gallowsIcons';
import { withoutLeadingEmoji } from './display/DoorsRoomDisplay';

const WEDGE = 360 / DARE_WHEEL_SLICES.length;
const TURNS = 5;
/** Below this many degrees per ms the light of the room follows the wedge on top. Faster would flash. */
const GLOW_MAX_SPEED = 0.09;

const at = (deg: number, r: number) =>
  `${(Math.sin((deg * Math.PI) / 180) * r).toFixed(2)} ${(-Math.cos((deg * Math.PI) / 180) * r).toFixed(2)}`;

/** Drawn once: turning it is a transform of the whole picture. */
const WheelPicture = React.memo(() => (
  <>
    <circle r="50" fill="#120d0c" />
    <circle r="48.6" fill="#5b4632" />
    <circle r="45" fill="#1d1513" />
    {DARE_WHEEL_SLICES.map((slice, i) => {
      const isSpared = slice.result === 'SURVIVE';
      return (
        <g key={slice.id} transform={`rotate(${(i + 0.5) * WEDGE})`}>
          <path
            d={`M0 0L${at(-WEDGE / 2, 44)}A44 44 0 0 1 ${at(WEDGE / 2, 44)}z`}
            fill={isSpared ? '#e2d2a8' : '#8a111b'}
            stroke="#1d1513"
            strokeWidth="0.9"
          />
          <path
            d={`M${at(-WEDGE / 2, 25)}A25 25 0 0 1 ${at(WEDGE / 2, 25)}`}
            fill="none"
            stroke={isSpared ? '#a98f5b' : '#5d0a11'}
            strokeWidth="0.6"
          />
          <svg x="-6.5" y="-42" width="13" height="13" viewBox="0 0 13 13" fontSize="10.8">
            {isSpared ? <CandleIcon /> : <SkullIcon />}
          </svg>
          <text y="-26.6" textAnchor="middle" fontSize="2.7" fill={isSpared ? '#2b1c12' : '#ffe9d2'}>
            {withoutLeadingEmoji(slice.shortLabel)}
          </text>
          <circle
            cx={Math.sin((WEDGE / 2) * (Math.PI / 180)) * 46.8}
            cy={-Math.cos((WEDGE / 2) * (Math.PI / 180)) * 46.8}
            r="1.3"
            fill="#e9b64a"
            stroke="#2a1a0e"
            strokeWidth="0.5"
          />
        </g>
      );
    })}
  </>
));
WheelPicture.displayName = 'WheelPicture';

interface DarevoteTrollWheelProps {
  /** The slice the host drew, or null while the wheel waits for the GM. */
  sliceId: string | null;
  /** False once the result may show, and on a page opened after the spin. */
  isSpinning: boolean;
}

/** Krampus's wheel for a tied vote. Candle and skull take turns, so every edge is life or death. */
export const DarevoteTrollWheel: React.FC<DarevoteTrollWheelProps> = ({ sliceId, isSpinning }) => {
  const wheelRef = useRef<SVGSVGElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState<'SURVIVE' | 'EXECUTE' | null>(null);

  const index = DARE_WHEEL_SLICES.findIndex((s) => s.id === sliceId);
  const slice = DARE_WHEEL_SLICES[index];
  const restingRot = index < 0 ? 0 : 360 - (index + 0.5) * WEDGE;

  useEffect(() => {
    const turn = (rot: number, flick = 0) => {
      if (wheelRef.current) wheelRef.current.style.transform = `rotate(${rot}deg)`;
      if (pointerRef.current) pointerRef.current.style.transform = `rotate(${flick}deg)`;
    };
    if (!isSpinning || index < 0) {
      turn(restingRot);
      return;
    }

    const startedAt = Date.now();
    const target = TURNS * 360 + restingRot;
    const isSlippingOver = Math.floor(index / 2) % 2 === 0;
    const hangs = DARE_WHEEL_HANGS.map((share) => share * DARE_SPIN_MS);
    let last = { ms: 0, rot: 0, pegAt: -Infinity };
    let frame = 0;

    soundFX.play('wheel-launch');
    const step = () => {
      const ms = Math.min(DARE_SPIN_MS, Date.now() - startedAt);
      const rot = getDareWheelRot(ms / DARE_SPIN_MS, target, WEDGE, isSlippingOver);
      const speed = ms > last.ms ? Math.abs(rot - last.rot) / (ms - last.ms) : 0;
      const wedgesPassed = Math.floor(rot / WEDGE);
      let { pegAt } = last;
      if (wedgesPassed !== Math.floor(last.rot / WEDGE) && ms - pegAt > 55) {
        pegAt = ms;
        soundFX.play('wheel-peg', { rate: 0.8 + Math.min(0.5, speed * 0.8) });
      }
      hangs.forEach((hang, i) => {
        if (last.ms < hang && ms >= hang) soundFX.play(i === 0 ? 'wheel-tense' : 'wheel-stall');
      });
      // The blade is pushed aside by a peg and swings back
      turn(rot, -9 * Math.exp(-(ms - pegAt) / 90));
      soundFX.setWheelSpeed(Math.min(1, speed * 1.4));
      const count = DARE_WHEEL_SLICES.length;
      const onTop = DARE_WHEEL_SLICES[(((-wedgesPassed - 1) % count) + count) % count];
      setGlow(speed < GLOW_MAX_SPEED && ms > hangs[0] / 2 ? onTop.result : null);
      last = { ms, rot, pegAt };
      if (ms < DARE_SPIN_MS) frame = window.requestAnimationFrame(step);
    };
    step();
    return () => {
      window.cancelAnimationFrame(frame);
      soundFX.stopWheel();
    };
  }, [isSpinning, index, restingRot]);

  const wasSpinning = useRef(false);
  useEffect(() => {
    if (wasSpinning.current && !isSpinning && slice) {
      if (slice.result === 'EXECUTE') {
        soundFX.play('answer-gallows');
        soundFX.play('lose-gallows', { delayMs: AXE_FALL_MS + 1100 });
      } else {
        soundFX.play('win-gallows');
      }
    }
    wasSpinning.current = isSpinning;
  }, [isSpinning, slice]);

  const light = isSpinning ? glow : slice?.result;
  return (
    <div
      className={`gl-wheel ${light === 'SURVIVE' ? 'is-life' : light === 'EXECUTE' ? 'is-death' : ''} ${
        slice && !isSpinning ? 'is-landed' : ''
      }`}
    >
      <svg ref={wheelRef} viewBox="-50 -50 100 100" aria-hidden="true" className="gl-wheel-face">
        <WheelPicture />
      </svg>
      <svg viewBox="-16 -16 32 32" aria-hidden="true" className="gl-wheel-hub">
        <circle r="15.4" fill="#1d1716" stroke="#6a5c55" strokeWidth="1.2" />
        <g transform="translate(0 -4.6) scale(0.27)">
          <KrampusHead fill="#d8c9a6" cut={light === 'EXECUTE' ? '#d11a2a' : '#1d1716'} />
        </g>
      </svg>
      <div ref={pointerRef} className="gl-wheel-pointer">
        <BladePointer />
      </div>
    </div>
  );
};
