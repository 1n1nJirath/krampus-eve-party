import React from 'react';
import type { ToyFactoryHelp } from '../logic/elfPowers';
import { getToyFactoryPayout } from '../logic/toyFactoryLogic';

/** Wrong-slot counts with a row of their own; anything above shares the last row */
const LISTED_WRONG_COUNTS = [0, 1, 2, 3, 4];
const LAST_ROW = LISTED_WRONG_COUNTS.length;

interface Game3PayoutTableProps {
  /** Marks the row of the round that was just scored */
  wrongCount?: number;
  /** What the elves of the round's two teams change */
  help?: ToyFactoryHelp;
}

export const Game3PayoutTable: React.FC<Game3PayoutTableProps> = ({ wrongCount, help }) => {
  const activeRow = wrongCount === undefined ? -1 : Math.min(wrongCount, LAST_ROW);
  const lastPayout = getToyFactoryPayout(LAST_ROW, help);

  const rows = [
    ...LISTED_WRONG_COUNTS.map((wrong) => {
      const payout = getToyFactoryPayout(wrong, help);
      return {
        label: wrong === 0 ? 'ไม่ผิดเลย' : `${wrong} ช่อง`,
        sorting: `${payout.sortingReward} ฿`,
        holding: payout.isHoldingCursed ? '💀 โดนสาป' : `${payout.holdingReward} ฿`,
      };
    }),
    {
      label: `${LAST_ROW} ช่องขึ้นไป`,
      sorting: `${lastPayout.sortingReward} ฿ ลงไป`,
      holding: lastPayout.isHoldingCursed ? '💀 โดนสาป' : '0 ฿',
    },
  ];

  return (
    <table
      className="kp-ink w-full border-collapse text-sm font-bold tabular-nums"
    >
      <thead>
        <tr className="kp-hl">
          <th className="py-1.5 pl-2 text-left font-black">เรียงผิด</th>
          <th className="py-1.5 text-right font-black">แก๊งเรียงได้</th>
          <th className="py-1.5 pr-2 text-right font-black">แก๊งถือคำตอบได้</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, idx) => (
          <tr
            key={row.label}
            className={`kp-ruled ${idx === activeRow ? 'is-on' : ''}`}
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
