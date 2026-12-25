import { takeCoins } from './money';
import {
  getStairsClimbers,
  STAIRS_BRIBE_RULE,
  STAIRS_HAUNT_RULE,
  STAIRS_MYSTERY_RULE,
  STAIRS_PULL_RULE,
  STAIRS_RUN_RULE,
  STAIRS_THRONE_RULE,
} from './stairsPranks';
import { EXTRA_TIME_PRICE, EXTRA_TIME_SECONDS } from './extraTime';
import { chargeNoAnswer, forgetNoAnswers, NO_ANSWER_RULE, NO_DOOR_RULE, NO_ORDER_RULE } from './noAnswer';
import { ROOM2_PART_NAMES, ROOM3, ROOM4, ROOM4_MINIGAME, STAIRS_LABEL, getRoom1Label } from './stageNames';
import {
  DOOR_LABELS,
  getActiveTeamIds,
  getSuggestedSafeRange,
  scoreChronoTeam,
  TEAM_ORDER,
} from '../data/initialData';
import { calculateOfflineChronoScores } from './chronoLogic';
import { getToyFactoryElfHelp, hasElfPower, markElfUsed, restoreElfPower } from './elfPowers';
import { DOOR_BET_RULE, DOOR_CURSE_RULE, DOOR_DOUBLE_RULE } from './doorPranks';
import { getPollMineRuleText, isPollMineWaitMode } from './pollMine';
import { getToyFactoryRoundScore } from './toyFactoryLogic';
import {
  EightDoorsSubRound,
  GameStage,
  KrampusGameState,
  QuestionPreset,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';

export type AdminTabId = 'LOBBY' | 'GAME1' | 'GAME2' | 'GAME3' | 'GAME4' | 'FINALE';

export type LiveScreenPhase = 'BRIEFING' | 'STANDBY' | 'LIVE' | 'LOCKED' | 'REVEALED';

export function stageToAdminTab(stage: GameStage): AdminTabId {
  switch (stage) {
    case 'LOBBY':
    case 'WORLD_MAP':
      return 'LOBBY';
    case 'POLL_MINE':
      return 'GAME1';
    case 'TIMEJINX':
      return 'GAME2';
    case 'QUIXORT':
      return 'GAME3';
    case 'TRIVIA_MURDER':
      return 'GAME4';
    case 'FINALE':
      return 'FINALE';
  }
}

export function deriveLiveScreenPhase(round: RoundConfig): LiveScreenPhase {
  if (
    round.briefingOpen &&
    round.gameStage !== 'LOBBY' &&
    round.gameStage !== 'WORLD_MAP' &&
    round.gameStage !== 'FINALE'
  ) {
    return 'BRIEFING';
  }

  if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan) {
    const phase = round.lastMan.phase;
    if (
      phase === 'KRAMPUS_TWIST' ||
      phase === 'PART2_INTRO' ||
      phase === 'PART2_STAIRCASE_PREVIEW' ||
      phase === 'PART2_CLUE' ||
      (phase === 'PART1_TRIVIA' && round.status === 'IDLE')
    ) {
      return 'STANDBY';
    }
    if (
      phase === 'PART1_TRIVIA_REVEAL' ||
      phase === 'PART1_MINIGAME_REVEAL' ||
      phase === 'PART1_GREED_TAX' ||
      phase === 'PART2_REVEAL' ||
      phase === 'CHAMPION'
    ) {
      return 'REVEALED';
    }
    if (phase === 'PART1_BARGAIN' && round.status === 'REVEALED') return 'REVEALED';
    if (round.status === 'LOCKED') {
      return 'LOCKED';
    }
    return 'LIVE';
  }

  if (round.gameStage === 'QUIXORT' && round.toyFactory) {
    if (round.status === 'IDLE') {
      return 'STANDBY';
    }
    if (
      round.toyFactory.phase === 'REVEAL_JUDGE' ||
      round.toyFactory.phase === 'ROUND_SUMMARY'
    ) {
      return round.rewardsApplied || round.toyFactory.phase === 'ROUND_SUMMARY'
        ? 'REVEALED'
        : 'LOCKED';
    }
    return 'LIVE';
  }

  switch (round.status) {
    case 'IDLE':
      return 'STANDBY';
    case 'ACTIVE':
      return 'LIVE';
    case 'LOCKED':
      return 'LOCKED';
    case 'REVEALED':
      return 'REVEALED';
  }
}

export function getNextGame1SubRound(current?: EightDoorsSubRound): EightDoorsSubRound | null {
  switch (current) {
    case 'SUB1_SURVIVAL':
      return 'SUB2_SNAKE_DRAFT';
    case 'SUB2_SNAKE_DRAFT':
    case 'SUB2_AUCTION':
    case 'SUB2_DOOR_AND_BET':
      return 'SUB3_POLARITY';
    case 'SUB3_POLARITY':
      return null;
    default:
      return 'SUB1_SURVIVAL';
  }
}

export function getNextChronoPreset(
  presets: QuestionPreset[],
  currentPresetId?: string
): QuestionPreset | null {
  const chronoPresets = presets.filter((p) => p.gameStage === 'TIMEJINX');
  if (chronoPresets.length === 0) return null;
  if (!currentPresetId) return chronoPresets[0];
  const idx = chronoPresets.findIndex((p) => p.id === currentPresetId);
  if (idx === -1) return chronoPresets[0];
  return idx + 1 < chronoPresets.length ? chronoPresets[idx + 1] : null;
}

export interface RevealEligibility {
  allowed: boolean;
  reason?: string;
  submittedCount: number;
  activeTeamCount: number;
}

