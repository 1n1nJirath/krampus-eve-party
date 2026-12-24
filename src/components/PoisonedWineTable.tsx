import React from 'react';
import { Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { GothicWineChalice } from './GothicWineChalice';
import { ELF_SAVED_HEART, MinigameHeader } from './display/gallowsArt';
import { SkullIcon } from './display/gallowsIcons';

interface PoisonedWineTableProps {
  isRevealed: boolean;
  poisonedChalices: number[];
  chalicePicks: Partial<Record<string, number>>;
  teams: Record<TeamId, Team>;
  teamIdsByChalice: Record<number, TeamId[]>;
  /** Its elf took the hit, so the poison cost this team nothing. */
  elfBlockedTeamId?: TeamId | null;
}

/** Four goblets on a table. Who drank what stays hidden until the reveal. */
export const PoisonedWineTable: React.FC<PoisonedWineTableProps> = ({
  isRevealed,
  poisonedChalices,
  chalicePicks,
  teams,
  teamIdsByChalice,
  elfBlockedTeamId,
}) => {
  const drunkCount = Object.values(chalicePicks || {}).filter(
    (v) => typeof v === 'number' && v >= 1 && v <= 4
  ).length;

  return (
    <>
      <MinigameHeader
        title="ถ้วยยาพิษ"
        line={isRevealed ? 'แก้วไหนมียาพิษน้า...' : 'แก้วไหนดีน้า ดื่มให้ดีล่ะ~'}
      />
      <div aria-hidden="true" className="gl-table" />
      <div className="gl-goblets">
        {[1, 2, 3, 4].map((num) => {
          const isPoison = isRevealed && poisonedChalices.includes(num);
          const drinkers = isRevealed ? teamIdsByChalice[num] || [] : [];
          return (
            <div key={num} className={!isRevealed ? '' : isPoison ? 'is-poison' : 'is-clean'}>
              <div className={`gl-drinkers is-${drinkers.length}`}>
                {drinkers.map((tid) => (
                  <figure key={tid}>
                    <figcaption>{getDisplayTeamLabel(teams[tid])}</figcaption>
                    <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                  </figure>
                ))}
              </div>
              <div className="gl-goblet">
                <GothicWineChalice
                  numeral={num}
                  variant={isPoison ? 'poisoned' : isRevealed ? 'safe' : 'normal'}
                  showBaseNumeral={false}
                />
                <b>{num}</b>
              </div>
              {isRevealed && (
                <p className={drinkers.length > 0 ? 'is-drunk' : ''}>
                  {isPoison && <SkullIcon />}
                  <span>
                    {drinkers.length > 0
                      ? isPoison
                        ? 'ยาพิษ! เสียหัวใจ 1 ดวง'
                        : 'รอด! ได้ 150 ฿'
                      : isPoison
                        ? 'ยาพิษ แต่ไม่มีใครดื่ม'
                        : 'ไม่มีพิษ แต่ไม่มีใครดื่ม'}
                  </span>
                </p>
              )}
            </div>
          );
        })}
      </div>
      {!isRevealed ? (
        <p className="gl-bottom-line">ดื่มไปแล้ว {drunkCount} แก๊ง แก้วไหน ข้ายังไม่บอก</p>
      ) : (
        elfBlockedTeamId && (
          <p className="gl-bottom-line is-elf">
            {getDisplayTeamLabel(teams[elfBlockedTeamId])} {ELF_SAVED_HEART}
          </p>
        )
      )}
    </>
  );
};
