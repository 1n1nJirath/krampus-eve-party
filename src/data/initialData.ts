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

export function scoreChronoTeam(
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
      return { diff, delta: 1000, label: '🎯 ตรงเป๊ะ! แจ็กพอต +1,000 ฿', netTraps: 0 };
    }
    if (diff <= 2) {
      return { diff, delta: 400, label: `✨ ห่าง ${diff} ปี (+400 ฿)`, netTraps: 0 };
    }
    const penalty = Math.min(1000, diff * 100);
    return {
      diff,
      delta: -penalty,
      label: `💥 ห่าง ${diff} ปี (-${penalty.toLocaleString()} ฿)`,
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
        ? `🔥 TRAP BREAKER x2! ตรงเป๊ะ (+1,200 ฿)`
        : '🎯 ตรงเป๊ะ! (+600 ฿)',
      netTraps,
    };
  }
  if (diff === 1) {
    const reward = 300 * mult;
    return {
      diff,
      delta: reward,
      label: hasTrapBonus
        ? `⚡ TRAP BREAKER x2! ห่าง ±1 ปี (+600 ฿)`
        : `✨ ห่าง ±1 ปี (+300 ฿)`,
      netTraps,
    };
  }
  if (diff === 2) {
    return {
      diff,
      delta: 0,
      label: `🛡️ ห่าง ±2 ปี (0 ฿)`,
      netTraps,
    };
  }
  const basePenalty = Math.min(600, diff * 100);
  const penalty = basePenalty * penaltyMult;
  return {
    diff,
    delta: -penalty,
    label: isDoubleBlood
      ? `🩸 DOUBLE BLOOD x2! ห่าง ${diff} ปี (-${penalty.toLocaleString()} ฿)`
      : `💥 ห่าง ${diff} ปี (-${penalty.toLocaleString()} ฿)`,
    netTraps,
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

export const DEFAULT_TEAM_ROSTERS: Record<TeamId, string[]> = {
  team1: ['สมาชิก 1.1', 'สมาชิก 1.2', 'สมาชิก 1.3', 'สมาชิก 1.4', 'สมาชิก 1.5', 'สมาชิก 1.6'],
  team2: ['สมาชิก 2.1', 'สมาชิก 2.2', 'สมาชิก 2.3', 'สมาชิก 2.4', 'สมาชิก 2.5', 'สมาชิก 2.6'],
  team3: ['สมาชิก 3.1', 'สมาชิก 3.2', 'สมาชิก 3.3', 'สมาชิก 3.4', 'สมาชิก 3.5', 'สมาชิก 3.6'],
  team4: ['สมาชิก 4.1', 'สมาชิก 4.2', 'สมาชิก 4.3', 'สมาชิก 4.4', 'สมาชิก 4.5', 'สมาชิก 4.6'],
};

export const INITIAL_TEAMS: Record<TeamId, Team> = {
  team1: {
    id: 'team1',
    number: 1,
    name: 'House Crimson (อัศวินโล่ชาด)',
    motto: 'เกราะศักดิ์สิทธิ์พิชิตเงามืด',
    color: '#ef4444', // Crimson Red
    icon: '🛡️',
    coins: 1000,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team1],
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
    coins: 1000,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team2],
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
    coins: 1000,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team3],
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
    coins: 1000,
    shields: 3,
    candles: 3,
    roster: [...DEFAULT_TEAM_ROSTERS.team4],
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
    title: 'ห้อง 1 · โถงประตู 12 บาน · ข้อที่ 1 (เป้าหมาย #1–#5)',
    subtitle: 'วนคิวต่อเนื่อง Team 1 ➔ 2 ➔ 3 ➔ 4 (สูงสุด 8 เทิร์น) — หาประตูเป้าหมาย #1–#5 (+200 ฿, +1 🔥) · พลาด -1 🔥',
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
    durationSeconds: 25,
  },
  {
    id: 'pm-2',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB2_SNAKE_DRAFT',
    title: 'ห้อง 1 · โถงประตู 12 บาน · ข้อที่ 2 (เป้าหมาย #3–#7)',
    subtitle: 'วนคิวต่อเนื่องจากข้อ 1 (สูงสุด 8 เทิร์น) — หาประตูเป้าหมาย #3–#7 (+200 ฿, +1 🔥) · ระวัง #1–#2 และ #8–#12 คือกับดัก!',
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
    durationSeconds: 25,
  },
  {
    id: 'pm-3',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB3_POLARITY',
    title: 'ห้อง 1 · โถงประตู 12 บาน · ข้อที่ 3 (Final #12 ➔ #1)',
    subtitle: 'วนคิวต่อเนื่องจากข้อ 2 — เปิดประตูออนไลน์เรียงจากอันดับน้อยสุดไปมากสุด (#12 ➔ #1) · ผิดลำดับประตูปิดกลับและเสีย -1 🔥',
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
    durationSeconds: 25,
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
    yearMin: 1960,
    yearMax: 2026,
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 1/3 • ทายปีเปิดตัว)',
    subtitle: 'ตรงเป๊ะ +600 ฿ | ห่าง ±1 ปี +300 ฿ | ห่าง ±2 ปี 0 ฿ | อื่นๆ -100 ฿/ปี (สูงสุด 600 ฿)',
    questionText: 'iPhone รุ่นแรกของโลก ถูกเปิดตัวโดย Steve Jobs บนเวที Macworld ในปี ค.ศ. ใด?',
    targetYear: 2007,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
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
    yearMax: 60,
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 2/3 • ความต่างจำนวนปี)',
    subtitle: 'ทายความต่างจำนวนปี (0–60 ปี) • ตรงเป๊ะ +600 ฿ | ห่าง ±1 ปี +300 ฿ | ห่าง ±2 ปี 0 ฿ | อื่นๆ -100 ฿/ปี',
    questionText: 'การเปิดตัว "iPhone รุ่นแรกของโลก" กับ "iPad รุ่นแรกของโลก" เปิดตัวห่างกันกี่ปี?',
    targetYear: 3,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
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
    yearMax: 80,
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 3/3 • สถิติยอดขาย)',
    subtitle: 'ตอบเป็นหลักร้อยล้านเครื่อง (0–80 ร้อยล้านเครื่อง) • ตรงเป๊ะ +600 ฿ | ห่าง ±1 +300 ฿ | ห่าง ±2 0 ฿',
    questionText: 'นับตั้งแต่รุ่นแรกจนถึงเดือน ธ.ค. 2569 (2026) iPhone ทำยอดขายสะสมทั่วโลกรวมกันประมาณ "กี่ร้อยล้านเครื่อง"?',
    targetYear: 30,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'tj-4',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'BE',
    answerType: 'year',
    unitLabel: '',
    yearMin: 2500,
    yearMax: 2569,
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 1/3 • ทายปีเปิดตัว)',
    subtitle: 'วางกับดักเวลา (1 ลูก=คู่/คี่, 2 ลูก=ทีละ 5, 3+ ลูก=ทีละ 10) • ฝ่ากับดักสำเร็จรับ x2!',
    questionText: 'ห้าง "สยามพารากอน (Siam Paragon)" เปิดให้บริการอย่างเป็นทางการในปี พ.ศ. ใด?',
    targetYear: 2548,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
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
    yearMax: 60,
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 2/3 • ความต่างจำนวนปี)',
    subtitle: 'ทายความต่างจำนวนปี (0–60 ปี) • ฝ่ากับดักสำเร็จรับโบนัส Trap Breaker x2!',
    questionText: 'การเปิดให้บริการวันแรกของ "รถไฟฟ้า BTS สายแรก" กับ การเปิดห้าง "สยามพารากอน" ห่างกันกี่ปี?',
    targetYear: 6,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'tj-6',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'AD',
    answerType: 'quantity',
    unitLabel: 'สถานี',
    yearMin: 20,
    yearMax: 100,
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 3/3 • สถิติจำนวนสถานี)',
    subtitle: 'ทายจำนวนสถานี (20–100 สถานี) • ฝ่ากับดักสำเร็จรับโบนัส Trap Breaker x2!',
    questionText: 'รถไฟฟ้า BTS สายสีเขียวในปัจจุบัน (รวมสายสุขุมวิท + สายสีลม) มีสถานีที่เปิดให้บริการทั้งหมดกี่สถานี?',
    targetYear: 60,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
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
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.3 (ข้อ 1/3 • ทายปีเปิดตัว)',
    subtitle: 'เก้าอี้หน้ากระดาน + แย่งกดปี Realtime (ตรงเป๊ะ +1,000 ฿ / ห่าง ≤2 ปี +400 ฿)',
    questionText: 'เพลง "All I Want for Christmas Is You" ของ Mariah Carey เปิดตัวครั้งแรกในปี ค.ศ. ใด?',
    targetYear: 1994,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 60,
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
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.3 (ข้อ 2/3 • ความต่างจำนวนปี)',
    subtitle: 'เก้าอี้หน้ากระดาน + แย่งกดตัวเลข Realtime ช่วง 0–9 ปี (ตรงเป๊ะ +1,000 ฿ / ห่าง ≤2 ปี +400 ฿)',
    questionText: 'ปีที่ปล่อยเพลงไวรัล "Gangnam Style - PSY" กับ ปีที่ก่อตั้ง "กังนัมคลินิก (Gangnam Clinic)" ในไทย ห่างกันกี่ปี?',
    targetYear: 2,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 60,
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
    title: 'THE CHRONO CRUSH • ด่านย่อย 2.3 (ข้อ 3/3 • สถิติจำนวนสาขา)',
    subtitle: 'เก้าอี้หน้ากระดาน + แย่งกดจำนวนสาขา Realtime ช่วง 38–47 สาขา (ตรงเป๊ะ +1,000 ฿ / ห่าง ≤2 สาขา +400 ฿)',
    questionText: 'ปัจจุบัน "กังนัมคลินิก (Gangnam Clinic)" มีสาขาเปิดให้บริการทั่วประเทศไทยทั้งหมดกี่สาขา?',
    targetYear: 44,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 60,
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
    subtitle: 'ทีมที่ไม่ได้ลงสนาม: ลงเงินเดิมพันและทายว่าทีมในสนามจะเรียงลำดับ "สำเร็จ (PASS)" หรือ "ล้มเหลว (FAIL)"!',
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
    subtitle: 'เตรียมนิ้วให้พร้อม! ทีมที่กดกระดิ่งได้เร็วที่สุดระดับมิลลิวินาทีจะได้สิทธิ์เลือกโจทย์หรือขโมยเหรียญ!',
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
    subtitle: 'เลือกเลขลับ 1 ถึง 10! ทีมที่เลือก "เลขน้อยที่สุดโดยไม่ซ้ำกับทีมอื่นเลย" จะชนะรางวัลใหญ่ ถ้าเลือกเลขชนกัน = โดนลงทัณฑ์!',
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
    subtitle: 'กรอกจำนวนเหรียญศักดิ์สิทธิ์ที่ยอมจ่ายเป็นส่วยลับ! ทีมที่จ่ายสูงสุดจะได้สิทธิ์รอดตายและยึดส่วยของทีมที่จ่ายน้อยสุด!',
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
    description: 'เลือกทีมบนลานประหาร -> สุ่มแปะ 1 ใน 5 คำสาปหน้างานทันที!',
  },
  {
    id: 'SNIPER_SHOT',
    name: 'มือปืนยิงตัดขา',
    icon: '🔫',
    price: 150,
    maxPerRound: 2,
    needsTarget: 'RIVAL_LIVING',
    description: 'เลือกทีมคู่แข่งที่ยังมีชีวิต -> ยิงหักหัวใจทันที -1 ดวง!',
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
    description: 'ลากทุกทีมที่รอดอยู่โซนปลอดภัยลงมาลานประหารพร้อมกันทั้งหมด!',
  },
];

