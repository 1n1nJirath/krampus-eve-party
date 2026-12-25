import React from 'react';
import { useGame } from '../../../context/GameContext';
import { TEAM_ORDER } from '../../../data/initialData';
import {
  BARE_HEAD_FINE,
  BRIGHT_REWARD,
  getOpenCounts,
  MAX_COUNTED,
} from '../../../logic/openingMoney';
import { Btn } from '../kit';

/** How many children of each gang the announcement on the screen is about. */
export const OpeningCounts: React.FC = () => {
  const { state, countOpeningChildren } = useGame();
  const opening = state.elfAuction?.opening;
  const counts = getOpenCounts(opening);
  if (!counts) return null;
  const isBright = opening?.step === 'BRIGHT_CALL';
  return (
    <section className="gm-card gm-stack">
      <h2 className="gm-say">
        {isBright ? 'ใส่สีแดงหรือสีเขียวกี่คน' : 'ไม่ใส่เครื่องหัวกี่คน'}
      </h2>
      <div className="gm-four">
        {TEAM_ORDER.map((tid) => {
          const count = counts[tid];
          const { number } = state.teams[tid];
          return (
            <div key={tid} className="gm-stack" role="group" aria-label={`แก๊ง ${number}`}>
              <span>แก๊ง {number}</span>
              <div className="gm-row" style={{ flexWrap: 'nowrap' }}>
                <Btn
                  aria-label="ลด 1 คน"
                  disabled={count <= 0}
                  onClick={() => countOpeningChildren(tid, count - 1)}
                >
                  −
                </Btn>
                <output className="gm-say gm-num">{count} คน</output>
                <Btn
                  aria-label="เพิ่ม 1 คน"
                  disabled={count >= MAX_COUNTED}
                  onClick={() => countOpeningChildren(tid, count + 1)}
                >
                  +
                </Btn>
              </div>
              <span className="gm-muted gm-small gm-num">
                {isBright ? `ได้ ${count * BRIGHT_REWARD} ฿` : `เสีย ${count * BARE_HEAD_FINE} ฿`}
              </span>
            </div>
          );
        })}
      </div>
      <p className="gm-muted gm-small">จำนวนขึ้นจอใหญ่ทันที ส่วนเงินขยับตอนกดปุ่มด้านล่าง</p>
    </section>
  );
};
