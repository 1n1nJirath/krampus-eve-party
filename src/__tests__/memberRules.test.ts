import { describe, expect, it } from 'vitest';
import { DEFAULT_TEAM_MEMBERS, DEFAULT_TEAM_SUB_GMS } from '../data/defaultRoster';
import { INITIAL_GAME_STATE, TEAM_ORDER } from '../data/initialData';
import {
  countNicknameLetters,
  DEPARTMENTS,
  findDepartment,
  findMemberYear,
  getNicknameProblem,
  MEMBER_YEARS,
} from '../logic/memberRules';
import { applyPlayerAction } from '../logic/syncLogic';

const signIn = (members: { name: string; dept: string; year: string }[]) =>
  applyPlayerAction(
    structuredClone(INITIAL_GAME_STATE),
    {
      type: 'REGISTER_TEAM',
      teamId: 'team1',
      actionId: 'sign-in',
      clientTimestamp: Date.now(),
      payload: { name: 'แก๊งทดสอบ', members },
    },
    Date.now()
  ).nextState.teams.team1.members;

describe('member rules', () => {
  it('takes Thai and English nicknames, with hyphens', () => {
    for (const name of ['น้ำผึ้ง', 'แอปเปิ้ล', 'Beam', 'เจ-เจ', 'พี่Mo', 'ก๊วยเจ๋ง']) {
      expect(getNicknameProblem(name), name).toBeNull();
    }
  });

  it('refuses other characters, stacked marks and a lone hyphen', () => {
    for (const name of ['มิ้น😈', 'บอล1', 'บอล๑', 'น้อง เอ', 'José', '小明', 'a_b', '---', 'ก่่่่่', '่ก']) {
      expect(getNicknameProblem(name), name).toBe('BAD_LETTERS');
    }
    expect(getNicknameProblem('  ')).toBe('EMPTY');
  });

  it('allows ten letters, not counting the marks above and below them', () => {
    expect(countNicknameLetters('น้ำผึ้ง')).toBe(4);
    expect(getNicknameProblem('ABCDEFGHIJ')).toBeNull();
    expect(getNicknameProblem('ABCDEFGHIJK')).toBe('TOO_LONG');
    expect(getNicknameProblem('กี่กี่กี่กี่กี่กี่กี่กี่กี่กี่')).toBeNull();
  });

  it('knows old and full department names, and only the listed years', () => {
    expect(findDepartment('Marine')).toBe('วิทย์ทะเล');
    expect(findDepartment('ภาควิชาธรณีวิทยา')).toBe('ธรณี');
    expect(findDepartment('รัฐศาสตร์')).toBeNull();
    expect(findMemberYear('ปี 3')).toBe('3');
    expect(findMemberYear('5')).toBeNull();
  });

  it('lists every default member by these rules', () => {
    for (const tid of TEAM_ORDER) {
      for (const m of [...DEFAULT_TEAM_MEMBERS[tid], DEFAULT_TEAM_SUB_GMS[tid]]) {
        expect(getNicknameProblem(m.name), m.name).toBeNull();
        expect(DEPARTMENTS).toContain(m.dept);
        expect(MEMBER_YEARS).toContain(m.year);
      }
    }
  });

  it('the host drops members a phone could not have added, and keeps the listed ones', () => {
    const listed = DEFAULT_TEAM_MEMBERS.team1[0];
    const members = signIn([
      listed,
      { name: 'ใหม่', dept: 'เคมี', year: '1' },
      { name: 'ยาวเกินไปมากมายก่ายกอง', dept: 'เคมี', year: '1' },
      { name: 'แปลก', dept: 'รัฐศาสตร์', year: '1' },
      { name: 'แก่', dept: 'เคมี', year: '9' },
    ]);
    expect(members?.map((m) => m.name)).toEqual([listed.name, 'ใหม่']);
  });
});
