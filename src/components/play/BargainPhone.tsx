import React, { useState } from 'react';
import type { LadderBargain, Team, TeamId } from '../../types/game';
import {
  getBegLimit,
  getDragged,
  getGiftBudget,
  hasDecided,
  isBegMet,
  type BargainAction,
} from '../../logic/ladderBargain';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { SafeActionButton } from '../SafeActionButton';
import { PotArt, TwoSides } from './gallowsPhone';

const baht = (amount: number) => `${amount.toLocaleString()} ฿`;

/** Digits only, or steps of 10 and 50, and never past the limit. */
const AmountInput: React.FC<{
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}> = ({ label, value, max, onChange }) => {
  const set = (next: number) => onChange(Math.min(max, Math.max(0, next)));
  const step = (by: number) => (
    <button
      type="button"
      aria-label={`${by > 0 ? 'เพิ่ม' : 'ลด'} ${Math.abs(by)} บาท`}
      disabled={by > 0 ? value >= max : value <= 0}
      onClick={() => set(value + by)}
    >
      {by > 0 ? `+${by}` : `−${-by}`}
    </button>
  );
  return (
    <div className="lp-amount">
      {step(-50)}
      {step(-10)}
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={label}
        value={value === 0 ? '' : value}
        placeholder="0"
        onChange={(e) => set(Number(e.target.value.replace(/\D/g, '').slice(0, 5)))}
      />
      {step(10)}
      {step(50)}
    </div>
  );
};

const Wait: React.FC<{ title: string; children?: React.ReactNode; tone?: 'good' | 'bad' }> = ({
  title,
  children,
  tone,
}) => (
  <div className={`kp-inset ${tone ? `kp-${tone}` : ''} p-5 text-center space-y-2`}>
    <div className="text-xl font-black kp-ink">{title}</div>
    {children && <div className="text-base kp-ink">{children}</div>}
  </div>
);

interface Props {
  bargain: LadderBargain;
  teams: Record<TeamId, Team>;
  teamId: TeamId;
  isBusy: boolean;
  /** The big screen has not told everybody yet. */
  isShowRunning: boolean;
  onAct: (action: BargainAction) => void;
}

/** What a gang can do, and only what this gang may know, before the ghost ladder. */
export const BargainPhone: React.FC<Props> = (props) => {
  const { bargain, teams, teamId, isShowRunning } = props;
  const { kind, step, fallen, safe } = bargain;
  const label = (tid: TeamId) => getDisplayTeamLabel(teams[tid]);
  const isFallen = fallen.includes(teamId);

  if (teams[teamId] && !isFallen && !safe.includes(teamId)) {
    return <Wait title="เป็นวิญญาณแล้ว ไม่มีใครลากได้หรอก~">ดูเพื่อนต่อรองกันบนจอใหญ่เลย</Wait>;
  }

  if (step === 'DONE') {
    // The gang that decided knows at once: everybody else hears it from the big screen
    if (kind === 'BRIBE' && isFallen) {
      return bargain.answer === 'TAKE' ? (
        <Wait title={`รับไปเลย ${baht(bargain.offer ?? 0)}~`} tone="good">
          ส่วนเพื่อน ข้าลากลงมาหมดแล้ว
        </Wait>
      ) : (
        <Wait title="ไม่รับเหรอ? ข้าก็ลากทุกคนอยู่ดี~" tone="bad">
          แถมบอกทุกคนไปแล้วว่าแก๊งเจ้ารับเงิน จะมีใครเชื่อเจ้ามั้ยน้า~
        </Wait>
      );
    }
    if (isShowRunning) return <Wait title="เงยหน้าดูจอใหญ่เลย~" />;
    if (kind === 'BEG' && isFallen) {
      const gift = bargain.gifts?.[teamId] ?? 0;
      if (!isBegMet(bargain, teamId)) {
        return (
          <Wait title="ขอมากไป เลยอดหมด~" tone="bad">
            ขอ {baht(bargain.asks?.[teamId] ?? 0)} แต่ {label(safe[0])} ให้แค่ {baht(gift)}
          </Wait>
        );
      }
      return gift > 0 ? (
        <Wait title={`ได้มา ${baht(gift)}`} tone="good">ขอบคุณเพื่อนด้วยล่ะ~</Wait>
      ) : (
        <Wait title="ไม่ได้ขอ ก็ไม่ได้อะไร~" />
      );
    }
    if (isFallen) return <Wait title="มีเพื่อนลงลานด้วยแล้วนะ~" tone="bad" />;
    return getDragged(bargain).includes(teamId) ? (
      <Wait title="โดนลากลงลานจนได้~" tone="bad">
        {kind === 'BRIBE'
          ? `${label(fallen[0])} รับเงินข้าไป ${baht(bargain.offer ?? 0)} แลกกับพวกเจ้า`
          : kind === 'DRAG'
            ? `${label(fallen.find((tid) => bargain.drags?.[tid] === teamId) ?? fallen[0])} เลือกแก๊งเจ้าเอง`
            : 'ให้ไม่ถึงที่เพื่อนขอ แต่ใครที่ให้ถึง ก็ได้เงินไปแล้วนะ'}
      </Wait>
    ) : (
      <Wait title="รอดไปได้สินะ~" tone="good" />
    );
  }

  if (kind === 'BRIBE') {
    return isFallen ? (
      <Bribe {...props} />
    ) : (
      <Wait title={`${label(fallen[0])} กำลังคุยกับข้าอยู่`}>จะโดนขายมั้ยน้า~ ดูบนจอใหญ่เลย</Wait>
    );
  }
  if (kind === 'DRAG') {
    return isFallen ? (
      <Drag {...props} />
    ) : (
      <Wait title="มีคนกำลังจะลากเพื่อน~">ภาวนาให้ไม่ใช่แก๊งเจ้าละกัน</Wait>
    );
  }
  if (isFallen) {
    return step === 'CHOOSE' && !hasDecided(bargain, teamId) ? (
      <Beg {...props} />
    ) : (
      <Wait title={`ขอไป ${baht(bargain.asks?.[teamId] ?? 0)}`}>
        {step === 'CHOOSE' ? 'รอเพื่อนเขียนให้ครบก่อน อย่าบอกใครล่ะ~' : `${label(safe[0])} กำลังแบ่งเงินอยู่`}
      </Wait>
    );
  }
  return step === 'GIVE' ? (
    <Give {...props} />
  ) : (
    <Wait title="เพื่อนกำลังแอบเขียนขอเงินเจ้า">
      เดี๋ยวเจ้าต้องให้เงินแต่ละแก๊ง ถ้าให้ไม่ถึงที่ขอแม้แต่แก๊งเดียว เจ้าโดนลากลงลานด้วย~
    </Wait>
  );
};

