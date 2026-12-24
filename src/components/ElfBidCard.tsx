import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  ELF_BUDGET,
  ELF_DRAW_MS,
  ELF_ORDER,
  ELF_START_PRICE,
  ELVES,
  getElfBidBlock,
} from '../logic/elfAuction';
import { computeSecondsLeft } from '../logic/syncLogic';
import { ELF_AUCTION_LABEL } from '../logic/stageNames';
import { ElfPortrait } from './ElfPortrait';
import { ElfPriceStepper, useElfPrice } from './ElfPriceStepper';

/** Team phone during the elf auction: pick a price in steps of 10, then send it. */
export const ElfBidCard: React.FC<{ teamId: TeamId }> = ({ teamId }) => {
  const { state, getAuthoritativeNow, pendingActions, placeElfBid } = useGame();
  const auction = state.elfAuction;
  const endsAt = auction?.countdownEndsAt ?? null;
  const drawnAt = auction?.phase === 'DRAWING' ? auction.drawnAt : null;
  const [now, setNow] = useState(() => getAuthoritativeNow());
  const { price: myPrice, min, setPrice } = useElfPrice(auction);

  useEffect(() => {
    if (endsAt === null && drawnAt === null) return;
    setNow(getAuthoritativeNow());
    const id = setInterval(() => setNow(getAuthoritativeNow()), 200);
    return () => clearInterval(id);
  }, [endsAt, drawnAt, getAuthoritativeNow]);

  if (!auction) return null;
  const { phase, current } = auction;
  const myElf = state.teams[teamId].elf;
  const label = (tid: TeamId) => getDisplayTeamLabel(state.teams[tid]);

  if (phase === 'BIDDING' && current && !myElf) {
    const isLeading = auction.leader === teamId;
    const isPending = Object.values(pendingActions).some(
      (p) => p.teamId === teamId && p.type === 'ELF_BID'
    );
    return (
      <div className="kp-board flex-1 flex flex-col items-center justify-between p-5 my-2 text-center gap-3">
        <div className="flex items-center gap-3 text-left">
          <ElfPortrait elf={current} className="h-28 shrink-0" />
          <div>
            <h2 className="kp-h text-2xl kp-hl">{ELVES[current].name}</h2>
            <p className="text-sm font-bold kp-ink">{ELVES[current].power}</p>
            <p className="kp-tag inline-block mt-1 px-2 py-0.5 text-sm font-black">{ELVES[current].when}</p>
          </div>
        </div>

        <div className={`kp-inset w-full px-4 py-3 ${isLeading ? 'kp-good' : ''}`} aria-live="polite">
          <div className="text-sm font-bold kp-ink">
            {isLeading
              ? 'พวกเจ้านำอยู่!'
              : auction.leader
              ? `${label(auction.leader)} นำอยู่`
              : 'ยังไม่มีใครบิดเลย'}
          </div>
          <div className="kp-h text-5xl kp-hl tabular-nums">
            {auction.price || ELF_START_PRICE} ฿
          </div>
          {endsAt !== null && (
            <div className="text-lg font-black kp-ink">
              ข้านับอยู่นะ... {computeSecondsLeft(endsAt, now)}
            </div>
          )}
        </div>

        <div className="w-full space-y-3">
          {!isLeading && (
            <ElfPriceStepper
              price={myPrice}
              min={min}
              onChange={setPrice}
              disabled={isPending}
              buttonClassName="kp-btn min-w-[76px] min-h-[60px] text-2xl font-black touch-manipulation"
              priceClassName="kp-h text-3xl kp-ink tabular-nums"
            />
          )}
          <button
            type="button"
            disabled={Boolean(getElfBidBlock(state, teamId)) || isPending}
            onClick={() => placeElfBid(teamId, myPrice)}
            className="kp-cta w-full min-h-[84px] text-3xl font-black touch-manipulation"
          >
            {isLeading ? 'รอดูว่าใครจะสู้~' : isPending ? 'กำลังส่ง...' : `บิด ${myPrice} ฿`}
          </button>
          <p className="text-xs font-bold kp-dim">
            {isLeading
              ? `ถ้าได้ในราคานี้ จะเหลือ ${ELF_BUDGET - auction.price} ฿ ไว้เล่นต่อ`
              : `มีเงินประมูล ${ELF_BUDGET} ฿ เหลือเท่าไหร่เก็บไว้เล่นต่อ`}
          </p>
        </div>
      </div>
    );
  }

  if (myElf) {
    const sale = auction.sales[myElf];
    return (
      <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 my-2 text-center gap-3">
        <ElfPortrait elf={myElf} className="h-52" />
        <h2 className="kp-h text-2xl kp-hl">
          {ELVES[myElf].name}
          <br />
          มาอยู่กับพวกเจ้าแล้ว
        </h2>
        <p className="text-base font-bold kp-ink">{ELVES[myElf].power}</p>
        <p className="kp-tag px-3 py-1 text-base font-black">{ELVES[myElf].when}</p>
        {sale && (
          <div className="kp-inset px-4 py-2 text-sm font-bold kp-ink">
            จ่ายไป {sale.price} ฿{' '}
            {sale.price < ELF_BUDGET
              ? `เหลือ ${ELF_BUDGET - sale.price} ฿ เข้ากระเป๋า`
              : 'หมดกระเป๋าพอดี'}
          </div>
        )}
      </div>
    );
  }

  const hasLanded = phase === 'DRAWING' && drawnAt !== null && now - drawnAt >= ELF_DRAW_MS;
  return (
    <div className="kp-board flex-1 flex flex-col justify-center p-5 my-2 gap-3">
      <div className="text-center">
        <div className="text-xs font-black kp-hl">{ELF_AUCTION_LABEL}</div>
        <h2 className="kp-h text-2xl kp-ink">
          {hasLanded && current
            ? `${ELVES[current].name} ขึ้นแท่น เตรียมนิ้วไว้!`
            : phase === 'DRAWING'
            ? 'จะเป็นตัวไหนน้า~'
            : phase === 'SOLD' && current && auction.leader
            ? `${ELVES[current].name} ไปอยู่กับ ${label(auction.leader)}`
            : 'เล็งไว้หรือยัง อยากได้ตัวไหน?'}
        </h2>
      </div>
      <ul className="space-y-2">
        {ELF_ORDER.map((id) => {
          const sold = auction.sales[id];
          return (
            <li
              key={id}
              className={`kp-inset flex items-center gap-3 px-3 py-2 ${sold ? 'opacity-55' : ''}`}
            >
              <ElfPortrait elf={id} className="h-16 shrink-0" />
              <div>
                <div className="font-black kp-ink">{ELVES[id].name}</div>
                <div className="text-sm font-semibold kp-dim">
                  {sold ? `ไปอยู่กับ ${label(sold.teamId)} แล้ว` : ELVES[id].power}
                </div>
                {!sold && <div className="text-sm font-black kp-hl">{ELVES[id].when}</div>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
