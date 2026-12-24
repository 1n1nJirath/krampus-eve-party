import React from 'react';
import { ElfId, Team } from '../../types/game';
import { ELVES } from '../../logic/elfAuction';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { ElfPortrait } from '../ElfPortrait';
import { Nail, Paper } from './gateParts';

/** Wooden heading board; snow lies on it outside the mansion only. */
export const ElfBoard: React.FC<{ kicker: string; isSnowy?: boolean; children: React.ReactNode }> = ({
  kicker,
  isSnowy = false,
  children,
}) => (
  <header className={`gt-board ea-board ${isSnowy ? '' : 'is-indoors'}`}>
    <div className="gt-board-camp">{kicker}</div>
    <h1>{children}</h1>
  </header>
);

interface ElfNoticeProps {
  seed: number;
  figure: React.ReactNode;
  isLit?: boolean;
  isDim?: boolean;
  children: React.ReactNode;
}

/** Whoever the notice is about, standing over a sheet of paper nailed up below. */
export const ElfNotice: React.FC<ElfNoticeProps> = ({ seed, figure, isLit, isDim, children }) => (
  <article className="ea-notice" data-lit={isLit || undefined} data-dim={isDim || undefined}>
    <div className="ea-figure">{figure}</div>
    <div className="ea-paper">
      <Paper w={22} h={14} seed={seed} />
      <Nail />
      {children}
    </div>
  </article>
);

/** The couplet that hints at what the elf is good at, one half to a line. */
export const ElfVerse: React.FC<{ elf: ElfId }> = ({ elf }) => (
  <p className="ea-verse">
    {ELVES[elf].verse[0]}
    <br />
    {ELVES[elf].verse[1]}
  </p>
);

export const TeamWithElf: React.FC<{ team: Team }> = ({ team }) => (
  <>
    <img src={getTeamCharSrc(team, team.id)} alt="" />
    {team.elf && <ElfPortrait elf={team.elf} className="is-beside" />}
  </>
);
