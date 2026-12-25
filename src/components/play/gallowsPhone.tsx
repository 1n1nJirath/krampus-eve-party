import React from 'react';
import type { AmidakujiOutcome, Team, TeamId } from '../../types/game';
import { AMIDAKUJI_ROWS } from '../../logic/amidakuji';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { CandleIcon, CrownIcon, SkullIcon } from '../display/gallowsIcons';
import { GothicWineChalice } from '../GothicWineChalice';

const CUPS = [1, 2, 3, 4];
const LANES = [1, 2, 3, 4, 5, 6];
/** Middle of each rope, in % of the board's width, as on the big screen */
const ropeX = (lane: number) => ((lane - 0.5) / LANES.length) * 100;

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

const OUTCOMES: Record<AmidakujiOutcome, { Icon: typeof SkullIcon; text: string; tone: string }> = {
  EXECUTE: { Icon: SkullIcon, text: 'เสียใจ', tone: 'is-bad' },
  JACKPOT_300: { Icon: CrownIcon, text: '300 ฿', tone: 'is-gold' },
  SAFE_150: { Icon: CandleIcon, text: '150 ฿', tone: '' },
};

/** The six ropes of the big screen, top to bottom. Krampus's own bridges stay hidden in the fog. */
export const RopeBoard: React.FC<{
  outcomes: AmidakujiOutcome[];
  lit: number[];
  /** Who starts on each rope */
  riders: Array<{ lane: number; team: Team; teamId: TeamId }>;
  /** Picking a rope; missing when the gang places a bridge instead */
  onPickLane?: (lane: number) => void;
  isLocked?: boolean;
  bridge?: { row: number; gap: number } | null;
  /** Free places for a bridge */
  spots?: Array<{ row: number; gap: number }>;
  onPickSpot?: (spot: { row: number; gap: number }) => void;
}> = ({ outcomes, lit, riders, onPickLane, isLocked, bridge, spots = [], onPickSpot }) => {
  const rowY = (row: number) => ((row + 0.5) / AMIDAKUJI_ROWS) * 100;
  return (
    <div className="lp-ropes">
      <div className="lp-tops">
        {LANES.map((lane) => {
          const rider = riders.find((r) => r.lane === lane);
          const top = (
            <>
              <span>{rider && <img src={getTeamCharSrc(rider.team, rider.teamId)} alt="" />}</span>
              <b>{lane}</b>
            </>
          );
          return onPickLane ? (
            <button
              key={lane}
              type="button"
              disabled={isLocked}
              aria-pressed={lit.includes(lane)}
              aria-label={`เส้น ${lane}`}
              onClick={() => onPickLane(lane)}
              className={lit.includes(lane) ? 'is-on' : ''}
            >
              {top}
            </button>
          ) : (
            <div key={lane} className={lit.includes(lane) ? 'is-on' : ''}>
              {top}
            </div>
          );
        })}
      </div>
      <div className="lp-middle">
        {LANES.map((lane) => (
          <i key={lane} className={lit.includes(lane) ? 'is-on' : ''} style={{ left: `${ropeX(lane)}%` }} />
        ))}
        {onPickLane && <p>ข้าซ่อนสะพานไว้ในนี้~</p>}
        {bridge && (
          <em
            style={{
              left: `${ropeX(bridge.gap + 1)}%`,
              width: `${100 / LANES.length}%`,
              top: `${rowY(bridge.row)}%`,
            }}
          />
        )}
        {spots.map(({ row, gap }) => {
          const isPicked = bridge?.row === row && bridge.gap === gap;
          return (
            <button
              key={`${row}-${gap}`}
              type="button"
              disabled={isLocked}
              onClick={() => onPickSpot?.({ row, gap })}
              aria-label={`วางสะพานเชื่อมเส้น ${gap + 1} และ ${gap + 2}`}
              aria-pressed={isPicked}
              style={{ left: `${(ropeX(gap + 1) + ropeX(gap + 2)) / 2}%`, top: `${rowY(row)}%` }}
            >
              {!isPicked && <span>+</span>}
            </button>
          );
        })}
      </div>
      <div className="lp-ends">
        {outcomes.map((outcome, i) => {
          const { Icon, text, tone } = OUTCOMES[outcome];
          return (
            <span key={i} className={tone}>
              <Icon />
              {text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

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
