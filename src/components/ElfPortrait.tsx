import React from 'react';
import { ElfId } from '../types/game';
import { ELVES } from '../logic/elfAuction';

const LINE = '#2b1a17';
const SKIN = '#ecd2ac';

/** Each elf's coat, trim and hair, muted to sit next to the team characters. */
const LOOK: Record<ElfId, { coat: string; dark: string; trim: string; hair: string }> = {
  AI: { coat: '#9d4a40', dark: '#7b362f', trim: '#d3a04c', hair: '#3f2b27' },
  OMSIN: { coat: '#5d6443', dark: '#474d33', trim: '#cfa75a', hair: '#5a4032' },
  RAIN: { coat: '#526675', dark: '#3e4f5c', trim: '#d8d2c2', hair: '#35302f' },
  TO: { coat: '#6a4a5e', dark: '#503747', trim: '#c4954a', hair: '#4a332b' },
};

/** What the elf carries is what it does: a flame, a piggy bank, an hourglass, a shield. */
const PROPS: Record<ElfId, React.ReactNode> = {
  AI: (
    <g>
      <path d="M150 190v52" strokeWidth="9" stroke={LINE} />
      <path d="M150 190v50" strokeWidth="4" stroke="#8a5a33" />
      <path d="M150 128c2 16 20 24 20 42 0 13-9 22-20 22s-20-9-20-22c0-9 5-14 8-21 2 5 4 7 6 9 5-8 8-17 6-30z" fill="#f08a2e" />
      <path d="M151 156c1 8 9 11 9 20 0 7-5 11-10 11s-10-4-10-11c0-6 4-8 6-13 2 3 3 4 4 5 1-4 2-7 1-12z" fill="#ffe08a" stroke="none" />
    </g>
  ),
  OMSIN: (
    <g>
      <ellipse cx="148" cy="206" rx="30" ry="23" fill="#e7a3a0" />
      <path d="M130 226v9h8v-7M158 227v8h8v-10" fill="#d98985" />
      <path d="M131 187l-3-11 13 5z" fill="#d98985" />
      <ellipse cx="123" cy="207" rx="7" ry="9" fill="#d98985" />
      <circle cx="136" cy="200" r="2.6" fill={LINE} stroke="none" />
      <path d="M145 185h14" strokeWidth="5" />
      <circle cx="153" cy="171" r="10" fill="#f2c655" />
      <path d="M153 166v10" strokeWidth="2.5" />
    </g>
  ),
  RAIN: (
    <g>
      <path d="M133 172h32c0 14-10 18-13 24 3 6 13 10 13 24h-32c0-14 10-18 13-24-3-6-13-10-13-24z" fill="#dcebf0" />
      <path d="M140 183h18c-2 5-6 8-9 11-3-3-7-6-9-11zM137 218c1-7 7-10 12-13 5 3 11 6 12 13z" fill="#e9b65a" stroke="none" />
      <path d="M128 169h42M128 223h42" strokeWidth="9" />
      <path d="M130 169h38M130 223h38" strokeWidth="4" stroke="#a8743f" />
    </g>
  ),
  TO: (
    <g>
      <path d="M148 164c11 8 21 10 32 10 0 32-10 52-32 64-22-12-32-32-32-64 11 0 21-2 32-10z" fill="#a9b1b5" />
      <path d="M148 176c7 5 14 7 21 7-1 22-8 34-21 43z" fill="#8a9397" stroke="none" />
      <path d="M148 212c-9-7-14-12-14-19 0-9 11-10 14-3 3-7 14-6 14 3 0 7-5 12-14 19z" fill="#b5322f" />
    </g>
  ),
};

interface ElfPortraitProps {
  elf: ElfId;
  className?: string;
}

