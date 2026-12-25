import { getChronoLoss, getGuessLoss, getGuessRule, START_COINS } from '../logic/money';
import { ELF_BONUS, withElfMoney } from '../logic/elfMoney';
import { getRoom1Label, getRoom2Label } from '../logic/stageNames';
import {
  ChronoSubRound,
  EightDoorsSubRound,
  KrampusGameState,
  LastManCurseId,
  LastManPart1Question,
  LastManPart2Question,
  LastManShopItemId,
  LastManStandingState,
  LastManTeamState,
  QuestionPreset,
  RoundConfig,
  Team,
  TeamId,
  ToyFactoryDataset,
} from '../types/game';

import {
  buildDefaultTeamMembers,
  buildDefaultTeamSubGm,
  DEFAULT_TEAM_MEMBERS,
  DEFAULT_TEAM_ROSTERS,
  DEFAULT_TEAM_SUB_GMS,
} from './defaultRoster';

export { DEFAULT_TEAM_MEMBERS, DEFAULT_TEAM_ROSTERS, DEFAULT_TEAM_SUB_GMS };

export const TEAM_ORDER: TeamId[] = ['team1', 'team2', 'team3', 'team4'];

export function getActiveTeamIds(teams: Record<TeamId, Team>): TeamId[] {
  const reg = TEAM_ORDER.filter((tid) => teams[tid]?.isRegistered);
  return reg.length >= 2 ? reg : [...TEAM_ORDER];
}

export function computeChronoRankings(teams: Record<TeamId, Team>): {
  ordered: TeamId[];
  quotas: Partial<Record<TeamId, number>>;
  shields: Partial<Record<TeamId, number>>;
} {
  const active = getActiveTeamIds(teams);
  const ordered = [...active].sort((a, b) => {
    const coinDiff = (teams[b]?.coins ?? 0) - (teams[a]?.coins ?? 0);
    if (coinDiff !== 0) return coinDiff;
    const shieldDiff = (teams[b]?.shields ?? 0) - (teams[a]?.shields ?? 0);
    if (shieldDiff !== 0) return shieldDiff;
    return (teams[a]?.number ?? 0) - (teams[b]?.number ?? 0);
  });
  const quotaTable = [3, 2, 1, 0] as const;
  const quotas: Partial<Record<TeamId, number>> = {};
  const shields: Partial<Record<TeamId, number>> = {};
  let sharedRankIdx = 0;
  ordered.forEach((tid, idx) => {
    if (idx > 0 && (teams[tid]?.coins ?? 0) !== (teams[ordered[idx - 1]]?.coins ?? 0)) {
      sharedRankIdx = idx;
    }
    quotas[tid] = quotaTable[sharedRankIdx] ?? 0;
    shields[tid] = 0;
  });
  return { ordered, quotas, shields };
}

export function getChronoTrapsReceived(round: RoundConfig, targetTid: TeamId): number {
  const placed = round.chronoTrapsPlaced || {};
  let total = 0;
  for (const fromTid of TEAM_ORDER) {
    total += placed[fromTid]?.[targetTid] ?? 0;
  }
  return total;
}

export function getChronoNetTraps(round: RoundConfig, targetTid: TeamId): number {
  const received = getChronoTrapsReceived(round, targetTid);
  const shield = round.chronoShields?.[targetTid] ?? 0;
  const trueTraps = round.chronoTrueTraps?.[targetTid] ?? 0;
  return Math.max(0, received - shield) + trueTraps;
}

export function getChronoSliderStep(netTraps: number): 1 | 2 | 5 | 10 {
  if (netTraps >= 3) return 10;
  if (netTraps === 2) return 5;
  if (netTraps === 1) return 2;
  return 1;
}

function scoreChronoGuess(
  round: RoundConfig,
  tid: TeamId,
  guessedYear: number,
  maxDiffAmongSubmitted: number
): { diff: number; delta: number; label: string; netTraps: number } {
  const subRound: ChronoSubRound = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const diff = Math.abs(guessedYear - round.targetYear);
  const isFarthest = maxDiffAmongSubmitted > 0 && diff === maxDiffAmongSubmitted;

  if (subRound === 'CHRONO_SUB3_FAST_FINGER') {
    if (diff === 0) {
      return { diff, delta: 1000, label: '🎯 ตรงเป๊ะ! ได้ 1,000 ฿', netTraps: 0 };
    }
    if (diff <= 2) {
      return { diff, delta: 400, label: `✨ พลาดไป ${diff} ได้ 400 ฿`, netTraps: 0 };
    }
    const penalty = getChronoLoss(diff);
    return {
      diff,
      delta: -penalty,
      label: `💥 พลาดไป ${diff} เสีย ${penalty.toLocaleString()} ฿`,
      netTraps: 0,
    };
  }

  const netTraps = subRound === 'CHRONO_SUB2_TRAP' ? getChronoNetTraps(round, tid) : 0;
  const hasTrapBonus = subRound === 'CHRONO_SUB2_TRAP' && netTraps >= 1;
  const mult = hasTrapBonus ? 2 : 1;
  const isDoubleBlood =
    subRound === 'CHRONO_SUB2_TRAP' &&
    round.chronoActiveEvent === 'DOUBLE_BLOOD' &&
    netTraps >= 1;
  const penaltyMult = isDoubleBlood ? 2 : 1;

  if (diff === 0) {
    const reward = 600 * mult;
    return {
      diff,
      delta: reward,
      label: hasTrapBonus
        ? '🔥 โดนกับดักยังตรงเป๊ะ! ได้ 1,200 ฿'
        : '🎯 ตรงเป๊ะ! ได้ 600 ฿',
      netTraps,
    };
  }
  if (diff <= getGuessRule(round).nearMiss) {
    // A trapped gang is paid double only when it is as good as right
    const isDoubled = hasTrapBonus && diff === 1;
    return {
      diff,
      delta: isDoubled ? 600 : 300,
      label: isDoubled ? '⚡ โดนกับดักยังพลาดแค่ 1! ได้ 600 ฿' : `✨ พลาดไป ${diff} ได้ 300 ฿`,
      netTraps,
    };
  }
  const basePenalty = getGuessLoss(round, diff);
  const penalty = basePenalty * penaltyMult;
  return {
    diff,
    delta: -penalty,
    label: isDoubleBlood
      ? `🩸 คืนเลือดเดือด! พลาดไป ${diff} เสีย ${penalty.toLocaleString()} ฿`
      : `💥 พลาดไป ${diff} เสีย ${penalty.toLocaleString()} ฿`,
    netTraps,
  };
}

export function scoreChronoTeam(
  round: RoundConfig,
  tid: TeamId,
  guessedYear: number,
  maxDiffAmongSubmitted: number
): { diff: number; delta: number; label: string; netTraps: number } {
  const scored = scoreChronoGuess(round, tid, guessedYear, maxDiffAmongSubmitted);
  const delta = withElfMoney(round, tid, scored.delta);
  if (delta === scored.delta) return scored;
  return {
    ...scored,
    delta,
    label:
      delta > 0
        ? `${scored.label} เอลฟ์ออมสินแถมอีก ${ELF_BONUS} ฿`
        : `🧝 เอลฟ์โต้กันไว้! พลาดไป ${scored.diff} แต่ไม่เสียเงิน`,
  };
}

export const DOOR_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] as const;

export function getSuggestedSafeRange(
  choiceCount: number,
  subRound?: EightDoorsSubRound
): { min: number; max: number } {
  const isLargeBoard = choiceCount >= 10;
  if (subRound === 'SUB2_SNAKE_DRAFT' || subRound === 'SUB2_AUCTION' || subRound === 'SUB2_DOOR_AND_BET') {
    return isLargeBoard ? { min: 3, max: 6 } : { min: 2, max: 4 };
  }
  return isLargeBoard ? { min: 1, max: 4 } : { min: 1, max: 3 };
}

export const DEFAULT_TEAM_ROSTERS_LEGACY_REMOVED = true; // canonical rosters moved to src/data/defaultRoster.ts

export const INITIAL_TEAMS: Record<TeamId, Team> = {
  team1: {
    id: 'team1',
    number: 1,
    name: 'House Crimson (อัศวินโล่ชาด)',
    motto: 'เกราะศักดิ์สิทธิ์พิชิตเงามืด',
    color: '#ef4444', // Crimson Red
    icon: '🛡️',
    coins: START_COINS,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team1],
    members: buildDefaultTeamMembers('team1'),
    subGm: buildDefaultTeamSubGm('team1'),
    isInKillingFloor: false,
    isRegistered: false,
  },
  team2: {
    id: 'team2',
    number: 2,
    name: 'House Emerald (ผู้พิทักษ์สนดำ)',
    motto: 'คมหนามมรกตสะกดอสูร',
    color: '#10b981', // Emerald Green
    icon: '🎄',
    coins: START_COINS,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team2],
    members: buildDefaultTeamMembers('team2'),
    subGm: buildDefaultTeamSubGm('team2'),
    isInKillingFloor: false,
    isRegistered: false,
  },
  team3: {
    id: 'team3',
    number: 3,
    name: 'House Aurum (ภาคีเหรียญทอง)',
    motto: 'มั่งคั่งรอดพ้นคำสาปครามปุส',
    color: '#eab308', // Holy Gold
    icon: '🪙',
    coins: START_COINS,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team3],
    members: buildDefaultTeamMembers('team3'),
    subGm: buildDefaultTeamSubGm('team3'),
    isInKillingFloor: false,
    isRegistered: false,
  },
  team4: {
    id: 'team4',
    number: 4,
    name: 'House Frostbite (ทายาทเหมันต์ทมิฬ)',
    motto: 'เยือกแข็งดั่งพายุหิมะคืนวันเพ็ญ',
    color: '#38bdf8', // Ice Blue
    icon: '❄️',
    coins: START_COINS,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team4],
    members: buildDefaultTeamMembers('team4'),
    subGm: buildDefaultTeamSubGm('team4'),
    isInKillingFloor: false,
    isRegistered: false,
  },
};

