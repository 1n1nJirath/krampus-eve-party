import React, { useEffect, useState } from 'react';
import { bgmEngine } from '../../utils/bgm';
import { soundFX } from '../../utils/sound';

/** Projector: asks for the one click that browsers want before they let a page make sound. */
export const SoundUnlock: React.FC = () => {
  const [isWaiting, setIsWaiting] = useState(false);

  useEffect(() => {
    const check = () => setIsWaiting(soundFX.isWaitingForClick());
    const unlock = async () => {
      bgmEngine.unlock();
      await soundFX.unlock();
      check();
    };
    const id = window.setTimeout(check, 800);
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  if (!isWaiting) return null;
  return (
    <button
      type="button"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] px-6 py-3 rounded-lg bg-[#7d0714] border-2 border-[#ffc65c] text-[#fff1d6] text-xl md:text-3xl cursor-pointer font-manor-display"
    >
      🔇 คลิกจอนี้หนึ่งที ข้าจะได้ส่งเสียง~
    </button>
  );
};
