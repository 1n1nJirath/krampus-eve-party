import {
  ChoiceOption,
  LastManPart1Question,
  LastManPart2Question,
  QuestionPreset,
  ToyFactoryDataset,
} from '../types/game';

const DEMO_LABELS_12 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] as const;

/**
 * Builds deterministic Game 1 Demo choices where choice index strictly matches rank:
 * `A = #1`, `B = #2`, ..., `L = #12` (or `H = #8` when `count === 8`).
 */
function buildDeterministicDemoDoorChoices(
  labelsInRankOrder: string[],
  safeMin: number,
  safeMax: number,
  polarityMode: boolean = false
): {
  choices: ChoiceOption[];
  correctChoices: string[];
  trapChoices: string[];
} {
  const count = labelsInRankOrder.length;
  const choices: ChoiceOption[] = labelsInRankOrder.map((text, idx) => {
    const key = DEMO_LABELS_12[idx];
    const rank = idx + 1;
    const isSafe = polarityMode
      ? rank === 1 || rank === count
      : rank >= safeMin && rank <= safeMax;
    return {
      key,
      label: text,
      rank,
      isCorrect: isSafe,
      isTrap: !isSafe,
      isOpened: false,
    };
  });

  return {
    choices,
    correctChoices: choices.filter((c) => c.isCorrect).map((c) => c.key),
    trapChoices: choices.filter((c) => c.isTrap).map((c) => c.key),
  };
}

const demoDoorsRound1 = buildDeterministicDemoDoorChoices(
  [
    'อันดับ 1: มะม่วงน้ำดอกไม้ (ผลไม้ยอดฮิต #1)',
    'อันดับ 2: สตรอว์เบอร์รี (ผลไม้ยอดฮิต #2)',
    'อันดับ 3: ทุเรียนหมอนทอง (ผลไม้ยอดฮิต #3)',
    'อันดับ 4: แตงโมแช่เย็น (ผลไม้ยอดฮิต #4)',
    'อันดับ 5: กล้วยหอมทอง (ผลไม้ยอดฮิต #5)',
    'อันดับ 6: ส้มสายน้ำผึ้ง (ผลไม้ยอดฮิต #6)',
    'อันดับ 7: องุ่นไซมัสคัส (ผลไม้ยอดฮิต #7)',
    'อันดับ 8: มังคุดคัดพิเศษ (ผลไม้ยอดฮิต #8)',
    'อันดับ 9: แอปเปิลฟูจิ (ผลไม้ยอดฮิต #9)',
    'อันดับ 10: สับปะรดภูแล (ผลไม้ยอดฮิต #10)',
    'อันดับ 11: ชมพู่ทับทิมจันทร์ (ผลไม้ยอดฮิต #11)',
    'อันดับ 12: ลูกพลับญี่ปุ่น (ผลไม้ยอดฮิต #12)',
  ],
  1,
  4
);

const demoDoorsRound2 = buildDeterministicDemoDoorChoices(
  [
    'อันดับ 1: ทริปท่องเที่ยวต่างประเทศฟรี (#1 กับดัก!)',
    'อันดับ 2: ทองคำแท่ง / เงินสดก้อนโต (#2 กับดัก!)',
    'อันดับ 3: สมาร์ตโฟนเรือธงรุ่นใหม่ (#3 ปลอดภัย)',
    'อันดับ 4: หูฟังไร้สายตัดเสียงรบกวน (#4 ปลอดภัย)',
    'อันดับ 5: เครื่องเกมคอนโซลพกพา (#5 ปลอดภัย)',
    'อันดับ 6: บัตรดินเนอร์โรงแรมหรู (#6 ปลอดภัย)',
    'อันดับ 7: นาฬิกาสมาร์ตวอตช์ (#7)',
    'อันดับ 8: เก้าอี้เกมมิงตามหลักสรีระ (#8)',
    'อันดับ 9: น้ำหอมเคาน์เตอร์แบรนด์ (#9)',
    'อันดับ 10: เครื่องชงกาแฟสดแคปซูล (#10)',
    'อันดับ 11: ผ้าพันคอไหมพรมถักมือ (#11)',
    'อันดับ 12: ถุงเท้าลายกวางเรนเดียร์ (#12)',
  ],
  3,
  6
);

