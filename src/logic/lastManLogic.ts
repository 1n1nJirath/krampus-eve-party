import { STAIRS_LABEL } from './stageNames';
import {
  BLACK_MARKET_ITEMS,
  createInitialLastManState,
  CURSE_CATALOG,
  getActiveTeamIds,
  TEAM_ORDER,
} from '../data/initialData';
import { hasElfPower, markElfUsed } from './elfPowers';
import { applyBargainAction, type BargainAction } from './ladderBargain';
import { getQuestionsForMode } from './questionModeLogic';
import { buildBalancedPart2QuestionDeck, getPart2QuestionByIndex } from './game4';
import {
  AMIDAKUJI_LANES,
  canPlaceAmidakujiRung,
  getCombinedAmidakujiRungs,
  getRopeOwner,
} from './amidakuji';
import {
  KrampusGameState,
  LastManCurseId,
  LastManShopItemId,
  LastManStandingState,
  Part2RevealBreakdownEntry,
  TeamId,
} from '../types/game';

export const LMS_MAX_KILL_FEED_ENTRIES = 12;
export const LMS_PART1_DURATION_SECONDS = 60;
export const LMS_PART2_DURATION_SECONDS = 90;
export const LMS_SELL_SOUL_COINS = 500;

export function isLmsDareVoteTied(lms: Pick<LastManStandingState, 'dareVotes'>): boolean {
  const votes = Object.values(lms.dareVotes || {});
  const spareCount = votes.filter((v) => v === 'SPARE').length;
  const execCount = votes.filter((v) => v === 'EXECUTE').length;
  return spareCount === execCount;
}

