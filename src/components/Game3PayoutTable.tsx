import React from 'react';
import { getToyFactoryPayout } from '../logic/toyFactoryLogic';

/** Wrong-slot counts with a row of their own; anything above shares the last row */
const LISTED_WRONG_COUNTS = [0, 1, 2, 3, 4];
const LAST_ROW = LISTED_WRONG_COUNTS.length;

interface Game3PayoutTableProps {
  /** `paper` sits in the rules popup, `dark` on the phone's game cards */
  tone?: 'paper' | 'dark';
  /** Marks the row of the round that was just scored */
  wrongCount?: number;
}

export const Game3PayoutTable: React.FC<Game3PayoutTableProps> = ({ tone = 'dark', wrongCount }) => {
  const isPaper = tone === 'paper';
  const activeRow = wrongCount === undefined ? -1 : Math.min(wrongCount, LAST_ROW);
  const lastPayout = getToyFactoryPayout(LAST_ROW);

  const rows = [
    ...LISTED_WRONG_COUNTS.map((wrong) => {
      const payout = getToyFactoryPayout(wrong);
      return {
        label: wrong === 0 ? 'ไม่ผิดเลย' : `${wrong} ช่อง`,
        sorting: `${payout.sortingReward} ฿`,
        holding: payout.isHoldingCursed ? '💀 โดนสาป' : `${payout.holdingReward} ฿`,
      };
    }),
    {
      label: `${LAST_ROW} ช่องขึ้นไป`,
      sorting: `${lastPayout.sortingReward} ฿ ลงไป`,
      holding: '💀 โดนสาป',
    },
  ];

  return (
    <table
      className={`w-full border-collapse text-sm font-bold tabular-nums ${
        isPaper ? 'text-[#1E1610]' : 'text-[#F3E8D2]'
      }`}
    >
      <thead>
        <tr className={isPaper ? 'text-[#4A0E17]' : 'text-[#F6C76A]'}>
          <th className="py-1.5 pl-2 text-left font-black">เรียงผิด</th>
          <th className="py-1.5 text-right font-black">ทีมเรียงได้</th>
          <th className="py-1.5 pr-2 text-right font-black">ทีมถือคำตอบได้</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, idx) => (
          <tr
            key={row.label}
            className={`border-t ${isPaper ? 'border-[#C89D54]/50' : 'border-[#C89D54]/30'} ${
              idx === activeRow ? 'bg-[#C89D54] text-[#1E1610]' : ''
            }`}
          >
            <td className="py-1.5 pl-2 text-left whitespace-nowrap">{row.label}</td>
            <td className="py-1.5 text-right whitespace-nowrap">{row.sorting}</td>
            <td className="py-1.5 pr-2 text-right whitespace-nowrap">{row.holding}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
