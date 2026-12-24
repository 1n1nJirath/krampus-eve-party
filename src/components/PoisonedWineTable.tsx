import React, { useEffect } from 'react';
import { Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import type { WineShow } from '../logic/gallowsShow';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { soundFX } from '../utils/sound';
import { useBeats } from '../utils/useBeats';
import { GothicWineChalice } from './GothicWineChalice';
import { ELF_SAVED_HEART, MinigameHeader } from './display/gallowsArt';
import { SkullIcon } from './display/gallowsIcons';

interface PoisonedWineTableProps {
  isRevealed: boolean;
  /** How the cups are drunk, once they are revealed. */
  show?: WineShow | null;
  poisonedChalices: number[];
  chalicePicks: Partial<Record<string, number>>;
  teams: Record<TeamId, Team>;
  teamIdsByChalice: Record<number, TeamId[]>;
  /** Its elf took the hit, so the poison cost this team nothing. */
  elfBlockedTeamId?: TeamId | null;
}

/**
 * Four goblets on a table. Who drank what stays hidden until the reveal; then the gangs drink cup by
 * cup, and every cup tells after they have swallowed.
 */
export const PoisonedWineTable: React.FC<PoisonedWineTableProps> = ({
  isRevealed,
  show = null,
  poisonedChalices,
  chalicePicks,
  teams,
  teamIdsByChalice,
  elfBlockedTeamId,
}) => {
  const drunkCount = Object.values(chalicePicks || {}).filter(
    (v) => typeof v === 'number' && v >= 1 && v <= 4
  ).length;
  const beats = show ? [...show.cups.flatMap((c) => [c.drinkMs, c.tellMs]), show.restMs] : [];
  const passed = useBeats(show?.key ?? null, beats);
  const isDone = isRevealed && passed >= beats.length;
  const turn = Math.ceil(passed / 2) - 1;
  const drinking = !isDone && passed % 2 === 1 ? show?.cups[turn]?.cup : undefined;

  useEffect(() => {
    if (!show || passed === Infinity) return;
    if (passed === 0) soundFX.play('riser');
    else if (passed < beats.length) {
      const isPoison = poisonedChalices.includes(show.cups[turn].cup);
      soundFX.play(passed % 2 === 1 ? 'wine-sip' : isPoison ? 'wine-poison' : 'wine-safe');
    } else {
      const isAnyoneHurt = show.cups.some((c) => poisonedChalices.includes(c.cup));
      soundFX.play(isAnyoneHurt ? 'heart-lost' : 'coin-up');
    }
  }, [show?.key, passed]);

  return (
    <>
      <MinigameHeader
        title="ถ้วยยาพิษ"
        line={
          !isRevealed
            ? 'แก้วไหนดีน้า ดื่มให้ดีล่ะ~'
            : isDone
              ? 'อร่อยไหมล่ะ~'
              : drinking
                ? 'อึก... อึก... อึก...'
                : 'แก้วไหนมียาพิษน้า...'
        }
      />
      <div aria-hidden="true" className="gl-table" />
      <div className="gl-goblets">
        {[1, 2, 3, 4].map((num) => {
          const cupTurn = show?.cups.findIndex((c) => c.cup === num) ?? -1;
          const isTold = isDone || (isRevealed && cupTurn !== -1 && passed >= cupTurn * 2 + 2);
          const isPoison = isTold && poisonedChalices.includes(num);
          const isDrinking = drinking === num;
          const drinkers = isRevealed ? teamIdsByChalice[num] || [] : [];
          return (
            <div
              key={num}
              className={`${!isTold ? '' : isPoison ? 'is-poison' : 'is-clean'} ${isDrinking ? 'is-drinking' : ''} ${drinking && !isDrinking ? 'is-waiting' : ''}`}
            >
              <div className={`gl-drinkers is-${drinkers.length}`}>
                {drinkers.map((tid) => (
                  <figure key={tid}>
                    <figcaption>{getDisplayTeamLabel(teams[tid])}</figcaption>
                    <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                  </figure>
                ))}
              </div>
              <div className="gl-goblet">
                <div className="gl-glass">
                  <GothicWineChalice
                    numeral={num}
                    variant={isPoison ? 'poisoned' : isTold ? 'safe' : 'normal'}
                    showBaseNumeral={false}
                  />
                </div>
                {isTold && (
                  <div aria-hidden="true" className="gl-fumes">
                    {Array.from({ length: 7 }, (_, i) => (
                      <i key={i} />
                    ))}
                  </div>
                )}
                <b>{num}</b>
              </div>
              {isTold && (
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
        isDone &&
        elfBlockedTeamId && (
          <p className="gl-bottom-line is-elf">
            {getDisplayTeamLabel(teams[elfBlockedTeamId])} {ELF_SAVED_HEART}
          </p>
        )
      )}
    </>
  );
};