export function canRevealCurrentRound(
  state: KrampusGameState,
  nowMs: number
): RevealEligibility {
  const activeTeamIds = getActiveTeamIds(state.teams);
  const activeTeamCount = activeTeamIds.length;
  const submittedCount = activeTeamIds.filter((tid) => Boolean(state.submissions[tid])).length;
  const r = state.round;

  if (r.status === 'REVEALED') {
    return {
      allowed: false,
      reason: 'เฉลยรอบนี้ไปแล้ว',
      submittedCount,
      activeTeamCount,
    };
  }

  if (r.status === 'IDLE') {
    return {
      allowed: false,
      reason: 'ยังอยู่ในโหมด Standby กรุณากดเริ่มคำถามก่อน',
      submittedCount,
      activeTeamCount,
    };
  }

  if (r.status === 'LOCKED') {
    return {
      allowed: true,
      submittedCount,
      activeTeamCount,
    };
  }

  const isTimerExpired =
    r.timerEndAt !== null && r.timerEndAt !== undefined
      ? nowMs >= r.timerEndAt
      : r.timerStartedAt !== null && nowMs - r.timerStartedAt >= r.durationSeconds * 1000;

  if (
    r.gameStage === 'POLL_MINE' &&
    (r.eightDoorsSubRound === 'SUB1_SURVIVAL' || r.eightDoorsSubRound === 'SUB2_SNAKE_DRAFT')
  ) {
    const suggested = getSuggestedSafeRange(r.choiceCount, r.eightDoorsSubRound);
    const safeMin = r.safeRankMin ?? suggested.min;
    const safeMax = r.safeRankMax ?? suggested.max;
    const activeDoors = r.choices.slice(0, r.choiceCount);
    const allSafeOpened = activeDoors
      .filter((c) => {
        const cr = c.rank ?? 99;
        return cr >= safeMin && cr <= safeMax;
      })
      .every((c) => c.isOpened);
    const allTurnsUsed =
      (r.snakeDraftOrder?.length ?? 0) > 0 &&
      (r.snakeDraftIndex ?? 0) >= (r.snakeDraftOrder?.length ?? 0);
    const hasDeferredPicks =
      (r.doorRevealMode || 'instant') === 'after_all' && (r.snakeDraftPicks?.length ?? 0) > 0;

    if (isTimerExpired || allSafeOpened || allTurnsUsed || hasDeferredPicks) {
      return { allowed: true, submittedCount, activeTeamCount };
    }
    const turnsDone = r.snakeDraftIndex ?? 0;
    const turnsTotal = r.snakeDraftOrder?.length ?? activeTeamCount * 2;
    return {
      allowed: false,
      reason: `รอ Snake Draft ครบคิว (${turnsDone}/${turnsTotal}) หรือกดหยุด/ล็อกคำตอบก่อน`,
      submittedCount,
      activeTeamCount,
    };
  }

  if (
    (r.gameStage === 'POLL_MINE' && r.eightDoorsSubRound === 'SUB3_POLARITY') ||
    (r.gameStage === 'TIMEJINX' && r.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER')
  ) {
    return {
      allowed: true,
      reason: 'รอบเก้าอี้ดนตรีออฟไลน์ — พร้อมเฉลยเก้าอี้หน้าห้องได้ทันที',
      submittedCount,
      activeTeamCount,
    };
  }

  return {
    allowed: isTimerExpired || (activeTeamCount > 0 && submittedCount >= activeTeamCount),
    reason: `รอแก๊งตอบครบ (${submittedCount}/${activeTeamCount}) หรือกดหยุด/ล็อกคำตอบก่อน`,
    submittedCount,
    activeTeamCount,
  };
}

/**
 * Pure check for whether the Question Text & Choices are allowed to be displayed on `/play`.
 * Requirement 1: NEVER render any question text, choices, or Game 1 preview on `/play`
 * when in LOBBY / WORLD_MAP or while the round is still in Standby (`status === 'IDLE'`).
 */
export function shouldShowQuestionOnPlayerScreen(round: RoundConfig): boolean {
  if (
    round.gameStage === 'LOBBY' ||
    round.gameStage === 'WORLD_MAP' ||
    round.gameStage === 'FINALE'
  ) {
    return false;
  }
  if (
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    (round.chronoPhase || 'YEAR_GUESS') !== 'YEAR_GUESS'
  ) {
    return false;
  }
  if (round.status === 'IDLE' && !round.questionPreviewOpen) {
    return false;
  }
  return true;
}

/**
 * Team Name Anonymization Rule:
 * During active gameplay (Games 1–4), returns only `Team N`.
 * Reveals full custom team name + icon ONLY on the Grand Leaderboard / Finale / Pre-Game Lobby.
 */
export function getDisplayTeamLabel(
  team: Team | undefined,
  options?: { revealIdentity?: boolean }
): string {
  if (!team) return 'แก๊ง ?';
  if (options?.revealIdentity) {
    return `${team.icon} ${team.name}`;
  }
  return `แก๊ง ${team.number}`;
}

/**
 * Exclusive 1-Team-Per-Slot Chair Assignment for Game 1.3 & Game 2.3:
 * Assigning `teamId` to `chairIndex` automatically clears any prior team on that slot
 * (or toggles off if `teamId` was already the sole occupant).
 */
/** Gangs in 2.3 for which the Host has confirmed neither a chair nor that they are not sitting. */
export function getUnconfirmedChairTeams(state: Pick<KrampusGameState, 'teams' | 'round'>): TeamId[] {
  const seated = Object.values(getNormalizedChairAssignments(state.round)).flat();
  return getActiveTeamIds(state.teams).filter(
    (tid) => !seated.includes(tid) && !state.round.chairAbsent?.includes(tid)
  );
}

/** Host's word on where a gang sits in 2.3: a chair counted from 0, or nowhere. Choosing the same again takes it back. */
export function confirmChair(round: RoundConfig, tid: TeamId, chair: number | 'ABSENT'): RoundConfig {
  const wasAbsent = Boolean(round.chairAbsent?.includes(tid));
  const chairAbsent = (round.chairAbsent ?? []).filter((id) => id !== tid);
  const chairs = getNormalizedChairAssignments(round);
  if (chair !== 'ABSENT') {
    return { ...round, chairAbsent, chairAssignments: setExclusiveTeamOnChair(chairs, chair, tid) };
  }
  const left = Object.entries(chairs).filter(([, seated]) => !seated.includes(tid));
  return {
    ...round,
    chairAbsent: wasAbsent ? chairAbsent : [...chairAbsent, tid],
    chairAssignments: Object.fromEntries(left),
  };
}

export function setExclusiveTeamOnChair(
  current: Record<number, string[]> | undefined,
  chairIndex: number,
  teamId: TeamId
): Record<number, TeamId[]> {
  const next: Record<number, TeamId[]> = {};
  if (current) {
    for (const [k, list] of Object.entries(current)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || !Array.isArray(list)) continue;
      const valid = list.filter(
        (t): t is TeamId => t === 'team1' || t === 'team2' || t === 'team3' || t === 'team4'
      );
      if (valid.length > 0) {
        next[idx] = [valid[0]];
      }
    }
  }
  const existing = next[chairIndex] || [];
  if (existing.includes(teamId)) {
    delete next[chairIndex];
  } else {
    for (const key of Object.keys(next)) {
      const idx = Number(key);
      if (next[idx]?.includes(teamId)) {
        delete next[idx];
      }
    }
    next[chairIndex] = [teamId];
  }
  return next;
}

/**
 * Assigns `teamId` exclusively to `chairIndex`, while allowing each team to occupy
 * up to `maxChairsPerTeam` chairs (used in Game 1.3 Polarity where each team picks 2 answers).
 */
export function setTeamOnChairWithLimit(
  current: Record<number, string[]> | undefined,
  chairIndex: number,
  teamId: TeamId,
  maxChairsPerTeam: number = 2
): Record<number, TeamId[]> {
  const next: Record<number, TeamId[]> = {};
  if (current) {
    for (const [k, list] of Object.entries(current)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || !Array.isArray(list)) continue;
      const valid = list.filter(
        (t): t is TeamId => t === 'team1' || t === 'team2' || t === 'team3' || t === 'team4'
      );
      if (valid.length > 0) {
        next[idx] = [valid[0]];
      }
    }
  }
  const existing = next[chairIndex] || [];
  if (existing.includes(teamId)) {
    delete next[chairIndex];
    return next;
  }
  const ownedIndices = Object.keys(next)
    .map(Number)
    .filter((idx) => next[idx]?.includes(teamId))
    .sort((a, b) => a - b);
  while (ownedIndices.length >= Math.max(1, maxChairsPerTeam)) {
    const oldest = ownedIndices.shift();
    if (oldest !== undefined) {
      delete next[oldest];
    }
  }
  next[chairIndex] = [teamId];
  return next;
}

/**
 * Pure check for whether all active teams have submitted in a simultaneous round
 * (used to auto-stop the countdown timer immediately upon completion).
 */
export function areAllActiveTeamsSubmitted(state: KrampusGameState): boolean {
  const active = getStairsClimbers(state.round.lastMan, getActiveTeamIds(state.teams));
  if (active.length === 0) return false;
  return active.every((tid) => Boolean(state.submissions?.[tid]));
}

const BUY_TIME_RULE = `หมดเวลาแล้วยังซื้อเพิ่มได้ ${EXTRA_TIME_SECONDS} วินาที จ่ายข้า ${EXTRA_TIME_PRICE} ฿ แก๊งที่กดก่อนได้ไปแก๊งเดียว`;

export interface PlayerRulesSpec {
  badge: string;
  title: string;
  goal: string;
  howToPlay: string[];
  penalty: string;
}

/**
 * Context-aware rules for the toggleable `📜 กติกาเกมนี้` drawer on `/play`.
 */
