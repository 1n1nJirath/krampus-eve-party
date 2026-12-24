import React, { useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { ElfGame } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { ELVES } from '../logic/elfAuction';
import { ELF_POWERS, getElfGame } from '../logic/elfPowers';
import { ROOM3, ROOM4 } from '../logic/stageNames';
import { soundFX } from '../utils/sound';
import { HallWall } from './display/doorArt';
import { ElfBoard, ElfNotice, TeamWithElf } from './display/elfParts';
import '../styles/doorsDisplay.css';
import '../styles/elfAuction.css';

/** The room each game is played in, so the page already looks like where the teams are going. */
const ROOMS: Record<ElfGame, { name: string; picture?: string }> = {
  1: { name: 'โถงสิบสองประตู' },
  2: { name: 'โรงหนังผีสิง', picture: '/assets/art/bg-game2-chrono.webp' },
  3: { name: ROOM3, picture: '/assets/art/bg-game3-toy.webp' },
  4: { name: ROOM4, picture: '/assets/art/bg-game4-lms.webp' },
};

/** Projector, on entering a game: what every team's elf can do in this game only. */
export const ElfPowersDisplay: React.FC = () => {
  const { state } = useGame();
  const { round, teams } = state;
  const game = getElfGame(round);
  const isOpen = Boolean(round.elfIntro && game);

  useEffect(() => {
    if (isOpen) soundFX.playReveal();
  }, [isOpen]);

  if (!isOpen || !game) return null;
  const { name, picture } = ROOMS[game];
  return (
    <div className="ea ea-powers">
      {picture ? <img src={picture} alt="" className="ea-room" /> : <HallWall />}
      <div className="gt">
        <ElfBoard kicker={`เกม ${game} ${name}`}>เกมนี้ เอลฟ์ของพวกเจ้าช่วยอะไรได้บ้าง~</ElfBoard>
        <div className="ea-line-up">
          {TEAM_ORDER.map((tid, i) => {
            const { elf } = teams[tid];
            if (!elf) return null;
            return (
              <ElfNotice key={tid} seed={51 + i} figure={<TeamWithElf team={teams[tid]} />}>
                <small>
                  {getDisplayTeamLabel(teams[tid])} กับ{ELVES[elf].name}
                </small>
                <p className="ea-power">
                  {/* Thai breaks anywhere, so keep each phrase in one piece */}
                  {ELF_POWERS[elf][game].split(' ').map((phrase, n) => (
                    <React.Fragment key={n}>
                      {n > 0 && ' '}
                      <span>{phrase}</span>
                    </React.Fragment>
                  ))}
                </p>
              </ElfNotice>
            );
          })}
        </div>
        <p className="ea-foot">ช่วยได้แค่เกมนี้นะ เกมหน้าข้าเปลี่ยนพลังให้ใหม่~</p>
      </div>
    </div>
  );
};
