import React, { useEffect, useState } from 'react';
import type { Team, TeamId } from '../../types/game';
import { ROOM4_MINIGAME } from '../../logic/stageNames';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { ELF_BLOCKED_HEART_TEXT } from '../../logic/elfAuction';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { HeartIcon } from './gallowsIcons';
import { withoutLeadingEmoji } from './DoorsRoomDisplay';
import '../../styles/gallowsDisplay.css';

export const ELF_SAVED_HEART = withoutLeadingEmoji(ELF_BLOCKED_HEART_TEXT);

const DRIPS =
  'M0 0h148v3c-6 0-6 4-9 4s-3-3-7-3-3 15-7 15-3-14-8-14-4 5-8 5-4-6-9-6-3 9-7 9-3-8-8-8-4 3-8 3-3 13-7 13-3-14-9-14-4 7-8 7-3-6-9-6-3 4-8 4-3-5-8-5-3 11-7 11S12 5 7 5 3 7 0 7z';

/** Black stone wall with blood along the top. Children sit on a 16:9 stage of 100 x 56.25 units. */
export const GallowsHouse: React.FC<{
  className?: string;
  isOver?: boolean;
  children: React.ReactNode;
}> = ({ className = '', isOver, children }) => (
  <div className={`gl ${isOver ? 'is-over' : ''} ${className}`}>
    <div aria-hidden="true" className="gl-wall" />
    <svg aria-hidden="true" className="gl-drips" preserveAspectRatio="none" viewBox="0 0 592 20">
      {[0, 148, 296, 444].map((x) => (
        <path key={x} d={DRIPS} transform={`translate(${x})`} fill="#8b0f18" />
      ))}
    </svg>
    <div className="gl-stage">{children}</div>
  </div>
);

export const GallowsKicker: React.FC<{ label: string }> = ({ label }) => (
  <div className="gl-kicker">
    {label.split(' · ').map((part) => (
      <span key={part}>{part}</span>
    ))}
  </div>
);

/** Name of the toy being played, and what Krampus says about it. */
export const MinigameHeader: React.FC<{ title: string; line?: string }> = ({ title, line }) => (
  <header className="gl-game-head">
    <GallowsKicker label={ROOM4_MINIGAME} />
    <h1>{title}</h1>
    {line && <p>{line}</p>}
  </header>
);

export const Hearts: React.FC<{ count: number }> = ({ count }) => (
  <span className="gl-hearts" aria-label={`หัวใจ ${count} ดวง`}>
    {Array.from({ length: Math.max(3, count) }, (_, i) => (
      <HeartIcon key={i} isEmpty={i >= count} />
    ))}
  </span>
);

export type PrisonerLook = 'plain' | 'safe' | 'caught' | 'ghost';

/** A team standing on the floor. Caught teams are behind bars, ghosts float. */
export const Prisoner: React.FC<{
  teamId: TeamId;
  team: Team | undefined;
  look?: PrisonerLook;
  children?: React.ReactNode;
}> = ({ teamId, team, look = 'plain', children }) => (
  <figure className={`gl-prisoner is-${look}`}>
    <div className="gl-cell">
      <img src={getTeamCharSrc(team, teamId)} alt="" />
      {look === 'caught' && <i aria-hidden="true" />}
    </div>
    <figcaption>
      <strong>{getDisplayTeamLabel(team)}</strong>
      {children}
    </figcaption>
  </figure>
);

/** Pixels in one stage unit, for parts that need their size in pixels. */
export function useStageUnit(): number {
  const read = () =>
    typeof window === 'undefined'
      ? 19.2
      : Math.min(window.innerWidth / 100, window.innerHeight / 56.25);
  const [unit, setUnit] = useState(read);
  useEffect(() => {
    const onResize = () => setUnit(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return unit;
}