export const DEFAULT_PRESETS: QuestionPreset[] = [
  // ==========================================
  // GAME 1: THE POLL MINE — โถงประตู 12 บาน (3 คำถาม × 12 อันดับจริง)
  // ==========================================
  {
    id: 'pm-1',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB1_SURVIVAL',
    title: getRoom1Label(1),
    subtitle: 'หา 5 อันดับแรกให้เจอ ได้บานละ 200 ฿ กับไฟ 1 ดวง เจอกับดักเสียไฟ 1 ดวง',
    questionText: 'สาเหตุยอดฮิตที่ทำให้มาเรียน / มานัดสายที่สุด',
    choiceCount: 12,
    choices: [
      { key: 'A', label: 'รถติดหนักมาก', rank: 3, isCorrect: true, isTrap: false },
      { key: 'B', label: 'เข้าห้องน้ำนาน', rank: 6, isCorrect: false, isTrap: true },
      { key: 'C', label: 'ตื่นสาย/ไม่ยอมลุกจากเตียง', rank: 1, isCorrect: true, isTrap: false },
      { key: 'D', label: 'หาชุดใส่ไม่ได้/แต่งตัวนาน', rank: 10, isCorrect: false, isTrap: true },
      { key: 'E', label: 'ฝนตกออกจากบ้านไม่ได้', rank: 5, isCorrect: true, isTrap: false },
      { key: 'F', label: 'ไถมือถือเพลินจนลืมดูเวลา', rank: 8, isCorrect: false, isTrap: true },
      { key: 'G', label: 'ลืมตั้งนาฬิกาปลุก/ปลุกไม่ดัง', rank: 2, isCorrect: true, isTrap: false },
      { key: 'H', label: 'หาที่จอดรถไม่ได้/หลงทาง', rank: 12, isCorrect: false, isTrap: true },
      { key: 'I', label: 'ลืมของต้องวนกลับไปเอา', rank: 7, isCorrect: false, isTrap: true },
      { key: 'J', label: 'กะเวลาเดินทางผิดเอง', rank: 4, isCorrect: true, isTrap: false },
      { key: 'K', label: 'แวะซื้อกาแฟ/ข้าวเช้าก่อน', rank: 11, isCorrect: false, isTrap: true },
      { key: 'L', label: 'รอรถเมล์/รถไฟฟ้าขัดข้อง', rank: 9, isCorrect: false, isTrap: true },
    ],
    correctChoices: ['C', 'G', 'A', 'J', 'E'],
    trapChoices: ['B', 'I', 'F', 'L', 'D', 'K', 'H'],
    rewardCoins: 200,
    penaltyCoins: 0,
    durationSeconds: 90,
  },
  {
    id: 'pm-2',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB2_SNAKE_DRAFT',
    title: getRoom1Label(2),
    subtitle: 'หาอันดับ 3 ถึง 7 ให้เจอ ได้บานละ 200 ฿ กับไฟ 1 ดวง เจอกับดักเสียไฟ 1 ดวง',
    questionText: 'พฤติกรรมที่เกิดขึ้นบ่อยที่สุดเวลาไปกินบุฟเฟ่ต์กับเพื่อน',
    choiceCount: 12,
    choices: [
      { key: 'A', label: 'เผลอทำตะเกียบ/ของตก', rank: 5, isCorrect: true, isTrap: false },
      { key: 'B', label: 'นั่งเม้าท์มากกว่ากิน', rank: 1, isCorrect: false, isTrap: true },
      { key: 'C', label: 'ถ่ายรูปอาหารก่อนกิน', rank: 9, isCorrect: false, isTrap: true },
      { key: 'D', label: 'กินของกินเล่น/ของทอดตัดกำลัง', rank: 3, isCorrect: true, isTrap: false },
      { key: 'E', label: 'เดินปรุงน้ำจิ้มสูตรพิเศษหลายรอบ', rank: 11, isCorrect: false, isTrap: true },
      { key: 'F', label: 'กินของหวาน/ไอติมปิดท้ายจนจุก', rank: 7, isCorrect: true, isTrap: false },
      { key: 'G', label: 'เน้นตักแต่เนื้อพรีเมียมเอาให้คุ้ม (ไม่แตะผัก)', rank: 2, isCorrect: false, isTrap: true },
      { key: 'H', label: 'อิ่มตั้งแต่ 30 นาทีแรก', rank: 6, isCorrect: true, isTrap: false },
      { key: 'I', label: 'สั่งเยอะเกินจนกินเกือบไม่หมด', rank: 8, isCorrect: false, isTrap: true },
      { key: 'J', label: 'มีคนหนึ่งทำหน้าที่ปิ้ง/ตักให้เพื่อนทั้งโต๊ะ', rank: 4, isCorrect: true, isTrap: false },
      { key: 'K', label: 'วุ่นวายตอนหารเงิน/คิดเลขเช็กบิล', rank: 12, isCorrect: false, isTrap: true },
      { key: 'L', label: 'แย่งกันคีบของอร่อย (เบคอน/กุ้ง)', rank: 10, isCorrect: false, isTrap: true },
    ],
    correctChoices: ['D', 'J', 'A', 'H', 'F'],
    trapChoices: ['B', 'G', 'I', 'C', 'L', 'E', 'K'],
    rewardCoins: 200,
    penaltyCoins: 0,
    durationSeconds: 90,
  },
  {
    id: 'pm-3',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB3_POLARITY',
    title: getRoom1Label(3),
    subtitle: 'เปิดเรียงจากอันดับ 12 ห้ามข้าม เปิดถูกได้ 100 ฿ เปิดผิดเสียไฟ 1 ดวง',
    questionText: 'แอปพลิเคชันที่เปิดใช้งานบ่อยที่สุดในชีวิตประจำวัน',
    choiceCount: 12,
    choices: [
      { key: 'A', label: 'YouTube', logoUrl: 'https://cdn.simpleicons.org/youtube/FF0000', rank: 3, isCorrect: false, isTrap: false },
      { key: 'B', label: 'Shopee/Lazada', logoUrl: 'https://cdn.simpleicons.org/shopee/EE4D2D', rank: 11, isCorrect: false, isTrap: false },
      { key: 'C', label: 'แอปธนาคาร (สแกนจ่ายเงิน)', rank: 5, isCorrect: false, isTrap: false },
      { key: 'D', label: 'Instagram', logoUrl: 'https://cdn.simpleicons.org/instagram/E4405F', rank: 1, isCorrect: false, isTrap: false },
      { key: 'E', label: 'ChatGPT / Gemini', logoUrl: 'https://cdn.simpleicons.org/googlegemini/8E75B2', rank: 8, isCorrect: false, isTrap: false },
      { key: 'F', label: 'CUNEX', rank: 12, isCorrect: true, isTrap: false },
      { key: 'G', label: 'LINE', logoUrl: 'https://cdn.simpleicons.org/line/00C300', rank: 4, isCorrect: false, isTrap: false },
      { key: 'H', label: 'Facebook', logoUrl: 'https://cdn.simpleicons.org/facebook/0866FF', rank: 10, isCorrect: false, isTrap: false },
      { key: 'I', label: 'X (Twitter)', logoUrl: 'https://cdn.simpleicons.org/x/000000', rank: 6, isCorrect: false, isTrap: false },
      { key: 'J', label: 'TikTok', logoUrl: 'https://cdn.simpleicons.org/tiktok/000000', rank: 2, isCorrect: false, isTrap: false },
      { key: 'K', label: 'myCourseVille', rank: 9, isCorrect: false, isTrap: false },
      { key: 'L', label: 'Spotify/Apple Music', logoUrl: 'https://cdn.simpleicons.org/spotify/1DB954', rank: 7, isCorrect: false, isTrap: false },
    ],
    correctChoices: ['F'],
    trapChoices: [],
    rewardCoins: 200,
    penaltyCoins: 0,
    durationSeconds: 90,
  },

  // ==========================================
  // GAME 2: THE CHRONO CRUSH (กงล้อกาลเวลาของครามปุส) — 3 Sub-Rounds x 3 = 9 ข้อ
  // ==========================================
  {
    id: 'tj-1',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB1_CLASSIC',
    yearUnit: 'AD',
    answerType: 'year',
    unitLabel: '',
    yearMin: 1940,
    yearMax: 2026,
    nearMiss: 5,
    lossEvery: 1,
    title: getRoom2Label('CHRONO_SUB1_CLASSIC', 1),
    subtitle: 'เรื่องนี้เกิดปีไหนนะ? ยิ่งใกล้ยิ่งดี',
    questionText: 'iPhone รุ่นแรกของโลก ถูกเปิดตัวโดย Steve Jobs บนเวที Macworld ในปี ค.ศ. ใด?',
    targetYear: 2007,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 90,
  },
  {
    id: 'tj-2',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB1_CLASSIC',
    yearUnit: 'AD',
    answerType: 'year_diff',
    unitLabel: 'ปี',
    yearMin: 0,
    yearMax: 100,
    nearMiss: 3,
    lossEvery: 1,
    title: getRoom2Label('CHRONO_SUB1_CLASSIC', 2),
    subtitle: 'เดาว่าห่างกันกี่ปี ยิ่งใกล้ยิ่งดี',
    questionText: 'การเปิดตัว "iPhone รุ่นแรกของโลก" กับ "iPad รุ่นแรกของโลก" เปิดตัวห่างกันกี่ปี?',
    targetYear: 3,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 90,
  },
  {
    id: 'tj-3',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB1_CLASSIC',
    yearUnit: 'AD',
    answerType: 'quantity',
    unitLabel: 'ร้อยล้านเครื่อง',
    yearMin: 0,
    yearMax: 200,
    nearMiss: 12,
    lossEvery: 5,
    title: getRoom2Label('CHRONO_SUB1_CLASSIC', 3),
    subtitle: 'ตอบเป็นหลักร้อยล้านเครื่อง ยิ่งใกล้ยิ่งดี',
    questionText: 'นับตั้งแต่รุ่นแรกจนถึงเดือน ธ.ค. 2569 (2026) iPhone ทำยอดขายสะสมทั่วโลกรวมกันประมาณ "กี่ร้อยล้านเครื่อง"?',
    targetYear: 30,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 90,
  },
  {
    id: 'tj-4',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'BE',
    answerType: 'year',
    unitLabel: '',
    yearMin: 2480,
    yearMax: 2569,
    nearMiss: 5,
    lossEvery: 1,
    title: getRoom2Label('CHRONO_SUB2_TRAP', 1),
    subtitle: 'เรื่องนี้เกิดปีไหนนะ? โดนกับดักแล้วยังแม่น ข้าจ่าย 2 เท่า',
    questionText: 'ห้าง "สยามพารากอน (Siam Paragon)" เปิดให้บริการอย่างเป็นทางการในปี พ.ศ. ใด?',
    targetYear: 2548,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 90,
  },
  {
    id: 'tj-5',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'AD',
    answerType: 'year_diff',
    unitLabel: 'ปี',
    yearMin: 0,
    yearMax: 100,
    nearMiss: 4,
    lossEvery: 1,
    title: getRoom2Label('CHRONO_SUB2_TRAP', 2),
    subtitle: 'ห่างกันกี่ปีนะ? โดนกับดักแล้วยังแม่น ข้าจ่าย 2 เท่า',
    questionText: 'การเปิดให้บริการวันแรกของ "รถไฟฟ้า BTS สายแรก" กับ การเปิดห้าง "สยามพารากอน" ห่างกันกี่ปี?',
    targetYear: 6,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 90,
  },
  {
    id: 'tj-6',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'AD',
    answerType: 'quantity',
    unitLabel: 'สถานี',
    yearMin: 0,
    yearMax: 200,
    nearMiss: 10,
    lossEvery: 5,
    title: getRoom2Label('CHRONO_SUB2_TRAP', 3),
    subtitle: 'มีกี่สถานีนะ? โดนกับดักแล้วยังแม่น ข้าจ่าย 2 เท่า',
    questionText: 'รถไฟฟ้า BTS สายสีเขียวในปัจจุบัน (รวมสายสุขุมวิท + สายสีลม) มีสถานีที่เปิดให้บริการทั้งหมดกี่สถานี?',
    targetYear: 60,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 90,
  },
  {
    id: 'tj-7',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
    yearUnit: 'AD',
    answerType: 'year',
    unitLabel: '',
    yearMin: 1990,
    yearMax: 1999,
    title: getRoom2Label('CHRONO_SUB3_FAST_FINGER', 1),
    subtitle: 'ตรงเป๊ะได้ 1,000 ฿ พลาดไม่เกิน 2 ปีได้ 400 ฿ พลาดกว่านั้นเสียปีละ 100 ฿',
    questionText: 'เพลง "All I Want for Christmas Is You" ของ Mariah Carey เปิดตัวครั้งแรกในปี ค.ศ. ใด?',
    targetYear: 1994,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 30,
  },
  {
    id: 'tj-8',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
    yearUnit: 'AD',
    answerType: 'year_diff',
    unitLabel: 'ปี',
    yearMin: 0,
    yearMax: 9,
    title: getRoom2Label('CHRONO_SUB3_FAST_FINGER', 2),
    subtitle: 'ตรงเป๊ะได้ 1,000 ฿ พลาดไม่เกิน 2 ปีได้ 400 ฿ พลาดกว่านั้นเสียปีละ 100 ฿',
    questionText: 'ปีที่ปล่อยเพลงไวรัล "Gangnam Style - PSY" กับ ปีที่ก่อตั้ง "กังนัมคลินิก (Gangnam Clinic)" ในไทย ห่างกันกี่ปี?',
    targetYear: 2,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 30,
  },
  {
    id: 'tj-9',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
    yearUnit: 'AD',
    answerType: 'quantity',
    unitLabel: 'สาขา',
    yearMin: 38,
    yearMax: 47,
    title: getRoom2Label('CHRONO_SUB3_FAST_FINGER', 3),
    subtitle: 'ตรงเป๊ะได้ 1,000 ฿ พลาดไม่เกิน 2 สาขาได้ 400 ฿ พลาดกว่านั้นเสียสาขาละ 100 ฿',
    questionText: 'ปัจจุบัน "กังนัมคลินิก (Gangnam Clinic)" มีสาขาเปิดให้บริการทั่วประเทศไทยทั้งหมดกี่สาขา?',
    targetYear: 44,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 30,
  },

  // ==========================================
  // GAME 3: QUIXORT (สายพานคัดแยกของเล่นผีสิง)
  // ==========================================
  {
    id: 'qx-1',
    gameStage: 'QUIXORT',
    inputMode: 'MODE_D_SECRET',
    modeDSubType: 'QUIXORT_BET',
    title: 'ด่านที่ 3: สายพานคัดแยกของเล่นผีสิง (รอบวางเดิมพัน)',
    subtitle: 'แก๊งที่ไม่ได้ลงสนาม: ลงเงินเดิมพันและทายว่าแก๊งในสนามจะเรียงลำดับ "สำเร็จ (PASS)" หรือ "ล้มเหลว (FAIL)"!',
    questionText: 'ภารกิจจัดเรียงลำดับ Live Action ภายใน 60 วินาที: เรียงความสูงตึก/แลนด์มาร์กจาก เตี้ยสุด ไป สูงสุด!',
    activeTeamId: 'team1',
    quixortRule: 'เรียงจาก ความสูงน้อยสุด ➔ ความสูงมากสุด (ภายใน 60 วินาที)',
    quixortItems: [
      '1. อนุสาวรีย์ชัยสมรภูมิ (49 ม.)',
      '2. เสาชิงช้า (21 ม.)',
      '3. ตึกใบหยก 2 (304 ม.)',
      '4. ตึกมหานคร (314 ม.)',
      '5. หอคอยบรรหาร-แจ่มใส (123 ม.)',
      '6. พระปรางค์วัดอรุณฯ (81 ม.)',
    ],
    rewardCoins: 200,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'qx-buzzer',
    gameStage: 'QUIXORT',
    inputMode: 'MODE_C_BUZZER',
    title: 'ด่านที่ 3: ศึกชิงกระดิ่งสายพานนรก (Speed Buzzer)',
    subtitle: 'เตรียมนิ้วให้พร้อม! แก๊งที่กดกระดิ่งได้เร็วที่สุดระดับมิลลิวินาทีจะได้สิทธิ์เลือกโจทย์หรือขโมยเหรียญ!',
    questionText: 'เมื่อสัญญาณไฟสีทองสว่างขึ้น กดปุ่มกระดิ่งยักษ์กลางจอมือถือทันที!',
    rewardCoins: 150,
    penaltyCoins: 100,
    durationSeconds: 15,
  },

  // ==========================================
  // GAME 4: TRIVIA MURDER PARTY (ลานประหารของครามปุส)
  // ==========================================
  {
    id: 'tmp-1',
    gameStage: 'TRIVIA_MURDER',
    inputMode: 'MODE_A_CHOICE',
    title: 'ด่านที่ 4: ลานประหารของครามปุส (คำถามชี้ชะตา 1)',
    subtitle: 'ตอบถูกได้ +250 เหรียญ! ตอบผิดต้องส่งตัวแทนลงสู่ "ลานประหาร (Killing Floor)"!',
    questionText: 'ตามตำนานยุโรปดั้งเดิม "ครามปุส (Krampus)" จะออกล่าเด็กดื้อในคืนวันที่เท่าไหร่ (Krampusnacht)?',
    choiceCount: 4,
    choices: [
      { key: 'A', label: 'คืนวันที่ 5 ธันวาคม (ก่อนวันนักบุญนิโคลัส)', isCorrect: true },
      { key: 'B', label: 'คืนวันที่ 24 ธันวาคม (Christmas Eve)', isCorrect: false, isTrap: true },
      { key: 'C', label: 'คืนวันที่ 13 ธันวาคม (ศุกร์ 13 เหมันต์)', isCorrect: false, isTrap: true },
      { key: 'D', label: 'คืนวันที่ 31 ธันวาคม (คืนส่งท้ายปี)', isCorrect: false, isTrap: true },
    ],
    correctChoices: ['A'],
    trapChoices: ['B', 'C', 'D'],
    rewardCoins: 250,
    penaltyCoins: 150,
    durationSeconds: 30,
  },
  {
    id: 'tmp-2',
    gameStage: 'TRIVIA_MURDER',
    inputMode: 'MODE_A_CHOICE',
    title: 'ด่านที่ 4: ลานประหารของครามปุส (คำถามชี้ชะตา 2)',
    subtitle: 'คำถามจิตวิทยาเอาชีวิตรอด — ตอบผิดตกสู่ลานประหารทันที!',
    questionText: 'สัตว์ชนิดใดที่มี "หัวใจ 3 ดวง" และ "เลือดสีน้ำเงิน"?',
    choiceCount: 4,
    choices: [
      { key: 'A', label: 'แมงดาทะเล (Horseshoe Crab)', isCorrect: false, isTrap: true },
      { key: 'B', label: 'หมึกยักษ์ (Octopus)', isCorrect: true },
      { key: 'C', label: 'ปลาไหลไฟฟ้า (Electric Eel)', isCorrect: false, isTrap: true },
      { key: 'D', label: 'ตุ่นปากเป็ด (Platypus)', isCorrect: false, isTrap: true },
    ],
    correctChoices: ['B'],
    trapChoices: ['A', 'C', 'D'],
    rewardCoins: 250,
    penaltyCoins: 150,
    durationSeconds: 25,
  },
  {
    id: 'tmp-minigame-unique',
    gameStage: 'TRIVIA_MURDER',
    inputMode: 'MODE_D_SECRET',
    modeDSubType: 'UNIQUE_NUMBER_1_10',
    title: 'มินิเกมลานประหาร: ตัวเลขคนบาปที่ไม่ซ้ำ (Lowest Unique Number)',
    subtitle: 'เลือกเลขลับ 1 ถึง 10! แก๊งที่เลือก "เลขน้อยที่สุดโดยไม่ซ้ำกับแก๊งอื่นเลย" จะชนะรางวัลใหญ่ ถ้าเลือกเลขชนกัน = โดนลงทัณฑ์!',
    questionText: 'จงเลือกตัวเลขลับ 1 - 10 (ห้ามซ้ำกับทีมอื่น และต้องน้อยที่สุด!)',
    uniqueRule: 'LOWEST',
    rewardCoins: 400,
    penaltyCoins: 200,
    durationSeconds: 30,
  },
  {
    id: 'tmp-minigame-wager',
    gameStage: 'TRIVIA_MURDER',
    inputMode: 'MODE_D_SECRET',
    modeDSubType: 'COIN_WAGER',
    title: 'มินิเกมลานประหาร: ประมูลส่วยเลือดครามปุส (Secret Bribe Auction)',
    subtitle: 'กรอกจำนวนเหรียญศักดิ์สิทธิ์ที่ยอมจ่ายเป็นส่วยลับ! แก๊งที่จ่ายสูงสุดจะได้สิทธิ์รอดตายและยึดส่วยของแก๊งที่จ่ายน้อยสุด!',
    questionText: 'ใส่จำนวนเหรียญเดิมพันลับของคุณ (ซ่อนไว้จนกว่าจะกด Reveal All)',
    rewardCoins: 500,
    penaltyCoins: 0,
    durationSeconds: 35,
  },
  {
    id: 'tmp-minigame-chalice',
    gameStage: 'TRIVIA_MURDER',
    inputMode: 'MODE_D_SECRET',
    modeDSubType: 'CURSED_CHALICE',
    title: 'มินิเกมลานประหาร: กล่องของขวัญต้องสาป & มีดตัดนิ้ว',
    subtitle: 'เลือก 1 ใน 4 กล่องลับของครามปุส — มีทั้งกล่องทองคำคูณสอง และกล่องกับดักตัดนิ้ว!',
    questionText: 'จงเลือกกล่องลับ 1 ใบ (ซ่อนคำตอบจนกว่าจะเปิดพร้อมกัน)',
    choiceCount: 4,
    choices: [
      { key: '1', label: 'กล่องกำมะหยี่สีเลือด (#1)', isCorrect: true },
      { key: '2', label: 'หีบเหล็กโซ่ตรวน (#2)', isCorrect: false, isTrap: true },
      { key: '3', label: 'ถุงกระสอบครามปุส (#3)', isCorrect: true },
      { key: '4', label: 'กล่องดนตรีไขลานทอง (#4)', isCorrect: false, isTrap: true },
    ],
    correctChoices: ['1', '3'],
    trapChoices: ['2', '4'],
    rewardCoins: 300,
    penaltyCoins: 250,
    durationSeconds: 25,
  },
];

