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
    yearMin: 2005,
    yearMax: 2014,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 1/3)',
    subtitle: '🧪 ซ้อมสไลเดอร์ทายปี ค.ศ. (2005–2014) • ตรงเป๊ะ +600 ฿ | ห่าง ±1 ปี +300 ฿ | ห่าง ±2 ปี 0 ฿',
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
    yearMin: 2006,
    yearMax: 2015,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 2/3)',
    subtitle: '🧪 ซ้อมสไลเดอร์ทายปี ค.ศ. (2006–2015) • ตรงเป๊ะ +600 ฿ | ห่าง ±1 ปี +300 ฿ | ห่าง ±2 ปี 0 ฿',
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
    yearMin: 2009,
    yearMax: 2018,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.1 (ข้อ 3/3)',
    subtitle: '🧪 ซ้อมสไลเดอร์ทายปี ค.ศ. (2009–2018) • ตรงเป๊ะ +600 ฿ | ห่าง ±1 ปี +300 ฿ | ห่าง ±2 ปี 0 ฿',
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
    yearMin: 1988,
    yearMax: 2008,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 1/3 • ซ้อมกงล้อ & กับดัก)',
    subtitle: '🧪 ซ้อมกงล้อ 12 ช่อง & กับดักเวลา (1988–2008) • ฝ่ากับดักสำเร็จรับ x2!',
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
    yearMin: 1990,
    yearMax: 2010,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 2/3 • ซ้อมกงล้อ & กับดัก)',
    subtitle: '🧪 ซ้อมกงล้อ 12 ช่อง & กับดักเวลา (1990–2010) • ฝ่ากับดักสำเร็จรับ x2!',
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
    yearMin: 1999,
    yearMax: 2019,
    title: '[DEMO] THE CHRONO CRUSH • ด่านย่อย 2.2 (ข้อ 3/3 • ซ้อมกงล้อ & กับดัก)',
    subtitle: '🧪 ซ้อมกงล้อ 12 ช่อง & กับดักเวลา (1999–2019) • ฝ่ากับดักสำเร็จรับ x2!',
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
    subtitle: '🧪 ทีมที่ไม่ได้ลงสนาม: ลงเงินเดิมพันและทายว่าทีมในสนามจะเรียงลำดับ "สำเร็จ (PASS)" หรือ "ล้มเหลว (FAIL)"!',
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
    questionText: 'พยัญชนะไทยตัวที่ 1 คือตัวไหน?',
    choiceCount: 4,
    choices: [
      { key: 'A', label: 'ก', isCorrect: true },
      { key: 'B', label: 'ข', isCorrect: false, isTrap: true },
      { key: 'C', label: 'ค', isCorrect: false, isTrap: true },
      { key: 'D', label: 'ฮ', isCorrect: false, isTrap: true },
    ],
    correctChoices: ['A'],
    trapChoices: ['B', 'C', 'D'],
    rewardCoins: 250,
    penaltyCoins: 150,
    durationSeconds: 30,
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
// DEMO GAME 4: 16 Simple Letter-Order Questions (8 in Part 1 + 8 in Part 2)
// ==========================================
export const DEMO_LAST_MAN_PART1_QUESTIONS: LastManPart1Question[] = [
  {
    id: 'demo-lms-p1-1',
    questionText: 'พยัญชนะไทยตัวที่ 1 คือตัวไหน?',
    choices: [
      { key: 'A', label: 'ก' },
      { key: 'B', label: 'ข' },
      { key: 'C', label: 'ค' },
      { key: 'D', label: 'ฮ' },
    ],
    correctKey: 'A',
  },
  {
    id: 'demo-lms-p1-2',
    questionText: 'อักษรภาษาอังกฤษตัวที่ 2 คือตัวไหน?',
    choices: [
      { key: 'A', label: 'A' },
      { key: 'B', label: 'B' },
      { key: 'C', label: 'C' },
      { key: 'D', label: 'D' },
    ],
    correctKey: 'B',
  },
  {
    id: 'demo-lms-p1-3',
    questionText: 'อักษรภาษาอังกฤษตัวที่ 3 คือตัวไหน?',
    choices: [
      { key: 'A', label: 'A' },
      { key: 'B', label: 'B' },
      { key: 'C', label: 'C' },
      { key: 'D', label: 'D' },
    ],
    correctKey: 'C',
  },
  {
    id: 'demo-lms-p1-4',
    questionText: 'อักษรภาษาอังกฤษตัวที่ 4 คือตัวไหน?',
    choices: [
      { key: 'A', label: 'A' },
      { key: 'B', label: 'B' },
      { key: 'C', label: 'C' },
      { key: 'D', label: 'D' },
    ],
    correctKey: 'D',
  },
  {
    id: 'demo-lms-p1-5',
    questionText: 'อักษรภาษาอังกฤษตัวที่ 5 คือตัวไหน?',
    choices: [
      { key: 'A', label: 'E' },
      { key: 'B', label: 'F' },
      { key: 'C', label: 'G' },
      { key: 'D', label: 'H' },
    ],
    correctKey: 'A',
  },
  {
    id: 'demo-lms-p1-6',
    questionText: 'อักษรภาษาอังกฤษตัวที่ 6 คือตัวไหน?',
    choices: [
      { key: 'A', label: 'E' },
      { key: 'B', label: 'F' },
      { key: 'C', label: 'G' },
      { key: 'D', label: 'H' },
    ],
    correctKey: 'B',
  },
  {
    id: 'demo-lms-p1-7',
    questionText: 'อักษรภาษาอังกฤษตัวที่ 7 คือตัวไหน?',
    choices: [
      { key: 'A', label: 'E' },
      { key: 'B', label: 'F' },
      { key: 'C', label: 'G' },
      { key: 'D', label: 'H' },
    ],
    correctKey: 'C',
  },
  {
    id: 'demo-lms-p1-8',
    questionText: 'พยัญชนะไทยตัวสุดท้าย (ลำดับที่ 44) คือตัวไหน?',
    choices: [
      { key: 'A', label: 'อ' },
      { key: 'B', label: 'ห' },
      { key: 'C', label: 'ฬ' },
      { key: 'D', label: 'ฮ' },
    ],
    correctKey: 'D',
  },
];