const demoDoorsRound3Polarity8 = buildDeterministicDemoDoorChoices(
  [
    'อันดับ 1: นอนตื่นสายดูซีรีส์อยู่บ้าน (#1 นิยมสุด)',
    'อันดับ 2: นัดเพื่อนกินปิ้งย่าง/คาเฟ่ (#2)',
    'อันดับ 3: เดินห้างช้อปปิ้งตากแอร์ (#3)',
    'อันดับ 4: เล่นเกมออนไลน์กับแก๊งเพื่อน (#4)',
    'อันดับ 5: ไปดูหนังรอบดึกที่โรงภาพยนตร์ (#5)',
    'อันดับ 6: ออกกำลังกาย / วิ่งสวนสาธารณะ (#6)',
    'อันดับ 7: จัดห้อง / ซักผ้าทำความสะอาดบ้าน (#7)',
    'อันดับ 8: ตื่นตีห้าไปปีนเขาเดินป่า (#8 น้อยสุด)',
  ],
  1,
  8,
  true
);

const demoDoorsRound4Backup12 = buildDeterministicDemoDoorChoices(
  [
    'อันดับ 1: น้ำอัดลมใส่น้ำแข็งซ่าๆ (#1)',
    'อันดับ 2: ชานมไข่มุกบราวน์ชูการ์ (#2)',
    'อันดับ 3: ชาไทยเย็นสูตรเข้มข้น (#3)',
    'อันดับ 4: มัทฉะลาเต้เย็น (#4)',
    'อันดับ 5: น้ำผลไม้ปั่นสมูทตี้ (#5)',
    'อันดับ 6: โกโก้เย็นวิปครีมจุกๆ (#6)',
    'อันดับ 7: ชามะนาวเปรี้ยวอมหวาน (#7)',
    'อันดับ 8: นมสดคาราเมลปั่น (#8)',
    'อันดับ 9: โซดาอิตาเลียนสีรุ้ง (#9)',
    'อันดับ 10: ช็อกโกแลตร้อนมาร์ชเมลโลว์ (#10)',
    'อันดับ 11: น้ำแร่ธรรมชาติไม่แช่เย็น (#11)',
    'อันดับ 12: น้ำมะเขือเทศสกัดเข้มข้น (#12)',
  ],
  1,
  12,
  true
);