export const CURSE_CATALOG: Record<LastManCurseId, { name: string; icon: string; desc: string }> = {
  BLIND_GM: {
    name: 'Sub-GM ตาบอด',
    icon: '🙈',
    desc: 'Sub-GM ต้องหันหลังให้จอมือถือและจอใหญ่ ลูกทีมต้องตะโกนอ่านโจทย์และสั่งซ้าย-ขวาให้กดแทน',
  },
  MUTE_TEAM: {
    name: 'ใบ้กินทั้งกลุ่ม',
    icon: '🤐',
    desc: 'ห้ามคนในทีมพูดออกเสียงแม้แต่คำเดียวตลอดมินิเกม ใช้ได้แค่ภาษามือ (หลุดพูด -1 ❤️)',
  },
  FOREHEAD_PHONE: {
    name: 'มือถือแปะหน้าผาก',
    icon: '📱',
    desc: 'Sub-GM เอามือถือแปะหน้าผากหันจอออกหาลูกทีม ห้ามมองเอง ให้ลูกทีมจับนิ้วจิ้มคำตอบ',
  },
  PA_THONG_KO: {
    name: 'ตัวติดกันเป็นปาท่องโก๋',
    icon: '🔗',
    desc: 'สมาชิกทุกคนในทีม (รวม Sub-GM) ต้องคล้องแขนต่อเป็นแถวเดียวกันห้ามหลุดจนจบมินิเกม',
  },
  FREEZE_STATUE: {
    name: 'หุ่นขี้ผึ้งต้องสาป (Freeze!)',
    icon: '🗿',
    desc: 'เมื่อ Admin กดเสียงเตือน "KRAMPUS มองอยู่!" ทุกคนต้องหยุดนิ่งเป็นรูปปั้น 3 วิ (ขยับ -1 ❤️)',
  },
};

