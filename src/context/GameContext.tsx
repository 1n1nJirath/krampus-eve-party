import { withGmNote } from '../logic/gmNote';
import { trackMapStop } from '../logic/journey';
import { takeCoins } from '../logic/money';
import { chargeNoAnswer, trackNoAnswers } from '../logic/noAnswer';
import { ELF_AUCTION_LABEL, FINALE, ROOM4, getRoom3Label, getRoom4Label, getStairsQuestionLabel } from '../logic/stageNames';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createClient, RealtimeChannel } from '@supabase/supabase-js';
import { deleteApp, FirebaseApp, initializeApp } from 'firebase/app';
import {
  Database,
  getDatabase,
  off,
  onChildAdded,
  onChildChanged,
  onValue,
  ref,
  remove,
  serverTimestamp,
  set,
} from 'firebase/database';

let firebaseAppSeq = 0;
import {
  ChoiceOption,
  Chrono22Phase,
  ChronoBrutalEventId,
  ChronoGachaEffectId,
  ChronoSpinSpeed,
  ChronoSubRound,
  ClientRole,
  CoinTransaction,
  DisplayMode,
  DisplayZoomMode,
  DoorRevealMode,
  EightDoorsSubRound,
  GameMode,
  DoorBet,
  GameStage,
  HostCheckpoint,
  InputMode,
  KrampusGameState,
  LastManPart1Question,
  LastManPart2Question,
  LastManShopItemId,
  ModeDSubType,
  PendingPlayerAction,
  PlayerActionEvent,
  PlayerActionType,
  QuestionPreset,
  RoundConfig,
  SoundboardSfxType,
  Team,
  ElfId,
  ElfPowerId,
  TeamId,
  TeamMember,
  ToyFactoryDataset,
} from '../types/game';
import {
  buildToyFactoryPairings,
  computeChronoRankings,
  createDefaultLastManRoundStock,
  createInitialLastManState,
  createRoundFromPreset,
  CURSE_CATALOG,
  DEFAULT_LAST_MAN_PART1_QUESTIONS,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  DEFAULT_PRESETS,
  DEFAULT_TOY_FACTORY_DATASETS,
  DOOR_LABELS,
  getActiveTeamIds,
  getSuggestedSafeRange,
  INITIAL_GAME_STATE,
  INITIAL_TEAMS,
  scoreChronoTeam,
  TEAM_ORDER,
} from '../data/initialData';
import { buildDefaultTeamMembers, buildDefaultTeamSubGm, DEFAULT_TEAM_ROSTERS } from '../data/defaultRoster';
import { soundFX } from '../utils/sound';
import { getPlayTarget } from '../utils/deviceAccess';
import { sanitizeGameState } from '../logic/sanitizeState';
import {
  getAutoCheckpointStageKey,
  loadPersistedUndoStack,
  saveAutoCheckpoint,
  isAdminPinUnlocked,
  savePersistedUndoSnapshot,
  updatePersistedUndoStates,
} from '../logic/emergencyRecovery';
import {
  createHostLease,
  getHostInstanceId,
  HostLeaseController,
  HostLeaseStatus,
} from '../logic/hostLease';
import {
  isUndoTransparentAction,
  replayActionOnSnapshot,
  restoreHostSnapshot,
} from '../logic/hostUndo';
import { bgmEngine } from '../utils/bgm';
import {
  advanceSnakeDraftTurn,
  buildSnakeDraftOrder,
  revealAllGame1Doors,
  SNAKE_DRAFT_TURN_SECONDS,
  undoLastTeamSnakePick,
} from '../logic/doorsLogic';
import {
  applyOfflineChairRewardsToState,
  confirmChair,
  clearSingleChair,
  closeLeaderboardOverlay,
  expireRoundTimerState,
  canExtendRoundTimer,
  cutRoundTimerState,
  extendRoundTimerState,
  finishMainGameToLobby,
  getNormalizedChairAssignments,
  openLeaderboardOverlay,
  pauseRoundTimerState,
  pushHostUndoSnapshot,
  resumeRoundTimerState,
  setExclusiveTeamOnChair,
  setTeamOnChairWithLimit,
  toggleIntermissionWithTimerPause,
  toggleRulesOverlayWithTimerPause,
  toggleTeamOnChair,
} from '../logic/adminFlowLogic';
import {
  applyBrutalPreTacticalEvent,
  cleanupGameSpecificResources,
  drawUnusedBrutalEvent,
  getInitialContinuingSub2Phase,
  resolveChronoTacticalPhase,
  settleChronoWheelSpinToState,
  CHRONO_EVENT_EXPLAIN_DELAY_MS,
  CHRONO_EVENT_SPIN_MS,
  CHRONO_EVENT_STOP_MS,
  unlockChronoWheelTeamToState,
  adjustChronoItemState,
} from '../logic/chronoLogic';
import {
  enterToyFactorySortingPhase,
  isToyFactoryWildcard,
  applyKrampusBlackout,
  getKrampusBlackoutAt,
  startToyFactoryMemorizePhase,
  startToyFactoryMemorizeTimer,
  startToyFactorySortingTimer,
  applyToyFactoryFinalize,
  createToyFactoryRound,
  getToyFactoryRoundScore,
  revealRemainingToyFactorySlots,
  TOY_FACTORY_SORTING_DEFAULT_SECONDS,
} from '../logic/toyFactoryLogic';
import {
  advancePollMineNextTurn,
  buildPollMineTurnOrder,
  buildSavedPresetFromRound,
  clearCustomGame1Presets,
  enterPollMineSummary,
  getPollMineTargetRange,
  loadCustomGame1Presets,
  mergeGame1CustomPresets,
  POLL_MINE_START,
  saveCustomGame1Preset,
  ensurePollMineTurnOrder,
} from '../logic/pollMine';
import { trackExtraTimeWindow } from '../logic/extraTime';
import { trackShowStart } from '../logic/showStart';
import { setServerClock } from '../utils/serverClock';
import {
  applyPlannedMinigame,
  getGmPlan,
  subscribeGmPlan,
  getPlanMoment,
  getPlannedEvent,
  getPlannedRoundPatch,
  withPlannedWheelStyle,
} from '../logic/gmPlan';
import { clearTeamsForNewGame, markPlayed, withTodaysStart } from '../logic/newGame';
import { getPlannedMusic } from '../logic/questionMusic';
import { applyPresetEditToRound, normalizeEditedPreset } from '../logic/presetEdit';
import {
  drawNextElf,
  finishElfAuction,
  openElfBidding,
  placeElfBid as applyElfBid,
  settleElfCountdown,
  skipElfAuction,
  startElfAuction,
  getShownMoney,
  startElfCountdown,
  withElfStart,
} from '../logic/elfAuction';
import { finishAutoPick as applyAutoPick, startAutoPick, TIME_UP_SHOW_MS } from '../logic/autoPick';
import { toggleElfHelper as applyElfHelper } from '../logic/cardHolders';
import { advanceOpeningMoney, setOpeningCount } from '../logic/openingMoney';
import {
  getToyFactoryElfHelp,
  trackElfPowers,
} from '../logic/elfPowers';
import {
  applyGame4Part1TriviaReveal,
  buildBalancedPart2QuestionDeck,
  enterGame4AutoMinigame,
  enterGame4MinigamePoster,
  enterGame4MinigameRules,
  enterGame4Part2StaircasePreview,
  showStairsQuestion,
  generateHiddenStatementsMap,
  getDeathDiceReadiness,
  getCoinsTradedForSteps,
  getPart2QuestionByIndex,
  openAmidakujiSummary,
  resolveGame4Minigame,
  resolveGame4Part2Round,
  startGame4Part2Escape,
  triggerKrampusDeathDiceRoll,
} from '../logic/game4';
import {
  closeBargainStep,
  getBargainDeadline,
  isBargainOutOfTime,
  startLadderBargain,
  type BargainAction,
} from '../logic/ladderBargain';
import { applyLadderMove, getNextLadderMove } from '../logic/ladderPranks';
import {
  applyLmsGreedTax,
  applyLmsPart1TriviaReveal,
  applyLmsPart2Reveal,
  isLmsDareVoteTied,
  LMS_PART1_DURATION_SECONDS,
  LMS_PART2_DURATION_SECONDS,
  pushLmsFeed,
  resolveGhostPossessions,
} from '../logic/lastManLogic';
import {
  generateAmidakujiState,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import {
  findDefaultGame1PresetForSubRound,
  getChronoPresetsForSubRound,
  getEditedLiveQuestions,
  getQuestionsForMode,
  saveLiveQuestionEdits,
  withLostAnswers,
} from '../logic/questionModeLogic';
import {
  applyPlayerAction,
  sanitizeRemotePlayerEvent,
  CompactSyncState,
  createInitialTeamSessionTokens,
  createUnhydratedClientState,
  generateTeamSessionToken,
  getCanonicalRoundId,
  HOST_ECONOMY_DEBOUNCE_MS,
  HOST_REQUEST_STATE_THROTTLE_MS,
  isPendingActionConfirmed,
  rehydrateStateFromLocal,
  resolveClientRole,
  shouldAcceptIncomingState,
  shouldCancelPendingAction,
  stampNextState,
  stripStaticDataForSync,
  SYNC_BACKOFF_DELAYS_MS,
} from '../logic/syncLogic';
import { triggerHaptic } from '../utils/haptics';

export {
  stripStaticDataForSync,
  rehydrateStateFromLocal,
  generateTeamSessionToken,
  createInitialTeamSessionTokens,
};

const TEAM_TOKEN_SESSION_PREFIX = 'krampus_team_token_';

export function storeTeamSessionToken(teamId: TeamId, token: string): void {
  const clean = token.trim().toUpperCase();
  if (!clean || typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(`${TEAM_TOKEN_SESSION_PREFIX}${teamId}`, clean);
    localStorage.setItem(`${TEAM_TOKEN_SESSION_PREFIX}${teamId}`, clean);
  } catch {
    // ignore storage errors
  }
}

export function getStoredTeamSessionToken(teamId: TeamId): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    // Always prefer a fresh URL ?token=... over stale sessionStorage/localStorage cache
    const params = new URLSearchParams(window.location.search);
    const rawUrlTeam = params.get('team')?.trim().toLowerCase();
    const normalizedUrlTeam = rawUrlTeam
      ? rawUrlTeam.startsWith('team')
        ? rawUrlTeam
        : `team${rawUrlTeam}`
      : null;
    const urlToken = params.get('token')?.trim().toUpperCase();
    if (urlToken && (!normalizedUrlTeam || normalizedUrlTeam === teamId)) {
      storeTeamSessionToken(teamId, urlToken);
      return urlToken;
    }
    return (
      sessionStorage.getItem(`${TEAM_TOKEN_SESSION_PREFIX}${teamId}`) ||
      localStorage.getItem(`${TEAM_TOKEN_SESSION_PREFIX}${teamId}`) ||
      undefined
    );
  } catch {
    return undefined;
  }
}

const STORAGE_KEY = 'krampus_eve_state_v2';
const CHECKPOINTS_STORAGE_KEY = 'krampus_host_checkpoints_v1';
const MAX_HOST_CHECKPOINTS = 6;
const SUPABASE_CONFIG_KEY = 'krampus_cloud_config_v4';
const DEFAULT_SUPABASE_URL =
  'https://krampus-eve-party-default-rtdb.asia-southeast1.firebasedatabase.app';
const DEFAULT_SUPABASE_ANON_KEY = '';

export const FIREBASE_DEFAULT_PRESET: SupabaseConfig = {
  url: 'https://krampus-eve-party-default-rtdb.asia-southeast1.firebasedatabase.app',
  anonKey: '',
  enabled: true,
};

export const SUPABASE_ORIGINAL_PRESET: SupabaseConfig = {
  url: 'https://evljkqbafnicjnwgezzr.supabase.co',
  anonKey: 'sb_publishable_H5-jncML0hgIl45te9k2dQ_2LbgCmQy',
  enabled: true,
};

export function isFirebaseDatabaseUrl(url: string): boolean {
  const clean = (url || '').trim().toLowerCase();
  return clean.includes('firebaseio.com') || clean.includes('firebasedatabase.app');
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
}

function normalizeGameState(raw: KrampusGameState): KrampusGameState {
  const nextTeams = { ...INITIAL_TEAMS };
  for (const tid of TEAM_ORDER) {
    const t = raw.teams?.[tid];
    if (t) {
      const shields =
        typeof t.shields === 'number'
          ? t.shields
          : typeof t.candles === 'number'
          ? t.candles
          : 3;
      const safeSubGm = t.subGm?.name ? { ...t.subGm, isSubGm: true } : buildDefaultTeamSubGm(tid);
      const rawMembers = Array.isArray(t.members)
        ? t.members.filter((m) => !m.isSubGm && m.name !== safeSubGm.name)
        : [];
      const safeMembers =
        rawMembers.length > 0 ? rawMembers : buildDefaultTeamMembers(tid);
      const rawRoster = Array.isArray(t.roster)
        ? t.roster.filter((n) => n !== safeSubGm.name)
        : [];
      const safeRoster =
        rawRoster.length > 0 ? rawRoster : safeMembers.map((m) => m.name);
      nextTeams[tid] = {
        ...INITIAL_TEAMS[tid],
        ...t,
        roster: safeRoster,
        members: safeMembers,
        subGm: safeSubGm,
        shields,
        candles: shields,
      };
    }
  }
  const stateVersion =
    typeof raw.stateVersion === 'number'
      ? raw.stateVersion
      : typeof raw.version === 'number'
      ? raw.version
      : 1;
  const updatedAt =
    typeof raw.updatedAt === 'number'
      ? raw.updatedAt
      : typeof raw.serverTimestamp === 'number'
      ? raw.serverTimestamp
      : Date.now();
  const activeMode: GameMode = raw.gameMode === 'demo' ? 'demo' : 'live';
  const modeBank =
    activeMode === 'live' ? getEditedLiveQuestions() : getQuestionsForMode(activeMode);
  const customG1Map = activeMode === 'live' ? loadCustomGame1Presets() : {};
  const mergedPresets = mergeGame1CustomPresets(modeBank.presets, customG1Map);
  const isSameModeId = (id: string) =>
    activeMode === 'demo' ? id.startsWith('demo-') : !id.startsWith('demo-');
  const baseRound = createRoundFromPreset(mergedPresets[0]);
  const rawRound = (raw.round || {}) as Partial<RoundConfig>;
  // Auto-migrate stale cached Game 1 default round (rank=0) when user has NOT made custom edits
  const isStaleDefaultG1Round =
    activeMode === 'live' &&
    rawRound.gameStage === 'POLL_MINE' &&
    Object.keys(customG1Map).length === 0 &&
    (rawRound.choices || []).some((c) => !c.rank || c.rank === 0);
  const effectiveRawRound: Partial<RoundConfig> = isStaleDefaultG1Round
    ? createRoundFromPreset(
        findDefaultGame1PresetForSubRound(
          mergedPresets,
          rawRound.eightDoorsSubRound || 'SUB1_SURVIVAL'
        ) || mergedPresets[0]
      )
    : rawRound;
  const mergedDuration = effectiveRawRound.durationSeconds ?? baseRound.durationSeconds;
  const derivedTimerEndAt =
    typeof effectiveRawRound.timerEndAt === 'number'
      ? effectiveRawRound.timerEndAt
      : effectiveRawRound.status === 'ACTIVE' && typeof effectiveRawRound.timerStartedAt === 'number'
      ? effectiveRawRound.timerStartedAt + mergedDuration * 1000
      : null;

  return {
    ...INITIAL_GAME_STATE,
    ...raw,
    gameMode: activeMode,
    version: stateVersion,
    stateVersion,
    updatedAt,
    serverTimestamp: updatedAt,
    teams: nextTeams,
    presets: mergedPresets,
    toyFactoryDatasets:
      raw.toyFactoryDatasets &&
      raw.toyFactoryDatasets.length > 0 &&
      raw.toyFactoryDatasets.every((d) => isSameModeId(d.id)) &&
      (activeMode !== 'live' ||
        raw.toyFactoryDatasets.every((d) => (d.items?.length ?? 0) >= 12)) &&
      !raw.toyFactoryDatasets.some(
        (d) =>
          d.title === 'ความสูงตึกและแลนด์มาร์กในไทย' ||
          d.title === 'จำนวนแคลอรีเฉลี่ยของอาหารยอดนิยม (1 จาน/แก้ว)'
      )
        ? raw.toyFactoryDatasets
        : modeBank.toyFactoryDatasets,
    lastManPart1Questions:
      raw.lastManPart1Questions &&
      raw.lastManPart1Questions.length > 0 &&
      raw.lastManPart1Questions.every((q) => isSameModeId(q.id))
        ? raw.lastManPart1Questions
        : modeBank.lastManPart1Questions,
    lastManPart2Questions:
      raw.lastManPart2Questions &&
      raw.lastManPart2Questions.length > 0 &&
      raw.lastManPart2Questions.every((q) => isSameModeId(q.id))
        ? raw.lastManPart2Questions
        : modeBank.lastManPart2Questions,
    round: {
      ...baseRound,
      ...effectiveRawRound,
      timerEndAt: derivedTimerEndAt,
      eightDoorsSubRound: effectiveRawRound.eightDoorsSubRound || 'SUB1_SURVIVAL',
      auctionIteration: effectiveRawRound.auctionIteration || 1,
    },
  };
}

/**
 * Records an `actionId` in `state.processedActionIds` to prevent duplicate execution
 * when both `STATE_SYNC` and `TEAM_ACTION` arrive across tabs/channels.
 * Returns `false` if this exact `actionId` was already applied.
 */
export function markActionProcessed(state: KrampusGameState, actionId?: string): boolean {
  if (!actionId) return true;
  const list = state.processedActionIds || [];
  if (list.includes(actionId)) return false;
  state.processedActionIds = [actionId, ...list].slice(0, 60);
  return true;
}

/**
 * Pure helper to compute coin & shield rewards/penalties for a finished round.
 * Used both when Host clicks "Reveal!" (1-click auto-score) and "คำนวณเหรียญอัตโนมัติ".
 * Guards against double-application via `prev.round.rewardsApplied`.
 */
export function computeRoundScoring(
  prev: KrampusGameState,
  quixortOutcome?: 'PASS' | 'FAIL'
): { nextState: KrampusGameState; summary: string[] } {
  const summary: string[] = [];
  if (prev.round.rewardsApplied) {
    return { nextState: prev, summary };
  }

  const prevBalances: Record<TeamId, number> = {
    team1: prev.teams.team1.coins,
    team2: prev.teams.team2.coins,
    team3: prev.teams.team3.coins,
    team4: prev.teams.team4.coins,
  };
  const prevShields: Record<TeamId, number> = {
    team1: prev.teams.team1.shields,
    team2: prev.teams.team2.shields,
    team3: prev.teams.team3.shields,
    team4: prev.teams.team4.shields,
  };
  const nextTeams = structuredClone(prev.teams);
  let noAnswerFines = prev.round.noAnswerFines;
  const r = prev.round;
  let subs = prev.submissions;
  let nextChoices = [...r.choices];
  let lastOpenedDoorKey = r.lastOpenedDoorKey;

  // ============================================================
  // GAME 1: THE 8 DOORS OF KRAMPUS (3 SUB-ROUNDS)
  // ============================================================
  if (r.gameStage === 'POLL_MINE' && r.inputMode === 'MODE_A_CHOICE') {
    const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';

    if (subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') {
      const picks = r.snakeDraftPicks || [];
      const hasDeferred = picks.some((p) => p.applied === false);
      if (hasDeferred) {
        const cloned = structuredClone(prev);
        const batchRes = revealAllGame1Doors(cloned, Date.now());
        return { nextState: cloned, summary: batchRes.summary };
      }
      if (picks.length > 0) {
        const pickedDoorKeys = new Set(picks.map((p) => p.doorKey));
        nextChoices = nextChoices.map((c) =>
          pickedDoorKeys.has(c.key) ? { ...c, isOpened: true } : c
        );
        for (const tid of TEAM_ORDER) {
          const teamPicks = picks.filter((p) => p.teamId === tid);
          if (teamPicks.length === 0) continue;
          const safeCount = teamPicks.filter((p) => p.isSafe).length;
          const wrongCount = teamPicks.length - safeCount;
          const earned = safeCount * 300;
          const doorsStr = teamPicks.map((p) => `${p.doorKey}(#${p.rank})`).join(', ');
          summary.push(
            `${nextTeams[tid].name}: เปิด ${doorsStr} • ได้ +${earned} ฿${
              wrongCount > 0 ? ` / เสีย -${wrongCount} 🔥` : ''
            }`
          );
        }
      } else {
        summary.push('ด่านย่อย (Snake Draft): ยังไม่มีการเปิดประตู');
      }
    } else if (subRound === 'SUB2_DOOR_AND_BET') {
      const suggested = getSuggestedSafeRange(r.choiceCount, 'SUB2_DOOR_AND_BET');
      const safeMin = r.safeRankMin ?? suggested.min;
      const safeMax = r.safeRankMax ?? suggested.max;
      const winnerTid = r.auctionWinnerTeamId;
      const winnerSub = winnerTid ? subs[winnerTid] : undefined;
      const doorKey = String(winnerSub?.value || r.lastOpenedDoorKey || '');
      const door = nextChoices.find((c) => c.key === doorKey);
      const rank = door?.rank ?? r.choiceCount;
      const isSuccess = rank >= safeMin && rank <= safeMax;

      if (doorKey) {
        lastOpenedDoorKey = doorKey;
        nextChoices = nextChoices.map((c) =>
          c.key === doorKey ? { ...c, isOpened: true } : c
        );
      }

      if (winnerTid) {
        if (isSuccess) {
          if (r.cowardFreePick) {
            summary.push(
              `${nextTeams[winnerTid].name} (เปิดฟรี Coward's Tax): เปิดประตู ${doorKey} เจออันดับ #${rank} สำเร็จ! (ได้ 0 ฿ ตามกติกา Coward's Tax)`
            );
          } else {
            nextTeams[winnerTid].coins += 700;
            summary.push(
              `${nextTeams[winnerTid].name} (ผู้ชนะประมูล): เปิดประตู ${doorKey} เจออันดับ #${rank} สำเร็จ! (+700 ฿)`
            );
          }
        } else {
          const newShields = Math.max(0, nextTeams[winnerTid].shields - 1);
          nextTeams[winnerTid].shields = newShields;
          nextTeams[winnerTid].candles = newShields;
          summary.push(
            `${nextTeams[winnerTid].name} (ผู้ชนะประมูล): เปิดประตู ${doorKey} เจออันดับ #${rank} พลาด! (เสียลูกไฟ -1 🔥 เหลือ ${newShields} ดวง)`
          );
        }
      }

      for (const tid of TEAM_ORDER) {
        if (tid === winnerTid) continue;
        const sub = subs[tid];
        if (!sub) continue;
        const betChoice = String(sub.value || sub.secondaryValue || 'SAFE');
        const betSafe = betChoice === 'SAFE';
        const betCorrect = (betSafe && isSuccess) || (!betSafe && !isSuccess);

        if (betCorrect) {
          nextTeams[tid].coins += 200;
          summary.push(
            `${nextTeams[tid].name}: แทงข้างว่า "${betSafe ? 'รอด' : 'พัง'}" ถูกต้อง! (+200 ฿)`
          );
        } else {
          nextTeams[tid].coins -= 100;
          summary.push(
            `${nextTeams[tid].name}: แทงข้างว่า "${betSafe ? 'รอด' : 'พัง'}" ผิด! (-100 ฿ ไม่เสียเกราะ)`
          );
        }
      }
    } else if (subRound === 'SUB3_POLARITY') {
      const normalizedChairs = getNormalizedChairAssignments(r);
      if (Object.keys(normalizedChairs).length > 0 && !r.offlineChairsAwarded) {
        const chairRes = applyOfflineChairRewardsToState(prev, Date.now());
        return { nextState: chairRes.nextState, summary: chairRes.summary };
      }
      nextChoices = nextChoices.map((c) => ({ ...c, isOpened: true }));
      if (Object.keys(subs).length === 0) {
        return {
          summary: ['เปิดเฉลยเก้าอี้บนจอใหญ่แล้ว — เลือกแก๊งบนเก้าอี้แล้วกดคำนวณคะแนนได้ทันที'],
          nextState: {
            ...prev,
            round: {
              ...prev.round,
              choices: nextChoices,
              status: 'REVEALED',
              rewardsApplied: Boolean(r.offlineChairsAwarded),
              timerStartedAt: null,
              timerEndAt: null,
              briefingOpen: false,
            },
          },
        };
      }
      const lastRank = r.choiceCount || 8;
      const door1Key = nextChoices.slice(0, lastRank).find((c) => c.rank === 1)?.key || 'A';
      const doorLastKey =
        nextChoices.slice(0, lastRank).find((c) => c.rank === lastRank)?.key ||
        DOOR_LABELS[lastRank - 1] ||
        'H';

      for (const tid of TEAM_ORDER) {
        const sub = subs[tid];
        if (!sub) continue;
        const pick1 = String(sub.value || '');
        const pickLast = String(sub.secondaryValue || '');
        const hit1 = pick1 === door1Key;
        const hitLast = pickLast === doorLastKey;
        const hits = (hit1 ? 1 : 0) + (hitLast ? 1 : 0);

        if (hits === 2) {
          nextTeams[tid].coins += 700;
          summary.push(
            `${nextTeams[tid].name}: ทายถูกทั้งอันดับ #1 (${pick1}) และ #${lastRank} (${pickLast})! รับ +700 ฿`
          );
        } else if (hits === 1) {
          nextTeams[tid].coins += 300;
          summary.push(
            `${nextTeams[tid].name}: ทายถูก 1 ประตู (${
              hit1 ? `#1=${pick1}` : `#${lastRank}=${pickLast}`
            }) (+300 ฿)`
          );
        } else {
          summary.push(
            `${nextTeams[tid].name}: ทายผิดทั้ง 2 ประตู (#1=${pick1}, #${lastRank}=${pickLast}) (0 ฿)`
          );
        }
      }
    }
  } else if (r.inputMode === 'MODE_A_CHOICE') {
    for (const tid of TEAM_ORDER) {
      const sub = subs[tid];
      if (!sub) continue;
      const choiceKey = String(sub.value);
      const choiceObj = r.choices.find((c) => c.key === choiceKey);
      const isCorrect = choiceObj?.isCorrect || r.correctChoices.includes(choiceKey);
      const isTrap = choiceObj?.isTrap || r.trapChoices.includes(choiceKey);

      if (isCorrect) {
        nextTeams[tid].coins += r.rewardCoins;
        summary.push(`${nextTeams[tid].name}: ตอบ ${choiceKey} ถูกต้อง (+${r.rewardCoins} เหรียญ)`);
      } else if (isTrap) {
        nextTeams[tid].coins -= r.penaltyCoins;
        if (r.gameStage === 'TRIVIA_MURDER') {
          nextTeams[tid].isInKillingFloor = true;
        }
        summary.push(`${nextTeams[tid].name}: ตอบผิดข้อ ${choiceKey} (-${r.penaltyCoins} เหรียญ)`);
      } else if (r.gameStage === 'TRIVIA_MURDER') {
        nextTeams[tid].isInKillingFloor = true;
        nextTeams[tid].coins -= r.penaltyCoins;
        summary.push(`${nextTeams[tid].name}: ตอบผิด (-${r.penaltyCoins} เหรียญ & ลงลานประหาร)`);
      }
    }
  } else if (r.inputMode === 'MODE_B_YEAR') {
    if (r.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') {
      if (r.offlineChairsAwarded) {
        return {
          summary: [],
          nextState: {
            ...prev,
            round: {
              ...prev.round,
              status: 'REVEALED',
              rewardsApplied: true,
              timerStartedAt: null,
              timerEndAt: null,
              briefingOpen: false,
            },
          },
        };
      }
      const chairRes = applyOfflineChairRewardsToState(prev, Date.now());
      return { nextState: chairRes.nextState, summary: chairRes.summary };
    }
    const nextSubs = { ...subs };
    const charged = { teams: nextTeams, round: { ...r, noAnswerFines: {} } };
    const resolvedYears: Partial<Record<TeamId, number>> = {};
    let maxDiff = 0;
    const activeChronoTeams = getActiveTeamIds(prev.teams);

    for (const tid of activeChronoTeams) {
      const subVal = nextSubs[tid]?.value;
      let year: number | undefined =
        subVal !== undefined && subVal !== '' && !Number.isNaN(Number(subVal))
          ? Number(subVal)
          : undefined;
      if (year === undefined && r.chronoFastFingerClaims) {
        const claimedEntry = Object.entries(r.chronoFastFingerClaims).find(
          ([, claimTid]) => claimTid === tid
        );
        if (claimedEntry) {
          year = Number(claimedEntry[0]);
        }
      }
      // Once the answer is out nobody can send one any more, however much time was left
      if (year === undefined) {
        const fine = chargeNoAnswer(charged, tid);
        summary.push(`${nextTeams[tid].name}: ไม่ตอบ เสีย ${fine.toLocaleString()} ฿`);
        continue;
      }
      resolvedYears[tid] = year;
      const d = Math.abs(year - r.targetYear);
      if (d > maxDiff) maxDiff = d;
    }

    for (const tid of activeChronoTeams) {
      const year = resolvedYears[tid];
      if (year === undefined) continue;
      const res = scoreChronoTeam(r, tid, year, maxDiff);
      if (res.delta < 0) takeCoins(nextTeams[tid], -res.delta);
      else nextTeams[tid].coins += res.delta;
      const unitLabel = (r.yearMax ?? 2026) < 1000 ? '' : r.yearUnit === 'BE' ? 'พ.ศ.' : 'ค.ศ.';
      summary.push(`${nextTeams[tid].name}: ตอบ ${unitLabel} ${year} — ${res.label}`);
    }
    noAnswerFines = charged.round.noAnswerFines;
    subs = nextSubs;
  } else if (r.inputMode === 'MODE_C_BUZZER') {
    if (prev.buzzerQueue.length > 0) {
      const first = prev.buzzerQueue[0];
      nextTeams[first.teamId].coins += r.rewardCoins;
      summary.push(`${nextTeams[first.teamId].name}: กดกระดิ่งอันดับ 1 (+${r.rewardCoins} เหรียญ)`);
    }
  } else if (r.inputMode === 'MODE_D_SECRET') {
    if (r.modeDSubType === 'UNIQUE_NUMBER_1_10') {
      const counts: Record<string, number> = {};
      for (const tid of TEAM_ORDER) {
        const v = subs[tid]?.value;
        if (v !== undefined) {
          counts[String(v)] = (counts[String(v)] || 0) + 1;
        }
      }
      const uniqueEntries = TEAM_ORDER.filter((tid) => {
        const v = subs[tid]?.value;
        return v !== undefined && counts[String(v)] === 1;
      }).map((tid) => ({ tid, num: Number(subs[tid]!.value) }));

      uniqueEntries.sort((a, b) => (r.uniqueRule === 'HIGHEST' ? b.num - a.num : a.num - b.num));
      const winnerTid = uniqueEntries[0]?.tid;

      for (const tid of TEAM_ORDER) {
        const sub = subs[tid];
        if (!sub) continue;
        const isDup = counts[String(sub.value)] > 1;
        if (tid === winnerTid) {
          nextTeams[tid].coins += r.rewardCoins;
          nextTeams[tid].isInKillingFloor = false;
          summary.push(`${nextTeams[tid].name}: ชนะเลขไม่ซ้ำ (${sub.value}) (+${r.rewardCoins} เหรียญ)`);
        } else if (isDup) {
          nextTeams[tid].coins -= r.penaltyCoins;
          summary.push(`${nextTeams[tid].name}: เลขซ้ำ (${sub.value}) โดนลงทัณฑ์ (-${r.penaltyCoins} เหรียญ)`);
        }
      }
    } else if (r.modeDSubType === 'QUIXORT_BET' && quixortOutcome) {
      for (const tid of TEAM_ORDER) {
        if (tid === r.activeTeamId) {
          if (quixortOutcome === 'PASS') {
            nextTeams[tid].coins += r.rewardCoins;
            summary.push(`${nextTeams[tid].name} (แก๊งลงสนาม): ภารกิจสำเร็จ (+${r.rewardCoins} เหรียญ)`);
          } else {
            nextTeams[tid].coins -= r.penaltyCoins;
            summary.push(`${nextTeams[tid].name} (แก๊งลงสนาม): ภารกิจล้มเหลว (-${r.penaltyCoins} เหรียญ)`);
          }
          continue;
        }
        const sub = subs[tid];
        if (!sub) continue;
        const wager = Math.max(0, Number(sub.value) || 0);
        const prediction = sub.secondaryValue || 'PASS';
        if (prediction === quixortOutcome) {
          nextTeams[tid].coins += wager;
          summary.push(`${nextTeams[tid].name}: แทง ${prediction} ถูก! (+${wager} เหรียญ)`);
        } else {
          nextTeams[tid].coins -= wager;
          summary.push(`${nextTeams[tid].name}: แทง ${prediction} ผิด! (-${wager} เหรียญ)`);
        }
      }
    } else if (r.modeDSubType === 'COIN_WAGER') {
      let maxBribe = -1;
      let winnerTid: TeamId | null = null;
      for (const tid of TEAM_ORDER) {
        const w = Number(subs[tid]?.value ?? -1);
        if (w > maxBribe) {
          maxBribe = w;
          winnerTid = tid;
        }
      }
      for (const tid of TEAM_ORDER) {
        const sub = subs[tid];
        if (!sub) continue;
        const wager = Math.max(0, Number(sub.value) || 0);
        if (tid === winnerTid && wager > 0) {
          const netGain = r.rewardCoins - wager;
          nextTeams[tid].coins += netGain;
          nextTeams[tid].isInKillingFloor = false;
          summary.push(`${nextTeams[tid].name}: ประมูลชนะด้วย ${wager} เหรียญ (สุทธิ ${netGain >= 0 ? '+' : ''}${netGain} เหรียญ)`);
        } else {
          nextTeams[tid].coins -= wager;
          summary.push(`${nextTeams[tid].name}: เสียส่วยประมูล (-${wager} เหรียญ)`);
        }
      }
    } else if (r.modeDSubType === 'CURSED_CHALICE') {
      for (const tid of TEAM_ORDER) {
        const sub = subs[tid];
        if (!sub) continue;
        const key = String(sub.value);
        if (r.correctChoices.includes(key)) {
          nextTeams[tid].coins += r.rewardCoins;
          summary.push(`${nextTeams[tid].name}: เลือกกล่องปลอดภัย #${key} (+${r.rewardCoins} เหรียญ)`);
        } else {
          nextTeams[tid].coins -= r.penaltyCoins;
          summary.push(`${nextTeams[tid].name}: เลือกกล่องต้องสาป #${key} (-${r.penaltyCoins} เหรียญ)`);
        }
      }
    }
  }

  const tx: CoinTransaction = {
    id: `tx-auto-${Date.now()}`,
    timestamp: Date.now(),
    teamId: 'ALL',
    delta: 0,
    reason: `สรุปผลคะแนนรอบ: ${r.title}`,
    prevBalances,
    prevShields,
  };

  return {
    summary,
    nextState: {
      ...prev,
      teams: nextTeams,
      submissions: subs,
      round: {
        ...prev.round,
        choices: nextChoices,
        noAnswerFines,
        lastOpenedDoorKey,
        status: 'REVEALED',
        rewardsApplied: true,
        timerStartedAt: null,
        timerEndAt: null,
        briefingOpen: false,
      },
      transactions: [tx, ...prev.transactions.slice(0, 49)],
    },
  };
}