export function getPlayerRulesForRound(round: RoundConfig): PlayerRulesSpec {
  if (round.gameStage === 'POLL_MINE') {
    const sub = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
    if (sub === 'SUB3_POLARITY') {
      return {
        badge: getRoom1Label(3),
        title: 'รอบตัดสิน! ไฟหมดคือตาย~',
        goal: 'เปิดอันดับ 12 ให้เจอก่อน แล้วค่อยหา 11, 10, 9 ต่อไปเรื่อย ๆ ห้ามข้าม',
        howToPlay: [
          'ทุกรอบข้าสลับคิวใหม่ ใครเปิดก่อน ดูบนจอใหญ่เอา ส่วนเงินกับคบเพลิงที่เหลือ ใช้ต่อได้เลย',
          'เล่นครบ 2 รอบก็จบ',
          'เปิดถูก ข้าให้ 100 ฿ แล้วเปิดประตูค้างไว้ให้ ไปหาอันดับต่อไปได้เลย',
          DOOR_BET_RULE,
          DOOR_CURSE_RULE,
        ],
        penalty: `เปิดผิด ข้าดับไฟ 1 ดวงแล้วปิดประตูคืน บานนั้นอันดับไหน ข้าไม่บอก~ ไฟหมดเมื่อไหร่ ตายทันที รอบนี้มีเงินก็ช่วยไม่ได้ ${NO_DOOR_RULE}`,
      };
    }
    if (sub === 'SUB2_SNAKE_DRAFT' || sub === 'SUB2_AUCTION' || sub === 'SUB2_DOOR_AND_BET') {
      return {
        badge: getRoom1Label(2),
        title: 'ที่หนึ่งก็เป็นกับดักได้นะ~',
        goal: 'คราวนี้หาอันดับ 3 ถึง 7 ให้เจอ เจอบานไหน ข้าให้ 200 ฿ แถมไฟอีก 1 ดวง',
        howToPlay: [
          getPollMineRuleText('แก๊ง 4 ได้เปิดก่อน แล้วไล่ลงมาถึงแก๊ง 1 วนสองรอบ เจอครบ 5 บานก็จบเลย', round),
          'อันดับ 1 กับ 2 ข้าวางกับดักไว้แล้ว ตั้งแต่อันดับ 8 ลงไปก็ด้วย',
          'เงินกับคบเพลิงที่เหลือจากข้อแรก ใช้ต่อได้เลย',
          DOOR_DOUBLE_RULE,
          DOOR_BET_RULE,
          ...(isPollMineWaitMode(round) ? [] : [DOOR_CURSE_RULE]),
        ],
        penalty:
          'เจอกับดัก ข้าดับไฟ 1 ดวง ถ้าเปิดโดนกับดักครบ 7 บาน ข้าริบทุกแก๊ง แก๊งละ 200 ฿ ส่วนใครไฟหมด ต้องจ่ายข้า 500 ฿ แลกไฟ 2 ดวง ' + NO_DOOR_RULE,
      };
    }
    return {
      badge: getRoom1Label(1),
      title: 'คนส่วนใหญ่ตอบอะไรกันนะ?',
      goal: 'หา 5 คำตอบที่คนตอบเยอะที่สุดให้เจอ เจอบานไหน ข้าให้ 200 ฿ แถมไฟอีก 1 ดวง',
      howToPlay: [
        'ข้าใจดี แจกแก๊งละ 2,000 ฿ กับคบเพลิง 3 ดวงไว้ก่อน ใครได้ของจากลานประมูลก็บวกเพิ่มไป',
        getPollMineRuleText('แก๊ง 1 เปิดก่อน แล้วไล่ไปถึงแก๊ง 4 วนสองรอบ เจอครบ 5 บานก็จบเลย', round),
        getPollMineRuleText('เปิดปุ๊บรู้ปั๊บว่าอยู่อันดับไหน~', round),
        DOOR_DOUBLE_RULE,
        DOOR_BET_RULE,
        ...(isPollMineWaitMode(round) ? [] : [DOOR_CURSE_RULE]),
      ],
      penalty:
        'เจอกับดัก ข้าดับไฟ 1 ดวง ถ้าเปิดโดนกับดักครบ 7 บาน ข้าริบทุกแก๊ง แก๊งละ 200 ฿ ส่วนใครไฟหมด ต้องจ่ายข้า 500 ฿ แลกไฟ 2 ดวง ' + NO_DOOR_RULE,
    };
  }

  if (round.gameStage === 'TIMEJINX') {
    const sub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
    if (sub === 'CHRONO_SUB3_FAST_FINGER') {
      return {
        badge: ROOM2_PART_NAMES.CHRONO_SUB3_FAST_FINGER,
        title: 'วางมือถือซะ รอบนี้ข้าจะให้วิ่ง~',
        goal: 'ส่งคนไปนั่งเก้าอี้ที่ตรงกับคำตอบ แก๊งละ 1 ตัว ตรงเป๊ะได้ 1,000 ฿ พลาดไม่เกิน 2 ได้ 400 ฿',
        howToPlay: [
          'อ่านคำถามบนจอใหญ่ก่อน เดี๋ยวข้าเปิดเลขบนเก้าอี้ทั้ง 10 ตัวให้',
          'เก้าอี้หน้าห้องเรียงจากซ้ายไปขวาเหมือนบนจอ รีบไปนั่งให้ทันเวลาล่ะ',
        ],
        penalty: `พลาดตั้งแต่ 3 ขึ้นไป ข้าริบหน่วยละ 100 ฿ แต่ไม่เกิน 600 ฿ ไม่ส่งใครมานั่งก็โดนนะ นับรวมทั้งห้องนี้ ${NO_ANSWER_RULE}`,
      };
    }
    if (sub === 'CHRONO_SUB2_TRAP') {
      return {
        badge: ROOM2_PART_NAMES.CHRONO_SUB2_TRAP,
        title: 'ใครเคยแค้นใคร เชิญเลย~',
        goal: 'ปากับดักใส่แก๊งอื่นให้ทายยาก แล้วทายของตัวเองให้แม่น ตรงเป๊ะได้ 600 ฿ ใกล้พอได้ 300 ฿',
        howToPlay: [
          'หมุนวงล้อแก๊งละครั้ง ได้กับดักกับโล่เท่าไหร่ ใช้ให้พอทั้ง 3 ข้อนะ โล่ 1 ใบกันกับดักได้ 1 ลูก',
          'สองข้อแรกข้าจับฉลากกติกาพิเศษก่อนปา ข้อสุดท้ายสลับกัน ต้องปาก่อนแล้วข้าค่อยจับ',
          'โดนกับดัก 1 ลูก ทายได้แค่เลขคู่หรือเลขคี่ โดน 2 ลูก ทายได้ทีละ 5 โดน 3 ลูกขึ้นไป ทายได้ทีละ 10',
          'โดนกับดักแล้วยังทายตรงเป๊ะ หรือพลาดแค่ 1 ข้าจ่ายให้ 2 เท่าเลย',
          BUY_TIME_RULE,
        ],
        penalty: `ทายไกลเกินระยะ ข้าริบ 100 ฿ แล้วเพิ่มทีละ 100 ฿ แต่ไม่เกิน 500 ฿ ถ้าข้อนั้นข้าจับได้คืนเลือดเดือด คนที่โดนกับดักเสีย 2 เท่า ${NO_ANSWER_RULE}`,
      };
    }
    return {
      badge: ROOM2_PART_NAMES.CHRONO_SUB1_CLASSIC,
      title: 'จำได้ไหมว่าเรื่องนี้เกิดปีไหน?',
      goal: 'ดูเรื่องบนจอแล้วเดาคำตอบให้ใกล้ที่สุด ตรงเป๊ะ ข้าให้เลย 600 ฿',
      howToPlay: [
        'อ่านโจทย์ให้จบก่อน พอข้าเริ่มจับเวลา ค่อยเลื่อนเลือกคำตอบ',
        'ทายใกล้พอ ข้ายังให้ 300 ฿ ต้องใกล้แค่ไหนไม่เท่ากันทุกข้อ ข้าบอกไว้บนจอกับในมือถือ',
        BUY_TIME_RULE,
      ],
      penalty: `ทายไกลเกินระยะ ข้าริบ 100 ฿ แล้วเพิ่มทีละ 100 ฿ แต่ไม่เกิน 400 ฿ หมดตัวเมื่อไหร่ข้าก็ไม่ริบต่อหรอก เงียบก็ไม่รอดนะ ${NO_ANSWER_RULE}`,
    };
  }

  if (round.gameStage === 'QUIXORT') {
    return {
      badge: ROOM3,
      title: 'ของเล่นข้าปนกันหมดแล้ว~',
      goal: 'เรียงของ 12 ชิ้นให้ถูกลำดับ ข้ามีให้ 600 ฿ ผิดช่องหนึ่งข้าหัก 50 ฿ ไม่ผิดเลย ข้าแถมให้อีก 200 ฿',
      howToPlay: [
        '🧩 แก๊งเรียง เลือกของขวัญมาหนึ่งกล่อง แล้วไปเรียงหน้าเวทีให้เสร็จก่อนหมดเวลา',
        '🃏 แก๊งถือคำตอบ มีเวลาจำ 60 วิ แล้วคอยบอกแก๊งเรียง ใบไหนเป็นตัวป่วน ข้าให้เห็นแค่ตัวเลข ชื่อต้องเดาเอาเอง~ คนไม่ครบ 12 เอลฟ์ลงไปช่วยถือได้',
        '😈 แก๊งแกล้ง ดับไฟนาฬิกาได้แก๊งละครั้ง แต่นาทีสุดท้ายข้าไม่ให้กดแล้ว ถ้าไม่มีใครดับ ข้าดับเอง~',
        '📱 แก๊งแกล้งต้องแอบเรียงในมือถือไปด้วย เห็นตัวเลือกเหมือนแก๊งถือคำตอบเลย ถูกครบ 12 ช่อง ข้าให้ 400 ฿ ผิดแม้แต่ช่องเดียวก็อด แต่อย่าลืมกดส่งล่ะ~',
      ],
      penalty: `แก๊งถือคำตอบไม่โดนหักเงิน ถ้าแก๊งเรียงผิดไม่เกิน 2 ช่อง ข้าให้ 300 ฿ แต่ถ้าผิดเกิน 3 ช่อง โดนข้าสาป เริ่มห้องสุดท้ายด้วยหัวใจแค่ 2 ดวง! ${NO_ORDER_RULE}`,
    };
  }

  if (round.gameStage === 'TRIVIA_MURDER') {
    const lms = round.lastMan;
    const isP2 = lms?.phase?.startsWith('PART2_') || lms?.phase === 'CHAMPION';
    const isSplitOrSteal =
      !isP2 &&
      lms?.activeMinigame === 'SPLIT_OR_STEAL' &&
      (lms.phase === 'PART1_MINIGAME_POSTER' ||
        lms.phase === 'MINIGAME_RULES' ||
        lms.phase === 'PART1_MINIGAME' ||
        lms.phase === 'PART1_MINIGAME_REVEAL');

    if (isSplitOrSteal) {
      return {
        badge: ROOM4_MINIGAME,
        title: '🤝 แบ่ง หรือ แย่ง',
        goal: 'มีเงินกองกลาง 300 ฿ แก๊งบนลานแอบเลือกว่าจะแบ่งหรือจะแย่ง',
        howToPlay: [
          'แบ่งกันทุกแก๊ง รอดหมด ถ้ามี 2 แก๊งได้แก๊งละ 150 ฿ มากกว่านั้นได้แก๊งละ 100 ฿',
          'แย่งอยู่แก๊งเดียว เอาไปเลย 300 ฿ ส่วนแก๊งที่แบ่ง เสียหัวใจ 1 ดวง',
          'แย่งพร้อมกัน 2 แก๊งขึ้นไป ไม่มีใครได้เงิน และเสียหัวใจกันทุกแก๊งบนลาน',
          'แก๊งที่รอดกับวิญญาณ ทายผลได้ ทายถูก ข้าให้ 100 ฿',
        ],
        penalty: 'หมดเวลาแล้วยังไม่เลือก เสียหัวใจ 1 ดวงนะ~',
      };
    }

    return {
      badge: isP2 ? STAIRS_LABEL : ROOM4,
      title: isP2 ? 'ใครจะถึงบัลลังก์ของข้าก่อนน้า~' : 'ตอบผิดเมื่อไหร่ ลงมาเล่นกับข้านะ~',
      goal: isP2
        ? 'ปีนให้ถึงบัลลังก์ขั้น 25 แล้วนั่งให้รอดอีก 1 ข้อ โดยที่ยังไม่เป็นวิญญาณ'
        : 'เอาชีวิตให้รอด 5 รอบ รักษาหัวใจไว้ให้ดี ข้าให้มาแก๊งละ 3 ดวง ใครติดคำสาปจากโรงงานของเล่นต้องสาป เหลือ 2 ดวง',
      howToPlay: isP2
        ? [
            'ข้อไหนจริง แตะเลือก ข้อไหนไม่จริง ปล่อยไว้ ตัดสินถูกข้อละ 1 ขั้น',
            'แก๊งที่รอดได้ตอบ 2 ข้อ วิญญาณได้ตอบ 3 ข้อ และถ้าเจอแก๊งที่รอดบนขั้นเดียวกัน ได้สิงร่างเลย',
            'ข้าพังบันไดไล่ขึ้นไปข้อละ 1.5 ถึง 2 ขั้น',
            STAIRS_RUN_RULE,
            STAIRS_PULL_RULE,
            STAIRS_HAUNT_RULE,
            STAIRS_BRIBE_RULE,
            STAIRS_MYSTERY_RULE,
            STAIRS_THRONE_RULE,
          ]
        : [
            'ตอบถูกได้ 250 ฿ ถ้าถูกอยู่แก๊งเดียวได้ 500 ฿ ถ้าถูกกันทุกแก๊ง ข้าแถมให้อีกแก๊งละ 100 ฿',
            'ตอบผิด ต้องลงลานประหารไปเล่นมินิเกม เล่นเกมไหน ข้าจะบอกกติกาบนจอใหญ่ก่อนเริ่ม',
            'บางรอบข้าให้แก๊งที่พลาดลากเพื่อนลงลานได้ด้วย ตอบถูกก็อย่าเพิ่งวางใจล่ะ~',
          ],
      penalty: isP2
        ? 'ไม่กดตอบ ถอย 1 ขั้น โดนข้าไล่ทัน กลายเป็นวิญญาณ'
        : 'แพ้มินิเกม เสียหัวใจ 1 ดวง หัวใจหมดเมื่อไหร่ กลายเป็นวิญญาณ',
    };
  }

  return {
    badge: 'THE KRAMPUS EVE',
    title: 'กติกาเอาชีวิตรอดในคฤหาสน์',
    goal: 'กอบโกยเงินจาก 3 ห้องแรกให้หนำใจ แล้วใช้มันมาชิงบัลลังก์ของข้าในห้องสุดท้าย~ ใครถึงก่อน ชนะ!',
    howToPlay: [
      'เงินที่เหลือติดตัว แลกเป็นขั้นบันไดหนีตายได้... ถ้ารอดไปถึงนะ~',
      'Holy Coins ติดตัวไปทุกห้อง แต่ของวิเศษ (🔥/💣/🛡️) ข้ายึดคืนเมื่อจบเกมนั้น',
      'อยากรู้อันดับระหว่างเกมรึ? ข้าไม่บอกหรอก~ ดูได้แค่เงินที่ได้หรือเสียในแต่ละข้อ',
    ],
    penalty: 'พลาดเมื่อไหร่ ข้าขอริบเงินหรือพลังชีวิตของพวกเจ้าไปล่ะ!',
  };
}

