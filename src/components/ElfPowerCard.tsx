import React from 'react';
import { useGame } from '../context/GameContext';
import { TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { ELVES } from '../logic/elfAuction';
import { ELF_ARMED_TEXT, ELF_POWERS, getElfGame, isElfTired } from '../logic/elfPowers';
import { ROOM_NAMES } from '../logic/stageNames';
import { useHeldValue } from '../utils/useDoorKnock';
import { ElfPortrait } from './ElfPortrait';
import { ElfButtons } from './play/ElfButtons';

/** Team phone: every elf's power when a game starts, then a reminder of the team's own. */
export const ElfPowerCard: React.FC<{
  teamId: TeamId;
  /** The big screen is still telling a result, so the card may not say yet that the elf stepped in. */
  isWaiting: boolean;
}> = ({ teamId, isWaiting }) => {
  const { state } = useGame();
  const { round, teams } = state;
  const game = getElfGame(round);
  const { elf } = teams[teamId];
  const elfSpent = useHeldValue(teams[teamId].elfSpent, isWaiting);
  if (!game) return null;

  if (round.elfIntro) {
    const others = TEAM_ORDER.filter((tid) => tid !== teamId && teams[tid].elf);
    return (
      <div className="fixed inset-0 z-40 kp-shade overflow-y-auto p-4 flex">
        <div className="kp-board m-auto max-w-md w-full p-5 space-y-4 text-center">
          <p className="text-sm font-black kp-dim">{ROOM_NAMES[game]}</p>
          {elf && (
            <div className="flex flex-col items-center gap-2">
              <ElfPortrait elf={elf} className="h-36" />
              <h2 className="kp-h text-2xl kp-hl">{ELVES[elf].name}ของพวกเจ้า</h2>
              <p className="text-lg font-black kp-ink leading-snug">{ELF_POWERS[elf][game]}</p>
            </div>
          )}
          <ul className="space-y-2 text-left">
            {others.map((tid) => {
              const other = teams[tid].elf!;
              return (
                <li key={tid} className="kp-inset flex items-center gap-3 px-3 py-2">
                  <ElfPortrait elf={other} className="h-14 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-black kp-hl">
                      {getDisplayTeamLabel(teams[tid])} มี{ELVES[other].name}
                    </div>
                    <div className="text-sm font-bold kp-ink leading-snug">{ELF_POWERS[other][game]}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }

  if (!elf) return null;
  const hint = round.elfHint?.teamId === teamId ? round.elfHint : null;
  const armed = round.elfArmed?.[teamId];
  const isUsed = !hint && !armed && isElfTired({ elf, elfSpent }, game);
  const { name } = ELVES[elf];
  return (
    <section className={`ep ${hint || armed ? 'is-hint' : isUsed ? 'is-used' : ''}`}>
      <ElfPortrait elf={elf} className="ep-elf" />
      <div className="ep-say">
        <strong>
          {hint ? `${name}กระซิบว่า` : armed ? `${name}พร้อมช่วยแล้ว` : isUsed ? `${name}ช่วยไปแล้ว` : `${name}คอยช่วยพวกเจ้าอยู่`}
        </strong>
        <p>{hint ? hint.text : armed ? ELF_ARMED_TEXT[armed] : isUsed ? 'ห้องหน้าค่อยว่ากันใหม่~' : ELF_POWERS[elf][game]}</p>
        <ElfButtons teamId={teamId} />
      </div>
    </section>
  );
};
