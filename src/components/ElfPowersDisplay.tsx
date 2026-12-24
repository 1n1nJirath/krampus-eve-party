import React, { useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { ELVES } from '../logic/elfAuction';
import { ELF_POWERS, getElfGame } from '../logic/elfPowers';
import { soundFX } from '../utils/sound';
import { NightScene, TeamFace } from './ElfAuctionDisplay';
import { ElfPortrait } from './ElfPortrait';
import '../styles/elfAuction.css';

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
  return (
    <div className="ea ea-powers">
      <NightScene />
      <div className="ea-stage">
        <header className="ea-head">
          <p className="ea-where">เกม {game}</p>
          <h1>เกมนี้ เอลฟ์ของพวกเจ้าช่วยอะไรได้บ้าง~</h1>
        </header>
        <div className="ea-line-up">
          {TEAM_ORDER.map((tid) => {
            const { elf } = teams[tid];
            if (!elf) return null;
            return (
              <article key={tid} className="ea-elf">
                <div className="ea-pair">
                  <TeamFace teamId={tid} className="ea-pair-team" />
                  <ElfPortrait elf={elf} className="ea-pair-elf" />
                </div>
                <div className="ea-sign">
                  <h2>{getDisplayTeamLabel(teams[tid])}</h2>
                  <p className="ea-elf-name">{ELVES[elf].name}</p>
                  <p className="ea-power">
                    {/* Thai breaks anywhere, so keep each phrase in one piece */}
                    {ELF_POWERS[elf][game].split(' ').map((phrase, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && ' '}
                        <span className="inline-block">{phrase}</span>
                      </React.Fragment>
                    ))}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
        <p className="ea-foot">ช่วยได้แค่เกมนี้นะ เกมหน้าข้าเปลี่ยนพลังให้ใหม่~</p>
      </div>
    </div>
  );
};
