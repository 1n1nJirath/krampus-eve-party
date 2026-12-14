import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import {
  buildRosterCsvTemplate,
  formatMemberTag,
  formatMemberYearBadge,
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
      dept: 'เคมี',
      year: '2',
    });
    expect(parsedTsv[1]).toEqual({
      teamId: 'team2',
      name: 'นางสาวสมหญิง รักเรียน',
      dept: 'ชีววิทยา',
      year: '1',
    });

    const csv = buildRosterCsvTemplate();
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const parsedCsv = parseRosterBulkText(csv);
    expect(parsedCsv).toHaveLength(5);
    expect(parsedCsv[0].teamId).toBe('team1');
    expect(parsedCsv[0].name).toBe('นายสมชาย ใจดี');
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
});
