import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  EXTRA_TIME_PRICE,
  EXTRA_TIME_SECONDS,
  getExtraTimeBlock,
  getExtraTimeRunningTeam,
  getExtraTimeWindowMs,
} from '../logic/extraTime';
import { TeamId } from '../types/game';

/** Sub GM's phone: buy extra time after the clock runs out, and see who is using it. */
export const ExtraTimeBuyCard: React.FC<{ teamId: TeamId }> = ({ teamId }) => {
  const { state, getAuthoritativeNow, pendingActions, buyExtraTime } = useGame();
  const { round, teams } = state;
  const extra = round.extraTime;
  const [nowMs, setNowMs] = useState<number>(() => getAuthoritativeNow());
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setConfirming(false);
    if (!extra) return;
    setNowMs(getAuthoritativeNow());
    const id = setInterval(() => setNowMs(getAuthoritativeNow()), 200);
    return () => clearInterval(id);
  }, [extra?.questionKey, extra?.openedAt, extra?.teamId, getAuthoritativeNow]);

  const buyer = getExtraTimeRunningTeam(round);
  if (buyer) {
    const secondsLeft =
      typeof round.timerEndAt === 'number'
        ? Math.max(0, Math.ceil((round.timerEndAt - nowMs) / 1000))
        : null;
    const isMine = buyer === teamId;
    return (
      <div
        role="status"
        className={`rounded-2xl px-4 py-2.5 text-center text-sm font-black shadow-xl ${
          isMine ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-200 border border-slate-600'
        }`}
      >
        {isMine
          ? `⏱️ เวลาที่ทีมคุณซื้อ${secondsLeft === null ? '' : ` เหลือ ${secondsLeft} วิ`} ตอบได้เลย!`
          : `🔒 ${getDisplayTeamLabel(teams[buyer])} ซื้อเวลาแล้ว ทีมคุณรอเฉลย`}
      </div>
    );
  }

  const windowMs = getExtraTimeWindowMs(round, nowMs);
  if (windowMs <= 0) return null;
  const block = getExtraTimeBlock(state, teamId, nowMs);
  if (block && block !== 'EXTRA_TIME_NOT_ENOUGH_COINS') return null;

  const isPending = Object.values(pendingActions).some(
    (p) => p.teamId === teamId && p.type === 'BUY_EXTRA_TIME'
  );

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 p-3">
      <div className="max-w-lg mx-auto rounded-3xl bg-[#3B2430] border-2 border-[#F6C76A] p-4 shadow-2xl space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-black text-[#F6C76A]">⏰ หมดเวลา! ซื้อเวลาเพิ่มไหม?</div>
            <div className="text-xs font-bold text-[#FFF6EA]/85">
              กลุ่มแรกที่กดได้คนเดียว และได้ใช้เวลาเฉพาะทีมตัวเอง
            </div>
          </div>
          <div
            aria-label="วินาทีที่ยังกดซื้อได้"
            className="shrink-0 w-12 h-12 rounded-full bg-[#2B2238] text-white font-mono font-black text-xl flex items-center justify-center"
          >
            {Math.ceil(windowMs / 1000)}
          </div>
        </div>

        {block ? (
          <div className="rounded-2xl bg-slate-800 text-slate-300 text-center font-black text-sm py-3">
            เงินไม่พอ ต้องมี {EXTRA_TIME_PRICE} ฿ (ทีมคุณมี {teams[teamId].coins.toLocaleString()} ฿)
          </div>
        ) : isPending ? (
          <div className="rounded-2xl bg-slate-800 text-amber-200 text-center font-black text-sm py-3">
            กำลังส่งคำสั่งซื้อ...
          </div>
        ) : confirming ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="flex-1 min-h-[52px] rounded-2xl bg-slate-700 text-white font-black"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => buyExtraTime(teamId)}
              className="flex-[2] min-h-[52px] rounded-2xl bg-emerald-500 text-slate-950 font-black"
            >
              ยืนยัน จ่าย {EXTRA_TIME_PRICE} ฿
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="w-full min-h-[52px] rounded-2xl bg-[#F6C76A] text-[#120D0D] font-black text-lg"
          >
            จ่าย {EXTRA_TIME_PRICE} ฿ ซื้อเวลา {EXTRA_TIME_SECONDS} วิ
          </button>
        )}
      </div>
    </div>
  );
};
