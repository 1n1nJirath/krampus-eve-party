import React, { useMemo } from 'react';
import { KrampusHead } from '../FilmReel';
import '../../styles/gateDisplay.css';

/** Deterministic noise, so a sheet keeps the same torn edge on every render. */
function makeRandom(seed: number): () => number {
  let s = seed * 7919 + 17;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function tornOutline(w: number, h: number, seed: number): string {
  const rand = makeRandom(seed);
  const jitter = () => 0.12 + rand() * 0.32;
  const step = () => 0.7 + rand() * 1.5;
  const points: string[] = [];
  const add = (x: number, y: number) => points.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
  for (let x = 0.4; x < w - 0.4; x += step()) add(x, jitter());
  for (let y = 0.4; y < h - 0.4; y += step()) add(w - jitter(), y);
  for (let x = w - 0.4; x > 0.4; x -= step()) add(x, h - jitter());
  for (let y = h - 0.4; y > 0.4; y -= step()) add(jitter(), y);
  return `M${points.join('L')}Z`;
}

/**
 * A torn sheet of old paper that fills its parent. `w` and `h` only set the proportions of the
 * torn edge, so they should be close to the size of the parent in stage units.
 */
export const Paper: React.FC<{ w: number; h: number; seed: number }> = ({ w, h, seed }) => {
  const outline = useMemo(() => tornOutline(w, h, seed), [w, h, seed]);
  const id = `gt-paper-${seed}`;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="gt-paper"
    >
      <defs>
        <radialGradient id={id} cx="48%" cy="42%" r="75%">
          <stop offset="0" stopColor="#f3e6c6" />
          <stop offset="0.62" stopColor="#e6d3a8" />
          <stop offset="1" stopColor="#b8945c" />
        </radialGradient>
      </defs>
      <path d={outline} fill={`url(#${id})`} stroke="#8a6636" strokeWidth="0.12" />
    </svg>
  );
};

/** Red wax with Krampus's face pressed into it, or a number when `label` is given. */
export const WaxSeal: React.FC<{ className?: string; label?: number }> = ({ className = '', label }) => (
  <svg viewBox="0 0 100 100" aria-hidden="true" className={`gt-seal ${className}`}>
    <path
      fill="#7d0d14"
      d="M50 3c9-2 14 6 22 8s16 3 18 12-1 14 3 22 5 14 0 22-9 9-12 17-9 13-18 12-12 2-20 1-13-5-21-8S9 80 9 71 1 57 3 48s7-12 8-21S20 13 29 11 41 5 50 3z"
    />
    <circle cx="50" cy="50" r="35" fill="#a5121e" stroke="#5d0a11" strokeWidth="3" />
    {label === undefined ? (
      <g transform="translate(50 52) scale(0.88)">
        <KrampusHead fill="#5d0a11" cut="#c93a40" />
      </g>
    ) : (
      <text x="50" y="69" textAnchor="middle" fontSize="54" fill="#ffe9bd" stroke="none">
        {label}
      </text>
    )}
  </svg>
);

export const Nail: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span aria-hidden="true" className={`gt-nail ${className}`} />
);

/** Krampus's hoof print, used as a bullet. */
const HOOF =
  'M-.08-.78C-.36-.66-.6-.2-.5.3c.06.26.38.24.42 0zM.08-.78C.36-.66.6-.2.5.3c-.06.26-.38.24-.42 0zM-.34.62a.13.17 0 1 0 .01 0zM.34.62a.13.17 0 1 0 .01 0z';

export const Hoof: React.FC = () => (
  <svg viewBox="-0.9 -0.9 1.8 1.9" aria-hidden="true">
    <path d={HOOF} fill="currentColor" />
  </svg>
);

const FLAKES = (() => {
  const rand = makeRandom(3);
  return Array.from({ length: 36 }, (_, i) => {
    const near = rand();
    const seconds = 19 - near * 9;
    return {
      left: `${(((i + rand()) / 36) * 100).toFixed(1)}%`,
      width: `${(3 + near * 5).toFixed(1)}px`,
      height: `${(3 + near * 5).toFixed(1)}px`,
      opacity: 0.35 + near * 0.45,
      animationDuration: `${seconds.toFixed(1)}s`,
      animationDelay: `${(-rand() * seconds).toFixed(1)}s`,
      '--drift': `${Math.round(rand() * 120 - 60)}px`,
    } as React.CSSProperties;
  });
})();

/** Falling snow. Separate small flakes cost far less to draw than full-screen layers. */
export const Snowfall: React.FC = () => (
  <div aria-hidden="true" className="gt-snow">
    {FLAKES.map((style, i) => (
      <i key={i} style={style} />
    ))}
  </div>
);

interface ManorSceneProps {
  /** Lights the front door and puts Krampus in the window above it. */
  isWelcoming?: boolean;
  shade: string;
}

/** The mansion in the snow. The overlay shares the picture's own coordinates, so it always lines up. */
export const ManorScene: React.FC<ManorSceneProps> = ({ isWelcoming = false, shade }) => (
  <div aria-hidden="true" className="gt-scene">
    <img src="/assets/art/bg-lobby.webp" alt="" />
    {isWelcoming && (
      <svg viewBox="0 0 1156 574" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="gt-door-light">
            <stop offset="0" stopColor="#ffd98a" stopOpacity="0.95" />
            <stop offset="0.45" stopColor="#f6a94a" stopOpacity="0.4" />
            <stop offset="1" stopColor="#f6a94a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gt-path-light" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd98a" stopOpacity="0.6" />
            <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
          </linearGradient>
          <clipPath id="gt-window">
            <path d="M559 281v-30q0-22 20.5-22t20.5 22v30z" />
          </clipPath>
        </defs>
        <g className="gt-door-glow">
          <path d="M556 430h48l70 144H476z" fill="url(#gt-path-light)" />
          <ellipse cx="580" cy="372" rx="78" ry="72" fill="url(#gt-door-light)" />
        </g>
        <g clipPath="url(#gt-window)">
          <g className="gt-peek">
            <g transform="translate(579.5 268) scale(0.62)">
              <KrampusHead fill="#1c0f10" cut="#ffcf5a" />
              <path d="M-40 60q4-34 40-34t40 34z" fill="#1c0f10" />
            </g>
          </g>
        </g>
      </svg>
    )}
    <div className="gt-shade" style={{ background: shade }} />
  </div>
);