export type ElfAuctionStep =
  | 'START'
  | 'DRAW'
  | 'OPEN'
  | 'COUNTDOWN'
  | 'FINISH'
  | 'MONEY'
  | 'SKIP'
  | 'LEAVE';

/** The mansion exterior, where the story starts once teams (and elves) are settled. */
function toCastleFront(prev: KrampusGameState): KrampusGameState {
  return {
    ...prev,
    roomLocked: true,
    showLeaderboardOverlay: false,
    showQrOverlay: false,
    round: {
      ...prev.round,
      gameStage: 'WORLD_MAP',
      introStep: 'MANSION',
      doorKnocks: undefined,
      status: 'IDLE',
      title: 'บทนำ · คืนคริสต์มาสอีฟ',
      subtitle: 'เด็กดื้อ 4 แก๊ง หลงมาเจอคฤหาสน์กลางหิมะ',
    },
  };
}

function toLobby(prev: KrampusGameState): KrampusGameState {
  return {
    ...prev,
    roomLocked: false,
    showLeaderboardOverlay: false,
    showQrOverlay: false,
    round: {
      ...prev.round,
      gameStage: 'LOBBY',
      status: 'IDLE',
      timerStartedAt: null,
      timerEndAt: null,
      title: 'THE KRAMPUS EVE - มหากาพย์การเอาชีวิตรอดในคืนคริสต์มาสอีฟ',
      subtitle: 'รอ Sub-GM ประจำแก๊งลงทะเบียนเข้าสู่คฤหาสน์ครามปุส...',
    },
  };
}

/** The phones only come out once each elf has a team, so teams sign in after the auction. */
function leaveElfAuction(prev: KrampusGameState): KrampusGameState {
  return prev.isProfileLocked ? toCastleFront(prev) : toLobby(prev);
}

interface GameContextValue {
  state: KrampusGameState;
  clientRole: ClientRole;
  isHost: boolean;
  pendingActions: Record<string, PendingPlayerAction>;
  actionSyncError: string | null;
  clearActionSyncError: () => void;
  lanIp: string;
  connectionMode: 'LOCAL_SERVER' | 'FIREBASE_CLOUD' | 'SUPABASE_CLOUD' | 'BROWSER_SYNC';
  isConnected: boolean;
  syncStalled: boolean;
  requestManualSync: () => void;
  serverTimeOffset: number;
  getAuthoritativeNow: () => number;
  supabaseConfig: SupabaseConfig;
  saveSupabaseConfig: (cfg: SupabaseConfig) => void;

  // Team Controller Actions
  registerTeam: (
    teamId: TeamId,
    name: string,
    icon?: string,
    motto?: string,
    roster?: string[],
    members?: TeamMember[]
  ) => void;
  submitTeamAnswer: (
    teamId: TeamId,
    value: string | number,
    secondaryValue?: string,
    options?: { force?: boolean }
  ) => void;
  clearTeamSubmission: (teamId: TeamId) => void;
  knockMansionDoor: (teamId: TeamId) => void;
  pressTeamBuzzer: (teamId: TeamId) => void;

  // GM Round Actions
  startMansionGame: () => void;
  openMansionHall: () => void;
  loadPreset: (preset: QuestionPreset) => void;
  updatePreset: (id: string, patch: Partial<QuestionPreset>) => void;
  launchFreestyle: (params: {
    gameStage?: GameStage;
    inputMode: InputMode;
    modeDSubType?: ModeDSubType;
    choiceCount?: number;
    targetYear?: number;
    durationSeconds?: number;
    title?: string;
    questionText?: string;
  }) => void;
  updateRoundConfig: (patch: Partial<RoundConfig>) => void;
  updateChoiceOption: (key: string, patch: Partial<ChoiceOption>) => void;
  toggleDoorOpened: (key: string) => void;
  shuffleDoors: () => void;
  bailoutNiceShield: (teamId: TeamId) => void;
  submitSnakeDraftPick: (teamId: TeamId, doorKey: string) => void;
  submitPollMinePick: (teamId: TeamId, doorKey: string | null, isDouble?: boolean) => void;
  betOnDoor: (teamId: TeamId, bet: DoorBet) => void;
  castDoorCurse: (teamId: TeamId, target: TeamId) => void;
  setStairsRun: (teamId: TeamId, isRunning: boolean) => void;
  setStairsBribe: (teamId: TeamId, amount: number) => void;
  hauntOnStairs: (teamId: TeamId, target: TeamId) => void;
  pullOnStairs: (teamId: TeamId, target: TeamId) => void;
  setGame1TurnDuration: (seconds: 20 | 25 | 30 | 60 | 90) => void;
  undoTeamSnakePick: (teamId: TeamId) => void;
  setGame1DoorRevealMode: (mode: DoorRevealMode) => void;
  saveGame1PresetEdits: () => boolean;
  resetGame1PresetsToDefault: () => void;
  revealAllDoors: () => { summary: string[] };
  finishEightDoorsGame: () => void;
  switchEightDoorsSubRound: (
    subRound: EightDoorsSubRound,
    options?: { auctionIteration?: 1 | 2; revealRemaining2To4?: boolean; loadPresetQuestion?: boolean }
  ) => void;
  // Game 2: THE CHRONO CRUSH
  switchChronoSubRound: (
    subRound: ChronoSubRound,
    options?: {
      presetId?: string;
      phase?: Chrono22Phase;
    }
  ) => void;
  spinChronoWheel: (teamId: TeamId, forcedWedgeIndex?: number) => void;
  unlockChronoWheelTeam: (targetTeamId?: TeamId) => void;
  settleChronoWheelSpin: () => void;
  setChronoForcedGachaEffect: (effect: ChronoGachaEffectId | 'AUTO' | null) => void;
  setGame2SpinSpeed: (speed: ChronoSpinSpeed) => void;
  setGame3SortingDuration: (seconds: 90 | 120 | 150) => void;
  openQuestionPreview: () => void;
  advanceGame1SnakeTurn: () => void;
  enterGame1Summary: () => void;
  startChronoEventSpin: () => void;
  drawChronoBrutalEvent: (forcedEventId?: ChronoBrutalEventId) => void;
  openChronoPreTrapWarning: () => void;
  startChronoTacticalAllocatePhase: () => void;
  revealChronoTacticalPhase: () => void;
  toggleChronoShowTacticalReveal: () => void;
  launchChronoTrapGuessPhase: () => void;
  placeChronoTraps: (
    teamId: TeamId,
    allocations: Partial<Record<TeamId, number>>,
    shieldsToActivate?: number
  ) => void;
  claimChronoYear: (teamId: TeamId, year: number) => void;
  finishChronoGame: () => void;
  setChronoDemoOpen: (open: boolean) => void;
  assignOfflineChair: (chairKey: string, teamId: TeamId | null) => void;
  toggleOfflineChairTeam: (chairIndex: number, teamId: TeamId | null) => void;
  /** Game 2.3: which chair (from 0) a gang really sits on, or that it is not sitting */
  confirmGangChair: (teamId: TeamId, chair: number | 'ABSENT') => void;
  clearAllOfflineChairs: () => void;
  calculateAndAwardOfflineChairs: (options?: { allowReaward?: boolean }) => { summary: string[] };
  // Game 3: THE TOY FACTORY CHAOS
  startToyFactoryGame: () => void;
  advanceFromToyFactoryRoleAnnounce: () => void;
  toggleGame3CardsUnlocked: (unlocked?: boolean) => void;
  toggleGame3ImageZoom: (open?: boolean) => void;
  selectToyFactoryDataset: (teamId: TeamId, datasetId: string, boxIndex?: number) => void;
  startToyFactoryMemorize: () => void;
  beginToyFactoryMemorizeTimer: () => void;
  startToyFactoryActionPhase: () => void;
  beginToyFactoryActionTimer: () => void;
  triggerToyFactoryBlackout: (saboteurTeamId: TeamId) => void;
  submitToyFactorySaboteurSort: (saboteurTeamId: TeamId, orderedItemIds: string[]) => void;
  enterToyFactoryRevealPhase: () => void;
  judgeToyFactorySlot: (slotIndex: number, verdict: 'CORRECT' | 'WRONG' | null) => void;
  revealAllToyFactorySlots: () => void;
  revealToyFactoryMystery: (slotIndex: number) => void;
  finalizeToyFactoryRound: () => void;
  nextToyFactoryRound: () => void;
  updateToyFactoryDataset: (datasetId: string, patch: Partial<ToyFactoryDataset>) => void;
  finishToyFactoryGame: () => void;

  // Game 4: THE LAST MAN STANDING
  startLastManStandingGame: () => void;
  prepareLastManPart1Round: (roundNum?: number) => void;
  startLastManPart1Trivia: (roundNum?: number) => void;
  revealLastManPart1Trivia: () => void;
  autoResolveMiseryPull: () => void;
  enterLastManBlackMarket: () => void;
  startLastManBargain: () => void;
  /** Ends the current step of the bargain with what the gangs have decided so far. */
  closeLastManBargainStep: () => void;
  enterLastManMinigamePoster: () => void;
  enterLastManMinigameRules: () => void;
  enterLastManMinigame: () => void;
  rollKrampusDeathDice: () => void;
  revealLastManMinigame: () => void;
  openLastManAmidakujiSummary: () => void;
  advanceFromLastManMinigame: () => void;
  collectLastManGreedTax: () => void;
  triggerLastManFreezeWarning: () => void;
  startLastManPart2Escape: () => void;
  openLastManPart2StaircasePreview: () => void;
  previewLastManPart2Question: () => void;
  openLastManPart2Question: () => void;
  revealLastManPart2Question: () => void;
  nextLastManPart2Question: () => void;
  updateLastManPart1Question: (id: string, patch: Partial<LastManPart1Question>) => void;
  updateLastManPart2Question: (id: string, patch: Partial<LastManPart2Question>) => void;
  lmsSoulSacrifice: (teamId: TeamId) => void;
  lmsMiseryPull: (teamId: TeamId, targetTeamId: TeamId) => void;
  lmsBuyItem: (teamId: TeamId, itemId: LastManShopItemId, targetTeamId?: TeamId) => void;
  buyExtraTime: (teamId: TeamId) => void;
  /** The gang asks its elf for help; `target` is the door or statement it is about. */
  askElf: (teamId: TeamId, power: ElfPowerId, target?: string) => void;
  closeElfIntro: () => void;
  placeElfBid: (teamId: TeamId, price: number) => void;
  /** Moves the elf auction one Host step forward (START also restarts it). */
  runElfAuction: (step: ElfAuctionStep) => void;
  countOpeningChildren: (teamId: TeamId, count: number) => void;
  /** Sends an elf to hold cards for a gang of fewer than 12 in game 3, or takes it out again. */
  toggleElfHelper: (elf: ElfId) => void;
  /** Skips the rest of the page that tells what Krampus chose for a gang. */
  finishAutoPick: () => void;
  lmsMinigameAction: (
    teamId: TeamId,
    payload: {
      subType:
        | 'POISON_SET'
        | 'CHALICE_PICK'
        | 'SPLIT_STEAL'
        | 'SPLIT_STEAL_PREDICT'
        | 'DARE_VOTE'
        | 'DARE_GIFT'
        | 'DARE_TIE_SPIN'
        | 'DEATH_DICE'
        | 'DEATH_DICE_VOTE'
        | 'AMIDAKUJI_PICK_LANE';
      chalices?: number[];
      chalice?: number;
      choice?: 'SPLIT' | 'STEAL';
      prediction?: 'ALL_SPLIT' | 'MIXED' | 'ALL_STEAL';
      vote?: 'SPARE' | 'EXECUTE';
      confirm?: boolean;
      result?: 'SURVIVE' | 'EXECUTE';
      modifier?: 1 | -1;
      value?: number;
      lane?: number;
      row?: number;
      gap?: number;
      toTeamId?: TeamId;
      amount?: number;
    } | BargainAction
  ) => void;
  lmsUseJetpack: (teamId: TeamId) => void;
  finishLastManStandingGame: (toFinale?: boolean) => void;
  resolveSubRound2Auction: (overrideWinnerTeamId?: TeamId) => {
    winnerTeamId: TeamId | null;
    winningBid: number;
    message: string;
  };
  startTimer: (customDurationSeconds?: number) => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  lockRound: () => void;
  revealRound: () => { summary: string[] };
  resetRoundSubmissions: () => void;

  // GM Economy & Team Actions
  adjustCoins: (teamId: TeamId | 'ALL', delta: number, reason?: string) => void;
  setExactCoins: (teamId: TeamId, amount: number, reason?: string) => void;
  adjustShields: (teamId: TeamId, delta: number) => void;
  adjustLmsHearts: (teamId: TeamId, delta: number) => void;
  adjustLmsStep: (teamId: TeamId, delta: number) => void;
  adjustCandles: (teamId: TeamId, delta: number) => void;
  toggleKillingFloor: (teamId: TeamId) => void;
  updateTeamProfile: (teamId: TeamId, patch: Partial<Team>) => void;
  updateAllTeamProfiles: (updates: Partial<Record<TeamId, Partial<Team>>>) => void;
  undoLastTransaction: () => void;
  autoApplyRoundScoring: (quixortOutcome?: 'PASS' | 'FAIL') => { summary: string[] };
  setShowLeaderboardOverlay: (show: boolean) => void;
  closeLeaderboardAndReturnToMap: () => void;
  setDisplayMode: (mode: DisplayMode) => void;
  setDisplayZoom: (zoom: DisplayZoomMode) => void;
  setGameMode: (mode: GameMode) => void;
  setStorySlideIndex: (index: number | null) => void;
  setProfileLocked: (locked: boolean) => void;
  forceSyncAllScreens: () => void;
  toggleTeamTokenLock: (enabled: boolean) => void;
  ensureTeamSessionTokens: () => void;
  rotateTeamSessionToken: (teamId: TeamId) => void;
  clearSecurityWarnings: () => void;
  setShowQrOverlay: (show: boolean) => void;
  setGameStage: (stage: GameStage, syncPreset?: boolean) => void;
  triggerKrampusAlert: (msg: string | null) => void;
  triggerSoundboardSfx: (sfx: SoundboardSfxType) => void;
  setImageOverlay: (url: string | null, caption?: string | null) => void;
  checkpoints: HostCheckpoint[];
  saveCheckpoint: (label?: string) => void;
  restoreCheckpoint: (checkpointId: string) => void;
  toggleSound: () => void;
  toggleBgm: () => void;
  silenceAllAudio: () => void;
  resetAllGameData: () => void;
  resetTeamRostersToDefault: () => void;
  applyEmergencyState: (nextState: KrampusGameState) => void;
  // Admin Show Director, Intermission, Rules Pause, Timer Controls, Undo & Presence
  undoCount: number;
  undoHostTransition: () => boolean;
  toggleGlobalRulesOverlay: () => void;
  toggleIntermission: () => void;
  pauseActiveTimer: () => void;
  resumeActiveTimer: () => void;
  extendActiveTimer: (seconds: number) => void;
  cutActiveTimer: (seconds: number) => void;
  adjustChronoItem: (teamId: TeamId, item: 'TRAP' | 'SHIELD', delta: number) => void;
  expireActiveTimerNow: () => void;
  teamHeartbeats: Partial<Record<TeamId, number>>;
  sendPlayerHeartbeat: (teamId: TeamId) => void;
  unlockTeamDevice: (teamId: TeamId) => void;
  /** Whether this /admin screen is the one running the cloud room */
  hostLeaseStatus: HostLeaseStatus;
  /** Called once the admin PIN is accepted; hosting the cloud room starts only after that */
  authorizeHost: () => void;
  takeOverHost: () => void;
}

export const GameContext = createContext<GameContextValue | null>(null);