export interface AnswerOutcomeBadgeStyle {
  delta: number;
  outcome: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  containerClass: string;
  badgeClass: string;
  badgeText: string;
}

/**
 * Requirement 4: Universal Answer Outcome Border & Icon Feedback (`/play`)
 * Maps a net Holy Coins (`฿`) change (`delta`) to consistent green/red/gray border and badge classes.
 */
export function getAnswerOutcomeFeedbackStyle(delta: number): AnswerOutcomeBadgeStyle {
  if (delta > 0) {
    return {
      delta,
      outcome: 'POSITIVE',
      containerClass:
        'border-2 border-emerald-500 bg-emerald-950/40 shadow-[0_0_30px_rgba(16,185,129,0.28)]',
      badgeClass: 'bg-emerald-500 text-slate-950 border-white',
      badgeText: `✅ +${delta.toLocaleString()} ฿`,
    };
  }
  if (delta < 0) {
    return {
      delta,
      outcome: 'NEGATIVE',
      containerClass:
        'border-2 border-rose-500 bg-rose-950/40 shadow-[0_0_30px_rgba(244,63,94,0.28)]',
      badgeClass: 'bg-rose-600 text-white border-rose-200',
      badgeText: `❌ ${delta.toLocaleString()} ฿`,
    };
  }
  return {
    delta: 0,
    outcome: 'NEUTRAL',
    containerClass: 'border-2 border-slate-500 bg-slate-800/40',
    badgeClass: 'bg-slate-700 text-slate-200 border-slate-500',
    badgeText: '➖ 0 ฿',
  };
}

/**
 * Pure calculator for a team's net Holy Coins (`฿`) change in the current revealed round across Games 1, 2, 3, and 4.
 */
export function computeTeamRoundCoinDelta(
  state: KrampusGameState,
  teamId: TeamId
): number {
  const r = state.round;
  const sub = state.submissions[teamId];

  // Game 1: The Doors of Doom
  if (r.gameStage === 'POLL_MINE') {
    const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
    if (subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') {
      const picks = (r.snakeDraftPicks || []).filter((p) => p.teamId === teamId);
      const safeCount = picks.filter((p) => p.isSafe).length;
      return safeCount * 300;
    }
    if (subRound === 'SUB2_DOOR_AND_BET') {
      const suggested = getSuggestedSafeRange(r.choiceCount, 'SUB2_DOOR_AND_BET');
      const safeMin = r.safeRankMin ?? suggested.min;
      const safeMax = r.safeRankMax ?? suggested.max;
      const winnerTid = r.auctionWinnerTeamId;
      const winnerSub = winnerTid ? state.submissions[winnerTid] : undefined;
      const doorKey = String(winnerSub?.value || r.lastOpenedDoorKey || '');
      const door = r.choices.find((c) => c.key === doorKey);
      const rank = door?.rank ?? r.choiceCount;
      const isSuccess = rank >= 1 && rank >= safeMin && rank <= safeMax;
      if (teamId === winnerTid) {
        if (!isSuccess) return 0;
        return r.cowardFreePick ? 0 : 700;
      }
      if (!sub) return 0;
      const betChoice = String(sub.value || sub.secondaryValue || 'SAFE');
      const betSafe = betChoice === 'SAFE';
      const betCorrect = (betSafe && isSuccess) || (!betSafe && !isSuccess);
      return betCorrect ? 200 : -100;
    }
    if (subRound === 'SUB3_POLARITY') {
      const normalized = getNormalizedChairAssignments(r);
      const hasAnyChair = Object.values(normalized).some((arr) => arr.includes(teamId));
      if (hasAnyChair) {
        return scoreGame13ChairAssignment(r, teamId).delta;
      }
      if (!sub) return 0;
      const lastRank = r.choiceCount || 8;
      const door1Key = r.choices.slice(0, lastRank).find((c) => c.rank === 1)?.key || 'A';
      const doorLastKey =
        r.choices.slice(0, lastRank).find((c) => c.rank === lastRank)?.key ||
        DOOR_LABELS[lastRank - 1] ||
        'H';
      const hit1 = String(sub.value || '') === door1Key;
      const hitLast = String(sub.secondaryValue || '') === doorLastKey;
      const hits = (hit1 ? 1 : 0) + (hitLast ? 1 : 0);
      return hits === 2 ? 700 : hits === 1 ? 300 : 0;
    }
  }

  // Game 2: The Chrono Crush
  if (r.gameStage === 'TIMEJINX' || r.inputMode === 'MODE_B_YEAR') {
    const fine = r.noAnswerFines?.[teamId];
    if (fine) return -fine;
    if (r.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') {
      const normalized = getNormalizedChairAssignments(r);
      const hasAnyChair = Object.values(normalized).some((arr) => arr.includes(teamId));
      if (hasAnyChair) {
        return scoreGame23ChairAssignment(r, teamId).delta;
      }
    }
    if (!sub) return 0;
    const guessedYear = Number(sub.value);
    if (!Number.isFinite(guessedYear)) return 0;
    let maxDiff = 0;
    for (const tid of TEAM_ORDER) {
      const s = state.submissions[tid];
      if (!s) continue;
      const d = Math.abs(Number(s.value) - r.targetYear);
      if (d > maxDiff) maxDiff = d;
    }
    return scoreChronoTeam(r, teamId, guessedYear, maxDiff).delta;
  }

  // Game 3: The Toy Factory Chaos
  if (r.gameStage === 'QUIXORT' && r.toyFactory) {
    const tf = r.toyFactory;
    const pair = tf.pairings[tf.roundIndex - 1];
    if (!pair) return 0;
    const score = getToyFactoryRoundScore(tf.revealSlots, getToyFactoryElfHelp(state.teams, pair));
    if (teamId === pair.sortingTeamId) return score.sortingReward;
    if (teamId === pair.holdingTeamId) return score.holdingReward;
    return tf.saboteurSubmissions?.[teamId]?.rewardCoins ?? -(r.noAnswerFines?.[teamId] ?? 0);
  }

  // Game 4: The Last Man Standing
  if (r.gameStage === 'TRIVIA_MURDER') {
    if (!sub) return 0;
    const chosenKey = String(sub.value);
    const isCorrect =
      r.correctChoices.includes(chosenKey) ||
      Boolean(r.choices.find((c) => c.key === chosenKey)?.isCorrect);
    if (r.lastMan?.phase.startsWith('PART1_')) {
      if (!isCorrect) return 0;
      const activeIds = getActiveTeamIds(state.teams);
      const correctCount = activeIds.filter((tid) => {
        const s = state.submissions[tid];
        if (!s) return false;
        const k = String(s.value);
        return (
          r.correctChoices.includes(k) || Boolean(r.choices.find((c) => c.key === k)?.isCorrect)
        );
      }).length;
      return (correctCount === 1 ? 500 : 250) + (r.lastMan.part1RoundBonusAll ?? 0);
    }
    return isCorrect ? r.rewardCoins : -r.penaltyCoins;
  }

  if (r.inputMode === 'MODE_A_CHOICE' && sub) {
    const k = String(sub.value);
    const isCorrect =
      r.correctChoices.includes(k) || Boolean(r.choices.find((c) => c.key === k)?.isCorrect);
    return isCorrect ? r.rewardCoins : -r.penaltyCoins;
  }

  return 0;
}

