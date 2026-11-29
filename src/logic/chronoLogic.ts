import { getActiveTeamIds, INITIAL_TEAMS, TEAM_ORDER } from '../data/initialData';
import {
  ChronoBrutalEventId,
  ChronoGachaEffectId,
  ChronoSpinResult,
  ChronoWheelWedge,
  GameStage,
  GameState,
  KrampusGameState,
  TeamId,
} from '../types/game';
import { computeSharedTeamsRanking } from './adminFlowLogic';
import { cloneGameState } from './lobbyLogic';

export const CHRONO_EXACT_MATCH_REWARD = 600;
export const CHRONO_TRAP_BREAKER_MULTIPLIER = 2; // +1,200 coins on exact match with trap bypassed
export const CHRONO_PENALTY_PER_YEAR_DIFF = 100;
export const TRAP_QUOTAS_BY_RANK = [3, 2, 1, 0] as const;

// ============================================================================
// 1. GAME 2.2 — 12-WEDGE HIGH-ROLLER WHEEL DATA
// ============================================================================
export const CHRONO_WHEEL_WEDGES: readonly ChronoWheelWedge[] = [
  {
    index: 0,
    name: 'เกลือบริสุทธิ์ (มือเปล่า!)',
    label: '0 / 0',
    traps: 0,
    shields: 0,
    color: '#1e1b2e',
    accentColor: '#94a3b8',
  },
  {
    index: 1,
    name: 'พอประทังชีวิต',
    label: '💣1 🛡️1',
    traps: 1,
    shields: 1,
    color: '#2e1065',
    accentColor: '#c084fc',
  },
  {
    index: 2,
    name: 'ป้อมปราการเหล็ก',
    label: '💣0 🛡️8',
    traps: 0,
    shields: 8,
    color: '#0c4a6e',
    accentColor: '#38bdf8',
  },
  {
    index: 3,
    name: 'มือระเบิดพลีชีพ',
    label: '💣9 🛡️0',
    traps: 9,
    shields: 0,
    color: '#7f1d1d',
    accentColor: '#f87171',
  },
  {
    index: 4,
    name: 'สายปั่นประสาท',
    label: '💣7 🛡️2',
    traps: 7,
    shields: 2,
    color: '#581c87',
    accentColor: '#e879f9',
  },
  {
    index: 5,
    name: 'สายแทงก์เน้นรอด',
    label: '💣2 🛡️7',
    traps: 2,
    shields: 7,
    color: '#064e3b',
    accentColor: '#34d399',
  },
  {
    index: 6,
    name: 'สมดุลสายรวย',
    label: '💣5 🛡️5',
    traps: 5,
    shields: 5,
    color: '#1e3a8a',
    accentColor: '#60a5fa',
  },
  {
    index: 7,
    name: 'นักเลงคุมซอย',
    label: '💣8 🛡️3',
    traps: 8,
    shields: 3,
    color: '#881337',
    accentColor: '#fb7185',
  },
  {
    index: 8,
    name: 'กำแพงเมืองจีน',
    label: '💣3 🛡️8',
    traps: 3,
    shields: 8,
    color: '#134e4a',
    accentColor: '#2dd4bf',
  },
  {
    index: 9,
    name: 'เศรษฐีใหม่',
    label: '💣6 🛡️6',
    traps: 6,
    shields: 6,
    color: '#78350f',
    accentColor: '#fbbf24',
  },
  {
    index: 10,
    name: 'คลังแสงแตก!',
    label: '💣10 🛡️5',
    traps: 10,
    shields: 5,
    color: '#991b1b',
    accentColor: '#facc15',
  },
  {
    index: 11,
    name: 'แจ็กพอตเจ้าสัว!',
    label: '💣9 🛡️9',
    traps: 9,
    shields: 9,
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
}

export const CHRONO_GACHA_EFFECTS: readonly GachaEffectMeta[] = [
  {
    id: 'NORMAL',
    weight: 17,
    title: '1. Normal',
    subtitle: 'หมุนปกติ สมูทเข้าเป้า',
    badge: '17%',
  },
  {
    id: 'SPEEDSTER',
    weight: 12,
    title: '2. Speedster',
    subtitle: 'หมุนติดเทอร์โบ เบรกล้อตาย',
    badge: '12%',
  },
  {
    id: 'BOUNCE',
    weight: 12,
    title: '3. Bounce',
    subtitle: 'เลยเป้า 2 ช่อง แล้วเด้งสปริงกลับ',
    badge: '12%',
  },
  {
    id: 'SLIDE',
    weight: 10,
    title: '4. Slide',
    subtitle: 'หยุดก่อน 3 ช่อง แล้วสไลด์ไหลเข้าเป้า',
    badge: '10%',
  },
  {
    id: 'TEASE',
    weight: 10,
    title: '5. Tease',
    subtitle: 'ค้างหมิ่นเหม่ตรงเส้นแบ่ง แล้วดีดเข้าเป้า',
    badge: '10%',
  },
  {
    id: 'SNAIL',
    weight: 8,
    title: '6. Snail',
    subtitle: 'คลานช้าบีบหัวใจสุดขีดกว่าจะหยุด',
    badge: '8%',
  },
  {
    id: 'GLITCH',
    weight: 8,
    title: '7. Glitch',
    subtitle: 'กระตุก RGB Warp 3 ช่องแล้ววาร์ปเข้าเป้า',
    badge: '8%',
  },
  {
    id: 'FAKE_OUT',
    weight: 6,
    title: '8. Fake Out',
    subtitle: 'หยุดหลอก 1 วิ (ครามปุสขำ) แล้วดีดเข้าเป้าจริง',
    badge: '6%',
  },
  {
    id: 'ARROW_TROLL',
    weight: 6,
    title: '9. Arrow Troll',
    subtitle: 'เข็มชี้เดินไปเกี่ยวลากวงล้อกลับมาหาตัว!',
    badge: '6%',
  },
  {
    id: 'ARROW_CHASE',
    weight: 5,
    title: '10. Arrow Chase',
    subtitle: 'เข็มวิ่งหนีรอบขอบล้อ จนวงล้อต้องหมุนไล่จับ!',
    badge: '5%',
  },
  {
    id: 'WEDGE_EXPAND',
    weight: 6,
    title: '11. Wedge Expand',
    subtitle: 'ช่องเป้าหมายพองขยายมุมเบียดช่องอื่นจนเข้าใต้เข็ม!',
    badge: '6%',
  },
] as const;

/**
 * Pure deterministic Weighted Randomizer for the 11 Gacha Wheel animations.
 * - If `forcedEffect` is a valid effect ID (and not `'AUTO'`), returns `forcedEffect` immediately.
 * - Otherwise uses `rngValue` in `[0, 1)` against the 100% cumulative weight table.
 */
export function selectWeightedGachaEffect(
  rngValue: number = Math.random(),
  forcedEffect?: ChronoGachaEffectId | 'AUTO' | null
): ChronoGachaEffectId {
  if (forcedEffect && forcedEffect !== 'AUTO') {
    const valid = CHRONO_GACHA_EFFECTS.find((e) => e.id === forcedEffect);
    if (valid) return valid.id;
  }

  const totalWeight = CHRONO_GACHA_EFFECTS.reduce((sum, e) => sum + e.weight, 0);
  const clampedRng = Math.max(0, Math.min(0.999999, rngValue));
  const roll = clampedRng * totalWeight;

  let cumulative = 0;
  for (const effect of CHRONO_GACHA_EFFECTS) {
    cumulative += effect.weight;
    if (roll < cumulative) {
      return effect.id;
    }
  }
  return 'NORMAL';
}

/**
 * Pure deterministic wheel wedge selector (`0..11`).
 */
export function selectWheelWedgeIndex(rngValue: number = Math.random()): number {
  const clamped = Math.max(0, Math.min(0.999999, rngValue));
  return Math.floor(clamped * CHRONO_WHEEL_WEDGES.length);
}

// ============================================================================
// 3. BRUTAL RANDOM PRE-TACTICAL EVENTS (8 EVENTS)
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
    title: '1. ภาษีคนตุนของ (Hoarder’s Tax)',
    ruleSummary: 'ทีมที่มีไอเทมรวม (💣 + 🛡️) เกิน 8 ชิ้น ถูก Krampus ริบกับดักทันที 2 ลูก!',
    timing: 'IMMEDIATE',
  },
  {
    id: 'MANDATORY_MAYHEM',
    icon: '🧨',
    title: '2. กฎบังคับสาด (Mandatory Mayhem)',
    ruleSummary: 'ทีมที่มีกับดัก 💣 ตั้งแต่ 3 ลูกขึ้นไป หากไม่ปาเลยในรอบนี้ (ปา 0 ลูก) ถูกปรับ -300 ฿ ทันที!',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'MIRROR_CURSE',
    icon: '🪞',
    title: '3. คำสาปสะท้อนกลับ (Mirror Curse)',
    ruleSummary: 'หากทีมใดรุมปาระเบิดใส่เป้าหมายเดียวกันเกิน 2 ลูกในรอบนี้ จะมีระเบิด 1 ลูกเด้งกลับมาโดนตัวเอง!',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'SHIELD_SHATTER',
    icon: '🔨',
    title: '4. โล่เปราะบาง (Shield Shatter)',
    ruleSummary: 'ในรอบนี้ยกโล่ได้สูงสุดแค่ 1 ใบ! หากทีมใดโลภเปิดโล่เกิน 1 ใบ โล่ที่ยกจะแตกสลายทั้งหมด (กันได้ 0)!',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'RICHEST_TARGET',
    icon: '👑',
    title: '5. หมายหัวคนรวย (Richest Target)',
    ruleSummary: 'ทีมที่รวยเป็นอันดับ #1 ในปัจจุบัน ถูกสาปห้ามยกโล่ป้องกันตัวในรอบนี้เด็ดขาด (ยกโล่ได้ 0 ใบ)!',
    timing: 'TACTICAL_RULE',
  },
  {
    id: 'KRAMPUS_REDISTRIBUTION',
    icon: '⚖️',
    title: '6. ปล้นคนรวยแจกคนจน (Krampus Redistribution)',
    ruleSummary: 'หากทีมที่ถือของเยอะสุดกับน้อยสุดห่างกันตั้งแต่ 5 ชิ้นขึ้นไป ทีมของเยอะสุดต้องโอน 2 ชิ้นให้ทีมของน้อยสุดทันที!',
    timing: 'IMMEDIATE',
  },
  {
    id: 'DOUBLE_BLOOD',
    icon: '🩸',
    title: '7. คืนเลือดเดือด (Double Blood)',
    ruleSummary: 'ทีมที่โดนกับดักทะลุโล่ (Net Traps >= 1) แล้วทายปีพลาดในข้อนี้ จะโดนหักเหรียญเป็น 2 เท่า (2x Penalty)!',
    timing: 'QUESTION_MODIFIER',
  },
  {
    id: 'TRAP_SWAP',
    icon: '🔄',
    title: '8. สลับกระเป๋ากับดัก (Trap Swap)',
    ruleSummary: 'ทีมที่ถือกับดัก 💣 เหลือเยอะที่สุด กับ ทีมที่ถือกับดักเหลือน้อยที่สุด ต้องสลับจำนวนกับดักกันเดี๋ยวนี้!',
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
 * Draws an unused Brutal Pre-Tactical Event for Game 2.2.
 */
export function drawUnusedBrutalEvent(
  usedEvents: ChronoBrutalEventId[] = [],
  rngValue: number = Math.random()
): ChronoBrutalEventId {
  const usedSet = new Set(usedEvents);
  const available = CHRONO_BRUTAL_EVENTS.filter((e) => !usedSet.has(e.id));
  const pool = available.length > 0 ? available : CHRONO_BRUTAL_EVENTS;
  const clamped = Math.max(0, Math.min(0.999999, rngValue));
  const idx = Math.floor(clamped * pool.length);
  return pool[idx].id;
}

/**
 * Applies a wheel spin result for `teamId` during Game 2.2 `SPIN_WHEEL` phase.
 * Sets `chronoQuotas[teamId]` (traps) and `chronoShieldInventory[teamId]` (shields)
 * from the landed wedge, records `chronoLastSpin`, and advances `chronoSpinIndex`.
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
  }
): { ok: boolean; spinResult?: ChronoSpinResult } {
  const r = next.round;
  if (r.gameStage !== 'TIMEJINX' || r.chronoSubRound !== 'CHRONO_SUB2_TRAP') {
    return { ok: false };
  }

  const activeTeams = getActiveTeamIds(next.teams);
  const spinOrder =
    r.chronoSpinOrder && r.chronoSpinOrder.length > 0 ? r.chronoSpinOrder : activeTeams;
  const spinIdx = r.chronoSpinIndex ?? 0;
  const currentTurnTid = spinOrder[spinIdx];

  if (!options?.force) {
    if (r.chronoPhase !== 'SPIN_WHEEL') return { ok: false };
    if (currentTurnTid && currentTurnTid !== teamId) return { ok: false };
    if (r.chronoSpunWedges && r.chronoSpunWedges[teamId] !== undefined) {
      return { ok: false };
    }
  }

  const targetWedgeIndex =
    typeof options?.forcedWedgeIndex === 'number' &&
    options.forcedWedgeIndex >= 0 &&
    options.forcedWedgeIndex < CHRONO_WHEEL_WEDGES.length
      ? options.forcedWedgeIndex
      : selectWheelWedgeIndex(options?.rngWedge);

  const effectiveForced =
    options?.forcedEffect !== undefined ? options.forcedEffect : r.chronoForcedGachaEffect;
  const gachaEffect = selectWeightedGachaEffect(options?.rngEffect, effectiveForced);
  const wedge = CHRONO_WHEEL_WEDGES[targetWedgeIndex];

  r.chronoSpinOrder = spinOrder;
  r.chronoSpunWedges = {
    ...(r.chronoSpunWedges || {}),
    [teamId]: targetWedgeIndex,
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

  const spinResult: ChronoSpinResult = {
    teamId,
    targetWedgeIndex,
    gachaEffect,
    spinId: `spin-${teamId}-${now}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
  };
  r.chronoLastSpin = spinResult;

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

  return { ok: true, spinResult };
}

/**
 * Pure helper: Applies immediate inventory mutations when a Brutal Pre-Tactical Event
 * is drawn at the start of a Game 2.2 question (`GAME2_2_EVENT`).
 * Handles:
 * - `HOARDER_TAX`: If `(traps + shields) > 8`, confiscate up to 2 items (prioritizing traps, then shields).
 * - `KRAMPUS_REDISTRIBUTION`: If `(maxTotalItems - minTotalItems) >= 5`, transfer 2 items from richest inventory to poorest inventory.
 * - `TRAP_SWAP`: Team with most remaining traps and team with fewest remaining traps swap their trap counts.
 */
export function applyBrutalPreTacticalEvent(
  next: KrampusGameState,
  eventId: ChronoBrutalEventId
): { logs: string[] } {
  const r = next.round;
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
          `💸 ${next.teams[tid].name} ถือของรวม ${total} ชิ้น (>8) ถูกริบ ${
            removedTraps > 0 ? `💣-${removedTraps}` : ''
          }${removedShields > 0 ? ` 🛡️-${removedShields}` : ''}!`
        );
      }
    }
    if (logs.length === 0) {
      logs.push('💸 ไม่มีทีมใดถือไอเทมรวมเกิน 8 ชิ้น — รอดภาษีคนตุนของทุกทีม!');
    }
  } else if (eventId === 'KRAMPUS_REDISTRIBUTION') {
    const totals = activeTeams.map((tid) => ({
      tid,
      total: (quotas[tid] ?? 0) + (shields[tid] ?? 0),
      number: next.teams[tid]?.number ?? 0,
    }));
    totals.sort((a, b) => (b.total !== a.total ? b.total - a.total : a.number - b.number));
    const richest = totals[0];
    const poorest = totals[totals.length - 1];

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
        `⚖️ ${next.teams[richest.tid].name} (รวม ${richest.total} ชิ้น) ถูกปล้นโอน ${
          movedTraps > 0 ? `💣×${movedTraps}` : ''
        }${movedShields > 0 ? ` 🛡️×${movedShields}` : ''} ให้ ${next.teams[poorest.tid].name} (รวม ${
          poorest.total
        } ชิ้น)!`
      );
    } else {
      logs.push('⚖️ ความต่างไอเทมรวมไม่ถึง 5 ชิ้น — ไม่มีการปล้นโอนของในรอบนี้!');
    }
  } else if (eventId === 'TRAP_SWAP') {
    const byTraps = activeTeams.map((tid) => ({
      tid,
      traps: quotas[tid] ?? 0,
      number: next.teams[tid]?.number ?? 0,
    }));
    byTraps.sort((a, b) => (b.traps !== a.traps ? b.traps - a.traps : a.number - b.number));
    const most = byTraps[0];
    const least = byTraps[byTraps.length - 1];
    if (most && least && most.tid !== least.tid && most.traps !== least.traps) {
      quotas[most.tid] = least.traps;
      quotas[least.tid] = most.traps;
      logs.push(
        `🔄 สลับกระเป๋ากับดัก! ${next.teams[most.tid].name} (💣${most.traps}➔${least.traps}) สลับกับ ${
          next.teams[least.tid].name
        } (💣${least.traps}➔${most.traps})!`
      );
    } else {
      logs.push('🔄 จำนวนกับดักของทุกทีมเท่ากัน — ไม่มีการสลับกระเป๋า!');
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
  r.chronoShields = {};
  r.chronoShieldsActivated = {};
  r.chronoTrapsPlaced = {};
  r.chronoEventLogs = logs;
  r.chronoPhase = 'GAME2_2_EVENT';

  return { logs };
}

/**
 * Checks whether a team is currently ranked #1 (or tied #1) in Holy Coins.
 * Used to enforce `RICHEST_TARGET` (Rank #1 teams cannot activate shields).
 */
export function isTeamRichestRank1(
  teams: Record<TeamId, KrampusGameState['teams'][TeamId]>,
  teamId: TeamId
): boolean {
  const ranked = computeSharedTeamsRanking(teams);
  const entry = ranked.find((e) => e.team.id === teamId);
  return entry?.rank === 1;
}

/**
 * Resolves the Tactical Allocation phase (`GAME2_2_TACTICAL_ALLOCATE` -> `GAME2_2_TACTICAL_REVEAL`):
 * - Deducts thrown traps from `chronoQuotas` (remaining trap inventory) and activated shields from `chronoShieldInventory`.
 * - Enforces Brutal Tactical Rules:
 *   - `MANDATORY_MAYHEM`: If team had `trapsBefore >= 3` and threw `0` traps -> `-300 ฿` penalty.
 *   - `MIRROR_CURSE`: If team threw `> 2` traps at the same target -> `1 trap` bounces back onto the sender.
 *   - `SHIELD_SHATTER`: If team activated `> 1` shield -> their effective shields shatter to `0`.
 *   - `RICHEST_TARGET`: Rank #1 team(s) in Holy Coins have `effectiveShields = 0`.
 */
export function resolveChronoTacticalPhase(next: KrampusGameState): { logs: string[] } {
  const r = next.round;
  const activeTeams = getActiveTeamIds(next.teams);
  const activeEvent = r.chronoActiveEvent;
  const logs: string[] = [];

  const quotas: Partial<Record<TeamId, number>> = { ...(r.chronoQuotas || {}) };
  const shieldInv: Partial<Record<TeamId, number>> = { ...(r.chronoShieldInventory || {}) };
  const placedMap: Partial<Record<TeamId, Partial<Record<TeamId, number>>>> = structuredClone(
    r.chronoTrapsPlaced || {}
  );
  const activatedShields: Partial<Record<TeamId, number>> = {
    ...(r.chronoShieldsActivated || {}),
  };
  const effectiveShields: Partial<Record<TeamId, number>> = {};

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
      next.teams[tid].coins -= 300;
      logs.push(
        `🧨 กฎบังคับสาด! ${next.teams[tid].name} มีกับดัก ${trapsBefore} ลูกแต่ไม่ปาเลย โดนปรับ -300 ฿!`
      );
    }

    // 3. Event 3: MIRROR_CURSE (threw > 2 traps at the same target -> 1 trap bounces back onto self)
    if (activeEvent === 'MIRROR_CURSE') {
      for (const targetTid of activeTeams) {
        if (targetTid === tid) continue;
        const countOnTarget = teamAllocs[targetTid] ?? 0;
        if (countOnTarget > 2) {
          teamAllocs[targetTid] = countOnTarget - 1;
          teamAllocs[tid] = (teamAllocs[tid] ?? 0) + 1;
          logs.push(
            `🪞 คำสาปสะท้อนกลับ! ${next.teams[tid].name} ปาใส่ ${next.teams[targetTid].name} ${countOnTarget} ลูก (>2) เด้งเข้าตัวเอง 1 ลูก!`
          );
        }
      }
      placedMap[tid] = teamAllocs;
    }

    // 4. Deduct activated shields and evaluate SHIELD_SHATTER / RICHEST_TARGET
    let reqShields = Math.max(0, Math.min(shieldsBefore, activatedShields[tid] ?? 0));
    if (activeEvent === 'RICHEST_TARGET' && isTeamRichestRank1(next.teams, tid)) {
      if (reqShields > 0) {
        logs.push(
          `👑 หมายหัวคนรวย! ${next.teams[tid].name} (อันดับ #1) ถูกห้ามใช้โล่ในรอบนี้!`
        );
      }
      reqShields = 0;
    }

    shieldInv[tid] = Math.max(0, shieldsBefore - reqShields);

    if (activeEvent === 'SHIELD_SHATTER' && reqShields > 1) {
      effectiveShields[tid] = 0;
      logs.push(
        `🔨 โล่เปราะบาง! ${next.teams[tid].name} ยกโล่ ${reqShields} ใบ (>1) โล่แตกสลายทั้งหมด (กันได้ 0)!`
      );
    } else {
      effectiveShields[tid] = reqShields;
    }
  }

  r.chronoQuotas = quotas;
  r.chronoShieldInventory = shieldInv;
  r.chronoTrapsPlaced = placedMap;
  r.chronoShields = effectiveShields;
  r.chronoPhase = 'GAME2_2_TACTICAL_REVEAL';
  r.chronoEventLogs = logs;

  return { logs };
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

  // Reset per-team temporary game flags while strictly preserving Holy Coins, team profile, and roster
  for (const tid of TEAM_ORDER) {
    const team = next.teams[tid];
    if (!team) continue;
    next.teams[tid] = {
      ...team,
      // Keep coins intact!
      coins: team.coins,
      // Reset Game 1 Nice Shields back to default 3 when outside Game 1
      shields: targetStage === 'POLL_MINE' ? team.shields : INITIAL_TEAMS[tid].shields,
      candles: targetStage === 'POLL_MINE' ? team.shields : INITIAL_TEAMS[tid].candles,
      // Reset Game 4 Killing Floor flag when outside Game 4
      isInKillingFloor: targetStage === 'TRIVIA_MURDER' ? team.isInKillingFloor : false,
      // Reset Game 3 temporary curse flag so ONLY Holy Coins persists across games
      toyFactoryCurse: false,
    };
  }

  // Strip Game 1, Game 2.2, Game 3, and Game 4 transient state from round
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
    chronoLastSpin: null,
    chronoActiveEvent: null,
    chronoUsedEvents: [],
    chronoEventLogs: [],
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
    coinDelta = -(diff * CHRONO_PENALTY_PER_YEAR_DIFF);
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