export function pushLmsFeed(next: KrampusGameState, now: number, icon: string, message: string) {
  const lms = next.round.lastMan;
  if (!lms) return;
  lms.killFeed = [
    {
      id: `kf-${now}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      icon,
      message,
    },
    ...(lms.killFeed || []),
  ].slice(0, LMS_MAX_KILL_FEED_ENTRIES);
}

export function applyLmsSoulSacrifice(next: KrampusGameState, teamId: TeamId, now: number): boolean {
  const lms = next.round.lastMan;
  const ts = lms?.teamStates?.[teamId];
  const team = next.teams[teamId];
  if (!lms || !ts || !team || ts.isGhost || ts.hearts <= 1 || !lms.phase.startsWith('PART1_')) {
    return false;
  }
  // Anti-exploit: limit Sell Soul to once per Part 1 round to prevent infinite Sell Soul + Revive loops
  if (lms.soulSacrificeUsedRound?.[teamId] === lms.part1Round) {
    return false;
  }
  ts.hearts -= 1;
  team.coins += LMS_SELL_SOUL_COINS;
  lms.soulSacrificeUsedRound = {
    ...(lms.soulSacrificeUsedRound || {}),
    [teamId]: lms.part1Round,
  };
  pushLmsFeed(next, now, '💔', `แก๊ง ${team.number} ➔ ขายวิญญาณ -1 ❤️ (+${LMS_SELL_SOUL_COINS} ฿)`);
  return true;
}

export function applyLmsMiseryPull(
  next: KrampusGameState,
  teamId: TeamId,
  targetTeamId: TeamId,
  now: number
): boolean {
  const lms = next.round.lastMan;
  const targetTs = lms?.teamStates?.[targetTeamId];
  const targetTeam = next.teams[targetTeamId];
  const actorTeam = next.teams[teamId];
  if (
    !lms ||
    lms.phase !== 'PART1_MISERY_PULL' ||
    lms.miseryPullTeamId !== teamId ||
    !targetTs ||
    targetTs.isGhost ||
    targetTs.inKillingFloor
  ) {
    return false;
  }
  targetTs.inKillingFloor = true;
  targetTeam.isInKillingFloor = true;
  lms.phase = 'PART1_BLACK_MARKET';
  lms.miseryPullTeamId = null;
  lms.miseryEndsAt = null;
  next.round.status = 'ACTIVE';
  next.round.durationSeconds = 25;
  next.round.timerStartedAt = now;
  next.round.timerEndAt = now + 25 * 1000;
  next.round.timerRemainingMs = null;
  pushLmsFeed(
    next,
    now,
    '🪝',
    `แก๊ง ${actorTeam.number} ➔ ลากแก๊ง ${targetTeam.number} ลง`
  );
  return true;
}

export function applyLmsBuyItem(
  next: KrampusGameState,
  teamId: TeamId,
  itemId: LastManShopItemId,
  targetTeamId: TeamId | undefined,
  now: number
): boolean {
  const lms = next.round.lastMan;
  const buyerTs = lms?.teamStates?.[teamId];
  const buyerTeam = next.teams[teamId];
  const meta = BLACK_MARKET_ITEMS.find((m) => m.id === itemId);
  if (
    !lms ||
    lms.phase !== 'PART1_BLACK_MARKET' ||
    next.round.status !== 'ACTIVE' ||
    !buyerTs ||
    !buyerTeam ||
    buyerTs.isGhost ||
    buyerTs.hearts <= 0 ||
    !meta ||
    buyerTeam.coins < meta.price ||
    (lms.roundStock[itemId] || 0) <= 0
  ) {
    return false;
  }

  const curseKeys = Object.keys(CURSE_CATALOG) as LastManCurseId[];
  let ok = false;
  let icon = meta.icon;
  let msg = '';

  if (itemId === 'CURSE_BOX' && targetTeamId) {
    const tTs = lms.teamStates[targetTeamId];
    const tTeam = next.teams[targetTeamId];
    if (tTs && !tTs.isGhost && tTs.inKillingFloor) {
      ok = true;
      const curse = curseKeys[Math.floor(Math.random() * curseKeys.length)];
      const curseMeta = CURSE_CATALOG[curse];
      if (tTs.mirrorShield) {
        tTs.mirrorShield = false;
        buyerTs.activeCurse = curse;
        icon = '🪞';
        msg = `แก๊ง ${tTeam.number} ➔ สะท้อนคำสาปใส่แก๊ง ${buyerTeam.number}`;
      } else {
        tTs.activeCurse = curse;
        msg = `แก๊ง ${buyerTeam.number} ➔ สาปแก๊ง ${tTeam.number} (${curseMeta.name})`;
      }
    }
  } else if (itemId === 'SNIPER_SHOT' && targetTeamId && targetTeamId !== teamId) {
    const tTs = lms.teamStates[targetTeamId];
    const tTeam = next.teams[targetTeamId];
    if (tTs && !tTs.isGhost) {
      ok = true;
      if (tTs.mirrorShield) {
        tTs.mirrorShield = false;
        buyerTs.hearts = Math.max(0, buyerTs.hearts - 1);
        if (buyerTs.hearts <= 0) buyerTs.isGhost = true;
        icon = '🪞';
        msg = `แก๊ง ${tTeam.number} ➔ สะท้อนกระสุนใส่แก๊ง ${buyerTeam.number}`;
      } else {
        tTs.hearts = Math.max(0, tTs.hearts - 1);
        if (tTs.hearts <= 0) tTs.isGhost = true;
        msg = `แก๊ง ${buyerTeam.number} ➔ ยิงแก๊ง ${tTeam.number}${
          tTs.isGhost ? ' (วิญญาณ)' : ''
        }`;
      }
    }
  } else if (itemId === 'MIRROR_SHIELD' && !buyerTs.mirrorShield) {
    ok = true;
    buyerTs.mirrorShield = true;
    msg = `แก๊ง ${buyerTeam.number} ➔ กางโล่กระจก`;
  } else if (itemId === 'HELL_CHAINS' && lms.gameStock.HELL_CHAINS > 0) {
    ok = true;
    lms.gameStock.HELL_CHAINS -= 1;
    TEAM_ORDER.forEach((tid) => {
      const s = lms.teamStates[tid];
      if (!s.isGhost && !s.inKillingFloor) {
        s.inKillingFloor = true;
        next.teams[tid].isInKillingFloor = true;
      }
    });
    msg = `แก๊ง ${buyerTeam.number} ➔ ลากทุกแก๊งลงลานประหาร`;
  } else if (itemId === 'EXECUTIONER_BRIBE' && buyerTs.inKillingFloor) {
    ok = true;
    buyerTs.inKillingFloor = false;
    buyerTeam.isInKillingFloor = false;
    msg = `แก๊ง ${buyerTeam.number} ➔ จ่ายสินบนหนีขึ้นโซนปลอดภัย`;
  } else if (itemId === 'REVIVE_POTION' && buyerTs.hearts < 4) {
    ok = true;
    buyerTs.hearts = Math.min(4, buyerTs.hearts + 1);
    msg = `แก๊ง ${buyerTeam.number} ➔ ใช้ยาชุบชีวิต (+1 ❤️)`;
  } else if (itemId === 'JETPACK' && lms.gameStock.JETPACK > 0) {
    ok = true;
    lms.gameStock.JETPACK -= 1;
    buyerTs.jetpacks += 1;
    msg = `แก๊ง ${buyerTeam.number} ➔ ซื้อพลุไอพ่น 🚀`;
  }

  if (!ok) return false;
  buyerTeam.coins -= meta.price;
  lms.roundStock[itemId] -= 1;
  pushLmsFeed(next, now, icon, msg);
  return true;
}

export function applyLmsMinigameAction(
  next: KrampusGameState,
  teamId: TeamId,
  payload: {
    subType: string;
    chalices?: number[];
    chalice?: number;
    choice?: 'SPLIT' | 'STEAL';
    vote?: 'SPARE' | 'EXECUTE';
    confirm?: boolean;
    result?: 'SURVIVE' | 'EXECUTE';
    lane?: number;
    row?: number;
    gap?: number;
    modifier?: 1 | -1;
    prediction?: 'ALL_SPLIT' | 'MIXED' | 'ALL_STEAL';
    force?: boolean;
  },
  now: number = Date.now()
): boolean {
  const lms = next.round.lastMan;
  if (payload.subType.startsWith('BARGAIN_')) {
    return applyBargainAction(next, teamId, payload as BargainAction, now);
  }
  if (!lms || lms.phase !== 'PART1_MINIGAME') return false;
  const force = Boolean(payload.force);
  if (payload.subType === 'POISON_SET' && Array.isArray(payload.chalices)) {
    if (!force && lms.poisonConfirmedTeams?.[teamId]) return false;
    // Each team poisons one chalice in secret. Teams may land on the same one, and
    // every poisoned chalice counts. At most 3 teams poison, so one chalice stays safe.
    const valid = payload.chalices.filter((c) => c >= 1 && c <= 4).slice(0, force ? 3 : 1);
    if (force) {
      // The Host edits the whole table: exactly these chalices end up poisoned.
      const prevSources = lms.poisonSources || {};
      lms.poisonSources = Object.fromEntries(valid.map((c) => [c, prevSources[c] ?? teamId]));
      lms.poisonedChalices = valid;
      lms.poisonConfirmedTeams = { ...(lms.poisonConfirmedTeams || {}), [teamId]: valid.length > 0 };
      return true;
    }
    if (valid.length === 0) return false;
    const [chalice] = valid;
    lms.poisonSources = { ...(lms.poisonSources || {}), [chalice]: teamId };
    lms.poisonedChalices = Object.keys(lms.poisonSources).map(Number);
    lms.poisonConfirmedTeams = {
      ...(lms.poisonConfirmedTeams || {}),
      [teamId]: true,
    };
  } else if (payload.subType === 'CHALICE_PICK') {
    const chaliceNum = Math.round(Number(payload.chalice));
    if (!Number.isFinite(chaliceNum) || chaliceNum < 1 || chaliceNum > 4) return false;
    if (!force && lms.chalicePicks?.[teamId] !== undefined) return false;
    lms.chalicePicks = { ...(lms.chalicePicks || {}), [teamId]: chaliceNum };
  } else if (payload.subType === 'SPLIT_STEAL' && payload.choice) {
    if (!force && lms.splitStealPicks?.[teamId] !== undefined) return false;
    lms.splitStealPicks = { ...(lms.splitStealPicks || {}), [teamId]: payload.choice };
  } else if (payload.subType === 'DARE_VOTE' && payload.vote) {
    // The tied result is already on the projector, so the votes behind it are final.
    if (lms.dareTieBreakerActive) return false;
    if (!force && lms.dareVotes?.[teamId] !== undefined) return false;
    lms.dareVotes = { ...(lms.dareVotes || {}), [teamId]: payload.vote };
  } else if (payload.subType === 'DARE_TIE_SPIN') {
    const outcome = payload.result || (Math.random() < 0.5 ? 'SURVIVE' : 'EXECUTE');
    lms.dareTieBreakResults = {
      ...(lms.dareTieBreakResults || {}),
      [teamId]: outcome,
    };
    const teamNum = next.teams[teamId]?.number || 1;
    pushLmsFeed(
      next,
      now,
      outcome === 'SURVIVE' ? '💚' : '💀',
      `แก๊ง ${teamNum} ➔ กงล้อตัดสิน: ${outcome === 'SURVIVE' ? 'รอด!' : 'ไม่รอด!'}`
    );
  } else if (payload.subType === 'DEATH_DICE') {
    if (lms.krampusRolled) return false;
    const ts = lms.teamStates?.[teamId];
    if (!ts || ts.isGhost || !ts.inKillingFloor) return false;
    if (!force && lms.teamDiceRolls?.[teamId] !== undefined) return false;
    const forcedVal =
      typeof (payload as { value?: number }).value === 'number' &&
      (payload as { value?: number }).value! >= 1 &&
      (payload as { value?: number }).value! <= 6
        ? Math.round((payload as { value?: number }).value!)
        : null;
    lms.teamDiceRolls = {
      ...lms.teamDiceRolls,
      [teamId]: forcedVal ?? Math.floor(Math.random() * 6) + 1,
    };
  } else if (payload.subType === 'AMIDAKUJI_PICK_LANE' && typeof payload.lane === 'number') {
    const lane = Math.round(payload.lane);
    if (lane < 1 || lane > AMIDAKUJI_LANES || !lms.amidakuji) return false;
    const ts = lms.teamStates?.[teamId];
    if (!ts || ts.isGhost || !ts.inKillingFloor) return false;
    // Allow free lane selection & switching while remainingSec > 15; lock strictly at <= 15s!
    const remainingSec =
      typeof next.round.timerEndAt === 'number'
        ? Math.max(0, Math.ceil((next.round.timerEndAt - now) / 1000))
        : next.round.durationSeconds || 90;
    if (!force && remainingSec <= 15) return false;
    // First come, first served, for the GM as well
    if ((getRopeOwner(lms.amidakuji.lanePicks, lane) ?? teamId) !== teamId) return false;
    lms.amidakuji.lanePicks = {
      ...(lms.amidakuji.lanePicks || {}),
      [teamId]: lane,
    };
    const teamNum = next.teams[teamId]?.number || 1;
    pushLmsFeed(next, now, '🪜', `แก๊ง ${teamNum} ➔ เลือกบันไดช่องที่ ${lane}`);
  } else if (
    payload.subType === 'AMIDAKUJI_PLACE_RUNG' &&
    typeof payload.row === 'number' &&
    typeof payload.gap === 'number'
  ) {
    if (!lms.amidakuji) return false;
    const ts = lms.teamStates?.[teamId];
    if (!ts || (ts.inKillingFloor && !ts.isGhost)) return false;
    if (!force && lms.amidakuji.teamRungs?.[teamId] !== undefined) return false;
    const otherTeamRungs = { ...(lms.amidakuji.teamRungs || {}) };
    delete otherTeamRungs[teamId];
    const existing = getCombinedAmidakujiRungs(lms.amidakuji.rungs, otherTeamRungs);
    if (!canPlaceAmidakujiRung(existing, payload.row, payload.gap, lms.amidakuji.holes)) return false;
    lms.amidakuji.teamRungs = {
      ...otherTeamRungs,
      [teamId]: { row: payload.row, gap: payload.gap, placedBy: teamId },
    };
    const teamNum = next.teams[teamId]?.number || 1;
    pushLmsFeed(
      next,
      now,
      '🌉',
      `แก๊ง ${teamNum} ➔ วางสะพานเชื่อมเส้น ${payload.gap + 1} กับ ${payload.gap + 2}`
    );
  } else if (
    payload.subType === 'DEATH_DICE_VOTE' &&
    (payload.modifier === 1 || payload.modifier === -1)
  ) {
    if (lms.krampusRolled) return false;
    const ts = lms.teamStates?.[teamId];
    if (!ts || (ts.inKillingFloor && !ts.isGhost)) return false;
    if (!force && lms.deathDiceSpectatorVotes?.[teamId] !== undefined) return false;
    lms.deathDiceSpectatorVotes = {
      ...(lms.deathDiceSpectatorVotes || {}),
      [teamId]: payload.modifier,
    };
  } else if (payload.subType === 'SPLIT_STEAL_PREDICT' && payload.prediction) {
    const ts = lms.teamStates?.[teamId];
    if (!ts || (ts.inKillingFloor && !ts.isGhost)) return false;
    if (!force && lms.splitStealPredictions?.[teamId] !== undefined) return false;
    lms.splitStealPredictions = {
      ...(lms.splitStealPredictions || {}),
      [teamId]: payload.prediction,
    };
  }
  return true;
}

export function resolveGhostPossessions(next: KrampusGameState, now: number) {
  const lms = next.round.lastMan;
  if (!lms) return;
  const active = getActiveTeamIds(next.teams);
  for (const ghostId of active) {
    const gState = lms.teamStates[ghostId];
    if (!gState.isGhost) continue;
    const victimId = active
      .filter((tid) => !lms.teamStates[tid].isGhost && gState.step >= lms.teamStates[tid].step)
      .sort((a, b) => lms.teamStates[a].step - lms.teamStates[b].step)[0];
    if (victimId) {
      const vState = lms.teamStates[victimId];
      const ghostStep = gState.step;
      const victimStep = vState.step;
      gState.isGhost = false;
      gState.hearts = Math.max(1, vState.hearts);
      gState.step = Math.max(ghostStep, victimStep);
      vState.isGhost = true;
      vState.hearts = 0;
      vState.step = Math.min(ghostStep, victimStep);
      vState.jetpacks = 0;
      pushLmsFeed(
        next,
        now,
        '👻',
        `วิญญาณ ${next.teams[ghostId].icon} ${next.teams[ghostId].name} พุ่งเข้าสิงร่าง ${next.teams[victimId].icon} ${next.teams[victimId].name} สลับชีวิตสำเร็จ!!`
      );
    }
  }
}

export function applyLmsUseJetpack(next: KrampusGameState, teamId: TeamId, now: number): boolean {
  const lms = next.round.lastMan;
  const ts = lms?.teamStates?.[teamId];
  const team = next.teams[teamId];
  if (
    !lms ||
    !ts ||
    ts.isGhost ||
    ts.jetpacks <= 0 ||
    (lms.phase !== 'PART2_INTRO' &&
      lms.phase !== 'PART2_STAIRCASE_PREVIEW' &&
      lms.phase !== 'PART2_CLUE' &&
      lms.phase !== 'PART2_QUESTION' &&
      lms.phase !== 'PART2_REVEAL')
  ) {
    return false;
  }
  ts.jetpacks -= 1;
  ts.step = Math.min(25, ts.step + 3);
  pushLmsFeed(
    next,
    now,
    '🚀',
    `${team.icon} ${team.name} จุดพลุไอพ่นพุ่งข้าม +3 ขั้น (ถึงขั้น ${ts.step})!`
  );
  if (ts.step >= 25 && !lms.winnerTeamId) {
    lms.winnerTeamId = teamId;
    lms.phase = 'CHAMPION';
  }
  return true;
}

export function applyLmsPart1TriviaReveal(next: KrampusGameState, now: number): boolean {
  const lms = next.round.lastMan;
  if (!lms) return false;
  const p1List =
    next.lastManPart1Questions ||
    getQuestionsForMode(next.gameMode || 'live').lastManPart1Questions;
  const q = p1List[(lms.part1Round - 1) % p1List.length];
  const active = getActiveTeamIds(next.teams);
  const livingTeams = active.filter((tid) => !lms.teamStates[tid].isGhost);
  const correctLiving = livingTeams.filter(
    (tid) => String(next.submissions[tid]?.value || '') === q.correctKey
  );
  const wrongLiving = livingTeams.filter(
    (tid) => String(next.submissions[tid]?.value || '') !== q.correctKey
  );

  const soleSurvivor = correctLiving.length === 1;
  const reward = soleSurvivor ? 500 : 250;

  correctLiving.forEach((tid) => {
    next.teams[tid].coins += reward;
  });
  wrongLiving.forEach((tid) => {
    lms.teamStates[tid].inKillingFloor = true;
    next.teams[tid].isInKillingFloor = true;
  });

  const safeLiving = livingTeams.filter((tid) => !lms.teamStates[tid].inKillingFloor);
  if (wrongLiving.length === 1 && safeLiving.length >= 1) {
    lms.phase = 'PART1_MISERY_PULL';
    lms.miseryPullTeamId = wrongLiving[0];
    lms.miseryEndsAt = now + 10000;
    pushLmsFeed(
      next,
      now,
      '😈',
      `แก๊ง ${next.teams[wrongLiving[0]].number} ➔ ตอบผิดแก๊งเดียว! ลากเพื่อนได้ 1 แก๊ง`
    );
  } else {
    lms.phase = 'PART1_TRIVIA_REVEAL';
  }

  if (soleSurvivor) {
    pushLmsFeed(
      next,
      now,
      '👑',
      `แก๊ง ${next.teams[correctLiving[0]].number} ➔ รอดแก๊งเดียวรับโบนัส x2 (+500 ฿)`
    );
  }

  next.round.status = 'REVEALED';
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  next.round.rewardsApplied = true;
  return true;
}

/** Part 1 round after which Krampus taxes the rich, and the money he leaves alone. */
export const GREED_TAX_AFTER_ROUND = 2;
export const GREED_TAX_FREE_COINS = 1000;

/** Takes half of what each team holds above 1,000 ฿, or a quarter with Elf Omsin. */
export function applyLmsGreedTax(next: KrampusGameState, now: number): boolean {
  const lms = next.round.lastMan;
  if (!lms) return false;
  const report: Array<{ teamId: TeamId; before: number; after: number; lost: number; elfHelped?: boolean }> = [];
  TEAM_ORDER.forEach((tid) => {
    const before = next.teams[tid].coins;
    if (before > GREED_TAX_FREE_COINS) {
      const elfHelped = hasElfPower(next.teams[tid], 'OMSIN', 4);
      if (elfHelped) markElfUsed(next.teams[tid], 4);
      const lost = Math.floor((before - GREED_TAX_FREE_COINS) / (elfHelped ? 4 : 2));
      const after = before - lost;
      next.teams[tid].coins = after;
      report.push({ teamId: tid, before, after, lost, ...(elfHelped ? { elfHelped } : {}) });
    }
  });
  lms.greedTaxReport = report;
  lms.phase = 'PART1_GREED_TAX';
  next.round.title = 'ภาษีคนงก';
  next.round.questionText = 'ใครมีเงินเกิน 1,000 ฿ ส่วนที่เกิน ข้าขอครึ่งนึงนะ~';
  next.round.subtitle = '';
  pushLmsFeed(
    next,
    now,
    '💸',
    report.length > 0
      ? `Krampus เก็บภาษีคนงก! ${report.map((r) => `${next.teams[r.teamId].name} -${r.lost} ฿`).join(', ')}`
      : 'ไม่มีแก๊งไหนถือเงินเกิน 1,000 ฿ — รอดภาษีคนงกทั้งหมด!'
  );
  return true;
}

export function applyLmsStartPart2Escape(next: KrampusGameState, now: number): boolean {
  const lms = next.round.lastMan || createInitialLastManState(next.teams);
  const active = getActiveTeamIds(next.teams);
  const allGhosts = active.every((tid) => lms.teamStates[tid].isGhost || lms.teamStates[tid].hearts <= 0);
  const startSteps: Partial<Record<TeamId, number>> = {};

  active.forEach((tid) => {
    const ts = lms.teamStates[tid];
    ts.inKillingFloor = false;
    ts.activeCurse = null;
    ts.mirrorShield = false;
    next.teams[tid].isInKillingFloor = false;
    if (allGhosts) {
      ts.isGhost = false;
      ts.hearts = 1;
      ts.step = 0;
    } else if (ts.isGhost || ts.hearts <= 0) {
      ts.isGhost = true;
      ts.hearts = 0;
      ts.step = 0;
    } else {
      const headStart = Math.min(3, Math.floor(next.teams[tid].coins / 400));
      ts.step = headStart;
    }
    startSteps[tid] = ts.step;
    next.teams[tid].coins = 0;
  });

  const p2List =
    next.lastManPart2Questions && next.lastManPart2Questions.length > 0
      ? next.lastManPart2Questions
      : getQuestionsForMode(next.gameMode || 'live').lastManPart2Questions;
  const deck = buildBalancedPart2QuestionDeck(p2List);
  const q = getPart2QuestionByIndex(p2List, 0, deck);

  lms.phase = 'PART2_INTRO';
  lms.part2Initialized = true;
  lms.part2QuestionIndex = 0;
  lms.part2QuestionOrder = deck;
  lms.krampusStep = 0;
  lms.winnerTeamId = null;
  lms.part2StartSteps = startSteps;
  next.round.lastMan = lms;
  next.submissions = {};
  next.round = {
    ...next.round,
    id: `lms-p2-q0-${now}`,
    inputMode: 'MODE_A_CHOICE',
    title: STAIRS_LABEL,
    subtitle: 'ขั้นตอนที่ 1: อ่านเบาะแสตั้งต้นก่อนเปิดคำถาม!',
    questionText: q.clueText,
    choiceCount: q.choices.length,
    choices: q.choices.map((c) => ({
      key: c.key,
      label: c.label,
      isCorrect: c.key === q.correctKey,
    })),
    correctChoices: [q.correctKey],
    durationSeconds: q.durationSeconds || 60,
    timerStartedAt: null,
    timerEndAt: null,
    timerRemainingMs: null,
    status: 'IDLE',
    rewardsApplied: false,
    lastMan: lms,
  };
  return true;
}

export function applyLmsPart2Reveal(next: KrampusGameState, now: number): boolean {
  const lms = next.round.lastMan;
  if (!lms) return false;
  const p2List =
    next.lastManPart2Questions ||
    getQuestionsForMode(next.gameMode || 'live').lastManPart2Questions;
  const q = getPart2QuestionByIndex(p2List, lms.part2QuestionIndex, lms.part2QuestionOrder);
  const active = getActiveTeamIds(next.teams);

  const correctTeams = active
    .filter((tid) => String(next.submissions[tid]?.value || '') === q.correctKey)
    .sort(
      (a, b) =>
        (next.submissions[a]?.submittedAt || Infinity) -
        (next.submissions[b]?.submittedAt || Infinity)
    );

  const breakdown: Part2RevealBreakdownEntry[] = [];
  const startedAt = next.round.timerStartedAt || 0;

  active.forEach((tid) => {
    const ts = lms.teamStates[tid];
    const sub = next.submissions[tid];
    const isCorrect = correctTeams.includes(tid);
    const cRank = correctTeams.indexOf(tid);
    let delta = 0;
    if (cRank === 0) delta = 3;
    else if (cRank === 1) delta = 2;
    else if (cRank >= 2) delta = 1;
    else if (!sub) delta = -1;
    else delta = 0;

    const answeredInMs = sub
      ? typeof sub.elapsedMs === 'number' && sub.elapsedMs >= 0
        ? sub.elapsedMs
        : startedAt > 0 && sub.submittedAt >= startedAt
        ? sub.submittedAt - startedAt
        : null
      : null;

    let nextStep = Math.max(0, ts.step + delta);
    if (ts.isGhost) {
      nextStep = Math.min(24.5, nextStep);
    } else {
      nextStep = Math.min(25, nextStep);
    }
    ts.step = nextStep;
    breakdown.push({
      teamId: tid,
      isCorrect,
      answeredInMs,
      stepsClimbed: delta,
    });
  });

  breakdown.sort((a, b) => {
    if (a.isCorrect !== b.isCorrect) return a.isCorrect ? -1 : 1;
    if (a.answeredInMs !== null && b.answeredInMs !== null) {
      return a.answeredInMs - b.answeredInMs;
    }
    return a.answeredInMs !== null ? -1 : 1;
  });
  lms.part2RevealBreakdown = breakdown;

  resolveGhostPossessions(next, now);

  lms.krampusStep = Math.min(25, lms.krampusStep + 1.5);
  active.forEach((tid) => {
    const ts = lms.teamStates[tid];
    if (!ts.isGhost && ts.step < 25 && lms.krampusStep >= ts.step) {
      ts.isGhost = true;
      ts.hearts = 0;
      ts.jetpacks = 0;
      pushLmsFeed(
        next,
        now,
        '💀',
        `ข้าจับ ${next.teams[tid].icon} ${next.teams[tid].name} ได้ที่ขั้น ${ts.step} กลายเป็นวิญญาณไปเลย~`
      );
    }
    if (ts.isGhost && lms.krampusStep >= ts.step) {
      ts.step = Math.min(24.5, lms.krampusStep + 1);
    }
  });

  const champion = active
    .filter((tid) => !lms.teamStates[tid].isGhost && lms.teamStates[tid].step >= 25)
    .sort((a, b) => (next.submissions[a]?.submittedAt || 0) - (next.submissions[b]?.submittedAt || 0))[0];

  if (champion) {
    lms.winnerTeamId = champion;
    lms.phase = 'CHAMPION';
    pushLmsFeed(
      next,
      now,
      '🏆',
      `${next.teams[champion].icon} ${next.teams[champion].name} ถึงบัลลังก์ของข้าจนได้`
    );
  } else {
    lms.phase = 'PART2_REVEAL';
  }

  next.round.status = 'REVEALED';
  next.round.timerStartedAt = null;
  next.round.timerEndAt = null;
  next.round.timerRemainingMs = 0;
  return true;
}
