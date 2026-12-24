import React from 'react';
import type { Team, TeamId } from '../../types/game';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { GallowsHouse } from './gallowsArt';
import { CrownIcon } from './gallowsIcons';
import '../../styles/stairsDisplay.css';

/** The stairwell above the killing floor: black stone lit by embers from below. */
export const StairsHouse: React.FC<React.ComponentProps<typeof GallowsHouse>> = ({
  className = '',
  ...rest
}) => <GallowsHouse className={`st ${className}`} {...rest} />;

/** Krampus's own chair: horns on the back, red velvet, worn gold. */
export const ThroneArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 80 104" aria-hidden="true" className={`st-throne ${className}`}>
    <g fill="#d9c7a0" stroke="#5a4528" strokeWidth="1">
      <path d="M22 26C8 25 2 15 5 3c4 8 10 11 21 11z" />
      <path d="M58 26c14-1 20-11 17-23-4 8-10 11-21 11z" />
    </g>
    <path d="M18 100V30L40 5l22 25v70z" fill="#6d4a1c" />
    <path d="M20 100V31L40 8l20 23v69z" fill="#d7a23f" />
    <path d="M24 72V33l16-18 16 18v39z" fill="#7a0f1a" />
    <path d="M24 72V33l16-18v57z" fill="#931521" />
    <g fill="#d7a23f">
      {[
        [32, 36],
        [48, 36],
        [40, 46],
        [32, 56],
        [48, 56],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.5" />
      ))}
      <path d="M40 19l3 5-3 5-3-5z" />
    </g>
    <path d="M10 58h14v42H10zM56 58h14v42H56z" fill="#a87726" />
    <path d="M7 53h18v7H7zM55 53h18v7H55z" fill="#e6b95a" />
    <path d="M22 70h36v12H22z" fill="#a81b28" />
    <path d="M22 80h36v20H22z" fill="#7b5220" />
    <path d="M4 98h72v6H4z" fill="#4b3114" />
  </svg>
);

/** A team in front of the throne, with what Krampus has to say about it on the right. */
export const ThroneScene: React.FC<{
  teamId: TeamId;
  team: Team | undefined;
  children: React.ReactNode;
}> = ({ teamId, team, children }) => (
  <>
    <div className="st-seat">
      <ThroneArt />
      <img src={getTeamCharSrc(team, teamId)} alt="" />
      <CrownIcon className="st-crown" />
    </div>
    <div className="st-decree">{children}</div>
  </>
);