export function createRoundFromPreset(preset: QuestionPreset): RoundConfig {
  const count = preset.choiceCount || (preset.gameStage === 'POLL_MINE' ? 8 : 4);
  const subRound = preset.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const suggested = getSuggestedSafeRange(count, subRound);
  const safeMin = preset.safeRankMin ?? suggested.min;
  const safeMax = preset.safeRankMax ?? suggested.max;
  const choices =
    preset.choices && preset.choices.length > 0
      ? preset.choices.map((c, idx) => ({
          ...c,
          rank: c.rank ?? idx + 1,
          isOpened: false,
        }))
      : DOOR_LABELS.slice(0, count).map((key, idx) => {
          const rank = idx + 1;
          const isSafe = rank >= safeMin && rank <= safeMax;
          return {
            key,
            label: `ตัวเลือก ${key}`,
            rank,
            isCorrect: isSafe,
            isTrap: !isSafe,
            isOpened: false,
          };
        });

  return {
    id: `round-${Date.now()}`,
    presetId: preset.id,
    gameStage: preset.gameStage,
    inputMode: preset.inputMode,
    modeDSubType: preset.modeDSubType || 'UNIQUE_NUMBER_1_10',
    eightDoorsSubRound: subRound,
    auctionIteration: 1,
    subRound2LockedTeamId: null,
    auctionWinnerTeamId: null,
    auctionWinningBid: 0,
    lastOpenedDoorKey: null,
    safeRankMin: safeMin,
    safeRankMax: safeMax,
    snakeDraftOrder: [],
    snakeDraftIndex: 0,
    snakeDraftPicks: [],
    cowardFreePick: false,
    title: preset.title,
    subtitle: preset.subtitle,
    questionText: preset.questionText,
    choiceCount: count,
    choices,
    correctChoices: preset.correctChoices || ['A'],
    trapChoices: preset.trapChoices || [],
    targetYear: preset.targetYear ?? 2020,
    yearUnit: preset.yearUnit ?? 'AD',
    answerType: preset.answerType,
    unitLabel: preset.unitLabel,
    yearMin: preset.yearMin ?? (preset.yearUnit === 'BE' ? 2500 : 1960),
    yearMax: preset.yearMax ?? (preset.yearUnit === 'BE' ? 2569 : 2026),
    nearMiss: preset.nearMiss,
    lossEvery: preset.lossEvery,
    chronoSubRound: preset.chronoSubRound ?? 'CHRONO_SUB1_CLASSIC',
    chronoPhase: preset.chronoSubRound === 'CHRONO_SUB2_TRAP' ? 'TRAP_PLACEMENT' : 'YEAR_GUESS',
    chronoTrapsPlaced: {},
    chronoShields: {},
    chronoQuotas: {},
    chronoFastFingerClaims: {},
    yearPenaltyPerDiff: preset.yearPenaltyPerDiff ?? 50,
    yearFastestBonus: preset.yearFastestBonus ?? 200,
    activeTeamId: preset.activeTeamId || 'team1',
    quixortRule: preset.quixortRule || 'เรียงลำดับให้ถูกต้องภายในเวลาที่กำหนด',
    quixortItems: preset.quixortItems || [],
    uniqueRule: preset.uniqueRule || 'LOWEST',
    wagerMultiplier: 2,
    rewardCoins: preset.rewardCoins ?? 300,
    penaltyCoins: preset.penaltyCoins ?? 150,
    durationSeconds: preset.durationSeconds || 30,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: (preset.durationSeconds || 30) * 1000,
    status: 'IDLE',
    rewardsApplied: false,
  };
}

