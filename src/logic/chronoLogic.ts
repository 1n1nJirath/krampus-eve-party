import {
  CHRONO_LOSS_PER_UNIT,
  getChronoLoss,
  getGuessRule,
  takeCoins,
} from './money';
import {
  getActiveTeamIds,
  getChronoNetTraps,
  getChronoSliderStep,
  INITIAL_TEAMS,
  TEAM_ORDER,
} from '../data/initialData';
import {
  ChronoAnswerType,
  ChronoBrutalEventId,
  ChronoGachaEffectId,
  ChronoKillFeedEntry,
  ChronoRawAttack,
  ChronoSpinResult,
  ChronoSpinSpeed,
  ChronoTacticalEventEffect,
  ChronoTeamTacticalSummary,
  ChronoWheelWedge,
  GameStage,
  GameState,
  KrampusGameState,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';
import { withElfMoney } from './elfMoney';
import { hasElfPower, spendElfPower } from './elfPowers';
import { cloneGameState } from './lobbyLogic';

export const CHRONO_EXACT_MATCH_REWARD = 600;
export const CHRONO_TRAP_BREAKER_MULTIPLIER = 2; // +1,200 coins on exact match with trap bypassed
export const CHRONO_PENALTY_PER_YEAR_DIFF = 100;
export const CHRONO_MAX_PENALTY_PER_QUESTION = 600;
export const TRAP_QUOTAS_BY_RANK = [3, 2, 1, 0] as const;

// ============================================================================
// 0. DYNAMIC QUESTION UNITS (Year / Year-Diff / Quantity)
// ============================================================================
export interface ChronoUnitMeta {
  answerType: ChronoAnswerType;
  unitLabel: string;
  shortUnit: string;
}

export function resolveChronoUnitMeta(
  round: Pick<RoundConfig, 'answerType' | 'unitLabel' | 'yearUnit' | 'targetYear' | 'questionText' | 'title'>
): ChronoUnitMeta {
  const qText = `${round.questionText || ''} ${round.title || ''}`;
  let answerType: ChronoAnswerType = round.answerType ?? 'year';
  let unitLabel = (round.unitLabel || '').trim();

  if (!round.answerType) {
    const target = Number(round.targetYear ?? 2000);
    if (qText.includes('ห่างกัน') || qText.includes('ความต่างจำนวนปี')) {
      answerType = 'year_diff';
      if (!unitLabel) unitLabel = 'ปี';
    } else if (target < 1000) {
      answerType = 'quantity';
      if (!unitLabel) {
        if (qText.includes('ร้อยล้านเครื่อง')) unitLabel = 'ร้อยล้านเครื่อง';
        else if (qText.includes('สถานี')) unitLabel = 'สถานี';
        else if (qText.includes('สาขา')) unitLabel = 'สาขา';
        else if (qText.includes('คน')) unitLabel = 'คน';
        else if (qText.includes('ครั้ง')) unitLabel = 'ครั้ง';
        else unitLabel = 'หน่วย';
      }
    } else {
      answerType = 'year';
    }
  } else if (answerType === 'year_diff' && !unitLabel) {
    unitLabel = 'ปี';
  }

  const shortUnit =
    answerType === 'year'
      ? 'ปี'
      : answerType === 'year_diff'
      ? unitLabel || 'ปี'
      : unitLabel || 'หน่วย';

  return { answerType, unitLabel, shortUnit };
}

export function formatChronoValue(
  value: number,
  round: Pick<RoundConfig, 'answerType' | 'unitLabel' | 'yearUnit' | 'targetYear' | 'questionText' | 'title'>
): string {
  const { answerType, unitLabel } = resolveChronoUnitMeta(round);
  if (answerType === 'year') {
    const era = round.yearUnit === 'BE' ? 'พ.ศ.' : 'ค.ศ.';
    return `${era} ${value}`;
  }
  if (answerType === 'year_diff') {
    return `${value} ${unitLabel || 'ปี'}`;
  }
  return unitLabel ? `${value} ${unitLabel}` : `${value}`;
}

export function formatChronoRevealAnswer(
  value: number,
  round: Pick<RoundConfig, 'answerType' | 'unitLabel' | 'yearUnit' | 'targetYear' | 'questionText' | 'title'>
): string {
  const { answerType, unitLabel } = resolveChronoUnitMeta(round);
  if (answerType === 'year') {
    const era = round.yearUnit === 'BE' ? 'พ.ศ.' : 'ค.ศ.';
    return `${era} ${value}`;
  }
  if (answerType === 'year_diff') {
    return `ห่างกัน ${value} ${unitLabel || 'ปี'}`;
  }
  return unitLabel ? `${value} ${unitLabel}` : `${value}`;
}

export function getChronoShortUnit(
  round: Pick<RoundConfig, 'answerType' | 'unitLabel' | 'yearUnit' | 'targetYear' | 'questionText' | 'title'>
): string {
  return resolveChronoUnitMeta(round).shortUnit;
}

/** What traps and shields do in 2.2. */
export const TRAP_RULES = [
  'โล่ 1 ใบ กันกับดักได้ 1 ลูก',
  'โดน 1 ลูก ทายได้แค่เลขคู่หรือเลขคี่ โดน 2 ลูก ทายได้ทีละ 5 โดน 3 ลูกขึ้นไป ทายได้ทีละ 10',
];

/**
 * What a near miss earns and a far one costs in 2.1 and 2.2. Every question has its own distance. For a gang
 * that a trap hit, it says what the trap changes.
 */
export function describeGuessPay(
  round: RoundConfig,
  teamId?: TeamId
): { near: string; far: string; more: string; trapped?: string } {
  const { nearMiss, lossEvery, lossMax } = getGuessRule(round);
  const unit = getChronoShortUnit(round);
  const isTrapped =
    teamId !== undefined &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    getChronoNetTraps(round, teamId) > 0;
  const times = isTrapped && round.chronoActiveEvent === 'DOUBLE_BLOOD' ? 2 : 1;
  const step = CHRONO_LOSS_PER_UNIT * times;
  return {
    ...(isTrapped && { trapped: 'โดนกับดักอยู่ ถ้าตรงเป๊ะหรือพลาดแค่ 1 ได้ 2 เท่า' }),
    near: `พลาดไม่เกิน ${nearMiss} ${unit} ได้ 300 ฿`,
    far: `พลาดตั้งแต่ ${nearMiss + 1} เสีย ${step} ฿`,
    more: `เพิ่มทีละ ${step} ฿ ทุก ${lossEvery} ${unit} ไม่เกิน ${(lossMax * times).toLocaleString()} ฿`,
  };
}

// ============================================================================
// 1. GAME 2.2 — 12-WEDGE HIGH-ROLLER WHEEL DATA (Equal 30° Angles, Weighted Odds)
// ============================================================================
export const CHRONO_WHEEL_WEDGES: readonly ChronoWheelWedge[] = [
  {
    index: 0,
    name: 'มือเปล่า เกลือล้วน ๆ',
    label: '0 / 0',
    traps: 0,
    shields: 0,
    weight: 5,
    color: '#1e1b2e',
    accentColor: '#94a3b8',
  },
  {
    index: 1,
    name: 'พอประทังชีวิต',
    label: '💣2 🛡️1',
    traps: 2,
    shields: 1,
    weight: 10,
    color: '#2e1065',
    accentColor: '#c084fc',
  },
  {
    index: 2,
    name: 'หลบหลังโล่',
    label: '💣1 🛡️4',
    traps: 1,
    shields: 4,
    weight: 7,
    color: '#0c4a6e',
    accentColor: '#38bdf8',
  },
  {
    index: 3,
    name: 'ปาอย่างเดียว ไม่มีโล่',
    label: '💣7 🛡️0',
    traps: 7,
    shields: 0,
    weight: 9,
    color: '#7f1d1d',
    accentColor: '#f87171',
  },
  {
    index: 4,
    name: 'สายปั่นประสาท',
    label: '💣5 🛡️1',
    traps: 5,
    shields: 1,
    weight: 13,
    color: '#581c87',
    accentColor: '#e879f9',
  },
  {
    index: 5,
    name: 'ขอรอดไว้ก่อน',
    label: '💣2 🛡️3',
    traps: 2,
    shields: 3,
    weight: 9,
    color: '#064e3b',
    accentColor: '#34d399',
  },
  {
    index: 6,
    name: 'พอตัว ลุยได้',
    label: '💣4 🛡️2',
    traps: 4,
    shields: 2,
    weight: 14,
    color: '#1e3a8a',
    accentColor: '#60a5fa',
  },
  {
    index: 7,
    name: 'นักเลงคุมซอย',
    label: '💣6 🛡️1',
    traps: 6,
    shields: 1,
    weight: 11,
    color: '#881337',
    accentColor: '#fb7185',
  },
  {
    index: 8,
    name: 'ป่วนไปหลบไป',
    label: '💣3 🛡️3',
    traps: 3,
    shields: 3,
    weight: 8,
    color: '#134e4a',
    accentColor: '#2dd4bf',
  },
  {
    index: 9,
    name: 'เศรษฐีสายโหด',
    label: '💣6 🛡️2',
    traps: 6,
    shields: 2,
    weight: 7,
    color: '#78350f',
    accentColor: '#fbbf24',
  },
  {
    index: 10,
    name: 'คลังแสงแตก!',
    label: '💣9 🛡️2',
    traps: 9,
    shields: 2,
    weight: 4,
    color: '#991b1b',
    accentColor: '#facc15',
  },
  {
    index: 11,
    name: 'แจ็กพอตเจ้าสัว!',
    label: '💣8 🛡️4',
    traps: 8,
    shields: 4,
    weight: 3,
    color: '#713f12',
    accentColor: '#fef08a',
  },
] as const;

// ============================================================================
// 2. WEIGHTED GACHA ENGINE (11 EFFECTS, TOTAL WEIGHT = 100%)
// ============================================================================
export interface GachaEffectMeta {
  id: ChronoGachaEffectId;
  weight: number;
  title: string;
  subtitle: string;
  badge: string;
  durationMs: number;
}

export const CHRONO_GACHA_EFFECTS: readonly GachaEffectMeta[] = [
  {
    id: 'FALSE_STOP_BOUNCE',
    weight: 20,
    title: 'หยุดหลอกสามรอบ',
    subtitle: 'หยุดปุ๊บ ครามปุสถีบให้ไปต่อ สามหนติด',
    badge: '20%',
    durationMs: 12500,
  },
  {
    id: 'ARROW_TROLL',
    weight: 16,
    title: 'ติดสินบนเข็ม',
    subtitle: 'ล้อหยุดแล้ว แต่ครามปุสเอาทองล่อเข็มให้ย่องไปช่องอื่น',
    badge: '16%',
    durationMs: 12500,
  },
  {
    id: 'BOUNCE',
    weight: 13,
    title: 'หมัดสปริง',
    subtitle: 'นวมติดสปริงต่อยล้อจนแกว่งไปมาเหมือนเยลลี่',
    badge: '13%',
    durationMs: 12000,
  },
  {
    id: 'SLIDE',
    weight: 13,
    title: 'เปลือกกล้วย',
    subtitle: 'ครามปุสโยนเปลือกกล้วยใส่ ล้อลื่นพรืดไปอีก 3 ช่อง',
    badge: '13%',
    durationMs: 12000,
  },
  {
    id: 'TEASE',
    weight: 10,
    title: 'เป่าให้ข้ามเส้น',
    subtitle: 'ซูมเข้าไปที่เข็ม ค้างอยู่ตรงเส้นพอดี ครามปุสเป่าสามที',
    badge: '10%',
    durationMs: 13000,
  },
  {
    id: 'GLITCH',
    weight: 8,
    title: 'โดนแฮ็ก',
    subtitle: 'ภาพกระตุก จอดับ แล้วค่อยกลับมาบอกผล',
    badge: '8%',
    durationMs: 10500,
  },
  {
    id: 'FAKE_OUT',
    weight: 8,
    title: 'รางวัลปลอม',
    subtitle: 'ฉลองใหญ่โตให้ผิดช่อง แล้วค่อยเฉลยว่าหลอก',
    badge: '8%',
    durationMs: 13000,
  },
  {
    id: 'ARROW_CHASE',
    weight: 6,
    title: 'ไล่จับเข็ม',
    subtitle: 'เข็มงอกขาวิ่งหนีรอบวงล้อ ครามปุสวิ่งไล่',
    badge: '6%',
    durationMs: 14000,
  },
  {
    id: 'WEDGE_EXPAND',
    weight: 6,
    title: 'สูบลมจนช่องพอง',
    subtitle: 'ครามปุสสูบลมใส่ช่องที่ได้ จนเบียดช่องอื่นไปถึงเข็ม',
    badge: '6%',
    durationMs: 13000,
  },
] as const;

/** How long the event reel spins on the big screen, and the pause before its rule page opens. */
export const CHRONO_EVENT_SPIN_MS = 6000;
/** How long a freely spinning reel takes to slow down once the Host stops it. */
export const CHRONO_EVENT_STOP_MS = 3500;
export const CHRONO_EVENT_EXPLAIN_DELAY_MS = 900;

export function getSpinSpeedMultiplier(speed?: ChronoSpinSpeed): number {
  if (speed === 'fast') return 0.68;
  if (speed === 'suspense') return 1.45;
  return 1.0;
}

export function getGachaSpinDurationMs(
  effect: ChronoGachaEffectId,
  speed?: ChronoSpinSpeed
): number {
  const base = CHRONO_GACHA_EFFECTS.find((e) => e.id === effect)?.durationMs ?? 5000;
  return Math.round(base * getSpinSpeedMultiplier(speed));
}

/**
 * Pure deterministic Weighted Randomizer for the 10 dramatic Gacha Wheel animations.
 * - If `forcedEffect` is a valid effect ID (and not `'AUTO'`), returns `forcedEffect` immediately.
 * - Excludes any `usedAnimations` already played in the current round so animations never repeat.
 */
export function selectWeightedGachaEffect(
  rngValue: number = Math.random(),
  forcedEffect?: ChronoGachaEffectId | 'AUTO' | null,
  usedAnimations: ChronoGachaEffectId[] = []
): ChronoGachaEffectId {
  if (forcedEffect && forcedEffect !== 'AUTO') {
    const valid = CHRONO_GACHA_EFFECTS.find((e) => e.id === forcedEffect);
    if (valid) return valid.id;
  }

  const usedSet = new Set(usedAnimations);
  const candidates = CHRONO_GACHA_EFFECTS.filter((e) => !usedSet.has(e.id));
  const pool = candidates.length > 0 ? candidates : CHRONO_GACHA_EFFECTS;

  const totalWeight = pool.reduce((sum, e) => sum + e.weight, 0);
  const clampedRng = Math.max(0, Math.min(0.999999, rngValue));
  const roll = clampedRng * totalWeight;

  let cumulative = 0;
  for (const effect of pool) {
    cumulative += effect.weight;
    if (roll < cumulative) {
      return effect.id;
    }
  }
  return pool[0].id;
}

/**
 * Event Timing Rule for Game 2.2:
 * - First 2 questions (e.g. tj-4, tj-5 / demo-tj-4, demo-tj-5): Resolve Event BEFORE placing/answering.
 * - Final question (e.g. tj-6 / demo-tj-6): Resolve Event AFTER placing/answering.
 */
export function shouldSpinChronoEventBeforeQuestion(round: RoundConfig): boolean {
  const pid = round.presetId || '';
  if (pid.endsWith('-6')) {
    return false;
  }
  return true;
}

/**
 * Returns the exact enforced phase sequence for Game 2.2 sub-rounds:
 * - 2.2.1 & 2.2.2: Spin Wheel -> Event -> Bomb/Shield Placement -> Kill Feed -> Answer
 * - 2.2.3 (final): Spin Wheel -> Bomb/Shield Placement FIRST -> Event AFTER -> Kill Feed -> Answer
 */
export function getChronoSub2PhaseSequence(
  round: RoundConfig
): Array<'SPIN_WHEEL' | 'GAME2_2_EVENT' | 'GAME2_2_TACTICAL_ALLOCATE' | 'GAME2_2_TACTICAL_REVEAL' | 'YEAR_GUESS'> {
  return shouldSpinChronoEventBeforeQuestion(round)
    ? ['SPIN_WHEEL', 'GAME2_2_EVENT', 'GAME2_2_TACTICAL_ALLOCATE', 'GAME2_2_TACTICAL_REVEAL', 'YEAR_GUESS']
    : ['SPIN_WHEEL', 'GAME2_2_TACTICAL_ALLOCATE', 'GAME2_2_EVENT', 'GAME2_2_TACTICAL_REVEAL', 'YEAR_GUESS'];
}

/**
 * Returns the starting phase when continuing to the next Game 2.2 question
 * after teams have already spun the 12-wedge wheel:
 * - 2.2.1 & 2.2.2: start at `GAME2_2_EVENT` (Event before Bombs)
 * - 2.2.3: start at `PRE_TRAP_WARNING`, which announces that the bombs now come before the Event
 */
export function getInitialContinuingSub2Phase(
  round: RoundConfig
): 'GAME2_2_EVENT' | 'PRE_TRAP_WARNING' {
  return shouldSpinChronoEventBeforeQuestion(round)
    ? 'GAME2_2_EVENT'
    : 'PRE_TRAP_WARNING';
}

/**
 * Pure deterministic wheel wedge selector (`0..11`).
 */
export function selectWheelWedgeIndex(rngValue: number = Math.random()): number {
  const clamped = Math.max(0, Math.min(0.999999, rngValue));
  const totalWeight = CHRONO_WHEEL_WEDGES.reduce((sum, w) => sum + (w.weight ?? 1), 0);
  let threshold = clamped * totalWeight;
  for (let i = 0; i < CHRONO_WHEEL_WEDGES.length; i += 1) {
    threshold -= CHRONO_WHEEL_WEDGES[i].weight ?? 1;
    if (threshold < 0) return i;
  }
  return CHRONO_WHEEL_WEDGES.length - 1;
}

// ============================================================================
// 2B. GAME 2.2 — DETERMINISTIC PARITY LOCK & SLIDER SNAPPING / VALIDATION
// ============================================================================
export type ChronoParityLock = 'EVEN' | 'ODD';

/**
 * Resolves a deterministic round index from a `RoundConfig` or explicit numeric/string identifier
 * so `(roundIndex, teamId)` always produces the exact same locked parity on `/admin`, `/display`, and `/play`
 * with zero extra fields in `STATE_SYNC`.
 */
export function resolveChronoRoundIndex(
  roundOrIndex?: RoundConfig | number | string | null
): number {
  if (typeof roundOrIndex === 'number' && Number.isFinite(roundOrIndex)) {
    return Math.max(0, Math.trunc(roundOrIndex));
  }
  const key =
    typeof roundOrIndex === 'string'
      ? roundOrIndex
      : roundOrIndex?.presetId || roundOrIndex?.id || '0';
  const match = String(key).match(/(\d+)/);
  if (match) {
    return parseInt(match[1], 10);
  }
  let hash = 0;
  const str = String(key);
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Pure deterministic parity lock (`'EVEN' | 'ODD'`) for a trapped team per `(roundIndex, teamId)`.
 * - Guarantees a balanced mix of `'EVEN'` and `'ODD'` across teams and rounds.
 * - Requires zero extra fields in `STATE_SYNC` (< 3 KB payload preserved).
 */
export function getDeterministicLockedParity(
  roundOrIndex: RoundConfig | number | string | null | undefined,
  teamId: TeamId
): ChronoParityLock {
  const roundIdx = resolveChronoRoundIndex(roundOrIndex);
  const teamNum =
    teamId === 'team1'
      ? 1
      : teamId === 'team2'
      ? 2
      : teamId === 'team3'
      ? 3
      : 4;
  return (roundIdx + teamNum) % 2 === 0 ? 'EVEN' : 'ODD';
}

export interface ChronoSliderBounds {
  lockedParity: ChronoParityLock | null;
  step: 1 | 2 | 5 | 10;
  sliderMin: number;
  sliderMax: number;
  defaultYear: number;
}

/**
 * Computes the constrained slider bounds (`sliderMin`, `sliderMax`, `step`) and snapped default year
 * for a team in Game 2.2 based on their `netTrapsReceived`:
 * - `0` traps: `lockedParity = null`, `step = 1`
 * - `1` trap: `lockedParity = 'EVEN' | 'ODD'`, `step = 2` (strictly locked to even-only or odd-only years, no toggle!)
 * - `2` traps: `lockedParity = null`, `step = 5` (multiples of 5, e.g., 1995, 2000, 2005...)
 * - `3+` traps: `lockedParity = null`, `step = 10` (multiples of 10, e.g., 1990, 2000, 2010...)
 */
export function computeChronoSliderBounds(
  round: RoundConfig,
  teamId: TeamId,
  netTrapsOverride?: number
): ChronoSliderBounds {
  const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2520 : 1980);
  const maxY = round.yearMax ?? (round.yearUnit === 'BE' ? 2569 : 2026);
  const isSub2Trap =
    round.gameStage === 'TIMEJINX' && round.chronoSubRound === 'CHRONO_SUB2_TRAP';
  const netTraps =
    typeof netTrapsOverride === 'number'
      ? netTrapsOverride
      : isSub2Trap
      ? getChronoNetTraps(round, teamId)
      : 0;

  if (netTraps <= 0) {
    return {
      lockedParity: null,
      step: 1,
      sliderMin: minY,
      sliderMax: maxY,
      defaultYear: minY,
    };
  }

  if (netTraps === 1) {
    const lockedParity = getDeterministicLockedParity(round, teamId);
    const step = 2;
    const parityBit = lockedParity === 'EVEN' ? 0 : 1;
    const sliderMin = Math.abs(minY % 2) === parityBit ? minY : minY + 1;
    const stepsCount = sliderMaxSteps(sliderMin, maxY, step);
    const sliderMax = sliderMin + stepsCount * step;
    const defaultYear = sliderMin;

    return {
      lockedParity,
      step,
      sliderMin,
      sliderMax,
      defaultYear,
    };
  }

  // netTraps === 2 -> step = 5 (หาร 5 ลงตัว) | netTraps >= 3 -> step = 10 (หาร 10 ลงตัว)
  const step = getChronoSliderStep(netTraps); // 5 or 10
  const firstMultiple = Math.ceil(minY / step) * step;
  const lastMultiple = Math.floor(maxY / step) * step;
  const sliderMin = firstMultiple <= maxY ? firstMultiple : minY;
  const sliderMax =
    lastMultiple >= sliderMin
      ? lastMultiple
      : sliderMin + sliderMaxSteps(sliderMin, maxY, step) * step;

  const defaultYear = sliderMin;

  return {
    lockedParity: null,
    step,
    sliderMin,
    sliderMax,
    defaultYear,
  };
}

function sliderMaxSteps(sliderMin: number, maxY: number, step: number): number {
  if (maxY <= sliderMin) return 0;
  return Math.floor((maxY - sliderMin) / step);
}

export function snapChronoYearToGrid(
  year: number,
  sliderMin: number,
  sliderMax: number,
  step: number
): number {
  if (sliderMax <= sliderMin) return sliderMin;
  const clamped = Math.min(sliderMax, Math.max(sliderMin, Math.round(year)));
  const index = Math.round((clamped - sliderMin) / step);
  const snapped = sliderMin + index * step;
  return Math.min(sliderMax, Math.max(sliderMin, snapped));
}

/**
 * Pure helper to snap and validate any candidate year for `(round, teamId)` in Game 2.
 * Ensures the returned year always satisfies the team's deterministic parity lock and step grid.
 */
export function snapAndValidateChronoYear(
  round: RoundConfig,
  teamId: TeamId,
  candidateYear: number,
  netTrapsOverride?: number
): {
  snappedYear: number;
  isValid: boolean;
  lockedParity: ChronoParityLock | null;
  step: 1 | 2 | 5 | 10;
} {
  const bounds = computeChronoSliderBounds(round, teamId, netTrapsOverride);
  const numericYear = Number(candidateYear);
  if (!Number.isFinite(numericYear)) {
    return {
      snappedYear: bounds.defaultYear,
      isValid: false,
      lockedParity: bounds.lockedParity,
      step: bounds.step,
    };
  }
  const intYear = Math.trunc(numericYear);
  const snappedYear = snapChronoYearToGrid(
    intYear,
    bounds.sliderMin,
    bounds.sliderMax,
    bounds.step
  );
  const inRange = intYear >= bounds.sliderMin && intYear <= bounds.sliderMax;
  const onStepGrid = (intYear - bounds.sliderMin) % bounds.step === 0;
  const matchesParity =
    bounds.lockedParity === null ||
    (bounds.lockedParity === 'EVEN' ? intYear % 2 === 0 : Math.abs(intYear % 2) === 1);

  return {
    snappedYear,
    isValid: inRange && onStepGrid && matchesParity && intYear === snappedYear,
    lockedParity: bounds.lockedParity,
    step: bounds.step,
  };
}

// ============================================================================
// 3. BRUTAL RANDOM PRE-TACTICAL EVENTS (8 EVENTS + SMART ELIGIBILITY FILTER)
// ============================================================================
export interface ChronoBrutalEventMeta {
  id: ChronoBrutalEventId;
  icon: string;
  title: string;
  ruleSummary: string;
  timing: 'IMMEDIATE' | 'TACTICAL_RULE' | 'QUESTION_MODIFIER';
}

export const CHRONO_BRUTAL_EVENTS: readonly ChronoBrutalEventMeta[] = [
  {
    id: 'HOARDER_TAX',
    icon: '💸',
    title: 'ภาษีคนตุนของ',
    ruleSummary:
      'แก๊งไหนมีกับดักกับโล่รวมกันเกิน 8 ชิ้น ข้าริบ 2 ชิ้น เอากับดักก่อน ไม่พอค่อยเอาโล่',
    timing: 'IMMEDIATE',
  },
  {
    id: 'MANDATORY_MAYHEM',
    icon: '🧨',
    title: 'กฎบังคับสาด',
    ruleSummary:
      'มีกับดัก 3 ลูกขึ้นไปแล้วไม่ยอมปาเลย ข้าริบ 300 ฿',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'MIRROR_CURSE',
    icon: '🪞',
    title: 'คำสาปสะท้อนกลับ',
    ruleSummary:
      'ใครปาใส่แก๊งเดียวกันตั้งแต่ 3 ลูก จะเด้งกลับมาหาตัวเอง 1 ลูก โล่ก็กันไม่อยู่',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'SHIELD_SHATTER',
    icon: '🔨',
    title: 'โล่เปราะบาง',
    ruleSummary:
      'ข้อนี้ยกโล่ได้ใบเดียว ใครโลภยกเกิน โล่แตกหมดทุกใบ',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'RICHEST_TARGET',
    icon: '👑',
    title: 'หมายหัวคนรวย',
    ruleSummary:
      'แก๊งที่รวยที่สุด ข้อนี้ห้ามยกโล่ ถ้ารวยเท่ากันก็โดนหมด',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'KRAMPUS_REDISTRIBUTION',
    icon: '⚖️',
    title: 'ปล้นคนรวยแจกคนจน',
    ruleSummary:
      'ถ้าแก๊งของเยอะสุดมีมากกว่าแก๊งของน้อยสุดตั้งแต่ 5 ชิ้น ต้องแบ่งให้ 2 ชิ้น',
    timing: 'IMMEDIATE',
  },
  {
    id: 'DOUBLE_BLOOD',
    icon: '🩸',
    title: 'คืนเลือดเดือด',
    ruleSummary:
      'ข้อนี้ใครโดนกับดักแล้วยังทายพลาดจนเสียเงิน ข้าริบ 2 เท่า',
    timing: 'QUESTION_MODIFIER',
  },
  {
    id: 'TRAP_SWAP',
    icon: '🔄',
    title: 'สลับกระเป๋ากับดัก',
    ruleSummary:
      'แก๊งที่มีกับดักเยอะสุดกับน้อยสุด ต้องสลับกับดักกันเดี๋ยวนี้',
    timing: 'IMMEDIATE',
  },
] as const;

export function getChronoBrutalEventMeta(
  eventId?: ChronoBrutalEventId | null
): ChronoBrutalEventMeta | null {
  if (!eventId) return null;
  return CHRONO_BRUTAL_EVENTS.find((e) => e.id === eventId) || null;
}

/**
 * Checks whether a team is currently ranked #1 (or tied #1) in Holy Coins.
 * Used to enforce `RICHEST_TARGET` (all Rank #1 teams cannot activate shields).
 */
export function isTeamRichestRank1(
  teams: Record<TeamId, KrampusGameState['teams'][TeamId]>,
  teamId: TeamId
): boolean {
  const maxCoins = Math.max(...TEAM_ORDER.map((id) => teams[id].coins));
  return teams[teamId].coins === maxCoins;
}

/**
 * Smart Eligibility Filter: Returns true ONLY if at least one active team
 * currently satisfies the trigger condition for `eventId` so an event is never wasted.
 */
export function isBrutalEventEligible(
  state: KrampusGameState,
  eventId: ChronoBrutalEventId
): boolean {
  const activeTeams = getActiveTeamIds(state.teams);
  if (activeTeams.length === 0) return true;

  const quotas = state.round.chronoQuotas || {};
  const shields = state.round.chronoShieldInventory || {};
  const getTraps = (tid: TeamId) => Math.max(0, quotas[tid] ?? 0);
  const getShields = (tid: TeamId) => Math.max(0, shields[tid] ?? 0);
  const getTotal = (tid: TeamId) => getTraps(tid) + getShields(tid);

  switch (eventId) {
    case 'HOARDER_TAX':
      return activeTeams.some((tid) => getTotal(tid) > 8);
    case 'MANDATORY_MAYHEM':
      return activeTeams.some((tid) => getTraps(tid) >= 3);
    case 'MIRROR_CURSE':
      return activeTeams.some((tid) => getTraps(tid) > 2);
    case 'SHIELD_SHATTER':
      return activeTeams.some((tid) => getShields(tid) > 1);
    case 'RICHEST_TARGET':
      return activeTeams.some(
        (tid) => isTeamRichestRank1(state.teams, tid) && getShields(tid) >= 1
      );
    case 'KRAMPUS_REDISTRIBUTION': {
      const totals = activeTeams.map(getTotal);
      const maxTotal = Math.max(...totals);
      const minTotal = Math.min(...totals);
      return maxTotal - minTotal >= 5;
    }
    case 'DOUBLE_BLOOD':
      return activeTeams.some((tid) => getTraps(tid) >= 1);
    case 'TRAP_SWAP': {
      const trapCounts = activeTeams.map(getTraps);
      const maxTraps = Math.max(...trapCounts);
      const minTraps = Math.min(...trapCounts);
      return maxTraps > minTraps;
    }
    default:
      return true;
  }
}

/** Whether an event drawn after the throwing would change anything for at least one gang. */
function doesEventHitThrows(state: KrampusGameState, eventId: ChronoBrutalEventId): boolean {
  const { chronoTrapsPlaced: placed, chronoShieldsActivated: raised, chronoQuotas: quotas } = state.round;
  return getActiveTeamIds(state.teams).some((tid) => {
    const throws = Object.values(placed?.[tid] ?? {}).map((n) => n ?? 0);
    const thrown = throws.reduce((sum, n) => sum + n, 0);
    switch (eventId) {
      case 'MANDATORY_MAYHEM':
        return (quotas?.[tid] ?? 0) >= 3 && thrown === 0;
      case 'MIRROR_CURSE':
        return throws.some((n) => n > 2);
      case 'SHIELD_SHATTER':
        return (raised?.[tid] ?? 0) > 1;
      case 'RICHEST_TARGET':
        return (raised?.[tid] ?? 0) > 0 && isTeamRichestRank1(state.teams, tid);
      case 'DOUBLE_BLOOD':
        return thrown > 0;
      default:
        return false;
    }
  });
}

/**
 * Returns all currently eligible Brutal Events (excluding already-used events when possible).
 */
export function getEligibleBrutalEvents(
  state?: KrampusGameState,
  usedEvents: ChronoBrutalEventId[] = []
): ChronoBrutalEventMeta[] {
  const usedSet = new Set(usedEvents);
  if (state && !shouldSpinChronoEventBeforeQuestion(state.round)) {
    // Drawn after the throwing: only events that still change what was thrown
    const late = CHRONO_BRUTAL_EVENTS.filter((e) => e.timing !== 'IMMEDIATE');
    const biting = late.filter((e) => doesEventHitThrows(state, e.id));
    const unusedBiting = biting.filter((e) => !usedSet.has(e.id));
    if (unusedBiting.length > 0) return unusedBiting;
    if (biting.length > 0) return biting;
    const unused = late.filter((e) => !usedSet.has(e.id));
    return unused.length > 0 ? unused : late;
  }
  if (!state) {
    const unused = CHRONO_BRUTAL_EVENTS.filter((e) => !usedSet.has(e.id));
    return unused.length > 0 ? [...unused] : [...CHRONO_BRUTAL_EVENTS];
  }

  const eligibleUnused = CHRONO_BRUTAL_EVENTS.filter(
    (e) => !usedSet.has(e.id) && isBrutalEventEligible(state, e.id)
  );
  if (eligibleUnused.length > 0) return [...eligibleUnused];

  const eligibleAny = CHRONO_BRUTAL_EVENTS.filter((e) =>
    isBrutalEventEligible(state, e.id)
  );
  if (eligibleAny.length > 0) return [...eligibleAny];

  const unusedFallback = CHRONO_BRUTAL_EVENTS.filter((e) => !usedSet.has(e.id));
  return unusedFallback.length > 0 ? [...unusedFallback] : [...CHRONO_BRUTAL_EVENTS];
}

/**
 * Draws an eligible, unused Brutal Pre-Tactical Event for Game 2.2.
 */
export function drawUnusedBrutalEvent(
  usedEvents: ChronoBrutalEventId[] = [],
  rngValue: number = Math.random(),
  state?: KrampusGameState
): ChronoBrutalEventId {
  const pool = getEligibleBrutalEvents(state, usedEvents);
  const clamped = Math.max(0, Math.min(0.999999, rngValue));
  const idx = Math.floor(clamped * pool.length);
  return pool[idx].id;
}

/**
 * Settles an in-flight `SPINNING` wheel result (`SPINNING` -> `SETTLED`),
 * committing the won `{ traps, shields }` to `chronoQuotas` and `chronoShieldInventory`,
 * recording `chronoSpunWedges[teamId]`, and advancing `chronoSpinIndex`.
 */
export function settleChronoWheelSpinToState(next: KrampusGameState): boolean {
  const r = next.round;
  const lastSpin = r.chronoLastSpin;
  if (!lastSpin) return false;

  const { teamId, targetWedgeIndex } = lastSpin;
  const awardedWedgeIndex = targetWedgeIndex;
  const wedge = CHRONO_WHEEL_WEDGES[awardedWedgeIndex] || CHRONO_WHEEL_WEDGES[0];
  const activeTeams = getActiveTeamIds(next.teams);
  const spinOrder =
    r.chronoSpinOrder && r.chronoSpinOrder.length > 0 ? r.chronoSpinOrder : activeTeams;
  const spinIdx = r.chronoSpinIndex ?? 0;

  r.chronoSpinOrder = spinOrder;
  r.chronoSpunWedges = {
    ...(r.chronoSpunWedges || {}),
    [teamId]: awardedWedgeIndex,
  };
  r.chronoQuotas = {
    ...(r.chronoQuotas || {}),
    [teamId]: wedge.traps,
  };
  r.chronoShieldInventory = {
    ...(r.chronoShieldInventory || {}),
    [teamId]: wedge.shields,
  };
  r.chronoShields = {
    ...(r.chronoShields || {}),
    [teamId]: 0,
  };
  r.chronoSpinStatus = 'SETTLED';
  r.chronoLastSpin = {
    ...lastSpin,
    status: 'SETTLED',
  };

  // Advance spin index to the next unspun team in spinOrder
  const nextUnspunIdx = spinOrder.findIndex(
    (tid, idx) => idx > spinIdx && r.chronoSpunWedges?.[tid] === undefined
  );
  if (nextUnspunIdx !== -1) {
    r.chronoSpinIndex = nextUnspunIdx;
  } else {
    const anyRemainingIdx = spinOrder.findIndex(
      (tid) => r.chronoSpunWedges?.[tid] === undefined
    );
    r.chronoSpinIndex = anyRemainingIdx !== -1 ? anyRemainingIdx : spinOrder.length;
  }

  return true;
}

/**
 * Starts (and optionally settles) a wheel spin for `teamId` during Game 2.2 `SPIN_WHEEL` phase.
 * - When `options.deferSettle === true` (Anti-Spoiler Mode):
 *   Sets `chronoSpinStatus = 'SPINNING'` and records `chronoLastSpin`, but holds off on committing
 *   `chronoQuotas[teamId]` & `chronoShieldInventory[teamId]` until `settleChronoWheelSpinToState` is called!
 * - When `options.deferSettle` is omitted/false:
 *   Commits immediately (`SETTLED`) for backwards-compatible synchronous unit tests & instant overrides.
 */
export function applyChronoWheelSpinToState(
  next: KrampusGameState,
  teamId: TeamId,
  now: number,
  options?: {
    rngWedge?: number;
    rngEffect?: number;
    forcedWedgeIndex?: number;
    forcedEffect?: ChronoGachaEffectId | 'AUTO' | null;
    force?: boolean;
    deferSettle?: boolean;
  }
): { ok: boolean; spinResult?: ChronoSpinResult } {
  const r = next.round;
  if (r.gameStage !== 'TIMEJINX' || r.chronoSubRound !== 'CHRONO_SUB2_TRAP') {
    return { ok: false };
  }
  // Block wheel spinning while Game 2.2 Demo/Rules slide is open
  if (r.isDemoOpen === true || r.briefingOpen === true) {
    return { ok: false };
  }

  // If a previous spin was still SPINNING for another team, settle it first before validating turn
  if (r.chronoSpinStatus === 'SPINNING' && r.chronoLastSpin) {
    if (!options?.force && r.chronoLastSpin.teamId === teamId) {
      return { ok: false };
    }
    settleChronoWheelSpinToState(next);
  }

  const activeTeams = getActiveTeamIds(next.teams);
  const spinOrder =
    r.chronoSpinOrder && r.chronoSpinOrder.length > 0 ? r.chronoSpinOrder : activeTeams;
  const spinIdx = r.chronoSpinIndex ?? 0;
  const currentTurnTid = r.wheelActiveTeamId || spinOrder[spinIdx];

  if (!options?.force) {
    if (r.chronoPhase !== 'SPIN_WHEEL') return { ok: false };
    if (r.wheelSpinUnlocked === false) return { ok: false };
    if (currentTurnTid && currentTurnTid !== teamId) return { ok: false };
    if (r.chronoSpunWedges && r.chronoSpunWedges[teamId] !== undefined) {
      return { ok: false };
    }
  }

  // Immediately lock wheel gate after spin starts so the next team cannot spin prematurely
  r.wheelSpinUnlocked = false;
  r.wheelActiveTeamId = teamId;

  const targetWedgeIndex =
    typeof options?.forcedWedgeIndex === 'number' &&
    options.forcedWedgeIndex >= 0 &&
    options.forcedWedgeIndex < CHRONO_WHEEL_WEDGES.length
      ? options.forcedWedgeIndex
      : selectWheelWedgeIndex(options?.rngWedge);

  const effectiveForced =
    options?.forcedEffect !== undefined ? options.forcedEffect : r.chronoForcedGachaEffect;
  const usedAnimations = r.chronoUsedAnimations || [];
  const gachaEffect = selectWeightedGachaEffect(options?.rngEffect, effectiveForced, usedAnimations);
  const durationMs = getGachaSpinDurationMs(gachaEffect, r.chronoSpinSpeed);
  const lockedArrowDeg = gachaEffect === 'ARROW_TROLL' ? 60 : undefined;

  r.chronoSpinOrder = spinOrder;
  r.chronoUsedAnimations = Array.from(new Set([...usedAnimations, gachaEffect]));
  const spinResult: ChronoSpinResult = {
    teamId,
    targetWedgeIndex,
    ...(typeof lockedArrowDeg === 'number' ? { lockedArrowDeg } : {}),
    gachaEffect,
    spinId: `spin-${teamId}-${now}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    durationMs,
    status: options?.deferSettle ? 'SPINNING' : 'SETTLED',
  };
  r.chronoLastSpin = spinResult;

  if (options?.deferSettle) {
    r.chronoSpinStatus = 'SPINNING';
  } else {
    settleChronoWheelSpinToState(next);
  }

  return { ok: true, spinResult: r.chronoLastSpin };
}

/**
 * Admin-gated turn unlock for Game 2.2 Wheel Spin:
 * Explicitly unlocks ONLY the next unspun team (or specified teamId) to spin on `/play`.
 */
export function unlockChronoWheelTeamToState(
  next: KrampusGameState,
  targetTeamId?: TeamId
): TeamId | null {
  const r = next.round;
  if (r.gameStage !== 'TIMEJINX' || r.chronoSubRound !== 'CHRONO_SUB2_TRAP') {
    return null;
  }
  if (r.chronoSpinStatus === 'SPINNING') {
    settleChronoWheelSpinToState(next);
  }
  const activeTeams = getActiveTeamIds(next.teams);
  const spinOrder =
    r.chronoSpinOrder && r.chronoSpinOrder.length > 0 ? r.chronoSpinOrder : activeTeams;
  const spun = r.chronoSpunWedges || {};
  const nextTid =
    targetTeamId && spinOrder.includes(targetTeamId)
      ? targetTeamId
      : spinOrder.find((tid) => spun[tid] === undefined) ?? null;

  r.chronoSpinOrder = spinOrder;
  r.briefingOpen = false;
  r.isDemoOpen = false;
  r.chronoPhase = 'SPIN_WHEEL';
  if (!nextTid) {
    r.wheelActiveTeamId = null;
    r.wheelSpinUnlocked = false;
    return null;
  }
  const idx = spinOrder.indexOf(nextTid);
  if (idx >= 0) r.chronoSpinIndex = idx;
  r.wheelActiveTeamId = nextTid;
  r.wheelSpinUnlocked = true;
  return nextTid;
}

/**
 * Pure helper: Applies immediate inventory mutations when a Brutal Pre-Tactical Event
 * is drawn at the start of a Game 2.2 round (`GAME2_2_EVENT`).
 * - `HOARDER_TAX`: If `(traps + shields) > 8`, confiscate 2 items (traps first, shields as fallback).
 * - `KRAMPUS_REDISTRIBUTION`: If `(maxTotalItems - minTotalItems) >= 5`, transfer 2 items from richest inventory to poorest inventory (breaking ties via Holy Coins: richest gives, poorest receives).
 * - `TRAP_SWAP`: Team with most remaining traps and team with fewest remaining traps swap their trap counts (breaking ties via Holy Coins: richest gives, poorest receives).
 */
export function applyBrutalPreTacticalEvent(
  next: KrampusGameState,
  eventId: ChronoBrutalEventId,
  options?: { preservePlacements?: boolean }
): { logs: string[] } {
  const r = next.round;
  const preservePlacements =
    options?.preservePlacements ??
    (r.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
      r.chronoPhase === 'TRAP_PLACEMENT' ||
      Object.keys(r.chronoTrapsPlaced || {}).length > 0 ||
      Object.keys(r.chronoShieldsActivated || {}).length > 0);
  // Ensure any lingering SPINNING wheel spin is settled before event evaluation
  if (r.chronoSpinStatus === 'SPINNING') {
    settleChronoWheelSpinToState(next);
  }

  const activeTeams = getActiveTeamIds(next.teams);
  const quotas: Partial<Record<TeamId, number>> = { ...(r.chronoQuotas || {}) };
  const shields: Partial<Record<TeamId, number>> = { ...(r.chronoShieldInventory || {}) };
  activeTeams.forEach((tid) => {
    quotas[tid] = Math.max(0, quotas[tid] ?? 0);
    shields[tid] = Math.max(0, shields[tid] ?? 0);
  });

  const logs: string[] = [];

  if (eventId === 'HOARDER_TAX') {
    for (const tid of activeTeams) {
      const tCount = quotas[tid] ?? 0;
      const sCount = shields[tid] ?? 0;
      const total = tCount + sCount;
      if (total > 8) {
        let toRemove = 2;
        const removedTraps = Math.min(tCount, toRemove);
        quotas[tid] = tCount - removedTraps;
        toRemove -= removedTraps;
        const removedShields = Math.min(sCount, toRemove);
        shields[tid] = sCount - removedShields;
        logs.push(
          `💸 ${next.teams[tid].name} มีของตั้ง ${total} ชิ้น ข้าริบ${
            removedTraps > 0 ? `กับดัก ${removedTraps} ลูก` : ''
          }${removedShields > 0 ? `โล่ ${removedShields} ใบ` : ''}`
        );
      }
    }
    if (logs.length === 0) {
      logs.push('💸 ไม่มีใครมีของเกิน 8 ชิ้น รอดกันไปหมด~');
    }
  } else if (eventId === 'KRAMPUS_REDISTRIBUTION') {
    const entries = activeTeams.map((tid) => ({
      tid,
      total: (quotas[tid] ?? 0) + (shields[tid] ?? 0),
      coins: next.teams[tid]?.coins ?? 0,
      number: next.teams[tid]?.number ?? 0,
    }));

    // Donor (most items -> tie-breaker: most coins -> team number)
    const donors = [...entries].sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.coins !== a.coins) return b.coins - a.coins;
      return a.number - b.number;
    });

    // Recipient (fewest items -> tie-breaker: fewest coins -> team number)
    const recipients = [...entries].sort((a, b) => {
      if (a.total !== b.total) return a.total - b.total;
      if (a.coins !== b.coins) return a.coins - b.coins;
      return a.number - b.number;
    });

    const richest = donors[0];
    const poorest = recipients.find((e) => e.tid !== richest?.tid) || recipients[0];

    if (richest && poorest && richest.tid !== poorest.tid && richest.total - poorest.total >= 5) {
      let toTransfer = 2;
      const fromTraps = quotas[richest.tid] ?? 0;
      const movedTraps = Math.min(fromTraps, toTransfer);
      quotas[richest.tid] = fromTraps - movedTraps;
      quotas[poorest.tid] = (quotas[poorest.tid] ?? 0) + movedTraps;
      toTransfer -= movedTraps;

      const fromShields = shields[richest.tid] ?? 0;
      const movedShields = Math.min(fromShields, toTransfer);
      shields[richest.tid] = fromShields - movedShields;
      shields[poorest.tid] = (shields[poorest.tid] ?? 0) + movedShields;

      logs.push(
        `⚖️ ${next.teams[richest.tid].name} มีของตั้ง ${richest.total} ชิ้น ต้องแบ่ง${
          movedTraps > 0 ? `กับดัก ${movedTraps} ลูก` : ''
        }${movedShields > 0 ? `โล่ ${movedShields} ใบ` : ''} ให้ ${next.teams[poorest.tid].name} ที่มีแค่ ${
          poorest.total
        } ชิ้น`
      );
    } else {
      logs.push('⚖️ มีของพอ ๆ กันทุกแก๊ง ข้อนี้ไม่ต้องแบ่ง');
    }
  } else if (eventId === 'TRAP_SWAP') {
    const entries = activeTeams.map((tid) => ({
      tid,
      traps: quotas[tid] ?? 0,
      coins: next.teams[tid]?.coins ?? 0,
      number: next.teams[tid]?.number ?? 0,
    }));

    // Most traps -> tie-breaker: most coins (richest gives)
    const mostSorted = [...entries].sort((a, b) => {
      if (b.traps !== a.traps) return b.traps - a.traps;
      if (b.coins !== a.coins) return b.coins - a.coins;
      return a.number - b.number;
    });

    // Fewest traps -> tie-breaker: fewest coins (poorest receives)
    const leastSorted = [...entries].sort((a, b) => {
      if (a.traps !== b.traps) return a.traps - b.traps;
      if (a.coins !== b.coins) return a.coins - b.coins;
      return a.number - b.number;
    });

    const most = mostSorted[0];
    const least = leastSorted.find((e) => e.tid !== most?.tid) || leastSorted[0];
    if (most && least && most.tid !== least.tid && most.traps !== least.traps) {
      quotas[most.tid] = least.traps;
      quotas[least.tid] = most.traps;
      logs.push(
        `🔄 ${next.teams[most.tid].name} สลับกับดักกับ ${next.teams[least.tid].name} ตอนนี้เหลือ ${least.traps} ลูก กับ ${most.traps} ลูก`
      );
    } else {
      logs.push('🔄 กับดักเท่ากันหมดทุกแก๊ง ไม่มีอะไรให้สลับ');
    }
  } else {
    const meta = getChronoBrutalEventMeta(eventId);
    if (meta) {
      logs.push(`${meta.icon} ${meta.title}: ${meta.ruleSummary}`);
    }
  }

  r.chronoActiveEvent = eventId;
  r.chronoUsedEvents = Array.from(new Set([...(r.chronoUsedEvents || []), eventId]));
  r.chronoQuotas = quotas;
  r.chronoShieldInventory = shields;
  if (!preservePlacements) {
    r.chronoShields = {};
    r.chronoShieldsActivated = {};
    r.chronoTrapsPlaced = {};
  }
  r.chronoTrueTraps = {};
  r.chronoKillFeed = [];
  r.chronoRawAttacks = [];
  r.chronoEventEffects = [];
  r.chronoTeamSummaries = {};
  r.chronoEventLogs = logs;
  r.chronoPhase = 'GAME2_2_EVENT';

  return { logs };
}

/**
 * Resolves the Tactical Allocation phase (`GAME2_2_TACTICAL_ALLOCATE` -> `GAME2_2_TACTICAL_REVEAL` or `YEAR_GUESS`):
 * - Deducts thrown traps from `chronoQuotas` and activated shields from `chronoShieldInventory`.
 * - Enforces Brutal Tactical Rules:
 *   - `MANDATORY_MAYHEM`: If team had `trapsBefore >= 3` and threw `0` traps -> `-300 ฿` penalty.
 *   - `MIRROR_CURSE`: If team threw `> 2` traps at the same target -> `1 True Trap` bounces back onto the sender (bypasses sender's shields!).
 *   - `SHIELD_SHATTER`: If team activated `> 1` shield -> their effective shields shatter to `0`.
 *   - `RICHEST_TARGET`: All Rank #1 team(s) in Holy Coins have `effectiveShields = 0`.
 * - Generates structured `chronoKillFeed` entries for the Esports Battle Kill Feed UI.
 * - If `r.chronoShowTacticalReveal === false`, skips `GAME2_2_TACTICAL_REVEAL` and transitions directly to `YEAR_GUESS`.
 */
export function resolveChronoTacticalPhase(next: KrampusGameState): {
  logs: string[];
  killFeed: ChronoKillFeedEntry[];
  rawAttacks: ChronoRawAttack[];
  eventEffects: ChronoTacticalEventEffect[];
  teamSummaries: Record<string, ChronoTeamTacticalSummary>;
} {
  const r = next.round;
  const activeTeams = getActiveTeamIds(next.teams);
  const activeEvent = r.chronoActiveEvent;
  const logs: string[] = [];
  const killFeed: ChronoKillFeedEntry[] = [];
  const rawAttacks: ChronoRawAttack[] = [];
  const eventEffects: ChronoTacticalEventEffect[] = [];

  const quotas: Partial<Record<TeamId, number>> = { ...(r.chronoQuotas || {}) };
  const shieldInv: Partial<Record<TeamId, number>> = { ...(r.chronoShieldInventory || {}) };
  const placedMap: Partial<Record<TeamId, Partial<Record<TeamId, number>>>> = structuredClone(
    r.chronoTrapsPlaced || {}
  );
  const activatedShields: Partial<Record<TeamId, number>> = {
    ...(r.chronoShieldsActivated || {}),
  };
  const resolvedActivatedShields: Partial<Record<TeamId, number>> = {};
  const effectiveShields: Partial<Record<TeamId, number>> = {};
  const trueTraps: Partial<Record<TeamId, number>> = {};

  // 0. Snapshot exact pre-shield (and pre-reflection) raw trap throws per (fromTeamId, toTeamId) pair
  for (const tid of activeTeams) {
    const submittedAllocs = placedMap[tid] || {};
    for (const targetTid of activeTeams) {
      if (targetTid === tid) continue;
      const rawCount = Math.max(0, Math.floor(Number(submittedAllocs[targetTid] ?? 0)));
      if (rawCount > 0) {
        rawAttacks.push({
          fromTeamId: tid,
          toTeamId: targetTid,
          count: rawCount,
        });
      }
    }
  }

  for (const tid of activeTeams) {
    const trapsBefore = Math.max(0, quotas[tid] ?? 0);
    const shieldsBefore = Math.max(0, shieldInv[tid] ?? 0);
    const teamAllocs = placedMap[tid] || {};
    const thrownSum = Object.entries(teamAllocs).reduce(
      (sum, [targetTid, count]) => (targetTid === tid ? sum : sum + Math.max(0, count || 0)),
      0
    );

    // 1. Deduct spent traps from persistent Game 2.2 inventory
    quotas[tid] = Math.max(0, trapsBefore - thrownSum);

    // 2. Event 2: MANDATORY_MAYHEM (had >= 3 traps before allocation and threw 0 traps -> -300 coins)
    if (activeEvent === 'MANDATORY_MAYHEM' && trapsBefore >= 3 && thrownSum === 0) {
      takeCoins(next.teams[tid], 300);
      const msg = `🧨 ${next.teams[tid].name} มีกับดักตั้ง ${trapsBefore} ลูกแต่ไม่ยอมปาเลย ข้าริบ 300 ฿`;
      logs.push(msg);
      eventEffects.push({
        type: 'FINE',
        teamId: tid,
        value: 300,
        label: `🧨 ไม่ยอมปาเลย ข้าริบ 300 ฿`,
      });
      killFeed.push({
        id: `kf-mayhem-${tid}`,
        kind: 'EVENT_PENALTY',
        toTeamId: tid,
        count: 300,
        eventTitle: 'กฎบังคับสาด',
        text: `${next.teams[tid].name} ไม่ยอมปาเลย เสีย 300 ฿`,
      });
    }

    // 3. Event 3: MIRROR_CURSE (threw > 2 traps at the same target -> 1 True Trap bounces back onto self, bypassing shields!)
    if (activeEvent === 'MIRROR_CURSE') {
      for (const targetTid of activeTeams) {
        if (targetTid === tid) continue;
        const countOnTarget = teamAllocs[targetTid] ?? 0;
        if (countOnTarget > 2) {
          teamAllocs[targetTid] = countOnTarget - 1;
          trueTraps[tid] = (trueTraps[tid] ?? 0) + 1;
          const msg = `🪞 ${next.teams[tid].name} ปาใส่ ${next.teams[targetTid].name} ${countOnTarget} ลูก เด้งกลับมาหาตัวเอง 1 ลูก`;
          logs.push(msg);
          eventEffects.push({
            type: 'REFLECT',
            teamId: tid,
            value: 1,
            label: `🪞 ปาหนักไป เด้งกลับมาหาตัวเอง 1 ลูก`,
          });
          killFeed.push({
            id: `kf-mirror-${tid}-${targetTid}`,
            kind: 'EVENT_PENALTY',
            fromTeamId: targetTid,
            toTeamId: tid,
            count: 1,
            eventTitle: 'คำสาปสะท้อนกลับ',
            text: `เด้งกลับไปหา ${next.teams[tid].name} 1 ลูก`,
          });
        }
      }
      placedMap[tid] = teamAllocs;
    }

    // Record Attack rows in legacy Kill Feed
    for (const targetTid of activeTeams) {
      if (targetTid === tid) continue;
      const finalCount = placedMap[tid]?.[targetTid] ?? 0;
      if (finalCount > 0) {
        killFeed.push({
          id: `kf-atk-${tid}-${targetTid}`,
          kind: 'ATTACK',
          fromTeamId: tid,
          toTeamId: targetTid,
          count: finalCount,
          text: `${next.teams[tid].name} ปา ${finalCount} ลูกใส่ ${next.teams[targetTid].name}`,
        });
      }
    }

    // 4. Deduct activated shields and evaluate SHIELD_SHATTER / RICHEST_TARGET
    let reqShields = Math.max(0, Math.min(shieldsBefore, activatedShields[tid] ?? 0));
    if (activeEvent === 'RICHEST_TARGET' && isTeamRichestRank1(next.teams, tid)) {
      if (reqShields > 0) {
        logs.push(
          `👑 ${next.teams[tid].name} รวยที่สุด ข้อนี้ห้ามยกโล่`
        );
        killFeed.push({
          id: `kf-richest-${tid}`,
          kind: 'EVENT_PENALTY',
          toTeamId: tid,
          eventTitle: 'หมายหัวคนรวย',
          text: `${next.teams[tid].name} รวยที่สุด เลยห้ามยกโล่`,
        });
      }
      reqShields = 0;
    }

    resolvedActivatedShields[tid] = reqShields;
    shieldInv[tid] = Math.max(0, shieldsBefore - reqShields);

    if (activeEvent === 'SHIELD_SHATTER' && reqShields > 1) {
      effectiveShields[tid] = 0;
      logs.push(
        `🔨 ${next.teams[tid].name} โลภยกโล่ ${reqShields} ใบ แตกหมดเลย`
      );
      eventEffects.push({
        type: 'SHATTER',
        teamId: tid,
        value: reqShields,
        label: `🔨 ยกโล่ ${reqShields} ใบ แตกหมดเลย`,
      });
      killFeed.push({
        id: `kf-shatter-${tid}`,
        kind: 'SHATTER',
        fromTeamId: tid,
        toTeamId: tid,
        count: reqShields,
        eventTitle: 'โล่เปราะบาง',
        text: `${next.teams[tid].name} ยกโล่ ${reqShields} ใบ แตกหมดเลย`,
      });
    } else {
      effectiveShields[tid] = reqShields;
      if (reqShields > 0) {
        killFeed.push({
          id: `kf-def-${tid}`,
          kind: 'DEFENSE',
          fromTeamId: tid,
          toTeamId: tid,
          count: reqShields,
          text: `${next.teams[tid].name} ยกโล่ ${reqShields} ใบ`,
        });
      }
    }
  }

  // 5. Build post-shield per-team clash summary (rawIncomingTraps, shieldsActivated, effectiveShields, netTrapsReceived)
  const teamSummaries: Record<string, ChronoTeamTacticalSummary> = {};
  for (const tid of TEAM_ORDER) {
    let placedIncoming = 0;
    for (const fromTid of TEAM_ORDER) {
      if (fromTid === tid) continue;
      placedIncoming += Math.max(0, placedMap[fromTid]?.[tid] ?? 0);
    }
    const reflectedOntoTeam = Math.max(0, trueTraps[tid] ?? 0);
    const rawIncomingTraps = placedIncoming + reflectedOntoTeam;
    const shieldsAct = Math.max(0, resolvedActivatedShields[tid] ?? 0);
    // Elf To catches the first trap that gets past the shields
    if (placedIncoming > (effectiveShields[tid] ?? 0) && hasElfPower(next.teams[tid], 'TRAP_GUARD', 2)) {
      spendElfPower(next.teams[tid], 'TRAP_GUARD');
      effectiveShields[tid] = Math.max(0, effectiveShields[tid] ?? 0) + 1;
      logs.push(`🧝 เอลฟ์โต้รับกับดักแทน ${next.teams[tid].name} 1 ลูก`);
      eventEffects.push({ type: 'ELF', teamId: tid, value: 1, label: '🧝 เอลฟ์โต้รับกับดักแทนให้ 1 ลูก' });
      killFeed.push({
        id: `kf-elf-${tid}`,
        kind: 'DEFENSE',
        fromTeamId: tid,
        toTeamId: tid,
        count: 1,
        text: `เอลฟ์โต้รับกับดักแทน ${next.teams[tid].name} 1 ลูก`,
      });
    }
    const effShield = Math.max(0, effectiveShields[tid] ?? 0);
    const netTrapsReceived = Math.max(0, placedIncoming - effShield) + reflectedOntoTeam;

    teamSummaries[tid] = {
      rawIncomingTraps,
      shieldsActivated: shieldsAct,
      effectiveShields: effShield,
      netTrapsReceived,
    };
  }

  r.chronoQuotas = quotas;
  r.chronoShieldInventory = shieldInv;
  r.chronoTrapsPlaced = placedMap;
  r.chronoShieldsActivated = resolvedActivatedShields;
  r.chronoShields = effectiveShields;
  r.chronoTrueTraps = trueTraps;
  r.chronoKillFeed = killFeed;
  r.chronoRawAttacks = rawAttacks;
  r.chronoEventEffects = eventEffects;
  r.chronoTeamSummaries = teamSummaries;
  r.chronoEventLogs = logs;

  const showReveal = r.chronoShowTacticalReveal !== false;
  next.submissions = {};
  if (showReveal) {
    r.chronoPhase = 'GAME2_2_TACTICAL_REVEAL';
  } else {
    // Host toggled OFF Tactical Reveal -> skip directly to Question Standby
    r.chronoPhase = 'YEAR_GUESS';
    r.status = 'IDLE';
    r.durationSeconds = 90;
    r.timerStartedAt = null;
    r.timerEndAt = null;
    r.timerRemainingMs = 90000;
  }

  return { logs, killFeed, rawAttacks, eventEffects, teamSummaries };
}

/**
 * Pure Global Resource Scoping & Cleanup Rule:
 * Holy Coins (`฿`) is the ONLY resource that persists across games into Game 4.
 * All game-specific resources (Game 1 shields/fireballs/doors, Game 2.2 traps & shields,
 * Game 3 roles/assignments/curse, etc.) are strictly cleared when leaving a game or returning to Lobby.
 */
export function cleanupGameSpecificResources(
  state: KrampusGameState,
  targetStage: GameStage = 'LOBBY'
): KrampusGameState {
  const next = structuredClone(state);

  for (const tid of TEAM_ORDER) {
    const team = next.teams[tid];
    if (!team) continue;
    next.teams[tid] = {
      ...team,
      coins: team.coins,
      shields: targetStage === 'POLL_MINE' ? team.shields : INITIAL_TEAMS[tid].shields,
      candles: targetStage === 'POLL_MINE' ? team.shields : INITIAL_TEAMS[tid].candles,
      isInKillingFloor: targetStage === 'TRIVIA_MURDER' ? team.isInKillingFloor : false,
      toyFactoryCurse: false,
    };
  }

  next.round = {
    ...next.round,
    snakeDraftOrder: [],
    snakeDraftIndex: 0,
    snakeDraftPicks: [],
    auctionWinnerTeamId: null,
    auctionWinningBid: 0,
    subRound2LockedTeamId: null,
    lastOpenedDoorKey: null,
    cowardFreePick: false,
    chronoTrapsPlaced: {},
    chronoShields: {},
    chronoQuotas: {},
    chronoShieldInventory: {},
    chronoShieldsActivated: {},
    chronoSpinOrder: [],
    chronoSpinIndex: 0,
    chronoSpunWedges: {},
    chronoSpinStatus: 'IDLE',
    chronoLastSpin: null,
    chronoActiveEvent: null,
    chronoUsedEvents: [],
    chronoEventLogs: [],
    chronoTrueTraps: {},
    chronoKillFeed: [],
    chronoRawAttacks: [],
    chronoEventEffects: [],
    chronoTeamSummaries: {},
    chronoFastFingerClaims: {},
    toyFactory: targetStage === 'QUIXORT' ? next.round.toyFactory : undefined,
    lastMan: targetStage === 'TRIVIA_MURDER' ? next.round.lastMan : undefined,
  };

  return next;
}

/**
 * Pure Immutable Function: Allocates time-trap quotas for Game 2 (The Chrono Crush)
 * based on current wealth ranking (legacy foundation compatibility).
 */
export function allocateTraps(state: GameState): GameState {
  if (!state || !state.teams) {
    return state;
  }

  const teamList = Object.values(state.teams);
  if (teamList.length === 0) {
    return state;
  }

  const sortedByWealth = [...teamList].sort((a, b) => {
    if (b.coins !== a.coins) {
      return b.coins - a.coins;
    }
    return a.id.localeCompare(b.id);
  });

  const nextState = cloneGameState(state);
  const trapQuotas: Record<string, number> = {};

  sortedByWealth.forEach((team, index) => {
    const quota = TRAP_QUOTAS_BY_RANK[index] ?? 0;
    trapQuotas[team.id] = quota;
    nextState.teams[team.id] = {
      ...nextState.teams[team.id],
      trapQuota: quota,
    };
  });

  nextState.trapQuotas = trapQuotas;
  return nextState;
}

/**
 * Pure Immutable Function: Applies scoring for Game 2 (The Chrono Crush).
 */
export function applyChronoScore(
  state: GameState,
  teamId: string,
  guessedYear: number,
  targetYear: number,
  hasTrapBypassed: boolean = false
): GameState {
  if (!state || !state.teams[teamId]) {
    return state;
  }

  if (!Number.isFinite(guessedYear) || !Number.isFinite(targetYear)) {
    return state;
  }

  const team = state.teams[teamId];
  const diff = Math.abs(Math.trunc(targetYear) - Math.trunc(guessedYear));

  let coinDelta = 0;
  if (diff === 0) {
    coinDelta = hasTrapBypassed
      ? CHRONO_EXACT_MATCH_REWARD * CHRONO_TRAP_BREAKER_MULTIPLIER
      : CHRONO_EXACT_MATCH_REWARD;
  } else {
    coinDelta = -Math.min(CHRONO_MAX_PENALTY_PER_QUESTION, diff * CHRONO_PENALTY_PER_YEAR_DIFF);
  }

  const nextState = cloneGameState(state);
  nextState.teams[teamId] = {
    ...team,
    coins: team.coins + coinDelta,
  };

  return nextState;
}

export function applyChronoTrapsToState(
  next: KrampusGameState,
  fromTid: TeamId,
  allocations: Partial<Record<TeamId, number>>,
  now: number,
  force: boolean = false,
  shieldsToActivate?: number
): boolean {
  const r = next.round;
  const isTacticalPhase =
    r.chronoPhase === 'TRAP_PLACEMENT' || r.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE';
  if (
    r.gameStage !== 'TIMEJINX' ||
    r.chronoSubRound !== 'CHRONO_SUB2_TRAP' ||
    !isTacticalPhase ||
    (!force && r.status !== 'ACTIVE')
  ) {
    return false;
  }
  const quota = r.chronoQuotas?.[fromTid] ?? 1;
  const cleaned: Partial<Record<TeamId, number>> = {};
  let sum = 0;
  for (const targetTid of TEAM_ORDER) {
    if (targetTid === fromTid) continue;
    const count = Math.max(0, Math.floor(Number(allocations[targetTid] ?? 0)));
    if (count > 0) {
      cleaned[targetTid] = count;
      sum += count;
    }
  }
  if (!force && sum > quota) return false;

  // Optional shield activation during Game 2.2 Tactical Allocate
  if (typeof shieldsToActivate === 'number') {
    const availShields = r.chronoShieldInventory?.[fromTid] ?? 0;
    const disallowShields =
      r.chronoActiveEvent === 'RICHEST_TARGET' && isTeamRichestRank1(next.teams, fromTid);
    const maxAllowed = disallowShields ? 0 : availShields;
    const reqShields = Math.max(0, Math.floor(shieldsToActivate));
    if (!force && reqShields > maxAllowed) {
      return false;
    }
    const clampedShields = Math.min(maxAllowed, reqShields);
    r.chronoShieldsActivated = {
      ...(r.chronoShieldsActivated || {}),
      [fromTid]: clampedShields,
    };
    r.chronoShields = {
      ...(r.chronoShields || {}),
      [fromTid]: clampedShields,
    };
  }

  r.chronoTrapsPlaced = {
    ...(r.chronoTrapsPlaced || {}),
    [fromTid]: cleaned,
  };

  const activatedCount = r.chronoShieldsActivated?.[fromTid] ?? 0;
  const elapsedMs = r.timerStartedAt ? Math.max(0, now - r.timerStartedAt) : 0;
  next.submissions[fromTid] = {
    teamId: fromTid,
    value: sum,
    secondaryValue: activatedCount > 0 ? `🛡️${activatedCount}` : undefined,
    submittedAt: now,
    elapsedMs,
    locked: true,
  };

  // Auto-finish Trap Placement immediately once ALL active teams have submitted
  const activeTeams = getActiveTeamIds(next.teams);
  if (activeTeams.length > 0 && activeTeams.every((tid) => Boolean(next.submissions[tid]))) {
    r.isTimerRunning = false;
    r.timerEndAt = null;
    r.timerRemainingMs = 0;
  }

  return true;
}

export function applyChronoClaimToState(
  next: KrampusGameState,
  tid: TeamId,
  year: number,
  now: number,
  force: boolean = false
): boolean {
  const r = next.round;
  if (
    r.gameStage !== 'TIMEJINX' ||
    r.chronoSubRound !== 'CHRONO_SUB3_FAST_FINGER' ||
    (!force && r.status !== 'ACTIVE')
  ) {
    return false;
  }
  if (!force && next.submissions[tid]) return false;
  const minY = r.yearMin ?? 2012;
  const maxY = r.yearMax ?? 2021;
  if (!force && (year < minY || year > maxY)) return false;

  const claims = { ...(r.chronoFastFingerClaims || {}) };
  const key = String(year);

  if (force) {
    for (const [claimedYear, ownerTid] of Object.entries(claims)) {
      if (ownerTid === tid) {
        delete claims[claimedYear];
      }
    }
    const prevHolder = claims[key];
    if (prevHolder && prevHolder !== tid) {
      delete next.submissions[prevHolder];
    }
  } else if (claims[key]) {
    return false;
  }

  claims[key] = tid;
  r.chronoFastFingerClaims = claims;

  const elapsedMs = r.timerStartedAt ? Math.max(0, now - r.timerStartedAt) : 0;
  next.submissions[tid] = {
    teamId: tid,
    value: year,
    submittedAt: now,
    elapsedMs,
    locked: true,
  };
  return true;
}

// ============================================================================
// 5. GAME 2.3 — OFFLINE CHRONO MUSICAL CHAIRS (UNLIMITED MULTI-CHAIR SCORING)
// ============================================================================

export interface ChronoChairBreakDownItem {
  chairIndex: number;
  year: number;
  diff: number;
  delta: number;
}

export interface OfflineChronoTeamScore {
  teamId: TeamId;
  chairCount: number;
  years: number[];
  perChairBreakdown: ChronoChairBreakDownItem[];
  coinDelta: number;
}

/**
 * Pure per-chair accuracy formula for Game 2.3 (Chrono Musical Chairs):
 * - Exact match (`diff === 0`): `+1,000 ฿`
 * - Close (`1 <= diff <= 2`): `+400 ฿`
 * - Far (`diff >= 3`): minus `getChronoLoss(diff)`
 */
export function calculateSingleChronoChairDelta(
  year: number,
  correctYear: number
): { diff: number; delta: number; label: string } {
  const diff = Math.abs(year - correctYear);
  if (diff === 0) {
    return { diff, delta: 1000, label: '🎯 ตรงเป๊ะ! ได้ 1,000 ฿' };
  }
  if (diff <= 2) {
    return { diff, delta: 400, label: `✨ พลาดไป ${diff} ได้ 400 ฿` };
  }
  const penalty = getChronoLoss(diff);
  return {
    diff,
    delta: -penalty,
    label: `💥 พลาดไป ${diff} เสีย ${penalty.toLocaleString()} ฿`,
  };
}

/**
 * Evaluates EVERY occupied chair individually (`year = startYear + chairIndex`)
 * and sums the Chrono accuracy deltas across all chairs occupied by each team.
 * - Supports unlimited chairs per team (`0..10`) and multiple teams sharing the same chair.
 * - Teams with 0 chairs selected receive `coinDelta = 0`.
 */
export function calculateOfflineChronoScores(
  chairAssignments: Record<number, string[]> | undefined,
  startYear: number,
  correctYear: number,
  elfArmed?: RoundConfig['elfArmed']
): Record<TeamId, OfflineChronoTeamScore> {
  const result: Record<TeamId, OfflineChronoTeamScore> = {
    team1: { teamId: 'team1', chairCount: 0, years: [], perChairBreakdown: [], coinDelta: 0 },
    team2: { teamId: 'team2', chairCount: 0, years: [], perChairBreakdown: [], coinDelta: 0 },
    team3: { teamId: 'team3', chairCount: 0, years: [], perChairBreakdown: [], coinDelta: 0 },
    team4: { teamId: 'team4', chairCount: 0, years: [], perChairBreakdown: [], coinDelta: 0 },
  };

  if (!chairAssignments) {
    return result;
  }

  const sortedIndices = Object.keys(chairAssignments)
    .map((k) => Number(k))
    .filter((idx) => Number.isInteger(idx) && idx >= 0)
    .sort((a, b) => a - b);

  for (const chairIndex of sortedIndices) {
    const rawTeams = chairAssignments[chairIndex];
    if (!Array.isArray(rawTeams) || rawTeams.length === 0) continue;

    const year = startYear + chairIndex;
    const { diff, delta } = calculateSingleChronoChairDelta(year, correctYear);
    const uniqueTeams = Array.from(new Set(rawTeams));

    for (const rawTid of uniqueTeams) {
      if (rawTid === 'team1' || rawTid === 'team2' || rawTid === 'team3' || rawTid === 'team4') {
        const entry = result[rawTid];
        entry.chairCount += 1;
        entry.years.push(year);
        entry.perChairBreakdown.push({ chairIndex, year, diff, delta });
        entry.coinDelta += delta;
      }
    }
  }

  for (const entry of Object.values(result)) {
    entry.coinDelta = withElfMoney({ elfArmed }, entry.teamId, entry.coinDelta);
  }
  return result;
}

export type ChronoKillFeedRow =
  | { kind: 'attack'; from: TeamId; to: TeamId; count: number }
  | { kind: 'defense' | 'shatter' | 'penalty'; from: TeamId; text: string };

export interface ChronoNetImpactEntry {
  teamId: TeamId;
  netTraps: number;
  handicapText: string;
}

/**
 * Unit-aware 1-line handicap description for Game 2.2 net bombs hit.
 * Never hardcodes "ปี" on quantity questions.
 */
export function formatChronoHandicapText(
  round: RoundConfig,
  teamId: TeamId,
  netTraps: number
): string {
  if (netTraps <= 0) {
    return 'รอด! ทายได้ตามใจ';
  }
  const { answerType, unitLabel } = resolveChronoUnitMeta(round);
  if (netTraps === 1) {
    const isEven = getDeterministicLockedParity(round, teamId) === 'EVEN';
    if (answerType === 'year') {
      return isEven ? 'ทายได้แค่ปีเลขคู่' : 'ทายได้แค่ปีเลขคี่';
    }
    return isEven ? 'ทายได้แค่เลขคู่' : 'ทายได้แค่เลขคี่';
  }
  const step = netTraps === 2 ? 5 : 10;
  if (answerType === 'year') {
    return `ทายได้ทีละ ${step} ปี`;
  }
  if (answerType === 'year_diff') {
    return `ทายได้ทีละ ${step} ${unitLabel || 'ปี'}`;
  }
  return unitLabel ? `ทายได้ทีละ ${step} ${unitLabel}` : `ทายได้ทีละ ${step}`;
}

/**
 * Builds the grouped Game 2.2 Kill Feed rows (merged per attacker->target pair,
 * shield blocks/shatters, and event penalties) plus the descending Net Impact list.
 */
export function buildChronoKillFeedData(
  round: RoundConfig,
  teams: Record<TeamId, Team>
): {
  feedRows: ChronoKillFeedRow[];
  netImpacts: ChronoNetImpactEntry[];
} {
  const rawAttacks = round.chronoRawAttacks || [];
  const eventEffects = round.chronoEventEffects || [];
  const summaries = round.chronoTeamSummaries || {};
  const feedRows: ChronoKillFeedRow[] = [];

  // 1. Group bomb throws cleanly per (fromTeamId -> toTeamId) pair
  const groupedAttackMap = new Map<string, { from: TeamId; to: TeamId; count: number }>();
  for (const a of rawAttacks) {
    const count = Number(a.count || 0);
    if (count <= 0) continue;
    const from = a.fromTeamId as TeamId;
    const to = a.toTeamId as TeamId;
    const key = `${from}->${to}`;
    const existing = groupedAttackMap.get(key);
    if (existing) {
      existing.count += count;
    } else {
      groupedAttackMap.set(key, { from, to, count });
    }
  }
  for (const entry of groupedAttackMap.values()) {
    feedRows.push({ kind: 'attack', from: entry.from, to: entry.to, count: entry.count });
  }

  // 2. Shield rows & Event / Special Effect rows
  for (const tid of TEAM_ORDER) {
    const s = summaries[tid];
    const fx = eventEffects.filter((e) => e.teamId === tid);
    const shieldsUsed = s?.shieldsActivated ?? 0;
    const incomingFromAttacks = rawAttacks
      .filter((a) => a.toTeamId === tid)
      .reduce((sum, a) => sum + Math.max(0, Number(a.count || 0)), 0);
    const rawReceived = Math.max(s?.rawTrapsReceived ?? 0, incomingFromAttacks);
    const shattered =
      (round.chronoActiveEvent === 'SHIELD_SHATTER' && shieldsUsed > 1) ||
      fx.some((e) => e.type === 'SHATTER');

    if (round.chronoActiveEvent === 'RICHEST_TARGET' && isTeamRichestRank1(teams, tid)) {
      feedRows.push({ kind: 'shatter', from: tid, text: 'รวยที่สุด เลยห้ามยกโล่' });
    } else if (shattered) {
      feedRows.push({
        kind: 'shatter',
        from: tid,
        text: `ยกโล่ ${Math.max(2, shieldsUsed)} ใบ แตกหมดเลย`,
      });
    } else if (shieldsUsed > 0) {
      const blocked = Math.min(rawReceived, shieldsUsed);
      feedRows.push({
        kind: 'defense',
        from: tid,
        text:
          blocked > 0
            ? `ยกโล่ ${shieldsUsed} ใบ กันได้ ${blocked} ลูก`
            : `ยกโล่ ${shieldsUsed} ใบ แต่ไม่มีใครปาใส่`,
      });
    }

    for (const e of fx) {
      if (e.type === 'FINE') {
        const fineAmt = Math.abs(e.value || 300);
        feedRows.push({
          kind: 'penalty',
          from: tid,
          text: `ไม่ยอมปาเลย เสีย ${fineAmt} ฿`,
        });
      } else if (e.type === 'REFLECT') {
        const reflected = Math.abs(e.value || 1);
        feedRows.push({
          kind: 'defense',
          from: tid,
          text: `ปาหนักไป เด้งกลับมา ${reflected} ลูก`,
        });
      }
    }
  }

  // 3. Final Net Impact in FIXED TEAM ORDER (Team 1 -> Team 2 -> Team 3 -> Team 4)
  const netImpacts: ChronoNetImpactEntry[] = TEAM_ORDER.map((tid) => {
    const netTraps = Math.max(0, summaries[tid]?.netTrapsReceived ?? round.chronoTrueTraps?.[tid] ?? 0);
    return {
      teamId: tid,
      netTraps,
      handicapText: formatChronoHandicapText(round, tid, netTraps),
    };
  });

  return { feedRows, netImpacts };
}

export const MAX_CHRONO_ITEMS = 20;

export function isTrapPartOfRoom2(round: RoundConfig): boolean {
  return round.gameStage === 'TIMEJINX' && round.chronoSubRound === 'CHRONO_SUB2_TRAP';
}

/** The GM hands a team traps or shields for 2.2, or takes them away. */
export function adjustChronoItemState(
  state: KrampusGameState,
  teamId: TeamId,
  item: 'TRAP' | 'SHIELD',
  delta: number
): KrampusGameState {
  if (!isTrapPartOfRoom2(state.round)) return state;
  const key = item === 'TRAP' ? 'chronoQuotas' : 'chronoShieldInventory';
  const owned = state.round[key] ?? {};
  const next = Math.max(0, Math.min(MAX_CHRONO_ITEMS, (owned[teamId] ?? 0) + delta));
  return { ...state, round: { ...state.round, [key]: { ...owned, [teamId]: next } } };
}
