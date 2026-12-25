import { Team, TeamId, TeamMember } from '../types/game';
import { findMemberYear, MEMBER_YEARS, toDepartmentName } from './memberRules';

export type WireTeamMember = [string, string, string]; // [name, dept, year]

const YEAR_ORDER: readonly string[] = MEMBER_YEARS;
const yearRank = ({ year }: Pick<TeamMember, 'year'>) => {
  const rank = YEAR_ORDER.indexOf(year);
  return rank < 0 ? YEAR_ORDER.length : rank;
};

/** Years 1 to 4, then graduates, then unknown; ก to ฮ within a year, by first consonant. */
export function sortMembers(members: TeamMember[]): TeamMember[] {
  return [...members].sort(
    (a, b) => yearRank(a) - yearRank(b) || a.name.localeCompare(b.name, 'th')
  );
}

/** A gang's members in the order every screen lists them. */
export function normalizeTeamMembers(
  team: Pick<Team, 'id' | 'members' | 'roster'>,
  fallbackRoster?: string[]
): TeamMember[] {
  if (Array.isArray(team.members) && team.members.length > 0) {
    return sortMembers(
      team.members.map((m, idx) => ({
        id: m.id || `${team.id}-m-${idx + 1}`,
        name: String(m.name || '').trim(),
        dept: String(m.dept || '').trim(),
        year: String(m.year || '').trim(),
      }))
    );
  }
  const names =
    Array.isArray(team.roster) && team.roster.length > 0
      ? team.roster
      : fallbackRoster || [];
  return sortMembers(
    names
      .map((n) => String(n || '').trim())
      .filter(Boolean)
      .map((name, idx) => ({
        id: `${team.id}-m-${idx + 1}`,
        name,
        dept: '',
        year: '',
      }))
  );
}

export function compactMembersForWire(
  members: TeamMember[] | undefined
): WireTeamMember[] | undefined {
  if (!members || members.length === 0) return undefined;
  return members.map((m) => [
    (m.name || '').trim(),
    (m.dept || '').trim(),
    (m.year || '').trim(),
  ]);
}

export function hydrateMembersFromWire(
  teamId: TeamId,
  wire: WireTeamMember[] | undefined,
  fallbackRoster?: string[]
): TeamMember[] {
  if (Array.isArray(wire) && wire.length > 0) {
    return wire
      .map((tuple, idx) => ({
        id: `${teamId}-m-${idx + 1}`,
        name: String(tuple?.[0] || '').trim(),
        dept: String(tuple?.[1] || '').trim(),
        year: String(tuple?.[2] || '').trim(),
      }))
      .filter((m) => Boolean(m.name));
  }
  return (fallbackRoster || [])
    .map((n) => String(n || '').trim())
    .filter(Boolean)
    .map((name, idx) => ({
      id: `${teamId}-m-${idx + 1}`,
      name,
      dept: '',
      year: '',
    }));
}

export function formatMemberYearBadge(year?: string): string {
  const clean = (year || '').trim();
  if (!clean) return '';
  if (clean === 'บัณฑิต' || clean === 'ปี บัณฑิต' || clean === 'ปีบัณฑิต') {
    return 'บัณฑิต';
  }
  return clean.startsWith('ปี') ? clean : `ปี ${clean}`;
}

export function formatMemberTag(
  member: Pick<TeamMember, 'name' | 'dept' | 'year'>
): string {
  const name = (member.name || '').trim();
  const dept = (member.dept || '').trim();
  const yearBadge = formatMemberYearBadge(member.year);
  const meta = [dept, yearBadge]
    .filter(Boolean)
    .join(' ');
  return meta ? `${name} (${meta})` : name;
}