const Bribe: React.FC<Props> = ({ bargain, isBusy, onAct }) => {
  const [answer, setAnswer] = useState<'TAKE' | 'REFUSE' | null>(null);
  return (
    <div className="lp-stage">
      <p className="lp-lead">
        ข้าให้ <b>{baht(bargain.offer ?? 0)}</b>
        <br />
        แลกกับลากทุกแก๊งลงลานด้วย เอามั้ย~
      </p>
      <TwoSides
        isLocked={isBusy}
        chosen={answer}
        onChoose={(id) => setAnswer(id as 'TAKE' | 'REFUSE')}
        sides={[
          {
            id: 'TAKE',
            tone: 'bad',
            title: 'รับเงิน',
            detail: 'เพื่อนเหรอ ใครกัน~',
            art: <PotArt isGrabbed />,
          },
          {
            id: 'REFUSE',
            tone: 'good',
            title: 'ไม่รับ',
            detail: 'ไม่ขอขายเพื่อน',
            art: <HandsOff />,
          },
        ]}
      />
      <SafeActionButton
        disabled={!answer || isBusy}
        loadingText="กำลังส่งให้ข้า..."
        onClick={() => answer && onAct({ subType: 'BARGAIN_ANSWER', answer })}
        className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
      >
        {answer === 'TAKE' ? 'รับเงินเลย!' : answer === 'REFUSE' ? 'ไม่รับ!' : 'เลือกมาก่อนสิ~'}
      </SafeActionButton>
      <p className="lp-hint">เปลี่ยนใจไม่ได้ หมดเวลาแล้วไม่ตอบ ถือว่าไม่รับ</p>
    </div>
  );
};

const HandsOff: React.FC = () => (
  <svg viewBox="0 0 120 84">
    <circle cx="60" cy="44" r="21" fill="#f2c13c" stroke="#5a3606" strokeWidth="3" />
    <circle cx="60" cy="44" r="13" fill="none" stroke="#b07a12" strokeWidth="3" />
    <circle cx="60" cy="44" r="34" fill="none" stroke="#f4ead2" strokeWidth="7" />
    <path d="M37 21l46 46" stroke="#f4ead2" strokeWidth="7" />
  </svg>
);

