import React, { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import { ELVES, getElfBidBlock } from '../../logic/elfAuction';
import { ElfPriceStepper, useElfPrice } from '../ElfPriceStepper';

/** GM's view of the elf auction: who leads, bidding for a team whose phone failed, restart, skip. */
export const ElfAuctionPanel: React.FC = () => {
  const { state, placeElfBid, runElfAuction } = useGame();
  const [armed, setArmed] = useState<'START' | 'SKIP' | null>(null);
  const isRunning = state.round.introStep === 'AUCTION' && state.round.gameStage === 'WORLD_MAP';
  const auction = isRunning ? state.elfAuction : null;

  const { price, min, setPrice } = useElfPrice(auction);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(null), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const press = (step: 'START' | 'SKIP') => {
    if (armed !== step) {
      setArmed(step);
      return;
    }
    setArmed(null);
    runElfAuction(step);
  };

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-black text-white">
          🧝 ประมูลเอลฟ์
          {auction?.current && `: ${ELVES[auction.current].name}`}
          {auction?.phase === 'BIDDING' &&
            (auction.leader
              ? ` · Team ${state.teams[auction.leader].number} นำที่ ${auction.price} ฿`
              : ' · ยังไม่มีใครบิด')}
        </h2>
        <div className="flex gap-2">
          {auction && (
            <button
              type="button"
              onClick={() => press('START')}
              className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-bold cursor-pointer"
            >
              {armed === 'START' ? '⚠️ ล้างผลแล้วเริ่มใหม่ กดอีกครั้ง' : '🔄 เริ่มประมูลใหม่'}
            </button>
          )}
          {auction?.phase !== 'DONE' && (
            <button
              type="button"
              onClick={() => press('SKIP')}
              className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
            >
              {armed === 'SKIP' ? '⚠️ ทุกทีมจะไม่มีเอลฟ์ กดอีกครั้ง' : '⏭️ ข้ามการประมูล'}
            </button>
          )}
        </div>
      </div>
      {auction?.phase === 'BIDDING' && (
        <div className="flex items-center gap-3 text-xs font-bold text-slate-300">
          <span>ราคาที่จะบิดแทน</span>
          <ElfPriceStepper
            price={price}
            min={min}
            onChange={setPrice}
            buttonClassName="min-w-[52px] min-h-[40px] rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white border border-slate-600 font-black cursor-pointer disabled:cursor-not-allowed"
            priceClassName="min-w-[64px] text-center text-base font-black text-amber-300 tabular-nums"
          />
        </div>
      )}
      {auction?.phase === 'BIDDING' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {TEAM_ORDER.map((tid) => {
            const { elf, number } = state.teams[tid];
            return (
              <button
                key={tid}
                type="button"
                disabled={Boolean(getElfBidBlock(state, tid))}
                onClick={() => placeElfBid(tid, price)}
                className="min-h-[44px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-400 text-white font-black text-xs cursor-pointer disabled:cursor-not-allowed"
              >
                {elf
                  ? `Team ${number} มี${ELVES[elf].name}แล้ว`
                  : auction.leader === tid
                  ? `Team ${number} นำอยู่`
                  : `บิด ${price} ฿ แทน Team ${number}`}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