export interface OfflineChairScoreEntry {
  teamId: TeamId;
  chairs: string[];
  chairCount: number;
  delta: number;
  reason: string;
}

/**
 * Pure immutable multi-team & multi-chair toggle helper (`Record<number, TeamId[]>`).
 * - Toggling `teamId` on `chairIndex` NEVER removes other teams on that chair
 *   and NEVER removes `teamId` from any other chair (unlimited chairs per team!).
 */
export function toggleTeamOnChair(
  current: Record<number, string[]> | undefined,
  chairIndex: number,
  teamId: TeamId
): Record<number, TeamId[]> {
  const next: Record<number, TeamId[]> = {};
  if (current) {
    for (const [k, list] of Object.entries(current)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || !Array.isArray(list)) continue;
      const valid = list.filter(
        (t): t is TeamId => t === 'team1' || t === 'team2' || t === 'team3' || t === 'team4'
      );
      if (valid.length > 0) {
        next[idx] = Array.from(new Set(valid));
      }
    }
  }

  const existing = next[chairIndex] || [];
  if (existing.includes(teamId)) {
    const filtered = existing.filter((t) => t !== teamId);
    if (filtered.length > 0) {
      next[chairIndex] = filtered;
    } else {
      delete next[chairIndex];
    }
  } else {
    next[chairIndex] = [...existing, teamId];
  }
  return next;
}

export function clearSingleChair(
  current: Record<number, string[]> | undefined,
  chairIndex: number
): Record<number, TeamId[]> {
  const next: Record<number, TeamId[]> = {};
  if (!current) return next;
  for (const [k, list] of Object.entries(current)) {
    const idx = Number(k);
    if (!Number.isInteger(idx) || idx < 0 || idx === chairIndex || !Array.isArray(list)) continue;
    const valid = list.filter(
      (t): t is TeamId => t === 'team1' || t === 'team2' || t === 'team3' || t === 'team4'
    );
    if (valid.length > 0) {
      next[idx] = Array.from(new Set(valid));
    }
  }
  return next;
}

/**
 * Normalizes chair occupancy into `Record<number, TeamId[]>`, preferring `round.chairAssignments`
 * and seamlessly falling back to legacy `polarityChairs` / `offlineChairAssignments` / `chronoFastFingerClaims`.
 */
export function getNormalizedChairAssignments(round: RoundConfig): Record<number, TeamId[]> {
  if (round.chairAssignments && Object.keys(round.chairAssignments).length > 0) {
    const clean: Record<number, TeamId[]> = {};
    for (const [k, arr] of Object.entries(round.chairAssignments)) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || !Array.isArray(arr)) continue;
      const valid = Array.from(
        new Set(
          arr.filter(
            (t): t is TeamId => t === 'team1' || t === 'team2' || t === 'team3' || t === 'team4'
          )
        )
      );
      if (valid.length > 0) {
        clean[idx] = valid;
      }
    }
    return clean;
  }

  const normalized: Record<number, TeamId[]> = {};
  if (round.gameStage === 'POLL_MINE') {
    const legacy = {
      ...(round.polarityChairs || {}),
      ...(round.offlineChairAssignments || {}),
    };
    const activeChoices = round.choices.slice(0, round.choiceCount || 8);
    for (const [doorKey, tid] of Object.entries(legacy)) {
      if (!tid) continue;
      const idx = activeChoices.findIndex((c) => c.key === doorKey);
      const resolvedIdx = idx !== -1 ? idx : DOOR_LABELS.indexOf(doorKey as (typeof DOOR_LABELS)[number]);
      if (resolvedIdx >= 0) {
        normalized[resolvedIdx] = Array.from(new Set([...(normalized[resolvedIdx] || []), tid]));
      }
    }
    return normalized;
  }

  if (round.gameStage === 'TIMEJINX') {
    const legacy = {
      ...(round.chronoFastFingerClaims || {}),
      ...(round.offlineChairAssignments || {}),
    };
    const startYear = round.yearMin ?? 1980;
    for (const [yrStr, tid] of Object.entries(legacy)) {
      if (!tid) continue;
      const yr = Number(yrStr);
      if (Number.isFinite(yr)) {
        const idx = yr - startYear;
        if (idx >= 0) {
          normalized[idx] = Array.from(new Set([...(normalized[idx] || []), tid]));
        }
      }
    }
  }
  return normalized;
}

/**
 * Pure score calculator for Offline Game 1.3 (Polarity Musical Chairs: 8 or 12 chairs).
 * Supports multiple teams per chair and multiple chairs per team (`Record<number, string[]>`):
 * - Evaluates every chair occupied by `teamId` against the active question's choices:
 *   - `#1` Most Popular chair: `+300 ฿`
 *   - `#lastRank` (`#8` or `#choiceCount`) Least Popular chair: `+300 ฿`
 *   - Occupying BOTH `#1` and `#lastRank`: `+700 ฿` (Sweep bonus!)
 *   - Occupying other chairs (`#2..#(lastRank-1)`) or 0 chairs: `0 ฿`
 */
export function scoreGame13ChairAssignment(
  round: RoundConfig,
  teamId: TeamId
): OfflineChairScoreEntry {
  const normalized = getNormalizedChairAssignments(round);
  const lastRank = round.choiceCount || 8;
  const activeChoices = round.choices.slice(0, lastRank);
  const door1Key = activeChoices.find((c) => c.rank === 1)?.key || 'A';
  const doorLastKey =
    activeChoices.find((c) => c.rank === lastRank)?.key ||
    DOOR_LABELS[lastRank - 1] ||
    'H';

  const pickedKeys: string[] = [];
  for (const [idxStr, teamsOnChair] of Object.entries(normalized)) {
    const idx = Number(idxStr);
    if (!teamsOnChair.includes(teamId)) continue;
    const key = activeChoices[idx]?.key || DOOR_LABELS[idx];
    if (key) {
      pickedKeys.push(key);
    }
  }

  if (pickedKeys.length === 0) {
    return {
      teamId,
      chairs: [],
      chairCount: 0,
      delta: 0,
      reason: 'ไม่ได้นั่งเก้าอี้ (0 ฿)',
    };
  }

  const hit1 = pickedKeys.includes(door1Key);
  const hitLast = pickedKeys.includes(doorLastKey);
  const hits = (hit1 ? 1 : 0) + (hitLast ? 1 : 0);

  if (hits >= 2) {
    return {
      teamId,
      chairs: pickedKeys,
      chairCount: pickedKeys.length,
      delta: 700,
      reason: `นั่งเก้าอี้ ${pickedKeys.join(', ')} ถูกทั้ง #1 และ #${lastRank}! (+700 ฿)`,
    };
  }
  if (hits === 1) {
    const hitLabel = hit1 ? `#1 (${door1Key})` : `#${lastRank} (${doorLastKey})`;
    return {
      teamId,
      chairs: pickedKeys,
      chairCount: pickedKeys.length,
      delta: 300,
      reason: `นั่งเก้าอี้ ${pickedKeys.join(', ')} ตรงกับอันดับ ${hitLabel}! (+300 ฿)`,
    };
  }
  return {
    teamId,
    chairs: pickedKeys,
    chairCount: pickedKeys.length,
    delta: 0,
    reason: `นั่งเก้าอี้ ${pickedKeys.join(', ')} ไม่ตรงกับ #1 หรือ #${lastRank} (0 ฿)`,
  };
}

