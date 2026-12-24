import React, { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import type { TeamId } from '../../types/game';

const CONFIRM_MS = 4000;

/**
 * Lets every phone of a gang go: its QR code changes, and the phones may scan any gang. Asks for a
 * second press, because the gang can't play until it has scanned again.
 */
export const UnlockDeviceButton: React.FC<{ teamId: TeamId; className: string }> = ({
  teamId,
  className,
}) => {
  const { unlockTeamDevice } = useGame();
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    if (!isAsking) return;
    const id = window.setTimeout(() => setIsAsking(false), CONFIRM_MS);
    return () => window.clearTimeout(id);
  }, [isAsking]);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (isAsking) unlockTeamDevice(teamId);
        setIsAsking(!isAsking);
      }}
      title="มือถือของแก๊งนี้จะหลุดทันที แล้วต้องสแกน QR ใหม่ เลือกแก๊งไหนก็ได้ คะแนนไม่หาย"
      className={className}
    >
      {isAsking ? '⚠️ กดอีกครั้ง เครื่องเดิมจะหลุด' : '🔓 ปลดล็อกเครื่อง'}
    </button>
  );
};
