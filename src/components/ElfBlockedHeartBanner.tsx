import React from 'react';
import { useGame } from '../context/GameContext';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';

/** Projector: names the team whose elf took the hit, for minigames that show one shared verdict. */
export const ElfBlockedHeartBanner: React.FC = () => {
  const { state } = useGame();
  const { lastMan, gameStage } = state.round;
  const teamId = lastMan?.elfBlockedTeamId;
  if (gameStage !== 'TRIVIA_MURDER' || !teamId) return null;
  // The path board announces results only on its summary page.
  if (lastMan.activeMinigame === 'AMIDAKUJI' && !lastMan.amidakuji?.showSummary) return null;
  if (lastMan.phase !== 'PART1_MINIGAME_REVEAL' && !lastMan.dareTieBreakerActive) return null;

  return (
    <div className="fixed top-36 right-6 z-40 pointer-events-none">
      <div className="rounded-2xl bg-[#513657] border-4 border-[#F6C76A] px-6 py-2 text-xl md:text-3xl font-black text-[#FFF6EA] shadow-2xl">
        🛡️ เอลฟ์โต้รับแทน {getDisplayTeamLabel(state.teams[teamId])} หัวใจอยู่ครบ~
      </div>
    </div>
  );
};
