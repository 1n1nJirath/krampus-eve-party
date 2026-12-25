import React from 'react';
import type { LastManStandingState } from '../../types/game';
import '../../styles/greedTax.css';

const PILE = [
  [-48, 0], [-16, 0], [16, 0], [48, 0], [-32, -22], [0, -22], [32, -22], [0, -44],
];

/** The gang's own tax. It is told in the moment Krampus reaches the gang on the big screen. */
export const GreedTaxPhone: React.FC<{
  tax?: LastManStandingState['greedTaxReport'][number];
  isWaiting: boolean;
}> = ({ tax, isWaiting }) => (
  <div
    className={`kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 ${isWaiting ? '' : tax ? 'kp-bad' : 'kp-good'}`}
  >
    <div aria-hidden="true" className={`tx-phone ${!isWaiting && tax ? 'is-taken' : ''}`}>
      {PILE.map(([x, y], i) => (
        <i
          key={i}
          style={{ '--x': `${x}px`, '--y': `${y}px`, animationDelay: `${(8 - i) * 70}ms` } as React.CSSProperties}
        />
      ))}
    </div>
    <h3 className="kp-h text-xl kp-ink">
      {isWaiting ? 'ข้าเดินเก็บภาษีอยู่ เดี๋ยวก็ถึงพวกเจ้า~' : tax ? 'ตุนไว้เยอะนักนะ!' : 'ไม่เกินนี่นา รอดไป~'}
    </h3>
    {!isWaiting && (
      <p className="kp-inset px-4 py-2 text-base font-black kp-ink">
        {tax
          ? `ข้าเก็บไป ${tax.lost.toLocaleString()} ฿${tax.elfHelped ? ' เอลฟ์ออมสินช่วยไว้ครึ่งนึง' : ''}`
          : 'เงินอยู่ครบทุกบาท'}
      </p>
    )}
  </div>
);