const Drag: React.FC<Props> = ({ bargain, teams, teamId, isBusy, onAct }) => {
  const [target, setTarget] = useState<TeamId | null>(null);
  const mine = bargain.drags?.[teamId];
  if (mine) {
    return (
      <Wait title={mine === 'NOBODY' ? 'ไม่เหลือใครให้ลากแล้ว' : `ลาก ${getDisplayTeamLabel(teams[mine])} แล้ว!`}>
        ขึ้นจอใหญ่ไปแล้วด้วย หลบหน้าเพื่อนให้ดีล่ะ~
      </Wait>
    );
  }
  const owners = bargain.drags ?? {};
  const ownerOf = (tid: TeamId) => bargain.fallen.find((id) => owners[id] === tid);
  const chosen = target && !ownerOf(target) ? target : null;
  return (
    <div className="lp-stage">
      <p className="lp-lead">ลากใครลงลานด้วยดี~</p>
      <div className="lp-friends">
        {bargain.safe.map((tid) => {
          const owner = ownerOf(tid);
          return (
            <button
              key={tid}
              type="button"
              disabled={isBusy || Boolean(owner)}
              aria-pressed={chosen === tid}
              onClick={() => setTarget(tid)}
            >
              <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
              <strong>{getDisplayTeamLabel(teams[tid])}</strong>
              {owner && <small>{getDisplayTeamLabel(teams[owner])} ลากไปแล้ว</small>}
            </button>
          );
        })}
      </div>
      <SafeActionButton
        disabled={!chosen || isBusy}
        loadingText="กำลังส่งให้ข้า..."
        onClick={() => chosen && onAct({ subType: 'BARGAIN_DRAG', target: chosen })}
        className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
      >
        {chosen ? `ลาก ${getDisplayTeamLabel(teams[chosen])}!` : 'เลือกเพื่อนมาก่อนสิ~'}
      </SafeActionButton>
      <p className="lp-hint">ต้องลาก 1 แก๊งเสมอ ห้ามซ้ำกัน กดแล้วทุกคนเห็นบนจอใหญ่ ถ้าหมดเวลา ข้าเลือกให้~</p>
    </div>
  );
};

const Beg: React.FC<Props> = ({ bargain, teams, teamId, isBusy, onAct }) => {
  const max = getBegLimit(teams[teamId].coins);
  const [amount, setAmount] = useState(0);
  return (
    <div className="lp-stage">
      <p className="lp-lead">
        แอบขอเงิน {getDisplayTeamLabel(teams[bargain.safe[0]])}
        <br />
        ได้ไม่เกิน <b>{baht(max)}</b>
      </p>
      <AmountInput label="ขอกี่บาท" value={amount} max={max} onChange={setAmount} />
      <SafeActionButton
        disabled={isBusy}
        loadingText="กำลังส่งให้ข้า..."
        onClick={() => onAct({ subType: 'BARGAIN_ASK', amount })}
        className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
      >
        {amount > 0 ? `ขอ ${baht(amount)}` : 'ไม่ขอ'}
      </SafeActionButton>
      <p className="lp-hint">
        ถ้าเขาให้ถึงที่ขอ ได้เงินเท่าที่เขาให้ ถ้าขอเกินกว่าที่เขาให้ อดหมดเลยนะ แต่เขาโดนลากลงลานด้วย~
      </p>
    </div>
  );
};

const Give: React.FC<Props> = ({ bargain, teams, teamId, isBusy, onAct }) => {
  const budget = getGiftBudget(teams[teamId].coins);
  const [gifts, setGifts] = useState<Partial<Record<TeamId, number>>>({});
  const total = bargain.fallen.reduce((sum, tid) => sum + (gifts[tid] ?? 0), 0);
  return (
    <div className="lp-stage">
      <p className="lp-lead">
        ให้ถึงที่ขอทุกแก๊ง ถึงจะรอด~
        <br />
        มีเงินเหลือให้ <b>{baht(budget - total)}</b>
      </p>
      <div className="lp-gifts">
        {bargain.fallen.map((tid) => {
          const mine = gifts[tid] ?? 0;
          return (
            <div key={tid}>
              <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
              <p>
                <strong>{getDisplayTeamLabel(teams[tid])}</strong> ขอได้ถึง {baht(getBegLimit(teams[tid].coins))}
              </p>
              <AmountInput
                label={`ให้ ${getDisplayTeamLabel(teams[tid])} กี่บาท`}
                value={mine}
                max={Math.min(getBegLimit(teams[tid].coins), budget - total + mine)}
                onChange={(value) => setGifts((prev) => ({ ...prev, [tid]: value }))}
              />
            </div>
          );
        })}
      </div>
      <SafeActionButton
        disabled={isBusy}
        loadingText="กำลังส่งให้ข้า..."
        onClick={() => onAct({ subType: 'BARGAIN_GIVE', gifts })}
        className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
      >
        {total > 0 ? `ให้รวม ${baht(total)}` : 'ไม่ให้ใครเลย'}
      </SafeActionButton>
      <p className="lp-hint">แก๊งไหนขอเกินที่ให้ ไม่ได้เงินสักบาท แต่แก๊งเจ้าโดนลากลงลานด้วย</p>
    </div>
  );
};