export const DEFAULT_TOY_FACTORY_DATASETS: ToyFactoryDataset[] = [
  {
    id: 'tf-1',
    title: 'ยอดดาวน์โหลดแอปยอดฮิตในปี 2025',
    direction: 'เรียงจาก น้อยสุด ➔ มากสุด (ล้านดาวน์โหลด)',
    unitLabel: 'ล้านดาวน์โหลด',
    items: [
      { id: 'tf1-1', label: 'Threads', realValue: '~130 ล้าน' },
      { id: 'tf1-2', label: 'Telegram', realValue: '~297 ล้าน' },
      { id: 'tf1-3', label: 'Snapchat', realValue: '386.6 ล้าน', isMystery: true, isMysteryWildcard: true },
      { id: 'tf1-4', label: 'Temu', realValue: '390.0 ล้าน' },
      { id: 'tf1-5', label: 'Facebook', realValue: '408.2 ล้าน' },
      { id: 'tf1-6', label: 'Netflix', realValue: '415.6 ล้าน', isMystery: true, isMysteryWildcard: true },
      { id: 'tf1-7', label: 'TikTok Lite', realValue: '433.8 ล้าน' },
      { id: 'tf1-8', label: 'CapCut', realValue: '501.1 ล้าน' },
      { id: 'tf1-9', label: 'WhatsApp', realValue: '541.4 ล้าน', isMystery: true, isMysteryWildcard: true },
      { id: 'tf1-10', label: 'TikTok', realValue: '545.8 ล้าน' },
      { id: 'tf1-11', label: 'Instagram', realValue: '762.3 ล้าน' },
      { id: 'tf1-12', label: 'ChatGPT', realValue: '845.3 ล้าน' },
    ],
  },
  {
    id: 'tf-2',
    title: 'ยอดวิว MV ของเพลงดังบน YouTube (Official Video)',
    direction: 'เรียงจาก น้อยสุด ➔ มากสุด (ยอดวิว)',
    unitLabel: 'วิว',
    items: [
      { id: 'tf2-1', label: 'มหาจุฬาลงกรณ์', realValue: '1.5M', isMystery: true, isMysteryWildcard: true },
      { id: 'tf2-2', label: 'เนเน่... นายแน่มาก', realValue: '2.5M' },
      { id: 'tf2-3', label: 'เสแสร้ง - Paper Planes', realValue: '102M' },
      { id: 'tf2-4', label: 'ทรงอย่างแบด - Paper Planes', realValue: '212M', isMystery: true, isMysteryWildcard: true },
      { id: 'tf2-5', label: 'รักติดไซเรน - PARIS, PEARWAH', realValue: '291M' },
      { id: 'tf2-6', label: 'กุหลาบ', realValue: '342M' },
      { id: 'tf2-7', label: 'All I Want for Christmas Is You', realValue: '847M' },
      { id: 'tf2-8', label: 'Last Christmas - Wham!', realValue: '1.1B', isMystery: true, isMysteryWildcard: true },
      { id: 'tf2-9', label: 'Billie Jean', realValue: '2.3B' },
      { id: 'tf2-10', label: 'Gangnam Style - PSY', realValue: '6.1B' },
      { id: 'tf2-11', label: 'Despacito - Luis Fonsi', realValue: '9.0B' },
      { id: 'tf2-12', label: 'Baby Shark', realValue: '17B' },
    ],
  },
  {
    id: 'tf-3',
    title: 'จำนวน ส.ส. แบบแบ่งเขต พรรคภูมิใจไทย + พรรคเพื่อไทย ในแต่ละจังหวัด (ผลเลือกตั้ง ก.พ. 2569)',
    direction: 'เรียงจาก น้อยสุด ➔ มากสุด (คน)',
    unitLabel: 'คน',
    items: [
      { id: 'tf3-1', label: 'นนทบุรี', realValue: '0 คน (ภท. 0 + พท. 0)' },
      { id: 'tf3-2', label: 'ระนอง', realValue: '1 คน (ภท. 1 + พท. 0)' },
      { id: 'tf3-3', label: 'ประจวบ\u200Bคีรีขันธ์', realValue: '2 คน (ภท. 2 + พท. 0)', isMystery: true, isMysteryWildcard: true },
      { id: 'tf3-4', label: 'กระบี่', realValue: '3 คน (ภท. 3 + พท. 0)' },
      { id: 'tf3-5', label: 'นคร\u200Bศรีธรรมราช', realValue: '4 คน (ภท. 4 + พท. 0)' },
      { id: 'tf3-6', label: 'พระนคร\u200Bศรีอยุธยา', realValue: '5 คน (ภท. 5 + พท. 0)' },
      { id: 'tf3-7', label: 'ขอนแก่น', realValue: '6 คน (ภท. 3 + พท. 3)', isMystery: true, isMysteryWildcard: true },
      { id: 'tf3-8', label: 'อุบล\u200Bราชธานี', realValue: '7 คน (ภท. 4 + พท. 3)' },
      { id: 'tf3-9', label: 'อุดรธานี', realValue: '8 คน (ภท. 4 + พท. 4)' },
      { id: 'tf3-10', label: 'ศรีสะเกษ', realValue: '9 คน (ภท. 7 + พท. 2)', isMystery: true, isMysteryWildcard: true },
      { id: 'tf3-11', label: 'บุรีรัมย์', realValue: '10 คน (ภท. 10 + พท. 0)' },
      { id: 'tf3-12', label: 'นคร\u200Bราชสีมา', realValue: '13 คน (ภท. 3 + พท. 10)' },
    ],
  },
  {
    id: 'tf-4',
    title: 'จำนวนสถานีรถไฟฟ้า BTS / MRT ระหว่าง A – B (นับรวมต้นทางและปลายทาง)',
    direction: 'เรียงจาก น้อยสุด ➔ มากสุด (สถานี)',
    unitLabel: 'สถานี',
    items: [
      { id: 'tf4-1', label: 'BTS สะพานควาย – BTS หมอชิต', realValue: '2 สถานี' },
      { id: 'tf4-2', label: 'BTS แบริ่ง – BTS ปู่เจ้า', realValue: '3 สถานี' },
      { id: 'tf4-3', label: 'BTS สะพานควาย – BTS อนุสาวรีย์ชัยฯ', realValue: '4 สถานี' },
      { id: 'tf4-4', label: 'BTS อโศก – BTS พระโขนง', realValue: '5 สถานี', isMystery: true, isMysteryWildcard: true },
      { id: 'tf4-5', label: 'MRT สามย่าน – MRT สุขุมวิท', realValue: '6 สถานี' },
      { id: 'tf4-6', label: 'BTS แบริ่ง – BTS พระโขนง', realValue: '7 สถานี' },
      { id: 'tf4-7', label: 'BTS ช่องนนทรี – BTS ตลาดพลู', realValue: '8 สถานี' },
      { id: 'tf4-8', label: 'MRT ห้วยขวาง – MRT สีลม', realValue: '9 สถานี' },
      { id: 'tf4-9', label: 'BTS แบริ่ง – BTS พร้อมพงษ์', realValue: '10 สถานี', isMystery: true, isMysteryWildcard: true },
      { id: 'tf4-10', label: 'MRT บางซื่อ – MRT สุขุมวิท', realValue: '12 สถานี' },
      { id: 'tf4-11', label: 'BTS สยาม – BTS ม.เกษตรศาสตร์', realValue: '13 สถานี', isMystery: true, isMysteryWildcard: true },
      { id: 'tf4-12', label: 'BTS หมอชิต – BTS คูคต', realValue: '17 สถานี' },
    ],
  },
  {
    id: 'tf-5',
    title: 'พื้นที่ใช้สอยอาคารรวมทั้งหมด (Gross Floor Area) ในพื้นที่จุฬาฯ',
    direction: 'เรียงจาก น้อยสุด ➔ มากสุด (ตร.ม.)',
    unitLabel: 'ตร.ม.',
    items: [
      { id: 'tf5-1', label: 'อาคาร\u200Bมหาจุฬาลงกรณ์', realValue: '~2,326 ตร.ม.' },
      { id: 'tf5-2', label: 'หอประชุมจุฬาฯ', realValue: '~5,800 ตร.ม.' },
      { id: 'tf5-3', label: 'อาคาร\u200Bเทพทวาราวดี', realValue: '~15,237 ตร.ม.' },
      { id: 'tf5-4', label: 'อาคารเกษม อุทยานิน', realValue: '~21,591 ตร.ม.', isMystery: true, isMysteryWildcard: true },
      { id: 'tf5-5', label: 'อาคาร\u200Bมหาวชิรุณหิศ', realValue: '~27,500 ตร.ม.' },
      { id: 'tf5-6', label: 'อาคารจามจุรี 10', realValue: '~36,100 ตร.ม.' },
      { id: 'tf5-7', label: 'อาคารอปร.', realValue: '~48,603 ตร.ม.' },
      { id: 'tf5-8', label: 'อาคาร\u200Bมหามกุฏ', realValue: '~56,760 ตร.ม.' },
      { id: 'tf5-9', label: 'สยาม\u200Bสแควร์วัน', realValue: '~76,000 ตร.ม.', isMystery: true, isMysteryWildcard: true },
      { id: 'tf5-10', label: 'MBK Center (มาบุญครอง)', realValue: '~140,000 ตร.ม.' },
      { id: 'tf5-11', label: 'สามย่าน\u200Bมิตรทาวน์', realValue: '~222,000 ตร.ม.', isMystery: true, isMysteryWildcard: true },
      { id: 'tf5-12', label: 'จามจุรี\u200Bสแควร์', realValue: '~278,000 ตร.ม.' },
    ],
  },
  {
    id: 'tf-6',
    title: 'ด่วน! โผ ครม. ล่าสุดเซ็นเซอร์ตำแหน่ง เรียงสังกัดกระทรวง/ตำแหน่ง 1–12 ให้ไวก่อนแถลงจริง!',
    direction: 'เรียงตามหมายเลข 1 ➔ 12 (ตำแหน่ง)',
    unitLabel: 'ตำแหน่ง',
    imageUrl: '/images/game3-cabinet-poll.jpg',
    items: [
      { id: 'tf6-1', label: 'กระทรวงมหาดไทย', realValue: '#1 อนุทิน ชาญวีรกูล' },
      { id: 'tf6-2', label: 'กระทรวงคมนาคม', realValue: '#2 พิพัฒน์ รัชกิจประการ' },
      { id: 'tf6-3', label: 'รองนายกรัฐมนตรี', realValue: '#3 ทรงศักดิ์ ทองศรี' },
      { id: 'tf6-4', label: 'กระทรวงการคลัง', realValue: '#4 เอกนิติ นิติทัณฑ์ประภาศ', isMystery: true, isMysteryWildcard: true },
      { id: 'tf6-5', label: 'กระทรวงการต่างประเทศ', realValue: '#5 สีหศักดิ์ พวงเกตุแก้ว' },
      { id: 'tf6-6', label: 'กระทรวงพาณิชย์', realValue: '#6 ศุภจี สุธรรมพันธุ์' },
      { id: 'tf6-7', label: 'รองนายกรัฐมนตรี', realValue: '#7 ปกรณ์ นิลประพันธ์' },
      { id: 'tf6-8', label: 'กระทรวงอุดมศึกษาฯ (อว.)', realValue: '#8 ยศชนัน วงศ์สวัสดิ์', isMystery: true, isMysteryWildcard: true },
      { id: 'tf6-9', label: 'กระทรวงดิจิทัลฯ (ดีอี)', realValue: '#9 ไชยชนก ชิดชอบ' },
      { id: 'tf6-10', label: 'กระทรวงดิจิทัลฯ (ดีอี)', realValue: '#10 บุญย์ธิดา สมชัย' },
      { id: 'tf6-11', label: 'กระทรวงทรัพยากรฯ (ทส.)', realValue: '#11 สุชาติ ชมกลิ่น', isMystery: true, isMysteryWildcard: true },
      { id: 'tf6-12', label: 'กระทรวงอุตสาหกรรม', realValue: '#12 วราวุธ ศิลปอาชา' },
    ],
  },
];