export const DEMO_PRESETS: QuestionPreset[] = [
  // ==========================================
  // DEMO GAME 1: THE DOORS OF DOOM (Strict Deterministic A=#1 .. L=#12 / H=#8)
  // ==========================================
  {
    id: 'demo-pm-1',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB1_SURVIVAL',
    title: '[DEMO] THE DOORS OF DOOM • ด่านย่อย 1.1 (Snake Draft 1)',
    subtitle: '🧪 โหมดซ้อม (เรียงตายตัว A=#1 ถึง L=#12) — หาประตูอันดับ 1-4 (A–D ถูก +300 ฿ / อื่นๆ -1 🔥)',
    questionText: '[DEMO Round 1] อันดับผลไม้ยอดนิยมในงานปาร์ตี้ (เรียง A=#1 ถึง L=#12)?',
    choiceCount: 12,
    safeRankMin: 1,
    safeRankMax: 4,
    choices: demoDoorsRound1.choices,
    correctChoices: demoDoorsRound1.correctChoices,
    trapChoices: demoDoorsRound1.trapChoices,
    rewardCoins: 300,
    penaltyCoins: 0,
    durationSeconds: 45,
  },
  {
    id: 'demo-pm-2',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB2_SNAKE_DRAFT',
    title: '[DEMO] THE DOORS OF DOOM • ด่านย่อย 1.2 (Snake Draft 2)',
    subtitle: '🧪 โหมดซ้อม (เรียงตายตัว A=#1 ถึง L=#12) — หาประตูอันดับ 3-6 (C–F ปลอดภัย / ระวัง A–B คือกับดัก!)',
    questionText: '[DEMO Round 2] ของขวัญคริสต์มาสในฝันที่คนอยากได้มากที่สุด (เรียง A=#1 ถึง L=#12)?',
    choiceCount: 12,
    safeRankMin: 3,
    safeRankMax: 6,
    choices: demoDoorsRound2.choices,
    correctChoices: demoDoorsRound2.correctChoices,
    trapChoices: demoDoorsRound2.trapChoices,
    rewardCoins: 300,
    penaltyCoins: 0,
    durationSeconds: 45,
  },
  {
    id: 'demo-pm-3',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB3_POLARITY',
    title: '[DEMO] THE DOORS OF DOOM • ด่านย่อย 1.3 (Polarity 8 เก้าอี้ A–H)',
    subtitle: '🧪 โหมดซ้อมเก้าอี้ดนตรี 8 ตัว (A=#1 นิยมสุด ถึง H=#8 น้อยสุด) — นั่ง A หรือ H รับ +300 ฿ (เหมาคู่ +700 ฿)',
    questionText: '[DEMO Round 3] กิจกรรมวันหยุดสุดสัปดาห์ยอดฮิต (เรียง A=#1 ถึง H=#8)?',
    choiceCount: 8,
    choices: demoDoorsRound3Polarity8.choices,
    correctChoices: demoDoorsRound3Polarity8.correctChoices,
    trapChoices: demoDoorsRound3Polarity8.trapChoices,
    rewardCoins: 300,
    penaltyCoins: 0,
    durationSeconds: 45,
  },
  {
    id: 'demo-pm-4',
    gameStage: 'POLL_MINE',
    inputMode: 'MODE_A_CHOICE',
    eightDoorsSubRound: 'SUB3_POLARITY',
    title: '[DEMO] THE DOORS OF DOOM • รอบสำรอง 12 ประตู (A–L)',
    subtitle: '🧪 โหมดซ้อมสำรอง 12 ตัวเลือก (เรียงตายตัว A=#1 ถึง L=#12)',
    questionText: '[DEMO สำรอง] เครื่องดื่มยอดฮิตในงานเลี้ยงปีใหม่ (เรียง A=#1 ถึง L=#12)?',
    choiceCount: 12,
    choices: demoDoorsRound4Backup12.choices,
    correctChoices: demoDoorsRound4Backup12.correctChoices,
    trapChoices: demoDoorsRound4Backup12.trapChoices,
    rewardCoins: 300,
    penaltyCoins: 0,
    durationSeconds: 45,
  },

  // ==========================================
  // DEMO GAME 2: THE CHRONO CRUSH (Unused Timeline Milestones)
  // ==========================================
  {
    id: 'demo-tj-1',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB1_CLASSIC',
    yearUnit: 'AD',
    yearMin: 1960,
    yearMax: 2026,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 1/3)',
    subtitle: '🧪 ซ้อมสไลเดอร์ทายปี ค.ศ. (1960–2026) • ตรงเป๊ะ +600 ฿ | ห่างไม่เกิน 5 ปี +300 ฿ | เกินนั้นเสียปีละ 100 ฿',
    questionText: 'ปีที่เกม Minecraft เปิดให้เล่นเวอร์ชันแรก (Public Alpha) คือปี ค.ศ. ใด?',
    targetYear: 2009,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-2',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB1_CLASSIC',
    yearUnit: 'AD',
    yearMin: 1960,
    yearMax: 2026,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 2/3)',
    subtitle: '🧪 ซ้อมสไลเดอร์ทายปี ค.ศ. (1960–2026) • ตรงเป๊ะ +600 ฿ | ห่างไม่เกิน 5 ปี +300 ฿ | เกินนั้นเสียปีละ 100 ฿',
    questionText: 'ปีที่แอปพลิเคชัน Instagram เปิดตัวครั้งแรกบน iOS คือปี ค.ศ. ใด?',
    targetYear: 2010,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-3',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB1_CLASSIC',
    yearUnit: 'AD',
    yearMin: 1960,
    yearMax: 2026,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 3/3)',
    subtitle: '🧪 ซ้อมสไลเดอร์ทายปี ค.ศ. (1960–2026) • ตรงเป๊ะ +600 ฿ | ห่างไม่เกิน 5 ปี +300 ฿ | เกินนั้นเสียปีละ 100 ฿',
    questionText: 'ปีที่ภาพยนตร์แอนิเมชัน Frozen (ผจญภัยแดนคำสาปราชินีหิมะ) เข้าฉายครั้งแรกคือปี ค.ศ. ใด?',
    targetYear: 2013,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-4',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'AD',
    yearMin: 1960,
    yearMax: 2026,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 1/3 • ซ้อมกงล้อ & กับดัก)',
    subtitle: '🧪 ซ้อมกงล้อ 12 ช่อง & กับดักเวลา (1960–2026) • ฝ่ากับดักสำเร็จรับ x2!',
    questionText: 'บริษัท Google ก่อตั้งอย่างเป็นทางการในปี ค.ศ. ใด?',
    targetYear: 1998,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-5',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'AD',
    yearMin: 1960,
    yearMax: 2026,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 2/3 • ซ้อมกงล้อ & กับดัก)',
    subtitle: '🧪 ซ้อมกงล้อ 12 ช่อง & กับดักเวลา (1960–2026) • ฝ่ากับดักสำเร็จรับ x2!',
    questionText: 'เครื่องเกมคอนโซล PlayStation 2 (PS2) วางจำหน่ายครั้งแรกในปี ค.ศ. ใด?',
    targetYear: 2000,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-6',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB2_TRAP',
    yearUnit: 'AD',
    yearMin: 1960,
    yearMax: 2026,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 3/3 • ซ้อมกงล้อ & กับดัก)',
    subtitle: '🧪 ซ้อมกงล้อ 12 ช่อง & กับดักเวลา (1960–2026) • ฝ่ากับดักสำเร็จรับ x2!',
    questionText: 'ภาพยนตร์ไซไฟ 3 มิติเรื่อง Avatar (ภาคแรก) ของ James Cameron เข้าฉายในปี ค.ศ. ใด?',
    targetYear: 2009,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 600,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-7',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
    yearUnit: 'AD',
    yearMin: 2013,
    yearMax: 2022,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.3 (ข้อ 1/3 • เก้าอี้ดนตรี 10 ตัว)',
    subtitle: '🧪 ซ้อมเก้าอี้ดนตรี 10 ปี (2013–2022) • ตรงเป๊ะ +1,000 ฿ / ห่าง ≤2 ปี +400 ฿',
    questionText: 'ปีที่เครื่องเกม Nintendo Switch วางจำหน่ายครั้งแรกทั่วโลกคือปี ค.ศ. ใด?',
    targetYear: 2017,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-8',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
    yearUnit: 'AD',
    yearMin: 2015,
    yearMax: 2024,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.3 (ข้อ 2/3 • เก้าอี้ดนตรี 10 ตัว)',
    subtitle: '🧪 ซ้อมเก้าอี้ดนตรี 10 ปี (2015–2024) • ตรงเป๊ะ +1,000 ฿ / ห่าง ≤2 ปี +400 ฿',
    questionText: 'ปีที่ภาพยนตร์ Avengers: Endgame เข้าฉายในโรงภาพยนตร์คือปี ค.ศ. ใด?',
    targetYear: 2019,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-tj-9',
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
    yearUnit: 'AD',
    yearMin: 2016,
    yearMax: 2025,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.3 (ข้อ 3/3 • เก้าอี้ดนตรี 10 ตัว)',
    subtitle: '🧪 ซ้อมเก้าอี้ดนตรี 10 ปี (2016–2025) • ตรงเป๊ะ +1,000 ฿ / ห่าง ≤2 ปี +400 ฿',
    questionText: 'ปีที่องค์การอนามัยโลก (WHO) ประกาศให้ COVID-19 เป็นการระบาดใหญ่ทั่วโลกคือปี ค.ศ. ใด?',
    targetYear: 2020,
    yearPenaltyPerDiff: 100,
    yearFastestBonus: 0,
    rewardCoins: 1000,
    penaltyCoins: 100,
    durationSeconds: 60,
  },

  // ==========================================
  // DEMO GAME 3: QUIXORT / TOY FACTORY STAGE PRESETS
  // ==========================================
  {
    id: 'demo-qx-1',
    gameStage: 'QUIXORT',
    inputMode: 'MODE_D_SECRET',
    modeDSubType: 'QUIXORT_BET',
    title: '[DEMO] ด่านที่ 3: สายพานคัดแยกของเล่นผีสิง (โหมดซ้อม)',
    subtitle: '🧪 แก๊งที่ไม่ได้ลงสนาม: ลงเงินเดิมพันและทายว่าแก๊งในสนามจะเรียงลำดับ "สำเร็จ (PASS)" หรือ "ล้มเหลว (FAIL)"!',
    questionText: '[DEMO] ภารกิจจัดเรียงลำดับ Live Action ภายใน 60 วินาที: เรียงเส้นผ่านศูนย์กลางดาวเคราะห์จากเล็กสุด ➔ ใหญ่สุด!',
    activeTeamId: 'team1',
    quixortRule: 'เรียงจาก เส้นผ่านศูนย์กลางเล็กสุด ➔ ใหญ่สุด (ภายใน 60 วินาที)',
    quixortItems: [
      '1. ดาวพุธ (4,879 กม.)',
      '2. ดาวอังคาร (6,779 กม.)',
      '3. ดาวศุกร์ (12,104 กม.)',
      '4. โลก (12,742 กม.)',
      '5. ดาวยูเรนัส (50,724 กม.)',
      '6. ดาวพฤหัสบดี (139,820 กม.)',
    ],
    rewardCoins: 200,
    penaltyCoins: 100,
    durationSeconds: 60,
  },
  {
    id: 'demo-qx-buzzer',
    gameStage: 'QUIXORT',
    inputMode: 'MODE_C_BUZZER',
    title: '[DEMO] ด่านที่ 3: ศึกชิงกระดิ่งสายพานนรก (Speed Buzzer)',
    subtitle: '🧪 ซ้อมกดกระดิ่งความเร็วระดับมิลลิวินาที!',
    questionText: '[DEMO] เมื่อสัญญาณไฟสีทองสว่างขึ้น กดปุ่มกระดิ่งยักษ์กลางจอมือถือทันที!',
    rewardCoins: 150,
    penaltyCoins: 100,
    durationSeconds: 15,
  },

  // ==========================================
  // DEMO GAME 4: TRIVIA MURDER PARTY STAGE PRESETS
  // ==========================================
  {
    id: 'demo-tmp-1',
    gameStage: 'TRIVIA_MURDER',
    inputMode: 'MODE_A_CHOICE',
    title: '[DEMO] ด่านที่ 4: ลานประหารของครามปุส (โหมดซ้อม)',
    subtitle: '🧪 ตอบถูกได้ +250 เหรียญ! ตอบผิดต้องส่งตัวแทนลงสู่ "ลานประหาร (Killing Floor)"!',
    questionText: 'ในตำนานยุโรป Krampus มักออกล่าเด็กดื้อในคืนวันที่เท่าไหร่ของเดือนธันวาคม?',
    choiceCount: 4,
    choices: [
      { key: 'A', label: '5 ธันวาคม (Krampusnacht)', isCorrect: true },
      { key: 'B', label: '24 ธันวาคม (Christmas Eve)', isCorrect: false, isTrap: true },
      { key: 'C', label: '31 ธันวาคม (New Year Eve)', isCorrect: false, isTrap: true },
      { key: 'D', label: '13 ธันวาคม (St. Lucia Day)', isCorrect: false, isTrap: true },
    ],
    correctChoices: ['A'],
    trapChoices: ['B', 'C', 'D'],
    rewardCoins: 250,
    penaltyCoins: 150,
    durationSeconds: 60,
  },
];

