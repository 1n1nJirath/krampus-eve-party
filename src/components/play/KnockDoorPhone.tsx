import React, { useEffect, useState } from 'react';
import { KNOCK_MS } from '../../logic/mansionDoor';
import { FrontDoor } from '../display/porchArt';
import '../../styles/mansionPorch.css';

interface KnockDoorPhoneProps {
  knocks: number;
  onKnock: () => void;
}

/** The mansion's front door on a gang's phone. The knock is heard from the big screen. */
export const KnockDoorPhone: React.FC<KnockDoorPhoneProps> = ({ knocks, onKnock }) => {
  const [presses, setPresses] = useState(0);
  const [isKnocking, setIsKnocking] = useState(false);

  useEffect(() => {
    if (!isKnocking) return;
    const timer = window.setTimeout(() => setIsKnocking(false), KNOCK_MS);
    return () => window.clearTimeout(timer);
  }, [isKnocking]);

  const knock = () => {
    if (isKnocking) return;
    setPresses((n) => n + 1);
    setIsKnocking(true);
    onKnock();
  };

  return (
    <div className="kp-board flex-1 flex flex-col items-center justify-center kp-ink p-5 text-center my-2 space-y-4">
      <h2 className="font-manor-display text-2xl font-bold kp-hl">
        {knocks ? 'ข้าได้ยินแล้ว~' : 'อยากเข้ามาก็เคาะสิ~'}
      </h2>
      <svg viewBox="-170 -14 340 540" aria-hidden="true" className="w-full max-h-[42vh]">
        <g key={presses} className={isKnocking ? 'po-shake' : ''}>
          <FrontDoor rings={isKnocking ? ['po-ring', 'po-ring'] : undefined} />
        </g>
      </svg>
      <button
        type="button"
        onClick={knock}
        disabled={isKnocking}
        className="kp-cta w-full min-h-[64px] py-4 font-manor-display font-bold text-2xl touch-manipulation select-none disabled:opacity-70"
      >
        {isKnocking ? 'ก๊อก ก๊อก ก๊อก...' : knocks ? 'เคาะอีกที' : 'เคาะประตู'}
      </button>
      <p className="text-sm font-bold kp-dim">
        {knocks ? 'รอแก๊งอื่นก่อน เงยหน้าดูจอใหญ่ได้เลย' : 'กดแล้วเงยหน้าดูจอใหญ่'}
      </p>
    </div>
  );
};
