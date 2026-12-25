import React, { useEffect } from 'react';
import type { KrampusGameState, OpeningMoney, OpeningMoneyStep, TeamId } from '../../types/game';
import { TEAM_ORDER } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { START_COINS } from '../../logic/money';
import {
  BARE_HEAD_FINE,
  BRIGHT_REWARD,
  getOpenCounts,
  LONE_REWARD,
} from '../../logic/openingMoney';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX } from '../../utils/sound';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { BillLine, getBillLines, sayDelta, sumBill, useRolling } from '../openingBill';
import { TeamWithElf } from './elfParts';
import { Nail, Paper, WaxSeal } from './gateParts';
import '../../styles/openingMoney.css';

/** One gang's bill: every payment is written under the last, and the sum follows. */
const Bill: React.FC<{ seed: number; title: string; lines: BillLine[]; count: number | null }> = ({
  seed,
  title,
  lines,
  count,
}) => {
  const total = useRolling(sumBill(lines));
  return (
    <div className="om-bill">
      <Paper w={22} h={22} seed={seed} />
      <Nail />
      <h2>{title}</h2>
      <ul>
        {lines.map((line) => (
          <li key={line.id} data-loss={line.delta < 0 || undefined} data-none={!line.delta || undefined}>
            <span>{line.label}</span>
            <b>{sayDelta(line.delta)}</b>
          </li>
        ))}
      </ul>
      <p className="om-total">{total.toLocaleString()} ฿</p>
      {count !== null && (
        <div key={count} className="om-count" data-none={!count || undefined}>
          {count} คน
        </div>
      )}
    </div>
  );
};

/** A child in a red coat and a green scarf, a bare head, or one child far from the rest. */
const Suspect: React.FC<{ step: OpeningMoneyStep }> = ({ step }) => {
  const face = (
    <>
      <circle cx="60" cy="52" r="24" fill="#f0c9a0" stroke="#2e1a10" strokeWidth="3" />
      <circle cx="51" cy="53" r="2.8" fill="#2e1a10" />
      <circle cx="69" cy="53" r="2.8" fill="#2e1a10" />
      <path d="M54 63q6 4 12 0" fill="none" stroke="#2e1a10" strokeWidth="2.6" strokeLinecap="round" />
    </>
  );
  const hair = 'M35 52c-3-22 10-34 25-34s28 12 25 34c-5-10-13-14-25-14S40 42 35 52z';
  if (step === 'LONE') {
    return (
      <svg viewBox="0 0 120 140" aria-hidden="true">
        {[8, 38, 68, 98].map((x) => (
          <path key={x} d={`M${x} 118v-9a7 7 0 0 1 14 0v9zM${x + 7} 92a6 6 0 1 1 0 12 6 6 0 0 1 0-12z`} fill="#b8945c" opacity="0.55" />
        ))}
        <ellipse cx="60" cy="128" rx="34" ry="6" fill="#8a6636" opacity="0.45" />
        <path d="M38 126c0-32 8-48 22-48s22 16 22 48z" fill="#1d5680" stroke="#2e1a10" strokeWidth="3" />
        {face}
        <path d={hair} fill="#4a2b18" stroke="#2e1a10" strokeWidth="3" />
        <path d="M86 78l4-24" stroke="#2e1a10" strokeWidth="3" strokeLinecap="round" />
        <path d="M90 54l22 6-20 9z" fill="#a5121e" stroke="#2e1a10" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    );
  }
  const isBright = step === 'BRIGHT_CALL';
  return (
    <svg viewBox="0 -14 120 154" aria-hidden="true">
      <path d="M26 136c0-38 12-56 34-56s34 18 34 56z" fill={isBright ? '#a5121e' : '#85704f'} stroke="#2e1a10" strokeWidth="3" />
      {face}
      {isBright ? (
        <>
          <path d="M34 47c0-26 12-36 27-38 16-1 28 15 26 38z" fill="#1c6440" stroke="#2e1a10" strokeWidth="3" />
          <rect x="30" y="41" width="60" height="11" rx="5.5" fill="#f3e6c6" stroke="#2e1a10" strokeWidth="3" />
          <path d="M38 78q22 12 44 0v11q-22 12-44 0zM70 88l12 26-13 4-8-27z" fill="#1c6440" stroke="#2e1a10" strokeWidth="3" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <path d={hair} fill="#4a2b18" stroke="#2e1a10" strokeWidth="3" />
          {/* Where the hat should have been */}
          <path d="M33 24C34 0 48-10 61-10s27 10 28 34z" fill="none" stroke="#9c1c1c" strokeWidth="3" strokeDasharray="6 5" />
          <text x="61" y="13" textAnchor="middle" fontSize="20" fill="#9c1c1c">
            ?
          </text>
        </>
      )}
    </svg>
  );
};

type CallStep = 'BRIGHT_CALL' | 'BARE_CALL' | 'LONE';

const POSTERS: Record<
  CallStep,
  { nth: number; who: [string, string]; pay: string; say: string; sprite: string }
