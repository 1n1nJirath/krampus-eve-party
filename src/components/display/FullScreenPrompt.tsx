import React, { useEffect, useState } from 'react';
import { followBigScreenOrders } from '../../utils/bigScreen';

/** Projector: goes full screen when the GM page says so, or asks for a click if the browser insists. */
export const FullScreenPrompt: React.FC = () => {
  const [isWaiting, setIsWaiting] = useState(false);
  useEffect(() => followBigScreenOrders(setIsWaiting), []);
  if (!isWaiting) return null;
  return (
    <button
      type="button"
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[70] px-6 py-3 rounded-lg bg-[#7d0714] border-2 border-[#ffc65c] text-[#fff1d6] text-xl md:text-3xl cursor-pointer font-manor-display"
    >
      คลิกจอนี้หนึ่งที ข้าจะได้ขยายร่างเต็มจอ~
    </button>
  );
};
