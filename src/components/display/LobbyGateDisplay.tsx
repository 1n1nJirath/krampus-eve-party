import React from 'react';
import type { Team, TeamId, TeamMember } from '../../types/game';
import { TEAM_ORDER } from '../../data/initialData';
import { ELVES } from '../../logic/elfAuction';
import { countNicknameLetters } from '../../logic/memberRules';
import { formatMemberYearBadge, normalizeTeamMembers } from '../../logic/rosterLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { ManorScene, Nail, Paper, Snowfall, WaxSeal } from './gateParts';

const MAX_MEMBERS_SHOWN = 13;
/** Longer names, counted with their vowel and tone marks, are written smaller on two lines. */
const ONE_LINE_NAME = 25;
/** Nicknames with more letters than this are written smaller, so all ten fit. */
const BIG_NICKNAME = 6;

interface LobbyGateDisplayProps {
  teams: Record<TeamId, Team>;
  defaultRosters?: Partial<Record<TeamId, string[]>>;
  /** Before the elf auction nobody has a phone to sign in with yet. */
  isBeforeAuction: boolean;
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
            <span className="gt-sheet-team">แก๊ง {team.number}</span>
            <span className="gt-sheet-mark">
              {isHere ? 'มาแล้ว' : 'ยังไม่มา'}
              {isHere && <WaxSeal className="gt-stamp" />}
            </span>
          </div>
          <h2 className={`gt-sheet-name ${name.length > ONE_LINE_NAME ? 'is-long' : ''}`}>
            {name}
          </h2>
        </header>

        {team.elf && <div className="gt-sheet-elf">{ELVES[team.elf].name}</div>}

        <div className="gt-sheet-row gt-sheet-cols">
          <span className="gt-sheet-count">สมาชิก {members.length} คน</span>
          <span>ภาควิชา</span>
          <span>ชั้นปี</span>
        </div>
        <ol className="gt-sheet-list">
          {members.slice(0, MAX_MEMBERS_SHOWN).map((member, i) => {
            const yearText = formatMemberYearBadge(member.year);
            return (
              <li key={member.id || i} className="gt-sheet-row">
                <span className="gt-sheet-no">{i + 1}</span>
                <span
                  className={`gt-sheet-member ${
                    countNicknameLetters(member.name) > BIG_NICKNAME ? 'is-long' : ''
                  }`}
                >
                  {member.name}
                </span>
                <span className="gt-sheet-dept">{member.dept}</span>
                <span className={`gt-sheet-year ${yearText === 'บัณฑิต' ? 'is-grad' : ''}`}>
                  {yearText}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};

/** Lobby: four guest lists nailed up in front of the mansion, sealed as each team arrives. */
export const LobbyGateDisplay: React.FC<LobbyGateDisplayProps> = ({
  teams,
  defaultRosters,
  isBeforeAuction,
}) => (
  <>
    <ManorScene shade="linear-gradient(180deg, rgba(9,10,20,0.35), rgba(9,10,20,0.55) 45%, rgba(9,10,20,0.8))" />
    <Snowfall />
    <div className="gt">
      <div className="gt-lobby">
        <header className="gt-board">
          <h1>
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
          {isBeforeAuction
            ? 'ยังไม่ต้องรีบบอกชื่อ เดี๋ยวข้าพาเอลฟ์มาให้พวกเจ้าประมูลกันก่อน~'
            : 'ให้เอลฟ์สแกน QR แล้วบอกชื่อแก๊งของพวกเจ้ามา เข้าประตูไปแล้ว ข้าไม่ให้เปลี่ยนชื่อนะ~'}
        </p>
      </div>
    </div>
  </>
);
