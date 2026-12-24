import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { ElfAuctionState, ElfId, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  ELF_BID_STEP,
  ELF_BUDGET,
  ELF_DRAW_MS,
  ELF_ORDER,
  ELF_START_PRICE,
  ELVES,
  getElfLeftover,
  getUnsoldElves,
} from '../logic/elfAuction';
import { computeSecondsLeft } from '../logic/syncLogic';
import { ELF_AUCTION_LABEL } from '../logic/stageNames';
import { soundFX } from '../utils/sound';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { ElfPortrait } from './ElfPortrait';
import { ElfBoard, ElfNotice, TeamWithElf } from './display/elfParts';
import { ManorScene, Nail, Paper, Snowfall, WaxSeal } from './display/gateParts';
import '../styles/elfAuction.css';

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
  useEffect(() => {
    if (lit?.elf && !lit.landed) soundFX.playSlotReelClick(0.6);
    else if (lit?.landed) soundFX.playReveal();
  }, [lit?.elf, lit?.landed]);
  useEffect(() => {
    if (price > lastPriceRef.current) soundFX.playCoinChange(true);
    lastPriceRef.current = price;
  }, [price]);
  useEffect(() => {
    if (seconds) soundFX.playTick(seconds <= 2);
  }, [seconds]);
  useEffect(() => {
    if (auction?.phase === 'SOLD') soundFX.playWastedStamp();
    if (auction?.phase === 'DONE') soundFX.playFanfare();
  }, [auction?.phase]);

  if (!auction) return null;
  const { phase, current } = auction;
  const label = (tid: TeamId) => getDisplayTeamLabel(teams[tid]);
  const sale = current ? auction.sales[current] : undefined;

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
                ? `${ELVES[current].name} ขึ้นแท่นมาเลย!`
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
                    <p>{sold ? `ไปอยู่กับ ${label(sold.teamId)} แล้ว` : ELVES[id].skill}</p>
                  </ElfNotice>
                );
              })}
            </div>
            <p className="ea-foot">
              ข้าให้เงินทีมละ {ELF_BUDGET} ฿ เริ่มที่ {ELF_START_PRICE} ฿ จะบิดเพิ่มเท่าไหร่ก็ได้ ขั้นละ {ELF_BID_STEP} ฿
              เหลือเท่าไหร่ก็เก็บไว้เล่นต่อ
              <br />
              ส่วนพลังของเอลฟ์ ข้าจะเปิดให้ดูทีละเกม~
            </p>
          </>
        )}

        {(phase === 'BIDDING' || phase === 'SOLD') && current && (
          <>
            <div className="ea-on-sale">
              <ElfNotice seed={45} figure={<ElfPortrait elf={current} />}>
                <h2>{ELVES[current].name}</h2>
                <p>{ELVES[current].skill}</p>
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
                        ? 'เหลืออยู่ทีมเดียว รับไปเลย~'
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

        {phase === 'DONE' && (
          <>
            <ElfBoard kicker={ELF_AUCTION_LABEL} isSnowy>
              ฝากเอลฟ์ของข้าด้วยล่ะ อย่าทำหายนะ~
            </ElfBoard>
            <div className="ea-line-up">
              {TEAM_ORDER.map((tid, i) => (
                <ElfNotice key={tid} seed={41 + i} figure={<TeamWithElf team={teams[tid]} />}>
                  <h2>{label(tid)}</h2>
                  {teams[tid].elf && (
                    <p>
                      <span>{ELVES[teams[tid].elf!].name}</span> <span>{ELVES[teams[tid].elf!].skill}</span>
                    </p>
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
