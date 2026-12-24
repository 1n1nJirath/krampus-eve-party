import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getExtraTimeRunningTeam } from '../logic/extraTime';
import { computeSecondsLeft } from '../logic/syncLogic';

/** Projector: names the team that bought extra time and counts its seconds down. */
export const ExtraTimeBanner: React.FC = () => {
  const { state, getAuthoritativeNow } = useGame();
  const { round, teams } = state;
  const buyer = getExtraTimeRunningTeam(round);
  const [nowMs, setNowMs] = useState<number>(() => getAuthoritativeNow());

  useEffect(() => {
    if (!buyer) return;
    setNowMs(getAuthoritativeNow());
    const id = setInterval(() => setNowMs(getAuthoritativeNow()), 200);
    return () => clearInterval(id);
  }, [buyer, round.timerEndAt, getAuthoritativeNow]);

  if (!buyer) return null;
  const secondsLeft =
    typeof round.timerEndAt === 'number'
      ? computeSecondsLeft(round.timerEndAt, nowMs)
      : Math.max(0, Math.ceil((round.timerRemainingMs ?? 0) / 1000));

  return (
    <div className="fixed top-36 right-6 z-40 pointer-events-none">
      <div className="rounded-full bg-emerald-500 border-4 border-white px-6 py-2 text-xl md:text-3xl font-black text-slate-950 shadow-2xl">
        {round.extraTime?.isFree
          ? `🧝 เอลฟ์เรนหาเวลามาให้ ${getDisplayTeamLabel(teams[buyer])}`
          : `💰 ${getDisplayTeamLabel(teams[buyer])} ซื้อเวลาจากข้าไปแล้ว!`}{' '}
        เหลือ{' '}
        <span className="tabular-nums">{secondsLeft}</span> วิ
      </div>
    </div>
  );
};
