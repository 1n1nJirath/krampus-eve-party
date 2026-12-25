import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getNoteChanges, GM_NOTE_MS, GM_THINGS } from '../logic/gmNote';
import type { GmNote, GmThing, TeamId } from '../types/game';
import { playPhoneCue } from '../utils/phoneCues';
import { soundFX } from '../utils/sound';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { Nail, Paper } from './display/gateParts';
import '../styles/gmNote.css';

const INK = '#2e1a10';
const Icon: React.FC<{ thing: GmThing }> = ({ thing }) => (
  <svg viewBox="0 0 40 40" aria-hidden="true" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
    {thing === 'MONEY' && (
      <>
        <circle cx="20" cy="20" r="16" fill="#e9b949" />
        <circle cx="20" cy="20" r="11.5" fill="#f4d27a" strokeWidth="1.4" />
        <path d="M20 11v18M16.5 14h5q4 3 0 6h-5zm0 6h6q4 3.2 0 6.4h-6z" fill="none" strokeWidth="2" />
      </>
    )}
    {thing === 'TORCH' && (
      <>
        <path d="M16 20h8l-2 18h-4z" fill="#7a4e2c" />
        <path d="M20 2c8 7 9 11 8 15-1 4-4 6-8 6s-7-2-8-6 3-6 4-9c2 2 3 3 4 5 1-4 1-7 0-11z" fill="#ef8a2b" />
      </>
    )}
    {thing === 'TRAP' && (
      <>
        <circle cx="18" cy="24" r="13" fill="#3d3440" />
        <path d="M27 14l4-5q3-4 6 0" fill="none" />
        <path d="M37 5v5M34.5 7.5h5" stroke="#d8571f" />
      </>
    )}
    {thing === 'SHIELD' && <path d="M20 3c5 4 9 5 15 5 1 14-4 23-15 29C9 31 4 22 5 8c6 0 10-1 15-5z" fill="#6f8794" />}
    {thing === 'HEART' && (
      <path d="M20 35C8 26 4 21 4 14 4 4 16 3 20 11 24 3 36 4 36 14c0 7-4 12-16 21z" fill="#b3252b" />
    )}
    {thing === 'STEP' && <path d="M4 36V28h9v-8h9v-8h9V4h5v32z" fill="#9a8f86" />}
  </svg>
);

/** Things that fall to the gang, or fly away from it. */
const BITS = Array.from({ length: 9 }, (_, i) => ({
  '--x': `${((i * 37) % 90) - 45}%`,
  '--turn': `${i % 2 ? 200 : -240}deg`,
  '--wait': `${(i * 7) % 9 * 55}ms`,
})) as React.CSSProperties[];

const formatChange = (thing: GmThing, delta: number) =>
  `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString()} ${GM_THINGS[thing]}`;

/** Whenever the GM gives something to a gang or takes it: a small note over whatever is on. */
export const GmNotePop: React.FC<{ on: 'screen' | 'phone'; teamId?: TeamId | null }> = ({ on, teamId }) => {
  const { state, getAuthoritativeNow } = useGame();
  const note = state.gmNote ?? null;
  const [shown, setShown] = useState<GmNote | null>(null);
  const lastAt = useRef(0);

  useEffect(() => {
    if (!note) {
      setShown(null);
      return;
    }
    // Undo brings an older note back; a page opened later must not show an old one either
    if (note.at <= lastAt.current || getAuthoritativeNow() - note.at > GM_NOTE_MS) return;
    lastAt.current = note.at;
    const mine = getNoteChanges(note, on === 'phone' ? teamId ?? null : undefined);
    if (!mine.length) return;
    setShown({ at: note.at, changes: mine });
    const isGift = mine.some((c) => c.delta > 0);
    if (on === 'phone') playPhoneCue(isGift ? 'joy' : 'hurt');
    // Money, hearts and steps are already heard on the big screen
    else if (mine.every((c) => ['TORCH', 'TRAP', 'SHIELD'].includes(c.thing))) {
      soundFX.play(isGift ? 'spell-up' : 'spell-down');
    }
  }, [note, on, teamId, getAuthoritativeNow]);

  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), GM_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  const gangs = [...new Set(shown.changes.map((c) => c.teamId))];
  return (
    <div role="status" className={`gn is-${on}`} style={{ '--gn-life': `${GM_NOTE_MS}ms` } as React.CSSProperties}>
      {gangs.map((tid) => {
        const changes = shown.changes.filter((c) => c.teamId === tid);
        const main = changes[0];
        const isGift = main.delta > 0;
        return (
          <div key={tid} className={`gn-card ${isGift ? 'is-gift' : 'is-taken'}`}>
            <Paper w={34} h={14} seed={61} />
            <Nail />
            <img src={getTeamCharSrc(state.teams[tid], tid)} alt="" />
            <div className="gn-words">
              <span>{on === 'phone' ? (isGift ? 'ข้าแถมให้พวกเจ้า~' : 'ข้าขอคืนนะ~') : getDisplayTeamLabel(state.teams[tid])}</span>
              {changes.map(({ thing, delta }) => (
                // A new key makes the number jump again when the GM presses on
                <strong key={`${thing}${delta}`} className={delta > 0 ? 'is-up' : 'is-down'}>
                  <Icon thing={thing} />
                  {formatChange(thing, delta)}
                </strong>
              ))}
            </div>
            <div key={shown.at} className="gn-bits" aria-hidden="true">
              {BITS.map((style, i) => (
                <i key={i} style={style}>
                  <Icon thing={main.thing} />
                </i>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
