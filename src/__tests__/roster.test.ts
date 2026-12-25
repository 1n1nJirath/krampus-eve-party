import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TEAM_MEMBERS,
  DEFAULT_TEAM_ROSTERS,
  DEFAULT_TEAM_SUB_GMS,
  getTeam12SortingMembers,
} from '../data/defaultRoster';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { sanitizeGameState } from '../logic/sanitizeState';
import {
  buildRosterCsvTemplate,
  formatMemberTag,
  formatMemberYearBadge,
  normalizeTeamMembers,
  parseRosterBulkText,
} from '../logic/rosterLogic';
import {
  applyPlayerAction,
  rehydrateStateFromLocal,
  stripStaticDataForSync,
} from '../logic/syncLogic';

describe('Roster Name+Dept+Year & Compact Sync', () => {
  it('parses TSV from Google Sheets/Excel and CSV with UTF-8 BOM in both column orders', () => {
    const tsv = 'Team 1\tนายสมชาย ใจดี\tเคมี\t2\nนางสาวสมหญิง รักเรียน\tชีววิทยา\t1\tTeam 2';
    const parsedTsv = parseRosterBulkText(tsv);
    expect(parsedTsv).toHaveLength(2);
    expect(parsedTsv[0]).toEqual({
      teamId: 'team1',
      name: 'นายสมชาย ใจดี',
      dept: 'Chem',
      year: '2',
    });
    expect(parsedTsv[1]).toEqual({
      teamId: 'team2',
      name: 'นางสาวสมหญิง รักเรียน',
      dept: 'Biozoo',
      year: '1',
    });

    const csv = buildRosterCsvTemplate();
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const parsedCsv = parseRosterBulkText(csv);
    expect(parsedCsv).toHaveLength(5);
    expect(parsedCsv[0].teamId).toBe('team1');
    expect(parsedCsv[0].name).toBe('สมชาย');
  });

  it('lists years 1 to 4, then graduates, then unknown, and ก to ฮ within a year', () => {
    const members = [
      ['วิน', 'บัณฑิต'],
      ['โอปอล์', '4'],
      ['ใครสักคน', ''],
      ['โซ่', '4'],
      ['แสตมป์', '1'],
      ['กอล์ฟ', 'บัณฑิต'],
      ['เดียว', '1'],
      ['ฮ้อ', '2'],
      ['ภีภี', '4'],
      ['ตะวัน', '2'],
    ].map(([name, year], i) => ({ id: `m${i}`, name, dept: '', year }));
    const listed = normalizeTeamMembers({ id: 'team1', members });
    expect(listed.map((m) => m.name)).toEqual(
      ['เดียว', 'แสตมป์', 'ตะวัน', 'ฮ้อ', 'โซ่', 'ภีภี', 'โอปอล์', 'กอล์ฟ', 'วิน', 'ใครสักคน']
    );
  });

  it('formats member tag as Name (Dept Year)', () => {
    expect(formatMemberTag({ name: 'สมชาย', dept: 'เคมี', year: '2' })).toBe('สมชาย (เคมี ปี 2)');
    expect(formatMemberTag({ name: 'สมหญิง', dept: '', year: '' })).toBe('สมหญิง');
  });

  it('compacts structured members into wire tuples and stays under 3 KB STATE_SYNC limit', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.teams.team1.members = [
      { id: 't1-1', name: 'สมชาย', dept: 'เคมี', year: '2' },
      { id: 't1-2', name: 'สมหญิง', dept: 'ชีวะ', year: '1' },
    ];
    state.teams.team1.roster = ['สมชาย', 'สมหญิง'];

    const compact = stripStaticDataForSync(state);
    const wireBytes = new TextEncoder().encode(JSON.stringify(compact)).length;
    expect(wireBytes).toBeLessThan(3072);
    expect(compact.teams.team1.m).toEqual([
      ['สมชาย', 'เคมี', '2'],
      ['สมหญิง', 'ชีวะ', '1'],
    ]);

    const hydrated = rehydrateStateFromLocal(compact);
    expect(hydrated.teams.team1.members).toHaveLength(2);
    expect(hydrated.teams.team1.members?.[0]).toMatchObject({
      name: 'สมชาย',
      dept: 'เคมี',
      year: '2',
    });
    expect(hydrated.teams.team1.roster).toEqual(['สมชาย', 'สมหญิง']);
  });

  it('formats บัณฑิต cleanly without ปี prefix and keeps mid-game STATE_SYNC < 3 KB with 48 members', () => {
    expect(formatMemberYearBadge('บัณฑิต')).toBe('บัณฑิต');
    expect(formatMemberYearBadge('ปี บัณฑิต')).toBe('บัณฑิต');
    expect(formatMemberYearBadge('1')).toBe('ปี 1');
    expect(formatMemberTag({ name: 'บอล', dept: 'Marine', year: 'บัณฑิต' })).toBe(
      'บอล (Marine บัณฑิต)'
    );

    const state = structuredClone(INITIAL_GAME_STATE);
    state.rosterVersion = 3;
    for (const tid of ['team1', 'team2', 'team3', 'team4'] as const) {
      state.teams[tid].members = Array.from({ length: 12 }, (_, idx) => ({
        id: `${tid}-m-${idx + 1}`,
        name: `สมาชิก${idx + 1}`,
        dept: 'Marine',
        year: idx === 11 ? 'บัณฑิต' : String((idx % 4) + 1),
      }));
      state.teams[tid].roster = state.teams[tid].members!.map((m) => m.name);
    }

    // In LOBBY, rosterVersion & wire members are included
    const lobbyCompact = stripStaticDataForSync(state);
    expect(lobbyCompact.rosterVersion).toBe(3);
    expect(lobbyCompact.teams.team1.m).toHaveLength(12);

    // During active gameplay, wire members are omitted so STATE_SYNC stays strictly < 3 KB
    state.round.gameStage = 'POLL_MINE';
    const gameCompact = stripStaticDataForSync(state);
    expect(gameCompact.teams.team1.m).toBeUndefined();
    const wireBytes = new TextEncoder().encode(JSON.stringify(gameCompact)).length;
    expect(wireBytes).toBeLessThan(3072);

    // REGISTER_TEAM with updated members bumps rosterVersion
    state.round.gameStage = 'LOBBY';
    const res = applyPlayerAction(
      state,
      {
        type: 'REGISTER_TEAM',
        teamId: 'team1',
        actionId: 'act-roster-bump',
        clientTimestamp: Date.now(),
        payload: {
          name: 'ทีมใหม่',
          members: [{ id: 'm1', name: 'นิว', dept: 'Geo', year: '2' }],
        },
      },
      Date.now()
    );
    expect(res.status).toBe('APPLIED');
    expect(res.nextState.rosterVersion).toBe(4);
  });

  it('excludes Sub-GMs from playable members (12, 11, 12, 12), pads team2 in getTeam12SortingMembers, survives sanitizeGameState, and keeps STATE_SYNC < 3 KB', () => {
    expect(DEFAULT_TEAM_ROSTERS.team1).toHaveLength(12);
    expect(DEFAULT_TEAM_ROSTERS.team2).toHaveLength(11);
    expect(DEFAULT_TEAM_ROSTERS.team3).toHaveLength(12);
    expect(DEFAULT_TEAM_ROSTERS.team4).toHaveLength(12);

    expect(DEFAULT_TEAM_SUB_GMS.team1.name).toBe('ออมสิน');
    expect(DEFAULT_TEAM_SUB_GMS.team2.name).toBe('เรน');
    expect(DEFAULT_TEAM_SUB_GMS.team3.name).toBe('ไอ๊');
    expect(DEFAULT_TEAM_SUB_GMS.team4.name).toBe('โต้');

    expect(DEFAULT_TEAM_ROSTERS.team1).not.toContain('ออมสิน');
    expect(DEFAULT_TEAM_ROSTERS.team2).not.toContain('เรน');
    expect(DEFAULT_TEAM_ROSTERS.team3).not.toContain('ไอ๊');
    expect(DEFAULT_TEAM_ROSTERS.team4).not.toContain('โต้');

    const t1Sort = getTeam12SortingMembers('team1', INITIAL_GAME_STATE.teams.team1);
    const t2Sort = getTeam12SortingMembers('team2', INITIAL_GAME_STATE.teams.team2);
    const t3Sort = getTeam12SortingMembers('team3', INITIAL_GAME_STATE.teams.team3);
    const t4Sort = getTeam12SortingMembers('team4', INITIAL_GAME_STATE.teams.team4);
    expect(t1Sort).toHaveLength(12);
    expect(t1Sort).not.toContain('ออมสิน');
    expect(t2Sort).toHaveLength(12);
    expect(t2Sort).toContain('เรน');
    expect(t3Sort).toHaveLength(12);
    expect(t3Sort).not.toContain('ไอ๊');
    expect(t4Sort).toHaveLength(12);
    expect(t4Sort).not.toContain('โต้');

    const totalPlayable =
      DEFAULT_TEAM_MEMBERS.team1.length +
      DEFAULT_TEAM_MEMBERS.team2.length +
      DEFAULT_TEAM_MEMBERS.team3.length +
      DEFAULT_TEAM_MEMBERS.team4.length;
    expect(totalPlayable).toBe(47);

    const state = structuredClone(INITIAL_GAME_STATE);
    expect(state.teams.team1.members).toHaveLength(12);
    expect(state.teams.team2.members).toHaveLength(11);
    expect(state.teams.team3.members).toHaveLength(12);
    expect(state.teams.team4.members).toHaveLength(12);

    // Even if members/roster are empty arrays, sanitizeGameState restores playable members + subGm
    state.teams.team1.members = [];
    state.teams.team1.roster = [];
    const sanitized = sanitizeGameState(state);
    expect(sanitized.teams.team1.members).toHaveLength(12);
    expect(sanitized.teams.team1.roster).toHaveLength(12);
    expect(sanitized.teams.team1.subGm?.name).toBe('ออมสิน');

    // Mid-game STATE_SYNC stays strictly < 3 KB
    sanitized.round.gameStage = 'POLL_MINE';
    const compact = stripStaticDataForSync(sanitized);
    expect(new TextEncoder().encode(JSON.stringify(compact)).length).toBeLessThan(3072);
  });
});
