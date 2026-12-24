import { Team, TeamId, TeamMember } from '../types/game';

export interface DefaultRosterMemberInput {
  name: string;
  dept: string;
  year: string;
  isSubGm?: boolean;
}

export const DEFAULT_TEAM_SUB_GMS_RAW: Record<TeamId, DefaultRosterMemberInput> = {
  team1: { name: 'ออมสิน', dept: 'Marine', year: '2', isSubGm: true },
  team2: { name: 'เรน', dept: 'Marine', year: '2', isSubGm: true },
  team3: { name: 'ไอ๊', dept: 'Micro', year: '3', isSubGm: true },
  team4: { name: 'โต้', dept: 'Envi', year: 'บัณฑิต', isSubGm: true },
};

export const DEFAULT_TEAM_MEMBERS_RAW: Record<TeamId, DefaultRosterMemberInput[]> = {
  team1: [
    { name: 'เดียว', dept: 'Chem', year: '1' },
    { name: 'แสตมป์', dept: 'Biozoo', year: '1' },
    { name: 'ฮ้อ', dept: 'Geo', year: '2' },
    { name: 'อังอัง', dept: 'Geo', year: '3' },
    { name: 'ตะวัน', dept: 'Physic', year: '2' },
    { name: 'บิ๊กบอส', dept: 'MathCom', year: '2' },
    { name: 'เอิร์น', dept: 'Micro', year: '3' },
    { name: 'โซ่', dept: 'Biochem', year: '4' },
    { name: 'ภีภี', dept: 'Biozoo', year: '4' },
    { name: 'โอปอล์', dept: 'Biochem', year: '4' },
    { name: 'แตงกวา', dept: 'Envi', year: 'บัณฑิต' },
    { name: 'พี่มอส', dept: 'Botgen', year: 'บัณฑิต' },
  ],
  team2: [
    { name: 'พันสา', dept: 'Biochem', year: '1' },
    { name: 'หยก', dept: 'Botgen', year: '2' },
    { name: 'น่าน', dept: 'Geo', year: '2' },
    { name: 'ข้าวโพด', dept: 'Marine', year: '2' },
    { name: 'วินเนอร์', dept: 'Biochem', year: '3' },
    { name: 'ต๋อย', dept: 'Biozoo', year: '4' },
    { name: 'ต้นข้าว', dept: 'Biochem', year: '4' },
    { name: 'ปลายฟ้า', dept: 'Micro', year: '4' },
    { name: 'เอิร์ก', dept: 'Geo', year: 'บัณฑิต' },
    { name: 'รัตน์', dept: 'Botgen', year: 'บัณฑิต' },
    { name: 'โอเว่น', dept: 'Bsac', year: 'บัณฑิต' },
  ],
  team3: [
    { name: 'เพลง', dept: 'Botgen', year: '1' },
    { name: 'แบงค์', dept: 'Geo', year: '1' },
    { name: 'หมิง', dept: 'Marine', year: '2' },
    { name: 'น้ำฟ้า', dept: 'Chem', year: '2' },
    { name: 'นุ่น', dept: 'Botgen', year: '2' },
    { name: 'น้ำอิง', dept: 'Geo', year: '2' },
    { name: 'อิงอิง', dept: 'Envi', year: '2' },
    { name: 'บัว', dept: 'Biochem', year: '4' },
    { name: 'มอนโรม', dept: 'Biochem', year: '4' },
    { name: 'แน้ม', dept: 'Biozoo', year: '4' },
    { name: 'กอล์ฟ', dept: 'Matsci', year: 'บัณฑิต' },
    { name: 'วิน', dept: 'Geo', year: 'บัณฑิต' },
  ],
  team4: [
    { name: 'ข้าวขวัญ', dept: 'Biochem', year: '1' },
    { name: 'มอส', dept: 'Botgen', year: '1' },
    { name: 'ออย', dept: 'Geo', year: '2' },
    { name: 'เจนเจน', dept: 'Biochem', year: '2' },
    { name: 'โตโต้', dept: 'Physic', year: '3' },
    { name: 'ไข่มุก', dept: 'Chemtech', year: '2' },
    { name: 'นนต์', dept: 'Geo', year: '2' },
    { name: 'เอมมี่', dept: 'Marine', year: '2' },
    { name: 'อิกคิว', dept: 'Marine', year: '3' },
    { name: 'แอมแปร์', dept: 'Biochem', year: '4' },
    { name: 'ยูรี่', dept: 'Biozoo', year: '4' },
    { name: 'รุจน์', dept: 'ImPrint', year: 'บัณฑิต' },
  ],
};

