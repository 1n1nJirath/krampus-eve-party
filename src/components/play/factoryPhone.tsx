import React from 'react';
import type { Team, TeamId, ToyFactoryAssignment } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { isToyFactoryWildcard } from '../../logic/toyFactoryLogic';
import { Belt, type FactoryRole, GiftBox, ROLE_NAMES } from '../display/toyFactoryArt';
import { getTeamCharSrc } from '../../utils/teamCharacter';

/** The shift's punch cards. The gang's own comes first and is the big one. */
export const CrewCards: React.FC<{
  crew: Array<{ teamId: TeamId; role: FactoryRole }>;
  teams: Record<TeamId, Team>;
  self: TeamId;
}> = ({ crew, teams, self }) => (
  <ul className="fp-crew">
    {[...crew]
      .sort((a, b) => Number(b.teamId === self) - Number(a.teamId === self))
      .map(({ teamId, role }) => (
        <li key={teamId} data-role={role} className={teamId === self ? 'is-mine' : ''}>
          <img src={getTeamCharSrc(teams[teamId], teamId)} alt="" />
          <div>
            <strong>{teamId === self ? `พวกเจ้าเป็น${ROLE_NAMES[role]}` : ROLE_NAMES[role]}</strong>
            {teamId !== self && <span>{getDisplayTeamLabel(teams[teamId])}</span>}
          </div>
        </li>
      ))}
  </ul>
);

/** Six presents on two belts, the same ones as on the big screen. */
export const GiftShelf: React.FC<{
  boxes: Array<{ id: string; isUsed: boolean }>;
  chosenId: string | null;
  isDisabled: boolean;
  onChoose: (id: string | null) => void;
}> = ({ boxes, chosenId, isDisabled, onChoose }) => (
  <div className="fp-shelf">
    {[0, 3].map((start) => (
      <div key={start}>
        <div className="fp-gifts">
          {boxes.slice(start, start + 3).map(({ id, isUsed }, i) => {
            const number = start + i + 1;
            const isChosen = chosenId === id;
            return (
              <button
                key={id}
                type="button"
                disabled={isUsed || isDisabled}
                aria-pressed={isChosen}
                aria-label={isUsed ? `กล่อง ${number} เปิดไปแล้ว` : `กล่อง ${number}`}
                onClick={() => onChoose(isChosen ? null : id)}
                className={isChosen ? 'is-on' : chosenId ? 'is-faded' : ''}
              >
                <GiftBox index={number - 1} number={isUsed ? undefined : number} isEmpty={isUsed} isPeeking={isChosen} />
              </button>
            );
          })}
        </div>
        <Belt />
      </div>
    ))}
  </div>
);

/** What each member holds, as gift tags in two columns, so that all twelve fit without much scrolling. */
export const AnswerTags: React.FC<{
  assignments: ToyFactoryAssignment[];
  unitLabel: string;
  /** The GM has opened every answer, the odd ones included */
  isOpen: boolean;
}> = ({ assignments, unitLabel, isOpen }) => (
  <ul className="fp-tags">
    {assignments.map((a, i) => {
      const isHidden = isToyFactoryWildcard(a) && !isOpen;
      return (
        <li key={`${a.itemId}-${i}`} className={isHidden ? 'is-odd' : ''}>
          <span>{a.memberName}</span>
          {isHidden ? (
            <>
              <strong>ตัวป่วน ชื่ออะไรนะ?</strong>
              <b>{a.realValue || `? ${unitLabel}`}</b>
            </>
          ) : (
            <>
              <strong>{a.label}</strong>
              {isOpen && a.realValue && <b>{a.realValue}</b>}
            </>
          )}
        </li>
      );
    })}
  </ul>
);

/** The lever that puts out the clock's lamp. */
export const LeverArt: React.FC<{ isOff: boolean }> = ({ isOff }) => (
  <svg viewBox="0 0 150 96" className={`fp-lever ${isOff ? 'is-off' : ''}`} aria-hidden="true">
    <path d="M6 8h64v80H6z" fill="#14201d" stroke="#8c9a95" strokeWidth="4" />
    <path d="M32 22h12v52H32z" fill="#050807" />
    <g className="fp-handle">
      <path d="M38 50V20" stroke="#b9c4c0" strokeWidth="9" strokeLinecap="round" />
      <path d="M22 18h32" stroke="#d8361f" strokeWidth="15" strokeLinecap="round" />
    </g>
    <circle cx="38" cy="50" r="9" fill="#8c9a95" stroke="#0b1110" strokeWidth="3" />
    <path d="M70 66h28q14 0 14-14v-8" fill="none" stroke="#0b1110" strokeWidth="5" />
    <circle className="fp-glow" cx="112" cy="26" r="25" fill="#ffd05a" opacity="0.28" />
    <path className="fp-bulb" d="M112 8a17 17 0 0 1 9 31v7h-18v-7a17 17 0 0 1 9-31z" fill="#ffd96b" stroke="#0b1110" strokeWidth="3" />
    <path d="M103 45h18v9h-18z" fill="#8c9a95" stroke="#0b1110" strokeWidth="3" />
  </svg>
);