export function buildToyFactoryPairings(
  activeTeams: TeamId[]
): Array<{ sortingTeamId: TeamId; holdingTeamId: TeamId }> {
  const pool = [...activeTeams];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const n = pool.length;
  return pool.map((sortingTeamId, idx) => ({
    sortingTeamId,
    holdingTeamId: pool[(idx + 1) % n],
  }));
}

export interface BlackMarketItemMeta {
  id: LastManShopItemId;
  name: string;
  icon: string;
  price: number;
  maxPerRound: number;
  maxPerGame?: number;
  needsTarget?: 'KILLING_FLOOR' | 'RIVAL_LIVING';
  onlyKillingFloorBuyer?: boolean;
  description: string;
}

export const BLACK_MARKET_ITEMS: BlackMarketItemMeta[] = [
  {
    id: 'CURSE_BOX',
    name: 'กล่องคำสาปป่วน',
    icon: '🎁',
    price: 100,
    maxPerRound: 2,
    needsTarget: 'KILLING_FLOOR',
    description: 'เลือกแก๊งบนลานประหาร -> สุ่มแปะ 1 ใน 5 คำสาปหน้างานทันที!',
  },
  {
    id: 'SNIPER_SHOT',
    name: 'มือปืนยิงตัดขา',
    icon: '🔫',
    price: 150,
    maxPerRound: 2,
    needsTarget: 'RIVAL_LIVING',
    description: 'เลือกแก๊งคู่แข่งที่ยังมีชีวิต -> ยิงหักหัวใจทันที -1 ดวง!',
  },
  {
    id: 'MIRROR_SHIELD',
    name: 'โล่กระจกสะท้อน',
    icon: '🪞',
    price: 150,
    maxPerRound: 1,
    description: 'กันมือปืน/คำสาปในรอบนี้ 1 ครั้ง พร้อมสะท้อนกลับใส่คนส่ง! (กันโซ่ตรวนไม่ได้)',
  },
  {
    id: 'HELL_CHAINS',
    name: 'โซ่ตรวนลากลงนรกยกแก๊ง',
    icon: '⛓️',
    price: 200,
    maxPerRound: 1,
    maxPerGame: 2,
    description: 'ลากทุกแก๊งที่รอดอยู่โซนปลอดภัยลงมาลานประหารพร้อมกันทั้งหมด!',
  },
];

