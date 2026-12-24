import React from 'react';
import { GameStage, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getKnocks } from '../logic/mansionDoor';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { CastleMap, Hoof } from './display/CastleMap';
import { MansionPorch } from './display/MansionPorch';
import { ManorScene, Nail, Paper, Snowfall } from './display/gateParts';

interface MansionIntroHubDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  clearedStages: GameStage[];
}

const HUB_LINES = [
  'คืนนี้พวกเจ้าต้องผ่าน 4 ห้อง',
  '3 ห้องแรก กอบโกยเงินไปให้เต็มที่',
  'ห้องสุดท้าย เอาเงินมาแลกขั้นบันได',
  'ใครถึงบัลลังก์ข้าก่อน ชนะ!',
];

export const MansionIntroHubDisplay: React.FC<MansionIntroHubDisplayProps> = ({
  round,
  teams,
  clearedStages,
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

  /* INTRO SLIDE 2 = THE ONLY GAME HUB: Krampus's own map of the four rooms */
  return (
    <div className="fixed inset-0 z-20 select-none overflow-hidden bg-[#120d0d]">
      <div aria-hidden="true" className="gt-scene">
        <img src={MANOR_ASSETS.backgrounds.worldMap} alt="" />
        <div
          className="gt-shade"
          style={{ background: 'linear-gradient(90deg, rgba(14,6,8,0.72), rgba(14,6,8,0.5))' }}
        />
      </div>
      <div className="gt">
        <div className="gt-hub-side">
          <div className="gt-hub-kicker">บทนำ ห้องโถงใหญ่</div>
          <h1>
            ยินดีต้อนรับ
            <br />
            สู่คฤหาสน์ของข้า~
          </h1>
          <ul>
            {HUB_LINES.map((line) => (
              <li key={line}>
                <Hoof />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <img src={KRAMPUS_SPRITES.lantern} alt="ครามปุส" className="mn-float gt-hub-host" />

        <CastleMap clearedStages={clearedStages} />
      </div>
    </div>
  );
};