function parseTeamToken(raw: string): TeamId | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  if (clean === '1' || clean === 'team1' || clean === 'team 1' || clean === 'แก๊ง 1' || clean === 'กลุ่ม 1' || clean === 'กลุ่ม1') {
    return 'team1';
  }
  if (clean === '2' || clean === 'team2' || clean === 'team 2' || clean === 'แก๊ง 2' || clean === 'กลุ่ม 2' || clean === 'กลุ่ม2') {
    return 'team2';
  }
  if (clean === '3' || clean === 'team3' || clean === 'team 3' || clean === 'แก๊ง 3' || clean === 'กลุ่ม 3' || clean === 'กลุ่ม3') {
    return 'team3';
  }
  if (clean === '4' || clean === 'team4' || clean === 'team 4' || clean === 'แก๊ง 4' || clean === 'กลุ่ม 4' || clean === 'กลุ่ม4') {
    return 'team4';
  }
  return null;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

export interface ParsedRosterRow {
  teamId: TeamId;
  name: string;
  dept: string;
  year: string;
}

/**
 * Parses TSV (Google Sheets / Excel paste) or CSV (uploaded file / pasted CSV)
 * supporting both `Team, Name, Dept, Year` and `Name, Dept, Year, Team` column orders.
 */
export function parseRosterBulkText(
  rawText: string,
  defaultTeamId: TeamId = 'team1'
): ParsedRosterRow[] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: ParsedRosterRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const cols = line.includes('\t')
      ? line.split('\t').map((c) => c.trim())
      : splitCsvLine(line);

    if (cols.length === 0) continue;

    // Skip header row
    const joinedLower = cols.join(' ').toLowerCase();
    if (
      i === 0 &&
      (joinedLower.includes('name') || joinedLower.includes('ชื่อ')) &&
      (joinedLower.includes('dept') || joinedLower.includes('ภาควิชา') || joinedLower.includes('team') || joinedLower.includes('กลุ่ม'))
    ) {
      continue;
    }

    let teamId: TeamId = defaultTeamId;
    let name = '';
    let dept = '';
    let year = '';

    if (cols.length >= 4) {
      const firstAsTeam = parseTeamToken(cols[0]);
      const lastAsTeam = parseTeamToken(cols[3]);
      if (firstAsTeam) {
        // Team, Name, Dept, Year
        teamId = firstAsTeam;
        name = cols[1] || '';
        dept = cols[2] || '';
        year = cols[3] || '';
      } else if (lastAsTeam) {
        // Name, Dept, Year, Team
        name = cols[0] || '';
        dept = cols[1] || '';
        year = cols[2] || '';
        teamId = lastAsTeam;
      } else {
        name = cols[0] || '';
        dept = cols[1] || '';
        year = cols[2] || '';
      }
    } else if (cols.length === 3) {
      const firstAsTeam = parseTeamToken(cols[0]);
      if (firstAsTeam) {
        teamId = firstAsTeam;
        name = cols[1] || '';
        dept = cols[2] || '';
      } else {
        name = cols[0] || '';
        dept = cols[1] || '';
        year = cols[2] || '';
      }
    } else if (cols.length === 2) {
      const firstAsTeam = parseTeamToken(cols[0]);
      if (firstAsTeam) {
        teamId = firstAsTeam;
        name = cols[1] || '';
      } else {
        name = cols[0] || '';
        dept = cols[1] || '';
      }
    } else {
      name = cols[0] || '';
    }

    name = name.trim();
    if (!name) continue;
    rows.push({
      teamId,
      name,
      dept: toDepartmentName(dept),
      year: findMemberYear(year) ?? year.trim(),
    });
  }
  return rows;
}

export function buildRosterCsvTemplate(): string {
  const lines = [
    'Team,Name,Dept,Year',
    'Team 1,สมชาย,Chem,2',
    'Team 1,สมหญิง,Biozoo,1',
    'Team 2,ธนากร,Physic,3',
    'Team 3,ปิยะดา,MathCom,2',
    'Team 4,กิตติพงษ์,Geo,4',
  ];
  return `\uFEFF${lines.join('\n')}`;
}
