import React, { useState } from 'react';
import { TeamId } from '../../types/game';
import { useGame } from '../../context/GameContext';
import { getElfPresses, type ElfPress } from '../../logic/elfPress';

/** Phone: what the gang can ask its elf right now. Help can't be taken back, so every button wants a second tap. */
export const ElfButtons: React.FC<{ teamId: TeamId }> = ({ teamId }) => {
  const { state, askElf, pendingActions } = useGame();
  const [open, setOpen] = useState<string | null>(null);
  const presses = getElfPresses(state, teamId);
  const isSending = Object.values(pendingActions).some((p) => p.teamId === teamId && p.type === 'USE_ELF');
  if (presses.length === 0) return null;
  const ask = (press: ElfPress, target?: string) => {
    askElf(teamId, press.power, target);
    setOpen(null);
  };
  return (
    <div className="ep-asks">
      {presses.map((press) => {
        const isOpen = open === press.power;
        return (
          <div key={press.power} className="ep-ask">
            <button
              type="button"
              disabled={isSending}
              aria-expanded={press.targets ? isOpen : undefined}
              data-open={isOpen || undefined}
              onClick={() => (isOpen && !press.targets ? ask(press) : setOpen(isOpen ? null : press.power))}
            >
              {isOpen && !press.targets ? 'ใช้แล้วเอาคืนไม่ได้นะ แตะอีกทีเพื่อใช้' : press.label}
              {press.left > 1 && !isOpen && <small>เหลือ {press.left} ครั้ง</small>}
            </button>
            {isOpen && press.targets && (
              <div className="ep-targets">
                {press.targets.map((t) => (
                  <button key={t.value} type="button" disabled={isSending} onClick={() => ask(press, t.value)}>
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
