import React from 'react';
import type { Team, TeamId, TeamMember } from '../../types/game';
import { TEAM_ORDER } from '../../data/initialData';
import { formatMemberYearBadge, normalizeTeamMembers } from '../../logic/rosterLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { ManorScene, Nail, Paper, Snowfall, WaxSeal } from './gateParts';

const MAX_MEMBERS_SHOWN = 13;
/** Longer names, counted with their vowel and tone marks, are written smaller on two lines. */
const ONE_LINE_NAME = 25;

interface LobbyGateDisplayProps {
  teams: Record<TeamId, Team>;
  defaultRosters?: Partial<Record<TeamId, string[]>>;
}

const TeamSheet: React.FC<{ team: Team; tid: TeamId; members: TeamMember[] }> = ({
  team,
  tid,
  members,
}) => {
  const isHere = Boolean(team.isRegistered);
  const name = isHere ? team.name : 'ชื่ออะไรล่ะ? บอกข้าสิ~';
  return (
    <section className={`gt-sheet ${isHere ? '' : 'is-missing'}`} data-team={team.number}>
      <img src={getTeamCharSrc(team, tid)} alt="" aria-hidden="true" className="gt-sheet-char" />
      <div className="gt-sheet-paper">
        <Paper w={22} h={41} seed={team.number} />
        <Nail />
        <header className="gt-sheet-head">
          <div className="gt-sheet-top">
            <span className="gt-sheet-team">Team {team.number}</span>
            <span className="gt-sheet-mark">
              {isHere ? 'มาแล้ว' : 'ยังไม่มา'}
              {isHere && <WaxSeal className="gt-stamp" />}
            </span>
          </div>
          <h2 className={`gt-hand gt-sheet-name ${name.length > ONE_LINE_NAME ? 'is-long' : ''}`}>
            {name}
          </h2>
        </header>

        {team.subGm?.name && (
          <div className="gt-sheet-lead">
            <span>หัวหน้าทีม</span>
            <b>
              {team.subGm.name}
              {team.subGm.dept ? ` (${team.subGm.dept})` : ''}
            </b>
          </div>
        )}

        <div className="gt-sheet-cols">
          <span>สมาชิก {members.length} คน</span>
          <span>ภาควิชาและชั้นปี</span>
        </div>
        <ol className="gt-sheet-list">
          {members.slice(0, MAX_MEMBERS_SHOWN).map((member, i) => {
            const yearText = formatMemberYearBadge(member.year);
            return (
              <li key={member.id || i}>
                <span className="gt-sheet-no">{i + 1}</span>
                <span className="gt-sheet-member">{member.name}</span>
                {member.dept && <span className="gt-sheet-dept">{member.dept}</span>}
                {yearText && (
                  <span className={`gt-sheet-year ${yearText === 'บัณฑิต' ? 'is-grad' : ''}`}>
                    {yearText}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};

/** Lobby: four guest lists nailed up in front of the mansion, sealed as each team arrives. */
export const LobbyGateDisplay: React.FC<LobbyGateDisplayProps> = ({ teams, defaultRosters }) => (
  <>
    <ManorScene shade="linear-gradient(180deg, rgba(9,10,20,0.35), rgba(9,10,20,0.55) 45%, rgba(9,10,20,0.8))" />
    <Snowfall />
    <div className="gt">
      <div className="gt-lobby">
        <header className="gt-board">
          <h1 className="gt-hand">
            <span>THE KRAMPUS EVE</span>
            <span>ใครกล้าเข้ามาบ้าง?</span>
          </h1>
          <div className="gt-board-camp">ค่ายสอนเขตฯสะเมิง x โรงเรียนบ้านกอสะเลียม</div>
        </header>
        <div className="gt-sheets">
          {TEAM_ORDER.map((tid) => (
            <TeamSheet
              key={tid}
              tid={tid}
              team={teams[tid]}
              members={normalizeTeamMembers(teams[tid], defaultRosters?.[tid])}
            />
          ))}
        </div>
        <p className="gt-lobby-note">
          สแกน QR แล้วบอกชื่อทีมของพวกเจ้ามา เข้าประตูไปแล้ว ข้าไม่ให้เปลี่ยนชื่อนะ~
        </p>
      </div>
    </div>
  </>
);
