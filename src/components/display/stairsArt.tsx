import React from 'react';
import type { Team, TeamId } from '../../types/game';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { GallowsHouse } from './gallowsArt';
import { ThroneArt } from './ThroneArt';
import { CrownIcon } from './gallowsIcons';
import '../../styles/stairsDisplay.css';

/** The stairwell above the killing floor: black stone lit by embers from below. */
export const StairsHouse: React.FC<React.ComponentProps<typeof GallowsHouse>> = ({
  className = '',
  ...rest
}) => <GallowsHouse className={`st ${className}`} {...rest} />;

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
