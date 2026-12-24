import React, { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import { ELF_BID_STEP, ELF_BUDGET, ELVES, canTeamBid, getNextElfBid } from '../../logic/elfAuction';

const PRICE_STEPS = [-ELF_BID_STEP, ELF_BID_STEP, 50];

/** GM runs the elf auction here: enters what each team calls out, restarts or skips. */
export const ElfAuctionPanel: React.FC = () => {
  const { state, placeElfBid, runElfAuction } = useGame();
  const [armed, setArmed] = useState<'START' | 'SKIP' | null>(null);
  const [picked, setPicked] = useState<{ elf: string | null; price: number }>({ elf: null, price: 0 });
  const isRunning = state.round.introStep === 'AUCTION' && state.round.gameStage === 'WORLD_MAP';
  const auction = state.elfAuction;
  const isBidding = isRunning && auction?.phase === 'BIDDING';

  // The price follows the auction up, and starts over with each elf
  const min = auction ? getNextElfBid(auction) : 0;
  const elf = auction?.current ?? null;
  const price = picked.elf === elf ? Math.max(min, picked.price) : min;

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
          {isRunning && elf && `: ${ELVES[elf].name}`}
          {isBidding &&
            (auction.leader
              ? ` · แก๊ง ${state.teams[auction.leader].number} นำที่ ${auction.price} ฿`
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
              {armed === 'SKIP' ? '⚠️ ทุกแก๊งจะไม่มีเอลฟ์ กดอีกครั้ง' : '⏭️ ข้ามการประมูล'}
            </button>
          )}
        </div>
      </div>
      {isBidding && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-bold text-slate-300">ราคาที่แก๊งเรียก</span>
            <output className="min-w-[96px] text-center text-3xl font-black text-amber-300 tabular-nums">
              {price} ฿
            </output>
            {PRICE_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                disabled={step < 0 ? price <= min : price >= ELF_BUDGET}
                onClick={() =>
                  setPicked({ elf, price: Math.min(ELF_BUDGET, Math.max(min, price + step)) })
                }
                className="min-w-[64px] min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white border border-slate-600 text-lg font-black cursor-pointer disabled:cursor-not-allowed"
              >
                {step < 0 ? `−${-step}` : `+${step}`}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {TEAM_ORDER.map((tid) => {
              const { elf: owned, number } = state.teams[tid];
              return (
                <button
                  key={tid}
                  type="button"
                  disabled={!canTeamBid(state, tid)}
                  onClick={() => placeElfBid(tid, price)}
                  className="min-h-[64px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-400 text-white font-black text-base cursor-pointer disabled:cursor-not-allowed"
                >
                  {owned
                    ? `แก๊ง ${number} มี${ELVES[owned].name}แล้ว`
                    : auction.leader === tid
                    ? `แก๊ง ${number} นำอยู่`
                    : `แก๊ง ${number} บิด ${price} ฿`}
                </button>
              );
            })}
          </div>
          <p className="text-xs font-bold text-slate-400">
            กดผิดแก๊งหรือผิดราคา กด "ย้อนกลับ 1 ขั้น" ได้เลย
          </p>
        </>
      )}
    </div>
  );
};
