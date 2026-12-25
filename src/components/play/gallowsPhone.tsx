import React from 'react';
import type { AmidakujiState, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import {
  AMIDAKUJI_GAPS,
  AMIDAKUJI_LANES,
  AMIDAKUJI_SPECTATOR_COLS,
  getRopeOwner,
} from '../../logic/amidakuji';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { GothicWineChalice } from '../GothicWineChalice';
import { LadderExample } from '../RopeField';

const CUPS = [1, 2, 3, 4];
const LANES = Array.from({ length: AMIDAKUJI_LANES }, (_, i) => i + 1);

/** Four goblets on Krampus's red table. */
export const CupTable: React.FC<{
  picked: number[];
  look: (cup: number, isPicked: boolean) => 'normal' | 'selected' | 'poisoned' | 'empty';
  isLocked: boolean;
  onPick: (cup: number) => void;
}> = ({ picked, look, isLocked, onPick }) => (
  <div className="lp-table">
    {CUPS.map((cup) => {
      const isPicked = picked.includes(cup);
      return (
        <button
          key={cup}
          type="button"
          disabled={isLocked}
          aria-pressed={isPicked}
          aria-label={`แก้วหมายเลข ${cup}`}
          onClick={() => onPick(cup)}
          className={isPicked ? 'is-on' : picked.length ? 'is-faded' : ''}
        >
          <GothicWineChalice numeral={cup} variant={look(cup, isPicked)} showBaseNumeral={false} />
          <b>{cup}</b>
        </button>
      );
    })}
  </div>
);

/** How to run the ropes, and nothing of the real ones: those hang on the big screen only. */
export const LadderLesson: React.FC = () => (
  <figure className="lp-lesson">
    <figcaption>ตัวอย่างวิธีวิ่ง</figcaption>
    <LadderExample />
  </figure>
);

/** Which rope to start on. A rope that another gang holds shows who has it. */
export const RopePicker: React.FC<{
  picked?: number;
  lanePicks: AmidakujiState['lanePicks'];
  teams: Record<TeamId, Team>;
  teamId: TeamId;
  isLocked: boolean;
  onPick: (lane: number) => void;
}> = ({ picked, lanePicks, teams, teamId, isLocked, onPick }) => (
  <div className="lp-lanes">
    {LANES.map((lane) => {
      const owner = getRopeOwner(lanePicks, lane);
      const isTaken = owner !== undefined && owner !== teamId;
      const shown = isTaken ? owner : picked === lane ? teamId : null;
      return (
        <button
          key={lane}
          type="button"
          disabled={isLocked || isTaken}
          aria-pressed={picked === lane}
          aria-label={isTaken ? `เส้น ${lane} ${getDisplayTeamLabel(teams[owner])} เอาไปแล้ว` : `เส้น ${lane}`}
          className={isTaken ? 'is-taken' : undefined}
          onClick={() => onPick(lane)}
        >
          <b>{lane}</b>
          {shown && <img src={getTeamCharSrc(teams[shown], shown)} alt="" />}
          {isTaken && <small>โดนชิงแล้ว</small>}
        </button>
      );
    })}
  </div>
);

const PLACE_NAMES = ['ต้นทาง', 'กลางทาง', 'ปลายทาง'];

/** Where to hang a bridge: which part of the way, named as on the big screen, and between which ropes. */
export const BridgePicker: React.FC<{
  picked: { row: number; gap: number } | null;
  canPlace: (row: number, gap: number) => boolean;
  isLocked: boolean;
  onPick: (spot: { row: number; gap: number }) => void;
}> = ({ picked, canPlace, isLocked, onPick }) => (
  <div className="lp-bridges">
    <span>เส้น</span>
    {PLACE_NAMES.map((name) => (
      <span key={name}>{name}</span>
    ))}
    {Array.from({ length: AMIDAKUJI_GAPS }, (_, gap) => (
      <React.Fragment key={gap}>
        <b>
          {gap + 1} กับ {gap + 2}
        </b>
        {AMIDAKUJI_SPECTATOR_COLS.map((row, i) => {
          const isPicked = picked?.row === row && picked.gap === gap;
          const isFree = canPlace(row, gap);
          return (
            <button
              key={row}
              type="button"
              disabled={isLocked || !isFree}
              aria-pressed={isPicked}
              aria-label={`วางสะพานเชื่อมเส้น ${gap + 1} กับ ${gap + 2} ช่วง${PLACE_NAMES[i]}`}
              onClick={() => onPick({ row, gap })}
            >
              {isPicked ? 'ตรงนี้' : isFree ? '+' : 'วางไม่ได้'}
            </button>
          );
        })}
      </React.Fragment>
    ))}
  </div>
);

/** A choice between two sides, each with its own picture. */
export const TwoSides: React.FC<{
  sides: Array<{ id: string; art: React.ReactNode; title: string; detail: string; tone: 'good' | 'bad' | 'cool' }>;
  chosen: string | null;
  isLocked: boolean;
  onChoose: (id: string) => void;
}> = ({ sides, chosen, isLocked, onChoose }) => (
  <div className="lp-sides">
    {sides.map(({ id, art, title, detail, tone }) => (
      <button
        key={id}
        type="button"
        disabled={isLocked}
        aria-pressed={chosen === id}
        onClick={() => onChoose(id)}
        className={`is-${tone} ${chosen === id ? 'is-on' : chosen ? 'is-faded' : ''}`}
      >
        <span aria-hidden="true">{art}</span>
        <strong>{title}</strong>
        <small>{detail}</small>
      </button>
    ))}
  </div>
);

/** A bag of coins on its way: shared out, or grabbed. */
export const PotArt: React.FC<{ isGrabbed: boolean }> = ({ isGrabbed }) => (
  <svg viewBox="0 0 120 84">
    {isGrabbed ? (
      <>
        <path d="M34 78C14 70 16 40 42 30h30c26 10 28 40 8 48z" fill="#9a6a32" stroke="#2a170a" strokeWidth="3" />
        <path d="M44 30l-8-12h42l-8 12z" fill="#b98545" stroke="#2a170a" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="57" cy="55" r="14" fill="#f2c13c" stroke="#5a3606" strokeWidth="3" />
        <path d="M118 30L84 38c-9 2-12 9-7 13 3 3 8 2 12 0l3 11c7 8 18 6 26 3z" fill="#5a3a2a" stroke="#1c0e07" strokeWidth="3" strokeLinejoin="round" />
        <path d="M84 38l-8 2M80 47l-8 3M88 60l-7 5" stroke="#1c0e07" strokeWidth="5" strokeLinecap="round" />
      </>
    ) : (
      [26, 60, 94].map((x, i) => (
        <g key={x} fill="#f2c13c" stroke="#5a3606" strokeWidth="2.6">
          {[72, 63, 54, ...(i === 1 ? [45] : [])].map((y) => (
            <ellipse key={y} cx={x} cy={y} rx="15" ry="6.5" />
          ))}
        </g>
      ))
    )}
  </svg>
);

/** How far Krampus is behind on the stairs. */
export const ChaseStrip: React.FC<{
  team: Team;
  teamId: TeamId;
  isGhost: boolean;
  step: number;
  /** Missing while the big screen is still telling */
  gap: number | null;
}> = ({ team, teamId, isGhost, step, gap }) => {
  // The strip shows the last eight steps
  const away = gap === null ? 0 : Math.min(8, gap);
  return (
    <div className="lp-chase">
      <div className="lp-steps" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} style={{ height: `${10 + i * 3}px` }} />
        ))}
        {gap !== null && (
          <img
            src={KRAMPUS_SPRITES.chase}
            alt=""
            style={{ left: `${((8 - away) / 9) * 100}%`, bottom: `${10 + (8 - away) * 3}px` }}
          />
        )}
        <img src={getTeamCharSrc(team, teamId)} alt="" className="is-gang" style={{ bottom: '34px' }} />
      </div>
      <p>
        {isGhost ? 'วิญญาณ ' : ''}อยู่ขั้น {step}
        {gap !== null && <b className={gap <= 2 ? 'is-close' : ''}>ข้าตามหลังอยู่ {gap} ขั้น~</b>}
      </p>
    </div>
  );
};