export const DEMO_LAST_MAN_PART2_QUESTIONS: LastManPart2Question[] = [
  {
    id: 'demo-lms-p2-1',
    clueText: 'ลองเลือกเฉพาะสระในภาษาอังกฤษ',
    questionText: 'ตัวอักษรที่เป็น "สระภาษาอังกฤษ (Vowel)"',
    choices: [
      { key: 'A', label: 'A' },
      { key: 'B', label: 'B' },
      { key: 'C', label: 'E' },
    ],
    statements: [
      { index: 0, text: 'A', isMatch: true, isTrue: true },
      { index: 1, text: 'B', isMatch: false, isTrue: false },
      { index: 2, text: 'E', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'demo-lms-p2-2',
    clueText: 'เลือกเฉพาะผลไม้ที่มีสีแดงเมื่อสุก',
    questionText: 'ผลไม้ที่มี "สีแดง"',
    choices: [
      { key: 'A', label: 'สตรอว์เบอร์รี' },
      { key: 'B', label: 'กล้วยหอม' },
      { key: 'C', label: 'เชอร์รี' },
    ],
    statements: [
      { index: 0, text: 'สตรอว์เบอร์รี', isMatch: true, isTrue: true },
      { index: 1, text: 'กล้วยหอม', isMatch: false, isTrue: false },
      { index: 2, text: 'เชอร์รี', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'demo-lms-p2-3',
    clueText: 'เลือกเฉพาะเลขคู่ที่หาร 2 ลงตัว',
    questionText: 'ตัวเลขที่เป็น "เลขคู่"',
    choices: [
      { key: 'A', label: '4' },
      { key: 'B', label: '8' },
      { key: 'C', label: '9' },
    ],
    statements: [
      { index: 0, text: '4', isMatch: true, isTrue: true },
      { index: 1, text: '8', isMatch: true, isTrue: true },
      { index: 2, text: '9', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'demo-lms-p2-4',
    clueText: 'ระวัง! ข้อนี้ไม่มีอันไหนใช่เลยก็ได้นะ',
    questionText: 'สัตว์ที่ "บินได้"',
    choices: [
      { key: 'A', label: 'ช้าง' },
      { key: 'B', label: 'ปลาวาฬ' },
      { key: 'C', label: 'เต่า' },
    ],
    statements: [
      { index: 0, text: 'ช้าง', isMatch: false, isTrue: false },
      { index: 1, text: 'ปลาวาฬ', isMatch: false, isTrue: false },
      { index: 2, text: 'เต่า', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'demo-lms-p2-5',
    clueText: 'เลือกเฉพาะประเทศที่อยู่ในทวีปเอเชีย',
    questionText: 'ประเทศในทวีป "เอเชีย"',
    choices: [
      { key: 'A', label: 'ญี่ปุ่น' },
      { key: 'B', label: 'เกาหลีใต้' },
      { key: 'C', label: 'ฝรั่งเศส' },
    ],
    statements: [
      { index: 0, text: 'ญี่ปุ่น', isMatch: true, isTrue: true },
      { index: 1, text: 'เกาหลีใต้', isMatch: true, isTrue: true },
      { index: 2, text: 'ฝรั่งเศส', isMatch: false, isTrue: false },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'demo-lms-p2-6',
    clueText: 'เลือกเฉพาะเดือนที่มี 31 วัน',
    questionText: 'เดือนที่มี "31 วัน"',
    choices: [
      { key: 'A', label: 'มกราคม' },
      { key: 'B', label: 'กุมภาพันธ์' },
      { key: 'C', label: 'ธันวาคม' },
    ],
    statements: [
      { index: 0, text: 'มกราคม', isMatch: true, isTrue: true },
      { index: 1, text: 'กุมภาพันธ์', isMatch: false, isTrue: false },
      { index: 2, text: 'ธันวาคม', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'demo-lms-p2-7',
    clueText: 'เลือกเฉพาะเครื่องดื่มที่มีคาเฟอีน',
    questionText: 'เครื่องดื่มที่มี "คาเฟอีน"',
    choices: [
      { key: 'A', label: 'กาแฟดำ' },
      { key: 'B', label: 'น้ำเปล่า' },
      { key: 'C', label: 'ชาเขียว' },
    ],
    statements: [
      { index: 0, text: 'กาแฟดำ', isMatch: true, isTrue: true },
      { index: 1, text: 'น้ำเปล่า', isMatch: false, isTrue: false },
      { index: 2, text: 'ชาเขียว', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
  {
    id: 'demo-lms-p2-8',
    clueText: 'เลือกทั้งหมดได้เลยถ้าใช่ครบ!',
    questionText: 'สีบนธงชาติไทย',
    choices: [
      { key: 'A', label: 'สีแดง' },
      { key: 'B', label: 'สีขาว' },
      { key: 'C', label: 'สีน้ำเงิน' },
    ],
    statements: [
      { index: 0, text: 'สีแดง', isMatch: true, isTrue: true },
      { index: 1, text: 'สีขาว', isMatch: true, isTrue: true },
      { index: 2, text: 'สีน้ำเงิน', isMatch: true, isTrue: true },
    ],
    correctKey: 'A',
    durationSeconds: 30,
  },
];
