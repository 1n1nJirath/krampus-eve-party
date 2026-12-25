import React from 'react';
import type { RoundConfig, Team, TeamId } from '../../types/game';
import { TEAM_ORDER } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { describeGuessPay } from '../../logic/chronoLogic';
import { getNoAnswerFine } from '../../logic/noAnswer';
import { Bomb, CinemaSeat, Shield } from '../display/cinemaArt';
import { getTeamCharSrc } from '../../utils/teamCharacter';

/** The guess as a frame of film. The frames on either side step it back and forth. */
export const GuessReel: React.FC<{
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}> = ({ value, min, max, step, format, onChange }) => {
  const shown = format(value);
  return (
    <div className="cp-guess">
      <div className="cp-reel">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
          aria-label={`ลดลง ${step}`}
        >
          −{step}
        </button>
        <output className={shown.length > 9 ? 'is-long' : ''}>{shown}</output>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          aria-label={`เพิ่มขึ้น ${step}`}
        >
          +{step}
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="คำตอบของแก๊ง"
        className="kp-slider w-full appearance-none cursor-pointer h-4"
      />
      <div className="cp-ends">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  );
};

/** What this question pays and takes from this gang. */
export const GuessPay: React.FC<{ round: RoundConfig; team: Team }> = ({ round, team }) => {
  const pay = describeGuessPay(round, team.id);
  return (
    <div className="cp-pay">
      <b>{pay.near}</b>
      <span>{pay.far}</span>
      <span>{pay.more}</span>
      {pay.trapped && <b>{pay.trapped}</b>}
      <span>ถ้าไม่ตอบ เสีย {getNoAnswerFine(team.noAnswers).toLocaleString()} ฿</span>
    </div>
  );
};

/** What the gang carries in the revenge round. */
export const Loot: React.FC<{ traps: number; shields: number }> = ({ traps, shields }) => (
  <div className="cp-loot">
    <span>
      <Bomb /> กับดัก {traps} ลูก
    </span>
    <span className="is-shield">
      <Shield /> โล่ {shields} ใบ
    </span>
  </div>
);

const Stepper: React.FC<{
  label: string;
  value: number;
  canAdd: boolean;
  onChange: (value: number) => void;
}> = ({ label, value, canAdd, onChange }) => (
  <div className="cp-stepper">
    <button type="button" disabled={value <= 0} onClick={() => onChange(value - 1)} aria-label={`ลด${label}`}>
      −
    </button>
    <b>{value}</b>
    <button type="button" disabled={!canAdd} onClick={() => onChange(value + 1)} aria-label={`เพิ่ม${label}`}>
      +
    </button>
  </div>
);

/** Who gets hit: the other gangs in the big screen's chairs, with the bombs that are on the way. */
export const TrapSeats: React.FC<{
  teams: Record<TeamId, Team>;
  self: TeamId;
  quota: number;
  thrown: Partial<Record<TeamId, number>>;
  onThrow: (target: TeamId, count: number) => void;
  shields: { owned: number; max: number; raised: number; note: string };
  onRaise: (count: number) => void;
}> = ({ teams, self, quota, thrown, onThrow, shields, onRaise }) => {
  const used = Object.values(thrown).reduce<number>((sum, n) => sum + (n ?? 0), 0);
  const left = Math.max(0, quota - used);
  return (
    <div className="cp-traps">
      <p className="cp-pocket">
        {quota > 0 ? `กับดักเหลือ ${left} จาก ${quota} ลูก` : 'ไม่มีกับดักแล้ว'}
        <span aria-hidden="true">
          {Array.from({ length: Math.min(quota, 8) }, (_, i) => (
            <i key={i} className={i < left ? '' : 'is-gone'}>
              <Bomb />
            </i>
          ))}
        </span>
      </p>
      <div className="cp-seats">
        {TEAM_ORDER.filter((tid) => tid !== self).map((tid) => {
          const count = thrown[tid] ?? 0;
          const name = getDisplayTeamLabel(teams[tid]);
          return (
            <div key={tid} className={count ? 'is-hit' : ''}>
              <button
                type="button"
                className="cp-target"
                disabled={left <= 0}
                onClick={() => onThrow(tid, count + 1)}
                aria-label={`ปาใส่ ${name}`}
              >
                <CinemaSeat plate={name}>
                  <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                </CinemaSeat>
                <span className="cp-pile" aria-hidden="true">
                  {Array.from({ length: Math.min(count, 5) }, (_, i) => (
                    <Bomb key={i} />
                  ))}
                </span>
              </button>
              <Stepper
                label={`กับดักใส่ ${name}`}
                value={count}
                canAdd={left > 0}
                onChange={(n) => onThrow(tid, n)}
              />
            </div>
          );
        })}
      </div>
      <div className="cp-shields">
        <Shield isBanned={shields.max === 0} />
        <p>
          <strong>ยกโล่ไหม? มี {shields.owned} ใบ</strong>
          {shields.note}
        </p>
        <Stepper
          label="โล่"
          value={shields.raised}
          canAdd={shields.raised < shields.max}
          onChange={onRaise}
        />
      </div>
    </div>
  );
};
