import { Team, TeamId, TeamMember } from '../types/game';

export interface DefaultRosterMemberInput {
  name: string;
  dept: string;
  year: string;
  isSubGm?: boolean;
}

export const DEFAULT_TEAM_SUB_GMS_RAW: Record<TeamId, DefaultRosterMemberInput> = {
  team1: { name: 'ออมสิน', dept: 'วิทย์ทะเล', year: '2', isSubGm: true },
  team2: { name: 'เรน', dept: 'วิทย์ทะเล', year: '2', isSubGm: true },
  team3: { name: 'ไอ๊', dept: 'จุลชีวะ', year: '3', isSubGm: true },
  team4: { name: 'โต้', dept: 'สิ่งแวดล้อม', year: 'บัณฑิต', isSubGm: true },
};

export const DEFAULT_TEAM_MEMBERS_RAW: Record<TeamId, DefaultRosterMemberInput[]> = {
  team1: [
    { name: 'เดียว', dept: 'เคมี', year: '1' },
    { name: 'แสตมป์', dept: 'ชีวะ', year: '1' },
    { name: 'ฮ้อ', dept: 'ธรณี', year: '2' },
    { name: 'อังอัง', dept: 'ธรณี', year: '3' },
    { name: 'ตะวัน', dept: 'ฟิสิกส์', year: '2' },
    { name: 'บิ๊กบอส', dept: 'คณิต-คอม', year: '2' },
    { name: 'เอิร์น', dept: 'จุลชีวะ', year: '3' },
    { name: 'โซ่', dept: 'ชีวเคมี', year: '4' },
    { name: 'ภีภี', dept: 'ชีวะ', year: '4' },
    { name: 'โอปอล์', dept: 'ชีวเคมี', year: '4' },
    { name: 'แตงกวา', dept: 'สิ่งแวดล้อม', year: 'บัณฑิต' },
    { name: 'พี่มอส', dept: 'พฤกษ์', year: 'บัณฑิต' },
  ],
  team2: [
    { name: 'พันสา', dept: 'ชีวเคมี', year: '1' },
    { name: 'หยก', dept: 'พฤกษ์', year: '2' },
    { name: 'น่าน', dept: 'ธรณี', year: '2' },
    { name: 'ข้าวโพด', dept: 'วิทย์ทะเล', year: '2' },
    { name: 'วินเนอร์', dept: 'ชีวเคมี', year: '3' },
    { name: 'ต๋อย', dept: 'ชีวะ', year: '4' },
    { name: 'ต้นข้าว', dept: 'ชีวเคมี', year: '4' },
    { name: 'ปลายฟ้า', dept: 'จุลชีวะ', year: '4' },
    { name: 'เอิร์ก', dept: 'ธรณี', year: 'บัณฑิต' },
    { name: 'รัตน์', dept: 'พฤกษ์', year: 'บัณฑิต' },
    { name: 'โอเว่น', dept: 'BSAC', year: 'บัณฑิต' },
  ],
  team3: [
    { name: 'เพลง', dept: 'พฤกษ์', year: '1' },
    { name: 'แบงค์', dept: 'ธรณี', year: '1' },
    { name: 'หมิง', dept: 'วิทย์ทะเล', year: '2' },
    { name: 'น้ำฟ้า', dept: 'เคมี', year: '2' },
    { name: 'นุ่น', dept: 'พฤกษ์', year: '2' },
    { name: 'น้ำอิง', dept: 'ธรณี', year: '2' },
    { name: 'อิงอิง', dept: 'สิ่งแวดล้อม', year: '2' },
    { name: 'บัว', dept: 'ชีวเคมี', year: '4' },
    { name: 'มอนโรม', dept: 'ชีวเคมี', year: '4' },
    { name: 'แน้ม', dept: 'ชีวะ', year: '4' },
    { name: 'กอล์ฟ', dept: 'วัสดุ', year: 'บัณฑิต' },
    { name: 'วิน', dept: 'ธรณี', year: 'บัณฑิต' },
  ],
  team4: [
    { name: 'ข้าวขวัญ', dept: 'ชีวเคมี', year: '1' },
    { name: 'มอส', dept: 'พฤกษ์', year: '1' },
    { name: 'ออย', dept: 'ธรณี', year: '2' },
    { name: 'เจนเจน', dept: 'ชีวเคมี', year: '2' },
    { name: 'โตโต้', dept: 'ฟิสิกส์', year: '3' },
    { name: 'ไข่มุก', dept: 'เคมีเทคนิค', year: '2' },
    { name: 'นนต์', dept: 'ธรณี', year: '2' },
    { name: 'เอมมี่', dept: 'วิทย์ทะเล', year: '2' },
    { name: 'อิกคิว', dept: 'วิทย์ทะเล', year: '3' },
    { name: 'แอมแปร์', dept: 'ชีวเคมี', year: '4' },
    { name: 'ยูรี่', dept: 'ชีวะ', year: '4' },
    { name: 'รุจน์', dept: 'ภาพ-พิมพ์', year: 'บัณฑิต' },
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