/**
 * Pure score calculator for Offline Game 2.3 (10 Chrono Musical Chairs: startYear..startYear+9).
 * Uses `calculateOfflineChronoScores` to evaluate EVERY occupied chair individually and sum all deltas!
 */
export function scoreGame23ChairAssignment(
  round: RoundConfig,
  teamId: TeamId
): OfflineChairScoreEntry {
  const normalized = getNormalizedChairAssignments(round);
  const startYear = round.yearMin ?? (round.yearUnit === 'BE' ? 2520 : 1980);
  const allScores = calculateOfflineChronoScores(
    normalized,
    startYear,
    round.targetYear,
    round.elfHalfLossTeamId
  );
  const teamScore = allScores[teamId];

  if (!teamScore || teamScore.chairCount === 0) {
    return {
      teamId,
      chairs: [],
      chairCount: 0,
      delta: 0,
      reason: 'ไม่ได้นั่งเก้าอี้ (0 ฿)',
    };
  }

  const parts = teamScore.perChairBreakdown.map(
    (b) => `${b.year}(${b.delta >= 0 ? `+${b.delta}` : b.delta})`
  );
  const totalStr =
    teamScore.coinDelta > 0
      ? `+${teamScore.coinDelta.toLocaleString()} ฿`
      : `${teamScore.coinDelta.toLocaleString()} ฿`;

  return {
    teamId,
    chairs: teamScore.years.map(String),
    chairCount: teamScore.chairCount,
    delta: teamScore.coinDelta,
    reason: `นั่ง ${teamScore.chairCount} เก้าอี้ [${parts.join(', ')}] รวม ${totalStr}`,
  };
}

/**
 * Pure state reducer that calculates and applies Holy Coins for all 4 teams
 * from the multi-chair seat-assignment matrix in Offline Game 1.3 or Game 2.3.
 * - Guards against accidental double-awarding via `round.offlineChairsAwarded`.
 * - When `options.allowReaward === true` ("แก้ไขและคำนวณใหม่"), cleanly reverts the previous
 *   `offlineChairsAwardedDelta` for this question before applying the newly calculated deltas!
 */
export function applyOfflineChairRewardsToState(
  prev: KrampusGameState,
  nowMs: number = Date.now(),
  options?: { allowReaward?: boolean }
): { nextState: KrampusGameState; entries: OfflineChairScoreEntry[]; summary: string[] } {
  if (prev.round.offlineChairsAwarded && !options?.allowReaward) {
    return {
      nextState: prev,
      entries: [],
      summary: ['แจกคะแนนข้อนี้ไปแล้ว (กด "แก้เก้าอี้" ถ้าอยากเปลี่ยน)'],
    };
  }

  const next = structuredClone(prev);
  const r = next.round;
  const isGame13 = r.gameStage === 'POLL_MINE' && r.eightDoorsSubRound === 'SUB3_POLARITY';
  const isGame23 =
    r.gameStage === 'TIMEJINX' && r.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER';

  const prevBalances: Record<TeamId, number> = {
    team1: prev.teams.team1.coins,
    team2: prev.teams.team2.coins,
    team3: prev.teams.team3.coins,
    team4: prev.teams.team4.coins,
  };

  // A gang without a chair did not sit, whether the Host said so or not
  if (isGame23) r.chairAbsent = [...(r.chairAbsent ?? []), ...getUnconfirmedChairTeams(prev)];

  // If Host recounts the chairs, revert previously awarded deltas for this question first
  if (r.offlineChairsAwarded && options?.allowReaward && r.offlineChairsAwardedDelta) {
    for (const tid of TEAM_ORDER) {
      const oldDelta = r.offlineChairsAwardedDelta[tid] ?? 0;
      next.teams[tid].coins -= oldDelta;
    }
    forgetNoAnswers(next);
  }

  // Recalculating starts over, so Elf Omsin's help on this question is up for grabs again
  if (r.offlineChairsAwarded && r.elfHalfLossTeamId) restoreElfPower(next.teams[r.elfHalfLossTeamId], 2);
  r.elfHalfLossTeamId = null;
  if (isGame23) {
    const saved = TEAM_ORDER.find(
      (tid) =>
        hasElfPower(next.teams[tid], 'OMSIN', 2) && scoreGame23ChairAssignment(r, tid).delta < 0
    );
    if (saved) {
      r.elfHalfLossTeamId = saved;
      markElfUsed(next.teams[saved], 2);
    }
  }

  const entries: OfflineChairScoreEntry[] = [];
  const summary: string[] = [];
  const newAwardedDelta: Partial<Record<TeamId, number>> = {};

  for (const tid of TEAM_ORDER) {
    const entry = isGame13
      ? scoreGame13ChairAssignment(r, tid)
      : isGame23
      ? scoreGame23ChairAssignment(r, tid)
      : { teamId: tid, chairs: [], chairCount: 0, delta: 0, reason: '0 ฿' };
    entries.push(entry);
    const before = next.teams[tid].coins;
    if (isGame23 && entry.chairCount === 0 && r.chairAbsent?.includes(tid)) {
      const fine = chargeNoAnswer(next, tid);
      entry.delta = -fine;
      entry.reason = `ไม่ได้นั่ง เสีย ${fine.toLocaleString()} ฿`;
      summary.push(`${next.teams[tid].name}: ${entry.reason}`);
    } else if (entry.delta < 0) {
      takeCoins(next.teams[tid], -entry.delta);
    } else {
      next.teams[tid].coins += entry.delta;
    }
    // A recount gives back what was really paid
    newAwardedDelta[tid] = next.teams[tid].coins - before;
    if (entry.chairs.length > 0) {
      next.submissions[tid] = {
        teamId: tid,
        value: entry.chairs[0],
        secondaryValue: entry.chairs[1],
        submittedAt: nowMs,
        elapsedMs: 0,
        locked: true,
      };
      summary.push(`${next.teams[tid].name}: ${entry.reason}`);
    } else {
      delete next.submissions[tid];
    }
  }

  if (isGame13) {
    next.round.choices = next.round.choices.map((c) => ({ ...c, isOpened: true }));
  }

  next.round.offlineChairsAwarded = true;
  next.round.offlineChairsAwardedDelta = newAwardedDelta;
  next.round.status = 'REVEALED';
  next.round.rewardsApplied = true;
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;

  if (summary.length > 0 || options?.allowReaward) {
    const compactTxParts = entries
      .filter((e) => e.chairCount > 0 || e.delta !== 0)
      .map((e) => {
        const sign = e.delta > 0 ? `+${e.delta}` : `${e.delta}`;
        return `T${next.teams[e.teamId].number} ${sign}฿ (${e.chairCount})`;
      });
    next.transactions.unshift({
      id: `tx-chairs-${nowMs}`,
      timestamp: nowMs,
      teamId: 'ALL',
      delta: 0,
      reason: `${options?.allowReaward ? 'แก้คะแนนเก้าอี้' : 'เก้าอี้ดนตรี'}: ${
        compactTxParts.length > 0 ? compactTxParts.join(' • ') : '0฿'
      }`,
      prevBalances,
    });
  }

  return { nextState: next, entries, summary };
}

/**
 * Context-aware Mid-Game Leaderboard Open:
 * Records the current `round.gameStage` in `leaderboardReturnPhase` (`isEndOfGameLeaderboard = false`)
 * so clicking Close (`ปิด`) returns directly to the active phase without resetting round progress.
 */
export function openLeaderboardOverlay(prev: KrampusGameState): KrampusGameState {
  if (prev.showLeaderboardOverlay) {
    return prev;
  }
  return {
    ...prev,
    showLeaderboardOverlay: true,
    leaderboardReturnPhase: prev.round.gameStage,
    isEndOfGameLeaderboard: false,
  };
}

/**
 * Pure transition when a main game (Game 1, Game 2, or Game 3) finishes:
 * - Marks the completed game stage in `clearedStages`
 * - Returns `round.gameStage` back to `'LOBBY'` (does NOT auto-launch the next game)
 * - Triggers the End-of-Game Cumulative Scoreboard Popup (`showLeaderboardOverlay: true`, `isEndOfGameLeaderboard: true`)
 */
