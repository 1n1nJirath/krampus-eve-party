import React from 'react';
import type { Team, TeamId } from '../../types/game';
import { TEAM_ORDER } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { ManorScene, Nail, Paper, Snowfall } from './gateParts';

/** Break between games: a note from Krampus, nailed up while the teams wait in the snow. */
export const IntermissionDisplay: React.FC<{ teams: Record<TeamId, Team> }> = ({ teams }) => (
  <div className="fixed inset-0 z-50 select-none overflow-hidden bg-[#0b0f18]">
    <ManorScene shade="linear-gradient(180deg, rgba(8,9,18,0.55), rgba(8,9,18,0.72))" />
    <Snowfall />
    <div className="gt">
      <div className="gt-break">
        <img src={KRAMPUS_SPRITES.lantern} alt="ครามปุส" className="gt-break-host" />
        <div className="gt-break-note">
          <Paper w={56} h={24} seed={11} />
          <Nail />
          <div className="gt-break-text">
            <div className="gt-kicker">คืนคริสต์มาสอีฟ</div>
            <h1 className="gt-hand">ข้าขอพักแป๊บ~</h1>
            <p>เงินของพวกเจ้ายังอยู่ครบ ข้าไม่แตะหรอก... มั้งนะ</p>
            <p className="gt-hand gt-red">ไปเข้าห้องน้ำซะ เดี๋ยวกลับมาวิ่งหนีข้าต่อ~</p>
          </div>
        </div>
        <div className="gt-break-teams">
          {TEAM_ORDER.map((tid) => (
            <figure key={tid} className="gt-guest">
              <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
              <figcaption>{getDisplayTeamLabel(teams[tid])}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  </div>
);