> = {
  BRIGHT_CALL: {
    nth: 1,
    who: ['เด็กดื้อที่ใส่', 'สีแดงหรือสีเขียว'],
    pay: `ข้าให้คนละ ${BRIGHT_REWARD} ฿`,
    say: 'ยืนขึ้นให้ข้านับหน่อย~',
    sprite: KRAMPUS_SPRITES.gift,
  },
  BARE_CALL: {
    nth: 2,
    who: ['เด็กดื้อที่', 'ไม่ใส่เครื่องหัว'],
    pay: `ข้าริบคนละ ${BARE_HEAD_FINE} ฿`,
    say: 'หัวโล่งมางานข้าเหรอ ยืนขึ้นซะดี ๆ~',
    sprite: KRAMPUS_SPRITES.gavel,
  },
  LONE: {
    nth: 3,
    who: ['ลูกค่ายใจกล้า', 'ที่มาคนเดียวทั้งภาค'],
    pay: `ข้าให้ ${LONE_REWARD} ฿`,
    say: 'ไม่มีเพื่อนร่วมภาคสักคน ใครกันน้า~',
    sprite: KRAMPUS_SPRITES.lantern,
  },
};

const Poster: React.FC<{ step: CallStep; found: Array<{ tid: TeamId; name: string }> | null; state: KrampusGameState }> = ({
  step,
  found,
  state,
}) => {
  const { nth, who, pay, say, sprite } = POSTERS[step];
  return (
    <section className="om-poster" aria-live="polite">
      <Paper w={74} h={30} seed={60 + nth} />
      <Nail className="is-left" />
      <Nail className="is-right" />
      <div className="om-poster-kicker">ประกาศจากครามปุส ฉบับที่ {nth}</div>
      {found ? (
        <div className="om-found">
          {found.length ? (
            found.map(({ tid, name }, i) => (
              <figure key={name} style={{ animationDelay: `${i * 0.45}s` }}>
                <img src={getTeamCharSrc(state.teams[tid], tid)} alt="" />
                <figcaption>
                  <strong>{name}</strong>
                  <span>{getDisplayTeamLabel(state.teams[tid])}</span>
                </figcaption>
              </figure>
            ))
          ) : (
            <p>ไม่มีสักคน ขี้เหงากันจังนะ~</p>
          )}
        </div>
      ) : (
        <div className="om-wanted">
          <Suspect step={step} />
          <div>
            <h1>
              ตามหา{who[0]}
              <br />
              <em>{who[1]}</em>
            </h1>
            <p className="om-pay">{pay}</p>
            <p>{say}</p>
          </div>
        </div>
      )}
      <WaxSeal className="om-seal gt-stamp" />
      <img src={sprite} alt="ครามปุส" className="om-krampus" />
    </section>
  );
};

function getHeading(opening: OpeningMoney, passed: number): string {
  switch (opening.step) {
    case 'START':
      return passed >= 2
        ? `ข้าแถมเงินเริ่มต้นให้อีกแก๊งละ ${START_COINS.toLocaleString()} ฿`
        : 'ไหนดูสิ ประมูลเสร็จแล้วเหลือกันเท่าไหร่~';
    case 'BRIGHT_PAID':
      return 'แต่งตัวรู้งานดีนี่ เอาเงินไป~';
    case 'BARE_PAID':
      return 'หัวโล่งก็ต้องจ่าย ข้าไม่ผิดนะ~';
    default:
      return 'กล้ามาคนเดียว ข้านับถือเลย~';
  }
}

/** After the auction: what each gang has, and three announcements that change it. */
export const OpeningMoneyStage: React.FC<{
  state: KrampusGameState;
  opening: OpeningMoney;
  passed: number;
}> = ({ state, opening, passed }) => {
  const { step } = opening;
  const isPosterUp =
    step === 'BRIGHT_CALL' || step === 'BARE_CALL' || (step === 'LONE' && passed < 2);
  const counts = getOpenCounts(opening);
  const isNamed = step === 'LONE' && passed >= 1;

  useEffect(() => {
    if (step === 'START' && passed === 0) soundFX.play('page');
    if (step === 'START' && (passed === 1 || passed === 2)) soundFX.play('coin-up');
    if (isPosterUp && !isNamed) {
      soundFX.play('page');
      soundFX.play('stamp', { delayMs: 500 });
    }
    if (step === 'BRIGHT_PAID' && passed === 1) soundFX.play('coin-up');
    if (step === 'BARE_PAID' && passed === 1) {
      soundFX.play('coin-down');
      soundFX.play('laugh', { delayMs: 500 });
    }
    if (step === 'LONE' && passed === 1) soundFX.play('fanfare');
    if (step === 'LONE' && passed === 2) soundFX.play('coin-up');
  }, [step, passed, isPosterUp, isNamed]);

  const counted = counts ? TEAM_ORDER.reduce((sum, tid) => sum + counts[tid], 0) : 0;
  useEffect(() => {
    if (counted) soundFX.play('tick');
  }, [counted]);

  return (
    <div className="om">
      {!isPosterUp && (
        <header key={getHeading(opening, passed)} className="gt-board ea-board om-heading">
          <div className="gt-board-camp">นับเงินก่อนเข้าคฤหาสน์</div>
          <h1>{getHeading(opening, passed)}</h1>
        </header>
      )}
      <div className="om-gangs">
        {TEAM_ORDER.map((tid, i) => (
          <article key={tid} data-behind={isPosterUp || undefined}>
            <div className="ea-figure">
              <TeamWithElf team={state.teams[tid]} />
            </div>
            <Bill
              seed={51 + i}
              title={getDisplayTeamLabel(state.teams[tid])}
              lines={getBillLines(state, opening, tid, passed)}
              count={counts ? counts[tid] : null}
            />
          </article>
        ))}
      </div>
      {isPosterUp && (
        <Poster
          key={step}
          step={step as CallStep}
          state={state}
          found={
            isNamed
              ? TEAM_ORDER.flatMap((tid) => (opening.lone[tid] ?? []).map((name) => ({ tid, name })))
              : null
          }
        />
      )}
    </div>
  );
};
