import React, { useState } from 'react';
import type { Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { SafeActionButton } from '../SafeActionButton';

const STEPS = [50, 100, 500];

/** A gang under the blade buys its friends: any amount it has, to any other gang, as often as it likes. */
export const GiveMoneyForm: React.FC<{
  teams: Record<TeamId, Team>;
  teamId: TeamId;
  takers: TeamId[];
  isOff: boolean;
  onGive: (to: TeamId, amount: number) => void;
}> = ({ teams, teamId, takers, isOff, onGive }) => {
  const [to, setTo] = useState<TeamId | null>(null);
  const [typed, setTyped] = useState(0);
  const coins = Math.max(0, teams[teamId].coins);
  const amount = Math.min(typed, coins);

  if (coins === 0) return <p className="kp-inset kp-give">ไม่มีเงินสักบาท งั้นก็อ้อนเอานะ~</p>;
  return (
    <div className="kp-inset kp-give">
      <h4>จะโอนเงินให้ใครไหม~</h4>
      <div className="kp-takers">
        {takers.map((tid) => (
          <button
            key={tid}
            type="button"
            aria-pressed={to === tid}
            onClick={() => setTo(tid)}
            className={to === tid ? 'is-on' : ''}
          >
            <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
            {getDisplayTeamLabel(teams[tid])}
          </button>
        ))}
      </div>
      <label className="kp-sum">
        <input
          className="kp-input"
          inputMode="numeric"
          aria-label="จำนวนเงินที่จะโอน"
          placeholder="0"
          value={amount ? amount.toLocaleString() : ''}
          onChange={(e) => setTyped(Number(e.target.value.replace(/\D/g, '').slice(0, 7)))}
        />
        ฿
      </label>
      <div className="kp-steps">
        {STEPS.map((step) => (
          <button key={step} type="button" className="kp-btn" onClick={() => setTyped(amount + step)}>
            +{step}
          </button>
        ))}
        <button type="button" className="kp-btn" onClick={() => setTyped(coins)}>
          หมดตัว
        </button>
        <button type="button" className="kp-btn" onClick={() => setTyped(0)}>
          ล้าง
        </button>
      </div>
      <SafeActionButton
        type="button"
        disabled={!to || !amount || isOff}
        loadingText="กำลังโอน..."
        onClick={() => {
          if (!to || !amount) return;
          onGive(to, amount);
          setTyped(0);
        }}
        className="kp-cta w-full min-h-[52px] py-2 text-lg"
      >
        {isOff
          ? 'รอแป๊บนึงนะ~'
          : !to
            ? 'เลือกแก๊งก่อนสิ~'
            : !amount
              ? 'ใส่เงินก่อนสิ~'
              : `โอน ${amount.toLocaleString()} ฿ ให้ ${getDisplayTeamLabel(teams[to])}`}
      </SafeActionButton>
      <p className="kp-dim">โอนแล้วเอาคืนไม่ได้ ตกลงกันให้ดีก่อนล่ะ~</p>
    </div>
  );
};
