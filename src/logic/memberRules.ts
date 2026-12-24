/** What a gang may write about its members when signing in. */

export const NICKNAME_MAX = 10;

/** The 14 departments of the Faculty of Science, Chulalongkorn University, plus its BSAC programme. */
export const DEPARTMENTS = [
  'คณิต-คอม',
  'เคมี',
  'เคมีเทคนิค',
  'จุลชีวะ',
  'ชีวเคมี',
  'ชีวะ',
  'เทคอาหาร',
  'ธรณี',
  'พฤกษ์',
  'ฟิสิกส์',
  'ภาพ-พิมพ์',
  'วัสดุ',
  'วิทย์ทะเล',
  'สิ่งแวดล้อม',
  'BSAC',
] as const;

export const MEMBER_YEARS = ['1', '2', '3', '4', 'บัณฑิต'] as const;

/** Other ways the same department is written: the first member list, full names, common short forms. */
const DEPARTMENT_ALIASES = new Map<string, (typeof DEPARTMENTS)[number]>(Object.entries({
  mathcom: 'คณิต-คอม',
  คณิตศาสตร์: 'คณิต-คอม',
  คณิต: 'คณิต-คอม',
  วิทยาการคอมพิวเตอร์: 'คณิต-คอม',
  คณิตศาสตร์และวิทยาการคอมพิวเตอร์: 'คณิต-คอม',
  chem: 'เคมี',
  chemtech: 'เคมีเทคนิค',
  micro: 'จุลชีวะ',
  จุลชีววิทยา: 'จุลชีวะ',
  biochem: 'ชีวเคมี',
  biozoo: 'ชีวะ',
  ชีววิทยา: 'ชีวะ',
  foodtech: 'เทคอาหาร',
  เทคโนโลยีทางอาหาร: 'เทคอาหาร',
  geo: 'ธรณี',
  ธรณีวิทยา: 'ธรณี',
  botgen: 'พฤกษ์',
  พฤกษศาสตร์: 'พฤกษ์',
  physic: 'ฟิสิกส์',
  physics: 'ฟิสิกส์',
  imprint: 'ภาพ-พิมพ์',
  เทคโนโลยีทางภาพและการพิมพ์: 'ภาพ-พิมพ์',
  วิทยาศาสตร์ทางภาพถ่ายและเทคโนโลยีทางการพิมพ์: 'ภาพ-พิมพ์',
  matsci: 'วัสดุ',
  วัสดุศาสตร์: 'วัสดุ',
  marine: 'วิทย์ทะเล',
  วิทยาศาสตร์ทางทะเล: 'วิทย์ทะเล',
  envi: 'สิ่งแวดล้อม',
  วิทยาศาสตร์สิ่งแวดล้อม: 'สิ่งแวดล้อม',
  bsac: 'BSAC',
  เคมีประยุกต์: 'BSAC',
}));

const isListed = (list: readonly string[], value: string) => list.includes(value);

/** The listed name of a department, or null when it is not one of them. */
export function findDepartment(raw: string): string | null {
  const text = raw.trim().replace(/^ภาควิชา/, '').trim();
  if (isListed(DEPARTMENTS, text)) return text;
  const key = text.toLowerCase();
  return DEPARTMENT_ALIASES.get(key) ?? null;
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
