/** What a gang may write about its members when signing in. */

export const NICKNAME_MAX = 10;

/**
 * The 14 departments of the Faculty of Science, Chulalongkorn University, and its BSAC programme,
 * by the short names the first member list already used.
 */
export const DEPARTMENTS = [
  'Biochem',
  'Biozoo',
  'Botgen',
  'Chem',
  'Chemtech',
  'Envi',
  'Foodtech',
  'Geo',
  'ImPrint',
  'Marine',
  'MathCom',
  'Matsci',
  'Micro',
  'Physic',
  'Bsac',
] as const;

export const MEMBER_YEARS = ['1', '2', '3', '4', 'บัณฑิต'] as const;

/** Thai names of the same departments, as a pasted member list may have them. */
const DEPARTMENT_ALIASES = new Map<string, (typeof DEPARTMENTS)[number]>(
  Object.entries({
    ชีวเคมี: 'Biochem',
    ชีววิทยา: 'Biozoo',
    ชีวะ: 'Biozoo',
    พฤกษศาสตร์: 'Botgen',
    เคมี: 'Chem',
    เคมีเทคนิค: 'Chemtech',
    วิทยาศาสตร์สิ่งแวดล้อม: 'Envi',
    สิ่งแวดล้อม: 'Envi',
    เทคโนโลยีทางอาหาร: 'Foodtech',
    ธรณีวิทยา: 'Geo',
    ธรณี: 'Geo',
    เทคโนโลยีทางภาพและการพิมพ์: 'ImPrint',
    วิทยาศาสตร์ทางทะเล: 'Marine',
    คณิตศาสตร์และวิทยาการคอมพิวเตอร์: 'MathCom',
    คณิตศาสตร์: 'MathCom',
    วิทยาการคอมพิวเตอร์: 'MathCom',
    วัสดุศาสตร์: 'Matsci',
    จุลชีววิทยา: 'Micro',
    ฟิสิกส์: 'Physic',
    เคมีประยุกต์: 'Bsac',
  } as const)
);

const isListed = (list: readonly string[], value: string) => list.includes(value);

/** The listed name of a department, or null when it is not one of them. */
export function findDepartment(raw: string): string | null {
  const text = raw.trim().replace(/^ภาควิชา/, '').trim();
  const listed = DEPARTMENTS.find((dept) => dept.toLowerCase() === text.toLowerCase());
  return listed ?? DEPARTMENT_ALIASES.get(text) ?? null;
}

/** The listed name of a department; anything unknown stays as it was written. */
export function toDepartmentName(raw: string | undefined): string {
  const text = String(raw || '').trim();
  return findDepartment(text) ?? text;
}

/** '1'–'4' or 'บัณฑิต', or null for anything else. */
export function findMemberYear(raw: string): string | null {
  const text = raw.trim().replace(/^ปี(ที่)?\s*/, '');
  return isListed(MEMBER_YEARS, text) ? text : null;
}

// Thai vowels and tone marks written above or below a letter take no width of their own.
const MARK = '\\u0E31\\u0E34-\\u0E3A\\u0E47-\\u0E4E';
const LETTER = 'A-Za-z\\u0E01-\\u0E2E\\u0E30\\u0E32\\u0E33\\u0E40-\\u0E46';
const ALLOWED_NAME = new RegExp(`^(?:[${LETTER}][${MARK}]{0,2}|-)+$`);
const HAS_LETTER = new RegExp(`[${LETTER}]`);
const MARKS = new RegExp(`[${MARK}]`, 'g');

/** Letters as people count them: "น้ำผึ้ง" is 4. */
export function countNicknameLetters(name: string): number {
  return [...name.trim().replace(MARKS, '')].length;
}

export type NicknameProblem = 'EMPTY' | 'TOO_LONG' | 'BAD_LETTERS';

export function getNicknameProblem(raw: string): NicknameProblem | null {
  const name = raw.trim();
  if (!name) return 'EMPTY';
  if (!ALLOWED_NAME.test(name) || !HAS_LETTER.test(name)) return 'BAD_LETTERS';
  return countNicknameLetters(name) > NICKNAME_MAX ? 'TOO_LONG' : null;
}

interface MemberFields {
  name: string;
  dept: string;
  year: string;
}

/**
 * Checks a member sent by a phone. Members the GM already listed are kept as they are,
 * so a longer name typed by the GM never stops a gang from signing in.
 */
export function isMemberAllowed(member: MemberFields, listed: readonly MemberFields[]): boolean {
  if (listed.some((m) => m.name === member.name)) return true;
  return (
    getNicknameProblem(member.name) === null &&
    (!member.dept || isListed(DEPARTMENTS, member.dept)) &&
    (!member.year || isListed(MEMBER_YEARS, member.year))
  );
}