export function finishMainGameToLobby(
  prev: KrampusGameState,
  completedStage: GameStage
): KrampusGameState {
  const nextTeams = structuredClone(prev.teams);
  for (const tid of TEAM_ORDER) {
    if (!nextTeams[tid]) continue;
      // Enforce Global Resource Rule: ONLY Holy Coins (`coins`) persists across games!
      // Preserve Game 3 `toyFactoryCurse` until Game 4 (`TRIVIA_MURDER`) consumes it.
      nextTeams[tid] = {
        ...nextTeams[tid],
        coins: nextTeams[tid].coins,
        shields: 3,
        candles: 3,
        isInKillingFloor: false,
        toyFactoryCurse:
          completedStage === 'QUIXORT' ? Boolean(nextTeams[tid].toyFactoryCurse) : false,
      };
  }

  return {
    ...prev,
    teams: nextTeams,
    clearedStages: Array.from(new Set([...(prev.clearedStages || []), completedStage])),
    showLeaderboardOverlay: true,
    leaderboardReturnPhase: null,
    isEndOfGameLeaderboard: true,
    submissions: {},
    buzzerQueue: [],
    round: {
      ...prev.round,
      gameStage: 'LOBBY',
      status: 'IDLE',
      timerStartedAt: null,
      timerEndAt: null,
      timerRemainingMs: 0,
      briefingOpen: false,
      snakeDraftOrder: [],
      snakeDraftIndex: 0,
      snakeDraftPicks: [],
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
      toyFactory: undefined,
      lastMan: undefined,
    },
  };
}

/**
 * Context-aware Leaderboard Close Navigation:
 * - Mid-Game (`isEndOfGameLeaderboard === false` and `leaderboardReturnPhase` is set):
 *   Restores `leaderboardReturnPhase` directly while preserving all active round state.
 * - End-of-Game (`isEndOfGameLeaderboard === true` or no return phase):
 *   Routes to the Staircase Hall / Mansion Map Hub (`WORLD_MAP`) so the Host can launch the next game.
 */
export function closeLeaderboardOverlay(prev: KrampusGameState): KrampusGameState {
  if (prev.isEndOfGameLeaderboard === false && prev.leaderboardReturnPhase) {
    const returnPhase = prev.leaderboardReturnPhase;
    return {
      ...prev,
      showLeaderboardOverlay: false,
      leaderboardReturnPhase: null,
      isEndOfGameLeaderboard: false,
      round: {
        ...prev.round,
        gameStage: returnPhase,
      },
    };
  }

  return {
    ...prev,
    roomLocked: true,
    showLeaderboardOverlay: false,
    leaderboardReturnPhase: null,
    isEndOfGameLeaderboard: false,
    showQrOverlay: false,
    round: {
      ...prev.round,
      gameStage: 'WORLD_MAP',
      introStep: 'HALL',
      status: 'IDLE',
      timerStartedAt: null,
      timerEndAt: null,
      timerRemainingMs: 0,
      briefingOpen: false,
      isDemoOpen: false,
      title: 'คฤหาสน์ครามปุส (Mansion World Map)',
      subtitle: 'เลือกด่านบททดสอบทั้ง 4 ห้องแห่งคฤหาสน์ครามปุส',
    },
  };
}

/**
 * Backwards-compatible alias for `closeLeaderboardOverlay`.
 */
export function closeLeaderboardToMansionMap(prev: KrampusGameState): KrampusGameState {
  return closeLeaderboardOverlay(prev);
}

/**
 * Pure Finale Ranking Calculator:
 * Ranks teams 1st, 2nd, 3rd, 4th for the Simplified Final Leaderboard at the end of Game 4.
 */
export function computeFinaleTeamsRanking(state: KrampusGameState): Team[] {
  const championId = state.round.lastMan?.winnerTeamId;
  const lmsStates = state.round.lastMan?.teamStates;

  return TEAM_ORDER.map((tid) => state.teams[tid]).sort((a, b) => {
    if (a.id === championId) return -1;
    if (b.id === championId) return 1;

    if (lmsStates && lmsStates[a.id] && lmsStates[b.id]) {
      const tsA = lmsStates[a.id];
      const tsB = lmsStates[b.id];
      if (tsA.isGhost !== tsB.isGhost) {
        return tsA.isGhost ? 1 : -1;
      }
      if (tsB.step !== tsA.step) {
        return tsB.step - tsA.step;
      }
      if (tsB.hearts !== tsA.hearts) {
        return tsB.hearts - tsA.hearts;
      }
    }

    if (b.coins !== a.coins) return b.coins - a.coins;
    return b.shields - a.shields;
  });
}

export interface RankedTeamEntry {
  team: Team;
  /** Standard competition rank (1, 2, 3, or 4 — e.g. 1, 2, 2, 2 or 1, 1, 3, 4) */
  rank: number;
  /** True when 2 or more teams share this exact rank */
  isTied: boolean;
  /** Compact badge label, e.g. "#1" or "#1 ร่วม" */
  rankLabel: string;
  /** Ordinal badge label for Finale, e.g. "1ST" or "1ST ร่วม" */
  ordinalLabel: string;
  /** True when rank === 1 and team has positive coins & shields */
  isNiceLeader: boolean;
  /** True only when strictly sole 4th place (rank === 4) or coins <= 0 or shields <= 0 */
  isNaughty: boolean;
}

const ORDINAL_BY_RANK: Record<number, string> = {
  1: '1ST',
  2: '2ND',
  3: '3RD',
  4: '4TH',
};

/**
 * Pure Standard Competition Ranking ("1224" shared ranking) by Holy Coins.
 * - Teams with identical `coins` share the exact same `rank` number.
 * - Examples:
 *   - 1300, 1000, 1000, 1000 -> ranks #1, #2, #2, #2 (no team gets #4 / Naughty List)
 *   - 1500, 1500, 1000, 800  -> ranks #1, #1, #3, #4 (both #1 teams get Nice List)
 *   - 1000, 1000, 1000, 1000 -> ranks #1, #1, #1, #1 (all 4 teams share #1 ร่วม)
 */
export function computeSharedTeamsRanking(
  teams: Record<TeamId, Team>
): RankedTeamEntry[] {
  const sorted = TEAM_ORDER.map((id) => teams[id]).sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    if (b.shields !== a.shields) return b.shields - a.shields;
    return a.number - b.number;
  });

  const rawRanks: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0) {
      rawRanks.push(1);
    } else if (sorted[i].coins === sorted[i - 1].coins) {
      rawRanks.push(rawRanks[i - 1]);
    } else {
      rawRanks.push(i + 1);
    }
  }

  const rankCounts = new Map<number, number>();
  for (const r of rawRanks) {
    rankCounts.set(r, (rankCounts.get(r) || 0) + 1);
  }

  return sorted.map((team, idx) => {
    const rank = rawRanks[idx];
    const isTied = (rankCounts.get(rank) || 0) > 1;
    const baseOrdinal = ORDINAL_BY_RANK[rank] || `#${rank}`;
    const isNaughty = rank === 4 || team.coins <= 0 || team.shields <= 0;
    const isNiceLeader = rank === 1 && !isNaughty;

    return {
      team,
      rank,
      isTied,
      rankLabel: isTied ? `ที่ ${rank} ร่วม` : `ที่ ${rank}`,
      ordinalLabel: isTied ? `${baseOrdinal} ร่วม` : baseOrdinal,
      isNiceLeader,
      isNaughty,
    };
  });
}

/**
 * Pure Finale Standard Competition Ranking ("1224" shared ranking) for the end of Game 4.
 * Preserves shared ranks when non-champion teams tie on Game 4 progress & coins.
 */
export function computeFinaleSharedRanking(
  state: KrampusGameState
): RankedTeamEntry[] {
  const sorted = computeFinaleTeamsRanking(state);
  const championId = state.round.lastMan?.winnerTeamId;
  const lmsStates = state.round.lastMan?.teamStates;

  const isSameFinaleScore = (a: Team, b: Team): boolean => {
    if (a.id === championId || b.id === championId) {
      return a.id === b.id;
    }
    if (lmsStates && lmsStates[a.id] && lmsStates[b.id]) {
      const tsA = lmsStates[a.id];
      const tsB = lmsStates[b.id];
      return (
        tsA.isGhost === tsB.isGhost &&
        tsA.step === tsB.step &&
        tsA.hearts === tsB.hearts &&
        a.coins === b.coins
      );
    }
    return a.coins === b.coins;
  };

  const rawRanks: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0) {
      rawRanks.push(1);
    } else if (isSameFinaleScore(sorted[i], sorted[i - 1])) {
      rawRanks.push(rawRanks[i - 1]);
    } else {
      rawRanks.push(i + 1);
    }
  }

  const rankCounts = new Map<number, number>();
  for (const r of rawRanks) {
    rankCounts.set(r, (rankCounts.get(r) || 0) + 1);
  }

  return sorted.map((team, idx) => {
    const rank = rawRanks[idx];
    const isTied = (rankCounts.get(rank) || 0) > 1;
    const baseOrdinal = ORDINAL_BY_RANK[rank] || `#${rank}`;
    const isNaughty = rank === 4 || team.coins <= 0 || team.shields <= 0;
    const isNiceLeader = rank === 1 && !isNaughty;

    return {
      team,
      rank,
      isTied,
      rankLabel: isTied ? `ที่ ${rank} ร่วม` : `ที่ ${rank}`,
      ordinalLabel: isTied ? `${baseOrdinal} ร่วม` : baseOrdinal,
      isNiceLeader,
      isNaughty,
    };
  });
}


/**
 * Crisp live ON AIR mirror label for AdminTopBar showing exactly what /display is projecting.
 */