/** Full-body elf drawn in code, so no image has to load on a slow connection. */
export const ElfPortrait: React.FC<ElfPortraitProps> = ({ elf, className }) => {
  const c = LOOK[elf];
  return (
    <svg
      viewBox="0 0 208 300"
      role="img"
      aria-label={ELVES[elf].name}
      className={className}
      fill="none"
      stroke={LINE}
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="96" cy="288" rx="62" ry="9" fill="#d8bf98" strokeWidth="3" />
      {/* Boots with curled toes */}
      <path d="M72 250v26H52c-8 0-10-10-3-13 8-3 6-10 5-12M110 250v26h22c8 0 10-10 3-13-8-3-6-10-5-12" fill="#4a2f25" />
      <path d="M68 238h20v38H68zM104 238h20v38h-20z" fill="#4a2f25" />
      {/* Coat */}
      <path d="M70 158c-12 22-20 54-22 88h96c-2-34-10-66-22-88z" fill={c.coat} />
      {/* Folds and shade, so the cloth sits next to the painted characters */}
      <path d="M118 162c10 22 16 50 20 80l-18-4c2-28 1-52-6-74z" fill={c.dark} stroke="none" opacity="0.75" />
      <path d="M80 176c-4 9-7 17-8 26M96 224v12" strokeWidth="3" stroke={c.dark} />
      <path d="M48 246l12-12 12 12 12-12 12 12 12-12 12 12 12-12 12 12" fill={c.trim} strokeWidth="4" />
      <path d="M53 212h86" stroke={LINE} strokeWidth="13" />
      <path d="M54 212h84" stroke="#5c3b28" strokeWidth="6" />
      <rect x="87" y="203" width="18" height="18" rx="3" fill={c.trim} strokeWidth="4" />
      {/* Left arm */}
      <path d="M68 166c-16 10-26 32-28 54l16 4c4-16 10-28 18-36z" fill={c.dark} />
      <circle cx="47" cy="227" r="9" fill={SKIN} />
      {/* Ears, head, hair */}
      <path d="M46 112C28 98 14 96 6 98c4 16 20 32 42 32zM146 112c18-14 32-16 40-14-4 16-20 32-42 32z" fill={SKIN} />
      <path d="M42 116c-8-6-16-9-22-9M150 116c8-6 16-9 22-9" strokeWidth="3" stroke="#c99475" />
      <circle cx="96" cy="112" r="51" fill={SKIN} />
      <path d="M46 108c0-32 22-50 50-50s50 18 50 50c-10-4-17-11-21-20-9 9-23 13-37 13 3-4 5-7 6-11-10 9-28 17-48 18z" fill={c.hair} />
      {/* Face */}
      <ellipse cx="78" cy="118" rx="4.5" ry="6.5" fill={LINE} stroke="none" />
      <ellipse cx="115" cy="118" rx="4.5" ry="6.5" fill={LINE} stroke="none" />
      <path d="M91 138q6-4 12 0" strokeWidth="3.5" />
      {/* Hat */}
      <path d="M44 78C52 40 78 18 118 12c22-3 42 8 50 30-14-8-24-8-32-3 8 10 12 24 12 39z" fill={c.coat} />
      <path d="M118 16c18 0 30 8 38 20-10-3-18-3-25 0-9-7-20-9-33-8 6-6 12-11 20-12z" fill={c.dark} stroke="none" opacity="0.75" />
      <path d="M72 44c-8 6-13 13-16 21M94 36c-5 5-8 10-10 16" strokeWidth="3" stroke={c.dark} />
      <path d="M40 82c34-16 78-16 112 0" strokeWidth="21" />
      <path d="M40 82c34-16 78-16 112 0" strokeWidth="12" stroke={c.trim} />
      <circle cx="170" cy="48" r="11" fill={c.trim} />
      {/* Right arm reaches behind the prop, with the hand closed over it */}
      <path d="M124 166c14 8 24 20 28 34l-13 12c-8-6-16-14-20-22z" fill={c.dark} />
      <g transform="translate(16 2)">{PROPS[elf]}</g>
      <circle cx="146" cy="212" r="9" fill={SKIN} />
    </svg>
  );
};
