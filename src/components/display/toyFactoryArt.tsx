import React from 'react';
import type { Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import '../../styles/toyFactoryDisplay.css';

const WRAPPINGS = [
  { paper: '#a82a2a', shade: '#7d1a1c', ribbon: '#f0bd4b' },
  { paper: '#2f7350', shade: '#1e5238', ribbon: '#f1e4c4' },
  { paper: '#c8902f', shade: '#96671a', ribbon: '#8f1f22' },
] as const;

/** Wall of riveted steel plates. Children are laid out on a 16:9 stage of 100 x 56.25 units. */
export const FactoryHouse: React.FC<{
  className?: string;
  isOver?: boolean;
  children: React.ReactNode;
}> = ({ className = '', isOver, children }) => (
  <div className={`tf ${isOver ? 'is-over' : ''} ${className}`}>
    <div aria-hidden="true" className="tf-wall" />
    <div className="tf-stage">{children}</div>
  </div>
);

export const SignBoard: React.FC<{ label: string; aside?: string; title: string }> = ({
  label,
  aside,
  title,
}) => (
  <header className="tf-sign">
    <div className="tf-kicker">
      <span>
        {label.split(' · ').map((part) => (
          <span key={part}>{part}</span>
        ))}
      </span>
      {aside && <span>{aside}</span>}
    </div>
    <h1 className={title.length > 48 ? 'is-long' : undefined}>{title}</h1>
  </header>
);

export const FactoryClock: React.FC<{
  seconds: number;
  isUrgent: boolean;
  isBroken: boolean;
}> = ({ seconds, isUrgent, isBroken }) => (
  <div
    className={`tf-clock ${isBroken ? 'is-broken' : isUrgent ? 'is-urgent' : ''}`}
    aria-label={isBroken ? 'นาฬิกาถูกดับไฟ' : `เหลือเวลา ${seconds} วินาที`}
  >
    <b>{isBroken ? '??' : seconds}</b>
  </div>
);

/** A wrapped present. `index` picks the wrapping, `number` goes on the tag. */
export const GiftBox: React.FC<{
  index: number;
  number?: number;
  isOpen?: boolean;
  isEmpty?: boolean;
  /** Something inside lifts the lid and looks out. */
  isPeeking?: boolean;
}> = ({ index, number, isOpen, isEmpty, isPeeking }) => {
  const { paper, shade, ribbon } = isEmpty
    ? { paper: '#46534f', shade: '#333e3b', ribbon: '#5e6d68' }
    : WRAPPINGS[index % WRAPPINGS.length];
  return (
    <svg viewBox="0 0 120 116" aria-hidden="true" className="tf-gift">
      {isOpen && <path d="M12 46 22 34H98l10 12z" fill="#130c08" />}
      {isPeeking && (
        <g>
          <path d="M14 26H106V48H14z" fill="#130c08" />
          <g className="tf-eyes" fill="#ffd23c">
            <path d="M34 32l20 4c-2 8-18 7-20-4zM86 32l-20 4c2 8 18 7 20-4z" />
          </g>
        </g>
      )}
      <path d="M12 46H108V112H12z" fill={paper} />
      <path d="M84 46H108V112H84zM12 104H108V112H12z" fill={shade} />
      <path d="M52 46H68V112H52z" fill={ribbon} />
      {!isEmpty && (
        <g
          className="tf-lid"
          transform={
            isOpen
              ? 'translate(-6 -6) rotate(-16 8 44)'
              : isPeeking
              ? 'translate(0 -20) rotate(-3 60 40)'
              : undefined
          }
        >
          <path d="M6 28H114V48H6z" fill={paper} />
          <path d="M6 42H114V48H6z" fill={shade} />
          <path d="M52 28H68V48H52z" fill={ribbon} />
          <path
            d="M60 28C44 30 26 24 30 12S54 10 60 28C66 10 86 0 90 12S76 30 60 28z"
            fill="none"
            stroke={ribbon}
            strokeWidth="7"
            strokeLinejoin="round"
          />
        </g>
      )}
      {number !== undefined && (
        <>
          <circle cx="60" cy="79" r={isOpen ? 32 : 25} fill="#f7ecd0" stroke="#3a2412" strokeWidth="3" />
          <text x="60" y={isOpen ? 94 : 91} textAnchor="middle" fontSize={isOpen ? 44 : 34} fill="#201a10" stroke="none">
            {number}
          </text>
        </>
      )}
    </svg>
  );
};

/** The crane that fetches presents: a claw on a chain. */
export const CraneClaw: React.FC = () => (
  <svg viewBox="-20 0 40 120" aria-hidden="true" className="tf-claw">
    <path d="M0-400V74" stroke="#1a2422" strokeWidth="6" />
    <path d="M0-400V74" stroke="#8c9a95" strokeWidth="3" strokeDasharray="7 4" />
    <path d="M-11 70H11L15 84H-15z" fill="#c22413" stroke="#1a100c" strokeWidth="2.4" strokeLinejoin="round" />
    <g fill="none" stroke="#1a100c" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-11 84L-17 100L-9 114M11 84L17 100L9 114" />
      <path d="M-11 84L-17 100L-9 114M11 84L17 100L9 114" stroke="#b9c4c0" strokeWidth="4" />
    </g>
  </svg>
);

const CONFETTI = ['#e0452f', '#ffd23c', '#4f9a63', '#7cc4e8', '#f7ecd0', '#d98a2b'];

/** Light, paper and a flying lid from a present that has just burst open. */
export const GiftBurst: React.FC = () => (
  <div className="tf-burst" aria-hidden="true">
    <b />
    {Array.from({ length: 26 }, (_, i) => {
      const angle = (-165 + (i * 150) / 25) * (Math.PI / 180);
      const reach = 14 + ((i * 7) % 12);
      return (
        <i
          key={i}
          style={
            {
              '--dx': (Math.cos(angle) * reach * 1.5).toFixed(1),
              '--dy': (Math.sin(angle) * reach).toFixed(1),
              '--turn': `${(i % 2 ? 1 : -1) * (300 + i * 31)}deg`,
              background: CONFETTI[i % CONFETTI.length],
            } as React.CSSProperties
          }
        />
      );
    })}
  </div>
);

export const Belt: React.FC<{ isMoving?: boolean }> = ({ isMoving }) => (
  <div aria-hidden="true" className={`tf-belt ${isMoving ? 'is-moving' : ''}`}>
    <i />
  </div>
);

export type FactoryRole = 'sort' | 'hold' | 'prank';

export const ROLE_NAMES: Record<FactoryRole, string> = {
  sort: 'แก๊งเรียง',
  hold: 'แก๊งถือคำตอบ',
  prank: 'แก๊งแกล้ง',
};

/** Who works on what this shift: one punch card for each team. */
export const ShiftCrew: React.FC<{
  crew: Array<{ teamId: TeamId; role: FactoryRole }>;
  teams: Record<TeamId, Team>;
}> = ({ crew, teams }) => (
  <div className="tf-crew">
    {crew.map(({ teamId, role }) => (
      <div key={teamId} className={`is-${role}`}>
        <img src={getTeamCharSrc(teams[teamId], teamId)} alt="" />
        <div>
          <span>{ROLE_NAMES[role]}</span>
          <strong>{getDisplayTeamLabel(teams[teamId])}</strong>
        </div>
      </div>
    ))}
  </div>
);

/** The rules or the result, in Krampus's words. `isAlone`: he is not on the screen elsewhere. */
export const ForemanNote: React.FC<{ lines: string[]; isAlone: boolean }> = ({ lines, isAlone }) => (
  <div className="tf-foreman">
    {isAlone && <img src={KRAMPUS_SPRITES.gift} alt="" />}
    <p>
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </p>
  </div>
);
