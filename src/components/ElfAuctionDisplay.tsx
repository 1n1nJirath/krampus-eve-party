import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { ElfAuctionState, ElfId, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  ELF_BID_STEP,
  ELF_BUDGET,
  ELF_COUNTDOWN_MS,
  ELF_DRAW_MS,
  ELF_ORDER,
  ELF_START_PRICE,
  ELVES,
  getElfLeftover,
  getLastElfPrice,
  getUnsoldElves,
} from '../logic/elfAuction';
import { computeSecondsLeft } from '../logic/syncLogic';
import { ELF_AUCTION_LABEL } from '../logic/stageNames';
import { soundFX } from '../utils/sound';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { ElfPortrait } from './ElfPortrait';
import { ElfBoard, ElfNotice, ElfVerse, TeamWithElf } from './display/elfParts';
import { ManorScene, Nail, Paper, Snowfall, WaxSeal } from './display/gateParts';
import { OpeningMoneyStage } from './display/OpeningMoneyStage';
import { useOpeningBeats } from './openingBill';
import '../styles/elfAuction.css';

/** A raise this big makes everybody gasp. */
const BIG_RAISE = 50;
/** Every elf laughs in a voice of its own. */
const GIGGLE_RATE: Record<ElfId, number> = { AI: 1, OMSIN: 0.82, RAIN: 1.2, TO: 0.68 };

/** Re-renders with the shared clock while `active`, so every screen counts the same seconds. */
function useClock(active: boolean): number {
  const { getAuthoritativeNow } = useGame();
  const [now, setNow] = useState(() => getAuthoritativeNow());
  useEffect(() => {
    if (!active) return;
    setNow(getAuthoritativeNow());
    const id = setInterval(() => setNow(getAuthoritativeNow()), 80);
    return () => clearInterval(id);
  }, [active, getAuthoritativeNow]);
  return now;
}

/** Which elf the lantern is over: quick hops that slow down and stop on the drawn one. */
function getLitElf(auction: ElfAuctionState, now: number): { elf: ElfId | null; landed: boolean } {
  const pool = getUnsoldElves(auction);
  const { current, drawnAt } = auction;
  if (!current || drawnAt === null) return { elf: null, landed: false };
  const t = Math.min(1, Math.max(0, (now - drawnAt) / ELF_DRAW_MS));
  if (t >= 1 || pool.length === 1) return { elf: current, landed: true };
  const hops = pool.length * 5;
  const hop = Math.floor(hops * (1 - Math.pow(1 - t, 2.4)));
  const first = pool.indexOf(current) + pool.length - (hops % pool.length);
  return { elf: pool[(first + hop) % pool.length], landed: false };
}

/** Warns every gang that waiting for the last elf is not a bargain. `price` is null before any bid. */
const LastElfPrice: React.FC<{ price: number | null }> = ({ price }) => (
  <>
    เอลฟ์ตัวสุดท้ายไม่ต้องบิด แต่ต้องจ่ายเท่าตัวที่แพงสุด
    {price !== null && (
      <>
        {' '}
        ตอนนี้ <strong>{price} ฿</strong>
      </>
    )}
  </>
);