export const CURSE_CATALOG: Record<LastManCurseId, { name: string; icon: string; desc: string }> = {
  BLIND_GM: {
    name: 'Sub-GM ตาบอด',
    icon: '🙈',
    desc: 'Sub-GM ต้องหันหลังให้จอมือถือและจอใหญ่ ลูกแก๊งต้องตะโกนอ่านโจทย์และสั่งซ้าย-ขวาให้กดแทน',
  },
  MUTE_TEAM: {
    name: 'ใบ้กินทั้งแก๊ง',
    icon: '🤐',
    desc: 'ห้ามคนในแก๊งพูดออกเสียงแม้แต่คำเดียวตลอดมินิเกม ใช้ได้แค่ภาษามือ (หลุดพูด -1 ❤️)',
  },
  FOREHEAD_PHONE: {
    name: 'มือถือแปะหน้าผาก',
    icon: '📱',
    desc: 'Sub-GM เอามือถือแปะหน้าผากหันจอออกหาลูกแก๊ง ห้ามมองเอง ให้ลูกแก๊งจับนิ้วจิ้มคำตอบ',
  },
  PA_THONG_KO: {
    name: 'ตัวติดกันเป็นปาท่องโก๋',
    icon: '🔗',
    desc: 'สมาชิกทุกคนในแก๊ง (รวม Sub-GM) ต้องคล้องแขนต่อเป็นแถวเดียวกันห้ามหลุดจนจบมินิเกม',
  },
  FREEZE_STATUE: {
    name: 'หุ่นขี้ผึ้งต้องสาป (Freeze!)',
    icon: '🗿',
    desc: 'เมื่อ Admin กดเสียงเตือน "KRAMPUS มองอยู่!" ทุกคนต้องหยุดนิ่งเป็นรูปปั้น 3 วิ (ขยับ -1 ❤️)',
  },
};

