import React from 'react';
import { getPollMineTurnRounds } from '../logic/pollMine';
import { RoundConfig, Team, TeamId } from '../types/game';

/** Who opens a door when, round by round, with the current turn highlighted. */
export const Game1TurnOrderStrip: React.FC<{
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  size?: 'sm' | 'lg';
}> = ({ round, teams, size = 'sm' }) => {
  const rounds = getPollMineTurnRounds(round.snakeDraftOrder || []);
  if (rounds.length === 0) return null;
  const current = round.status === 'REVEALED' ? -1 : round.snakeDraftIndex ?? 0;
  const eliminated = new Set(round.pollMineEliminatedTeams || []);
  const chip = size === 'lg' ? 'w-7 h-7 text-base' : 'w-5 h-5 text-[11px]';

  return (
    <div
      aria-label="ลำดับการเปิดประตู"
      className={`flex flex-wrap items-center gap-x-4 gap-y-1 font-black ${
        size === 'lg' ? 'text-sm xl:text-base' : 'text-xs'
      }`}
    >
      {rounds.map((teamIds, r) => (
        <div key={r} className="flex items-center gap-1 whitespace-nowrap">
          <span className="text-[#F6C76A] mr-0.5">รอบ {r + 1}</span>
          {teamIds.map((tid, i) => {
            const turn = r * teamIds.length + i;
            return (
              <span
                key={tid}
                aria-current={turn === current ? 'step' : undefined}
                className={`${chip} rounded-full flex items-center justify-center ${
                  turn === current
                    ? 'bg-emerald-400 text-slate-950'
                    : eliminated.has(tid)
                    ? 'bg-rose-950 text-rose-300 line-through'
                    : turn < current
                    ? 'bg-slate-800 text-slate-400'
                    : 'bg-slate-700 text-white'
                }`}
              >
                {teams[tid]?.number}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};