/** Projector: the elf auction in the snow outside the castle. */
export const ElfAuctionDisplay: React.FC = () => {
  const { state } = useGame();
  const auction = state.elfAuction;
  const { teams } = state;
  const isDrawing = auction?.phase === 'DRAWING';
  const endsAt = auction?.countdownEndsAt ?? null;
  const now = useClock(isDrawing || endsAt !== null);
  const lit = auction && isDrawing ? getLitElf(auction, now) : null;
  const seconds = endsAt === null ? null : computeSecondsLeft(endsAt, now);

  const lastPriceRef = useRef(0);
  const price = auction?.phase === 'BIDDING' ? auction.price : 0;
  const isLanternMoving = Boolean(lit?.elf && !lit.landed);
  useEffect(() => {
    if (isLanternMoving) soundFX.play('elf-draw');
  }, [isLanternMoving]);
  useEffect(() => {
    if (lit?.elf && !lit.landed) soundFX.play('reel-click', { volume: 0.5 });
    else if (lit?.landed && lit.elf) {
      soundFX.play('reveal');
      soundFX.play('elf-giggle', { rate: GIGGLE_RATE[lit.elf], delayMs: 700 });
    }
  }, [lit?.elf, lit?.landed]);
  useEffect(() => {
    const lastPrice = lastPriceRef.current;
    lastPriceRef.current = price;
    // The higher the price, the higher the bell
    if (price > lastPrice) {
      const raise = price - Math.max(lastPrice, ELF_START_PRICE);
      soundFX.play(raise >= BIG_RAISE ? 'bid-big' : 'bid', { rate: 0.95 + (price / ELF_BUDGET) * 0.25 });
    }
  }, [price]);
  useEffect(() => {
    // The clock may still be a moment behind when the call starts
    if (seconds && seconds * 1000 <= ELF_COUNTDOWN_MS) {
      soundFX.play('auction-knock', { rate: seconds <= 2 ? 1.15 : 0.95 });
    }
  }, [seconds]);
  const saleHow = auction?.phase === 'SOLD' && auction.current ? auction.sales[auction.current]?.how : null;
  useEffect(() => {
    if (auction?.phase === 'BIDDING') soundFX.play('auction-open');
    if (auction?.phase === 'SOLD') soundFX.play(saleHow === 'ELF_PICK' ? 'elf-chooses' : 'sold');
    if (auction?.phase === 'DONE') soundFX.play('fanfare');
  }, [auction?.phase, saleHow]);

  const openingBeat = useOpeningBeats(auction?.opening);

  if (!auction) return null;
  const { phase, current } = auction;
  const label = (tid: TeamId) => getDisplayTeamLabel(teams[tid]);
  const sale = current ? auction.sales[current] : undefined;
  const lastPrice = getLastElfPrice(auction);
  const isLastElf = getUnsoldElves(auction).length === 1;

  return (
    <div className="ea">
      <ManorScene shade="linear-gradient(180deg, rgba(8,9,18,0.45), rgba(8,9,18,0.6) 55%, rgba(8,9,18,0.82))" />
      <Snowfall />
      <div className="gt">
        {(phase === 'OVERVIEW' || phase === 'DRAWING') && (
          <>
            <ElfBoard kicker={ELF_AUCTION_LABEL} isSnowy>
              {phase === 'OVERVIEW'
                ? 'เอลฟ์ของข้า 4 ตัว อยากได้ตัวไหนก็บิดมา~'
                : lit?.landed && current
                ? isLastElf
                  ? `${ELVES[current].name} ตัวสุดท้าย จ่ายข้ามา ${lastPrice} ฿`
                  : `${ELVES[current].name} ขึ้นแท่นมาเลย!`
                : getUnsoldElves(auction).length === ELF_ORDER.length
                ? 'ใครจะโดนประมูลก่อนน้า~'
                : 'ตัวต่อไปเป็นใครน้า~'}
            </ElfBoard>
            <div className="ea-line-up">
              {ELF_ORDER.map((id, i) => {
                const sold = auction.sales[id];
                return (
                  <ElfNotice
                    key={id}
                    seed={41 + i}
                    isLit={lit?.elf === id}
                    isDim={(phase === 'DRAWING' && lit?.elf !== id) || Boolean(sold)}
                    figure={<ElfPortrait elf={id} />}
                  >
                    {sold && <WaxSeal />}
                    <h2>{ELVES[id].name}</h2>
                    {sold ? <p>ไปอยู่กับ {label(sold.teamId)} แล้ว</p> : <ElfVerse elf={id} />}
                  </ElfNotice>
                );
              })}
            </div>
            <p className="ea-foot">
              ข้าให้เงินแก๊งละ {ELF_BUDGET} ฿ เริ่มที่ {ELF_START_PRICE} ฿ บิดเพิ่มขั้นละ {ELF_BID_STEP} ฿
              เหลือก็เก็บไว้เล่นต่อ ส่วนพลังข้าจะเปิดให้ดูทีละห้อง~
              <br />
              <LastElfPrice price={phase === 'OVERVIEW' ? null : lastPrice} />
            </p>
          </>
        )}

        {(phase === 'BIDDING' || phase === 'SOLD') && current && (
          <>
            <div className="ea-on-sale">
              <ElfNotice seed={45} figure={<ElfPortrait elf={current} />}>
                <h2>{ELVES[current].name}</h2>
                <ElfVerse elf={current} />
              </ElfNotice>
            </div>

            <div className="ea-price" aria-live="polite">
              <Paper w={52} h={34} seed={46} />
              <Nail className="is-left" />
              <Nail className="is-right" />
              {phase === 'BIDDING' ? (
                <>
                  <p className="ea-say">
                    {seconds !== null
                      ? 'ไม่มีใครสู้แล้วเหรอ? ข้านับละนะ'
                      : auction.leader
                      ? `${label(auction.leader)} นำอยู่ ใครจะสู้อีก?`
                      : 'ใครจะเปิดก่อน?'}
                  </p>
                  <div key={`price-${auction.price}`} className="ea-amount">
                    {auction.price || ELF_START_PRICE} ฿
                  </div>
                  <p className="ea-lead">
                    {auction.leader ? `${label(auction.leader)} บิดไว้` : 'ยังไม่มีใครบิด'}
                  </p>
                  {seconds !== null && <WaxSeal key={`count-${seconds}`} label={seconds} className="ea-count" />}
                </>
              ) : (
                sale && (
                  <>
                    <p className="ea-say">
                      {sale.how === 'BID'
                        ? 'ปิดประมูล!'
                        : sale.how === 'LAST'
                        ? 'ตัวสุดท้าย ราคาแพงสุด~'
                        : 'ไม่มีใครเอาเหรอ งั้นเอลฟ์เลือกเอง~'}
                    </p>
                    <div className="ea-winner">
                      <img src={getTeamCharSrc(teams[sale.teamId], sale.teamId)} alt="" />
                      <div>
                        <h1>{label(sale.teamId)}</h1>
                        <p>ได้{ELVES[current].name}ไป</p>
                      </div>
                    </div>
                    <p className="ea-lead">
                      จ่าย {sale.price} ฿{' '}
                      {sale.price < ELF_BUDGET
                        ? `เหลือ ${ELF_BUDGET - sale.price} ฿ เข้ากระเป๋า`
                        : 'หมดกระเป๋าพอดี'}
                    </p>
                    <WaxSeal className="ea-sold gt-stamp" />
                  </>
                )
              )}
            </div>

            {!isLastElf && sale?.how !== 'LAST' && (
              <p className="ea-last">
                <LastElfPrice price={lastPrice} />
              </p>
            )}

            <ul className="ea-teams">
              {TEAM_ORDER.map((tid) => {
                const { elf } = teams[tid];
                const isLeader = phase === 'BIDDING' && auction.leader === tid;
                return (
                  <li key={tid} data-on={isLeader || undefined} data-dim={Boolean(elf) || undefined}>
                    <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                    <div>
                      <strong>{label(tid)}</strong>
                      <span>
                        {elf
                          ? `มี${ELVES[elf].name}แล้ว`
                          : isLeader
                          ? `บิดไป ${auction.price} ฿`
                          : `มี ${ELF_BUDGET} ฿`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {phase === 'DONE' && auction.opening && (
          <OpeningMoneyStage state={state} opening={auction.opening} passed={openingBeat} />
        )}

        {phase === 'DONE' && !auction.opening && (
          <>
            <ElfBoard kicker={ELF_AUCTION_LABEL} isSnowy>
              ฝากเอลฟ์ของข้าด้วยล่ะ อย่าทำหายนะ~
            </ElfBoard>
            <div className="ea-line-up">
              {TEAM_ORDER.map((tid, i) => (
                <ElfNotice key={tid} seed={41 + i} figure={<TeamWithElf team={teams[tid]} />}>
                  <h2>{label(tid)}</h2>
                  {teams[tid].elf && (
                    <p>ได้{ELVES[teams[tid].elf!].name}</p>
                  )}
                  <small>
                    {getElfLeftover(state, tid)
                      ? `เหลือเงินประมูล ${getElfLeftover(state, tid)} ฿`
                      : 'ใช้เงินประมูลหมดเกลี้ยง~'}
                  </small>
                </ElfNotice>
              ))}
            </div>
            <p className="ea-foot">เงินที่เหลือเก็บไว้เล่นต่อได้เลย~</p>
          </>
        )}
      </div>
    </div>
  );
};