export function getOnAirMirrorLabel(round: RoundConfig): string {
  if (round.isIntermission) return '☕ ON AIR: พักเบรก';
  if (round.briefingOpen) return '📖 ON AIR: สไลด์กติกา';

  switch (round.gameStage) {
    case 'LOBBY':
      return '🏠 ON AIR: หน้าลงทะเบียน';
    case 'WORLD_MAP':
      if (round.introStep === 'AUCTION') return '🧝 ON AIR: ประมูลเอลฟ์';
      return round.introStep === 'MANSION'
        ? '🏰 ON AIR: หน้าคฤหาสน์'
        : '🗺️ ON AIR: แผนที่ 4 ห้อง';
    case 'FINALE':
      return '🏆 ON AIR: ประกาศผลชนะเลิศ';
    case 'POLL_MINE': {
      const sub = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
      if (sub === 'SUB3_POLARITY') return '📺 ON AIR: ห้อง 1 · ข้อ 3 (1.3)';
      if (sub === 'SUB2_SNAKE_DRAFT') return '📺 ON AIR: ห้อง 1 · ข้อ 2 (1.2)';
      return '📺 ON AIR: ห้อง 1 · ข้อ 1 (1.1)';
    }
    case 'TIMEJINX': {
      const sub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
      if (sub === 'CHRONO_SUB3_FAST_FINGER') return '📺 ON AIR: ห้อง 2 · 2.3 เก้าอี้';
      if (sub === 'CHRONO_SUB2_TRAP') {
        const cp = round.chronoPhase || 'YEAR_GUESS';
        if (cp === 'SPIN_WHEEL') return '📺 ON AIR: ห้อง 2 · 2.2 · กงล้อ';
        if (cp === 'GAME2_2_EVENT') return '📺 ON AIR: ห้อง 2 · 2.2 · สุ่ม Event';
        if (cp === 'GAME2_2_TACTICAL_ALLOCATE' || cp === 'TRAP_PLACEMENT') {
          return '📺 ON AIR: ห้อง 2 · 2.2 · วางระเบิด';
        }
        if (cp === 'GAME2_2_TACTICAL_REVEAL') return '📺 ON AIR: ห้อง 2 · 2.2 · Kill Feed';
        return '📺 ON AIR: ห้อง 2 · 2.2 · ทายปี';
      }
      return '📺 ON AIR: ห้อง 2 · 2.1 คลาสสิก';
    }
    case 'QUIXORT': {
      const tf = round.toyFactory;
      if (!tf) return '📺 ON AIR: ห้อง 3 · โรงงานของเล่นต้องสาป';
      if (tf.phase === 'ROLE_ANNOUNCE') return `📺 ON AIR: ห้อง 3 · ประกาศบทบาทรอบ ${tf.roundIndex}`;
      if (tf.phase === 'ROUND_SUMMARY') return `📺 ON AIR: ห้อง 3 · สรุปผลรอบ ${tf.roundIndex}`;
      return `📺 ON AIR: ห้อง 3 · รอบ ${tf.roundIndex} (${tf.phase})`;
    }
    case 'TRIVIA_MURDER': {
      const lms = round.lastMan;
      if (!lms) return '📺 ON AIR: ห้อง 4 · ลานประหาร';
      if (lms.phase === 'CHAMPION') return '📺 ON AIR: ห้อง 4 · ผู้ชนะ';
      if (lms.phase === 'MINIGAME_RULES') return '📺 ON AIR: ห้อง 4 · กติกามินิเกม';
      if (lms.phase.startsWith('PART2_')) return '📺 ON AIR: ห้อง 4 · บันได 25 ขั้น';
      return `📺 ON AIR: ห้อง 4 · Part 1 R${lms.part1Round}`;
    }
  }
}

export function pauseRoundTimerState(round: RoundConfig, now: number): RoundConfig {
  if (round.status !== 'ACTIVE' || round.isTimerRunning === false) return round;
  const rem =
    typeof round.timerEndAt === 'number'
      ? Math.max(0, round.timerEndAt - now)
      : round.timerRemainingMs ?? (round.durationSeconds || 30) * 1000;
  return {
    ...round,
    isTimerRunning: false,
    timerEndAt: null,
    timerRemainingMs: rem,
  };
}

/** Game 3's card-memorising phase shows its own deadline, so it has to move with the round timer. */
function withSyncedPrepDeadline(round: RoundConfig): RoundConfig {
  const tf = round.toyFactory;
  if (tf?.phase !== 'PREP_10S' || !tf.prepEndsAt) return round;
  return { ...round, toyFactory: { ...tf, prepEndsAt: round.timerEndAt ?? null } };
}

export function resumeRoundTimerState(round: RoundConfig, now: number): RoundConfig {
  if (round.status !== 'ACTIVE' || round.isTimerRunning !== false) return round;
  const rem =
    typeof round.timerRemainingMs === 'number' && round.timerRemainingMs > 0
      ? round.timerRemainingMs
      : (round.durationSeconds || 30) * 1000;
  return withSyncedPrepDeadline({
    ...round,
    isTimerRunning: true,
    timerStartedAt: now,
    timerEndAt: now + rem,
    timerRemainingMs: rem,
  });
}

export const MAX_EXTEND_SECONDS = 600;

/** Whole seconds typed by the Host, or null when the value can't be added to a timer. */
export function parseExtendSeconds(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) return null;
  const seconds = Number(raw);
  return seconds >= 1 && seconds <= MAX_EXTEND_SECONDS ? seconds : null;
}

/** The Host can only add time while the clock is counting down: not paused, and not after it hits 0. */
export function canExtendRoundTimer(round: RoundConfig, now: number): boolean {
  return (
    round.status === 'ACTIVE' &&
    round.isTimerRunning !== false &&
    typeof round.timerEndAt === 'number' &&
    round.timerEndAt > now
  );
}

export function extendRoundTimerState(
  round: RoundConfig,
  addSeconds: number,
  now: number
): RoundConfig {
  if (round.status !== 'ACTIVE' && round.status !== 'LOCKED') return round;
  const addMs = addSeconds * 1000;
  const baseEndAt =
    round.status === 'ACTIVE' &&
    round.isTimerRunning !== false &&
    typeof round.timerEndAt === 'number'
      ? Math.max(now, round.timerEndAt)
      : round.status === 'ACTIVE' && round.isTimerRunning === false
      ? now + Math.max(0, round.timerRemainingMs ?? 0)
      : now;
  const nextEndAt = baseEndAt + addMs;
  return withSyncedPrepDeadline({
    ...round,
    status: 'ACTIVE',
    isTimerRunning: true,
    timerStartedAt: round.timerStartedAt ?? now,
    timerEndAt: nextEndAt,
    timerRemainingMs: Math.max(0, nextEndAt - now),
  });
}

/** Cutting time never lands on 0: the players still get to see the last "3, 2, 1". */
export const MIN_SECONDS_AFTER_CUT = 3;
export const CUT_SECONDS = 15;

export function canCutRoundTimer(round: RoundConfig, now: number): boolean {
  return (
    canExtendRoundTimer(round, now) &&
    (round.timerEndAt as number) - now > MIN_SECONDS_AFTER_CUT * 1000
  );
}

export function cutRoundTimerState(
  round: RoundConfig,
  cutSeconds: number,
  now: number
): RoundConfig {
  if (!canCutRoundTimer(round, now)) return round;
  const nextEndAt = Math.max(
    now + MIN_SECONDS_AFTER_CUT * 1000,
    (round.timerEndAt as number) - cutSeconds * 1000
  );
  return withSyncedPrepDeadline({
    ...round,
    timerEndAt: nextEndAt,
    timerRemainingMs: nextEndAt - now,
  });
}

export function expireRoundTimerState(round: RoundConfig): RoundConfig {
  return {
    ...round,
    status: 'LOCKED',
    isTimerRunning: false,
    timerEndAt: null,
    timerRemainingMs: 0,
  };
}

export function toggleRulesOverlayWithTimerPause(round: RoundConfig, now: number): RoundConfig {
  const nextOpen = !round.briefingOpen;
  if (nextOpen) {
    return {
      ...pauseRoundTimerState(round, now),
      briefingOpen: true,
    };
  }
  const closed: RoundConfig = { ...round, briefingOpen: false };
  return closed.isIntermission ? closed : resumeRoundTimerState(closed, now);
}

export function toggleIntermissionWithTimerPause(round: RoundConfig, now: number): RoundConfig {
  const nextIntermission = !round.isIntermission;
  if (nextIntermission) {
    return {
      ...pauseRoundTimerState(round, now),
      isIntermission: true,
    };
  }
  const resumed: RoundConfig = { ...round, isIntermission: false };
  return resumed.briefingOpen ? resumed : resumeRoundTimerState(resumed, now);
}

/**
 * Host-only circular Undo stack (never serialized into STATE_SYNC).
 */
export function pushHostUndoSnapshot(
  stack: KrampusGameState[],
  snapshot: KrampusGameState,
  maxSize: number = 8
): KrampusGameState[] {
  const next = [...stack, structuredClone(snapshot)];
  return next.length > maxSize ? next.slice(next.length - maxSize) : next;
}