export const DEFAULT_LAST_MAN_PART1_QUESTIONS: LastManPart1Question[] = [
  {
    id: 'p1-150',
    questionText: 'ก่อนจะชื่อ “หมูเด้ง” อีกสองชื่อที่สวนสัตว์เปิดเขาเขียวให้โหวตคือคู่ไหน?',
    choices: [
      { key: 'A', label: 'หมูแดง กับ หมูกรอบ' },
      { key: 'B', label: 'หมูสับ กับ หมูยอ' },
      { key: 'C', label: 'หมูแดง กับ หมูสับ' },
      { key: 'D', label: 'หมูยอ กับ หมูกรอบ' },
    ],
    correctKey: 'C',
  },
  {
    id: 'p1-154',
    questionText: 'สถานการณ์: แฟนทักแชทมาหาตอนเย็น แต่ลืมเปลี่ยนภาษา ข้อความที่เด้งขึ้นมาคือ: ";yooUjg]bdedkofbdsojvpot gfbp;4b\'sjv\'c]h;mydwx[vd" แฟนพิมพ์ข้อความว่าอะไร?',
    choices: [
      { key: 'A', label: 'วันนี้เลิกงานดึกหน่อยนะ เดี๋ยวถึงห้องแล้วโทรไปบอก' },
      { key: 'B', label: 'วันนี้เลิกงานดึกหน่อยนะ เดี๋ยวถึงห้องแล้วทักไปบอก' },
      { key: 'C', label: 'วันนี้เลิกงานดึกหน่อยนะ เดี๋ยวถึงบ้านแล้วทักไปบอก' },
      { key: 'D', label: 'วันนี้เลิกงานช้าหน่อยนะ เดี๋ยวถึงห้องแล้วทักไปบอก' },
    ],
    correctKey: 'B',
  },
  {
    id: 'p1-163',
    questionText: 'ถ้าย้อนเวลาไปซื้อของที่ 7-Eleven สาขาแรกของประเทศไทย ต้องบอกแท็กซี่ไปย่านไหน?',
    choices: [
      { key: 'A', label: 'พัฒน์พงษ์' },
      { key: 'B', label: 'สยามสแควร์' },
      { key: 'C', label: 'ประตูน้ำ' },
      { key: 'D', label: 'เยาวราช' },
    ],
    correctKey: 'A',
  },
  {
    id: 'p1-164',
    questionText: 'เจฟ ซาเตอร์ ตั้งชื่อภาษาอังกฤษของเพลง “ซ่อน(ไม่)หา” ว่าอะไร?',
    choices: [
      { key: 'A', label: 'Hide' },
      { key: 'B', label: 'Fade' },
      { key: 'C', label: 'Lost' },
      { key: 'D', label: 'Ghost' },
    ],
    correctKey: 'D',
  },
  {
    id: 'p1-176',
    questionText: 'ในโอลิมปิกปารีส 2024 กีฬาอะไรทำเหรียญให้ไทยมากที่สุด เมื่อนับรวมทุกสี?',
    choices: [
      { key: 'A', label: 'ยกน้ำหนัก' },
      { key: 'B', label: 'เทควันโด' },
      { key: 'C', label: 'แบดมินตัน' },
      { key: 'D', label: 'มวยสากล' },
    ],
    correctKey: 'A',
  },
];

function makePart2Question(
  id: string,
  questionText: string,
  clueText: string,
  items: [
    [string, boolean],
    [string, boolean],
    [string, boolean]
  ],
  durationSeconds = 90
): LastManPart2Question {
  const keys: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
  const firstTrueIdx = items.findIndex(([, isMatch]) => isMatch);
  return {
    id,
    clueText,
    questionText,
    choices: items.map(([label], idx) => ({ key: keys[idx], label })),
    statements: items.map(([text, isMatch], index) => ({
      index: index as 0 | 1 | 2,
      text,
      isMatch,
      isTrue: isMatch,
    })),
    correctKey: firstTrueIdx >= 0 ? keys[firstTrueIdx] : 'A',
    durationSeconds,
  };
}

/**
 * 25 ready-to-use Game 4 Part 2 questions imported from Master Sheet (`Slide7 - รวมคำถาม`).
 * Balanced across all 4 true-count buckets:
 *   - 0 true: 6 questions
 *   - 1 true: 5 questions
 *   - 2 true: 8 questions
 *   - 3 true: 6 questions
 */
export const DEFAULT_LAST_MAN_PART2_QUESTIONS: LastManPart2Question[] = [
  // Bucket 2 (index 0: [T, T, F])
  makePart2Question(
    'p2-143',
    'หนึ่งใน "นิวรณ์ 5" (Five Hindrances)',
    'ธรรมะที่เป็นเครื่องกั้นจิตใจไม่ให้บรรลุความดี ลองแปลคำศัพท์ภาษาอังกฤษดู!',
    [
      ['กามฉันทะ', true],
      ['ถีนมิทธะ', true],
      ['ความเย่อหยิ่งมืดบอด', false],
    ]
  ),
  // Bucket 2 (index 1: [T, F, T])
  makePart2Question(
    'p2-186',
    'เกาะไหนอยู่ฝั่งอ่าวไทย?',
    'แยกให้ออกระหว่างฝั่งอ่าวไทยกับฝั่งทะเลอันดามัน',
    [
      ['เกาะช้าง จ.ตราด', true],
      ['เกาะหลีเป๊ะ', false],
      ['เกาะเต่า จ.สุราษฎร์ธานี', true],
    ]
  ),
  // Bucket 0 (6 questions)
  makePart2Question(
    'p2-135',
    'หนึ่งใน "พรหมวิหาร 4" (Four Sublime States)',
    'ระวังสับสนกับหลักธรรมข้ออื่น! ลองแปลความหมายภาษาอังกฤษเป็นไทยทีละคำ',
    [
      ['Gratitude', false],
      ['Humility', false],
      ['Forgiveness', false],
    ]
  ),
  makePart2Question(
    'p2-136',
    'นักเตะที่เคยได้รางวัล "บัลลงดอร์" (Ballon d\'Or)',
    'ทุกคนล้วนเป็นซูเปอร์สตาร์ระดับโลก แต่เคยไปถึงบัลลงดอร์จริงๆ หรือไม่?',
    [
      ['Thierry Henry', false],
      ['Andrés Iniesta', false],
      ['Neymar', false],
    ]
  ),
  makePart2Question(
    'p2-137',
    'หนังที่ชนะรางวัล Oscar สาขา "ภาพยนตร์ยอดเยี่ยม" (Best Picture)',
    'หนังดังระดับตำนานและขวัญใจมหาชน แต่บางเรื่องอาจชวดรางวัลใหญ่!',
    [
      ['The Shawshank Redemption', false],
      ['Inception', false],
      ['La La Land', false],
    ]
  ),
  makePart2Question(
    'p2-138',
    'ตัวละครการ์ตูนที่มี "นิ้วมือครบ 5 นิ้ว" ต่อข้าง',
    'นึกภาพมือของตัวละครการ์ตูนคลาสสิกเหล่านี้ให้ดี นับนิ้วครบ 5 นิ้วจริงหรือเปล่า?',
    [
      ['มิกกี้ เมาส์', false],
      ['สพันจ์บ็อบ', false],
      ['โฮเมอร์ ซิมป์สัน', false],
    ]
  ),
  makePart2Question(
    'p2-193',
    'จังหวัดไหนมีชายฝั่งติดอ่าวไทยหรือทะเลอันดามัน?',
    'ระวังทะเลสาบกับจังหวัดภาคใต้ตอนในที่ไม่มีชายฝั่งทะเล',
    [
      ['พัทลุง', false],
      ['ยะลา', false],
      ['นครนายก', false],
    ]
  ),
  makePart2Question(
    'p2-197',
    'เพื่อนพิมพ์หน้าปกรายงานมาให้ตรวจ ชื่อมหาวิทยาลัยข้อไหนถูกต้องตามชื่อทางการทุกตัวอักษร?',
    'เพ่งดูตัวสะกดและการเรียงคำให้ละเอียดทุกตัวอักษร',
    [
      ['มหาวิทยาลัยจุฬาลงกรณ์', false],
      ['มหาวิทยาลัยศรีนครินทร์วิโรฒ', false],
      ['มหาวิทยาลัยธรรมศาตร์', false],
    ]
  ),
  // Bucket 1 (5 questions)
  makePart2Question(
    'p2-139',
    'หนังที่ "Keanu Reeves" แสดง',
    'แนวแอ็กชัน-ไซไฟ-แฟนตาซียุค 2000s ที่พระเอกใส่สูท/โค้ทเท่ๆ เหมือนกัน!',
    [
      ['Constantine', true],
      ['Equilibrium', false],
      ['Max Payne', false],
    ]
  ),
  makePart2Question(
    'p2-141',
    'เจ้าหญิงดิสนีย์ "อย่างเป็นทางการ" (Official Princess Lineup)',
    'ระวังกับดัก! ไม่ใช่เจ้าหญิงดิสนีย์ทุกคนที่จะอยู่ในทำเนียบ Official Lineup',
    [
      ['Mulan', true],
      ['Elsa', false],
      ['Anna', false],
    ]
  ),
  makePart2Question(
    'p2-183',
    'มองตรงมาที่จอ ห้ามก้ม! บนคีย์บอร์ดอังกฤษ QWERTY ปกติ ปุ่มคู่ไหนอยู่ติดกันในแถวเดียวกัน?',
    'ลองไล่นิ้วในหัวตามแถว QWERTY / ASDF / ZXCV',
    [
      ['R กับ Y', false],
      ['J กับ L', false],
      ['N กับ M', true],
    ]
  ),
  makePart2Question(
    'p2-204',
    'ตุ๊กตา "Labubu" ของแท้ มีฟันแหลมเรียงกันกี่ซี่?',
    'สายอาร์ตทอยลองนับฟันเจ้าปีศาจตัวจ้อยในหัวดูสิ',
    [
      ['7 ซี่', false],
      ['8 ซี่', false],
      ['9 ซี่', true],
    ]
  ),
  makePart2Question(
    'p2-206',
    'ภาพยนตร์เรื่องใดสร้างในนามค่าย "GDH" (นับหลังเปลี่ยนชื่อจาก GTH)?',
    'ระวังหนังฮิตยุค GTH กับหนังที่สร้างหลังเปลี่ยนชื่อเป็น GDH 559!',
    [
      ['พี่มาก..พระโขนง', false],
      ['ไอฟาย..แต๊งกิ้ว..เลิฟยู้', false],
      ['ฉลาดเกมส์โกง', true],
    ]
  ),
  // Remaining Bucket 2 (6 questions)
  makePart2Question(
    'p2-145',
    'กีฬาที่มีแข่งชิงเหรียญใน "โอลิมปิกฤดูร้อน 2024" (ปารีส)',
    'โอลิมปิกปารีส 2024 มีบรรจุกีฬายอดฮิตยุคใหม่ แต่มีหนึ่งอย่างที่ไม่มีแข่ง!',
    [
      ['เบรกแดนซ์ (Breaking)', true],
      ['ปีนหน้าผาจำลอง (Sport Climbing)', true],
      ['ฟุตซอล (Futsal)', false],
    ]
  ),
  makePart2Question(
    'p2-182',
    'เพลงไหนในหนัง KPop Demon Hunters เป็นเพลงของวง Saja Boys?',
    'แยกเพลงของบอยแบนด์ปีศาจออกจากฝั่งเกิร์ลกรุ๊ปให้ถูก',
    [
      ['Soda Pop', true],
      ['Your Idol', true],
      ['Golden', false],
    ]
  ),
  makePart2Question(
    'p2-199',
    'ปุ่ม Shift พังทั้งสองข้าง! ใช้แป้นไทยเกษมณีบนคอม พิมพ์ชื่อจังหวัดไหนได้ครบโดยไม่กด Shift?',
    'เช็กพยัญชนะ สระ และวรรณยุกต์ว่าตัวไหนต้องยกแคร่',
    [
      ['ภูเก็ต', false],
      ['เลย', true],
      ['ชลบุรี', true],
    ]
  ),
  makePart2Question(
    'p2-200',
    'ประเทศใดมีพรมแดนทางบกติดกับประเทศอื่นมากที่สุดในโลก?',
    'มหาอำนาจพื้นที่กว้างใหญ่ที่มีพรมแดนติด 14 ประเทศเท่ากัน',
    [
      ['จีน', true],
      ['รัสเซีย', true],
      ['บราซิล', false],
    ]
  ),
  makePart2Question(
    'p2-201',
    'บุคคลใดเคยได้รับรางวัลโนเบลใน 2 สาขาที่ต่างกัน?',
    'ต้อง 2 ครั้ง และ "คนละสาขา" ด้วยนะ',
    [
      ['มารี กูรี', true],
      ['ไลนัส พอลิง', true],
      ['จอห์น บาร์ดีน', false],
    ]
  ),
  makePart2Question(
    'p2-203',
    'แชมป์รายการใดที่แมนยู "ไม่เคยได้สัมผัสเลย" นับตั้งแต่ปี 2014 เป็นต้นมา?',
    'เช็กถ้วยแชมป์ยุคหลังเซอร์อเล็กซ์ตั้งแต่ปี 2014',
    [
      ['พรีเมียร์ลีก (Premier League)', true],
      ['ยูฟ่า แชมเปียนส์ลีก (UCL)', true],
      ['ยูฟ่า ยูโรปา ลีก (Europa League)', false],
    ]
  ),
  // Bucket 3 (6 questions)
  makePart2Question(
    'p2-146',
    'นักฟุตบอลอาชีพที่มีตัวตนอยู่จริง',
    'ชื่อแต่ละคนฟังดูเหมือนตัวละครสมมติหรือมุกตลก แต่มีตัวตนจริงกี่คนกันแน่?',
    [
      ['Creedence Clearwater Couto', true],
      ['Yaya Banana', true],
      ['Marvelous Nakamba', true],
    ]
  ),
  makePart2Question(
    'p2-147',
    'แบรนด์ที่เป็นเจ้าของเดียวกันกับ "Louis Vuitton" (เครือ LVMH)',
    'อาณาจักรแบรนด์หรูและบิวตี้ระดับโลก เช็กให้ดีว่าแบรนด์ไหนอยู่ในเครือ LVMH บ้าง',
    [
      ['Dior', true],
      ['Tiffany & Co.', true],
      ['Sephora', true],
    ]
  ),
  makePart2Question(
    'p2-190',
    'ถ้าเพื่อนบอกว่าเลี้ยงแมวโคราช คนในกลุ่มจะเรียกแมวพันธุ์นี้ด้วยชื่อไหนได้อีก?',
    'ชื่อเรียกโบราณของแมวมงคลสีเทาเงินแห่งเมืองย่าโม',
    [
      ['แมวสีสวาด', true],
      ['แมวมาเลศ', true],
      ['แมวดอกเลา', true],
    ]
  ),
  makePart2Question(
    'p2-198',
    'ในคำอธิบาย “ต้มยำกุ้ง” ของยูเนสโก มีการเอ่ยชื่อวัตถุดิบไหนไว้โดยตรงบ้าง?',
    'มรดกภูมิปัญญาทางวัฒนธรรมของไทยในทะเบียน UNESCO',
    [
      ['ข่า', true],
      ['ใบมะกรูด', true],
      ['หอมแดง', true],
    ]
  ),
  makePart2Question(
    'p2-202',
    'สำนวน/สุภาษิตไทยข้อใดต่อไปนี้ เขียนได้ถูกต้องตามพจนานุกรมฉบับราชบัณฑิตฯ',
    'เพ่งดูคำสะกดทุกพยางค์ให้ชัวร์ก่อนตัดสินใจ!',
    [
      ['กงเกวียนกำเกวียน', true],
      ['ผัดวันประกันพรุ่ง', true],
      ['จับแพะชนแกะ', true],
    ]
  ),
  makePart2Question(
    'p2-205',
    'ประเทศใดไม่มีแม่น้ำหรือลำธาร "ตามธรรมชาติ" ที่มีน้ำไหลบนผิวดินตลอดทั้งปี แม้แต่สายเดียว?',
    'กลุ่มประเทศทะเลทรายแถบคาบสมุทรอาหรับ',
    [
      ['กาตาร์', true],
      ['คูเวต', true],
      ['ซาอุดิอาระเบีย', true],
    ]
  ),
];

