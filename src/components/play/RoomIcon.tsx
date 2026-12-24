import React from 'react';
import { ChronoBrutalEventId } from '../../types/game';

/** Woodcut-style silhouettes for the phone screens. `cut` areas take the colour of the surface below. */
const CUT = 'var(--cut)';

const ICONS = {
  hourglass: (
    <>
      <path d="M14 5h36v7H14zM14 52h36v7H14z" />
      <path d="M18 12h28c0 11-5 15-10 20 5 5 10 9 10 20H18c0-11 5-15 10-20-5-5-10-9-10-20z" />
      <path fill={CUT} d="M23 16h18c-1 6-5 9-9 13-4-4-8-7-9-13zM32 37c5 4 8 7 9 11H23c1-4 4-7 9-11z" />
      <path d="M26 21h12l-6 7zM25 48l7-6 7 6z" />
    </>
  ),
  flame: (
    <>
      <path d="M34 3c2 11 16 17 16 35 0 13-8 22-18 22S14 51 14 39c0-9 5-14 8-21 1 5 3 7 5 9 5-6 8-13 7-24z" />
      <path fill={CUT} d="M33 31c1 6 8 9 8 17 0 5-4 9-9 9s-9-4-9-9c0-5 3-7 5-11 1 2 2 3 3 4 2-3 3-6 2-10z" />
    </>
  ),
  skull: (
    <>
      <path d="M12 21C7 16 5 10 7 3c6 2 11 6 13 10a27 27 0 0 1 24 0c2-4 7-8 13-10 2 7 0 13-5 18 3 5 4 9 4 14 0 8-5 12-10 14v11H18V49C13 47 8 43 8 35c0-5 1-9 4-14z" />
      <path fill={CUT} d="M16 31l12 4c0 6-3 9-7 9s-6-5-5-13zM48 31l-12 4c0 6 3 9 7 9s6-5 5-13zM32 42l4 7h-8zM25 53h3v7h-3zM31 53h3v7h-3zM37 53h3v7h-3z" />
    </>
  ),
  lock: (
    <>
      <path d="M17 28v-8a15 15 0 0 1 30 0v8h5v31H12V28zm8 0h14v-8a7 7 0 0 0-14 0z" />
      <path fill={CUT} d="M32 36a5 5 0 0 1 3 9l2 8H27l2-8a5 5 0 0 1 3-9z" />
    </>
  ),
  keyhole: (
    <>
      <path d="M32 3c13 0 21 9 21 22v36H11V25C11 12 19 3 32 3z" />
      <path fill={CUT} d="M32 20a9 9 0 0 1 5 16l4 16H23l4-16a9 9 0 0 1 5-16z" />
    </>
  ),
  chair: (
    <>
      <path d="M15 3h7v30h21V20h7v41h-7V45H22v16h-7z" />
      <path d="M22 8h13v5H22zM22 18h13v5H22z" />
      <path d="M12 32h41v8H12z" />
    </>
  ),
  wheel: (
    <>
      <circle cx="32" cy="34" r="26" />
      <path fill={CUT} d="M30 13v15l-10-11a22 22 0 0 1 10-4zM34 13a22 22 0 0 1 10 4L34 28zM47 20a22 22 0 0 1 6 12H38zM17 20a22 22 0 0 0-6 12h15zM11 36h15L17 48a22 22 0 0 1-6-12zM53 36H38l9 12a22 22 0 0 0 6-12zM30 40v15a22 22 0 0 1-10-4zM34 40v15a22 22 0 0 0 10-4z" />
      <path d="M25 1h14l-7 14z" />
    </>
  ),
  slip: (
    <>
      <path d="M9 14l34-9 12 44-34 10z" />
      <path fill={CUT} d="M19 20l18-5 1 4-18 5zM22 30l22-6 1 4-22 6zM25 40l15-4 1 4-15 4z" />
    </>
  ),
  bomb: (
    <>
      <circle cx="28" cy="39" r="21" />
      <path d="M35 14l12 7-5 9-12-7z" />
      <path fill="none" stroke="currentColor" strokeWidth="4" d="M43 16c2-7 8-8 11-4" />
      <path d="M54 2l2 6 6 0-4 5 3 6-7-3-5 4 1-7-5-4 7-1z" />
      <path fill={CUT} d="M14 38c0-7 5-12 11-13v5c-4 1-6 4-6 8z" />
    </>
  ),
  burst: (
    <>
      <path d="M32 1l6 15 13-9-4 15 16 1-13 10 12 11-16 1 3 16-13-9-6 11-6-12-14 8 4-16-15-1 13-11L0 21l16-1-3-14 13 9z" />
      <path fill={CUT} d="M32 22l3 7 8 0-6 5 3 8-8-5-8 5 3-8-6-5 8 0z" />
    </>
  ),
  candle: (
    <>
      <path d="M32 1c1 6 7 8 7 15 0 4-3 7-7 7s-7-3-7-7c0-6 5-8 7-15z" />
      <path d="M22 26h20v26H22z" />
      <path fill={CUT} d="M27 26h4v13a2 2 0 0 1-4 0zM35 26h3v7a1.5 1.5 0 0 1-3 0z" />
      <path d="M8 50h48c0 7-6 11-14 11H22C14 61 8 57 8 50z" />
    </>
  ),
  gift: (
    <>
      <path d="M6 20h52v13H6zM10 36h44v24H10z" />
      <path d="M32 20C20 20 14 15 16 9s12-4 16 11C36 5 46 3 48 9s-4 11-16 11z" />
      <path fill={CUT} d="M28 20h8v13h-8zM28 36h8v24h-8z" />
    </>
  ),
  gear: (
    <>
      <path d="M27 3h10l2 8 6 3 8-4 7 8-5 7 2 6 7 3v8l-8 3-2 6 4 7-7 7-8-4-5 3-2 1H26l-2-7-6-2-7 4-7-7 4-8-3-5-4-2V28l8-2 2-6-4-7 7-7 8 4 5-3z" />
      <circle cx="32" cy="32" r="11" fill={CUT} />
    </>
  ),
  card: (
    <>
      <path d="M6 14l22-9 14 42-22 8z" opacity=".55" />
      <path d="M26 10h30v48H26z" />
      <path fill={CUT} d="M41 22l8 12-8 12-8-12z" />
    </>
  ),
  horns: (
    <>
      <path d="M32 22c7 0 13 2 17 6 5-4 9-11 8-25 7 12 6 25-3 33 1 14-9 25-22 25S9 50 10 36C1 28 0 15 7 3 6 17 10 24 15 28c4-4 10-6 17-6z" />
      <path fill={CUT} d="M17 36l12 5c-1 5-10 5-12-5zM47 36l-12 5c1 5 10 5 12-5zM19 48c8 5 18 5 26 0-3 8-8 10-13 10s-10-2-13-10z" />
    </>
  ),
  hammer: (
    <>
      <path d="M10 8h32l10 9-10 9H10z" />
      <path d="M22 26h10v36H22z" />
    </>
  ),
  crown: (
    <>
      <path d="M4 14l15 14L32 5l13 23 15-14-6 32H10zM10 50h44v9H10z" />
      <path fill={CUT} d="M32 28l5 7-5 7-5-7z" />
    </>
  ),
  steps: <path d="M4 60V48h14V36h14V24h14V12h14v48z" />,
  scales: (
    <>
      <path d="M29 4h6v48h13v8H16v-8h13z" />
      <path d="M8 12h48v5H8zM2 36h22c0 7-5 11-11 11S2 43 2 36zM40 36h22c0 7-5 11-11 11s-11-4-11-11z" />
      <path fill="none" stroke="currentColor" strokeWidth="2.5" d="M4 36l9-20 9 20M42 36l9-20 9 20" />
    </>
  ),
  clapper: (
    <>
      <path d="M5 27h54v32H5z" />
      <path d="M4 20L55 5l3 10L7 28z" />
      <path fill={CUT} d="M15 18l8-3 4 6-8 3zM31 13l8-2 4 5-8 3zM11 35h42v4H11zM11 45h26v4H11z" />
    </>
  ),
  book: (
    <>
      <path d="M4 10c10-3 20-2 28 4 8-6 18-7 28-4v44c-10-3-20-2-28 4-8-6-18-7-28-4z" />
      <path fill={CUT} d="M30 17h4v36h-4zM10 19c6-1 11 0 15 2v4c-4-2-9-3-15-2zM10 29c6-1 11 0 15 2v4c-4-2-9-3-15-2zM54 19c-6-1-11 0-15 2v4c4-2 9-3 15-2zM54 29c-6-1-11 0-15 2v4c4-2 9-3 15-2z" />
    </>
  ),
  mug: (
    <>
      <path d="M8 22h36v6h6c12 0 12 22 0 22h-7c-2 6-6 10-12 10H21C13 60 8 52 8 42zm36 12v10h5c4 0 4-10 0-10z" />
      <path fill="none" stroke="currentColor" strokeWidth="4" d="M18 17c-4-5 4-7 0-13M30 17c-4-5 4-7 0-13" />
    </>
  ),
  bell: (
    <>
      <path d="M32 3c4 0 5 3 5 6 9 3 12 10 12 20 0 9 3 13 7 17v5H8v-5c4-4 7-8 7-17 0-10 3-17 12-20 0-3 1-6 5-6z" />
      <path d="M24 54h16c0 5-4 8-8 8s-8-3-8-8z" />
    </>
  ),
  tick: (
    <>
      <path d="M32 2l7 6 9-2 4 9 8 5-2 9 3 9-8 5-3 9-9 0-7 7-8-6-9 2-4-9-8-5 2-9-3-9 8-5 3-9 9 0z" />
      <path fill={CUT} d="M17 32l6-5 7 8 14-17 6 5-20 24z" />
    </>
  ),
} as const;

export type RoomIconName = keyof typeof ICONS;

export const RoomIcon: React.FC<{ name: RoomIconName; className?: string }> = ({
  name,
  className = '',
}) => (
  <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" className={`kp-icon ${className}`}>
    {ICONS[name]}
  </svg>
);

/** One picture per 2.2 event, shared by phones and the big screen. */
export const CHRONO_EVENT_ICONS: Record<ChronoBrutalEventId, RoomIconName> = {
  HOARDER_TAX: 'scales',
  MANDATORY_MAYHEM: 'burst',
  MIRROR_CURSE: 'horns',
  SHIELD_SHATTER: 'hammer',
  RICHEST_TARGET: 'crown',
  KRAMPUS_REDISTRIBUTION: 'gift',
  DOUBLE_BLOOD: 'skull',
  TRAP_SWAP: 'bomb',
};
