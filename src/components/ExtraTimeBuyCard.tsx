import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  EXTRA_TIME_SECONDS,
  getExtraTimeBlock,
  getExtraTimePrice,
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
        className={`kp-inset px-4 py-2.5 text-center text-sm font-black ${isMine ? 'kp-good' : ''}`}
      >
        {isMine
          ? `⏱️ ${extra?.isFree ? 'เอลฟ์เรนหาเวลามาให้แล้ว' : 'ซื้อเวลามาแล้ว'}${secondsLeft === null ? '' : ` เหลือ ${secondsLeft} วิ`} รีบตอบเร็ว!`
          : `🔒 ${getDisplayTeamLabel(teams[buyer])} ${extra?.isFree ? 'ใช้เอลฟ์เรนเพิ่มเวลา' : 'ซื้อเวลา'}ไปแล้ว รอดูเฉลยเถอะ`}
      </div>
    );
  }

  const windowMs = getExtraTimeWindowMs(round, nowMs);
  if (windowMs <= 0) return null;
  const block = getExtraTimeBlock(state, teamId, nowMs);
  if (block && block !== 'EXTRA_TIME_NOT_ENOUGH_COINS') return null;

  const price = getExtraTimePrice(state, teamId);
  const isPending = Object.values(pendingActions).some(
    (p) => p.teamId === teamId && p.type === 'BUY_EXTRA_TIME'
  );

  return (
    <div className="kp-tray fixed bottom-0 inset-x-0 z-40 p-4">
      <div className="max-w-lg mx-auto space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="kp-h text-lg kp-hl">⏰ หมดเวลา! ขอเวลาเพิ่มไหม?</div>
            <div className="text-xs font-bold kp-ink">
              ข้าขายให้แก๊งเดียว ใครกดก่อนได้ก่อน~
            </div>
          </div>
          <div
            aria-label="วินาทีที่ยังกดซื้อได้"
            className="kp-key shrink-0 w-12 h-12 font-black text-xl flex items-center justify-center"
          >
            {Math.ceil(windowMs / 1000)}
          </div>
        </div>

        {block ? (
          <div className="kp-inset text-center font-black text-sm py-3">
            เงินไม่พอนี่ ต้องมี {price} ฿ (พวกเจ้ามี {teams[teamId].coins.toLocaleString()} ฿)
          </div>
        ) : isPending ? (
          <div className="kp-inset text-center font-black text-sm py-3">
            {price ? 'กำลังจ่ายเงินให้ข้า...' : 'เอลฟ์เรนกำลังไปหยิบเวลามาให้...'}
          </div>
        ) : confirming ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="kp-btn flex-1 min-h-[52px] font-black"
            >
              เปลี่ยนใจ
            </button>
            <button
              type="button"
              onClick={() => buyExtraTime(teamId)}
              className="kp-cta flex-[2] min-h-[52px] font-black"
            >
              {price ? `เอาเลย! จ่าย ${price} ฿` : 'เอาเลย! ฟรีครั้งเดียว'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="kp-cta w-full min-h-[52px] font-black text-lg"
          >
            {price
              ? `จ่าย ${price} ฿ ซื้อเวลา ${EXTRA_TIME_SECONDS} วิ`
              : `ให้เอลฟ์เรนเพิ่มเวลา ${EXTRA_TIME_SECONDS} วิ ฟรี`}
          </button>
        )}
      </div>
    </div>
  );
};