export function createDefaultLastManRoundStock(): Record<LastManShopItemId, number> {
  return {
    CURSE_BOX: 2,
    SNIPER_SHOT: 2,
    MIRROR_SHIELD: 1,
    HELL_CHAINS: 1,
    EXECUTIONER_BRIBE: 1,
    REVIVE_POTION: 1,
    JETPACK: 2,
  };
}

export function createInitialLastManState(teams: Record<TeamId, Team>): LastManStandingState {
  const teamStates = {} as Record<TeamId, LastManTeamState>;
  TEAM_ORDER.forEach((tid) => {
    const cursed = Boolean(teams?.[tid]?.toyFactoryCurse);
    const startingHearts = cursed ? 2 : 3;
    teamStates[tid] = {
      hearts: startingHearts,
      isGhost: false,
      inKillingFloor: false,
      mirrorShield: false,
      activeCurse: null,
      jetpacks: 0,
      step: 0,
      isDarkFogged: false,
    };
  });
  return {
    phase: 'KRAMPUS_TWIST',
    part1Round: 1,
    part2QuestionIndex: 0,
    krampusStep: 0,
    winnerTeamId: null,
    miseryPullTeamId: null,
    miseryEndsAt: null,
    activeMinigame: null,
    lastMinigame: null,
    roundStock: createDefaultLastManRoundStock(),
    gameStock: {
      HELL_CHAINS: 2,
      JETPACK: 2,
    },
    killFeed: [],
    poisonedChalices: [],
    chalicePicks: {},
    splitStealPicks: {},
    dareVotes: {},
    krampusDiceRoll: null,
    teamDiceRolls: {},
    greedTaxReport: [],
    teamStates,
  };
}

export const INITIAL_GAME_STATE: KrampusGameState = {
  version: 1,
  stateVersion: 1,
  updatedAt: Date.now(),
  serverTimestamp: Date.now(),
  roomCode: 'KRAMPUS',
  roomLocked: false,
  soundEnabled: true,
  bgmEnabled: true,
  displayMode: 'projector',
  displayZoom: 'auto',
  gameMode: 'live',
  isProfileLocked: false,
  storySlideIndex: null,
  defaultRosters: DEFAULT_TEAM_ROSTERS,
  showLeaderboardOverlay: false,
  showQrOverlay: false,
  krampusAlertMessage: null,
  teams: INITIAL_TEAMS,
  round: {
    ...createRoundFromPreset(DEFAULT_PRESETS[0]),
    gameStage: 'LOBBY',
    title: 'THE KRAMPUS EVE - มหากาพย์การเอาชีวิตรอดในคืนคริสต์มาสอีฟ',
    subtitle: 'รอ Sub-GM ประจำแก๊งลงทะเบียนเข้าสู่คฤหาสน์ครามปุส...',
  },
  submissions: {},
  buzzerQueue: [],
  transactions: [],
  presets: DEFAULT_PRESETS,
  toyFactoryDatasets: DEFAULT_TOY_FACTORY_DATASETS,
  lastManPart1Questions: DEFAULT_LAST_MAN_PART1_QUESTIONS,
  lastManPart2Questions: DEFAULT_LAST_MAN_PART2_QUESTIONS,
};