export const DEFAULT_LAST_MAN_PART1_QUESTIONS: LastManPart1Question[] = [
  {
    id: 'lms-p1-1',
    questionText: 'ในตำนานยุโรป Krampus มักออกล่าเด็กดื้อในคืนวันที่เท่าไหร่ของเดือนธันวาคม?',
    choices: [
      { key: 'A', label: '5 ธันวาคม (Krampusnacht)' },
      { key: 'B', label: '24 ธันวาคม (Christmas Eve)' },
      { key: 'C', label: '31 ธันวาคม (New Year Eve)' },
      { key: 'D', label: '13 ธันวาคม (St. Lucia Day)' },
    ],
    correctKey: 'A',
  },
  {
    id: 'lms-p1-2',
    questionText: 'กวางเรนเดียร์ของซานตาคลอสตัวไหนที่มีจมูกสีแดงเรืองแสงเป็นผู้นำขบวน?',
    choices: [
      { key: 'A', label: 'Dasher (แดชเชอร์)' },
      { key: 'B', label: 'Rudolph (รูดอล์ฟ)' },
      { key: 'C', label: 'Blitzen (บลิตเซน)' },
      { key: 'D', label: 'Comet (โคเมต)' },
    ],
    correctKey: 'B',
  },
  {
    id: 'lms-p1-3',
    questionText: 'สีประจำชุดของซานตาคลอสในยุคดั้งเดิมก่อนโฆษณา Coca-Cola มักเป็นสีอะไร?',
    choices: [
      { key: 'A', label: 'สีดำล้วน' },
      { key: 'B', label: 'สีทองและม่วง' },
      { key: 'C', label: 'สีเขียวหรือน้ำตาล' },
      { key: 'D', label: 'สีฟ้าขาว' },
    ],
    correctKey: 'C',
  },
  {
    id: 'lms-p1-4',
    questionText: 'ตามตำนานของ Krampus สิ่งที่มันพกติดตัวไว้ฟาดเด็กดื้อและจับใส่กระสอบคืออะไร?',
    choices: [
      { key: 'A', label: 'กิ่งไม้เบิร์ชและโซ่ตรวน' },
      { key: 'B', label: 'ไม้เท้าแคนดี้เคนยักษ์' },
      { key: 'C', label: 'ถุงเท้ายาวสีแดง' },
      { key: 'D', label: 'กระดิ่งทองคำ' },
    ],
    correctKey: 'A',
  },
  {
    id: 'lms-p1-5',
    questionText: 'ในตำนานคริสต์มาสยุโรป เด็กดื้อที่ไม่เชื่อฟังจะได้รับอะไรในถุงเท้าแทนของขวัญ?',
    choices: [
      { key: 'A', label: 'ช็อกโกแลตเหรียญทอง' },
      { key: 'B', label: 'ก้อนถ่านหินสีดำ' },
      { key: 'C', label: 'ขนมปังขิงรูปคน' },
      { key: 'D', label: 'ลูกกวาดเปปเปอร์มินต์' },
    ],
    correctKey: 'B',
  },
];

