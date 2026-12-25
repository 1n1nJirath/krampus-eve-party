import React from 'react';
import { GameStage, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getKnocks } from '../logic/mansionDoor';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { JourneyMap } from './display/JourneyMap';
import { MansionPorch } from './display/MansionPorch';
import { ManorScene, Nail, Paper, Snowfall } from './display/gateParts';

interface MansionIntroHubDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  clearedStages: GameStage[];
  mapStop?: number;
}

export const MansionIntroHubDisplay: React.FC<MansionIntroHubDisplayProps> = ({
  round,
  teams,
  clearedStages,
  mapStop,
}) => {
  if (round.introStep === 'MANSION') {
    /* INTRO SLIDE 1: the four teams in the snow; the first knock moves the view up to the door */
    return (
      <div className="fixed inset-0 z-20 select-none overflow-hidden bg-[#0b0f18]">
        <ManorScene
          isWelcoming
          shade="radial-gradient(ellipse 60% 75% at 50% 58%, transparent 30%, rgba(8,9,18,0.62)), linear-gradient(180deg, transparent 70%, rgba(8,9,18,0.7))"
        />
        <Snowfall />
        <div className="gt">
          <div className="gt-intro-letter">
            <Paper w={36} h={19} seed={7} />
            <Nail />
            <div className="gt-kicker">บทนำ คืนคริสต์มาสอีฟ</div>
            <h1>
              เด็กดื้อ 4 แก๊ง
              <br />
              หลงมาถึงหน้าบ้านข้า
            </h1>
            <p>ไฟเปิดอยู่ แต่เข้ามาเฉยๆ ไม่ได้นะ เคาะประตูก่อน~</p>
          </div>
          <div className="gt-intro-teams">
            {TEAM_ORDER.map((tid) => (
              <figure key={tid} className="gt-guest">
                <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                <figcaption>
                  {teams[tid] ? getDisplayTeamLabel(teams[tid]) : `แก๊ง ${tid.replace('team', '')}`}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="gt-intro-door">หยิบมือถือมาเคาะประตู</div>
        </div>
        {TEAM_ORDER.some((tid) => getKnocks(round, tid)) && <MansionPorch round={round} teams={teams} />}
      </div>
    );
  }

  /* INTRO SLIDE 2 = THE ONLY GAME HUB: Krampus's old map, with an X on each of the four places */
  return (
    <div className="fixed inset-0 z-20 select-none overflow-hidden bg-[#120a06]">
      <JourneyMap clearedStages={clearedStages} mapStop={mapStop} hasTitle />
    </div>
  );
};
