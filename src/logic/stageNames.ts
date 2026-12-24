/**
 * Room and round names shown to players, in Krampus's voice.
 * Admin screens keep plain room numbers instead.
 */

export const ELF_AUCTION_LABEL = 'ลานประมูลเอลฟ์';

const ROOM1 = 'โถงสิบสองประตู';
export const ROOM1_ROUNDS = ['เคาะเบา ๆ ก่อนนะ', 'ประตูเริ่มหิวแล้ว', 'ไฟใกล้หมดแล้วนะ~'] as const;

/** `questionNumber` is 1 to 3. */
export function getRoom1Label(questionNumber: number): string {
  return `${ROOM1} · ${ROOM1_ROUNDS[questionNumber - 1] ?? ROOM1_ROUNDS[0]}`;
}

/** Room 2 parts: guessing (2.1), traps (2.2) and chairs (2.3). */
export const ROOM2_PART_NAMES = {
  CHRONO_SUB1_CLASSIC: 'โรงหนังผีสิง',
  CHRONO_SUB2_TRAP: 'คืนล้างแค้น',
  CHRONO_SUB3_FAST_FINGER: 'เก้าอี้ไม่พอนั่ง',
} as const;

export function getRoom2Label(
  part: keyof typeof ROOM2_PART_NAMES,
  questionNumber: number
): string {
  return `${ROOM2_PART_NAMES[part]} · ม้วนที่ ${questionNumber}`;
}

export const ROOM3 = 'โรงงานของเล่นต้องสาป';

export function getRoom3Label(roundIndex: number): string {
  return `${ROOM3} · กะที่ ${roundIndex}`;
}

export const ROOM4 = 'ลานประหาร';
const ROOM4_ROUNDS = [
  'แค่อุ่นเครื่อง~',
  'เริ่มเจ็บแล้วสิ',
  'ใครจะร่วงก่อนน้า',
  'หัวใจเหลือกี่ดวงแล้ว?',
  'คืนสุดท้ายของพวกเจ้า',
] as const;

/** `round` is 1 to 5. */
export function getRoom4Label(round: number): string {
  return `${ROOM4} · ${ROOM4_ROUNDS[round - 1] ?? ROOM4_ROUNDS[0]}`;
}

export const ROOM4_MINIGAME = 'ของเล่นชิ้นโปรดของข้า';

/** Room names on their own, by game number. */
export const ROOM_NAMES = {
  1: ROOM1,
  2: ROOM2_PART_NAMES.CHRONO_SUB1_CLASSIC,
  3: ROOM3,
  4: ROOM4,
} as const;

export const STAIRS = 'บันไดสู่บัลลังก์ข้า';
export const STAIRS_TAUNT = 'วิ่งสิ วิ่ง~';
export const STAIRS_LABEL = `${STAIRS} · ${STAIRS_TAUNT}`;

export function getStairsQuestionLabel(questionNumber: number): string {
  return `${STAIRS} · ข้อ ${questionNumber}`;
}

export const FINALE = 'บัญชีเด็กดื้อของข้า';

/** Plain room number for admin screens: `pm-2` is "1.2", `tj-4` is "2.2 ข้อ 1". */
export function getAdminRoomCode(presetId: string): string {
  const [, prefix, digits] = /^(pm|tj)-(\d+)$/.exec(presetId) ?? [];
  const n = Number(digits);
  if (prefix === 'pm') return `1.${n}`;
  if (prefix === 'tj') return `2.${Math.ceil(n / 3)} ข้อ ${((n - 1) % 3) + 1}`;
  return presetId;
}
