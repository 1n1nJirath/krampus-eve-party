import React from 'react';
import { useGame } from '../../context/GameContext';
import { getActiveTeamIds } from '../../data/initialData';
import { getDisplayTeamLabel, getUnconfirmedChairTeams } from '../../logic/adminFlowLogic';
import { getShownChairs } from '../../logic/chairShow';

/** Game 2.3: the Host confirms, gang by gang, which real chair it sits on or that it is not sitting. */
export const ChairCheck: React.FC<{ isLocked: boolean }> = ({ isLocked }) => {
  const { state, confirmGangChair } = useGame();
  const { round, teams } = state;
  const chairs = getShownChairs(round);
  const unconfirmed = getUnconfirmedChairTeams(state);
  const button =
    'min-h-[44px] rounded-lg border text-center leading-tight transition disabled:cursor-not-allowed disabled:opacity-60';
  const off = 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-300';

  return (
    <div className="space-y-2">
      {getActiveTeamIds(teams).map((tid) => {
        const isAbsent = Boolean(round.chairAbsent?.includes(tid));
        const name = getDisplayTeamLabel(teams[tid]);
        return (
          <div
            key={tid}
            className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-900 border border-slate-800 p-2"
          >
            <div className="w-28 shrink-0">
              <div className="text-sm font-black text-white truncate">{name}</div>
              <div
                className={`text-xs font-bold ${unconfirmed.includes(tid) ? 'text-amber-300' : 'text-emerald-300'}`}
              >
                {unconfirmed.includes(tid) ? 'ยังไม่ยืนยัน' : 'ยืนยันแล้ว'}
              </div>
            </div>
            <div className="grid grid-cols-5 lg:grid-cols-10 gap-1.5 flex-1 min-w-[260px]">
              {chairs.map((chair, index) => {
                const isOn = chair.seated.includes(tid);
                const other = chair.seated.find((id) => id !== tid);
                return (
                  <button
                    key={chair.number}
                    type="button"
                    disabled={isLocked || Boolean(other)}
                    aria-pressed={isOn}
                    aria-label={`${name} นั่งตัวที่ ${chair.number} เลข ${chair.year}`}
                    onClick={() => confirmGangChair(tid, index)}
                    className={`${button} ${isOn ? 'bg-emerald-400 border-white text-slate-950' : off}`}
                  >
                    <span className="block text-sm font-black">{chair.year}</span>
                    <span className="block text-[11px] font-bold opacity-80">
                      {other ? getDisplayTeamLabel(teams[other]) : `ตัวที่ ${chair.number}`}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={isLocked}
              aria-pressed={isAbsent}
              onClick={() => confirmGangChair(tid, 'ABSENT')}
              className={`${button} px-3 text-xs font-black ${isAbsent ? 'bg-rose-500 border-white text-white' : off}`}
            >
              ไม่ได้นั่ง
            </button>
          </div>
        );
      })}
    </div>
  );
};