export function buildDefaultTeamSubGm(tid: TeamId): TeamMember {
  const raw = DEFAULT_TEAM_SUB_GMS_RAW[tid];
  return {
    id: `subgm-${tid}`,
    name: raw.name,
    dept: raw.dept,
    year: raw.year,
    isSubGm: true,
  };
}

export function buildDefaultTeamMembers(tid: TeamId): TeamMember[] {
  return DEFAULT_TEAM_MEMBERS_RAW[tid].map((m, idx) => ({
    id: `def-${tid}-${idx + 1}`,
    name: m.name,
    dept: m.dept,
    year: m.year,
  }));
}

export function buildDefaultTeamRoster(tid: TeamId): string[] {
  return DEFAULT_TEAM_MEMBERS_RAW[tid].map((m) => m.name);
}

export const DEFAULT_TEAM_SUB_GMS: Record<TeamId, TeamMember> = {
  team1: buildDefaultTeamSubGm('team1'),
  team2: buildDefaultTeamSubGm('team2'),
  team3: buildDefaultTeamSubGm('team3'),
  team4: buildDefaultTeamSubGm('team4'),
};

export const DEFAULT_TEAM_MEMBERS: Record<TeamId, TeamMember[]> = {
  team1: buildDefaultTeamMembers('team1'),
  team2: buildDefaultTeamMembers('team2'),
  team3: buildDefaultTeamMembers('team3'),
  team4: buildDefaultTeamMembers('team4'),
};

export const DEFAULT_TEAM_ROSTERS: Record<TeamId, string[]> = {
  team1: buildDefaultTeamRoster('team1'),
  team2: buildDefaultTeamRoster('team2'),
  team3: buildDefaultTeamRoster('team3'),
  team4: buildDefaultTeamRoster('team4'),
};

/**
 * Returns playable member names for a team, strictly excluding the non-playing Sub-GM.
 */
export function getTeamSortableMembers(
  teamId: TeamId,
  teamOrRoster?: Partial<Team> | string[] | TeamMember[]
): string[] {
  const subGmName =
    (!Array.isArray(teamOrRoster) && teamOrRoster?.subGm?.name) ||
    DEFAULT_TEAM_SUB_GMS_RAW[teamId].name;

  let rawNames: string[] = [];
  if (Array.isArray(teamOrRoster)) {
    rawNames = teamOrRoster
      .map((item) => (typeof item === 'string' ? item : item.isSubGm ? '' : item.name))
      .filter(Boolean);
  } else if (teamOrRoster?.members && teamOrRoster.members.length > 0) {
    rawNames = teamOrRoster.members
      .filter((m) => !m.isSubGm)
      .map((m) => m.name)
      .filter(Boolean);
  } else if (teamOrRoster?.roster && teamOrRoster.roster.length > 0) {
    rawNames = [...teamOrRoster.roster];
  } else {
    rawNames = buildDefaultTeamRoster(teamId);
  }

  return rawNames.filter((n) => n && n.trim() !== subGmName);
}

/**
 * Returns 12 member names for Game 3 sorting assignments:
 * - team1, team3, team4: their 12 playable members (strictly excluding Sub-GMs ออมสิน/ไอ๊/โต้)
 * - team2: its 11 playable members + 12th slot padded with team2's Sub-GM (เรน)
 */
export function getTeam12SortingMembers(
  teamId: TeamId,
  teamOrRoster?: Partial<Team> | string[] | TeamMember[]
): string[] {
  const playable = getTeamSortableMembers(teamId, teamOrRoster);
  if (playable.length >= 12) {
    return playable.slice(0, 12);
  }
  if (teamId === 'team2' && playable.length === 11) {
    const subGmName =
      (!Array.isArray(teamOrRoster) && teamOrRoster?.subGm?.name) ||
      DEFAULT_TEAM_SUB_GMS_RAW.team2.name;
    return [...playable, subGmName];
  }
  return playable;
}
