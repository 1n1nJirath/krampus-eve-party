import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { AUTO_PICK_THINGS, describeAutoPick } from '../logic/autoPick';
import type { AutoPick, Team, TeamId } from '../types/game';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { DoorDefs, DoorFrame, DoorLeaf, DoorSvg } from './display/doorArt';
import { Nail, Paper } from './display/gateParts';
import { GiftBox } from './display/toyFactoryArt';
import { GothicWineChalice } from './GothicWineChalice';
import '../styles/autoPick.css';

const Thing: React.FC<{ kind: AutoPick['kind']; pick: string; teams: Record<TeamId, Team> }> = ({
  kind,
  pick,
  teams,
}) => {
  switch (kind) {
    case 'DOOR':
      return (
        <>
          <DoorSvg>
            <DoorLeaf variant={Math.max(0, pick.charCodeAt(0) - 65)} />
            <DoorFrame />
          </DoorSvg>
          <b>{pick}</b>
        </>
      );
    case 'BOX':
      return <GiftBox index={Number(pick) - 1} number={Number(pick)} />;
    case 'CUP':
      return (
        <>
          <GothicWineChalice numeral={Number(pick)} variant="normal" showBaseNumeral={false} />
          <b>{pick}</b>
        </>
      );
    case 'FRIEND':
      return <img src={getTeamCharSrc(teams[pick as TeamId], pick as TeamId)} alt="" />;
    case 'ROPE':
      return (
        <>
          <svg viewBox="0 0 60 120" aria-hidden="true">
            <path d="M30 0v120" stroke="#5c3a1c" strokeWidth="13" />
            <path d="M30 0v120" stroke="#c89a5b" strokeWidth="9" />
            <path d="M26 6l8 8m-8 6l8 8m-8 6l8 8m-8 6l8 8m-8 6l8 8m-8 6l8 8m-8 6l8 8m-8 6l8 8" stroke="#7d5227" strokeWidth="2.2" />
          </svg>
          <b>{pick}</b>
        </>
      );
  }
};

/**
 * Time is up and a gang had not chosen: once the clock is smashed, Krampus tells what he takes for it.
 * After this page the game goes on just as if the gang had chosen by itself.
 */
export const AutoPickPage: React.FC<{ on: 'screen' | 'phone'; teamId?: TeamId | null }> = ({
  on,
  teamId = null,
}) => {
  const { state, getAuthoritativeNow } = useGame();
  const autoPick = state.round.autoPick ?? null;
  const showAt = autoPick?.showAt ?? null;
  const [shownFor, setShownFor] = useState<number | null>(null);

  useEffect(() => {
    if (showAt === null) return;
    const show = () => {
      setShownFor(showAt);
      if (on === 'screen') soundFX.play('laugh');
    };
    const timer = window.setTimeout(show, Math.max(0, showAt - getAuthoritativeNow()));
    return () => window.clearTimeout(timer);
  }, [showAt, on, getAuthoritativeNow]);

  if (!autoPick || shownFor !== showAt) return null;
  const { line } = AUTO_PICK_THINGS[autoPick.kind];
  const all = Object.entries(autoPick.picks) as Array<[TeamId, string]>;
  const own = all.filter(([tid]) => tid === teamId);
  const isOwn = own.length > 0;
  const picks = isOwn ? own : all;

  return (
    <div role="status" className={`ap is-${on}`}>
      <div className="ap-stage">
        <DoorDefs />
        <img className="ap-krampus" src={KRAMPUS_SPRITES.key} alt="" />
        <div className="ap-sheet">
          <Paper w={62} h={44} seed={47} />
          <Nail />
          <p>{isOwn ? 'พวกเจ้าช้าไปแล้ว!' : 'ช้าไปแล้ว!'}</p>
          <h1>ข้าเลือกให้</h1>
          <ul data-count={picks.length}>
            {picks.map(([tid, pick]) => (
              <li key={tid}>
                <img src={getTeamCharSrc(state.teams[tid], tid)} alt="" />
                <div className="ap-thing" data-kind={autoPick.kind}>
                  <Thing kind={autoPick.kind} pick={pick} teams={state.teams} />
                </div>
                <strong>{describeAutoPick(state.teams, autoPick.kind, tid, pick)}</strong>
              </li>
            ))}
          </ul>
          <p className="ap-line">
            {line}
            {autoPick.fine && <b> ริบ {autoPick.fine.toLocaleString()} ฿ ด้วย!</b>}
          </p>
        </div>
      </div>
    </div>
  );
};