export const DEFAULT_LAST_MAN_PART2_QUESTIONS: LastManPart2Question[] = [
  {
    id: 'lms-p2-1',
    clueText: 'พระเอกชุดเกราะแดงทองที่เพิ่งคว้าออสการ์จากหนังนักฟิสิกส์',
    questionText: 'ภาพยนตร์ที่ "โรเบิร์ต ดาวนีย์ จูเนียร์" ร่วมแสดง',
    choices: [
      { key: 'A', label: 'Iron Man' },
      { key: 'B', label: 'Oppenheimer' },
      { key: 'C', label: 'The Dark Knight' },
    ],
    statements: [
      { index: 0, text: 'Iron Man', isMatch: true, isTrue: true },
      { index: 1, text: 'Oppenheimer', isMatch: true, isTrue: true },
      { index: 2, text: 'The Dark Knight', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-2',
    clueText: 'วงร็อกขวัญใจมหาชน เจ้าของคอนเสิร์ตใหญ่ราชมังฯ',
    questionText: 'เพลงของวง "Bodyslam"',
    choices: [
      { key: 'A', label: 'แสงสุดท้าย' },
      { key: 'B', label: 'คุกเข่า' },
      { key: 'C', label: 'เรือเล็กควรออกจากฝั่ง' },
    ],
    statements: [
      { index: 0, text: 'แสงสุดท้าย', isMatch: true, isTrue: true },
      { index: 1, text: 'คุกเข่า', isMatch: false, isTrue: false },
      { index: 2, text: 'เรือเล็กควรออกจากฝั่ง', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-3',
    clueText: 'แก๊งของเล่นมีชีวิตของ Pixar ที่โตมากับพวกเรา',
    questionText: 'ตัวละครในจักรวาล "Toy Story"',
    choices: [
      { key: 'A', label: 'บัซ ไลท์เยียร์' },
      { key: 'B', label: 'ไมค์ วาซาวสกี้' },
      { key: 'C', label: 'เจสซี่ (คาวเกิร์ล)' },
    ],
    statements: [
      { index: 0, text: 'บัซ ไลท์เยียร์', isMatch: true, isTrue: true },
      { index: 1, text: 'ไมค์ วาซาวสกี้', isMatch: false, isTrue: false },
      { index: 2, text: 'เจสซี่ (คาวเกิร์ล)', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-4',
    clueText: 'วงเกิร์ลกรุ๊ประดับโลกที่ขึ้นเวที Coachella มาแล้ว',
    questionText: 'เพลงของวง "BLACKPINK"',
    choices: [
      { key: 'A', label: 'Pink Venom' },
      { key: 'B', label: 'How You Like That' },
      { key: 'C', label: 'Kill This Love' },
    ],
    statements: [
      { index: 0, text: 'Pink Venom', isMatch: true, isTrue: true },
      { index: 1, text: 'How You Like That', isMatch: true, isTrue: true },
      { index: 2, text: 'Kill This Love', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-5',
    clueText: 'ระวังโดนหลอก! ลองเช็กให้ดีว่าแต่ละเรื่องเป็นค่ายไหน',
    questionText: 'ภาพยนตร์จากค่าย "GDH 559"',
    choices: [
      { key: 'A', label: 'สัปเหร่อ' },
      { key: 'B', label: 'ธี่หยด' },
      { key: 'C', label: '4 KINGS' },
    ],
    statements: [
      { index: 0, text: 'สัปเหร่อ', isMatch: false, isTrue: false },
      { index: 1, text: 'ธี่หยด', isMatch: false, isTrue: false },
      { index: 2, text: '4 KINGS', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-6',
    clueText: 'หุ่นยนต์แมวสีฟ้าจากอนาคตและผองเพื่อน',
    questionText: 'ของวิเศษในเรื่อง "โดราเอมอน"',
    choices: [
      { key: 'A', label: 'คอปเตอร์ไม้ไผ่' },
      { key: 'B', label: 'วุ้นแปลภาษา' },
      { key: 'C', label: 'ผ้าคลุมล่องหน (ฮอกวอตส์)' },
    ],
    statements: [
      { index: 0, text: 'คอปเตอร์ไม้ไผ่', isMatch: true, isTrue: true },
      { index: 1, text: 'วุ้นแปลภาษา', isMatch: true, isTrue: true },
      { index: 2, text: 'ผ้าคลุมล่องหน (ฮอกวอตส์)', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-7',
    clueText: 'แอปในมือถือที่เราเปิดกันแทบทุกวัน',
    questionText: 'แอปที่อยู่ภายใต้บริษัท "Meta"',
    choices: [
      { key: 'A', label: 'Instagram' },
      { key: 'B', label: 'Threads' },
      { key: 'C', label: 'TikTok' },
    ],
    statements: [
      { index: 0, text: 'Instagram', isMatch: true, isTrue: true },
      { index: 1, text: 'Threads', isMatch: true, isTrue: true },
      { index: 2, text: 'TikTok', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-8',
    clueText: 'เมนูอาหารไทยยอดฮิตตามร้านตามสั่งและร้านส้มตำ',
    questionText: 'เมนูที่ปกติใส่ "กะทิ" เป็นส่วนผสมหลัก',
    choices: [
      { key: 'A', label: 'แกงเขียวหวาน' },
      { key: 'B', label: 'แกงส้มชะอมกุ้ง' },
      { key: 'C', label: 'ต้มข่าไก่' },
    ],
    statements: [
      { index: 0, text: 'แกงเขียวหวาน', isMatch: true, isTrue: true },
      { index: 1, text: 'แกงส้มชะอมกุ้ง', isMatch: false, isTrue: false },
      { index: 2, text: 'ต้มข่าไก่', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-9',
    clueText: 'แก๊งโจรสลัดหมวกฟางแห่งแกรนด์ไลน์',
    questionText: 'สมาชิกกลุ่มโจรสลัดหมวกฟางใน "One Piece"',
    choices: [
      { key: 'A', label: 'โรโรโนอา โซโล' },
      { key: 'B', label: 'พอร์ตแกส ดี. เอส' },
      { key: 'C', label: 'โทนี่ โทนี่ ช็อปเปอร์' },
    ],
    statements: [
      { index: 0, text: 'โรโรโนอา โซโล', isMatch: true, isTrue: true },
      { index: 1, text: 'พอร์ตแกส ดี. เอส', isMatch: false, isTrue: false },
      { index: 2, text: 'โทนี่ โทนี่ ช็อปเปอร์', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-10',
    clueText: 'ซุปตาร์สาวไทยสุดฮอตเจ้าของฉายา "ตัวมัม"',
    questionText: 'เพลงของ "BOWKYLION"',
    choices: [
      { key: 'A', label: 'ลงใจ' },
      { key: 'B', label: 'วาดไว้' },
      { key: 'C', label: 'นะหน้าทอง' },
    ],
    statements: [
      { index: 0, text: 'ลงใจ', isMatch: true, isTrue: true },
      { index: 1, text: 'วาดไว้', isMatch: true, isTrue: true },
      { index: 2, text: 'นะหน้าทอง', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-11',
    clueText: 'โลกเวทมนตร์ของเด็กชายผู้รอดชีวิต',
    questionText: 'บ้านทั้ง 4 ของโรงเรียน "ฮอกวอตส์"',
    choices: [
      { key: 'A', label: 'กริฟฟินดอร์' },
      { key: 'B', label: 'แอบนิเกชัน' },
      { key: 'C', label: 'ฮัฟเฟิลพัฟ' },
    ],
    statements: [
      { index: 0, text: 'กริฟฟินดอร์', isMatch: true, isTrue: true },
      { index: 1, text: 'แอบนิเกชัน', isMatch: false, isTrue: false },
      { index: 2, text: 'ฮัฟเฟิลพัฟ', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-12',
    clueText: 'การ์ตูนเจ้าหญิงดิสนีย์ในความทรงจำวัยเด็ก',
    questionText: 'ภาพยนตร์ที่ "เอลซ่า" ปรากฏตัว',
    choices: [
      { key: 'A', label: 'Frozen' },
      { key: 'B', label: 'Tangled (ราพันเซล)' },
      { key: 'C', label: 'Ralph Breaks the Internet' },
    ],
    statements: [
      { index: 0, text: 'Frozen', isMatch: true, isTrue: true },
      { index: 1, text: 'Tangled (ราพันเซล)', isMatch: false, isTrue: false },
      { index: 2, text: 'Ralph Breaks the Internet', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-13',
    clueText: 'เทศกาลคริสต์มาสและเพลงฮิตประจำเดือนธันวาคม',
    questionText: 'สัญลักษณ์ของเทศกาล "คริสต์มาส"',
    choices: [
      { key: 'A', label: 'ลูกกวาดไม้เท้า (Candy Cane)' },
      { key: 'B', label: 'ตะเกียงฟักทอง (Jack-o-Lantern)' },
      { key: 'C', label: 'กวางเรนเดียร์รูดอล์ฟ' },
    ],
    statements: [
      { index: 0, text: 'ลูกกวาดไม้เท้า (Candy Cane)', isMatch: true, isTrue: true },
      { index: 1, text: 'ตะเกียงฟักทอง (Jack-o-Lantern)', isMatch: false, isTrue: false },
      { index: 2, text: 'กวางเรนเดียร์รูดอล์ฟ', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'lms-p2-14',
    clueText: 'แบรนด์กาแฟและเครื่องดื่มยอดฮิตที่เห็นได้ทั่วเมืองไทย',
    questionText: 'ร้านที่มีต้นกำเนิดจาก "ประเทศไทย"',
    choices: [
      { key: 'A', label: 'Café Amazon' },
      { key: 'B', label: 'ชาตรามือ' },
      { key: 'C', label: 'Starbucks' },
    ],
    statements: [
      { index: 0, text: 'Café Amazon', isMatch: true, isTrue: true },
      { index: 1, text: 'ชาตรามือ', isMatch: true, isTrue: true },
      { index: 2, text: 'Starbucks', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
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
    subtitle: 'รอ Sub-GM ประจำกลุ่มลงทะเบียนเข้าสู่คฤหาสน์ครามปุส...',
  },
  submissions: {},
  buzzerQueue: [],
  transactions: [],
  presets: DEFAULT_PRESETS,
  toyFactoryDatasets: DEFAULT_TOY_FACTORY_DATASETS,
  lastManPart1Questions: DEFAULT_LAST_MAN_PART1_QUESTIONS,
  lastManPart2Questions: DEFAULT_LAST_MAN_PART2_QUESTIONS,
};