const PLAYER_ACTION_RETRY_MS = 2000;
const ECONOMY_UNDO_BURST_MS = 3000;
const SEND_FAILED_MESSAGE = 'คำตอบยังมาไม่ถึงข้า เช็กเน็ตแล้วลองกดใหม่อีกที';
const STALE_ROUND_MESSAGE = 'ข้าไปข้ออื่นแล้ว รอแป๊บ เดี๋ยวข้าพาไปให้ทัน~';
const PLAYER_ACTION_MAX_ATTEMPTS = 6;

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [clientRole, setClientRole] = useState<ClientRole>(() =>
    typeof window !== 'undefined'
      ? resolveClientRole(window.location.pathname, window.location.hash)
      : 'HOME'
  );
  const isHost = clientRole === 'HOST';
  const clientRoleRef = useRef<ClientRole>(clientRole);
  clientRoleRef.current = clientRole;

  useEffect(() => {
    const onRouteChange = () => {
      const nextRole = resolveClientRole(window.location.pathname, window.location.hash);
      if (nextRole === 'HOST' && clientRoleRef.current !== 'HOST') {
        // This screen's state came without answers, so the GM page starts from the game saved here
        window.location.reload();
        return;
      }
      clientRoleRef.current = nextRole;
      setClientRole(nextRole);
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  const [state, setState] = useState<KrampusGameState>(() => {
    const initialRole =
      typeof window !== 'undefined'
        ? resolveClientRole(window.location.pathname, window.location.hash)
        : 'HOME';
    if (initialRole === 'HOST') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.teams && parsed.round) {
            const normalized = withTodaysStart(
              sanitizeGameState(withLostAnswers(normalizeGameState(parsed), parsed.gameMode))
            );
            const hasExpiredTimer =
              normalized.round.status === 'ACTIVE' &&
              typeof normalized.round.timerEndAt === 'number' &&
              normalized.round.timerEndAt <= Date.now();
            // Preserve persisted teamSessionTokens across /admin reloads so scanned QR tokens remain valid,
            // and clear stale expired timers from localStorage so MonitorSidebar won't auto-lock on mount.
            return {
              ...normalized,
              ...(hasExpiredTimer
                ? {
                    round: {
                      ...normalized.round,
                      status: 'LOCKED' as const,
                      timerStartedAt: null,
                      timerEndAt: null,
                      timerRemainingMs: 0,
                      isTimerRunning: false,
                    },
                  }
                : {}),
              teamSessionTokens: normalized.teamSessionTokens,
            };
          }
        }
      } catch {
        // ignore
      }
      return {
        ...INITIAL_GAME_STATE,
        teamSessionTokens: undefined,
      };
    }
    return createUnhydratedClientState(INITIAL_GAME_STATE);
  });

  // Hosting the cloud room needs the PIN first, then the room's single Host lease.
  // Locking the admin screen later does not clear this, so the show keeps running.
  const [hostAuthorized, setHostAuthorized] = useState<boolean>(() => isAdminPinUnlocked());
  const [hostLeaseStatus, setHostLeaseStatus] = useState<HostLeaseStatus>('INACTIVE');
  const canWriteCloudRef = useRef<boolean>(false);
  const hostLeaseRef = useRef<HostLeaseController | null>(null);
  const authorizeHost = useCallback(() => setHostAuthorized(true), []);
  const takeOverHost = useCallback(() => hostLeaseRef.current?.takeOver(), []);

  const [lanIp, setLanIp] = useState<string>('localhost');
  const [connectionMode, setConnectionMode] = useState<
    'LOCAL_SERVER' | 'FIREBASE_CLOUD' | 'SUPABASE_CLOUD' | 'BROWSER_SYNC'
  >('BROWSER_SYNC');
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const clockOffsetRef = useRef<number>(0);
  const rtdbServerTimeOffsetRef = useRef<number>(0);
  const rtdbServerOffsetReadyRef = useRef<boolean>(false);

  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() => {
    const env = (import.meta as any).env || {};
    const envUrl = env.VITE_FIREBASE_DATABASE_URL || DEFAULT_SUPABASE_URL;
    const envKey = env.VITE_FIREBASE_API_KEY || DEFAULT_SUPABASE_ANON_KEY;
    try {
      const saved = localStorage.getItem(SUPABASE_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.url === 'string' && parsed.url.trim().length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return {
      url: envUrl,
      anonKey: envKey,
      enabled: Boolean(envUrl && (isFirebaseDatabaseUrl(envUrl) || envKey)),
    };
  });

  const isFirebaseCloudActive = Boolean(
    supabaseConfig.enabled && supabaseConfig.url && isFirebaseDatabaseUrl(supabaseConfig.url)
  );
  const isSupabaseCloudActive = Boolean(
    supabaseConfig.enabled &&
      supabaseConfig.url &&
      (isFirebaseCloudActive || supabaseConfig.anonKey)
  );
  const isFirebaseCloudActiveRef = useRef<boolean>(isFirebaseCloudActive);
  isFirebaseCloudActiveRef.current = isFirebaseCloudActive;
  const isSupabaseCloudActiveRef = useRef<boolean>(isSupabaseCloudActive);
  isSupabaseCloudActiveRef.current = isSupabaseCloudActive;

  const connectionModeRef = useRef<
    'LOCAL_SERVER' | 'FIREBASE_CLOUD' | 'SUPABASE_CLOUD' | 'BROWSER_SYNC'
  >(connectionMode);
  connectionModeRef.current = connectionMode;

  const stateRef = useRef<KrampusGameState>(state);
  stateRef.current = state;

  const bcRef = useRef<BroadcastChannel | null>(null);
  const supaChannelRef = useRef<RealtimeChannel | null>(null);
  const firebaseDbRef = useRef<Database | null>(null);

  const getAuthoritativeNow = useCallback(() => {
    if (isFirebaseCloudActiveRef.current && rtdbServerOffsetReadyRef.current) {
      return Date.now() + rtdbServerTimeOffsetRef.current;
    }
    return Date.now() + clockOffsetRef.current;
  }, []);
  useEffect(() => setServerClock(getAuthoritativeNow), [getAuthoritativeNow]);

  // Synchronous action locks to drop duplicate/rapid clicks before React re-renders
  const actionLocksRef = useRef<Map<string, number>>(new Map());
  const acquireActionLock = useCallback((key: string, cooldownMs = 450): boolean => {
    const now = Date.now();
    const last = actionLocksRef.current.get(key) || 0;
    if (now - last < cooldownMs) {
      return false;
    }
    actionLocksRef.current.set(key, now);
    return true;
  }, []);

  const createActionId = useCallback((actor: string, action: string, now: number) => {
    return `${actor}-${action}-${now}-${Math.random().toString(36).slice(2, 6)}`;
  }, []);

  // Sync sound setting
  useEffect(() => {
    soundFX.setEnabled(state.soundEnabled);
  }, [state.soundEnabled]);

  useEffect(() => {
    bgmEngine.setHostEnabled(state.bgmEnabled !== false);
  }, [state.bgmEnabled]);

  // Pending player action queue & automatic 2-second retry mechanism (/play -> /admin)
  const pendingActionsRef = useRef<Record<string, PendingPlayerAction>>({});
  const retryTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [pendingActions, setPendingActions] = useState<Record<string, PendingPlayerAction>>({});
  const [actionSyncError, setActionSyncError] = useState<string | null>(null);

  const clearActionSyncError = useCallback(() => setActionSyncError(null), []);

  const clearPendingAction = useCallback((actionId: string) => {
    const timer = retryTimersRef.current[actionId];
    if (timer) {
      clearTimeout(timer);
      delete retryTimersRef.current[actionId];
    }
    if (pendingActionsRef.current[actionId]) {
      delete pendingActionsRef.current[actionId];
      setPendingActions({ ...pendingActionsRef.current });
    }
  }, []);

  const [syncStalled, setSyncStalled] = useState(false);
  const backoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedBroadcastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRequestStateReplyAtRef = useRef<number>(0);
  const requestStateTrailingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearBackoffTimer = useCallback(() => {
    if (backoffTimerRef.current) {
      clearTimeout(backoffTimerRef.current);
      backoffTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      Object.values(retryTimersRef.current).forEach((t) => clearTimeout(t));
      retryTimersRef.current = {};
      if (backoffTimerRef.current) {
        clearTimeout(backoffTimerRef.current);
        backoffTimerRef.current = null;
      }
      if (debouncedBroadcastTimerRef.current) {
        clearTimeout(debouncedBroadcastTimerRef.current);
        debouncedBroadcastTimerRef.current = null;
      }
      if (requestStateTrailingTimerRef.current) {
        clearTimeout(requestStateTrailingTimerRef.current);
        requestStateTrailingTimerRef.current = null;
      }
    };
  }, []);

  // Build compact STATE_SYNC payload (strips static data & caps unbounded arrays)
  const buildCompactSyncPayload = useCallback((stamped: KrampusGameState) => {
    const compactState = stripStaticDataForSync(stamped);
    const payload = {
      state: compactState,
      serverNow: getAuthoritativeNow(),
      stateVersion: stamped.stateVersion,
      updatedAt: stamped.updatedAt,
    };
    if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) {
      console.debug('[Sync] STATE_SYNC size:', new Blob([JSON.stringify(payload)]).size, 'bytes');
    }
    return payload;
  }, [getAuthoritativeNow]);

  // Host-only dedicated Roster Sync helper (BroadcastChannel + Firebase RTDB /roster node)
  // Keeps gameplay STATE_SYNC strictly < 3 KB while ensuring 4-team members always reach /play & /display
  const broadcastRosterSync = useCallback((stamped: KrampusGameState) => {
    if (clientRoleRef.current !== 'HOST') return;
    const rosterVersion = stamped.rosterVersion || 1;
    const teamsRoster = {} as Record<TeamId, { members?: TeamMember[]; roster?: string[] }>;
    for (const tid of TEAM_ORDER) {
      teamsRoster[tid] = {
        members: stamped.teams[tid]?.members || [],
        roster: stamped.teams[tid]?.roster || [],
      };
    }
    if (bcRef.current) {
      try {
        bcRef.current.postMessage({
          type: 'ROSTER_SYNC',
          rosterVersion,
          teams: teamsRoster,
        });
      } catch {
        // ignore
      }
    }
    if (
      isSupabaseCloudActiveRef.current &&
      isFirebaseCloudActiveRef.current &&
      firebaseDbRef.current &&
      canWriteCloudRef.current
    ) {
      set(ref(firebaseDbRef.current, 'rooms/krampus_eve_room/roster'), {
        rosterVersion,
        teamsJson: JSON.stringify(teamsRoster),
        updatedAt: stamped.updatedAt || Date.now(),
      }).catch(() => {});
    }
  }, []);

  const applyIncomingRosterSync = useCallback(
    (
      incomingVersion: number,
      incomingTeams: Partial<Record<TeamId, { members?: TeamMember[]; roster?: string[] }>>
    ) => {
      if (clientRoleRef.current === 'HOST') return;
      if (!incomingTeams || typeof incomingTeams !== 'object') return;
      const prev = stateRef.current;
      const currentVer = prev.rosterVersion || 0;
      if (incomingVersion < currentVer) return;
      const nextTeams = { ...prev.teams };
      for (const tid of TEAM_ORDER) {
        const entry = incomingTeams[tid];
        if (!entry) continue;
        const members = Array.isArray(entry.members) ? entry.members : nextTeams[tid].members;
        const roster =
          Array.isArray(entry.roster) && entry.roster.length > 0
            ? entry.roster
            : members && members.length > 0
            ? members.map((m) => m.name)
            : nextTeams[tid].roster;
        nextTeams[tid] = {
          ...nextTeams[tid],
          ...(members ? { members } : {}),
          ...(roster ? { roster } : {}),
        };
      }
      const nextState: KrampusGameState = {
        ...prev,
        rosterVersion: incomingVersion,
        teams: nextTeams,
      };
      stateRef.current = nextState;
      setState(nextState);
    },
    []
  );

  // Host-only state broadcast helper (never called from /play or /display)
  // Always broadcasts over BOTH local BroadcastChannel (0ms same-device sync) AND Cloud (Firebase/Supabase)
  const broadcastAuthoritativeState = useCallback(
    (stamped: KrampusGameState, allowEmergencyOverride: boolean = false) => {
      if (clientRoleRef.current !== 'HOST' && !allowEmergencyOverride) return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
      } catch {
        // ignore quota errors
      }

      // 1. Always broadcast to same-browser tabs (/display, /play on same computer) with 0ms latency
      if (bcRef.current) {
        try {
          bcRef.current.postMessage({
            type: 'STATE_SYNC',
            state: stripStaticDataForSync(stamped),
            serverNow: getAuthoritativeNow(),
          });
        } catch {
          // ignore
        }
      }

      // 2. Broadcast to Cloud (Firebase Realtime Database or Supabase)
      if (isSupabaseCloudActiveRef.current) {
        const payload = buildCompactSyncPayload(stamped);
        if (isFirebaseCloudActiveRef.current && firebaseDbRef.current) {
          // An /admin screen that is not the room's Host must never overwrite the live game
          if (clientRoleRef.current === 'HOST' && !canWriteCloudRef.current) return;
          // Store state as JSON string (`stateJson`) so Firebase never drops empty objects `{}` or converts year maps to sparse arrays
          set(ref(firebaseDbRef.current, 'rooms/krampus_eve_room/stateSync'), {
            stateJson: JSON.stringify(payload.state),
            serverNow: payload.serverNow,
            stateVersion: payload.stateVersion,
            updatedAt: payload.updatedAt,
          }).catch(() => {});
          return;
        }
        if (supaChannelRef.current) {
          supaChannelRef.current
            .send({
              type: 'broadcast',
              event: 'STATE_SYNC',
              payload,
            })
            .catch(() => {});
        }
        return;
      }

      if (connectionModeRef.current === 'LOCAL_SERVER') {
        fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'FULL_STATE', state: stamped }),
        }).catch(() => {});
      }
    },
    [buildCompactSyncPayload]
  );

  // Apply incoming STATE_SYNC on non-host clients with strict monotonic stateVersion guard
  const applyIncomingState = useCallback(
    (
      incoming: CompactSyncState | KrampusGameState,
      serverNow?: number,
      options?: { allowHostFromLocalServer?: boolean }
    ) => {
      if (clientRoleRef.current === 'HOST' && !options?.allowHostFromLocalServer) return;
      if (!incoming || !incoming.teams) return;

      const normalized = rehydrateStateFromLocal(incoming);
      const prev = stateRef.current;
      if (clientRoleRef.current === 'HOST') {
        // The questions came without their answers; the GM page keeps its own
        normalized.presets = prev.presets;
        normalized.toyFactoryDatasets = prev.toyFactoryDatasets;
        normalized.lastManPart1Questions = prev.lastManPart1Questions;
        normalized.lastManPart2Questions = prev.lastManPart2Questions;
      }

      if (!shouldAcceptIncomingState(prev, normalized)) {
        return;
      }

      // Preserve synced team members during active gameplay when compact STATE_SYNC omits wire members
      if (normalized.round.gameStage !== 'LOBBY') {
        const rawTeams = (incoming as Partial<CompactSyncState & KrampusGameState>).teams;
        for (const tid of TEAM_ORDER) {
          const rawTeam = rawTeams?.[tid] as { m?: unknown; members?: unknown } | undefined;
          const hasIncomingMembers = Boolean(rawTeam && (rawTeam.m || rawTeam.members));
          if (!hasIncomingMembers && prev.teams[tid]?.members && prev.teams[tid].members!.length > 0) {
            normalized.teams[tid] = {
              ...normalized.teams[tid],
              members: prev.teams[tid].members,
              roster: prev.teams[tid].roster,
            };
          }
        }
      }
      if ((prev.rosterVersion || 0) > (normalized.rosterVersion || 0)) {
        normalized.rosterVersion = prev.rosterVersion;
      }

      if (normalized.stateVersion > 0) {
        clearBackoffTimer();
        setSyncStalled(false);
        setActionSyncError((err) =>
          err === STALE_ROUND_MESSAGE ? null : err
        );
      }

      if (
        typeof serverNow === 'number' &&
        !(isFirebaseCloudActiveRef.current && rtdbServerOffsetReadyRef.current)
      ) {
        clockOffsetRef.current = serverNow - Date.now();
      }

      let pendingChanged = false;
      for (const [actionId, pending] of Object.entries(pendingActionsRef.current)) {
        const confirmed = isPendingActionConfirmed(pending, normalized);
        const cancelled = shouldCancelPendingAction(pending, normalized);
        if (confirmed || cancelled) {
          if (confirmed) {
            triggerHaptic('CONFIRM');
          }
          const timer = retryTimersRef.current[actionId];
          if (timer) {
            clearTimeout(timer);
            delete retryTimersRef.current[actionId];
          }
          delete pendingActionsRef.current[actionId];
          pendingChanged = true;
        }
      }

      stateRef.current = normalized;
      setState(normalized);
      if (pendingChanged) {
        setPendingActions({ ...pendingActionsRef.current });
      }
    },
    [clearBackoffTimer]
  );

  // Host-only circular Undo stack (never transmitted inside STATE_SYNC) & realtime team presence
  const hostUndoStackRef = useRef<KrampusGameState[]>(
    typeof window !== 'undefined' && resolveClientRole(window.location.pathname, window.location.hash) === 'HOST'
      ? loadPersistedUndoStack().map((entry) => entry.state)
      : []
  );
  const [undoCount, setUndoCount] = useState(() => hostUndoStackRef.current.length);
  const lastEconomyEditAtRef = useRef(0);
  const [teamHeartbeats, setTeamHeartbeats] = useState<Partial<Record<TeamId, number>>>({});

  // Authoritative state commit (HOST only)
  // Supports optional trailing debounce for rapid economy clicks while keeping critical transitions immediate.
  const commitState = useCallback(
    (
      updater: (prev: KrampusGameState) => KrampusGameState | null,
      options?: { debounceBroadcastMs?: number; skipUndo?: boolean }
    ) => {
      if (clientRoleRef.current !== 'HOST') return;
      const prev = stateRef.current;
      const rawNext = updater(prev);
      if (!rawNext || rawNext === prev) return;
      const now = getAuthoritativeNow();
      const next = trackShowStart(
        prev,
        trackMapStop(
          prev,
          trackElfPowers(
            prev,
            trackNoAnswers(
              prev,
              trackExtraTimeWindow(prev, ensurePollMineTurnOrder(sanitizeGameState(rawNext)), now)
            )
          )
        ),
        now
      );
      if (!options?.skipUndo) markPlayed();
      // A burst of +/- clicks on money, torches, hearts or steps is one undo step of its own
      const isEconomyEdit = Boolean(options?.debounceBroadcastMs);
      const clickedAt = Date.now();
      const isSameEditBurst =
        isEconomyEdit && clickedAt - lastEconomyEditAtRef.current < ECONOMY_UNDO_BURST_MS;
      lastEconomyEditAtRef.current = isEconomyEdit ? clickedAt : 0;
      if (!options?.skipUndo && !isSameEditBurst) {
        hostUndoStackRef.current = pushHostUndoSnapshot(hostUndoStackRef.current, prev, 8);
        setUndoCount(hostUndoStackRef.current.length);
        savePersistedUndoSnapshot(prev, 5);
      }
      const stamped = stampNextState(prev, next, Date.now());
      const prevStageKey = getAutoCheckpointStageKey(prev);
      const nextStageKey = getAutoCheckpointStageKey(stamped);
      if (nextStageKey && nextStageKey !== prevStageKey) {
        saveAutoCheckpoint(stamped);
      }
      stateRef.current = stamped;
      setState(stamped);

      if (debouncedBroadcastTimerRef.current) {
        clearTimeout(debouncedBroadcastTimerRef.current);
        debouncedBroadcastTimerRef.current = null;
      }

      const debounceMs = options?.debounceBroadcastMs ?? 0;
      if (debounceMs > 0) {
        debouncedBroadcastTimerRef.current = setTimeout(() => {
          debouncedBroadcastTimerRef.current = null;
          broadcastAuthoritativeState(stateRef.current);
        }, debounceMs);
      } else {
        broadcastAuthoritativeState(stamped);
      }
    },
    [broadcastAuthoritativeState, getAuthoritativeNow]
  );

  const sendPlayerActionOverTransport = useCallback((event: PlayerActionEvent) => {
    // 1. Always send over local BroadcastChannel for 0ms same-browser response
    if (bcRef.current) {
      try {
        bcRef.current.postMessage({ type: 'PLAYER_ACTION', payload: event });
      } catch {
        // ignore
      }
    }

    // 2. Send over Cloud (Firebase Realtime Database or Supabase)
    if (isSupabaseCloudActiveRef.current) {
      if (isFirebaseCloudActiveRef.current && firebaseDbRef.current) {
        set(
          ref(firebaseDbRef.current, `rooms/krampus_eve_room/playerActions/${event.actionId}`),
          {
            eventJson: JSON.stringify(event),
            timestamp: Date.now(),
            serverTs: serverTimestamp(),
          }
        ).catch(() => {
          setActionSyncError(SEND_FAILED_MESSAGE);
        });
        return;
      }
      if (supaChannelRef.current) {
        supaChannelRef.current
          .send({
            type: 'broadcast',
            event: 'PLAYER_ACTION',
            payload: event,
          })
          .catch(() => {
            setActionSyncError(SEND_FAILED_MESSAGE);
          });
      }
      return;
    }

    if (connectionModeRef.current === 'LOCAL_SERVER') {
      fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'TEAM_ACTION',
          teamId: event.teamId,
          action: event.type,
          actionId: event.actionId,
          teamToken: event.teamToken,
          payload: event.payload,
        }),
      }).catch(() => {});
    }
  }, []);

  const scheduleRetry = useCallback(
    (actionId: string) => {
      const existingTimer = retryTimersRef.current[actionId];
      if (existingTimer) clearTimeout(existingTimer);

      retryTimersRef.current[actionId] = setTimeout(() => {
        const current = pendingActionsRef.current[actionId];
        if (!current) return;

        if (shouldCancelPendingAction(current, stateRef.current)) {
          clearPendingAction(actionId);
          return;
        }

        if (current.attempts >= PLAYER_ACTION_MAX_ATTEMPTS) {
          clearPendingAction(actionId);
          setActionSyncError(SEND_FAILED_MESSAGE);
          triggerHaptic('ERROR');
          return;
        }

        const retried: PendingPlayerAction = {
          ...current,
          attempts: current.attempts + 1,
          lastSentAt: Date.now(),
        };
        pendingActionsRef.current[actionId] = retried;
        setPendingActions({ ...pendingActionsRef.current });

        sendPlayerActionOverTransport({
          type: retried.type,
          teamId: retried.teamId,
          payload: retried.payload,
          clientTimestamp: retried.clientTimestamp,
          actionId: retried.actionId,
          roundId: retried.roundId,
          teamToken: retried.teamToken,
        });
        scheduleRetry(actionId);
      }, PLAYER_ACTION_RETRY_MS);
    },
    [clearPendingAction, sendPlayerActionOverTransport]
  );

  const dispatchPlayerAction = useCallback(
    (type: PlayerActionType, teamId: TeamId, payload: Record<string, unknown> = {}) => {
      const now = getAuthoritativeNow();

      if (clientRoleRef.current === 'HOST') {
        const actionId = createActionId(teamId, type, now);
        const event = withPlannedWheelStyle(
          {
            type,
            teamId,
            payload,
            clientTimestamp: now,
            actionId,
            roundId: getCanonicalRoundId(stateRef.current),
            teamToken: stateRef.current.teamSessionTokens?.[teamId],
          },
          stateRef.current.round.presetId,
          getGmPlan()
        );
        commitState((prev) => {
          const res = applyPlayerAction(prev, event, now);
          return res.status === 'APPLIED' ? res.nextState : prev;
        });
        return;
      }

      const alreadyPending = Object.values(pendingActionsRef.current).some(
        (p) => p.teamId === teamId && p.type === type
      );
      if (alreadyPending) return;

      setActionSyncError(null);
      const actionId = createActionId(teamId, type, now);
      const teamToken = getStoredTeamSessionToken(teamId);
      const event: PlayerActionEvent = {
        type,
        teamId,
        payload,
        clientTimestamp: now,
        actionId,
        roundId: getCanonicalRoundId(stateRef.current),
        teamToken,
      };

      const pending: PendingPlayerAction = {
        ...event,
        attempts: 1,
        createdAt: Date.now(),
        lastSentAt: Date.now(),
      };
      pendingActionsRef.current[actionId] = pending;
      setPendingActions({ ...pendingActionsRef.current });

      triggerHaptic(type === 'PRESS_BUZZER' ? 'BUZZER' : 'SUBMIT');
      sendPlayerActionOverTransport(event);
      scheduleRetry(actionId);
    },
    [commitState, createActionId, getAuthoritativeNow, scheduleRetry, sendPlayerActionOverTransport]
  );

  const emitActionAck = useCallback((actionId: string, teamId: TeamId) => {
    if (!actionId) return;
    const payload = { actionId, teamId, ok: true };
    if (bcRef.current) {
      try {
        bcRef.current.postMessage({ type: 'ACTION_ACK', payload });
      } catch {
        // ignore
      }
    }
    if (isSupabaseCloudActiveRef.current) {
      if (isFirebaseCloudActiveRef.current && firebaseDbRef.current) {
        set(
          ref(firebaseDbRef.current, `rooms/krampus_eve_room/acks/${actionId}`),
          {
            ...JSON.parse(JSON.stringify(payload)),
            timestamp: Date.now(),
            serverTs: serverTimestamp(),
          }
        ).catch(() => {});
      } else {
        supaChannelRef.current
          ?.send({ type: 'broadcast', event: 'ACTION_ACK', payload })
          .catch(() => {});
      }
    }
  }, []);

  const emitActionRejected = useCallback((actionId: string, teamId: TeamId, reason?: string) => {
    const payload = { actionId, teamId, reason };
    if (bcRef.current) {
      try {
        bcRef.current.postMessage({ type: 'ACTION_REJECTED', payload });
      } catch {
        // ignore
      }
    }
    if (isSupabaseCloudActiveRef.current) {
      if (isFirebaseCloudActiveRef.current && firebaseDbRef.current) {
        set(
          ref(firebaseDbRef.current, `rooms/krampus_eve_room/rejections/${actionId}`),
          {
            ...JSON.parse(JSON.stringify(payload)),
            timestamp: Date.now(),
            serverTs: serverTimestamp(),
          }
        ).catch(() => {});
      } else {
        supaChannelRef.current
          ?.send({ type: 'broadcast', event: 'ACTION_REJECTED', payload })
          .catch(() => {});
      }
    }
  }, []);

  const handleIncomingPlayerAction = useCallback(
    (incoming: PlayerActionEvent) => {
      if (clientRoleRef.current !== 'HOST') return;
      const hostNow = getAuthoritativeNow();
      const prev = stateRef.current;
      const sanitized = sanitizeRemotePlayerEvent(incoming, prev);
      if (!sanitized) {
        if (incoming?.actionId) {
          emitActionRejected(incoming.actionId, incoming.teamId, 'ACTION_REJECTED');
        }
        return;
      }
      const event = withPlannedWheelStyle(sanitized, prev.round.presetId, getGmPlan());
      const res = applyPlayerAction(prev, event, hostNow);

      if (res.status === 'APPLIED') {
        setTeamHeartbeats((hb) => ({ ...hb, [event.teamId]: hostNow }));
        emitActionAck(event.actionId, event.teamId);
        if (event.type === 'PLAYER_HEARTBEAT') {
          return;
        }
        if (isUndoTransparentAction(event)) {
          const replay = (snapshot: KrampusGameState) =>
            replayActionOnSnapshot(snapshot, event, hostNow, prev);
          hostUndoStackRef.current = hostUndoStackRef.current.map(replay);
          updatePersistedUndoStates(replay);
          commitState(() => res.nextState, { skipUndo: true });
        } else {
          commitState(() => res.nextState);
        }
        if (event.type === 'REGISTER_TEAM') {
          broadcastRosterSync(res.nextState);
        }
      } else if (res.status === 'DUPLICATE') {
        emitActionAck(event.actionId, event.teamId);
        broadcastAuthoritativeState(stateRef.current);
      } else if (res.reason === 'INVALID_TEAM_TOKEN') {
        // Silently reject invalid/missing team session token without broadcasting STATE_SYNC,
        // and record a security warning in the Host's Admin Monitor.
        const warning = {
          id: `sec-${hostNow}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: hostNow,
          teamId: event.teamId,
          actionType: event.type,
          reason: event.teamToken
            ? `Token ไม่ตรงกัน (${event.teamToken})`
            : 'ไม่มี Team Session Token (อาจเปลี่ยน URL เอง)',
        };
        const updatedHostState: KrampusGameState = {
          ...stateRef.current,
          securityWarnings: [warning, ...(stateRef.current.securityWarnings || [])].slice(0, 25),
        };
        stateRef.current = updatedHostState;
        setState(updatedHostState);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHostState));
        } catch {
          // ignore
        }
        emitActionRejected(event.actionId, event.teamId, res.reason);
      } else {
        emitActionRejected(event.actionId, event.teamId, res.reason);
        broadcastAuthoritativeState(stateRef.current);
      }
    },
    [broadcastAuthoritativeState, commitState, emitActionAck, emitActionRejected]
  );

  const handleActionRejected = useCallback(
    (payload?: { actionId?: string; teamId?: TeamId; reason?: string }) => {
      if (clientRoleRef.current === 'HOST') return;
      if (!payload?.actionId) return;
      // Every phone hears every rejection; only the gang's own ones are its business
      if (clientRoleRef.current === 'PLAYER' && payload.teamId && payload.teamId !== getPlayTarget()) return;
      clearPendingAction(payload.actionId);
      if (payload.reason === 'INVALID_TEAM_TOKEN') {
        setActionSyncError('ข้าจำเครื่องนี้ไม่ได้ ขอสแกน QR ใหม่จากแอดมินนะ');
        triggerHaptic('ERROR');
      } else if (payload.reason === 'ALREADY_LOCKED') {
        setActionSyncError('แก๊งเจ้าตอบไปแล้ว เปลี่ยนใจไม่ได้แล้วนะ~');
        triggerHaptic('ERROR');
      } else if (payload.reason === 'ROPE_TAKEN') {
        setActionSyncError('ช้าไป เส้นนี้มีแก๊งอื่นชิงไปแล้ว~ เลือกเส้นอื่นนะ');
        triggerHaptic('ERROR');
      } else if (payload.reason === 'PROFILE_LOCKED') {
        setActionSyncError('เกมเริ่มแล้ว ข้าไม่ให้เปลี่ยนชื่อแล้วนะ');
        triggerHaptic('ERROR');
      } else if (payload.reason === 'TEAM_NAME_TAKEN') {
        setActionSyncError('ชื่อนี้มีแก๊งอื่นชิงไปแล้ว~ คิดชื่อใหม่มา');
        triggerHaptic('ERROR');
      } else if (payload.reason === 'ROUND_NOT_ACTIVE') {
        setActionSyncError('ตอนนี้ข้ายังไม่รับคำตอบ รอให้เวลาเดินก่อน~');
        triggerHaptic('ERROR');
      } else if (payload.reason === 'STALE_ROUND_ID') {
        setActionSyncError(STALE_ROUND_MESSAGE);
        requestManualSyncRef.current?.();
        triggerHaptic('ERROR');
      } else if (payload.reason === 'EXTRA_TIME_TAKEN') {
        setActionSyncError('มีแก๊งอื่นซื้อเวลาตัดหน้าไปแล้ว~ เงินของพวกเจ้ายังอยู่ครบ');
        triggerHaptic('ERROR');
      } else if (payload.reason === 'EXTRA_TIME_CLOSED') {
        setActionSyncError('ช้าไป ข้าเลิกขายเวลาแล้ว เงินของพวกเจ้ายังอยู่ครบ');
        triggerHaptic('ERROR');
      } else if (payload.reason) {
        setActionSyncError(`อันนี้ทำไม่ได้นะ ลองใหม่อีกที (${payload.reason})`);
        triggerHaptic('ERROR');
      }
    },
    [clearPendingAction]
  );

  const resetAllGameDataRef = useRef<() => void>(() => {});
  const applyIncomingStateRef = useRef(applyIncomingState);
  applyIncomingStateRef.current = applyIncomingState;
  const handleIncomingPlayerActionRef = useRef(handleIncomingPlayerAction);
  handleIncomingPlayerActionRef.current = handleIncomingPlayerAction;
  const handleActionRejectedRef = useRef(handleActionRejected);
  handleActionRejectedRef.current = handleActionRejected;

  // 1. Setup BroadcastChannel + storage event listener (Always active for instant same-machine sync alongside Cloud)
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('krampus_eve_sync');
      bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg) return;
        if (msg.type === 'STATE_SYNC' && msg.state) {
          applyIncomingStateRef.current(msg.state, msg.serverNow);
        } else if (msg.type === 'ROSTER_SYNC' && msg.teams) {
          applyIncomingRosterSync(Number(msg.rosterVersion || 0), msg.teams);
        } else if (msg.type === 'REQUEST_STATE') {
          if (clientRoleRef.current === 'HOST') {
            bc.postMessage({
              type: 'STATE_SYNC',
              state: stripStaticDataForSync(stateRef.current),
              serverNow: Date.now(),
            });
            broadcastRosterSync(stateRef.current);
          }
        } else if (msg.type === 'RESET_GAME') {
          if (clientRoleRef.current === 'HOST') resetAllGameDataRef.current();
        } else if (msg.type === 'PLAYER_ACTION' && msg.payload) {
          if (clientRoleRef.current === 'HOST') {
            handleIncomingPlayerActionRef.current(msg.payload);
          }
        } else if (msg.type === 'ACTION_ACK' && msg.payload?.actionId) {
          clearPendingAction(msg.payload.actionId);
          setActionSyncError(null);
        } else if (msg.type === 'ACTION_REJECTED' && msg.payload) {
          handleActionRejectedRef.current(msg.payload);
        } else if (msg.type === 'CLOUD_CONFIG_SWITCH' && msg.config) {
          if (clientRoleRef.current !== 'HOST') {
            setSupabaseConfig(msg.config);
            try {
              localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(msg.config));
            } catch {
              // ignore
            }
          }
        }
      };
      bcRef.current = bc;
      if (clientRoleRef.current !== 'HOST') {
        bc.postMessage({ type: 'REQUEST_STATE' });
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (clientRoleRef.current === 'HOST') return;
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          applyIncomingStateRef.current(stripStaticDataForSync(parsed));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      bcRef.current?.close();
      bcRef.current = null;
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // 2. Setup Local Server SSE (/api/events) ONLY when Supabase Cloud Sync is OFF
  useEffect(() => {
    if (isSupabaseCloudActive) {
      return;
    }

    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connectSSE = () => {
      try {
        es = new EventSource('/api/events');
        es.onopen = () => {
          setIsConnected(true);
          if (!isSupabaseCloudActiveRef.current) {
            setConnectionMode('LOCAL_SERVER');
          }
        };
        es.onmessage = (event) => {
          if (isSupabaseCloudActiveRef.current) return;
          try {
            const data = JSON.parse(event.data);
            if (data.lanIp) {
              setLanIp(data.lanIp);
            }
            if (data.type === 'CONNECTED') {
              if (data.state && data.state.teams) {
                applyIncomingStateRef.current(data.state, data.serverNow, {
                  allowHostFromLocalServer: true,
                });
              } else if (clientRoleRef.current === 'HOST') {
                fetch('/api/sync', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ type: 'FULL_STATE', state: stateRef.current }),
                }).catch(() => {});
              }
            } else if (data.type === 'STATE_SYNC' && data.state) {
              applyIncomingStateRef.current(data.state, data.serverNow, {
                allowHostFromLocalServer: true,
              });
            }
          } catch {
            // ignore
          }
        };
        es.onerror = () => {
          es?.close();
          retryTimer = setTimeout(connectSSE, 3000);
        };
      } catch {
        // Fallback to Browser Sync
      }
    };

    connectSSE();
    return () => {
      es?.close();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [isSupabaseCloudActive]);

  // Bounded exponential backoff (3s -> 6s -> 12s, max 3 retries) for non-host initial hydration
  const startHydrationRequestWithBackoff = useCallback(
    (channel: RealtimeChannel | null) => {
      if (clientRoleRef.current === 'HOST') return;
      clearBackoffTimer();
      setSyncStalled(false);

      const sendRequest = () => {
        if (isFirebaseCloudActiveRef.current && firebaseDbRef.current) {
          set(ref(firebaseDbRef.current, 'rooms/krampus_eve_room/requestState'), {
            requestedAt: Date.now(),
          }).catch(() => {});
        } else if (channel) {
          channel
            .send({
              type: 'broadcast',
              event: 'REQUEST_STATE',
              payload: { requestedAt: Date.now() },
            })
            .catch(() => {});
        } else if (bcRef.current) {
          try {
            bcRef.current.postMessage({ type: 'REQUEST_STATE' });
          } catch {
            // ignore
          }
        }
      };

      // Send once immediately
      sendRequest();

      if (stateRef.current.stateVersion > 0) return;

      const scheduleAttempt = (attemptIndex: number) => {
        const delayMs = SYNC_BACKOFF_DELAYS_MS[attemptIndex];
        backoffTimerRef.current = setTimeout(() => {
          backoffTimerRef.current = null;
          if (stateRef.current.stateVersion > 0) {
            setSyncStalled(false);
            return;
          }
          if (attemptIndex < SYNC_BACKOFF_DELAYS_MS.length - 1) {
            sendRequest();
            scheduleAttempt(attemptIndex + 1);
          } else {
            // Final 3rd retry (at 12s): send once more, then stop and surface manual Reconnect / Sync button
            sendRequest();
            backoffTimerRef.current = setTimeout(() => {
              backoffTimerRef.current = null;
              if (stateRef.current.stateVersion === 0) {
                setSyncStalled(true);
              }
            }, 3000);
          }
        }, delayMs);
      };

      scheduleAttempt(0);
    },
    [clearBackoffTimer]
  );

  const requestManualSync = useCallback(() => {
    startHydrationRequestWithBackoff(supaChannelRef.current);
  }, [startHydrationRequestWithBackoff]);

  const requestManualSyncRef = useRef(requestManualSync);
  requestManualSyncRef.current = requestManualSync;

  // On /play mount & reconnect (visibility/online), clear any stale cached roundId and request fresh STATE_SYNC
  useEffect(() => {
    if (clientRole === 'HOST' || typeof window === 'undefined') return;
    try {
      localStorage.removeItem('krampus_cached_round_id');
      sessionStorage.removeItem('krampus_cached_round_id');
    } catch {
      // ignore
    }
    requestManualSyncRef.current();
    const onReconnect = () => {
      if (document.visibilityState === 'visible') {
        requestManualSyncRef.current();
      }
    };
    window.addEventListener('online', onReconnect);
    document.addEventListener('visibilitychange', onReconnect);
    return () => {
      window.removeEventListener('online', onReconnect);
      document.removeEventListener('visibilitychange', onReconnect);
    };
  }, [clientRole]);

  // 3. Setup Firebase Realtime Database OR Supabase Realtime Broadcast (Host-Authoritative Single Source of Truth)
  useEffect(() => {
    const cleanUrl = (supabaseConfig.url || '').trim();
    const isFirebase = isFirebaseDatabaseUrl(cleanUrl);

    if (!supabaseConfig.enabled || !cleanUrl || (!isFirebase && !supabaseConfig.anonKey)) {
      supaChannelRef.current = null;
      firebaseDbRef.current = null;
      return;
    }

    let unmounted = false;

    // 3A. FIREBASE REALTIME DATABASE TRANSPORT (Primary — 10 GB/mo free quota + instant snapshot hydration)
    if (isFirebase) {
      let app: FirebaseApp | null = null;
      let pruneReceiptsTimer: ReturnType<typeof setInterval> | null = null;
      try {
        const uniqueAppName = `krampus-${++firebaseAppSeq}-${Math.random().toString(36).slice(2, 7)}`;
        app = initializeApp(
          {
            databaseURL: cleanUrl.replace(/\/$/, ''),
            ...(supabaseConfig.anonKey ? { apiKey: supabaseConfig.anonKey.trim() } : {}),
          },
          uniqueAppName
        );
        const db = getDatabase(app);
        firebaseDbRef.current = db;
        setConnectionMode('FIREBASE_CLOUD');
        setIsConnected(true);

        const serverOffsetRef = ref(db, '.info/serverTimeOffset');
        const serverTimeOffsetRef = { current: 0 };
        let serverOffsetReady = false;
        let hostAttachedServerTime = 0;
        const getRtdbServerNow = () => Date.now() + serverTimeOffsetRef.current;

        const stateSyncRef = ref(db, 'rooms/krampus_eve_room/stateSync');
        const rosterRef = ref(db, 'rooms/krampus_eve_room/roster');
        const requestStateRef = ref(db, 'rooms/krampus_eve_room/requestState');
        const playerActionsRef = ref(db, 'rooms/krampus_eve_room/playerActions');
        const acksRef = ref(db, 'rooms/krampus_eve_room/acks');
        const rejectionsRef = ref(db, 'rooms/krampus_eve_room/rejections');
        const cloudSwitchRef = ref(db, 'rooms/krampus_eve_room/activeCloudConfig');

        const pruneOldReceipts = () => {
          if (unmounted || !canWriteCloudRef.current || !serverOffsetReady) return;
          const nowServer = getRtdbServerNow();
          const pruneNode = (nodeRef: ReturnType<typeof ref>) => {
            onValue(
              nodeRef,
              (snap) => {
                if (unmounted || !snap.exists()) return;
                const entries = snap.val() as Record<
                  string,
                  { serverTs?: number; timestamp?: number } | null
                >;
                if (!entries || typeof entries !== 'object') return;
                for (const [key, entry] of Object.entries(entries)) {
                  if (!entry) continue;
                  const entryServerTs = typeof entry.serverTs === 'number' ? entry.serverTs : 0;
                  const isExpired =
                    entryServerTs > 0
                      ? nowServer - entryServerTs > 30000
                      : typeof entry.timestamp === 'number' &&
                        Date.now() - entry.timestamp > 30000;
                  if (isExpired) {
                    remove(ref(db, `${nodeRef.key ? `rooms/krampus_eve_room/${nodeRef.key}` : ''}/${key}`)).catch(
                      () => {}
                    );
                  }
                }
              },
              { onlyOnce: true }
            );
          };
          pruneNode(acksRef);
          pruneNode(rejectionsRef);
        };

        onValue(serverOffsetRef, (snap) => {
          if (unmounted) return;
          const offset = Number(snap.val() ?? 0);
          serverTimeOffsetRef.current = offset;
          rtdbServerTimeOffsetRef.current = offset;
          rtdbServerOffsetReadyRef.current = true;
          if (!serverOffsetReady) {
            serverOffsetReady = true;
            hostAttachedServerTime = getRtdbServerNow();
            if (clientRoleRef.current === 'HOST') {
              pruneOldReceipts();
            }
          }
        });

        const flushFirebaseHostSync = () => {
          if (unmounted || clientRoleRef.current !== 'HOST' || !canWriteCloudRef.current) return;
          lastRequestStateReplyAtRef.current = Date.now();
          const payload = buildCompactSyncPayload(stateRef.current);
          set(stateSyncRef, {
            stateJson: JSON.stringify(payload.state),
            serverNow: payload.serverNow,
            stateVersion: payload.stateVersion,
            updatedAt: payload.updatedAt,
          }).catch(() => {});
          broadcastRosterSync(stateRef.current);
        };

        const sendThrottledFirebaseHostSync = () => {
          if (clientRoleRef.current !== 'HOST' || unmounted) return;
          const now = Date.now();
          const elapsed = now - lastRequestStateReplyAtRef.current;

          if (elapsed >= HOST_REQUEST_STATE_THROTTLE_MS) {
            if (requestStateTrailingTimerRef.current) {
              clearTimeout(requestStateTrailingTimerRef.current);
              requestStateTrailingTimerRef.current = null;
            }
            flushFirebaseHostSync();
          } else if (!requestStateTrailingTimerRef.current) {
            const waitMs = HOST_REQUEST_STATE_THROTTLE_MS - elapsed;
            requestStateTrailingTimerRef.current = setTimeout(() => {
              requestStateTrailingTimerRef.current = null;
              flushFirebaseHostSync();
            }, waitMs);
          }
        };

        const startHostDuties = () => {
          // Actions sent to the previous Host while it was live are not ours to replay
          hostAttachedServerTime = getRtdbServerNow();
          pruneReceiptsTimer = setInterval(pruneOldReceipts, 30000);
          pruneOldReceipts();

          // Ensure Host stateVersion strictly exceeds any prior stateVersion stored in Firebase
          onValue(
            stateSyncRef,
            (snap) => {
              if (unmounted) return;
              const remote = snap.val();
              const remoteVer = Number(remote?.stateVersion || 0);
              if (remoteVer >= (stateRef.current.stateVersion || 0)) {
                const bumped: KrampusGameState = {
                  ...stateRef.current,
                  version: remoteVer + 1,
                  stateVersion: remoteVer + 1,
                  updatedAt: Date.now(),
                  serverTimestamp: Date.now(),
                };
                stateRef.current = bumped;
                setState(bumped);
              }
              flushFirebaseHostSync();
            },
            { onlyOnce: true }
          );
          onValue(requestStateRef, (snap) => {
            if (unmounted || !snap.exists()) return;
            sendThrottledFirebaseHostSync();
          });
          onChildAdded(playerActionsRef, (snap) => {
            if (unmounted) return;
            const rawVal = snap.val();
            let ev: PlayerActionEvent | null = null;
            if (rawVal?.eventJson && typeof rawVal.eventJson === 'string') {
              try {
                ev = JSON.parse(rawVal.eventJson) as PlayerActionEvent;
              } catch {
                ev = null;
              }
            } else if (rawVal?.teamId && rawVal?.type) {
              ev = rawVal as PlayerActionEvent;
            }
            const entryTs = Number(rawVal?.serverTs || rawVal?.timestamp || ev?.clientTimestamp || 0);
            const nowServer = getRtdbServerNow();
            const isStaleQueued = serverOffsetReady
              ? entryTs > 0 && entryTs < hostAttachedServerTime - 5000
              : entryTs === 0;
            const isStaleHeartbeat =
              serverOffsetReady &&
              ev?.type === 'PLAYER_HEARTBEAT' &&
              entryTs > 0 &&
              nowServer - entryTs > 15000;
            if (ev && ev.teamId && ev.type && !isStaleQueued && !isStaleHeartbeat) {
              handleIncomingPlayerActionRef.current(ev);
            }
            remove(snap.ref).catch(() => {});
          });
        };

        const stopHostDuties = () => {
          if (pruneReceiptsTimer) {
            clearInterval(pruneReceiptsTimer);
            pruneReceiptsTimer = null;
          }
          off(stateSyncRef);
          off(requestStateRef);
          off(playerActionsRef);
        };

        if (clientRoleRef.current === 'HOST') {
          if (hostAuthorized) {
            setHostLeaseStatus('CHECKING');
            hostLeaseRef.current = createHostLease(
              db,
              getHostInstanceId(),
              getRtdbServerNow,
              (status) => {
                canWriteCloudRef.current = status === 'HELD';
                setHostLeaseStatus(status);
                if (status === 'HELD') startHostDuties();
                else stopHostDuties();
              }
            );
          }
        } else {
          onValue(stateSyncRef, (snap) => {
            if (unmounted) return;
            const payload = snap.val();
            if (!payload) return;
            let incomingState = payload.state;
            if (typeof payload.stateJson === 'string') {
              try {
                incomingState = JSON.parse(payload.stateJson);
              } catch {
                incomingState = null;
              }
            }
            if (incomingState) {
              applyIncomingStateRef.current(incomingState, payload.serverNow);
            }
          });
          onValue(rosterRef, (snap) => {
            if (unmounted) return;
            const payload = snap.val() as { rosterVersion?: number; teamsJson?: string } | null;
            if (!payload || typeof payload.teamsJson !== 'string') return;
            try {
              const parsedTeams = JSON.parse(payload.teamsJson);
              applyIncomingRosterSync(Number(payload.rosterVersion || 1), parsedTeams);
            } catch {
              // ignore malformed roster json
            }
          });
          const handleAckSnap = (snap: { val: () => { actionId?: string } | null; ref: ReturnType<typeof ref> }) => {
            if (unmounted) return;
            const ack = snap.val();
            if (ack?.actionId) {
              const hadPending = Boolean(pendingActionsRef.current[ack.actionId]);
              if (hadPending) {
                clearPendingAction(ack.actionId);
                setActionSyncError(null);
                remove(snap.ref).catch(() => {});
              }
            }
          };
          onChildAdded(acksRef, handleAckSnap);
          onChildChanged(acksRef, handleAckSnap);

          const handleRejSnap = (snap: { val: () => { actionId?: string; teamId?: TeamId; reason?: string } | null; ref: ReturnType<typeof ref> }) => {
            if (unmounted) return;
            const rej = snap.val();
            if (rej?.actionId) {
              const hadPending = Boolean(pendingActionsRef.current[rej.actionId]);
              handleActionRejectedRef.current(rej);
              if (hadPending) {
                remove(snap.ref).catch(() => {});
              }
            }
          };
          onChildAdded(rejectionsRef, handleRejSnap);
          onChildChanged(rejectionsRef, handleRejSnap);

          onValue(cloudSwitchRef, (snap) => {
            if (unmounted || clientRoleRef.current === 'HOST') return;
            const remoteCfg = snap.val() as (SupabaseConfig & { updatedAt?: number }) | null;
            if (
              remoteCfg &&
              typeof remoteCfg.url === 'string' &&
              remoteCfg.url.trim().length > 0 &&
              (remoteCfg.url !== supabaseConfig.url ||
                remoteCfg.anonKey !== supabaseConfig.anonKey ||
                remoteCfg.enabled !== supabaseConfig.enabled)
            ) {
              const nextCfg: SupabaseConfig = {
                url: remoteCfg.url,
                anonKey: remoteCfg.anonKey || '',
                enabled: Boolean(remoteCfg.enabled),
              };
              setSupabaseConfig(nextCfg);
              try {
                localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(nextCfg));
              } catch {
                // ignore
              }
            }
          });
          startHydrationRequestWithBackoff(null);
        }

        return () => {
          unmounted = true;
          rtdbServerOffsetReadyRef.current = false;
          hostLeaseRef.current?.dispose();
          hostLeaseRef.current = null;
          canWriteCloudRef.current = false;
          setHostLeaseStatus('INACTIVE');
          clearBackoffTimer();
          if (pruneReceiptsTimer) {
            clearInterval(pruneReceiptsTimer);
            pruneReceiptsTimer = null;
          }
          if (requestStateTrailingTimerRef.current) {
            clearTimeout(requestStateTrailingTimerRef.current);
            requestStateTrailingTimerRef.current = null;
          }
          off(serverOffsetRef);
          off(stateSyncRef);
          off(rosterRef);
          off(requestStateRef);
          off(playerActionsRef);
          off(acksRef);
          off(rejectionsRef);
          off(cloudSwitchRef);
          firebaseDbRef.current = null;
          if (app) {
            deleteApp(app).catch(() => {});
          }
        };
      } catch {
        if (pruneReceiptsTimer) {
          clearInterval(pruneReceiptsTimer);
          pruneReceiptsTimer = null;
        }
        firebaseDbRef.current = null;
        if (app) {
          deleteApp(app).catch(() => {});
        }
        return;
      }
    }

    // 3B. SUPABASE REALTIME BROADCAST FALLBACK
    try {
      const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey);
      const channel = supabase.channel('krampus_eve_room', {
        config: { broadcast: { self: false } },
      });

      const sendThrottledHostSync = () => {
        if (clientRoleRef.current !== 'HOST' || unmounted) return;
        const now = Date.now();
        const elapsed = now - lastRequestStateReplyAtRef.current;

        const flushSync = () => {
          if (unmounted || clientRoleRef.current !== 'HOST') return;
          lastRequestStateReplyAtRef.current = Date.now();
          const payload = buildCompactSyncPayload(stateRef.current);
          channel
            .send({
              type: 'broadcast',
              event: 'STATE_SYNC',
              payload,
            })
            .catch(() => {});
        };

        if (elapsed >= HOST_REQUEST_STATE_THROTTLE_MS) {
          if (requestStateTrailingTimerRef.current) {
            clearTimeout(requestStateTrailingTimerRef.current);
            requestStateTrailingTimerRef.current = null;
          }
          flushSync();
        } else if (!requestStateTrailingTimerRef.current) {
          const waitMs = HOST_REQUEST_STATE_THROTTLE_MS - elapsed;
          requestStateTrailingTimerRef.current = setTimeout(() => {
            requestStateTrailingTimerRef.current = null;
            flushSync();
          }, waitMs);
        }
      };

      channel
        .on('broadcast', { event: 'STATE_SYNC' }, ({ payload }) => {
          if (payload?.state) {
            applyIncomingStateRef.current(payload.state, payload.serverNow);
          }
        })
        .on('broadcast', { event: 'REQUEST_STATE' }, () => {
          sendThrottledHostSync();
        })
        .on('broadcast', { event: 'PLAYER_ACTION' }, ({ payload }) => {
          if (clientRoleRef.current !== 'HOST' || !payload) return;
          handleIncomingPlayerActionRef.current(payload as PlayerActionEvent);
        })
        .on('broadcast', { event: 'TEAM_ACTION' }, ({ payload }) => {
          if (clientRoleRef.current !== 'HOST' || !payload) return;
          const legacyEvent: PlayerActionEvent = {
            type: payload.action as PlayerActionType,
            teamId: payload.teamId as TeamId,
            payload: (payload.data || payload.payload || {}) as Record<string, unknown>,
            clientTimestamp: Number(payload.clientNow || Date.now()),
            actionId: String(
              payload.actionId || `${payload.teamId}-${payload.action}-${Date.now()}`
            ),
          };
          handleIncomingPlayerActionRef.current(legacyEvent);
        })
        .on('broadcast', { event: 'ACTION_ACK' }, ({ payload }) => {
          if (clientRoleRef.current === 'HOST') return;
          if (payload?.actionId) {
            clearPendingAction(payload.actionId);
            setActionSyncError(null);
          }
        })
        .on('broadcast', { event: 'ACTION_REJECTED' }, ({ payload }) => {
          if (clientRoleRef.current === 'HOST') return;
          handleActionRejectedRef.current(payload);
        })
        .on('broadcast', { event: 'CLOUD_CONFIG_SWITCH' }, ({ payload }) => {
          if (clientRoleRef.current === 'HOST' || !payload?.url) return;
          const nextCfg: SupabaseConfig = {
            url: String(payload.url),
            anonKey: String(payload.anonKey || ''),
            enabled: Boolean(payload.enabled),
          };
          setSupabaseConfig(nextCfg);
          try {
            localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(nextCfg));
          } catch {
            // ignore
          }
        })
        .subscribe((status) => {
          if (unmounted) return;
          if (status === 'SUBSCRIBED') {
            setConnectionMode('SUPABASE_CLOUD');
            setIsConnected(true);

            if (clientRoleRef.current === 'HOST') {
              lastRequestStateReplyAtRef.current = Date.now();
              const payload = buildCompactSyncPayload(stateRef.current);
              channel
                .send({
                  type: 'broadcast',
                  event: 'STATE_SYNC',
                  payload,
                })
                .catch(() => {});
            } else {
              startHydrationRequestWithBackoff(channel);
            }
          }
        });

      supaChannelRef.current = channel;
      return () => {
        unmounted = true;
        clearBackoffTimer();
        if (requestStateTrailingTimerRef.current) {
          clearTimeout(requestStateTrailingTimerRef.current);
          requestStateTrailingTimerRef.current = null;
        }
        supabase.removeChannel(channel);
        supaChannelRef.current = null;
      };
    } catch {
      // ignore invalid supabase url
    }
  }, [
    clientRole,
    hostAuthorized,
    supabaseConfig.enabled,
    supabaseConfig.url,
    supabaseConfig.anonKey,
    buildCompactSyncPayload,
    clearBackoffTimer,
    startHydrationRequestWithBackoff,
  ]);

  const saveSupabaseConfig = useCallback((cfg: SupabaseConfig) => {
    // Bump stateVersion on Host when switching DB so the newly connected DB immediately wins version gate
    if (clientRoleRef.current === 'HOST') {
      const prev = stateRef.current;
      const nextVersion = Math.max(prev.stateVersion || 0, prev.version || 0) + 100;
      const now = Date.now();
      const bumped: KrampusGameState = {
        ...prev,
        version: nextVersion,
        stateVersion: nextVersion,
        updatedAt: now,
        serverTimestamp: now,
      };
      stateRef.current = bumped;
      setState(bumped);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(bumped));
      } catch {
        // ignore
      }

      // Notify all connected screens (/display & /play) across BroadcastChannel, Firebase, and Supabase
      // to switch to the new DB seamlessly without manual setup
      if (bcRef.current) {
        try {
          bcRef.current.postMessage({ type: 'CLOUD_CONFIG_SWITCH', config: cfg });
        } catch {
          // ignore
        }
      }
      if (firebaseDbRef.current) {
        set(ref(firebaseDbRef.current, 'rooms/krampus_eve_room/activeCloudConfig'), {
          url: cfg.url,
          anonKey: cfg.anonKey,
          enabled: cfg.enabled,
          updatedAt: now,
        }).catch(() => {});
      }
      if (supaChannelRef.current) {
        supaChannelRef.current
          .send({
            type: 'broadcast',
            event: 'CLOUD_CONFIG_SWITCH',
            payload: cfg,
          })
          .catch(() => {});
      }
      // Also update the beacon on the default Firebase RTDB via REST PUT so late-joining devices know which DB is active
      if (FIREBASE_DEFAULT_PRESET.url) {
        fetch(
          `${FIREBASE_DEFAULT_PRESET.url.replace(/\/$/, '')}/rooms/krampus_eve_room/activeCloudConfig.json`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              url: cfg.url,
              anonKey: cfg.anonKey,
              enabled: cfg.enabled,
              updatedAt: now,
            }),
          }
        ).catch(() => {});
      }
    }

    setSupabaseConfig(cfg);
    try {
      localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(cfg));
    } catch {
      // ignore
    }
  }, []);

  // ==============================================================
  // TEAM CONTROLLER ACTIONS (Host-Authoritative Lightweight Events + 2s Retry)
  // ==============================================================

  const registerTeam = useCallback(
    (
      teamId: TeamId,
      name: string,
      icon?: string,
      motto?: string,
      roster?: string[],
      members?: TeamMember[]
    ) => {
      dispatchPlayerAction('REGISTER_TEAM', teamId, {
        name: name.trim(),
        icon,
        motto,
        roster,
        members,
      });
    },
    [dispatchPlayerAction]
  );

  const submitTeamAnswer = useCallback(
    (
      teamId: TeamId,
      value: string | number,
      secondaryValue?: string,
      options?: { force?: boolean }
    ) => {
      if (!options?.force && stateRef.current.round.status !== 'ACTIVE') return;
      dispatchPlayerAction('SUBMIT_ANSWER', teamId, {
        value,
        secondaryValue,
        force: Boolean(options?.force),
      });
    },
    [dispatchPlayerAction]
  );

  const clearTeamSubmission = useCallback(
    (teamId: TeamId) => {
      commitState((prev) => {
        const nextSubs = { ...prev.submissions };
        delete nextSubs[teamId];
        const nextBuzzer = (prev.buzzerQueue || [])
          .filter((b) => b.teamId !== teamId)
          .map((b, idx) => ({ ...b, rank: idx + 1 }));
        const nextClaims = prev.round.chronoFastFingerClaims
          ? { ...prev.round.chronoFastFingerClaims }
          : undefined;
        if (nextClaims) {
          for (const [y, owner] of Object.entries(nextClaims)) {
            if (owner === teamId) delete nextClaims[y];
          }
        }
        const nextTraps = prev.round.chronoTrapsPlaced
          ? { ...prev.round.chronoTrapsPlaced }
          : undefined;
        if (nextTraps && nextTraps[teamId]) {
          delete nextTraps[teamId];
        }
        return {
          ...prev,
          submissions: nextSubs,
          buzzerQueue: nextBuzzer,
          round: {
            ...prev.round,
            ...(nextClaims ? { chronoFastFingerClaims: nextClaims } : {}),
            ...(nextTraps ? { chronoTrapsPlaced: nextTraps } : {}),
          },
        };
      });
    },
    [commitState]
  );

  const knockMansionDoor = useCallback(
    (teamId: TeamId) => dispatchPlayerAction('KNOCK_MANSION_DOOR', teamId),
    [dispatchPlayerAction]
  );

  const pressTeamBuzzer = useCallback(
    (teamId: TeamId) => {
      const isHostCall = clientRoleRef.current === 'HOST';
      if (!isHostCall && stateRef.current.round.status !== 'ACTIVE') return;
      if (stateRef.current.buzzerQueue.some((b) => b.teamId === teamId)) return;
      dispatchPlayerAction('PRESS_BUZZER', teamId, { force: isHostCall });
    },
    [dispatchPlayerAction]
  );

  // ==============================================================
  // GM ROUND CONTROL ACTIONS
  // ==============================================================

  const loadPreset = useCallback(
    (preset: QuestionPreset) => {
      commitState((prev) => {
        const round = createRoundFromPreset(preset);
        if (round.gameStage === 'TIMEJINX' && round.chronoSubRound === 'CHRONO_SUB2_TRAP') {
          const rankings = computeChronoRankings(prev.teams);
          round.chronoQuotas = rankings.quotas;
          round.chronoShields = rankings.shields;
          round.chronoPhase = 'TRAP_PLACEMENT';
        }
        const phaseChanged =
          prev.round.gameStage !== round.gameStage ||
          (round.gameStage === 'POLL_MINE' &&
            prev.round.eightDoorsSubRound !== round.eightDoorsSubRound) ||
          (round.gameStage === 'TIMEJINX' &&
            prev.round.chronoSubRound !== round.chronoSubRound);
        round.status = 'IDLE';
        round.timerStartedAt = null;
        round.timerEndAt = null;
        round.questionPreviewOpen = false;
        round.game23ChoicesRevealed = false;
        round.doorZoomPaused = false;
        round.briefingOpen = round.gameStage === 'TIMEJINX' ? phaseChanged : false;
        return {
          ...prev,
          isProfileLocked: prev.isProfileLocked || round.gameStage === 'POLL_MINE',
          storySlideIndex: null,
          showLeaderboardOverlay: false,
          round,
          submissions: {},
          buzzerQueue: [],
        };
      });
    },
    [commitState]
  );

  /**
   * Edits a question in the list. The big screen changes only if that question is on it and has not
   * been started, so the GM can prepare later questions while a gang is playing.
   */
  const updatePreset = useCallback(
    (id: string, patch: Partial<QuestionPreset>) => {
      commitState((prev) => {
        const preset = prev.presets.find((p) => p.id === id);
        if (!preset) return prev;
        const edited = normalizeEditedPreset({ ...preset, ...patch });
        if (edited.gameStage === 'POLL_MINE' && prev.gameMode !== 'demo') {
          saveCustomGame1Preset(edited);
        }
        return {
          ...prev,
          presets: prev.presets.map((p) => (p.id === id ? edited : p)),
          round: applyPresetEditToRound(prev.round, edited),
        };
      });
    },
    [commitState]
  );

  const launchFreestyle = useCallback(
    (params: {
      gameStage?: GameStage;
      inputMode: InputMode;
      modeDSubType?: ModeDSubType;
      choiceCount?: number;
      targetYear?: number;
      durationSeconds?: number;
      title?: string;
      questionText?: string;
    }) => {
      const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      const count = params.choiceCount || (params.gameStage === 'POLL_MINE' ? 8 : 4);
      const duration = params.durationSeconds || 30;

      // Sync GameStage automatically based on inputMode / params
      const resolvedStage: GameStage =
        params.gameStage ??
        (params.inputMode === 'MODE_B_YEAR'
          ? 'TIMEJINX'
          : params.inputMode === 'MODE_C_BUZZER'
          ? 'QUIXORT'
          : params.inputMode === 'MODE_D_SECRET'
          ? params.modeDSubType === 'QUIXORT_BET'
            ? 'QUIXORT'
            : 'TRIVIA_MURDER'
          : count === 8
          ? 'POLL_MINE'
          : 'TRIVIA_MURDER');

      const modeTitles: Record<InputMode, string> = {
        MODE_A_CHOICE:
          resolvedStage === 'POLL_MINE'
            ? 'ด่านที่ 1: 8 ประตูวัดใจครามปุส (The 8 Doors of Krampus)'
            : `โหมด A: ปรนัย ${count} ตัวเลือก (A - ${letters[count - 1]})`,
        MODE_B_YEAR: 'ด่านที่ 2: กงล้อกาลเวลาของครามปุส (Timejinx)',
        MODE_C_BUZZER: 'ด่านที่ 3: ศึกกดกระดิ่งแย่งสิทธิ์ความเร็ว (Speed Buzzer)',
        MODE_D_SECRET:
          params.modeDSubType === 'COIN_WAGER'
            ? 'ด่านที่ 4: ประมูลส่วยลับครามปุส (Secret Coin Wager)'
            : params.modeDSubType === 'QUIXORT_BET'
            ? 'ด่านที่ 3: สายพานคัดแยกของเล่นผีสิง (แทงข้าง PASS / FAIL)'
            : params.modeDSubType === 'CURSED_CHALICE'
            ? 'ด่านที่ 4: กล่องของขวัญต้องสาป & มีดตัดนิ้ว'
            : 'ด่านที่ 4: เลือกเลขลับ 1-10 ไม่ซ้ำใคร (Lowest Unique Number)',
      };

      const choices: ChoiceOption[] =
        params.modeDSubType === 'CURSED_CHALICE'
          ? [
              { key: '1', label: 'หมายเลข 1', isCorrect: true },
              { key: '2', label: 'หมายเลข 2', isCorrect: false, isTrap: true },
              { key: '3', label: 'หมายเลข 3', isCorrect: true },
              { key: '4', label: 'หมายเลข 4', isCorrect: false, isTrap: true },
            ]
          : letters.slice(0, count).map((key, idx) => ({
              key,
              label: `ประตูตัวเลือก ${key}`,
              rank: idx + 1,
              isCorrect: idx < 3,
              isTrap: idx >= 3,
              isOpened: false,
            }));

      commitState((prev) => ({
        ...prev,
        showLeaderboardOverlay: false,
        submissions: {},
        buzzerQueue: [],
        round: {
          id: `free-${Date.now()}`,
          gameStage: resolvedStage,
          inputMode: params.inputMode,
          modeDSubType: params.modeDSubType || 'UNIQUE_NUMBER_1_10',
          eightDoorsSubRound: 'SUB1_SURVIVAL',
          auctionIteration: 1,
          subRound2LockedTeamId: null,
          auctionWinnerTeamId: null,
          auctionWinningBid: 0,
          lastOpenedDoorKey: null,
          title: params.title || modeTitles[params.inputMode],
          subtitle:
            resolvedStage === 'POLL_MINE'
              ? 'ด่านย่อยที่ 1: เปิดทางรอด — ค้นหาประตูอันดับ 1, 2 หรือ 3 (+300🪙 / พลาดเสีย -1🛡️)'
              : 'ส่งคำตอบผ่านสมาร์ตโฟนประจำแก๊งก่อนหมดเวลา!',
          questionText:
            params.questionText ||
            (params.inputMode === 'MODE_C_BUZZER'
              ? 'กดปุ่มกระดิ่งยักษ์ให้ไวที่สุดเมื่อเริ่มจับเวลา!'
              : 'ดูโจทย์จาก GM ใหญ่ และกดส่งคำตอบผ่านมือถือประจำแก๊ง!'),
          choiceCount: count,
          choices,
          correctChoices: resolvedStage === 'POLL_MINE' ? ['A', 'B', 'C'] : ['A'],
          trapChoices: [],
          targetYear: params.targetYear ?? 2020,
          yearPenaltyPerDiff: 20,
          yearFastestBonus: 200,
          activeTeamId: 'team1',
          quixortRule: 'เรียงลำดับให้ถูกต้องภายในเวลาที่กำหนด',
          quixortItems: [],
          uniqueRule: 'LOWEST',
          wagerMultiplier: 2,
          rewardCoins: resolvedStage === 'POLL_MINE' ? 300 : 200,
          penaltyCoins: 150,
          durationSeconds: duration,
          timerStartedAt: null,
          timerEndAt: null,
          timerRemainingMs: duration * 1000,
          status: 'IDLE',
          rewardsApplied: false,
          briefingOpen: false,
        },
      }));
    },
    [commitState]
  );

  const updateRoundConfig = useCallback(
    (patch: Partial<RoundConfig>) => {
      commitState((prev) => {
        const nextRound = { ...prev.round, ...patch };
        if (patch.choiceCount && patch.choiceCount !== prev.round.choiceCount) {
          const usedRanks = new Set(
            prev.round.choices
              .slice(0, patch.choiceCount)
              .map((c) => c.rank)
              .filter((r): r is number => typeof r === 'number' && r <= patch.choiceCount!)
          );
          const availableRanks: number[] = [];
          for (let r = 1; r <= patch.choiceCount; r++) {
            if (!usedRanks.has(r)) availableRanks.push(r);
          }

          let nextSafeMin = patch.safeRankMin ?? prev.round.safeRankMin;
          let nextSafeMax = patch.safeRankMax ?? prev.round.safeRankMax;
          if (
            prev.round.gameStage === 'POLL_MINE' &&
            patch.safeRankMin === undefined &&
            patch.safeRankMax === undefined
          ) {
            const suggested = getSuggestedSafeRange(patch.choiceCount, prev.round.eightDoorsSubRound);
            nextSafeMin = suggested.min;
            nextSafeMax = suggested.max;
          }
          nextRound.safeRankMin = nextSafeMin;
          nextRound.safeRankMax = nextSafeMax;

          nextRound.choices = DOOR_LABELS.slice(0, patch.choiceCount).map((key, idx) => {
            const existing = prev.round.choices.find((c) => c.key === key);
            if (existing) {
              const rank =
                existing.rank && existing.rank <= patch.choiceCount!
                  ? existing.rank
                  : availableRanks.shift() ?? idx + 1;
              const isSafe =
                nextSafeMin !== undefined && nextSafeMax !== undefined
                  ? rank >= nextSafeMin && rank <= nextSafeMax
                  : existing.isCorrect;
              return { ...existing, rank, isCorrect: isSafe, isTrap: !isSafe };
            }
            const rank = availableRanks.shift() ?? idx + 1;
            const isSafe =
              nextSafeMin !== undefined && nextSafeMax !== undefined
                ? rank >= nextSafeMin && rank <= nextSafeMax
                : idx < 3;
            return {
              key,
              label: `ตัวเลือก ${key}`,
              rank,
              isCorrect: isSafe,
              isTrap: !isSafe,
              isOpened: false,
            };
          });
        }
        return {
          ...prev,
          round: nextRound,
        };
      });
    },
    [commitState]
  );

  const updateChoiceOption = useCallback(
    (key: string, patch: Partial<ChoiceOption>) => {
      commitState((prev) => {
        const nextChoices = prev.round.choices.map((c) => (c.key === key ? { ...c, ...patch } : c));
        const correctChoices = nextChoices.filter((c) => c.isCorrect).map((c) => c.key);
        const trapChoices = nextChoices.filter((c) => c.isTrap).map((c) => c.key);
        return {
          ...prev,
          round: {
            ...prev.round,
            choices: nextChoices,
            correctChoices,
            trapChoices,
          },
        };
      });
    },
    [commitState]
  );

  const toggleDoorOpened = useCallback(
    (key: string) => {
      commitState((prev) => ({
        ...prev,
        round: {
          ...prev.round,
          choices: prev.round.choices.map((c) =>
            c.key === key ? { ...c, isOpened: !c.isOpened } : c
          ),
        },
      }));
    },
    [commitState]
  );

  const shuffleDoors = useCallback(() => {
    commitState((prev) => {
      const count = prev.round.choiceCount;
      const active = prev.round.choices.slice(0, count);
      const payloads = active.map((c) => ({
        label: c.label,
        rank: c.rank,
        votes: c.votes,
        isCorrect: c.isCorrect,
        isTrap: c.isTrap,
      }));
      for (let i = payloads.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [payloads[i], payloads[j]] = [payloads[j], payloads[i]];
      }
      const nextChoices = prev.round.choices.map((c, idx) =>
        idx < count
          ? {
              ...c,
              ...payloads[idx],
              isOpened: false,
            }
          : c
      );
      return {
        ...prev,
        round: {
          ...prev.round,
          choices: nextChoices,
          correctChoices: nextChoices.filter((c) => c.isCorrect).map((c) => c.key),
          trapChoices: nextChoices.filter((c) => c.isTrap).map((c) => c.key),
        },
      };
    });
  }, [commitState]);

  const bailoutNiceShield = useCallback(
    (teamId: TeamId) => {
      dispatchPlayerAction('BAILOUT_SHIELD', teamId, {});
    },
    [dispatchPlayerAction]
  );

  const submitSnakeDraftPick = useCallback(
    (teamId: TeamId, doorKey: string) => {
      dispatchPlayerAction('SNAKE_PICK', teamId, {
        doorKey,
        force: clientRoleRef.current === 'HOST',
      });
    },
    [dispatchPlayerAction]
  );

  const submitPollMinePick = useCallback(
    (teamId: TeamId, doorKey: string | null, isDouble = false) => {
      dispatchPlayerAction('POLL_MINE_PICK', teamId, { doorKey, isDouble });
    },
    [dispatchPlayerAction]
  );

  const betOnDoor = useCallback(
    (teamId: TeamId, bet: DoorBet) => dispatchPlayerAction('DOOR_BET', teamId, { bet }),
    [dispatchPlayerAction]
  );

  const castDoorCurse = useCallback(
    (teamId: TeamId, target: TeamId) => dispatchPlayerAction('DOOR_CURSE', teamId, { target }),
    [dispatchPlayerAction]
  );

  const setStairsRun = useCallback(
    (teamId: TeamId, isRunning: boolean) => dispatchPlayerAction('STAIRS_RUN', teamId, { isRunning }),
    [dispatchPlayerAction]
  );

  const setStairsBribe = useCallback(
    (teamId: TeamId, amount: number) => dispatchPlayerAction('STAIRS_BRIBE', teamId, { amount }),
    [dispatchPlayerAction]
  );

  const hauntOnStairs = useCallback(
    (teamId: TeamId, target: TeamId) => dispatchPlayerAction('STAIRS_HAUNT', teamId, { target }),
    [dispatchPlayerAction]
  );

  const pullOnStairs = useCallback(
    (teamId: TeamId, target: TeamId) => dispatchPlayerAction('STAIRS_PULL', teamId, { target }),
    [dispatchPlayerAction]
  );

  const setGame1TurnDuration = useCallback(
    (seconds: 20 | 25 | 30 | 60 | 90) => {
      commitState((prev) => ({
        ...prev,
        round: {
          ...prev.round,
          durationSeconds: seconds,
          ...(prev.round.status === 'IDLE' ? { timerRemainingMs: seconds * 1000 } : {}),
        },
      }));
    },
    [commitState]
  );

  const undoTeamSnakePick = useCallback(
    (teamId: TeamId) => {
      const now = getAuthoritativeNow();
      commitState((prev) => {
        const next = structuredClone(prev);
        const ok = undoLastTeamSnakePick(next, teamId, now);
        return ok ? next : prev;
      });
    },
    [commitState, getAuthoritativeNow]
  );

  const setGame1DoorRevealMode = useCallback(
    (mode: DoorRevealMode) => {
      // The mode can't change once a door has been picked in this question
      commitState((prev) =>
        prev.round.snakeDraftPicks?.length
          ? prev
          : { ...prev, round: { ...prev.round, doorRevealMode: mode } }
      );
    },
    [commitState]
  );

  const revealAllDoors = useCallback(() => {
    const now = getAuthoritativeNow();
    const previewClone = structuredClone(stateRef.current);
    const previewRes = revealAllGame1Doors(previewClone, now);
    commitState((prev) => {
      const next = structuredClone(prev);
      revealAllGame1Doors(next, now);
      return next;
    });
    return { summary: previewRes.summary };
  }, [commitState, getAuthoritativeNow]);

  const finishEightDoorsGame = useCallback(() => {
    pushHostCheckpoint('ก่อนจบเกม 1 (8 Doors)');
    commitState((prev) => finishMainGameToLobby(prev, 'POLL_MINE'));
  }, [commitState]);

  const switchChronoSubRound = useCallback(
    (
      subRound: ChronoSubRound,
      options?: { presetId?: string; phase?: Chrono22Phase }
    ) => {
      if (!acquireActionLock('host:switchChronoSubRound', 400)) return;
      commitState((prev) => {
        const subGroupPresets = getChronoPresetsForSubRound(prev.presets, subRound);
        const targetPreset =
          (options?.presetId ? prev.presets.find((p) => p.id === options.presetId) : undefined) ||
          subGroupPresets[0] ||
          prev.presets.find((p) => p.gameStage === 'TIMEJINX');

        const baseRound = targetPreset
          ? createRoundFromPreset(targetPreset)
          : {
              ...prev.round,
              gameStage: 'TIMEJINX' as GameStage,
              inputMode: 'MODE_B_YEAR' as InputMode,
              chronoSubRound: subRound,
            };

        const activeTeams = getActiveTeamIds(prev.teams);
        const alreadySpunInSession =
          prev.round.gameStage === 'TIMEJINX' &&
          prev.round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
          prev.round.chronoSpunWedges &&
          Object.keys(prev.round.chronoSpunWedges).length >= activeTeams.length;

        const isContinuingSub2 =
          subRound === 'CHRONO_SUB2_TRAP' &&
          alreadySpunInSession &&
          Boolean(options?.presetId);

        const phase: Chrono22Phase =
          options?.phase ??
          (subRound === 'CHRONO_SUB2_TRAP'
            ? isContinuingSub2
              ? getInitialContinuingSub2Phase(baseRound)
              : 'SPIN_WHEEL'
            : 'YEAR_GUESS');

        const duration =
          subRound === 'CHRONO_SUB3_FAST_FINGER'
            ? 30
            : subRound === 'CHRONO_SUB2_TRAP' &&
              (phase === 'TRAP_PLACEMENT' || phase === 'GAME2_2_TACTICAL_ALLOCATE')
            ? 60
            : baseRound.durationSeconds || 90;
        const shouldOpenBriefing =
          prev.round.gameStage !== 'TIMEJINX' ||
          prev.round.chronoSubRound !== subRound ||
          !options?.presetId;
        const shouldOpenSub2Demo =
          subRound === 'CHRONO_SUB2_TRAP' && phase === 'SPIN_WHEEL' && !isContinuingSub2;

        const now = getAuthoritativeNow();
        const isAutoActiveTrapPhase =
          isContinuingSub2 &&
          (phase === 'GAME2_2_TACTICAL_ALLOCATE' || phase === 'TRAP_PLACEMENT');

        // A new run of game 2 starts counting unanswered questions from zero
        const isNewRun =
          prev.round.gameStage !== 'TIMEJINX' &&
          subRound === 'CHRONO_SUB1_CLASSIC' &&
          (!targetPreset || targetPreset.id === subGroupPresets[0]?.id);
        const teams = structuredClone(prev.teams);
        if (isNewRun) TEAM_ORDER.forEach((tid) => delete teams[tid].noAnswers);

        const nextState: KrampusGameState = {
          ...prev,
          teams,
          showLeaderboardOverlay: false,
          submissions: {},
          buzzerQueue: [],
          round: {
            ...baseRound,
            gameStage: 'TIMEJINX',
            inputMode: 'MODE_B_YEAR',
            chronoSubRound: subRound,
            chronoPhase: phase,
            chronoTrapsPlaced: {},
            chronoQuotas: isContinuingSub2 ? prev.round.chronoQuotas ?? {} : {},
            chronoShieldInventory: isContinuingSub2 ? prev.round.chronoShieldInventory ?? {} : {},
            chronoShields: {},
            chronoShieldsActivated: {},
            chronoSpinOrder: isContinuingSub2 ? prev.round.chronoSpinOrder ?? activeTeams : activeTeams,
            chronoSpinIndex: isContinuingSub2 ? prev.round.chronoSpinIndex ?? activeTeams.length : 0,
            chronoSpunWedges: isContinuingSub2 ? prev.round.chronoSpunWedges ?? {} : {},
            chronoSpinStatus: isContinuingSub2 ? 'SETTLED' : 'IDLE',
            wheelActiveTeamId: null,
            wheelSpinUnlocked: false,
            chronoEventRevealedOnDisplay: false,
            chronoLastSpin: isContinuingSub2 ? prev.round.chronoLastSpin ?? null : null,
            chronoForcedGachaEffect: prev.round.chronoForcedGachaEffect ?? 'AUTO',
            chronoActiveEvent: null,
            chronoUsedEvents: isContinuingSub2 ? prev.round.chronoUsedEvents ?? [] : [],
            chronoUsedAnimations: isContinuingSub2 ? prev.round.chronoUsedAnimations ?? [] : [],
            chronoSpinSpeed: prev.round.chronoSpinSpeed ?? 'normal',
            chronoEventLogs: [],
            chronoTrueTraps: {},
            chronoKillFeed: [],
            chronoRawAttacks: [],
            chronoEventEffects: [],
            chronoTeamSummaries: {},
            chronoShowTacticalReveal: prev.round.chronoShowTacticalReveal ?? true,
            chronoFastFingerClaims: {},
            offlineChairAssignments: {},
            chairAssignments: {},
            offlineChairsAwarded: false,
            elfArmed: undefined,
            offlineChairsAwardedDelta: {},
            chairAbsent: undefined,
            noAnswerFines: undefined,
            isDemoOpen: false,
            questionPreviewOpen: false,
            game23ChoicesRevealed: false,
            chronoEventDrawnAt: undefined,
            chronoEventSpinStartedAt: null,
            durationSeconds: duration,
            timerStartedAt: isAutoActiveTrapPhase ? now : null,
            timerEndAt: isAutoActiveTrapPhase ? now + duration * 1000 : null,
            timerRemainingMs: duration * 1000,
            isTimerRunning: isAutoActiveTrapPhase,
            status: isAutoActiveTrapPhase ? 'ACTIVE' : 'IDLE',
            rewardsApplied: false,
            briefingOpen: shouldOpenBriefing,
          },
        };

        // Do NOT auto-spin/auto-draw Brutal Event on phase entry; Admin explicitly triggers drawChronoBrutalEvent()
        return nextState;
      });
    },
    [commitState]
  );

  const spinChronoWheel = useCallback(
    (teamId: TeamId, forcedWedgeIndex?: number) => {
      if (stateRef.current.round.isDemoOpen === true || stateRef.current.round.briefingOpen === true) {
        return;
      }
      const isDisplay = clientRoleRef.current === 'DISPLAY';
      const isAdmin = clientRoleRef.current === 'HOST';
      dispatchPlayerAction('SPIN_WHEEL', teamId, {
        forcedWedgeIndex,
        deferSettle: true,
        fromDisplay: isDisplay,
        force: isAdmin || isDisplay,
      });
    },
    [dispatchPlayerAction]
  );

  const unlockChronoWheelTeam = useCallback(
    (targetTeamId?: TeamId) => {
      commitState((prev) => {
        const next = structuredClone(prev);
        unlockChronoWheelTeamToState(next, targetTeamId);
        return next;
      });
    },
    [commitState]
  );

  const setChronoDemoOpen = useCallback(
    (open: boolean) => {
      commitState((prev) => ({
        ...prev,
        round: {
          ...prev.round,
          isDemoOpen: open,
          briefingOpen: open,
        },
      }));
    },
    [commitState]
  );

  const settleChronoWheelSpin = useCallback(() => {
    if (clientRoleRef.current === 'HOST') {
      commitState((prev) => {
        if (prev.round.chronoSpinStatus !== 'SPINNING') return prev;
        const next = structuredClone(prev);
        settleChronoWheelSpinToState(next);
        return next;
      });
      return;
    }
    const activeTurnTid = stateRef.current.round.chronoLastSpin?.teamId || 'team1';
    dispatchPlayerAction('SETTLE_WHEEL_SPIN', activeTurnTid, {
      fromDisplay: true,
    });
  }, [commitState, dispatchPlayerAction]);

  // Host auto-settles an in-flight SPINNING wheel after its animation duration elapses
  useEffect(() => {
    if (!isHost) return;
    if (state.round.chronoSpinStatus !== 'SPINNING' || !state.round.chronoLastSpin) return;
    const dur = (state.round.chronoLastSpin.durationMs || 10000) + 400;
    const timer = setTimeout(() => {
      settleChronoWheelSpin();
    }, dur);
    return () => clearTimeout(timer);
  }, [
    isHost,
    state.round.chronoSpinStatus,
    state.round.chronoLastSpin?.spinId,
    settleChronoWheelSpin,
  ]);

  // What the GM set ahead goes onto each question as it comes up. The GM can still change it live.
  const planMoment = getPlanMoment(state.round);
  useEffect(() => {
    if (!isHost) return;
    commitState(
      (prev) => {
        const patch = getPlannedRoundPatch(prev.round, getGmPlan());
        return patch ? { ...prev, round: { ...prev.round, ...patch } } : prev;
      },
      { skipUndo: true }
    );
  }, [isHost, planMoment, commitState]);

  // The link stays with the GM; the screens only learn which video belongs to the question that is up
  const plan = useSyncExternalStore(subscribeGmPlan, getGmPlan, getGmPlan);
  const plannedMusic = isHost ? getPlannedMusic(state, plan) : null;
  const music = plannedMusic ? `${plannedMusic.id}|${plannedMusic.start}` : '';
  const shownMusic = state.musicVideo ? `${state.musicVideo.id}|${state.musicVideo.start}` : '';
  useEffect(() => {
    if (!isHost || music === shownMusic) return;
    commitState((prev) => ({ ...prev, musicVideo: getPlannedMusic(prev, getGmPlan()) }), {
      skipUndo: true,
    });
  }, [isHost, music, shownMusic, commitState]);

  // Question edits outlive a reload and a reset
  useEffect(() => {
    if (isHost && stateRef.current.gameMode !== 'demo') saveLiveQuestionEdits(stateRef.current);
  }, [
    isHost,
    state.presets,
    state.toyFactoryDatasets,
    state.lastManPart1Questions,
    state.lastManPart2Questions,
  ]);

  const setChronoForcedGachaEffect = useCallback(
    (effect: ChronoGachaEffectId | 'AUTO' | null) => {
      commitState((prev) => ({
        ...prev,
        round: {
          ...prev.round,
          chronoForcedGachaEffect: effect ?? 'AUTO',
        },
      }));
    },
    [commitState]
  );

  /** Sets the event reel spinning until the Host stops it with `drawChronoBrutalEvent`. */
  const startChronoEventSpin = useCallback(() => {
    if (!acquireActionLock('host:chronoEventReel', 700)) return;
    commitState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        chronoPhase: 'GAME2_2_EVENT',
        chronoActiveEvent: null,
        chronoEventDrawnAt: undefined,
        chronoEventRevealedOnDisplay: false,
        chronoEventLogs: [],
        chronoEventSpinStartedAt: Date.now(),
        status: 'IDLE',
        timerStartedAt: null,
        timerEndAt: null,
        isTimerRunning: false,
      },
    }));
  }, [acquireActionLock, commitState]);

  const drawChronoBrutalEvent = useCallback(
    (forcedEventId?: ChronoBrutalEventId) => {
      if (!acquireActionLock('host:chronoEventReel', 700)) return;
      commitState((prev) => {
        const next = structuredClone(prev);
        const wasTacticalAllocate =
          next.round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
          next.round.chronoPhase === 'TRAP_PLACEMENT';
        if (!wasTacticalAllocate) {
          next.submissions = {};
        }
        next.round.chronoPhase = 'GAME2_2_EVENT';
        const evId =
          forcedEventId ??
          getPlannedEvent(next, getGmPlan()) ??
          drawUnusedBrutalEvent(next.round.chronoUsedEvents || [], Math.random(), next);
        applyBrutalPreTacticalEvent(next, evId);
        next.round.chronoEventDrawnAt = Date.now();
        next.round.chronoEventSettleMs = next.round.chronoEventSpinStartedAt
          ? CHRONO_EVENT_STOP_MS
          : CHRONO_EVENT_SPIN_MS;
        next.round.chronoEventSpinStartedAt = null;
        next.round.chronoEventRevealedOnDisplay = false;
        next.round.status = 'IDLE';
        next.round.timerStartedAt = null;
        next.round.timerEndAt = null;
        next.round.isTimerRunning = false;
        return next;
      });
    },
    [acquireActionLock, commitState]
  );

  // Zero-spoiler Event Reveal timer: unlock /play event info ONLY after /display finishes unveiling
  useEffect(() => {
    if (!isHost) return;
    if (
      state.round.chronoPhase !== 'GAME2_2_EVENT' ||
      !state.round.chronoActiveEvent ||
      state.round.chronoEventRevealedOnDisplay === true
    ) {
      return;
    }
    const timer = setTimeout(() => {
      commitState((prev) => {
        if (prev.round.chronoPhase !== 'GAME2_2_EVENT' || !prev.round.chronoActiveEvent) {
          return prev;
        }
        return {
          ...prev,
          round: {
            ...prev.round,
            chronoEventRevealedOnDisplay: true,
          },
        };
      });
    }, (state.round.chronoEventSettleMs ?? CHRONO_EVENT_SPIN_MS) + CHRONO_EVENT_EXPLAIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [
    isHost,
    state.round.chronoPhase,
    state.round.chronoActiveEvent,
    state.round.chronoEventDrawnAt,
    state.round.chronoEventSettleMs,
    state.round.chronoEventRevealedOnDisplay,
    commitState,
  ]);

  const openChronoPreTrapWarning = useCallback(() => {
    if (!acquireActionLock('host:chronoTrapTransition', 650)) return;
    commitState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        chronoSubRound: 'CHRONO_SUB2_TRAP',
        chronoPhase: 'PRE_TRAP_WARNING',
        status: 'IDLE',
        isTimerRunning: false,
        timerStartedAt: null,
        timerEndAt: null,
        timerRemainingMs: 25 * 1000,
        briefingOpen: false,
      },
    }));
  }, [acquireActionLock, commitState]);

  const startChronoTacticalAllocatePhase = useCallback(() => {
    if (!acquireActionLock('host:chronoTrapTransition', 650)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => ({
      ...prev,
      submissions: {},
      buzzerQueue: [],
      round: {
        ...prev.round,
        chronoSubRound: 'CHRONO_SUB2_TRAP',
        chronoPhase: 'GAME2_2_TACTICAL_ALLOCATE',
        chronoTrapsPlaced: {},
        chronoShields: {},
        chronoShieldsActivated: {},
        chronoTrueTraps: {},
        chronoKillFeed: [],
        chronoRawAttacks: [],
        chronoEventEffects: [],
        chronoTeamSummaries: {},
        durationSeconds: 60,
        timerStartedAt: now,
        timerEndAt: now + 60 * 1000,
        timerRemainingMs: 60 * 1000,
        isTimerRunning: true,
        status: 'ACTIVE',
        rewardsApplied: false,
        briefingOpen: false,
      },
    }));
  }, [commitState, getAuthoritativeNow]);

  const revealChronoTacticalPhase = useCallback(() => {
    commitState((prev) => {
      const next = structuredClone(prev);
      resolveChronoTacticalPhase(next);
      if (next.round.chronoPhase === 'GAME2_2_TACTICAL_REVEAL') {
        next.round.status = 'LOCKED';
        next.round.timerStartedAt = null;
        next.round.timerEndAt = null;
        next.round.timerRemainingMs = 0;
      }
      return next;
    });
  }, [commitState]);

  const toggleChronoShowTacticalReveal = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        chronoShowTacticalReveal: prev.round.chronoShowTacticalReveal === false ? true : false,
      },
    }));
  }, [commitState]);

  const launchChronoTrapGuessPhase = useCallback(() => {
    commitState((prev) => {
      const next = structuredClone(prev);
      if (
        next.round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
        next.round.chronoPhase === 'TRAP_PLACEMENT'
      ) {
        resolveChronoTacticalPhase(next);
      }
      next.submissions = {};
      next.buzzerQueue = [];
      next.round = {
        ...next.round,
        chronoSubRound: 'CHRONO_SUB2_TRAP',
        chronoPhase: 'YEAR_GUESS',
        durationSeconds: 90,
        timerStartedAt: null,
        timerEndAt: null,
        timerRemainingMs: 90 * 1000,
        isTimerRunning: false,
        questionPreviewOpen: false,
        status: 'IDLE',
        rewardsApplied: false,
      };
      return next;
    });
  }, [commitState]);

  const placeChronoTraps = useCallback(
    (
      teamId: TeamId,
      allocations: Partial<Record<TeamId, number>>,
      shieldsToActivate?: number
    ) => {
      dispatchPlayerAction('PLACE_CHRONO_TRAPS', teamId, {
        allocations,
        shieldsToActivate,
        force: clientRoleRef.current === 'HOST',
      });
    },
    [dispatchPlayerAction]
  );

  const claimChronoYear = useCallback(
    (teamId: TeamId, year: number) => {
      dispatchPlayerAction('CLAIM_CHRONO_YEAR', teamId, {
        year,
        force: clientRoleRef.current === 'HOST',
      });
    },
    [dispatchPlayerAction]
  );

  const finishChronoGame = useCallback(() => {
    pushHostCheckpoint('ก่อนจบเกม 2 (Chrono Crush)');
    commitState((prev) =>
      cleanupGameSpecificResources(finishMainGameToLobby(prev, 'TIMEJINX'), 'LOBBY')
    );
  }, [commitState]);

  // ==============================================================
  // GAME 3: THE TOY FACTORY CHAOS ACTIONS
  // ==============================================================

  const startToyFactoryGame = useCallback(() => {
    commitState((prev) => {
      const active = getActiveTeamIds(prev.teams);
      const pairings = buildToyFactoryPairings(active);
      const durSec = prev.round.gameStage === 'QUIXORT' && prev.round.durationSeconds > 0
        ? prev.round.durationSeconds
        : 120;
      return {
        ...prev,
        submissions: {},
        buzzerQueue: [],
        showLeaderboardOverlay: false,
        round: {
          ...prev.round,
          id: `round-tf-${Date.now()}`,
          gameStage: 'QUIXORT',
          inputMode: 'MODE_D_SECRET',
          modeDSubType: 'QUIXORT_BET',
          title: getRoom3Label(1),
          subtitle: 'มีของขวัญ 6 กล่อง เลือกมากล่องหนึ่งสิ~',
          questionText: 'เลือกของขวัญมาหนึ่งกล่องสิ~',
          durationSeconds: durSec,
          timerStartedAt: null,
          timerEndAt: null,
          timerRemainingMs: durSec * 1000,
          status: 'IDLE',
          rewardsApplied: false,
          briefingOpen: false,
          toyFactory: {
            roundIndex: 1,
            pairings,
            usedDatasetIds: [],
            selectedDatasetId: null,
            categoryBoxIndex: null,
            categoryRevealEndsAt: null,
            phase: 'ROLE_ANNOUNCE',
            prepEndsAt: null,
            assignments: [],
            blackoutUsedByTeams: [],
            blackoutEndAt: null,
            lastBlackoutTeamId: null,
            revealSlots: [],
            mysterySpotlightActive: false,
          },
        },
      };
    });
  }, [commitState]);

  const advanceFromToyFactoryRoleAnnounce = useCallback(() => {
    if (!acquireActionLock('host:advanceFromToyFactoryRoleAnnounce', 400)) return;
    commitState((prev) => {
      const tf = prev.round.toyFactory;
      if (!tf || tf.phase !== 'ROLE_ANNOUNCE') return prev;
      return {
        ...prev,
        round: {
          ...prev.round,
          status: 'IDLE',
          briefingOpen: false,
          toyFactory: {
            ...tf,
            phase: 'TOPIC_SELECT',
          },
        },
      };
    });
  }, [commitState]);

  const selectToyFactoryDataset = useCallback(
    (teamId: TeamId, datasetId: string, boxIndex?: number) => {
      dispatchPlayerAction('SELECT_TOY_DATASET', teamId, {
        datasetId,
        boxIndex,
        force: clientRoleRef.current === 'HOST',
      });
    },
    [dispatchPlayerAction]
  );

  const toggleElfHelper = useCallback(
    (elf: ElfId) => commitState((prev) => applyElfHelper(prev, elf)),
    [commitState]
  );

  const startToyFactoryMemorize = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const next = structuredClone(prev);
      return startToyFactoryMemorizePhase(next, now, false) ? next : prev;
    });
  }, [commitState, getAuthoritativeNow]);

  const beginToyFactoryMemorizeTimer = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const next = structuredClone(prev);
      return startToyFactoryMemorizeTimer(next, now) ? next : prev;
    });
  }, [commitState, getAuthoritativeNow]);

  const startToyFactoryActionPhase = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const next = structuredClone(prev);
      return enterToyFactorySortingPhase(next, now, false) ? next : prev;
    });
  }, [commitState, getAuthoritativeNow]);

  const beginToyFactoryActionTimer = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const next = structuredClone(prev);
      return startToyFactorySortingTimer(next, now) ? next : prev;
    });
  }, [commitState, getAuthoritativeNow]);

  const triggerToyFactoryBlackout = useCallback(
    (saboteurTeamId: TeamId) => {
      dispatchPlayerAction('TOY_BLACKOUT', saboteurTeamId, {
        force: clientRoleRef.current === 'HOST',
      });
    },
    [dispatchPlayerAction]
  );

  // Host cuts the lights as Krampus when no saboteur team has done it in time
  const krampusBlackoutAt = isHost ? getKrampusBlackoutAt(state.round) : null;
  useEffect(() => {
    if (krampusBlackoutAt === null) return;
    const timer = setTimeout(() => {
      commitState((prev) => {
        const next = structuredClone(prev);
        return applyKrampusBlackout(next, getAuthoritativeNow()) ? next : prev;
      });
    }, Math.max(0, krampusBlackoutAt - getAuthoritativeNow()) + 50);
    return () => clearTimeout(timer);
  }, [krampusBlackoutAt, commitState, getAuthoritativeNow]);

  // Host lets Krampus change the ghost ladder while its clock runs
  const ladderMoveAt = isHost ? getNextLadderMove(state.round)?.atMs ?? null : null;
  useEffect(() => {
    if (ladderMoveAt === null) return;
    const timer = setTimeout(() => {
      commitState((prev) => {
        const next = structuredClone(prev);
        return applyLadderMove(next.round, getAuthoritativeNow()) ? next : prev;
      });
    }, Math.max(0, ladderMoveAt - getAuthoritativeNow()) + 50);
    return () => clearTimeout(timer);
  }, [ladderMoveAt, commitState, getAuthoritativeNow]);

  const submitToyFactorySaboteurSort = useCallback(
    (saboteurTeamId: TeamId, orderedItemIds: string[]) => {
      dispatchPlayerAction('TOY_SABOTEUR_SORT', saboteurTeamId, {
        orderedItemIds,
        force: clientRoleRef.current === 'HOST',
      });
    },
    [dispatchPlayerAction]
  );

  const enterToyFactoryRevealPhase = useCallback(() => {
    commitState((prev) => {
      const tf = prev.round.toyFactory;
      if (!tf) return prev;
      const datasets =
        prev.toyFactoryDatasets || getQuestionsForMode(prev.gameMode || 'live').toyFactoryDatasets;
      const ds = datasets.find((d) => d.id === tf.selectedDatasetId);
      const items = ds?.items || [];
      const assignMap = new Map(tf.assignments.map((a) => [a.itemId, a.memberName]));
      const slots = items.map((item, idx) => {
        const wildcard = isToyFactoryWildcard(item);
        return {
          index: idx,
          itemId: item.id,
          holderName: assignMap.get(item.id) || `สมาชิก #${idx + 1}`,
          label: item.label,
          realValue: item.realValue,
          isMystery: wildcard,
          isMysteryWildcard: wildcard,
          mysteryClue: item.mysteryClue,
          revealed: false,
        };
      });
      return {
        ...prev,
        round: {
          ...prev.round,
          status: 'LOCKED',
          timerStartedAt: null,
          timerEndAt: null,
          isTimerRunning: false,
          toyFactory: {
            ...tf,
            phase: 'REVEAL_JUDGE',
            blackoutEndAt: null,
            revealSlots: slots,
            mysterySpotlightActive: false,
          },
        },
      };
    });
  }, [commitState]);

  const judgeToyFactorySlot = useCallback(
    (slotIndex: number, verdict: 'CORRECT' | 'WRONG' | null) => {
      commitState((prev) => {
        const tf = prev.round.toyFactory;
        if (!tf) return prev;
        const nextSlots = tf.revealSlots.map((s) => {
          if (s.index !== slotIndex) return s;
          if (verdict === null) {
            return { ...s, revealed: false, verdict: undefined };
          }
          return { ...s, revealed: true, verdict };
        });
        return {
          ...prev,
          round: {
            ...prev.round,
            toyFactory: {
              ...tf,
              revealSlots: nextSlots,
              mysterySpotlightActive: false,
            },
          },
        };
      });
    },
    [commitState]
  );

  const revealAllToyFactorySlots = useCallback(() => {
    commitState((prev) => {
      const tf = prev.round.toyFactory;
      if (!tf) return prev;
      return {
        ...prev,
        round: {
          ...prev.round,
          toyFactory: {
            ...tf,
            revealSlots: revealRemainingToyFactorySlots(tf.revealSlots),
          },
        },
      };
    });
  }, [commitState]);

  const revealToyFactoryMystery = useCallback(
    (slotIndex: number) => {
      commitState((prev) => {
        const tf = prev.round.toyFactory;
        if (!tf) return prev;
        const nextSlots = tf.revealSlots.map((s) =>
          s.index === slotIndex ? { ...s, revealed: true } : s
        );
        return {
          ...prev,
          round: {
            ...prev.round,
            toyFactory: {
              ...tf,
              revealSlots: nextSlots,
              mysterySpotlightActive: true,
            },
          },
        };
      });
    },
    [commitState]
  );

  const finalizeToyFactoryRound = useCallback(() => {
    if (!acquireActionLock('host:finalizeToyFactoryRound', 500)) return;
    commitState((prev) => {
      const tf = prev.round.toyFactory;
      if (!tf || prev.round.rewardsApplied) return prev;
      const pair = tf.pairings[tf.roundIndex - 1];
      if (!pair) return prev;

      const prevBalances: Record<TeamId, number> = {
        team1: prev.teams.team1.coins,
        team2: prev.teams.team2.coins,
        team3: prev.teams.team3.coins,
        team4: prev.teams.team4.coins,
      };
      const next = structuredClone(prev);
      if (!applyToyFactoryFinalize(next)) return prev;

      const score = getToyFactoryRoundScore(tf.revealSlots, getToyFactoryElfHelp(prev, pair));
      const nameOf = (tid: TeamId) => next.teams[tid].name;
      let reason = `เกม 3 รอบ ${tf.roundIndex}: ${nameOf(pair.sortingTeamId)} เรียงถูก ${score.correctCount}/${tf.revealSlots.length} ช่อง +${score.sortingReward} ฿`;
      if (score.holdingReward > 0) {
        reason += ` • ${nameOf(pair.holdingTeamId)} +${score.holdingReward} ฿`;
      }
      if (score.isHoldingCursed) {
        reason += ` • ${nameOf(pair.holdingTeamId)} ติดคำสาป (-1 ❤️ เกม 4)`;
      }
      for (const [tid, sub] of Object.entries(tf.saboteurSubmissions || {})) {
        if (sub?.rewardCoins) {
          reason += ` • ${nameOf(tid as TeamId)} (แก๊งแกล้งเรียงถูกครบ) +${sub.rewardCoins} ฿`;
        }
      }

      for (const [tid, fine] of Object.entries(next.round.noAnswerFines ?? {})) {
        reason += ` • ${nameOf(tid as TeamId)} (แก๊งแกล้งไม่ส่งลำดับ) -${fine} ฿`;
      }

      const tx: CoinTransaction = {
        id: `tx-tf-${Date.now()}`,
        timestamp: Date.now(),
        teamId: 'ALL',
        delta: 0,
        reason,
        prevBalances,
      };

      return { ...next, transactions: [tx, ...prev.transactions.slice(0, 49)] };
    });
  }, [commitState]);

  const nextToyFactoryRound = useCallback(() => {
    if (!acquireActionLock('host:nextToyFactoryRound', 500)) return;
    commitState((prev) => {
      const tf = prev.round.toyFactory;
      if (!tf) return prev;
      if (tf.roundIndex >= tf.pairings.length) {
        return finishMainGameToLobby(prev, 'QUIXORT');
      }
      const nextIndex = tf.roundIndex + 1;
      const durSec = prev.round.durationSeconds || 120;
      return {
        ...prev,
        submissions: {},
        buzzerQueue: [],
        round: {
          ...prev.round,
          id: `round-tf-${Date.now()}`,
          title: getRoom3Label(nextIndex),
          subtitle: 'เลือกมาอีกกล่องสิ~',
          questionText: 'เลือกของขวัญมาอีกกล่องสิ~',
          timerStartedAt: null,
          timerEndAt: null,
          timerRemainingMs: durSec * 1000,
          status: 'IDLE',
          rewardsApplied: false,
          briefingOpen: false,
          toyFactory: createToyFactoryRound(tf, nextIndex),
        },
      };
    });
  }, [commitState]);

  const updateToyFactoryDataset = useCallback(
    (datasetId: string, patch: Partial<ToyFactoryDataset>) => {
      commitState((prev) => {
        const list =
          prev.toyFactoryDatasets ||
          getQuestionsForMode(prev.gameMode || 'live').toyFactoryDatasets;
        return {
          ...prev,
          toyFactoryDatasets: list.map((ds) =>
            ds.id === datasetId ? { ...ds, ...patch } : ds
          ),
        };
      });
    },
    [commitState]
  );

  const finishToyFactoryGame = useCallback(() => {
    pushHostCheckpoint('ก่อนจบเกม 3 (Toy Factory)');
    commitState((prev) => finishMainGameToLobby(prev, 'QUIXORT'));
  }, [commitState]);

  // Switch between Sub-Rounds 1, 2 (2.1 / 2.2), and 3 of "THE DOORS OF DOOM"
  // Spec: Each Sub-Round (1, 2, 3) uses a separate question and resets all 8-12 doors to unopened.
  const saveGame1PresetEdits = useCallback((): boolean => {
    let saved = false;
    commitState((prev) => {
      if (prev.round.gameStage !== 'POLL_MINE') return prev;
      const existingPreset =
        prev.presets.find((p) => p.id === prev.round.presetId) ||
        findDefaultGame1PresetForSubRound(
          prev.presets,
          prev.round.eightDoorsSubRound || 'SUB1_SURVIVAL'
        );
      const updatedPreset = buildSavedPresetFromRound(prev.round, existingPreset);
      if ((prev.gameMode || 'live') === 'live') {
        saveCustomGame1Preset(updatedPreset);
      }
      const hasPreset = prev.presets.some((p) => p.id === updatedPreset.id);
      const nextPresets = hasPreset
        ? prev.presets.map((p) => (p.id === updatedPreset.id ? updatedPreset : p))
        : [...prev.presets, updatedPreset];
      saved = true;
      return {
        ...prev,
        presets: nextPresets,
        round: {
          ...prev.round,
          presetId: updatedPreset.id,
          title: updatedPreset.title,
          subtitle: updatedPreset.subtitle || prev.round.subtitle,
          questionText: updatedPreset.questionText,
          choiceCount: updatedPreset.choiceCount ?? prev.round.choiceCount,
          choices: (updatedPreset.choices || []).map((c, idx) => ({
            ...c,
            isOpened: prev.round.choices[idx]?.isOpened ?? false,
          })),
          correctChoices: updatedPreset.correctChoices || [],
          trapChoices: updatedPreset.trapChoices || [],
        },
      };
    });
    return saved;
  }, [commitState]);

  const resetGame1PresetsToDefault = useCallback(() => {
    clearCustomGame1Presets();
    commitState((prev) => {
      const modeBank = getQuestionsForMode(prev.gameMode || 'live');
      const defaultG1 = modeBank.presets.filter((p) => p.gameStage === 'POLL_MINE');
      const nonG1 = prev.presets.filter((p) => p.gameStage !== 'POLL_MINE');
      const nextPresets = [...defaultG1, ...nonG1];
      let nextRound = prev.round;
      if (prev.round.gameStage === 'POLL_MINE') {
        const matched =
          findDefaultGame1PresetForSubRound(
            nextPresets,
            prev.round.eightDoorsSubRound || 'SUB1_SURVIVAL'
          ) || defaultG1[0];
        if (matched) {
          nextRound = createRoundFromPreset(matched);
        }
      }
      return {
        ...prev,
        presets: nextPresets,
        round: nextRound,
      };
    });
  }, [commitState]);

  const switchEightDoorsSubRound = useCallback(
    (
      subRound: EightDoorsSubRound,
      options?: { auctionIteration?: 1 | 2; revealRemaining2To4?: boolean; loadPresetQuestion?: boolean }
    ) => {
      if (!acquireActionLock('host:switchEightDoorsSubRound', 400)) return;
      commitState((prev) => {
        const iter = options?.auctionIteration ?? prev.round.auctionIteration ?? 1;
        const isFreshSubRound =
          subRound !== 'SUB2_DOOR_AND_BET' &&
          !(subRound === 'SUB2_AUCTION' && iter === 2) &&
          options?.loadPresetQuestion !== false;

        let baseRound = prev.round;
        if (isFreshSubRound) {
          const matchedPreset = findDefaultGame1PresetForSubRound(prev.presets, subRound);
          if (
            matchedPreset &&
            (prev.round.presetId !== matchedPreset.id || prev.round.gameStage !== 'POLL_MINE')
          ) {
            baseRound = createRoundFromPreset(matchedPreset);
          }
        }

        const choiceCount = baseRound.choiceCount || 12;
        const suggested =
          subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT'
            ? getPollMineTargetRange(subRound)
            : getSuggestedSafeRange(choiceCount, subRound);
        const safeMin = suggested.min;
        const safeMax = suggested.max;

        let nextChoices = baseRound.choices.map((c) => {
          const resetOpen = isFreshSubRound ? false : Boolean(c.isOpened);
          const isSafe = (c.rank ?? 99) >= safeMin && (c.rank ?? 99) <= safeMax;
          return {
            ...c,
            isOpened: resetOpen,
            isCorrect: isSafe,
            isTrap: !isSafe,
          };
        });

        if (options?.revealRemaining2To4) {
          nextChoices = nextChoices.map((c) =>
            (c.rank ?? 99) >= safeMin && (c.rank ?? 99) <= safeMax ? { ...c, isOpened: true } : c
          );
        }

        const subtitles: Record<EightDoorsSubRound, string> = {
          SUB1_SURVIVAL: `หา 5 อันดับแรกให้เจอ ได้บานละ 200 ฿ กับไฟ 1 ดวง เจอกับดักเสียไฟ 1 ดวง`,
          SUB2_SNAKE_DRAFT: `หาอันดับ 3 ถึง 7 ให้เจอ ได้บานละ 200 ฿ กับไฟ 1 ดวง เจอกับดักเสียไฟ 1 ดวง`,
          SUB2_AUCTION: `ด่านย่อยที่ 2 (รอบ 2.${iter} ประมูลชิงสิทธิ์): บิดเพิ่มทีละ 50 ฿ เพื่อเปิดประตูอันดับ ${safeMin}-${safeMax} (+700 ฿)`,
          SUB2_DOOR_AND_BET: `ด่านย่อยที่ 2 (รอบ 2.${iter} เลือกประตู & แทงข้าง)`,
          SUB3_POLARITY: `เปิดเรียงจากอันดับ 12 ห้ามข้าม เปิดถูกได้ 100 ฿ เปิดผิดเสียไฟ 1 ดวง`,
        };

        const duration =
          prev.round.durationSeconds === 20 ||
          prev.round.durationSeconds === 25 ||
          prev.round.durationSeconds === 30 ||
          prev.round.durationSeconds === 60 ||
          prev.round.durationSeconds === 90
            ? prev.round.durationSeconds
            : 90;
        const isEnteringGame1 = prev.round.gameStage !== 'POLL_MINE';
        const snakeOrder =
          subRound === 'SUB1_SURVIVAL'
            ? buildPollMineTurnOrder(prev.teams, 1)
            : subRound === 'SUB2_SNAKE_DRAFT'
            ? buildPollMineTurnOrder(prev.teams, 2)
            : subRound === 'SUB3_POLARITY'
            ? buildPollMineTurnOrder(prev.teams, 3)
            : [];

        // Initialize 2,000 Coins & 3 Torches when entering Game 1 from another stage
        const nextTeams = { ...prev.teams };
        if (isEnteringGame1) {
          TEAM_ORDER.forEach((tid) => {
            if (nextTeams[tid]) {
              nextTeams[tid] = withElfStart(prev, nextTeams[tid], POLL_MINE_START);
            }
          });
        }

        return {
          ...prev,
          teams: nextTeams,
          isProfileLocked: true,
          showLeaderboardOverlay: false,
          submissions: {},
          buzzerQueue: [],
          round: {
            ...baseRound,
            gameStage: 'POLL_MINE',
            inputMode: 'MODE_A_CHOICE',
            choiceCount,
            eightDoorsSubRound: subRound,
            auctionIteration: iter,
            safeRankMin: safeMin,
            safeRankMax: safeMax,
            snakeDraftOrder: snakeOrder,
            snakeDraftIndex: 0,
            snakeDraftPicks: [],
            pollMineTurnPhase: 'PICKING',
            pollMineActiveRevealDoorKey: null,
            pollMinePendingQuestionEnd: false,
            pollMineStartCoins: {
              team1: nextTeams.team1?.coins ?? 0,
              team2: nextTeams.team2?.coins ?? 0,
              team3: nextTeams.team3?.coins ?? 0,
              team4: nextTeams.team4?.coins ?? 0,
            },
            pollMineExpectedRank: subRound === 'SUB3_POLARITY' ? 12 : undefined,
            pollMineEliminatedTeams: subRound === 'SUB3_POLARITY' ? [] : undefined,
            pollMineTrapExhausted: false,
            doorBets: {},
            doorCurse: null,
            doorWhisper: null,
            doorDoublesUsed: isEnteringGame1 || subRound === 'SUB1_SURVIVAL' ? [] : prev.round.doorDoublesUsed,
            doorFalseLights: isEnteringGame1 || subRound === 'SUB1_SURVIVAL' ? [] : prev.round.doorFalseLights,
            pollMineWinnerTeamIds: null,
            pollMineLastFeedback: null,
            pollMineLastTurnOutcome: null,
            polarityChairs: {},
            offlineChairAssignments: {},
            chairAssignments: {},
            offlineChairsAwarded: false,
            elfArmed: undefined,
            offlineChairsAwardedDelta: {},
            chairAbsent: undefined,
            noAnswerFines: undefined,
            doorZoomPaused: false,
            questionPreviewOpen: false,
            doorRevealMode:
              subRound === 'SUB3_POLARITY' ? 'instant' : prev.round.doorRevealMode || 'instant',
            cowardFreePick: false,
            subRound2LockedTeamId:
              subRound === 'SUB1_SURVIVAL'
                ? null
                : iter === 1 && subRound === 'SUB2_AUCTION'
                ? null
                : prev.round.subRound2LockedTeamId,
            auctionWinnerTeamId:
              subRound === 'SUB2_DOOR_AND_BET' ? prev.round.auctionWinnerTeamId : null,
            auctionWinningBid:
              subRound === 'SUB2_DOOR_AND_BET' ? prev.round.auctionWinningBid : 0,
            lastOpenedDoorKey: null,
            subtitle: subtitles[subRound],
            choices: nextChoices,
            durationSeconds: duration,
            timerStartedAt: null,
            timerEndAt: null,
            timerRemainingMs: duration * 1000,
            status: 'IDLE',
            rewardsApplied: false,
            briefingOpen:
              isEnteringGame1 ||
              (subRound === 'SUB2_SNAKE_DRAFT' && prev.round.eightDoorsSubRound !== 'SUB2_SNAKE_DRAFT') ||
              (subRound === 'SUB3_POLARITY' && prev.round.eightDoorsSubRound !== 'SUB3_POLARITY'),
          },
        };
      });
    },
    [commitState]
  );

  // Resolve Phase 1 of Sub-Round 2 (Auction): find highest bidder, or apply Coward's Tax if 0 bids
  const resolveSubRound2Auction = useCallback(
    (overrideWinnerTeamId?: TeamId) => {
      if (!acquireActionLock('host:resolveSubRound2Auction', 500)) {
        return { winnerTeamId: null, winningBid: 0, message: '' };
      }
      let resultWinner: TeamId | null = null;
      let resultBid = 0;
      let resultMsg = '';
      const now = getAuthoritativeNow();

      commitState((prev) => {
        const lockedTid =
          prev.round.auctionIteration === 2 ? prev.round.subRound2LockedTeamId : null;

        let bestTeam: TeamId | null = overrideWinnerTeamId || null;
        let bestBid = 0;
        let bestTime = Infinity;

        if (bestTeam) {
          bestBid = Math.max(0, Number(prev.submissions[bestTeam]?.value) || 0);
        } else {
          for (const tid of TEAM_ORDER) {
            if (tid === lockedTid) continue;
            const sub = prev.submissions[tid];
            if (!sub) continue;
            const bid = Math.max(0, Number(sub.value) || 0);
            if (bid > bestBid || (bid > 0 && bid === bestBid && sub.submittedAt < bestTime)) {
              bestBid = bid;
              bestTime = sub.submittedAt;
              bestTeam = tid;
            }
          }
        }

        const prevBalances: Record<TeamId, number> = {
          team1: prev.teams.team1.coins,
          team2: prev.teams.team2.coins,
          team3: prev.teams.team3.coins,
          team4: prev.teams.team4.coins,
        };

        const nextTeams = structuredClone(prev.teams);
        const iter = prev.round.auctionIteration || 1;
        let isCowardTax = false;
        let tx: CoinTransaction | null = null;

        if (!bestTeam || (bestBid <= 0 && !overrideWinnerTeamId)) {
          // Coward's Tax: 0 ฿ total bids -> deduct -100 ฿ from all eligible teams, random 1 eligible team opens free (no reward)
          isCowardTax = true;
          const registered = TEAM_ORDER.filter((tid) => prev.teams[tid]?.isRegistered);
          const pool = registered.length >= 2 ? registered : [...TEAM_ORDER];
          const eligible = pool.filter((tid) => tid !== lockedTid);
          const targetPool = eligible.length > 0 ? eligible : TEAM_ORDER.filter((tid) => tid !== lockedTid);

          for (const tid of targetPool) {
            nextTeams[tid].coins -= 100;
          }
          bestTeam = targetPool[Math.floor(Math.random() * targetPool.length)] || 'team1';
          bestBid = 0;
          resultMsg = `⚠️ Coward's Tax! ไม่มีแก๊งใดประมูล (-100 ฿ ทุกแก๊งที่มีสิทธิ์) • สุ่มให้ ${nextTeams[bestTeam].name} เปิดประตูฟรี (ไม่ได้รางวัลเงิน)`;
          tx = {
            id: `tx-coward-${Date.now()}`,
            timestamp: Date.now(),
            teamId: 'ALL',
            delta: -100,
            reason: `Coward's Tax รอบ 2.${iter}: ไม่มีแก๊งใดประมูล (-100 ฿) • สุ่ม ${nextTeams[bestTeam].name} เปิดฟรี`,
            prevBalances,
          };
        } else {
          resultMsg = `${nextTeams[bestTeam].name} ชนะการประมูลด้วยยอด ${bestBid} ฿ (หักเงินทันที & ได้สิทธิ์เลือกประตู!)`;
          if (bestBid > 0) {
            nextTeams[bestTeam].coins -= bestBid;
            tx = {
              id: `tx-auction-${Date.now()}`,
              timestamp: Date.now(),
              teamId: bestTeam,
              delta: -bestBid,
              reason: `ชนะประมูลด่านย่อยที่ 2.${iter} (-${bestBid} ฿)`,
              prevBalances,
            };
          }
        }

        resultWinner = bestTeam;
        resultBid = bestBid;

        return {
          ...prev,
          teams: nextTeams,
          submissions: {},
          transactions: tx ? [tx, ...prev.transactions.slice(0, 49)] : prev.transactions,
          round: {
            ...prev.round,
            eightDoorsSubRound: 'SUB2_DOOR_AND_BET',
            auctionWinnerTeamId: bestTeam,
            auctionWinningBid: bestBid,
            cowardFreePick: isCowardTax,
            subRound2LockedTeamId: iter === 1 ? bestTeam : prev.round.subRound2LockedTeamId,
            subtitle: isCowardTax
              ? `Coward's Tax รอบ 2.${iter}: ${nextTeams[bestTeam].name} ถูกสุ่มเปิดประตูฟรี (ไม่ได้เงินรางวัล) • แก๊งอื่นแทงข้าง!`
              : `ด่านย่อยที่ 2.${iter} (เลือกประตู & แทงข้าง): ${nextTeams[bestTeam].name} เลือกเปิดประตู 1 บาน • แก๊งอื่นแทงว่ารอดหรือพัง!`,
            durationSeconds: SNAKE_DRAFT_TURN_SECONDS,
            timerStartedAt: now,
            timerEndAt: now + SNAKE_DRAFT_TURN_SECONDS * 1000,
            timerRemainingMs: SNAKE_DRAFT_TURN_SECONDS * 1000,
            status: 'ACTIVE',
            rewardsApplied: false,
          },
        };
      });
      return { winnerTeamId: resultWinner, winningBid: resultBid, message: resultMsg };
    },
    [commitState, getAuthoritativeNow]
  );

  const startTimer = useCallback(
    (customDurationSeconds?: number) => {
      if (!acquireActionLock('host:startTimer', 400)) return;
      pushHostCheckpoint(`ก่อนเริ่มจับเวลา (${stateRef.current.round.gameStage})`);
      const now = getAuthoritativeNow();
      commitState((prev) => {
        const isGame1Sub1Or2 =
          prev.round.gameStage === 'POLL_MINE' &&
          (prev.round.eightDoorsSubRound === 'SUB1_SURVIVAL' ||
            prev.round.eightDoorsSubRound === 'SUB2_SNAKE_DRAFT' ||
            prev.round.eightDoorsSubRound === 'SUB2_AUCTION' ||
            prev.round.eightDoorsSubRound === 'SUB2_DOOR_AND_BET');
        const durationSec =
          customDurationSeconds ??
          (isGame1Sub1Or2 ? SNAKE_DRAFT_TURN_SECONDS : prev.round.durationSeconds);
        if (prev.round.gameStage === 'QUIXORT' && prev.round.toyFactory?.phase === 'TOPIC_SELECT') {
          const boxSelectSec = customDurationSeconds ?? 20;
          return {
            ...prev,
            round: {
              ...prev.round,
              durationSeconds: boxSelectSec,
              timerStartedAt: now,
              timerEndAt: now + boxSelectSec * 1000,
              timerRemainingMs: boxSelectSec * 1000,
              isTimerRunning: true,
              status: 'ACTIVE',
              briefingOpen: false,
            },
          };
        }
        return {
          ...prev,
          round: {
            ...prev.round,
            durationSeconds: durationSec,
            timerStartedAt: now,
            timerEndAt: now + durationSec * 1000,
            timerRemainingMs: durationSec * 1000,
            isTimerRunning: true,
            status: 'ACTIVE',
            briefingOpen: false,
            questionPreviewOpen: true,
            doorZoomPaused: false,
            extraTime: undefined,
          },
        };
      });
    },
    [commitState, getAuthoritativeNow]
  );

  const pauseTimer = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      if (!prev.round.timerStartedAt && !prev.round.timerEndAt) return prev;
      const remaining =
        prev.round.timerEndAt !== null && prev.round.timerEndAt !== undefined
          ? Math.max(0, prev.round.timerEndAt - now)
          : Math.max(0, prev.round.durationSeconds * 1000 - Math.max(0, now - (prev.round.timerStartedAt || now)));
      return {
        ...prev,
        round: {
          ...prev.round,
          timerStartedAt: null,
          timerEndAt: null,
          timerRemainingMs: remaining,
          isTimerRunning: false,
          status: 'LOCKED',
        },
      };
    });
  }, [commitState, getAuthoritativeNow]);

  const resetTimer = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        timerStartedAt: null,
        timerEndAt: null,
        timerRemainingMs: prev.round.durationSeconds * 1000,
        status: 'IDLE',
      },
    }));
  }, [commitState]);

  const lockRound = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const picking = startAutoPick(prev, now);
      if (picking) return picking;
      // Never prematurely lock/end a Game 1 turn that is already awaiting next turn
      if (
        prev.round.gameStage === 'POLL_MINE' &&
        prev.round.inputMode === 'MODE_A_CHOICE' &&
        prev.round.pollMineTurnPhase === 'AWAITING_NEXT_TURN'
      ) {
        return prev;
      }
      if (
        prev.round.status === 'LOCKED' &&
        prev.round.timerRemainingMs === 0 &&
        prev.round.timerEndAt === null
      ) {
        return prev;
      }
      return {
        ...prev,
        round: {
          ...prev.round,
          timerStartedAt: null,
          timerEndAt: null,
          timerRemainingMs: 0,
          isTimerRunning: false,
          status: 'LOCKED',
        },
      };
    });
  }, [commitState, getAuthoritativeNow]);

  const revealRound = useCallback(() => {
    if (!acquireActionLock('host:revealRound', 500)) {
      return { summary: [] as string[] };
    }
    const curRound = stateRef.current.round;
    const isTrapPhase =
      curRound.gameStage === 'TIMEJINX' &&
      curRound.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
      curRound.chronoPhase === 'TRAP_PLACEMENT';
    const needsQuixortOutcome =
      curRound.inputMode === 'MODE_D_SECRET' && curRound.modeDSubType === 'QUIXORT_BET';

    const previewScored =
      !curRound.rewardsApplied && !isTrapPhase && !needsQuixortOutcome
        ? computeRoundScoring(stateRef.current)
        : { summary: [] as string[] };

    commitState((prev) => {
      const r = prev.round;
      const shouldAutoScore =
        !r.rewardsApplied &&
        !(
          r.gameStage === 'TIMEJINX' &&
          r.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
          r.chronoPhase === 'TRAP_PLACEMENT'
        ) &&
        !(r.inputMode === 'MODE_D_SECRET' && r.modeDSubType === 'QUIXORT_BET');

      if (shouldAutoScore) {
        const { nextState } = computeRoundScoring(prev);
        // Ensure Game 1 Snake Draft picks that were already revealed keep opened doors
        if (r.gameStage === 'POLL_MINE') {
          const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
          if (subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') {
            const pickedKeys = new Set([
              ...TEAM_ORDER.map((tid) => prev.submissions[tid]?.value).filter(Boolean).map(String),
              ...(r.snakeDraftPicks || []).map((p) => p.doorKey),
            ]);
            nextState.round = {
              ...nextState.round,
              choices: nextState.round.choices.map((c) =>
                pickedKeys.has(c.key) ? { ...c, isOpened: true } : c
              ),
            };
          }
        }
        return nextState;
      }

      let nextChoices = [...r.choices];
      let lastOpenedDoorKey = r.lastOpenedDoorKey;

      if (r.gameStage === 'POLL_MINE') {
        const subRound = r.eightDoorsSubRound || 'SUB1_SURVIVAL';
        if (subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') {
          const pickedKeys = new Set([
            ...TEAM_ORDER.map((tid) => prev.submissions[tid]?.value).filter(Boolean).map(String),
            ...(r.snakeDraftPicks || []).map((p) => p.doorKey),
          ]);
          nextChoices = nextChoices.map((c) =>
            pickedKeys.has(c.key) ? { ...c, isOpened: true } : c
          );
        } else if (subRound === 'SUB2_DOOR_AND_BET') {
          const winnerTid = r.auctionWinnerTeamId;
          const winnerPick = winnerTid ? String(prev.submissions[winnerTid]?.value || '') : '';
          if (winnerPick) {
            lastOpenedDoorKey = winnerPick;
            nextChoices = nextChoices.map((c) =>
              c.key === winnerPick ? { ...c, isOpened: true } : c
            );
          }
        } else if (subRound === 'SUB3_POLARITY') {
          nextChoices = nextChoices.map((c) => ({ ...c, isOpened: true }));
        }
      }

      return {
        ...prev,
        round: {
          ...prev.round,
          choices: nextChoices,
          lastOpenedDoorKey,
          timerStartedAt: null,
          timerEndAt: null,
          status: 'REVEALED',
          briefingOpen: false,
        },
      };
    });
    return { summary: previewScored.summary };
  }, [commitState]);

  const resetRoundSubmissions = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      submissions: {},
      buzzerQueue: [],
      round: {
        ...prev.round,
        chairAssignments: {},
        offlineChairAssignments: {},
        polarityChairs: {},
        chronoFastFingerClaims: {},
        offlineChairsAwarded: false,
        elfArmed: undefined,
        offlineChairsAwardedDelta: {},
            chairAbsent: undefined,
            noAnswerFines: undefined,
        timerStartedAt: null,
        timerEndAt: null,
        timerRemainingMs: prev.round.durationSeconds * 1000,
        status: 'IDLE',
        rewardsApplied: false,
      },
    }));
  }, [commitState]);

  // ==============================================================
  // GM ECONOMY & SCOREBOARD ACTIONS
  // ==============================================================

  /** A change made by the GM's own hand, which every screen shows with a small animation. */
  const editByHand = useCallback(
    (edit: (prev: KrampusGameState) => KrampusGameState) =>
      commitState((prev) => withGmNote(prev, edit(prev), getAuthoritativeNow()), {
        debounceBroadcastMs: HOST_ECONOMY_DEBOUNCE_MS,
      }),
    [commitState, getAuthoritativeNow]
  );

  const adjustCoins = useCallback(
    (teamId: TeamId | 'ALL', delta: number, reason: string = 'ปรับยอดเหรียญโดย GM') => {
      if (delta === 0) return;
      editByHand((prev) => {
        const prevBalances: Record<TeamId, number> = {
          team1: prev.teams.team1.coins,
          team2: prev.teams.team2.coins,
          team3: prev.teams.team3.coins,
          team4: prev.teams.team4.coins,
        };
        const nextTeams = { ...prev.teams };
        const targets: TeamId[] = teamId === 'ALL' ? TEAM_ORDER : [teamId];
        for (const tid of targets) {
          nextTeams[tid] = {
            ...nextTeams[tid],
            coins: nextTeams[tid].coins + delta,
          };
        }
        const tx: CoinTransaction = {
          id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          teamId,
          delta,
          reason,
          prevBalances,
        };
        return {
          ...prev,
          teams: nextTeams,
          transactions: [tx, ...prev.transactions.slice(0, 49)],
        };
      });
    },
    [editByHand]
  );

  const setExactCoins = useCallback(
    (teamId: TeamId, amount: number, reason: string = 'ตั้งค่าเหรียญโดย GM') => {
      editByHand((prev) => {
        const prevBalances: Record<TeamId, number> = {
          team1: prev.teams.team1.coins,
          team2: prev.teams.team2.coins,
          team3: prev.teams.team3.coins,
          team4: prev.teams.team4.coins,
        };
        // The GM types what the screens should show, which is less than `coins` before the money page
        const delta = amount - getShownMoney(prev, teamId);
        const tx: CoinTransaction = {
          id: `tx-${Date.now()}`,
          timestamp: Date.now(),
          teamId,
          delta,
          reason,
          prevBalances,
        };
        return {
          ...prev,
          teams: {
            ...prev.teams,
            [teamId]: {
              ...prev.teams[teamId],
              coins: prev.teams[teamId].coins + delta,
            },
          },
          transactions: [tx, ...prev.transactions.slice(0, 49)],
        };
      });
    },
    [editByHand]
  );

  const adjustShields = useCallback(
    (teamId: TeamId, delta: number) => {
      editByHand((prev) => {
        const current = prev.teams[teamId].shields ?? prev.teams[teamId].candles ?? 3;
        const nextVal = Math.max(0, Math.min(5, current + delta));
        return {
          ...prev,
          teams: {
            ...prev.teams,
            [teamId]: {
              ...prev.teams[teamId],
              shields: nextVal,
              candles: nextVal,
            },
          },
        };
      });
    },
    [editByHand]
  );

  const adjustCandles = adjustShields;

  const adjustChronoItem = useCallback(
    (teamId: TeamId, item: 'TRAP' | 'SHIELD', delta: number) => {
      editByHand((prev) => adjustChronoItemState(prev, teamId, item, delta));
    },
    [editByHand]
  );

  const adjustLmsHearts = useCallback(
    (teamId: TeamId, delta: number) => {
      editByHand((prev) => {
        const lms = prev.round.lastMan;
        if (!lms || !lms.teamStates[teamId]) return prev;
        const currentTs = lms.teamStates[teamId];
        const nextHearts = Math.max(0, Math.min(4, currentTs.hearts + delta));
        const nextTs = {
          ...currentTs,
          hearts: nextHearts,
          isGhost: nextHearts <= 0,
        };
        return {
          ...prev,
          round: {
            ...prev.round,
            lastMan: {
              ...lms,
              teamStates: {
                ...lms.teamStates,
                [teamId]: nextTs,
              },
            },
          },
        };
      });
    },
    [editByHand]
  );

  const adjustLmsStep = useCallback(
    (teamId: TeamId, delta: number) => {
      editByHand((prev) => {
        const lms = prev.round.lastMan;
        if (!lms || !lms.teamStates[teamId]) return prev;
        const currentTs = lms.teamStates[teamId];
        const nextStep = Math.max(0, Math.min(25, currentTs.step + delta));
        const nextTs = {
          ...currentTs,
          step: nextStep,
        };
        return {
          ...prev,
          round: {
            ...prev.round,
            lastMan: {
              ...lms,
              teamStates: {
                ...lms.teamStates,
                [teamId]: nextTs,
              },
            },
          },
        };
      });
    },
    [editByHand]
  );

  const toggleKillingFloor = useCallback(
    (teamId: TeamId) => {
      commitState((prev) => {
        const nextFlag = !prev.teams[teamId].isInKillingFloor;
        const lms = prev.round.lastMan;
        const nextLms =
          lms && lms.teamStates[teamId]
            ? {
                ...lms,
                teamStates: {
                  ...lms.teamStates,
                  [teamId]: {
                    ...lms.teamStates[teamId],
                    inKillingFloor: nextFlag,
                  },
                },
              }
            : lms;
        return {
          ...prev,
          teams: {
            ...prev.teams,
            [teamId]: {
              ...prev.teams[teamId],
              isInKillingFloor: nextFlag,
            },
          },
          round: nextLms ? { ...prev.round, lastMan: nextLms } : prev.round,
        };
      });
    },
    [commitState]
  );

  const updateTeamProfile = useCallback(
    (teamId: TeamId, patch: Partial<Team>) => {
      const touchesRoster = Boolean(patch.members || patch.roster);
      let updatedSnapshot: KrampusGameState | null = null;
      commitState((prev) => {
        const next: KrampusGameState = {
          ...prev,
          ...(touchesRoster ? { rosterVersion: (prev.rosterVersion || 0) + 1 } : {}),
          teams: {
            ...prev.teams,
            [teamId]: {
              ...prev.teams[teamId],
              ...patch,
            },
          },
        };
        updatedSnapshot = next;
        return next;
      });
      if (touchesRoster && updatedSnapshot) {
        broadcastRosterSync(updatedSnapshot);
      }
    },
    [commitState, broadcastRosterSync]
  );

  const updateAllTeamProfiles = useCallback(
    (updates: Partial<Record<TeamId, Partial<Team>>>) => {
      let updatedSnapshot: KrampusGameState | null = null;
      commitState((prev) => {
        const nextTeams = { ...prev.teams };
        for (const tid of TEAM_ORDER) {
          if (updates[tid]) {
            nextTeams[tid] = {
              ...nextTeams[tid],
              ...updates[tid],
            };
          }
        }
        const next: KrampusGameState = {
          ...prev,
          rosterVersion: (prev.rosterVersion || 0) + 1,
          teams: nextTeams,
        };
        updatedSnapshot = next;
        return next;
      });
      if (updatedSnapshot) {
        broadcastRosterSync(updatedSnapshot);
      }
    },
    [commitState, broadcastRosterSync]
  );

  const undoLastTransaction = useCallback(() => {
    editByHand((prev) => {
      if (prev.transactions.length === 0) return prev;
      const [lastTx, ...rest] = prev.transactions;
      const restoredTeams = { ...prev.teams };
      for (const tid of TEAM_ORDER) {
        if (typeof lastTx.prevBalances[tid] === 'number') {
          restoredTeams[tid] = {
            ...restoredTeams[tid],
            coins: lastTx.prevBalances[tid],
          };
        }
        if (lastTx.prevShields && typeof lastTx.prevShields[tid] === 'number') {
          restoredTeams[tid] = {
            ...restoredTeams[tid],
            shields: lastTx.prevShields[tid],
            candles: lastTx.prevShields[tid],
          };
        }
      }
      return {
        ...prev,
        teams: restoredTeams,
        transactions: rest,
      };
    });
  }, [editByHand]);

  // Smart 1-Click Auto Scoring for all 4 games & 3 sub-rounds of "The 8 Doors of Krampus"
  const autoApplyRoundScoring = useCallback(
    (quixortOutcome?: 'PASS' | 'FAIL') => {
      if (!acquireActionLock('host:autoApplyRoundScoring', 500)) {
        return { summary: [] as string[] };
      }
      const { summary } = computeRoundScoring(stateRef.current, quixortOutcome);
      commitState((prev) => computeRoundScoring(prev, quixortOutcome).nextState);
      return { summary };
    },
    [commitState]
  );

  const setShowLeaderboardOverlay = useCallback(
    (show: boolean) => {
      commitState((prev) => {
        if (show) {
          return openLeaderboardOverlay(prev);
        }
        if (prev.round.gameStage === 'FINALE' && !prev.leaderboardReturnPhase) {
          return {
            ...prev,
            showLeaderboardOverlay: false,
            isEndOfGameLeaderboard: false,
          };
        }
        return closeLeaderboardOverlay(prev);
      });
    },
    [commitState]
  );

  const closeLeaderboardAndReturnToMap = useCallback(() => {
    commitState((prev) => closeLeaderboardOverlay(prev));
  }, [commitState]);

  const toggleGame3CardsUnlocked = useCallback(
    (unlocked?: boolean) => {
      commitState((prev) => {
        const tf = prev.round.toyFactory;
        if (!tf) return prev;
        const nextUnlocked =
          typeof unlocked === 'boolean' ? unlocked : !tf.game3CardsUnlocked;
        return {
          ...prev,
          round: {
            ...prev.round,
            toyFactory: {
              ...tf,
              game3CardsUnlocked: nextUnlocked,
            },
          },
        };
      });
    },
    [commitState]
  );

  const toggleGame3ImageZoom = useCallback(
    (open?: boolean) => {
      commitState((prev) => {
        const tf = prev.round.toyFactory;
        if (!tf) return prev;
        const nextOpen = typeof open === 'boolean' ? open : !tf.imageZoomOpen;
        return {
          ...prev,
          round: {
            ...prev.round,
            toyFactory: {
              ...tf,
              imageZoomOpen: nextOpen,
            },
          },
        };
      });
    },
    [commitState]
  );

  const toggleOfflineChairTeam = useCallback(
    (chairIndex: number, teamId: TeamId | null) => {
      commitState((prev) => {
        const r = prev.round;
        const current = getNormalizedChairAssignments(r);
        const isGame13Polarity =
          r.gameStage === 'POLL_MINE' && r.eightDoorsSubRound === 'SUB3_POLARITY';
        const nextChairs =
          teamId === null
            ? clearSingleChair(current, chairIndex)
            : isGame13Polarity
            ? setTeamOnChairWithLimit(current, chairIndex, teamId, 2)
            : setExclusiveTeamOnChair(current, chairIndex, teamId);
        return {
          ...prev,
          round: {
            ...r,
            chairAssignments: nextChairs,
          },
        };
      });
    },
    [commitState]
  );

  const confirmGangChair = useCallback(
    (teamId: TeamId, chair: number | 'ABSENT') => {
      commitState((prev) => ({ ...prev, round: confirmChair(prev.round, teamId, chair) }));
    },
    [commitState]
  );

  const clearAllOfflineChairs = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        chairAssignments: {},
        offlineChairAssignments: {},
        polarityChairs: {},
        chronoFastFingerClaims: {},
        chairAbsent: undefined,
      },
    }));
  }, [commitState]);

  const assignOfflineChair = useCallback(
    (chairKey: string, teamId: TeamId | null) => {
      commitState((prev) => {
        const r = prev.round;
        const isGame13 =
          r.gameStage === 'POLL_MINE' && r.eightDoorsSubRound === 'SUB3_POLARITY';
        const chairIndex = isGame13
          ? Math.max(
              0,
              r.choices.slice(0, r.choiceCount).findIndex((c) => c.key === chairKey)
            )
          : Math.max(0, Number(chairKey) - (r.yearMin ?? 1980));
        const current = getNormalizedChairAssignments(r);
        const isGame13Polarity =
          r.gameStage === 'POLL_MINE' && r.eightDoorsSubRound === 'SUB3_POLARITY';
        const nextChairs =
          teamId === null
            ? clearSingleChair(current, chairIndex)
            : isGame13Polarity
            ? setTeamOnChairWithLimit(current, chairIndex, teamId, 2)
            : setExclusiveTeamOnChair(current, chairIndex, teamId);
        return {
          ...prev,
          round: {
            ...r,
            chairAssignments: nextChairs,
          },
        };
      });
    },
    [commitState]
  );

  const calculateAndAwardOfflineChairs = useCallback(
    (options?: { allowReaward?: boolean }) => {
      const now = getAuthoritativeNow();
      const { summary } = applyOfflineChairRewardsToState(stateRef.current, now, options);
      commitState((prev) => applyOfflineChairRewardsToState(prev, now, options).nextState);
      return { summary };
    },
    [commitState, getAuthoritativeNow]
  );

  const setShowQrOverlay = useCallback(
    (show: boolean) => {
      commitState((prev) => ({
        ...prev,
        showQrOverlay: show,
      }));
    },
    [commitState]
  );

  const startMansionGame = useCallback(() => {
    commitState(toCastleFront);
  }, [commitState]);

  const openMansionHall = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      roomLocked: true,
      showLeaderboardOverlay: false,
      showQrOverlay: false,
      round: {
        ...prev.round,
        gameStage: 'WORLD_MAP',
        introStep: 'HALL',
        doorKnocks: undefined,
        status: 'IDLE',
        title: 'บทนำ · ห้องโถงใหญ่',
        subtitle: 'ยินดีต้อนรับสู่คฤหาสน์ของข้า~',
      },
    }));
  }, [commitState]);

  const startLastManStandingGame = useCallback(() => {
    commitState((prev) => {
      const lms = createInitialLastManState(prev.teams);
      const nextTeams = { ...prev.teams };
      TEAM_ORDER.forEach((tid) => {
        nextTeams[tid] = {
          ...nextTeams[tid],
          isInKillingFloor: false,
          coins: nextTeams[tid].coins + getCoinsTradedForSteps(prev, tid),
          elfSpent: [],
        };
      });
      const modeBank = getQuestionsForMode(prev.gameMode || 'live');
      return {
        ...prev,
        roomLocked: true,
        showLeaderboardOverlay: false,
        submissions: {},
        buzzerQueue: [],
        teams: nextTeams,
        lastManPart1Questions:
          prev.lastManPart1Questions && prev.lastManPart1Questions.length >= 4
            ? prev.lastManPart1Questions
            : modeBank.lastManPart1Questions,
        lastManPart2Questions:
          prev.lastManPart2Questions && prev.lastManPart2Questions.length >= 1
            ? prev.lastManPart2Questions
            : modeBank.lastManPart2Questions,
        round: {
          ...prev.round,
          id: `round-lms-${Date.now()}`,
          gameStage: 'TRIVIA_MURDER',
          inputMode: 'MODE_A_CHOICE',
          title: ROOM4,
          subtitle: 'เอาชีวิตให้รอด 5 รอบก่อน แล้วค่อยไปแย่งบัลลังก์ของข้า~',
          questionText: 'มาถึงห้องสุดท้ายจนได้สินะ~',
          status: 'IDLE',
          timerStartedAt: null,
          timerEndAt: null,
          timerRemainingMs: null,
          rewardsApplied: false,
          briefingOpen: false,
          lastMan: lms,
        },
      };
    });
  }, [commitState]);

  const prepareLastManPart1Round = useCallback(
    (roundNum?: number) => {
      if (!acquireActionLock('host:prepareLastManPart1Round', 450)) return;
      const now = getAuthoritativeNow();
      commitState((prev) => {
        const lms = prev.round.lastMan
          ? structuredClone(prev.round.lastMan)
          : createInitialLastManState(prev.teams);
        const rNum = roundNum ?? lms.part1Round;
        const p1List =
          prev.lastManPart1Questions && prev.lastManPart1Questions.length >= 4
            ? prev.lastManPart1Questions
            : getQuestionsForMode(prev.gameMode || 'live').lastManPart1Questions;
        const q = p1List[(rNum - 1) % p1List.length];

        lms.phase = 'PART1_TRIVIA';
        lms.part1Round = rNum;
        lms.miseryPullTeamId = null;
        lms.miseryEndsAt = null;
        lms.poisonedChalices = [];
        lms.poisonConfirmedTeams = {};
        lms.poisonSources = {};
        lms.chalicePicks = {};
        lms.splitStealPicks = {};
        lms.dareVotes = {};
        lms.dareGifts = [];
        lms.dareTieBreakerActive = false;
        lms.dareTieBreakResults = {};
        lms.krampusDiceRoll = null;
        lms.teamDiceRolls = {};
        lms.amidakuji = undefined;
        lms.curseRolledThisRound = false;
        lms.roundStock = createDefaultLastManRoundStock();
        TEAM_ORDER.forEach((tid) => {
          lms.teamStates[tid].mirrorShield = false;
          lms.teamStates[tid].activeCurse = null;
        });

        return {
          ...prev,
          submissions: {},
          buzzerQueue: [],
          round: {
            ...prev.round,
            id: `lms-p1-r${rNum}-${now}`,
            gameStage: 'TRIVIA_MURDER',
            inputMode: 'MODE_A_CHOICE',
            title: getRoom4Label(rNum),
            subtitle: 'อ่านไปก่อน เดี๋ยวข้าเปิดตัวเลือกให้ มีเวลา 60 วินาทีนะ',
            questionText: q.questionText,
            choiceCount: 4,
            choices: q.choices.map((c) => ({
              key: c.key,
              label: c.label,
              isCorrect: c.key === q.correctKey,
            })),
            correctChoices: [q.correctKey],
            durationSeconds: LMS_PART1_DURATION_SECONDS,
            timerStartedAt: null,
            timerEndAt: null,
            timerRemainingMs: LMS_PART1_DURATION_SECONDS * 1000,
            status: 'IDLE',
            questionPreviewOpen: true,
            rewardsApplied: false,
            briefingOpen: false,
            lastMan: lms,
          },
        };
      });
    },
    [commitState, getAuthoritativeNow]
  );

  const startLastManPart1Trivia = useCallback(
    (roundNum?: number) => {
      if (!acquireActionLock('host:startLastManPart1Trivia', 450)) return;
      const now = getAuthoritativeNow();
      commitState((prev) => {
        const lms = prev.round.lastMan
          ? structuredClone(prev.round.lastMan)
          : createInitialLastManState(prev.teams);
        const rNum = roundNum ?? lms.part1Round;
        const p1List =
          prev.lastManPart1Questions && prev.lastManPart1Questions.length >= 4
            ? prev.lastManPart1Questions
            : getQuestionsForMode(prev.gameMode || 'live').lastManPart1Questions;
        const q = p1List[(rNum - 1) % p1List.length];

        lms.phase = 'PART1_TRIVIA';
        lms.part1Round = rNum;
        lms.miseryPullTeamId = null;
        lms.miseryEndsAt = null;
        lms.poisonedChalices = [];
        lms.poisonConfirmedTeams = {};
        lms.poisonSources = {};
        lms.chalicePicks = {};
        lms.splitStealPicks = {};
        lms.dareVotes = {};
        lms.dareGifts = [];
        lms.dareTieBreakerActive = false;
        lms.dareTieBreakResults = {};
        lms.krampusDiceRoll = null;
        lms.teamDiceRolls = {};
        lms.amidakuji = undefined;
        lms.curseRolledThisRound = false;
        lms.roundStock = createDefaultLastManRoundStock();
        TEAM_ORDER.forEach((tid) => {
          lms.teamStates[tid].mirrorShield = false;
          lms.teamStates[tid].activeCurse = null;
        });

        return {
          ...prev,
          submissions: {},
          buzzerQueue: [],
          round: {
            ...prev.round,
            id: `lms-p1-r${rNum}-${now}`,
            gameStage: 'TRIVIA_MURDER',
            inputMode: 'MODE_A_CHOICE',
            title: getRoom4Label(rNum),
            subtitle: 'ตอบถูกได้ 250 ฿ ถูกแก๊งเดียวได้ 500 ฿ ตอบผิดลงลานประหารนะ~',
            questionText: q.questionText,
            choiceCount: 4,
            choices: q.choices.map((c) => ({
              key: c.key,
              label: c.label,
              isCorrect: c.key === q.correctKey,
            })),
            correctChoices: [q.correctKey],
            durationSeconds: LMS_PART1_DURATION_SECONDS,
            isTimerRunning: true,
            timerStartedAt: now,
            timerEndAt: now + LMS_PART1_DURATION_SECONDS * 1000,
            timerRemainingMs: null,
            status: 'ACTIVE',
            questionPreviewOpen: false,
            rewardsApplied: false,
            briefingOpen: false,
            lastMan: lms,
          },
        };
      });
    },
    [commitState, getAuthoritativeNow]
  );

  const revealLastManPart1Trivia = useCallback(() => {
    if (!acquireActionLock('host:revealLastManPart1Trivia', 500)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan;
      if (!lms) return prev;
      const p1List =
        prev.lastManPart1Questions ||
        getQuestionsForMode(prev.gameMode || 'live').lastManPart1Questions;
      const q = p1List[(lms.part1Round - 1) % p1List.length];
      return applyPlannedMinigame(applyGame4Part1TriviaReveal(prev, q, now), getGmPlan());
    });
  }, [commitState, getAuthoritativeNow]);

  const enterLastManBlackMarket = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan ? structuredClone(prev.round.lastMan) : null;
      if (!lms) return prev;
      lms.phase = 'PART1_BLACK_MARKET';
      lms.miseryPullTeamId = null;
      lms.miseryEndsAt = null;
      return {
        ...prev,
        round: {
          ...prev.round,
          title: `ช่วงที่ 1 • รอบที่ ${lms.part1Round}/4: ตลาดมืดละลายทรัพย์`,
          subtitle: '25 วินาที! ซื้อปุ๊บ ออกฤทธิ์ปั๊บตามลำดับเวลา!',
          durationSeconds: 25,
          timerStartedAt: now,
          timerEndAt: now + 25 * 1000,
          timerRemainingMs: null,
          status: 'ACTIVE',
          lastMan: lms,
        },
      };
    });
  }, [commitState, getAuthoritativeNow]);

  const autoResolveMiseryPull = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan ? structuredClone(prev.round.lastMan) : null;
      if (!lms || lms.phase !== 'PART1_MISERY_PULL' || !lms.miseryPullTeamId) return prev;
      const active = getActiveTeamIds(prev.teams);
      const candidates = active.filter(
        (tid) => !lms.teamStates[tid].isGhost && !lms.teamStates[tid].inKillingFloor
      );
      if (candidates.length > 0) {
        const picked = candidates[Math.floor(Math.random() * candidates.length)];
        const next = structuredClone(prev);
        if (next.round.lastMan?.teamStates?.[picked]) {
          next.round.lastMan.teamStates[picked].inKillingFloor = true;
          next.round.lastMan.phase = 'PART1_BLACK_MARKET';
          next.round.lastMan.miseryPullTeamId = null;
          next.round.lastMan.miseryEndsAt = null;
        }
        return next;
      }
      lms.phase = 'PART1_BLACK_MARKET';
      lms.miseryPullTeamId = null;
      lms.miseryEndsAt = null;
      return {
        ...prev,
        round: {
          ...prev.round,
          durationSeconds: 25,
          timerStartedAt: now,
          timerEndAt: now + 25 * 1000,
          timerRemainingMs: null,
          status: 'ACTIVE',
          lastMan: lms,
        },
      };
    });
  }, [commitState, getAuthoritativeNow]);

  const startLastManBargain = useCallback(() => {
    commitState((prev) => startLadderBargain(prev, getAuthoritativeNow()));
  }, [commitState, getAuthoritativeNow]);

  const closeLastManBargainStep = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const picking = startAutoPick(prev, now, true);
      if (picking) return picking;
      const next = structuredClone(prev);
      return closeBargainStep(next, now) ? next : prev;
    });
  }, [commitState, getAuthoritativeNow]);

  // Host closes the bargain for whoever is out of time
  const bargainDeadline = isHost ? getBargainDeadline(state.round) : null;
  useEffect(() => {
    if (bargainDeadline === null) return;
    // The time-up smash comes first, and a decision sent at the last moment may still be on its way
    const timer = setTimeout(
      closeLastManBargainStep,
      Math.max(0, bargainDeadline - getAuthoritativeNow()) + TIME_UP_SHOW_MS
    );
    return () => clearTimeout(timer);
  }, [bargainDeadline, closeLastManBargainStep, getAuthoritativeNow]);
  // Usually the clock is locked as soon as it runs out, and has no deadline any more
  const isBargainLocked = isHost && isBargainOutOfTime(state.round);
  useEffect(() => {
    if (!isBargainLocked) return;
    const timer = setTimeout(closeLastManBargainStep, TIME_UP_SHOW_MS);
    return () => clearTimeout(timer);
  }, [isBargainLocked, closeLastManBargainStep]);

  const enterLastManMinigamePoster = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan;
      if (!lms || !lms.activeMinigame) return prev;
      return enterGame4MinigamePoster(prev, now);
    });
  }, [commitState, getAuthoritativeNow]);

  const enterLastManMinigameRules = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan;
      if (!lms || !lms.activeMinigame) return prev;
      return enterGame4MinigameRules(prev, now);
    });
  }, [commitState, getAuthoritativeNow]);

  const enterLastManMinigame = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan;
      if (!lms || !lms.activeMinigame) return prev;
      return enterGame4AutoMinigame(prev, now);
    });
  }, [commitState, getAuthoritativeNow]);

  const rollKrampusDeathDice = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan;
      if (!lms || lms.activeMinigame !== 'DEATH_DICE' || lms.krampusRolled) return prev;
      const readiness = getDeathDiceReadiness(prev, now);
      if (!readiness.canRollKrampusDice) return prev;
      return triggerKrampusDeathDiceRoll(prev, now);
    });
  }, [commitState, getAuthoritativeNow]);

  const revealLastManMinigame = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan;
      if (!lms) return prev;
      if (lms.activeMinigame === 'DEATH_DICE' && !lms.krampusRolled) {
        const readiness = getDeathDiceReadiness(prev, now);
        if (!readiness.canRollKrampusDice) return prev;
        return triggerKrampusDeathDiceRoll(prev, now);
      }
      return startAutoPick(prev, now, true) ?? resolveGame4Minigame(prev, now);
    });
  }, [commitState, getAuthoritativeNow]);

  const openLastManAmidakujiSummary = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => openAmidakujiSummary(prev, now));
  }, [commitState, getAuthoritativeNow]);

  const startLastManPart2Escape = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const p2List =
        prev.lastManPart2Questions && prev.lastManPart2Questions.length > 0
          ? prev.lastManPart2Questions
          : getQuestionsForMode(prev.gameMode || 'live').lastManPart2Questions;
      const deck = buildBalancedPart2QuestionDeck(p2List);
      const firstQ = getPart2QuestionByIndex(p2List, 0, deck);
      return startGame4Part2Escape(prev, firstQ, now, Math.random, deck);
    });
  }, [commitState, getAuthoritativeNow]);

  const advanceFromLastManMinigame = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan ? structuredClone(prev.round.lastMan) : null;
      if (!lms) return prev;
      if (lms.part1Round >= 5) {
        const p2List =
          prev.lastManPart2Questions && prev.lastManPart2Questions.length > 0
            ? prev.lastManPart2Questions
            : getQuestionsForMode(prev.gameMode || 'live').lastManPart2Questions;
        const deck = buildBalancedPart2QuestionDeck(p2List);
        const firstQ = getPart2QuestionByIndex(p2List, 0, deck);
        return startGame4Part2Escape(prev, firstQ, now, Math.random, deck);
      }

      const nextRound = lms.part1Round + 1;
      const p1List =
        prev.lastManPart1Questions ||
        getQuestionsForMode(prev.gameMode || 'live').lastManPart1Questions;
      const q = p1List[(nextRound - 1) % p1List.length];
      lms.phase = 'PART1_TRIVIA';
      lms.part1Round = nextRound;
      lms.poisonedChalices = [];
      lms.poisonConfirmedTeams = {};
      lms.poisonSources = {};
      lms.dareTieBreakerActive = false;
      lms.dareTieBreakResults = {};
      lms.amidakuji = undefined;
      lms.curseRolledThisRound = false;
      lms.roundStock = createDefaultLastManRoundStock();
      TEAM_ORDER.forEach((tid) => {
        if (lms.teamStates?.[tid]) {
          lms.teamStates[tid].mirrorShield = false;
          lms.teamStates[tid].activeCurse = null;
        }
      });
      return {
        ...prev,
        submissions: {},
        round: {
          ...prev.round,
          id: `lms-p1-r${nextRound}-${now}`,
          title: getRoom4Label(nextRound),
          subtitle: 'อ่านไปก่อน เดี๋ยวข้าเปิดตัวเลือกให้ มีเวลา 60 วินาทีนะ',
          questionText: q.questionText,
          choiceCount: 4,
          choices: q.choices.map((c) => ({
            key: c.key,
            label: c.label,
            isCorrect: c.key === q.correctKey,
          })),
          correctChoices: [q.correctKey],
          durationSeconds: LMS_PART1_DURATION_SECONDS,
          timerStartedAt: null,
          timerEndAt: null,
          timerRemainingMs: LMS_PART1_DURATION_SECONDS * 1000,
          status: 'IDLE',
          questionPreviewOpen: true,
          rewardsApplied: false,
          briefingOpen: false,
          lastMan: lms,
        },
      };
    });
  }, [commitState, getAuthoritativeNow]);

  const collectLastManGreedTax = useCallback(() => {
    if (!acquireActionLock('host:collectLastManGreedTax', 500)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const next = structuredClone(prev);
      return applyLmsGreedTax(next, now) ? next : prev;
    });
  }, [commitState, getAuthoritativeNow]);

  const triggerLastManFreezeWarning = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      krampusAlertMessage: '🗿 KRAMPUS มองอยู่! แก๊งต้องสาปหยุดนิ่งเป็นรูปปั้น 3 วินาที!',
    }));
  }, [commitState]);

  const openLastManPart2StaircasePreview = useCallback(() => {
    if (!acquireActionLock('host:openLastManPart2StaircasePreview', 400)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => enterGame4Part2StaircasePreview(prev, now));
  }, [commitState, getAuthoritativeNow]);

  const openLastManPart2Question = useCallback(() => {
    if (!acquireActionLock('host:openLastManPart2Question', 450)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const next = structuredClone(prev);
      const lms = next.round.lastMan;
      if (!lms) return prev;
      const p2List =
        next.lastManPart2Questions ||
        getQuestionsForMode(next.gameMode || 'live').lastManPart2Questions;
      if (!lms.part2QuestionOrder || lms.part2QuestionOrder.length === 0) {
        lms.part2QuestionOrder = buildBalancedPart2QuestionDeck(p2List);
      }
      const q = getPart2QuestionByIndex(p2List, lms.part2QuestionIndex, lms.part2QuestionOrder);
      lms.phase = 'PART2_QUESTION';
      lms.part2RevealBreakdown = [];
      lms.part2PossessionPairs = [];
      lms.part2CollapsedCaughtTeams = [];
      next.submissions = {};
      const durSec = q.durationSeconds || LMS_PART2_DURATION_SECONDS;
      const safeChoices = Array.isArray(q.choices) ? q.choices : [];
      next.round = {
        ...next.round,
        title: getStairsQuestionLabel(lms.part2QuestionIndex + 1),
        subtitle:
          (q.clueText || '').replace(/^(?:💡\s*)?(?:คำใบ้|เบาะแส)\s*[:：]\s*/i, '').trim() ||
          'ข้อไหนจริง แตะเลย',
        questionText: q.questionText,
        choiceCount: safeChoices.length || 3,
        choices: safeChoices.map((c) => ({
          key: c.key,
          label: c.label,
          isCorrect: c.key === q.correctKey,
        })),
        correctChoices: q.correctKey ? [q.correctKey] : [],
        durationSeconds: durSec,
        isTimerRunning: true,
        timerStartedAt: now,
        timerEndAt: now + durSec * 1000,
        timerRemainingMs: null,
        status: 'ACTIVE',
        questionPreviewOpen: false,
        rewardsApplied: false,
      };
      return next;
    });
  }, [commitState, getAuthoritativeNow]);

  const revealLastManPart2Question = useCallback(() => {
    if (!acquireActionLock('host:revealLastManPart2Question', 500)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const lms = prev.round.lastMan;
      if (!lms) return prev;
      const p2List =
        prev.lastManPart2Questions ||
        getQuestionsForMode(prev.gameMode || 'live').lastManPart2Questions;
      const q = getPart2QuestionByIndex(p2List, lms.part2QuestionIndex, lms.part2QuestionOrder);
      return resolveGame4Part2Round(prev, q, now);
    });
  }, [commitState, getAuthoritativeNow]);

  /** Puts a question on every screen without its statements; those come when the clock starts. */
  const previewLastManPart2Question = useCallback(() => {
    if (!acquireActionLock('host:previewLastManPart2Question', 450)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => showStairsQuestion(prev, prev.round.lastMan?.part2QuestionIndex ?? 0, now));
  }, [commitState, getAuthoritativeNow]);

  const nextLastManPart2Question = useCallback(() => {
    if (!acquireActionLock('host:nextLastManPart2Question', 500)) return;
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const next = showStairsQuestion(prev, (prev.round.lastMan?.part2QuestionIndex ?? 0) + 1, now);
      if (next.round.lastMan) next.round.lastMan.part2HiddenStatementByTeam = generateHiddenStatementsMap();
      return next;
    });
  }, [commitState, getAuthoritativeNow]);

  const updateLastManPart1Question = useCallback(
    (id: string, patch: Partial<LastManPart1Question>) => {
      commitState((prev) => {
        const list =
          prev.lastManPart1Questions ||
          getQuestionsForMode(prev.gameMode || 'live').lastManPart1Questions;
        return {
          ...prev,
          lastManPart1Questions: list.map((q) => (q.id === id ? { ...q, ...patch } : q)),
        };
      });
    },
    [commitState]
  );

  const updateLastManPart2Question = useCallback(
    (id: string, patch: Partial<LastManPart2Question>) => {
      commitState((prev) => {
        const list =
          prev.lastManPart2Questions ||
          getQuestionsForMode(prev.gameMode || 'live').lastManPart2Questions;
        return {
          ...prev,
          lastManPart2Questions: list.map((q) => (q.id === id ? { ...q, ...patch } : q)),
        };
      });
    },
    [commitState]
  );

  const lmsSoulSacrifice = useCallback(
    (teamId: TeamId) => {
      dispatchPlayerAction('LMS_SOUL_SACRIFICE', teamId, {});
    },
    [dispatchPlayerAction]
  );

  const lmsMiseryPull = useCallback(
    (teamId: TeamId, targetTeamId: TeamId) => {
      dispatchPlayerAction('LMS_MISERY_PULL', teamId, { targetTeamId });
    },
    [dispatchPlayerAction]
  );

  const lmsBuyItem = useCallback(
    (teamId: TeamId, itemId: LastManShopItemId, targetTeamId?: TeamId) => {
      dispatchPlayerAction('LMS_BUY_ITEM', teamId, { itemId, targetTeamId });
    },
    [dispatchPlayerAction]
  );

  const closeElfIntro = useCallback(() => {
    commitState((prev) =>
      prev.round.elfIntro ? { ...prev, round: { ...prev.round, elfIntro: false } } : prev
    );
  }, [commitState]);

  const buyExtraTime = useCallback(
    (teamId: TeamId) => dispatchPlayerAction('BUY_EXTRA_TIME', teamId, {}),
    [dispatchPlayerAction]
  );

  const askElf = useCallback(
    (teamId: TeamId, power: ElfPowerId, target?: string) =>
      dispatchPlayerAction('USE_ELF', teamId, { power, ...(target ? { target } : {}) }),
    [dispatchPlayerAction]
  );

  const placeElfBid = useCallback(
    (teamId: TeamId, price: number) =>
      commitState((prev) => applyElfBid(prev, teamId, price, getAuthoritativeNow())),
    [commitState, getAuthoritativeNow]
  );

  const runElfAuction = useCallback(
    (step: ElfAuctionStep) => {
      const now = getAuthoritativeNow();
      commitState((prev) => {
        switch (step) {
          case 'START':
            return {
              ...startElfAuction(prev),
              roomLocked: true,
              showLeaderboardOverlay: false,
              showQrOverlay: false,
              round: {
                ...prev.round,
                gameStage: 'WORLD_MAP',
                introStep: 'AUCTION',
                status: 'IDLE',
                title: ELF_AUCTION_LABEL,
                subtitle: 'เอลฟ์ของข้า ใครอยากได้ก็บิดมา~',
              },
            };
          case 'DRAW':
            return drawNextElf(prev, now);
          case 'OPEN':
            return openElfBidding(prev, now);
          case 'COUNTDOWN':
            return startElfCountdown(prev, now);
          case 'FINISH':
            return finishElfAuction(prev);
          case 'MONEY':
            return advanceOpeningMoney(prev, now);
          case 'SKIP':
            return leaveElfAuction(skipElfAuction(prev));
          case 'LEAVE':
            return leaveElfAuction(prev);
        }
      });
    },
    [commitState, getAuthoritativeNow]
  );

  // Counting is typing, not a step of the show, so undo goes back to before the announcement
  const countOpeningChildren = useCallback(
    (teamId: TeamId, count: number) =>
      commitState((prev) => setOpeningCount(prev, teamId, count), { skipUndo: true }),
    [commitState]
  );

  // Host closes the sale when the 5-second call runs out; every new bid restarts this timer.
  // Not an undo step: undoing it would land on an expired call that settles again at once.
  const elfCountdownEndsAt = state.elfAuction?.countdownEndsAt ?? null;
  useEffect(() => {
    if (!isHost || elfCountdownEndsAt === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const settleWhenOver = () => {
      const left = elfCountdownEndsAt - getAuthoritativeNow();
      // A timer can fire early, or the shared clock can shift; settling then would do nothing, for good
      if (left > 0) {
        timer = setTimeout(settleWhenOver, left + 20);
        return;
      }
      commitState((prev) => settleElfCountdown(prev, getAuthoritativeNow()), { skipUndo: true });
    };
    settleWhenOver();
    return () => clearTimeout(timer);
  }, [isHost, elfCountdownEndsAt, commitState, getAuthoritativeNow]);

  // Not an undo step: undoing goes back to before the clock ran out, not into the middle of a page.
  const finishAutoPick = useCallback(
    () => commitState((prev) => applyAutoPick(prev, getAuthoritativeNow()), { skipUndo: true }),
    [commitState, getAuthoritativeNow]
  );
  const autoPickAt = state.round.isIntermission ? null : state.round.autoPick?.applyAt ?? null;
  useEffect(() => {
    if (!isHost || autoPickAt === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const finishWhenTold = () => {
      const left = autoPickAt - getAuthoritativeNow();
      if (left > 0) timer = setTimeout(finishWhenTold, left + 20);
      else finishAutoPick();
    };
    finishWhenTold();
    return () => clearTimeout(timer);
  }, [isHost, autoPickAt, finishAutoPick, getAuthoritativeNow]);

  const lmsMinigameAction = useCallback(
    (
      teamId: TeamId,
      payload: {
        subType:
          | 'POISON_SET'
          | 'CHALICE_PICK'
          | 'SPLIT_STEAL'
          | 'SPLIT_STEAL_PREDICT'
          | 'DARE_VOTE'
          | 'DARE_GIFT'
          | 'DARE_TIE_SPIN'
          | 'DEATH_DICE'
          | 'DEATH_DICE_VOTE'
          | 'AMIDAKUJI_PICK_LANE';
        chalices?: number[];
        chalice?: number;
        choice?: 'SPLIT' | 'STEAL';
        prediction?: 'ALL_SPLIT' | 'MIXED' | 'ALL_STEAL';
        vote?: 'SPARE' | 'EXECUTE';
        confirm?: boolean;
        result?: 'SURVIVE' | 'EXECUTE';
        modifier?: 1 | -1;
        value?: number;
        lane?: number;
        row?: number;
        gap?: number;
        toTeamId?: TeamId;
        amount?: number;
      } | BargainAction
    ) => {
      // The Host may correct a pick that is already locked, or fill one in after time runs out.
      dispatchPlayerAction('LMS_MINIGAME_ACTION', teamId, {
        ...payload,
        ...(clientRoleRef.current === 'HOST' ? { force: true } : {}),
      });
    },
    [dispatchPlayerAction]
  );

  const lmsUseJetpack = useCallback(
    (teamId: TeamId) => {
      dispatchPlayerAction('LMS_USE_JETPACK', teamId, {});
    },
    [dispatchPlayerAction]
  );

  const finishLastManStandingGame = useCallback(
    (toFinale = false) => {
      commitState((prev) => ({
        ...prev,
        clearedStages: Array.from(new Set([...(prev.clearedStages || []), 'TRIVIA_MURDER' as GameStage])),
        showLeaderboardOverlay: toFinale,
        round: {
          ...prev.round,
          gameStage: toFinale ? 'FINALE' : 'WORLD_MAP',
          status: 'IDLE',
          timerStartedAt: null,
          timerEndAt: null,
          title: toFinale
            ? FINALE
            : 'คฤหาสน์ของข้า',
        },
      }));
    },
    [commitState]
  );

  const setGameStage = useCallback(
    (stage: GameStage, syncPreset: boolean = true) => {
      commitState((prev) => {
        if (stage === 'LOBBY') return toLobby(prev);
        if (stage === 'WORLD_MAP') {
          return {
            ...prev,
            roomLocked: true,
            showLeaderboardOverlay: false,
            showQrOverlay: false,
            round: {
              ...prev.round,
              gameStage: 'WORLD_MAP',
              status: 'IDLE',
              timerStartedAt: null,
              timerEndAt: null,
              title: 'คฤหาสน์ของข้า',
              subtitle: 'เลือกด่านบททดสอบทั้ง 4 ห้องแห่งคฤหาสน์ครามปุส',
            },
          };
        }
        if (stage === 'FINALE') {
          return {
            ...prev,
            showLeaderboardOverlay: true,
            round: {
              ...prev.round,
              gameStage: 'FINALE',
              timerStartedAt: null,
              timerEndAt: null,
              title: FINALE,
            },
          };
        }
        // If syncPreset is true, load the first preset of that stage so /display badge, title, question, and /play UI all sync in 1 click
        const stagePreset = syncPreset
          ? prev.presets.find((p) => p.gameStage === stage)
          : undefined;

        if (stagePreset) {
          const nextRound = createRoundFromPreset(stagePreset);
          nextRound.status = 'IDLE';
          nextRound.timerStartedAt = null;
          nextRound.timerEndAt = null;
          nextRound.questionPreviewOpen = false;
          nextRound.game23ChoicesRevealed = false;
          nextRound.doorZoomPaused = false;
          nextRound.briefingOpen = stage === 'TIMEJINX' || stage === 'POLL_MINE';
          const nextTeams = { ...prev.teams };
          if (stage === 'POLL_MINE') {
            TEAM_ORDER.forEach((tid) => {
              if (nextTeams[tid]) {
                nextTeams[tid] = withElfStart(prev, nextTeams[tid], POLL_MINE_START);
              }
            });
            nextRound.pollMineLastTurnOutcome = null;
          }
          return {
            ...prev,
            teams: nextTeams,
            roomLocked: true,
            isProfileLocked: prev.isProfileLocked || stage === 'POLL_MINE',
            storySlideIndex: null,
            showLeaderboardOverlay: false,
            submissions: {},
            buzzerQueue: [],
            round: nextRound,
          };
        }

        return {
          ...prev,
          roomLocked: true,
          isProfileLocked: prev.isProfileLocked || stage === 'POLL_MINE',
          storySlideIndex: null,
          round: {
            ...prev.round,
            gameStage: stage,
            status: 'IDLE',
            timerStartedAt: null,
            timerEndAt: null,
            questionPreviewOpen: false,
            game23ChoicesRevealed: false,
            doorZoomPaused: false,
            briefingOpen: stage === 'TIMEJINX',
          },
        };
      });
    },
    [commitState]
  );

  const [checkpoints, setCheckpoints] = useState<HostCheckpoint[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(CHECKPOINTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(0, MAX_HOST_CHECKPOINTS);
      }
    } catch {
      // ignore
    }
    return [];
  });

  function pushHostCheckpoint(label: string) {
    if (clientRoleRef.current !== 'HOST') return;
    const snap = structuredClone(stateRef.current);
    const entry: HostCheckpoint = {
      id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      timestamp: Date.now(),
      stateSnapshot: snap,
    };
    setCheckpoints((prev) => {
      const next = [entry, ...prev].slice(0, MAX_HOST_CHECKPOINTS);
      try {
        localStorage.setItem(CHECKPOINTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const saveCheckpoint = useCallback((customLabel?: string) => {
    const r = stateRef.current.round;
    const defaultLabel = `${r.gameStage} • ${r.title || 'จุดเซฟด่วน'}`;
    pushHostCheckpoint(customLabel?.trim() || defaultLabel);
  }, []);

  const restoreCheckpoint = useCallback(
    (checkpointId: string) => {
      if (clientRoleRef.current !== 'HOST') return;
      const found = checkpoints.find((c) => c.id === checkpointId);
      if (!found || !found.stateSnapshot) return;
      commitState((prev) => restoreHostSnapshot(structuredClone(found.stateSnapshot), prev));
    },
    [checkpoints, commitState]
  );

  const triggerSoundboardSfx = useCallback(
    (sfx: SoundboardSfxType) => {
      const now = Date.now();
      commitState((prev) => ({
        ...prev,
        soundboardCue: {
          id: `sfx-${now}-${Math.random().toString(36).slice(2, 6)}`,
          sfx,
          timestamp: now,
        },
      }));
    },
    [commitState]
  );

  const setImageOverlay = useCallback(
    (url: string | null, caption?: string | null) => {
      commitState((prev) => ({
        ...prev,
        imageOverlayUrl: url ? url.trim() : null,
        imageOverlayCaption: url ? (caption?.trim() || prev.round.title || 'ภาพประกอบโจทย์ / เฉลย') : null,
      }));
    },
    [commitState]
  );

  const triggerKrampusAlert = useCallback(
    (msg: string | null) => {
      commitState((prev) => ({
        ...prev,
        krampusAlertMessage: msg,
      }));
    },
    [commitState]
  );

  const toggleSound = useCallback(() => {
    commitState((prev) => {
      const nextSound = !prev.soundEnabled;
      soundFX.setEnabled(nextSound);
      return {
        ...prev,
        soundEnabled: nextSound,
      };
    });
  }, [commitState]);

  const toggleBgm = useCallback(() => {
    commitState((prev) => {
      const nextBgm = prev.bgmEnabled === false ? true : false;
      bgmEngine.setHostEnabled(nextBgm);
      return {
        ...prev,
        bgmEnabled: nextBgm,
      };
    });
  }, [commitState]);

  const silenceAllAudio = useCallback(() => {
    soundFX.setEnabled(false);
    bgmEngine.stop();
    bgmEngine.setHostEnabled(false);
    commitState((prev) => ({
      ...prev,
      soundEnabled: false,
      bgmEnabled: false,
    }));
  }, [commitState]);

  const setDisplayMode = useCallback(
    (mode: DisplayMode) => {
      commitState((prev) => ({
        ...prev,
        displayMode: mode,
      }));
    },
    [commitState]
  );

  const setDisplayZoom = useCallback(
    (zoom: DisplayZoomMode) => {
      commitState((prev) => ({
        ...prev,
        displayZoom: zoom,
      }));
    },
    [commitState]
  );

  const setStorySlideIndex = useCallback(
    (index: number | null) => {
      commitState((prev) => ({
        ...prev,
        storySlideIndex: index,
      }));
    },
    [commitState]
  );

  const setProfileLocked = useCallback(
    (locked: boolean) => {
      commitState((prev) => ({
        ...prev,
        isProfileLocked: locked,
      }));
    },
    [commitState]
  );

  const openQuestionPreview = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        status: 'IDLE',
        briefingOpen: false,
        questionPreviewOpen: true,
        timerStartedAt: null,
        timerEndAt: null,
        isTimerRunning: false,
      },
    }));
  }, [commitState]);

  const advanceGame1SnakeTurn = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      if (prev.round.gameStage === 'POLL_MINE') {
        return advancePollMineNextTurn(prev, now);
      }
      const next = structuredClone(prev);
      advanceSnakeDraftTurn(next, now);
      return next;
    });
  }, [commitState, getAuthoritativeNow]);

  const enterGame1Summary = useCallback(() => {
    commitState((prev) => enterPollMineSummary(prev));
  }, [commitState]);

  const setGame2SpinSpeed = useCallback(
    (speed: ChronoSpinSpeed) => {
      commitState((prev) => ({
        ...prev,
        round: {
          ...prev.round,
          chronoSpinSpeed: speed,
        },
      }));
    },
    [commitState]
  );

  const setGame3SortingDuration = useCallback(
    (seconds: 90 | 120 | 150) => {
      commitState((prev) => ({
        ...prev,
        round: {
          ...prev.round,
          durationSeconds: seconds,
          ...(prev.round.status === 'IDLE' || prev.round.isTimerRunning === false
            ? { timerRemainingMs: seconds * 1000 }
            : {}),
          ...(prev.round.toyFactory
            ? {
                toyFactory: {
                  ...prev.round.toyFactory,
                  sortingDurationSec: seconds,
                },
              }
            : {}),
        },
      }));
    },
    [commitState]
  );

  const setGameMode = useCallback(
    (mode: GameMode) => {
      const targetMode: GameMode = mode === 'demo' ? 'demo' : 'live';
      commitState((prev) => {
        if ((prev.gameMode || 'live') === targetMode) return prev;
        if (targetMode === 'demo') saveLiveQuestionEdits(prev);
        const bank = targetMode === 'live' ? getEditedLiveQuestions() : getQuestionsForMode('demo');
        let nextRound: RoundConfig = {
          ...prev.round,
          status: 'IDLE',
          timerStartedAt: null,
          timerEndAt: null,
          rewardsApplied: false,
          offlineChairsAwarded: false,
          elfArmed: undefined,
          offlineChairsAwardedDelta: undefined,
          chairAssignments: undefined,
        };

        if (prev.round.gameStage === 'POLL_MINE') {
          const sub = prev.round.eightDoorsSubRound || 'SUB1_SURVIVAL';
          const matched = findDefaultGame1PresetForSubRound(bank.presets, sub);
          if (matched) {
            nextRound = {
              ...createRoundFromPreset(matched),
              eightDoorsSubRound: sub,
              status: 'IDLE',
              briefingOpen: false,
            };
          }
        } else if (prev.round.gameStage === 'TIMEJINX') {
          const sub = prev.round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
          const matched = getChronoPresetsForSubRound(bank.presets, sub)[0] || bank.game2Presets[0];
          if (matched) {
            nextRound = {
              ...createRoundFromPreset(matched),
              chronoSubRound: sub,
              chronoPhase: sub === 'CHRONO_SUB2_TRAP' ? 'SPIN_WHEEL' : 'YEAR_GUESS',
              status: 'IDLE',
              briefingOpen: false,
            };
          }
        } else if (prev.round.gameStage === 'QUIXORT' && prev.round.toyFactory) {
          nextRound = {
            ...nextRound,
            toyFactory: {
              ...prev.round.toyFactory,
              usedDatasetIds: [],
              selectedDatasetId: null,
              phase: 'TOPIC_SELECT',
              prepEndsAt: null,
              assignments: [],
              revealSlots: [],
              mysterySpotlightActive: false,
              game3CardsUnlocked: false,
            },
          };
        } else if (prev.round.gameStage === 'TRIVIA_MURDER' && prev.round.lastMan) {
          const lms = structuredClone(prev.round.lastMan);
          if (lms.phase.startsWith('PART2_')) {
            lms.part2QuestionOrder = buildBalancedPart2QuestionDeck(bank.lastManPart2Questions);
            lms.part2QuestionIndex = 0;
            const q2 = getPart2QuestionByIndex(
              bank.lastManPart2Questions,
              lms.part2QuestionIndex,
              lms.part2QuestionOrder
            );
            lms.phase = 'PART2_INTRO';
            nextRound = {
              ...nextRound,
              questionText: q2.clueText,
              choiceCount: q2.choices.length,
              choices: q2.choices.map((c) => ({
                key: c.key,
                label: c.label,
                isCorrect: c.key === q2.correctKey,
              })),
              correctChoices: [q2.correctKey],
              lastMan: lms,
            };
          } else {
            const q1 = bank.lastManPart1Questions[(Math.max(1, lms.part1Round) - 1) % bank.lastManPart1Questions.length];
            nextRound = {
              ...nextRound,
              questionText: q1.questionText,
              choiceCount: q1.choices.length,
              choices: q1.choices.map((c) => ({
                key: c.key,
                label: c.label,
                isCorrect: c.key === q1.correctKey,
              })),
              correctChoices: [q1.correctKey],
              lastMan: lms,
            };
          }
        }

        return {
          ...prev,
          gameMode: targetMode,
          submissions: {},
          buzzerQueue: [],
          presets: structuredClone(bank.presets),
          toyFactoryDatasets: structuredClone(bank.toyFactoryDatasets),
          lastManPart1Questions: structuredClone(bank.lastManPart1Questions),
          lastManPart2Questions: structuredClone(bank.lastManPart2Questions),
          round: nextRound,
        };
      });
    },
    [commitState]
  );

  const forceSyncAllScreens = useCallback(() => {
    if (clientRoleRef.current !== 'HOST') return;
    const prev = stateRef.current;
    const nextVersion = Math.max(prev.stateVersion || 0, prev.version || 0) + 100;
    const nextRosterVersion = (prev.rosterVersion || 0) + 1;
    const now = Date.now();
    const stamped: KrampusGameState = {
      ...prev,
      version: nextVersion,
      stateVersion: nextVersion,
      rosterVersion: nextRosterVersion,
      updatedAt: now,
      serverTimestamp: now,
    };
    stateRef.current = stamped;
    setState(stamped);
    broadcastAuthoritativeState(stamped);
    broadcastRosterSync(stamped);
  }, [broadcastAuthoritativeState, broadcastRosterSync]);

  const toggleTeamTokenLock = useCallback((enabled: boolean) => {
    if (clientRoleRef.current !== 'HOST') return;
    const prev = stateRef.current;
    const nextState = stampNextState(
      prev,
      {
        ...prev,
        teamSessionTokens: prev.teamSessionTokens || createInitialTeamSessionTokens(),
        teamTokenLockEnabled: enabled,
        securityWarnings: enabled ? prev.securityWarnings : [],
      },
      Date.now()
    );
    stateRef.current = nextState;
    setState(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // ignore
    }
    broadcastAuthoritativeState(nextState);
  }, [broadcastAuthoritativeState]);

  const ensureTeamSessionTokens = useCallback(() => {
    if (clientRoleRef.current !== 'HOST') return;
    const prev = stateRef.current;
    const existing: Partial<Record<TeamId, string>> = prev.teamSessionTokens || {};
    const hasAllTokens = TEAM_ORDER.every((tid) => Boolean(existing[tid]));
    if (hasAllTokens) return;
    const defaults = createInitialTeamSessionTokens();
    const merged: Record<TeamId, string> = {
      team1: existing.team1 || defaults.team1,
      team2: existing.team2 || defaults.team2,
      team3: existing.team3 || defaults.team3,
      team4: existing.team4 || defaults.team4,
    };
    const nextState = stampNextState(
      prev,
      {
        ...prev,
        teamSessionTokens: merged,
      },
      Date.now()
    );
    stateRef.current = nextState;
    setState(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // ignore
    }
    broadcastAuthoritativeState(nextState);
  }, [broadcastAuthoritativeState]);

  const rotateTeamSessionToken = useCallback((teamId: TeamId) => {
    if (clientRoleRef.current !== 'HOST') return;
    const prev = stateRef.current;
    const currentTokens = prev.teamSessionTokens || createInitialTeamSessionTokens();
    const nextToken = generateTeamSessionToken();
    const nextState = stampNextState(
      prev,
      {
        ...prev,
        teamSessionTokens: {
          ...currentTokens,
          [teamId]: nextToken,
        },
      },
      Date.now()
    );
    stateRef.current = nextState;
    setState(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // ignore
    }
    broadcastAuthoritativeState(nextState);
  }, [broadcastAuthoritativeState]);

  const sendPlayerHeartbeat = useCallback(
    (teamId: TeamId) => {
      const now = Date.now();
      const event: PlayerActionEvent = {
        type: 'PLAYER_HEARTBEAT',
        teamId,
        payload: {},
        clientTimestamp: now,
        actionId: createActionId(teamId, 'PLAYER_HEARTBEAT', now),
        teamToken: getStoredTeamSessionToken(teamId) || undefined,
      };
      sendPlayerActionOverTransport(event);
    },
    [createActionId, sendPlayerActionOverTransport]
  );

  const unlockTeamDevice = useCallback(
    (teamId: TeamId) => {
      rotateTeamSessionToken(teamId);
      setTeamHeartbeats((prev) => {
        const next = { ...prev };
        delete next[teamId];
        return next;
      });
    },
    [rotateTeamSessionToken]
  );

  const undoHostTransition = useCallback((): boolean => {
    if (clientRoleRef.current !== 'HOST') return false;
    const stack = hostUndoStackRef.current;
    if (stack.length === 0) return false;
    const restored = stack[stack.length - 1];
    hostUndoStackRef.current = stack.slice(0, -1);
    setUndoCount(hostUndoStackRef.current.length);
    commitState((prev) => restoreHostSnapshot(restored, prev), { skipUndo: true });
    return true;
  }, [commitState]);

  const toggleGlobalRulesOverlay = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => ({
      ...prev,
      round: toggleRulesOverlayWithTimerPause(prev.round, now),
    }));
  }, [commitState, getAuthoritativeNow]);

  const toggleIntermission = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => ({
      ...prev,
      round: toggleIntermissionWithTimerPause(prev.round, now),
    }));
  }, [commitState, getAuthoritativeNow]);

  const pauseActiveTimer = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => ({
      ...prev,
      round: pauseRoundTimerState(prev.round, now),
    }));
  }, [commitState, getAuthoritativeNow]);

  const resumeActiveTimer = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => ({
      ...prev,
      round: resumeRoundTimerState(prev.round, now),
    }));
  }, [commitState, getAuthoritativeNow]);

  const extendActiveTimer = useCallback(
    (seconds: number) => {
      const now = getAuthoritativeNow();
      commitState((prev) => {
        if (!canExtendRoundTimer(prev.round, now)) return prev;
        const cleanedSubmissions: typeof prev.submissions = {};
        for (const [tid, sub] of Object.entries(prev.submissions || {})) {
          if (sub && !sub.isAutoTimeout) {
            cleanedSubmissions[tid as TeamId] = sub;
          }
        }
        return {
          ...prev,
          submissions: cleanedSubmissions,
          round: extendRoundTimerState(prev.round, seconds, now),
        };
      });
    },
    [commitState, getAuthoritativeNow]
  );

  const cutActiveTimer = useCallback(
    (seconds: number) => {
      const now = getAuthoritativeNow();
      commitState((prev) => {
        const round = cutRoundTimerState(prev.round, seconds, now);
        return round === prev.round ? prev : { ...prev, round };
      });
    },
    [commitState, getAuthoritativeNow]
  );

  const expireActiveTimerNow = useCallback(() => {
    const now = getAuthoritativeNow();
    commitState((prev) => {
      const picking = startAutoPick(prev, now);
      if (picking) return picking;
      return {
        ...prev,
        round: expireRoundTimerState(prev.round),
      };
    });
  }, [commitState, getAuthoritativeNow]);

  const clearSecurityWarnings = useCallback(() => {
    if (clientRoleRef.current !== 'HOST') return;
    const nextState: KrampusGameState = {
      ...stateRef.current,
      securityWarnings: [],
    };
    stateRef.current = nextState;
    setState(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // ignore
    }
    broadcastAuthoritativeState(nextState);
  }, [broadcastAuthoritativeState]);

  const resetAllGameData = useCallback(() => {
    // An open GM page holds the game, and would write the old one back over a reset from elsewhere
    if (clientRoleRef.current !== 'HOST') bcRef.current?.postMessage({ type: 'RESET_GAME' });
    markPlayed();
    const prev = stateRef.current;
    const activeMode: GameMode = prev.gameMode === 'demo' ? 'demo' : 'live';
    // A reset clears what was played, not the questions the GM prepared
    if (activeMode === 'live') saveLiveQuestionEdits(prev);
    const bank = activeMode === 'live' ? getEditedLiveQuestions() : getQuestionsForMode('demo');
    const nextRaw: KrampusGameState = {
      ...INITIAL_GAME_STATE,
      gameMode: activeMode,
      displayMode: prev.displayMode || 'projector',
      teams: clearTeamsForNewGame(prev.teams),
      rosterVersion: prev.rosterVersion || 1,
      presets: structuredClone(bank.presets),
      toyFactoryDatasets: structuredClone(bank.toyFactoryDatasets),
      lastManPart1Questions: structuredClone(bank.lastManPart1Questions),
      lastManPart2Questions: structuredClone(bank.lastManPart2Questions),
      round: {
        ...createRoundFromPreset(bank.presets[0]),
        gameStage: 'LOBBY',
        title: 'THE KRAMPUS EVE - มหากาพย์การเอาชีวิตรอดในคืนคริสต์มาสอีฟ',
        subtitle: 'รอ Sub-GM ประจำแก๊งลงทะเบียนเข้าสู่คฤหาสน์ครามปุส...',
      },
      teamSessionTokens: prev.teamSessionTokens ? createInitialTeamSessionTokens() : undefined,
      teamTokenLockEnabled: prev.teamTokenLockEnabled,
      securityWarnings: [],
      serverTimestamp: Date.now(),
    };
    const stamped = stampNextState(prev, nextRaw, Date.now());
    stateRef.current = stamped;
    setState(stamped);
    broadcastAuthoritativeState(stamped, true);
  }, [broadcastAuthoritativeState]);

  resetAllGameDataRef.current = resetAllGameData;

  const resetTeamRostersToDefault = useCallback(() => {
    commitState((prev) => {
      const nextTeams = structuredClone(prev.teams);
      for (const tid of TEAM_ORDER) {
        const members = buildDefaultTeamMembers(tid);
        nextTeams[tid] = {
          ...nextTeams[tid],
          members,
          roster: members.map((m) => m.name),
          subGm: buildDefaultTeamSubGm(tid),
        };
      }
      return {
        ...prev,
        teams: nextTeams,
        rosterVersion: (prev.rosterVersion || 0) + 1,
      };
    });
  }, [commitState]);

  const applyEmergencyState = useCallback(
    (nextRaw: KrampusGameState) => {
      const prev = stateRef.current;
      const sanitized = sanitizeGameState(nextRaw);
      const stamped = stampNextState(prev, sanitized, Date.now());
      stateRef.current = stamped;
      setState(stamped);
      broadcastAuthoritativeState(stamped, true);
    },
    [broadcastAuthoritativeState]
  );

  // Register global Layer-3 Live Operator Emergency Rescue bridge for StageErrorBoundary
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.__KRAMPUS_RESCUE__ = {
      autoRepair: () => {
        if (clientRoleRef.current === 'HOST') {
          commitState((prev) => sanitizeGameState(structuredClone(prev)), { skipUndo: true });
        } else {
          setState((prev) => sanitizeGameState(prev));
          requestManualSync();
        }
      },
      safeUndo: () => {
        if (clientRoleRef.current !== 'HOST') return false;
        const stack = hostUndoStackRef.current;
        if (!stack || stack.length === 0) return false;
        const snapshot = stack[stack.length - 1];
        hostUndoStackRef.current = stack.slice(0, -1);
        setUndoCount(hostUndoStackRef.current.length);
        const restored = restoreHostSnapshot(
          sanitizeGameState(structuredClone(snapshot)),
          stateRef.current
        );
        const stamped = stampNextState(stateRef.current, restored, Date.now());
        stateRef.current = stamped;
        setState(stamped);
        broadcastAuthoritativeState(stamped);
        return true;
      },
      forceNextPhase: () => {
        if (clientRoleRef.current !== 'HOST') return;
        commitState((prev) => {
          const next = sanitizeGameState(structuredClone(prev));
          next.round.status = 'IDLE';
          next.round.isTimerRunning = false;
          next.round.timerStartedAt = null;
          next.round.timerEndAt = null;
          next.round.briefingOpen = false;
          if (next.round.gameStage === 'TIMEJINX' && next.round.chronoSubRound === 'CHRONO_SUB2_TRAP') {
            next.round.chronoPhase = 'YEAR_GUESS';
          } else if (next.round.gameStage === 'TRIVIA_MURDER' && next.round.lastMan) {
            if (
              next.round.lastMan.phase === 'PART1_MINIGAME' ||
              next.round.lastMan.phase === 'MINIGAME_RULES' ||
              next.round.lastMan.phase === 'PART1_MINIGAME_POSTER' ||
              next.round.lastMan.phase === 'PART1_BARGAIN'
            ) {
              next.round.lastMan.phase = 'PART1_TRIVIA';
              next.round.lastMan.part1Round = Math.min(5, (next.round.lastMan.part1Round || 1) + 1);
            } else if (next.round.lastMan.phase.startsWith('PART2_')) {
              next.round.lastMan.phase = 'PART2_QUESTION';
              next.round.lastMan.part2QuestionIndex = (next.round.lastMan.part2QuestionIndex || 0) + 1;
            } else {
              next.round.lastMan.phase = 'PART1_TRIVIA';
            }
          }
          return next;
        });
      },
      safeHub: () => {
        if (clientRoleRef.current !== 'HOST') return;
        commitState((prev) => {
          const next = sanitizeGameState(structuredClone(prev));
          return {
            ...next,
            showLeaderboardOverlay: false,
            storySlideIndex: 1,
            round: {
              ...next.round,
              gameStage: 'LOBBY',
              status: 'IDLE',
              isTimerRunning: false,
              timerStartedAt: null,
              timerEndAt: null,
              briefingOpen: false,
            },
          };
        });
      },
      resyncFromHost: () => {
        setState((prev) => sanitizeGameState(prev));
        requestManualSync();
      },
    };
    return () => {
      delete window.__KRAMPUS_RESCUE__;
    };
  }, [commitState, broadcastAuthoritativeState, requestManualSync]);

  return (
    <GameContext.Provider
      value={{
        state,
        clientRole,
        isHost,
        pendingActions,
        actionSyncError,
        clearActionSyncError,
        lanIp,
        connectionMode,
        isConnected,
        syncStalled,
        requestManualSync,
        serverTimeOffset: 0,
        getAuthoritativeNow,
        supabaseConfig,
        saveSupabaseConfig,
        registerTeam,
        submitTeamAnswer,
        clearTeamSubmission,
        knockMansionDoor,
        pressTeamBuzzer,
        startMansionGame,
        openMansionHall,
        loadPreset,
        updatePreset,
        launchFreestyle,
        updateRoundConfig,
        updateChoiceOption,
        toggleDoorOpened,
        shuffleDoors,
        bailoutNiceShield,
        submitSnakeDraftPick,
        submitPollMinePick,
        betOnDoor,
        castDoorCurse,
        setStairsRun,
        setStairsBribe,
        hauntOnStairs,
        pullOnStairs,
        setGame1TurnDuration,
        undoTeamSnakePick,
        setGame1DoorRevealMode,
        saveGame1PresetEdits,
        resetGame1PresetsToDefault,
        revealAllDoors,
        finishEightDoorsGame,
        switchEightDoorsSubRound,
        switchChronoSubRound,
        spinChronoWheel,
        unlockChronoWheelTeam,
        settleChronoWheelSpin,
        setChronoForcedGachaEffect,
        startChronoEventSpin,
        drawChronoBrutalEvent,
        openChronoPreTrapWarning,
        startChronoTacticalAllocatePhase,
        revealChronoTacticalPhase,
        toggleChronoShowTacticalReveal,
        launchChronoTrapGuessPhase,
        placeChronoTraps,
        claimChronoYear,
        finishChronoGame,
        setChronoDemoOpen,
        assignOfflineChair,
        toggleOfflineChairTeam,
        confirmGangChair,
        clearAllOfflineChairs,
        calculateAndAwardOfflineChairs,
        startToyFactoryGame,
        advanceFromToyFactoryRoleAnnounce,
        toggleGame3CardsUnlocked,
        toggleGame3ImageZoom,
        selectToyFactoryDataset,
        startToyFactoryMemorize,
        beginToyFactoryMemorizeTimer,
        startToyFactoryActionPhase,
        beginToyFactoryActionTimer,
        triggerToyFactoryBlackout,
        submitToyFactorySaboteurSort,
        enterToyFactoryRevealPhase,
        judgeToyFactorySlot,
        revealAllToyFactorySlots,
        revealToyFactoryMystery,
        finalizeToyFactoryRound,
        nextToyFactoryRound,
        updateToyFactoryDataset,
        finishToyFactoryGame,
        startLastManStandingGame,
        prepareLastManPart1Round,
        startLastManPart1Trivia,
        revealLastManPart1Trivia,
        autoResolveMiseryPull,
        enterLastManBlackMarket,
        startLastManBargain,
        closeLastManBargainStep,
        enterLastManMinigamePoster,
        enterLastManMinigameRules,
        enterLastManMinigame,
        rollKrampusDeathDice,
        revealLastManMinigame,
        openLastManAmidakujiSummary,
        advanceFromLastManMinigame,
        collectLastManGreedTax,
        triggerLastManFreezeWarning,
        startLastManPart2Escape,
        openLastManPart2StaircasePreview,
        previewLastManPart2Question,
        openLastManPart2Question,
        revealLastManPart2Question,
        nextLastManPart2Question,
        updateLastManPart1Question,
        updateLastManPart2Question,
        lmsSoulSacrifice,
        lmsMiseryPull,
        lmsBuyItem,
        buyExtraTime,
        askElf,
        closeElfIntro,
        placeElfBid,
        runElfAuction,
        countOpeningChildren,
        toggleElfHelper,
        finishAutoPick,
        lmsMinigameAction,
        lmsUseJetpack,
        finishLastManStandingGame,
        resolveSubRound2Auction,
        startTimer,
        pauseTimer,
        resetTimer,
        lockRound,
        revealRound,
        resetRoundSubmissions,
        adjustCoins,
        setExactCoins,
        adjustShields,
        adjustCandles,
        adjustLmsHearts,
        adjustLmsStep,
        toggleKillingFloor,
        updateTeamProfile,
        updateAllTeamProfiles,
        undoLastTransaction,
        autoApplyRoundScoring,
        setShowLeaderboardOverlay,
        closeLeaderboardAndReturnToMap,
        setDisplayMode,
        setDisplayZoom,
        setGameMode,
        setStorySlideIndex,
        setProfileLocked,
        openQuestionPreview,
        advanceGame1SnakeTurn,
        enterGame1Summary,
        setGame2SpinSpeed,
        setGame3SortingDuration,
        forceSyncAllScreens,
        toggleTeamTokenLock,
        ensureTeamSessionTokens,
        rotateTeamSessionToken,
        clearSecurityWarnings,
        setShowQrOverlay,
        setGameStage,
        triggerKrampusAlert,
        triggerSoundboardSfx,
        setImageOverlay,
        checkpoints,
        saveCheckpoint,
        restoreCheckpoint,
        toggleSound,
        toggleBgm,
        silenceAllAudio,
        resetAllGameData,
        resetTeamRostersToDefault,
        applyEmergencyState,
        undoCount,
        undoHostTransition,
        toggleGlobalRulesOverlay,
        toggleIntermission,
        pauseActiveTimer,
        resumeActiveTimer,
        extendActiveTimer,
        cutActiveTimer,
        adjustChronoItem,
        expireActiveTimerNow,
        teamHeartbeats,
        sendPlayerHeartbeat,
        unlockTeamDevice,
        hostLeaseStatus,
        authorizeHost,
        takeOverHost,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