// ==========================================
// DEMO GAME 3: 4 Fresh 6-Item Sorting Sets (Strictly Ascending)
// ==========================================
export const DEMO_TOY_FACTORY_DATASETS: ToyFactoryDataset[] = [
  {
    id: 'demo-tf-1',
    title: '[DEMO] เส้นผ่านศูนย์กลางของดาวเคราะห์ในระบบสุริยะ',
    direction: 'เรียงจาก เล็กสุด ➔ ใหญ่สุด (กม.)',
    unitLabel: 'กม.',
    items: [
      { id: 'dtf1-1', label: 'ดาวพุธ', realValue: '4,879 กม.' },
      { id: 'dtf1-2', label: 'ดาวอังคาร', realValue: '6,779 กม.', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf1-3', label: 'ดาวศุกร์', realValue: '12,104 กม.' },
      { id: 'dtf1-4', label: 'โลก', realValue: '12,742 กม.', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf1-5', label: 'ดาวยูเรนัส', realValue: '50,724 กม.' },
      { id: 'dtf1-6', label: 'ดาวพฤหัสบดี', realValue: '139,820 กม.' },
    ],
  },
  {
    id: 'demo-tf-2',
    title: '[DEMO] ปีที่ภาพยนตร์แอนิเมชัน Pixar เข้าฉายครั้งแรก',
    direction: 'เรียงจาก เก่าสุด ➔ ใหม่สุด (ค.ศ.)',
    unitLabel: 'ปี ค.ศ.',
    items: [
      { id: 'dtf2-1', label: 'Toy Story', realValue: 'ค.ศ. 1995' },
      { id: 'dtf2-2', label: 'Monsters, Inc.', realValue: 'ค.ศ. 2001', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf2-3', label: 'Finding Nemo', realValue: 'ค.ศ. 2003' },
      { id: 'dtf2-4', label: 'Ratatouille', realValue: 'ค.ศ. 2007', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf2-5', label: 'Inside Out', realValue: 'ค.ศ. 2015' },
      { id: 'dtf2-6', label: 'Coco', realValue: 'ค.ศ. 2017' },
    ],
  },
  {
    id: 'demo-tf-3',
    title: '[DEMO] ปีที่ก่อตั้งแบรนด์ฟาสต์ฟู้ดระดับโลก',
    direction: 'เรียงจาก เก่าแก่สุด ➔ ใหม่สุด (ค.ศ.)',
    unitLabel: 'ปี ค.ศ.',
    items: [
      { id: 'dtf3-1', label: 'KFC', realValue: 'ค.ศ. 1930' },
      { id: 'dtf3-2', label: "McDonald's", realValue: 'ค.ศ. 1940', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf3-3', label: 'Burger King', realValue: 'ค.ศ. 1954' },
      { id: 'dtf3-4', label: 'Pizza Hut', realValue: 'ค.ศ. 1958', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf3-5', label: 'Subway', realValue: 'ค.ศ. 1965' },
      { id: 'dtf3-6', label: 'Starbucks', realValue: 'ค.ศ. 1971' },
    ],
  },
  {
    id: 'demo-tf-4',
    title: '[DEMO] อายุขัยเฉลี่ยตามธรรมชาติของสัตว์',
    direction: 'เรียงจาก สั้นสุด ➔ ยืนยาวสุด (ปี)',
    unitLabel: 'ปี',
    items: [
      { id: 'dtf4-1', label: 'หนูแฮมสเตอร์', realValue: '~2 ปี' },
      { id: 'dtf4-2', label: 'กระต่าย', realValue: '~9 ปี', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf4-3', label: 'สุนัข', realValue: '~13 ปี' },
      { id: 'dtf4-4', label: 'ม้า', realValue: '~28 ปี', isMystery: true, isMysteryWildcard: true },
      { id: 'dtf4-5', label: 'ช้างเอเชีย', realValue: '~60 ปี' },
      { id: 'dtf4-6', label: 'เต่ายักษ์กาลาปากอส', realValue: '~150 ปี' },
    ],
  },
];

// ==========================================
// DEMO GAME 4: Unused Live-Archive Questions (8 in Part 1 + 8 in Part 2)
// ==========================================
export const DEMO_LAST_MAN_PART1_QUESTIONS: LastManPart1Question[] = [
  {
    id: 'demo-lms-p1-1',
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
    id: 'demo-lms-p1-2',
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
    id: 'demo-lms-p1-3',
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
    id: 'demo-lms-p1-4',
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
    id: 'demo-lms-p1-5',
    questionText: 'ในตำนานคริสต์มาสยุโรป เด็กดื้อที่ไม่เชื่อฟังจะได้รับอะไรในถุงเท้าแทนของขวัญ?',
    choices: [
      { key: 'A', label: 'ช็อกโกแลตเหรียญทอง' },
      { key: 'B', label: 'ก้อนถ่านหินสีดำ' },
      { key: 'C', label: 'ขนมปังขิงรูปคน' },
      { key: 'D', label: 'ลูกกวาดเปปเปอร์มินต์' },
    ],
    correctKey: 'B',
  },
  {
    id: 'demo-lms-p1-6',
    questionText: 'สัตว์ชนิดใดที่มี "หัวใจ 3 ดวง" และ "เลือดสีน้ำเงิน"?',
    choices: [
      { key: 'A', label: 'แมงดาทะเล (Horseshoe Crab)' },
      { key: 'B', label: 'หมึกยักษ์ (Octopus)' },
      { key: 'C', label: 'ปลาไหลไฟฟ้า (Electric Eel)' },
      { key: 'D', label: 'ตุ่นปากเป็ด (Platypus)' },
    ],
    correctKey: 'B',
  },
  {
    id: 'demo-lms-p1-7',
    questionText: 'เมืองหลวงอย่างเป็นทางการของประเทศออสเตรเลียคือเมืองใด?',
    choices: [
      { key: 'A', label: 'ซิดนีย์ (Sydney)' },
      { key: 'B', label: 'เมลเบิร์น (Melbourne)' },
      { key: 'C', label: 'แคนเบอร์รา (Canberra)' },
      { key: 'D', label: 'บริสเบน (Brisbane)' },
    ],
    correctKey: 'C',
  },
  {
    id: 'demo-lms-p1-8',
    questionText: 'ธาตุเคมีใดที่มีสัญลักษณ์ทางเคมีว่า "Au" ในตารางธาตุ?',
    choices: [
      { key: 'A', label: 'เงิน (Silver)' },
      { key: 'B', label: 'อะลูมิเนียม (Aluminium)' },
      { key: 'C', label: 'อาร์กอน (Argon)' },
      { key: 'D', label: 'ทองคำ (Gold)' },
    ],
    correctKey: 'D',
  },
];

export const DEMO_LAST_MAN_PART2_QUESTIONS: LastManPart2Question[] = [
  {
    id: 'demo-lms-p2-1',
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
    durationSeconds: 90,
  },
  {
    id: 'demo-lms-p2-2',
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
    durationSeconds: 90,
  },
  {
    id: 'demo-lms-p2-3',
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
    durationSeconds: 90,
  },
  {
    id: 'demo-lms-p2-4',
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
    durationSeconds: 90,
  },
  {
    id: 'demo-lms-p2-5',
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
    durationSeconds: 90,
  },
  {
    id: 'demo-lms-p2-6',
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
    durationSeconds: 90,
  },
  {
    id: 'demo-lms-p2-7',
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
    durationSeconds: 90,
  },
  {
    id: 'demo-lms-p2-8',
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
    durationSeconds: 90,
  },
];
