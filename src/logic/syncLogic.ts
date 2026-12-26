import { getTeamSeals } from './deviceLock';
import {
  ChoiceOption,
  ChronoGachaEffectId,
  ClientRole,
  CoinTransaction,
  GameMode,
  KrampusGameState,
  LastManPart1Question,
  LastManPart2Question,
  LastManShopItemId,
  PendingPlayerAction,
  PlayerActionEvent,
  RoundConfig,
  Team,
  TeamId,
  TeamMember,
  ToyFactoryDataset,
} from '../types/game';
import { findTeamUsingName } from './teamName';
import {
  compactMembersForWire,
  hydrateMembersFromWire,
  WireTeamMember,
} from './rosterLogic';
import { isMemberAllowed, toDepartmentName } from './memberRules';
import {
  createInitialLastManState,
  createRoundFromPreset,
  INITIAL_GAME_STATE,
  INITIAL_TEAMS,
  TEAM_ORDER,
  getActiveTeamIds,
} from '../data/initialData';
import { getQuestionsForMode, mergeById } from './questionModeLogic';
import { sanitizeGameState } from './sanitizeState';
import {
  applyChronoClaimToState,
  applyChronoTrapsToState,
  applyChronoWheelSpinToState,
  settleChronoWheelSpinToState,
  snapAndValidateChronoYear,
} from './chronoLogic';
import {
  applyAdminSnakePickOverride,
  applyBailoutToState,
  applySnakePickToState,
} from './doorsLogic';
import {
  applyBuyExtraTime,
  endExtraTimeAfterAnswer,
  isAnswerBlockedByExtraTime,
} from './extraTime';
import { applyPollMinePick } from './pollMine';
import { getPart2QuestionByIndex } from './game4';
import { areAllActiveTeamsSubmitted } from './adminFlowLogic';
import {
  applyLmsBuyItem,
  applyLmsMinigameAction,
  applyLmsMiseryPull,
  applyLmsSoulSacrifice,
  applyLmsUseJetpack,
} from './lastManLogic';
import { getRopeOwner, packAmidakuji, unpackAmidakuji } from './amidakuji';
import { castDoorCurse, placeDoorBet } from './doorPranks';
import { pressElf } from './elfPress';
import { knockMansionDoor } from './mansionDoor';
import { hauntOnStairs, pullOnStairs, setStairsBribe, setStairsRun } from './stairsPranks';
import {
  applyToyDatasetSelection,
  applyToyFactoryBlackout,
  applyToyFactorySaboteurSort,
  isToyFactoryWildcard,
} from './toyFactoryLogic';

const ROUND_SCOPED_ACTIONS = new Set<PlayerActionEvent['type']>([
  'SUBMIT_ANSWER',
  'PRESS_BUZZER',
  'SNAKE_PICK',
  'SPIN_WHEEL',
  'PLACE_CHRONO_TRAPS',
  'CLAIM_CHRONO_YEAR',
  'SELECT_TOY_DATASET',
  'TOY_BLACKOUT',
  'TOY_SABOTEUR_SORT',
  'BUY_EXTRA_TIME',
  'KNOCK_MANSION_DOOR',
  'DOOR_BET',
  'DOOR_CURSE',
  'STAIRS_RUN',
  'STAIRS_BRIBE',
  'STAIRS_HAUNT',
  'STAIRS_PULL',
  'USE_ELF',
]);

/** Single canonical urgency threshold (seconds) shared by red urgency borders & countdown warning ticks. */
export const URGENT_THRESHOLD_SEC = 10;

/**
 * Single canonical roundId helper shared by Host (`STATE_SYNC` & validation)
 * and `/play` (`PLAYER_ACTION`) across Lobby, Games 1–4, and Finale.
 */
export function getCanonicalRoundId(state: Pick<KrampusGameState, 'round'>): string {
  const r = state?.round;
  if (!r) return 'round-1';
  if (typeof r.id === 'string' && r.id.trim().length > 0) {
    return r.id;
  }
  const sub =
    r.gameStage === 'POLL_MINE'
      ? r.eightDoorsSubRound || 'SUB1_SURVIVAL'
      : r.gameStage === 'TIMEJINX'
      ? `${r.chronoSubRound || 'CHRONO_SUB1_CLASSIC'}-${r.chronoPhase || 'YEAR_GUESS'}`
      : r.gameStage === 'QUIXORT'
      ? `g3-r${r.toyFactory?.roundIndex ?? 1}-${r.toyFactory?.phase ?? 'TOPIC_SELECT'}`
      : r.gameStage === 'TRIVIA_MURDER'
      ? `g4-${r.lastMan?.phase ?? 'PART1_TRIVIA'}-r${r.lastMan?.part1Round ?? 1}-p2q${r.lastMan?.part2QuestionIndex ?? 0}`
      : r.gameStage || 'LOBBY';
  return `${r.gameStage || 'LOBBY'}:${sub}`;
}

/**
 * Resolves the authoritative client role from browser URL pathname and hash.
 * Only `/admin` (or `/host`) may mutate and broadcast full game state.
 */
export function resolveClientRole(pathname: string, hash: string = ''): ClientRole {
  const cleanHash = hash.replace(/^#/, '').split('?')[0].toLowerCase();
  const cleanPath = (pathname || '').toLowerCase();
  const activePath = cleanHash || cleanPath;

  if (activePath.startsWith('/admin') || activePath.startsWith('/host')) {
    return 'HOST';
  }
  if (activePath.startsWith('/display') || activePath.startsWith('/projector')) {
    return 'DISPLAY';
  }
  if (activePath.startsWith('/play') || activePath.startsWith('/controller')) {
    return 'PLAYER';
  }
  return 'HOME';
}

/**
 * Strict monotonic version gate for incoming `STATE_SYNC` packets.
 * Rejects any packet whose `stateVersion` is less than or equal to the current state.
 */
export function shouldAcceptIncomingState(
  current: KrampusGameState,
  incoming: KrampusGameState
): boolean {
  if (!incoming || !incoming.teams || !incoming.round) {
    return false;
  }
  const currentVersion = current.stateVersion ?? current.version ?? 0;
  const incomingVersion = incoming.stateVersion ?? incoming.version ?? 0;
  if (incomingVersion <= currentVersion) {
    return false;
  }
  return true;
}

/**
 * Stamps a new authoritative state version strictly incremented from `prev`.
 * Guarantees monotonicity even across full resets.
 */
export function stampNextState(
  prev: KrampusGameState,
  next: KrampusGameState,
  nowMs: number
): KrampusGameState {
  const nextVersion = Math.max(prev.stateVersion || 0, prev.version || 0) + 1;
  return {
    ...next,
    version: nextVersion,
    stateVersion: nextVersion,
    updatedAt: nowMs,
    serverTimestamp: nowMs,
  };
}

/**
 * Initializes non-host clients (`/play`, `/display`) at version 0 so they
 * wait for Host's authoritative `STATE_SYNC` (`stateVersion >= 1`) rather
 * than hydrating stale data from `localStorage`.
 */
export function createUnhydratedClientState(base: KrampusGameState): KrampusGameState {
  const cloned = structuredClone(base);
  return {
    ...cloned,
    version: 0,
    stateVersion: 0,
    updatedAt: 0,
    serverTimestamp: 0,
  };
}

/**
 * Computes remaining countdown seconds locally from `timerEndAt` without broadcasting every second.
 */
export function computeSecondsLeft(
  timerEndAt: number | null | undefined,
  nowMs: number
): number {
  if (typeof timerEndAt !== 'number') {
    return 0;
  }
  return Math.max(0, Math.ceil((timerEndAt - nowMs) / 1000));
}

const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a random 6-character uppercase alphanumeric session token for a team.
 */
export function generateTeamSessionToken(): string {
  let token = '';
  for (let i = 0; i < 6; i++) {
    token += TOKEN_ALPHABET[Math.floor(Math.random() * TOKEN_ALPHABET.length)];
  }
  return token;
}

/**
 * Generates an initial map of 6-character session tokens for all 4 teams.
 */
export function createInitialTeamSessionTokens(): Record<TeamId, string> {
  return {
    team1: generateTeamSessionToken(),
    team2: generateTeamSessionToken(),
    team3: generateTeamSessionToken(),
    team4: generateTeamSessionToken(),
  };
}

/**
 * Strips Host-only powers from an action that arrived from another screen, before
 * `applyPlayerAction` sees it. Phones can send any payload, so `force`, a chosen wheel wedge or a
 * chosen dice value must never be trusted. Returns null for actions no phone or projector may send.
 */
export function sanitizeRemotePlayerEvent(
  event: PlayerActionEvent,
  state: KrampusGameState
): PlayerActionEvent | null {
  if (!event || !event.type || event.type === 'CLEAR_TEAM_SUBMISSION') return null;

  const {
    force: _force,
    fromDisplay,
    forcedWedgeIndex: _forcedWedgeIndex,
    forcedEffect: _forcedEffect,
    ...payload
  } = event.payload || {};
  void _force;
  void _forcedEffect;
  void _forcedWedgeIndex;

  if (event.type === 'LMS_MINIGAME_ACTION') {
    if (payload.subType === 'DARE_TIE_SPIN') return null;
    if (payload.subType === 'DEATH_DICE') delete payload.value;
  }

  // The projector holds no team token, so it may only spin for the team whose turn it is.
  if (event.type === 'SPIN_WHEEL' && fromDisplay) {
    const r = state.round;
    const spinOrder = r.chronoSpinOrder?.length ? r.chronoSpinOrder : getActiveTeamIds(state.teams);
    const turnTeamId = r.wheelActiveTeamId || spinOrder[r.chronoSpinIndex ?? 0];
    const isOpenTurn =
      r.chronoPhase === 'SPIN_WHEEL' &&
      r.chronoSpinStatus !== 'SPINNING' &&
      r.chronoSpunWedges?.[event.teamId] === undefined &&
      (!turnTeamId || turnTeamId === event.teamId);
    if (!isOpenTurn) return null;
    return { ...event, payload: { ...payload, fromDisplay: true, force: true } };
  }

  return { ...event, payload };
}

/**
 * Pure Host-side reducer that applies an incoming `PLAYER_ACTION` event.
 * Enforces per-team session token validation (when `prev.teamSessionTokens` is set)
 * and idempotency via `processedActionIds` so retries never double-execute.
 */
export function applyPlayerAction(
  prev: KrampusGameState,
  event: PlayerActionEvent,
  hostNow: number
): {
  status: 'APPLIED' | 'DUPLICATE' | 'REJECTED';
  nextState: KrampusGameState;
  reason?: string;
} {
  if (!event || !event.teamId || !event.type) {
    return { status: 'REJECTED', nextState: prev, reason: 'INVALID_EVENT' };
  }

  const isDisplayOrSettleAction =
    event.type === 'SETTLE_WHEEL_SPIN' || Boolean(event.payload?.fromDisplay);
  const expectedToken = prev.teamSessionTokens?.[event.teamId];
  if (
    prev.teamTokenLockEnabled !== false &&
    !isDisplayOrSettleAction &&
    expectedToken &&
    event.teamToken !== expectedToken
  ) {
    return { status: 'REJECTED', nextState: prev, reason: 'INVALID_TEAM_TOKEN' };
  }

  if (event.actionId && (prev.processedActionIds || []).includes(event.actionId)) {
    return { status: 'DUPLICATE', nextState: prev };
  }

  const next = structuredClone(prev);
  next.submissions = next.submissions || {};
  next.buzzerQueue = next.buzzerQueue || [];

  const { type, teamId } = event;
  const payload = event.payload || {};

  if (
    ROUND_SCOPED_ACTIONS.has(type) &&
    event.roundId &&
    event.roundId !== getCanonicalRoundId(next) &&
    !(type === 'SUBMIT_ANSWER' && Boolean(payload.force))
  ) {
    return { status: 'REJECTED', nextState: prev, reason: 'STALE_ROUND_ID' };
  }

  if (!payload.force && isAnswerBlockedByExtraTime(next.round, type, teamId)) {
    return { status: 'REJECTED', nextState: prev, reason: 'EXTRA_TIME_TAKEN' };
  }

  let ok = false;
  let rejectReason = 'ACTION_REJECTED';

  switch (type) {
    case 'SUBMIT_ANSWER': {
      const force = Boolean(payload.force);
      if (!force && next.round.status !== 'ACTIVE') {
        rejectReason = 'ROUND_NOT_ACTIVE';
        break;
      }
      if (
        !force &&
        next.round.isTimerRunning !== false &&
        typeof next.round.timerEndAt === 'number' &&
        hostNow >= next.round.timerEndAt
      ) {
        rejectReason = 'ROUND_TIMER_EXPIRED';
        break;
      }
      if (payload.value === undefined) {
        rejectReason = 'MISSING_VALUE';
        break;
      }
      // Strict Host-side write-once immutability for Game 4 (Trivia & Part 2):
      // Reject any overwrite once a non-timeout submission is locked in!
      const existingSub = next.submissions[teamId];
      if (
        !force &&
        next.round.gameStage === 'TRIVIA_MURDER' &&
        existingSub &&
        !existingSub.isAutoTimeout
      ) {
        rejectReason = 'ALREADY_LOCKED';
        break;
      }
      let finalSubmittedValue: string | number = payload.value as string | number;
      if (
        next.round.gameStage === 'TIMEJINX' &&
        next.round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
        (next.round.chronoPhase || 'YEAR_GUESS') === 'YEAR_GUESS'
      ) {
        const validation = snapAndValidateChronoYear(
          next.round,
          teamId,
          Number(payload.value)
        );
        if (!force && !validation.isValid) {
          rejectReason = 'INVALID_TRAPPED_YEAR_PARITY_OR_STEP';
          break;
        }
        finalSubmittedValue = validation.snappedYear;
      }
      const elapsedMs = next.round.timerStartedAt
        ? Math.max(0, hostNow - next.round.timerStartedAt)
        : 0;
      next.submissions[teamId] = {
        teamId,
        value: finalSubmittedValue,
        secondaryValue:
          typeof payload.secondaryValue === 'string' ? payload.secondaryValue : undefined,
        submittedAt: hostNow,
        elapsedMs,
        locked: true,
      };
      // Auto-stop timer immediately when all active teams have submitted in simultaneous rounds
      if (areAllActiveTeamsSubmitted(next)) {
        next.round.timerStartedAt = null;
        next.round.timerEndAt = null;
        next.round.timerRemainingMs = 0;
        next.round.isTimerRunning = false;
      }
      ok = true;
      break;
    }

    case 'CLEAR_TEAM_SUBMISSION': {
      delete next.submissions[teamId];
      next.buzzerQueue = (next.buzzerQueue || [])
        .filter((b) => b.teamId !== teamId)
        .map((b, idx) => ({ ...b, rank: idx + 1 }));
      if (next.round.chronoFastFingerClaims) {
        const claims = { ...next.round.chronoFastFingerClaims };
        for (const [y, owner] of Object.entries(claims)) {
          if (owner === teamId) delete claims[y];
        }
        next.round.chronoFastFingerClaims = claims;
      }
      if (next.round.chronoTrapsPlaced && next.round.chronoTrapsPlaced[teamId]) {
        const traps = { ...next.round.chronoTrapsPlaced };
        delete traps[teamId];
        next.round.chronoTrapsPlaced = traps;
      }
      ok = true;
      break;
    }

    case 'REGISTER_TEAM': {
      const currentTeam = next.teams?.[teamId];
      if (!currentTeam) {
        rejectReason = 'TEAM_NOT_FOUND';
        break;
      }
      if (next.isProfileLocked) {
        if (currentTeam.isRegistered) {
          rejectReason = 'PROFILE_LOCKED';
          break;
        }
        // A team that missed the lock may still join, but only with the profile the Host locked in
        next.teams[teamId] = { ...currentTeam, isRegistered: true };
        ok = true;
        break;
      }
      const incomingName = typeof payload.name === 'string' ? payload.name.trim() : '';
      if (findTeamUsingName(next.teams, incomingName || currentTeam.name, teamId)) {
        rejectReason = 'TEAM_NAME_TAKEN';
        break;
      }
      const incomingIcon = typeof payload.icon === 'string' ? payload.icon : '';
      const incomingMembers = Array.isArray(payload.members)
        ? (payload.members as TeamMember[]).map((m, idx) => ({
            id: m.id || `${teamId}-m-${idx + 1}`,
            name: String(m.name || '').trim(),
            dept: toDepartmentName(m.dept),
            year: String(m.year || '').trim(),
          })).filter((m) => Boolean(m.name) && isMemberAllowed(m, currentTeam.members ?? []))
        : currentTeam.members;
      const incomingRoster =
        incomingMembers && incomingMembers.length > 0
          ? incomingMembers.map((m) => m.name)
          : Array.isArray(payload.roster)
          ? (payload.roster as string[])
          : currentTeam.roster;
      next.teams[teamId] = {
        ...currentTeam,
        name: incomingName || currentTeam.name,
        icon: incomingIcon || currentTeam.icon,
        motto: payload.motto !== undefined ? String(payload.motto) : currentTeam.motto,
        roster: incomingRoster,
        ...(incomingMembers ? { members: incomingMembers } : {}),
        isRegistered: true,
      };
      if (Array.isArray(payload.members) || Array.isArray(payload.roster)) {
        next.rosterVersion = (next.rosterVersion || 0) + 1;
      }
      ok = true;
      break;
    }

    case 'KNOCK_MANSION_DOOR': {
      ok = knockMansionDoor(next, teamId);
      if (!ok) rejectReason = 'ROUND_NOT_ACTIVE';
      break;
    }

    case 'PRESS_BUZZER': {
      const force = Boolean(payload.force);
      if (!force && next.round.status !== 'ACTIVE') {
        rejectReason = 'ROUND_NOT_ACTIVE';
        break;
      }
      if (next.buzzerQueue.some((b) => b.teamId === teamId)) {
        rejectReason = 'ALREADY_BUZZED';
        break;
      }
      const firstTime = next.buzzerQueue.length > 0 ? next.buzzerQueue[0].pressedAt : hostNow;
      const elapsedFromStartMs = next.round.timerStartedAt
        ? Math.max(0, hostNow - next.round.timerStartedAt)
        : 0;
      next.buzzerQueue.push({
        teamId,
        pressedAt: hostNow,
        deltaMs: Math.max(0, hostNow - firstTime),
        elapsedFromStartMs,
        rank: next.buzzerQueue.length + 1,
      });
      ok = true;
      break;
    }

    case 'BAILOUT_SHIELD': {
      ok = applyBailoutToState(next, teamId, hostNow);
      break;
    }

    case 'SNAKE_PICK': {
      const doorKey = String(payload.doorKey || '');
      ok = payload.force
        ? applyAdminSnakePickOverride(next, teamId, doorKey, hostNow)
        : applySnakePickToState(next, teamId, doorKey, hostNow);
      break;
    }

    case 'POLL_MINE_PICK': {
      const doorKey =
        payload.doorKey === null || payload.doorKey === undefined
          ? null
          : String(payload.doorKey);
      const res = applyPollMinePick(next, teamId, doorKey, hostNow, payload.isDouble === true);
      ok = res.applied;
      if (res.applied) {
        next.teams = res.nextState.teams;
        next.round = res.nextState.round;
      }
      break;
    }

    case 'DOOR_BET': {
      ok = placeDoorBet(next.round, teamId, payload.bet);
      break;
    }

    case 'DOOR_CURSE': {
      ok = castDoorCurse(next.round, teamId, payload.target);
      break;
    }

    case 'PLAYER_HEARTBEAT': {
      ok = true;
      break;
    }

    case 'SPIN_WHEEL': {
      const spinRes = applyChronoWheelSpinToState(next, teamId, hostNow, {
        force: Boolean(payload.force),
        deferSettle: Boolean(payload.deferSettle),
        forcedWedgeIndex:
          typeof payload.forcedWedgeIndex === 'number' ? payload.forcedWedgeIndex : undefined,
        forcedEffect: payload.forcedEffect as ChronoGachaEffectId | undefined,
      });
      ok = spinRes.ok;
      break;
    }

    case 'SETTLE_WHEEL_SPIN': {
      ok = settleChronoWheelSpinToState(next);
      break;
    }

    case 'PLACE_CHRONO_TRAPS': {
      ok = applyChronoTrapsToState(
        next,
        teamId,
        (payload.allocations as Partial<Record<TeamId, number>>) || {},
        hostNow,
        Boolean(payload.force),
        typeof payload.shieldsToActivate === 'number' ? payload.shieldsToActivate : undefined
      );
      break;
    }

    case 'CLAIM_CHRONO_YEAR': {
      ok = applyChronoClaimToState(
        next,
        teamId,
        Number(payload.year),
        hostNow,
        Boolean(payload.force)
      );
      break;
    }

    case 'SELECT_TOY_DATASET': {
      ok = applyToyDatasetSelection(
        next,
        teamId,
        String(payload.datasetId || ''),
        hostNow,
        Boolean(payload.force),
        typeof payload.boxIndex === 'number' ? payload.boxIndex : undefined
      );
      break;
    }

    case 'TOY_BLACKOUT': {
      ok = applyToyFactoryBlackout(next, teamId, hostNow, Boolean(payload.force));
      break;
    }

    case 'TOY_SABOTEUR_SORT': {
      const ordered = Array.isArray(payload.orderedItemIds)
        ? payload.orderedItemIds.map(String)
        : [];
      ok = applyToyFactorySaboteurSort(next, teamId, ordered, hostNow, Boolean(payload.force));
      break;
    }

    case 'LMS_SOUL_SACRIFICE': {
      ok = applyLmsSoulSacrifice(next, teamId, hostNow);
      break;
    }

    case 'LMS_MISERY_PULL': {
      ok = applyLmsMiseryPull(next, teamId, payload.targetTeamId as TeamId, hostNow);
      break;
    }

    case 'LMS_BUY_ITEM': {
      ok = applyLmsBuyItem(
        next,
        teamId,
        payload.itemId as LastManShopItemId,
        payload.targetTeamId as TeamId | undefined,
        hostNow
      );
      break;
    }

    case 'LMS_MINIGAME_ACTION': {
      const force = Boolean(payload.force);
      if (
        !force &&
        (next.round.status !== 'ACTIVE' ||
          (next.round.isTimerRunning !== false &&
            typeof next.round.timerEndAt === 'number' &&
            hostNow >= next.round.timerEndAt))
      ) {
        rejectReason = 'ROUND_TIMER_EXPIRED';
        break;
      }
      ok = applyLmsMinigameAction(
        next,
        teamId,
        payload as Parameters<typeof applyLmsMinigameAction>[2],
        hostNow
      );
      if (!ok) {
        const owner =
          payload.subType === 'AMIDAKUJI_PICK_LANE' &&
          getRopeOwner(next.round.lastMan?.amidakuji?.lanePicks, Number(payload.lane));
        rejectReason = owner && owner !== teamId ? 'ROPE_TAKEN' : 'ALREADY_LOCKED';
      }
      break;
    }

    case 'LMS_USE_JETPACK': {
      ok = applyLmsUseJetpack(next, teamId, hostNow);
      break;
    }

    case 'STAIRS_RUN':
    case 'STAIRS_BRIBE':
    case 'STAIRS_HAUNT':
    case 'STAIRS_PULL': {
      const lms = next.round.lastMan;
      if (!lms) ok = false;
      else if (type === 'STAIRS_RUN') ok = setStairsRun(lms, teamId, payload.isRunning);
      else if (type === 'STAIRS_BRIBE') {
        ok = setStairsBribe(lms, teamId, next.teams[teamId].coins, payload.amount);
      } else if (type === 'STAIRS_HAUNT') ok = hauntOnStairs(next, teamId, payload.target, hostNow);
      else ok = pullOnStairs(lms, getActiveTeamIds(next.teams), teamId, payload.target, hostNow, next.teams);
      break;
    }

    case 'USE_ELF':
      ok = pressElf(next, teamId, payload.power, payload.target);
      break;

    case 'BUY_EXTRA_TIME': {
      const block = applyBuyExtraTime(next, teamId, hostNow);
      ok = !block;
      if (block) rejectReason = block;
      break;
    }
  }

  if (!ok) {
    return { status: 'REJECTED', nextState: prev, reason: rejectReason };
  }
  endExtraTimeAfterAnswer(next, type, teamId);

  if (event.actionId) {
    next.processedActionIds = [event.actionId, ...(next.processedActionIds || [])].slice(
      0,
      100
    );
  }

  return { status: 'APPLIED', nextState: next };
}

/**
 * Checks whether an in-flight `/play` pending action has been confirmed by an incoming Host `STATE_SYNC`.
 */
export function isPendingActionConfirmed(
  pending: PendingPlayerAction,
  state: KrampusGameState
): boolean {
  if (pending.actionId && state.processedActionIds?.includes(pending.actionId)) {
    return true;
  }

  if (pending.type === 'REGISTER_TEAM') {
    const team = state.teams?.[pending.teamId];
    const targetName = typeof pending.payload?.name === 'string' ? pending.payload.name.trim() : '';
    return Boolean(team?.isRegistered && (!targetName || team.name === targetName));
  }

  if (pending.roundId && pending.roundId === state.round.id) {
    if (
      pending.type === 'SUBMIT_ANSWER' ||
      pending.type === 'PLACE_CHRONO_TRAPS' ||
      pending.type === 'CLAIM_CHRONO_YEAR'
    ) {
      return Boolean(state.submissions[pending.teamId]);
    }
    if (pending.type === 'SPIN_WHEEL') {
      return (
        state.round.chronoLastSpin?.teamId === pending.teamId ||
        state.round.chronoSpunWedges?.[pending.teamId] !== undefined
      );
    }
    if (pending.type === 'SETTLE_WHEEL_SPIN') {
      return state.round.chronoSpinStatus === 'SETTLED';
    }
    if (pending.type === 'TOY_SABOTEUR_SORT') {
      return Boolean(state.round.toyFactory?.saboteurSubmissions?.[pending.teamId]);
    }
    if (pending.type === 'PRESS_BUZZER') {
      return state.buzzerQueue.some((b) => b.teamId === pending.teamId);
    }
    if (pending.type === 'SNAKE_PICK') {
      const targetKey = String(pending.payload?.doorKey || '');
      return Boolean(
        targetKey &&
          (state.round.snakeDraftPicks || []).some(
            (p) => p.teamId === pending.teamId && p.doorKey === targetKey
          )
      );
    }
  }

  return false;
}

/**
 * Determines whether an in-flight round-scoped action is now stale (round switched or locked)
 * and should be cancelled instead of retried.
 */
export function shouldCancelPendingAction(
  pending: PendingPlayerAction,
  state: KrampusGameState
): boolean {
  if (!ROUND_SCOPED_ACTIONS.has(pending.type)) {
    return false;
  }

  if (pending.roundId && state.round.id !== pending.roundId) {
    return true;
  }

  if (pending.type === 'SUBMIT_ANSWER' && pending.payload?.force === true) {
    return false;
  }

  if (pending.type === 'SPIN_WHEEL' && state.round.chronoPhase === 'SPIN_WHEEL') {
    return false;
  }

  if (state.round.status !== 'ACTIVE') {
    return true;
  }

  return false;
}

// ==========================================
// Realtime Egress Optimization: Dehydrate / Rehydrate
// ==========================================

export const SYNC_BACKOFF_DELAYS_MS = [3000, 6000, 12000] as const;
export const HOST_REQUEST_STATE_THROTTLE_MS = 2000;
export const HOST_ECONOMY_DEBOUNCE_MS = 180;
export const SYNC_MAX_TRANSACTIONS = 10;
export const SYNC_MAX_KILL_FEED = 25;
export const SYNC_MAX_PROCESSED_ACTION_IDS = 12;

export type CompactTransaction = Omit<CoinTransaction, 'prevBalances' | 'prevShields'>;

export interface CompactRoundConfig
  extends Omit<RoundConfig, 'title' | 'subtitle' | 'questionText' | 'choices' | 'targetYear'> {
  title?: string;
  subtitle?: string;
  questionText?: string;
  choices?: ChoiceOption[];
  targetYear?: number;
  /** When `choices` matches the preset's static choices, only opened door keys are sent. */
  openedDoorKeys?: string[];
  /** Compact map of doorKey -> TeamId that opened it (preserves opener attribution in < 3 KB sync). */
  openedDoorOwners?: Partial<Record<string, TeamId>>;
}

export interface CompactSyncState
  extends Omit<
    KrampusGameState,
    | 'presets'
    | 'toyFactoryDatasets'
    | 'lastManPart1Questions'
    | 'lastManPart2Questions'
    | 'transactions'
    | 'round'
    | 'teams'
    | 'teamSessionTokens'
    | 'securityWarnings'
    | 'defaultRosters'
  > {
  teams: Record<
    TeamId,
    Omit<Partial<Team>, 'members'> &
      Pick<Team, 'id' | 'coins' | 'shields'> & {
        m?: WireTeamMember[];
      }
  >;
  round: CompactRoundConfig;
  transactions: CompactTransaction[];
  /** Only included if Host actually edited/added Toy Factory datasets vs initialData.ts */
  toyFactoryDatasetOverrides?: ToyFactoryDataset[];
  /** Only included if Host actually edited/added Game 4 Part 1 questions vs initialData.ts */
  lastManPart1QuestionOverrides?: LastManPart1Question[];
  /** Only included if Host actually edited/added Game 4 Part 2 questions vs initialData.ts */
  lastManPart2QuestionOverrides?: LastManPart2Question[];
}

function buildBankLookupMaps(mode: GameMode) {
  const bank = getQuestionsForMode(mode);
  return {
    bank,
    presetById: new Map(bank.presets.map((p) => [p.id, p])),
    toyDatasetJsonById: new Map(bank.toyFactoryDatasets.map((d) => [d.id, JSON.stringify(d)])),
    lmsP1JsonById: new Map(bank.lastManPart1Questions.map((q) => [q.id, JSON.stringify(q)])),
    lmsP2JsonById: new Map(bank.lastManPart2Questions.map((q) => [q.id, JSON.stringify(q)])),
  };
}

const BANK_MAPS_BY_MODE = {
  live: buildBankLookupMaps('live'),
  demo: buildBankLookupMaps('demo'),
} as const;

function choicesMatchPresetStatic(
  currentChoices: ChoiceOption[] | undefined,
  presetChoices: ChoiceOption[] | undefined
): boolean {
  if (!currentChoices || !presetChoices) return false;
  if (currentChoices.length !== presetChoices.length) return false;
  for (let i = 0; i < currentChoices.length; i++) {
    const a = currentChoices[i];
    const b = presetChoices[i];
    if (
      a.key !== b.key ||
      a.label !== b.label ||
      a.rank !== b.rank ||
      a.votes !== b.votes ||
      Boolean(a.isCorrect) !== Boolean(b.isCorrect) ||
      Boolean(a.isTrap) !== Boolean(b.isTrap)
    ) {
      return false;
    }
  }
  return true;
}

function sanitizeChoiceForSync(
  choice: ChoiceOption,
  isRevealed: boolean
): ChoiceOption {
  // What is behind an opened door is on the big screen already
  if (isRevealed || choice.isOpened) {
    return choice;
  }
  const { rank: _r, votes: _v, isCorrect: _c, isTrap: _t, ...publicChoice } = choice;
  void _r;
  void _v;
  void _c;
  void _t;
  return publicChoice;
}

/**
 * Strips all static/preset data already present in `src/data/initialData.ts`,
 * sanitizes all unrevealed answer keys / hidden secrets (Zero-Leak Anti-DevTools),
 * excludes Host-only session tokens, and caps unbounded arrays (`transactions`, `killFeed`, `processedActionIds`)
 * before broadcasting `STATE_SYNC` over Supabase Realtime.
 *
 * Reduces payload size from ~35-50 KB down to ~1.5-2.5 KB (90%+ egress reduction).
 */
export function stripStaticDataForSync(state: KrampusGameState): CompactSyncState {
  const activeMode: GameMode = state.gameMode === 'demo' ? 'demo' : 'live';
  const modeMaps = BANK_MAPS_BY_MODE[activeMode];
  const isRevealed = state.round.status === 'REVEALED';
  const lmsPhase = state.round.lastMan?.phase;
  const isLmsP1Revealed = isRevealed || lmsPhase === 'PART1_TRIVIA_REVEAL';
  const isLmsP2Revealed = isRevealed || lmsPhase === 'PART2_REVEAL' || lmsPhase === 'CHAMPION';
  const isLmsMinigameRevealed = isRevealed || lmsPhase === 'PART1_MINIGAME_REVEAL';

  // 1. Diff custom-edited datasets/question banks against active mode defaults (omit if unchanged, sanitize secrets if unrevealed)
  // An edited box is not built into the other screens, so what they may show has to be sent: the odd
  // cards while the prank gangs sort, and the boxes that the GM has opened
  const factory = state.round.toyFactory;
  const openedItems = new Set(
    (factory?.revealSlots || []).filter((slot) => slot.revealed).map((slot) => slot.itemId)
  );
  const toyFactoryDatasetOverrides = (state.toyFactoryDatasets || [])
    .filter((d) => modeMaps.toyDatasetJsonById.get(d.id) !== JSON.stringify(d))
    .map((d) =>
      isRevealed
        ? d
        : {
            ...d,
            items: d.items.map((item) => {
              const isShown =
                d.id === factory?.selectedDatasetId &&
                (openedItems.has(item.id) ||
                  (factory.phase === 'ACTION' && isToyFactoryWildcard(item)));
              return isShown ? item : { ...item, realValue: '' };
            }),
          }
    );
  const lastManPart1QuestionOverrides = (state.lastManPart1Questions || [])
    .filter((q) => modeMaps.lmsP1JsonById.get(q.id) !== JSON.stringify(q))
    .map((q) =>
      isLmsP1Revealed
        ? q
        : ({
            ...q,
            correctKey: '' as unknown as LastManPart1Question['correctKey'],
          } as LastManPart1Question)
    );
  const lastManPart2QuestionOverrides = (state.lastManPart2Questions || [])
    .filter((q) => modeMaps.lmsP2JsonById.get(q.id) !== JSON.stringify(q))
    .map((q) =>
      isLmsP2Revealed
        ? q
        : ({
            ...q,
            correctKey: '' as unknown as LastManPart2Question['correctKey'],
            ...(Array.isArray(q.statements)
              ? {
                  statements: q.statements.map((st) => ({
                    index: st.index,
                    text: st.text,
                    isMatch: false,
                    isTrue: false,
                  })),
                }
              : {}),
          } as LastManPart2Question)
    );

  // 2. Compact round: strip static preset strings & choices if unchanged from active mode presets
  const preset = state.round.presetId ? modeMaps.presetById.get(state.round.presetId) : undefined;
  const compactRound: CompactRoundConfig = {
    ...state.round,
    ...(state.round.lastMan
      ? (() => {
          const lms = state.round.lastMan;
          const compactTeamStates = {} as typeof lms.teamStates;
          for (const tid of TEAM_ORDER) {
            const ts = lms.teamStates[tid];
            if (!ts) continue;
            compactTeamStates[tid] = {
              hearts: ts.hearts,
              ...(ts.isGhost ? { isGhost: true } : {}),
              ...(ts.inKillingFloor ? { inKillingFloor: true } : {}),
              ...(ts.mirrorShield ? { mirrorShield: true } : {}),
              ...(ts.activeCurse ? { activeCurse: ts.activeCurse } : {}),
              ...(ts.jetpacks > 0 ? { jetpacks: ts.jetpacks } : {}),
              ...(ts.step > 0 ? { step: ts.step } : {}),
              ...(ts.isDarkFogged ? { isDarkFogged: true } : {}),
            } as (typeof lms.teamStates)[TeamId];
          }
          const compactLms: Partial<typeof lms> & Pick<typeof lms, 'phase' | 'part1Round' | 'part2QuestionIndex' | 'krampusStep' | 'roundStock' | 'gameStock' | 'killFeed' | 'teamStates'> = {
            phase: lms.phase,
            part1Round: lms.part1Round,
            part2QuestionIndex: lms.part2QuestionIndex,
            ...(lms.part2QuestionOrder?.length &&
            (lms.phase.startsWith('PART2_') || lms.phase === 'CHAMPION')
              ? { part2QuestionOrder: lms.part2QuestionOrder }
              : {}),
            krampusStep: lms.krampusStep,
            ...(lms.activeMinigame !== undefined ? { activeMinigame: lms.activeMinigame } : {}),
            ...(lms.lastMinigame !== undefined ? { lastMinigame: lms.lastMinigame } : {}),
            ...(lms.usedMinigames?.length ? { usedMinigames: lms.usedMinigames } : {}),
            ...(lms.part1RoundBonusAll ? { part1RoundBonusAll: lms.part1RoundBonusAll } : {}),
            ...(lms.deathDiceSpectatorVotes && Object.keys(lms.deathDiceSpectatorVotes).length
              ? { deathDiceSpectatorVotes: lms.deathDiceSpectatorVotes }
              : {}),
            ...(lms.deathDiceModifier !== undefined && lms.deathDiceModifier !== 0
              ? { deathDiceModifier: lms.deathDiceModifier }
              : {}),
            ...(lms.deathDiceBaseKrampusRoll !== null && lms.deathDiceBaseKrampusRoll !== undefined
              ? { deathDiceBaseKrampusRoll: lms.deathDiceBaseKrampusRoll }
              : {}),
            ...(lms.krampusRolled ? { krampusRolled: true } : {}),
            ...(lms.krampusDie1 !== null && lms.krampusDie1 !== undefined
              ? { krampusDie1: lms.krampusDie1 }
              : {}),
            ...(lms.krampusDie2 !== null && lms.krampusDie2 !== undefined
              ? { krampusDie2: lms.krampusDie2 }
              : {}),
            ...(lms.die2FakeFace !== null && lms.die2FakeFace !== undefined
              ? { die2FakeFace: lms.die2FakeFace }
              : {}),
            ...(lms.krampusRollStartedAt ? { krampusRollStartedAt: lms.krampusRollStartedAt } : {}),
            ...(lms.splitStealPredictions && Object.keys(lms.splitStealPredictions).length
              ? { splitStealPredictions: lms.splitStealPredictions }
              : {}),
            ...(lms.splitStealOutcome ? { splitStealOutcome: lms.splitStealOutcome } : {}),
            ...(lms.winnerTeamId ? { winnerTeamId: lms.winnerTeamId } : {}),
            ...(lms.elfBlockedTeamId ? { elfBlockedTeamId: lms.elfBlockedTeamId } : {}),
            ...(lms.miseryPullTeamId ? { miseryPullTeamId: lms.miseryPullTeamId } : {}),
            ...(lms.miseryEndsAt ? { miseryEndsAt: lms.miseryEndsAt } : {}),
            roundStock: lms.roundStock,
            gameStock: lms.gameStock,
            killFeed: (lms.killFeed || []).slice(0, SYNC_MAX_KILL_FEED),
            ...(isLmsMinigameRevealed && lms.poisonedChalices?.length
              ? { poisonedChalices: lms.poisonedChalices }
              : {}),
            ...(lms.chalicePicks && Object.keys(lms.chalicePicks).length
              ? { chalicePicks: lms.chalicePicks }
              : {}),
            ...(lms.splitStealPicks && Object.keys(lms.splitStealPicks).length
              ? { splitStealPicks: lms.splitStealPicks }
              : {}),
            ...(lms.dareVotes && Object.keys(lms.dareVotes).length
              ? { dareVotes: lms.dareVotes }
              : {}),
            ...(lms.dareGifts?.length ? { dareGifts: lms.dareGifts } : {}),
            ...(lms.krampusDiceRoll !== null && lms.krampusDiceRoll !== undefined
              ? { krampusDiceRoll: lms.krampusDiceRoll }
              : {}),
            ...(lms.teamDiceRolls && Object.keys(lms.teamDiceRolls).length
              ? { teamDiceRolls: lms.teamDiceRolls }
              : {}),
            ...(lms.greedTaxReport?.length ? { greedTaxReport: lms.greedTaxReport } : {}),
            ...(lms.part2StartSteps && Object.keys(lms.part2StartSteps).length
              ? { part2StartSteps: lms.part2StartSteps }
              : {}),
            ...(lms.part2Initialized ? { part2Initialized: true } : {}),
            ...(lms.stairs ? { stairs: lms.stairs } : {}),
            ...(lms.startingStepBreakdown &&
            Object.keys(lms.startingStepBreakdown).length &&
            (lms.phase === 'PART2_INTRO' ||
              lms.phase === 'PART2_STAIRCASE_PREVIEW' ||
              lms.phase === 'PART2_CLUE')
              ? { startingStepBreakdown: lms.startingStepBreakdown }
              : {}),
            ...(lms.part2HiddenStatementByTeam && Object.keys(lms.part2HiddenStatementByTeam).length
              ? { part2HiddenStatementByTeam: lms.part2HiddenStatementByTeam }
              : {}),
            ...(lms.poisonConfirmedTeams && Object.keys(lms.poisonConfirmedTeams).length
              ? { poisonConfirmedTeams: lms.poisonConfirmedTeams }
              : {}),
            ...(lms.dareTieBreakerActive ? { dareTieBreakerActive: true } : {}),
            ...(lms.activeDareWheelSliceId
              ? { activeDareWheelSliceId: lms.activeDareWheelSliceId }
              : {}),
            ...(lms.usedDareWheelSliceIds?.length
              ? { usedDareWheelSliceIds: lms.usedDareWheelSliceIds }
              : {}),
            ...(lms.dareTieBreakResults && Object.keys(lms.dareTieBreakResults).length
              ? { dareTieBreakResults: lms.dareTieBreakResults }
              : {}),
            ...(lms.bargain ? { bargain: lms.bargain } : {}),
            ...(lms.amidakuji ? { amidakuji: packAmidakuji(lms.amidakuji) as unknown as typeof lms.amidakuji } : {}),
            ...(lms.part2RevealBreakdown?.length
              ? { part2RevealBreakdown: lms.part2RevealBreakdown }
              : {}),
            teamStates: compactTeamStates,
          };
          return { lastMan: compactLms as typeof lms };
        })()
      : {}),
    ...(state.round.toyFactory
      ? {
          toyFactory: {
            ...state.round.toyFactory,
            assignments:
              state.round.toyFactory?.phase === 'ROUND_SUMMARY' &&
              !state.round.toyFactory?.game3CardsUnlocked
                ? []
                : (state.round.toyFactory.assignments || []).map((a) => {
                    const isWildcard = Boolean(a.isMysteryWildcard ?? a.isMystery);
                    if (isRevealed || state.round.toyFactory?.game3CardsUnlocked) {
                      return {
                        memberName: a.memberName,
                        itemId: a.itemId,
                        realValue: a.realValue,
                        ...(isWildcard ? { isMystery: true } : {}),
                      } as unknown as typeof a;
                    }
                    if (state.round.toyFactory?.phase === 'PREP_10S') {
                      // Normal items: Name ONLY (rehydrated via itemId).
                      // ? ตัวป่วน wildcards: Secret numeric value ONLY (mask real name).
                      return isWildcard
                        ? ({ memberName: a.memberName, itemId: a.itemId, label: '?', realValue: a.realValue, isMystery: true } as unknown as typeof a)
                        : ({ memberName: a.memberName, itemId: a.itemId } as unknown as typeof a);
                    }
                    return {
                      memberName: a.memberName,
                      itemId: a.itemId,
                      ...(isWildcard ? { isMystery: true } : {}),
                    } as unknown as typeof a;
                  }),
            ...(state.round.toyFactory.saboteurSubmissions &&
            Object.keys(state.round.toyFactory.saboteurSubmissions).length > 0
              ? {
                  saboteurSubmissions: Object.fromEntries(
                    Object.entries(state.round.toyFactory.saboteurSubmissions).map(([tid, sub]) => {
                      const canRevealSabScore =
                        isRevealed ||
                        state.round.toyFactory?.phase === 'ROUND_SUMMARY';
                      return [
                        tid,
                        canRevealSabScore
                          ? {
                              submittedAt: sub?.submittedAt ?? 0,
                              correctCount: sub?.correctCount ?? 0,
                              rewardCoins: sub?.rewardCoins ?? 0,
                            }
                          : {
                              submittedAt: sub?.submittedAt ?? 0,
                            },
                      ];
                    })
                  ),
                }
              : {}),
            revealSlots: (state.round.toyFactory.revealSlots || []).map((slot) =>
              state.round.toyFactory?.phase === 'ROUND_SUMMARY'
                ? ({
                    itemId: slot.itemId,
                    ...(slot.verdict ? { verdict: slot.verdict } : {}),
                  } as unknown as typeof slot)
                : ({
                    index: slot.index,
                    itemId: slot.itemId,
                    holderName: slot.holderName,
                    ...(Boolean(slot.isMysteryWildcard ?? slot.isMystery) ? { isMystery: true } : {}),
                    ...(slot.revealed ? { revealed: true } : {}),
                    ...(isRevealed || slot.revealed ? (slot.verdict ? { verdict: slot.verdict } : {}) : {}),
                  } as unknown as typeof slot)
            ),
          },
        }
      : {}),
  };

  // Zero-Leak Sanitization when round is NOT revealed
  if (!isRevealed) {
    compactRound.correctChoices = [];
    compactRound.trapChoices = [];
    delete compactRound.safeRankMin;
    delete compactRound.safeRankMax;
    delete compactRound.targetYear;

    if (compactRound.choices) {
      compactRound.choices = compactRound.choices.map((c) => sanitizeChoiceForSync(c, false));
    }

    if (compactRound.snakeDraftPicks) {
      const openedKeys = new Set(
        (state.round.choices || []).filter((c) => c.isOpened).map((c) => c.key)
      );
      compactRound.snakeDraftPicks = compactRound.snakeDraftPicks.map((p) =>
        openedKeys.has(p.doorKey)
          ? p
          : ({ teamId: p.teamId, doorKey: p.doorKey } as unknown as typeof p)
      );
    }
  }

  // Compact Game 3: omit unused Game 1 choices array from wire payload to keep STATE_SYNC < 3 KB
  if (state.round.gameStage === 'QUIXORT') {
    delete compactRound.choices;
  }

  // Compact Game 2.2 Tactical Reveal: omit verbose legacy chronoKillFeed & Host-only gacha override to stay well under < 3 KB
  delete compactRound.chronoForcedGachaEffect;
  delete compactRound.chronoKillFeed;
  if (compactRound.chronoPhase !== 'SPIN_WHEEL') {
    delete compactRound.chronoLastSpin;
  }
  if (compactRound.chronoPhase !== 'GAME2_2_EVENT') {
    delete compactRound.chronoEventLogs;
  }
  if (compactRound.chronoPhase !== 'GAME2_2_TACTICAL_REVEAL') {
    if (!compactRound.chronoRawAttacks?.length) delete compactRound.chronoRawAttacks;
    if (!compactRound.chronoEventEffects?.length) delete compactRound.chronoEventEffects;
    if (
      compactRound.chronoTeamSummaries &&
      Object.keys(compactRound.chronoTeamSummaries).length === 0
    ) {
      delete compactRound.chronoTeamSummaries;
    }
  }

  if (compactRound.toyFactory) {
    if (compactRound.toyFactory.assignments?.length) {
      compactRound.toyFactory = {
        ...compactRound.toyFactory,
        assignments: compactRound.toyFactory.assignments.map((a) => ({
          memberName: a.memberName,
          itemId: a.itemId,
          label: '',
          realValue: a.realValue,
          isMystery: a.isMystery,
        })),
      };
    }
    if (compactRound.toyFactory.revealSlots?.length) {
      compactRound.toyFactory = {
        ...compactRound.toyFactory,
        revealSlots: compactRound.toyFactory.revealSlots.map((s) => ({
          ...s,
          label: '',
          mysteryClue: undefined,
        })),
      };
    }
  }

  if (
    state.round.gameStage === 'TIMEJINX' ||
    state.round.inputMode !== 'MODE_A_CHOICE' ||
    (state.round.gameStage === 'TRIVIA_MURDER' &&
      Boolean(state.round.lastMan) &&
      !lastManPart1QuestionOverrides.length &&
      !lastManPart2QuestionOverrides.length)
  ) {
    delete compactRound.choices;
  }

  if (state.round.gameStage !== 'TIMEJINX') {
    delete compactRound.chronoSubRound;
    delete compactRound.chronoPhase;
    delete compactRound.chronoTrapsPlaced;
    delete compactRound.chronoShields;
    delete compactRound.chronoQuotas;
    delete compactRound.chronoShieldInventory;
    delete compactRound.chronoShieldsActivated;
    delete compactRound.chronoSpinOrder;
    delete compactRound.chronoSpinIndex;
    delete compactRound.chronoSpunWedges;
    delete compactRound.chronoSpinStatus;
    delete compactRound.chronoActiveEvent;
    delete compactRound.chronoUsedEvents;
    delete compactRound.chronoUsedAnimations;
    delete compactRound.chronoSpinSpeed;
    delete compactRound.chronoShowTacticalReveal;
    delete compactRound.yearUnit;
    delete compactRound.yearMin;
    delete compactRound.yearMax;
  } else if (state.round.chronoSubRound !== 'CHRONO_SUB2_TRAP') {
    delete compactRound.chronoPhase;
    delete compactRound.chronoTrapsPlaced;
    delete compactRound.chronoShields;
    delete compactRound.chronoQuotas;
    delete compactRound.chronoShieldInventory;
    delete compactRound.chronoShieldsActivated;
    delete compactRound.chronoSpinOrder;
    delete compactRound.chronoSpinIndex;
    delete compactRound.chronoSpunWedges;
    delete compactRound.chronoSpinStatus;
    delete compactRound.chronoActiveEvent;
    delete compactRound.chronoUsedEvents;
    delete compactRound.chronoUsedAnimations;
    delete compactRound.chronoSpinSpeed;
    delete compactRound.chronoShowTacticalReveal;
  }

  if (!compactRound.correctChoices?.length) delete (compactRound as Partial<CompactRoundConfig>).correctChoices;
  if (!compactRound.trapChoices?.length) delete (compactRound as Partial<CompactRoundConfig>).trapChoices;
  if (compactRound.chairAssignments && Object.keys(compactRound.chairAssignments).length > 0) {
    // Unified chairAssignments supersedes legacy single-owner chair maps on the wire
    delete compactRound.polarityChairs;
    delete compactRound.offlineChairAssignments;
    delete compactRound.chronoFastFingerClaims;
  } else {
    delete compactRound.chairAssignments;
    if (compactRound.polarityChairs && Object.keys(compactRound.polarityChairs).length === 0) {
      delete compactRound.polarityChairs;
    }
    if (
      compactRound.offlineChairAssignments &&
      Object.keys(compactRound.offlineChairAssignments).length === 0
    ) {
      delete compactRound.offlineChairAssignments;
    }
  }
  if (!compactRound.chairAbsent?.length) delete compactRound.chairAbsent;
  if (!Object.keys(compactRound.noAnswerFines ?? {}).length) delete compactRound.noAnswerFines;
  if (!compactRound.offlineChairsAwarded) {
    delete compactRound.offlineChairsAwarded;
  }
  // Always include authoritative canonical roundId in compact STATE_SYNC
  compactRound.id = getCanonicalRoundId(state);

  // Host-only delta snapshot omitted from Realtime wire payload
  delete compactRound.offlineChairsAwardedDelta;

  // Strip default/empty round fields that rehydrateStateFromLocal restores from baseRound
  if (
    compactRound.quixortRule ===
    (preset?.quixortRule || 'เรียงลำดับให้ถูกต้องภายในเวลาที่กำหนด')
  ) {
    delete compactRound.quixortRule;
  }
  if (!compactRound.quixortItems?.length) delete compactRound.quixortItems;
  if (!compactRound.snakeDraftOrder?.length) delete compactRound.snakeDraftOrder;
  if (!compactRound.snakeDraftPicks?.length) delete compactRound.snakeDraftPicks;
  if (!compactRound.subRound2LockedTeamId) delete compactRound.subRound2LockedTeamId;
  if (!compactRound.auctionWinnerTeamId) delete compactRound.auctionWinnerTeamId;
  if (!compactRound.lastOpenedDoorKey) delete compactRound.lastOpenedDoorKey;
  if (!compactRound.doorZoomPaused) delete compactRound.doorZoomPaused;
  if (!compactRound.questionPreviewOpen) delete compactRound.questionPreviewOpen;
  if (!compactRound.chronoUsedAnimations?.length) delete compactRound.chronoUsedAnimations;
  if (!compactRound.chronoSpinSpeed || compactRound.chronoSpinSpeed === 'normal') {
    delete compactRound.chronoSpinSpeed;
  }
  if (!compactRound.cowardFreePick) delete compactRound.cowardFreePick;
  if (!compactRound.auctionWinningBid) delete compactRound.auctionWinningBid;
  if (
    compactRound.chronoFastFingerClaims &&
    Object.keys(compactRound.chronoFastFingerClaims).length === 0
  ) {
    delete compactRound.chronoFastFingerClaims;
  }
  if (compactRound.chronoTrueTraps && Object.keys(compactRound.chronoTrueTraps).length === 0) {
    delete compactRound.chronoTrueTraps;
  }
  if (!compactRound.chronoEventEffects?.length) {
    delete compactRound.chronoEventEffects;
  }
  if (!Object.keys(compactRound.doorBets ?? {}).length) delete compactRound.doorBets;
  if (!compactRound.doorCurse) delete compactRound.doorCurse;
  if (!compactRound.doorWhisper) delete compactRound.doorWhisper;
  if (!compactRound.doorDoublesUsed?.length) delete compactRound.doorDoublesUsed;
  // Only the Host needs to know how often the light has lied
  delete compactRound.doorFalseLights;
  if (state.round.gameStage !== 'POLL_MINE') {
    delete compactRound.eightDoorsSubRound;
    delete compactRound.auctionIteration;
  }
  if (state.round.inputMode !== 'MODE_D_SECRET') {
    delete compactRound.modeDSubType;
    delete compactRound.uniqueRule;
    delete compactRound.wagerMultiplier;
  }
  if (state.round.gameStage !== 'QUIXORT') {
    delete compactRound.activeTeamId;
  } else if (state.round.toyFactory) {
    delete compactRound.choices;
  }

  if (preset) {
    if (compactRound.title === preset.title) delete compactRound.title;
    if (compactRound.subtitle === preset.subtitle) delete compactRound.subtitle;
    if (compactRound.questionText === preset.questionText) delete compactRound.questionText;
    if (compactRound.quixortRule === preset.quixortRule) delete compactRound.quixortRule;
    if (
      compactRound.quixortItems &&
      preset.quixortItems &&
      JSON.stringify(compactRound.quixortItems) === JSON.stringify(preset.quixortItems)
    ) {
      delete compactRound.quixortItems;
    }
    if (choicesMatchPresetStatic(state.round.choices, preset.choices)) {
      const openedDoorKeys = state.round.choices.filter((c) => c.isOpened).map((c) => c.key);
      const openedDoorOwners: Partial<Record<string, TeamId>> = {};
      for (const c of state.round.choices) {
        if (c.isOpened && c.openedByTeamId) {
          openedDoorOwners[c.key] = c.openedByTeamId;
        }
      }
      delete compactRound.choices;
      if (openedDoorKeys.length > 0) {
        compactRound.openedDoorKeys = openedDoorKeys;
      }
      if (Object.keys(openedDoorOwners).length > 0) {
        compactRound.openedDoorOwners = openedDoorOwners;
      }
    }
  }

  // 3. Cap transactions (latest 10) and drop Host-only undo snapshots (prevBalances/prevShields)
  const compactTransactions: CompactTransaction[] = (state.transactions || [])
    .slice(0, SYNC_MAX_TRANSACTIONS)
    .map(({ id, timestamp, teamId, delta, reason }) => ({
      id,
      timestamp,
      teamId,
      delta,
      reason,
    }));

  // 4. Cap processedActionIds (latest 12) for /play pending-action confirmation
  const compactProcessedActionIds = (state.processedActionIds || []).slice(
    0,
    SYNC_MAX_PROCESSED_ACTION_IDS
  );

  // 4b. Compact teams: include wire members only in LOBBY so mid-game STATE_SYNC stays strictly < 3 KB
  const isLobbySync = state.round.gameStage === 'LOBBY';
  const compactTeams = {} as CompactSyncState['teams'];
  for (const tid of TEAM_ORDER) {
    const t = state.teams[tid];
    const def = INITIAL_TEAMS[tid];
    const defaultWireMembers = compactMembersForWire(def.members);
    const rawWireMembers = isLobbySync ? compactMembersForWire(t.members) : undefined;
    const wireMembers =
      rawWireMembers && JSON.stringify(rawWireMembers) !== JSON.stringify(defaultWireMembers)
        ? rawWireMembers
        : undefined;
    compactTeams[tid] = {
      id: t.id,
      coins: t.coins,
      shields: t.shields,
      ...(t.name !== def.name ? { name: t.name } : {}),
      ...(t.motto !== def.motto ? { motto: t.motto } : {}),
      ...(t.color !== def.color ? { color: t.color } : {}),
      ...(t.icon !== def.icon ? { icon: t.icon } : {}),
      ...(t.isInKillingFloor ? { isInKillingFloor: true } : {}),
      ...(t.isRegistered ? { isRegistered: true } : {}),
      ...(wireMembers && wireMembers.length > 0
        ? { m: wireMembers }
        : isLobbySync && t.roster && JSON.stringify(t.roster) !== JSON.stringify(def.roster || [])
        ? { roster: t.roster }
        : {}),
      ...(t.toyFactoryCurse ? { toyFactoryCurse: true } : {}),
      ...(t.elf ? { elf: t.elf } : {}),
      ...(t.elfSpent?.length ? { elfSpent: t.elfSpent } : {}),
      ...(t.noAnswers ? { noAnswers: t.noAnswers } : {}),
    };
  }

  const teamSeals = getTeamSeals(state);
  const compact: CompactSyncState = {
    version: state.version,
    stateVersion: state.stateVersion,
    ...(typeof state.rosterVersion === 'number' ? { rosterVersion: state.rosterVersion } : {}),
    updatedAt: state.updatedAt,
    serverTimestamp: state.serverTimestamp,
    roomCode: state.roomCode,
    ...(state.roomLocked ? { roomLocked: state.roomLocked } : {}),
    ...(state.clearedStages && state.clearedStages.length > 0
      ? { clearedStages: state.clearedStages }
      : {}),
    soundEnabled: state.soundEnabled,
    bgmEnabled: state.bgmEnabled ?? true,
    ...(state.displayMode === 'tv' ? { displayMode: 'tv' as const } : {}),
    ...(state.displayZoom && state.displayZoom !== 'auto'
      ? { displayZoom: state.displayZoom }
      : {}),
    ...(activeMode === 'demo' ? { gameMode: 'demo' as const } : {}),
    ...(teamSeals ? { teamSeals } : {}),
    ...(state.isProfileLocked ? { isProfileLocked: true } : {}),
    ...(state.storySlideIndex !== null && state.storySlideIndex !== undefined
      ? { storySlideIndex: state.storySlideIndex }
      : {}),
    showLeaderboardOverlay: state.showLeaderboardOverlay,
    ...(state.leaderboardReturnPhase
      ? { leaderboardReturnPhase: state.leaderboardReturnPhase }
      : {}),
    ...(state.isEndOfGameLeaderboard
      ? { isEndOfGameLeaderboard: state.isEndOfGameLeaderboard }
      : {}),
    ...(state.showQrOverlay ? { showQrOverlay: state.showQrOverlay } : {}),
    ...(state.imageOverlayUrl ? { imageOverlayUrl: state.imageOverlayUrl } : {}),
    ...(state.imageOverlayCaption ? { imageOverlayCaption: state.imageOverlayCaption } : {}),
    ...(state.musicVideo ? { musicVideo: state.musicVideo } : {}),
    ...(state.soundboardCue ? { soundboardCue: state.soundboardCue } : {}),
    krampusAlertMessage: state.krampusAlertMessage,
    ...(state.gmNote ? { gmNote: state.gmNote } : {}),
    ...(state.mapStop ? { mapStop: state.mapStop } : {}),
    teams: compactTeams,
    // Kept after the auction too: entering Game 1 adds each team's leftover money back from it.
    ...(state.elfAuction ? { elfAuction: state.elfAuction } : {}),
    round: compactRound,
    submissions: state.submissions,
    buzzerQueue: state.buzzerQueue,
    transactions: compactTransactions,
    ...(compactProcessedActionIds.length > 0
      ? { processedActionIds: compactProcessedActionIds }
      : {}),
    ...(toyFactoryDatasetOverrides.length > 0 ? { toyFactoryDatasetOverrides } : {}),
    ...(lastManPart1QuestionOverrides.length > 0 ? { lastManPart1QuestionOverrides } : {}),
    ...(lastManPart2QuestionOverrides.length > 0 ? { lastManPart2QuestionOverrides } : {}),
  };

  return compact;
}

/**
 * Rehydrates a compact `STATE_SYNC` payload (or a legacy full state) by merging
 * local static presets/datasets/questions from `src/data/initialData.ts` with
 * any custom Host overrides and dynamic state.
 */
export function rehydrateStateFromLocal(
  incoming: CompactSyncState | KrampusGameState
): KrampusGameState {
  const raw = incoming as Partial<CompactSyncState & KrampusGameState>;

  // 1. Rehydrate teams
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
      const wireMembers = (t as { m?: WireTeamMember[] }).m;
      const hydratedMembers = wireMembers
        ? hydrateMembersFromWire(tid, wireMembers, t.roster)
        : Array.isArray((t as Partial<Team>).members) && (t as Partial<Team>).members!.length > 0
        ? (t as Partial<Team>).members
        : undefined;
      const hydratedRoster =
        hydratedMembers && hydratedMembers.length > 0
          ? hydratedMembers.map((m) => m.name)
          : Array.isArray(t.roster) && t.roster.length > 0
          ? t.roster
          : INITIAL_TEAMS[tid].roster;
      const { m: _omittedWire, ...restTeam } = t as Partial<Team> & { m?: WireTeamMember[] };
      nextTeams[tid] = {
        ...INITIAL_TEAMS[tid],
        ...restTeam,
        roster: hydratedRoster,
        ...(hydratedMembers ? { members: hydratedMembers } : {}),
        shields,
        candles: shields,
      };
    }
  }

  // 2. Rehydrate round from preset defaults if presetId is present (aware of 'live' vs 'demo' mode)
  const activeMode: GameMode = raw.gameMode === 'demo' ? 'demo' : 'live';
  const modeMaps = BANK_MAPS_BY_MODE[activeMode];
  const modeBank = modeMaps.bank;
  const rawRound = (raw.round || {}) as Partial<CompactRoundConfig & RoundConfig>;
  const matchedPreset = rawRound.presetId ? modeMaps.presetById.get(rawRound.presetId) : undefined;
  const baseRound = createRoundFromPreset(matchedPreset || modeBank.presets[0]);
  const isRevealed = rawRound.status === 'REVEALED';
  const lmsPhase = rawRound.lastMan?.phase;
  const isLmsP1Revealed = isRevealed || lmsPhase === 'PART1_TRIVIA_REVEAL';
  const isLmsP2Revealed = isRevealed || lmsPhase === 'PART2_REVEAL' || lmsPhase === 'CHAMPION';

  const openedSet = new Set(rawRound.openedDoorKeys || []);
  const lmsAutoChoices: ChoiceOption[] | undefined =
    rawRound.gameStage === 'TRIVIA_MURDER' && rawRound.lastMan && !Array.isArray(rawRound.choices)
      ? rawRound.lastMan.phase.startsWith('PART2_') || rawRound.lastMan.phase === 'CHAMPION'
        ? getPart2QuestionByIndex(
            modeBank.lastManPart2Questions,
            rawRound.lastMan.part2QuestionIndex || 0,
            rawRound.lastMan.part2QuestionOrder
          )?.choices.map((c) => ({ key: c.key, label: c.label }))
        : modeBank.lastManPart1Questions[
            Math.max(0, (rawRound.lastMan.part1Round || 1) - 1) %
              modeBank.lastManPart1Questions.length
          ]?.choices.map((c) => ({ key: c.key, label: c.label }))
      : undefined;
  const rawChoicesList: ChoiceOption[] = Array.isArray(rawRound.choices)
    ? rawRound.choices
    : lmsAutoChoices
    ? lmsAutoChoices
    : matchedPreset?.choices
    ? matchedPreset.choices.map((c) => ({
        ...c,
        isOpened: openedSet.has(c.key) || Boolean(c.isOpened),
        ...(rawRound.openedDoorOwners?.[c.key]
          ? { openedByTeamId: rawRound.openedDoorOwners[c.key] }
          : {}),
      }))
    : baseRound.choices;
  const rehydratedChoices: ChoiceOption[] = rawChoicesList.map((c) =>
    sanitizeChoiceForSync(c, isRevealed)
  );

  const { openedDoorKeys: _omitOpenedKeys, openedDoorOwners: _omitOpenedOwners, ...restRound } = rawRound;
  void _omitOpenedKeys;
  void _omitOpenedOwners;

  const mergedDuration = restRound.durationSeconds ?? baseRound.durationSeconds;
  const derivedTimerEndAt =
    typeof restRound.timerEndAt === 'number'
      ? restRound.timerEndAt
      : restRound.status === 'ACTIVE' && typeof restRound.timerStartedAt === 'number'
      ? restRound.timerStartedAt + mergedDuration * 1000
      : null;

  // 3. Rehydrate datasets & question banks (support both compact overrides & legacy full arrays,
  // while keeping secret answer keys sanitized on non-host clients until revealed)
  const rawToyFactoryDatasets = raw.toyFactoryDatasetOverrides
    ? mergeById(modeBank.toyFactoryDatasets, raw.toyFactoryDatasetOverrides)
    : raw.toyFactoryDatasets && raw.toyFactoryDatasets.length > 0
    ? raw.toyFactoryDatasets
    : modeBank.toyFactoryDatasets;
  // While the stage team sorts, the prank teams sort too and are shown each wildcard by its value
  const sortingDatasetId =
    restRound.toyFactory?.phase === 'ACTION' ? restRound.toyFactory.selectedDatasetId : null;
  const toyFactoryDatasets = isRevealed
    ? rawToyFactoryDatasets
    : rawToyFactoryDatasets.map((d) => ({
        ...d,
        items: d.items.map((it) => ({
          ...it,
          realValue: d.id === sortingDatasetId && isToyFactoryWildcard(it) ? it.realValue : '',
        })),
      }));

  const rawLastManPart1Questions = raw.lastManPart1QuestionOverrides
    ? mergeById(modeBank.lastManPart1Questions, raw.lastManPart1QuestionOverrides)
    : raw.lastManPart1Questions && raw.lastManPart1Questions.length > 0
    ? raw.lastManPart1Questions
    : modeBank.lastManPart1Questions;
  const lastManPart1Questions = isLmsP1Revealed
    ? rawLastManPart1Questions
    : rawLastManPart1Questions.map((q) => ({
        ...q,
        correctKey: '' as unknown as LastManPart1Question['correctKey'],
      }));

  const rawLastManPart2Questions = raw.lastManPart2QuestionOverrides
    ? mergeById(modeBank.lastManPart2Questions, raw.lastManPart2QuestionOverrides)
    : raw.lastManPart2Questions && raw.lastManPart2Questions.length > 0
    ? raw.lastManPart2Questions
    : modeBank.lastManPart2Questions;
  const lastManPart2Questions = isLmsP2Revealed
    ? rawLastManPart2Questions
    : rawLastManPart2Questions.map((q) => ({
        ...q,
        correctKey: '' as unknown as LastManPart2Question['correctKey'],
        ...(q.statements
          ? {
              statements: q.statements.map((s) => ({
                index: s.index,
                text: s.text,
                isMatch: false,
                isTrue: false,
              })),
            }
          : {}),
      }));

  // 4. Rehydrate transactions (fill empty prevBalances for type safety on non-host clients)
  const emptyBalances: Record<TeamId, number> = {
    team1: 0,
    team2: 0,
    team3: 0,
    team4: 0,
  };
  const transactions: CoinTransaction[] = (raw.transactions || []).map((tx) => ({
    ...tx,
    prevBalances: (tx as CoinTransaction).prevBalances || emptyBalances,
  }));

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

  return sanitizeGameState({
    ...INITIAL_GAME_STATE,
    version: stateVersion,
    stateVersion,
    updatedAt,
    serverTimestamp: updatedAt,
    roomCode: raw.roomCode || INITIAL_GAME_STATE.roomCode,
    roomLocked: Boolean(raw.roomLocked),
    clearedStages: raw.clearedStages || [],
    soundEnabled: raw.soundEnabled ?? INITIAL_GAME_STATE.soundEnabled,
    bgmEnabled: raw.bgmEnabled ?? INITIAL_GAME_STATE.bgmEnabled ?? true,
    displayMode: raw.displayMode === 'tv' ? 'tv' : 'projector',
    displayZoom: raw.displayZoom || 'auto',
    gameMode: activeMode,
    ...(raw.teamSeals ? { teamSeals: raw.teamSeals } : {}),
    isProfileLocked: Boolean(raw.isProfileLocked),
    storySlideIndex:
      typeof raw.storySlideIndex === 'number' ? raw.storySlideIndex : null,
    showLeaderboardOverlay: Boolean(raw.showLeaderboardOverlay),
    leaderboardReturnPhase: raw.leaderboardReturnPhase ?? null,
    isEndOfGameLeaderboard: Boolean(raw.isEndOfGameLeaderboard),
    showQrOverlay: Boolean(raw.showQrOverlay),
    imageOverlayUrl: raw.imageOverlayUrl ?? null,
    imageOverlayCaption: raw.imageOverlayCaption ?? null,
    musicVideo: raw.musicVideo ?? null,
    soundboardCue: raw.soundboardCue ?? null,
    krampusAlertMessage: raw.krampusAlertMessage ?? null,
    gmNote: raw.gmNote ?? null,
    mapStop: raw.mapStop,
    elfAuction: raw.elfAuction ?? null,
    teams: nextTeams,
    submissions: raw.submissions || {},
    buzzerQueue: raw.buzzerQueue || [],
    transactions,
    presets: modeBank.presets,
    toyFactoryDatasets,
    lastManPart1Questions,
    lastManPart2Questions,
    processedActionIds: raw.processedActionIds || [],
    round: {
      ...baseRound,
      ...restRound,
      ...(restRound.toyFactory
        ? (() => {
            const tfIn = restRound.toyFactory;
            const ds = toyFactoryDatasets.find((d) => d.id === tfIn.selectedDatasetId);
            const itemMap = new Map((ds?.items || []).map((it) => [it.id, it]));
            // `ds` has its values blanked until the round is scored; an opened box may show its own
            const rawItems =
              rawToyFactoryDatasets.find((d) => d.id === tfIn.selectedDatasetId)?.items || [];
            const realValueById = new Map(rawItems.map((it) => [it.id, it.realValue]));
            return {
              toyFactory: {
                ...tfIn,
                assignments: (tfIn.assignments || []).map((a) => {
                  const ref = itemMap.get(a.itemId);
                  const isWildcard = Boolean(
                    a.isMysteryWildcard ?? a.isMystery ?? ref?.isMysteryWildcard ?? ref?.isMystery
                  );
                  const maskWildcardName =
                    tfIn.phase === 'PREP_10S' && !tfIn.game3CardsUnlocked && isWildcard;
                  return {
                    ...a,
                    isMystery: isWildcard,
                    isMysteryWildcard: isWildcard,
                    label: maskWildcardName ? '?' : a.label || ref?.label || '',
                    realValue:
                      a.realValue ||
                      (isRevealed || tfIn.game3CardsUnlocked ? ref?.realValue || '' : ''),
                    mysteryClue: a.mysteryClue || ref?.mysteryClue,
                  };
                }),
                revealSlots: (tfIn.revealSlots || []).map((s) => {
                  const ref = itemMap.get(s.itemId);
                  return {
                    ...s,
                    label: s.label || ref?.label || '',
                    realValue:
                      s.realValue ||
                      (isRevealed || s.revealed ? realValueById.get(s.itemId) || '' : ''),
                    mysteryClue: s.mysteryClue || ref?.mysteryClue,
                  };
                }),
              },
            };
          })()
        : {}),
      ...(restRound.lastMan
        ? (() => {
            const baseLms = createInitialLastManState(nextTeams);
            const inLms = restRound.lastMan;
            const mergedTeamStates = { ...baseLms.teamStates };
            for (const tid of TEAM_ORDER) {
              if (inLms.teamStates?.[tid]) {
                mergedTeamStates[tid] = {
                  hearts: inLms.teamStates[tid].hearts ?? baseLms.teamStates[tid].hearts,
                  isGhost: Boolean(inLms.teamStates[tid].isGhost),
                  inKillingFloor: Boolean(inLms.teamStates[tid].inKillingFloor),
                  mirrorShield: Boolean(inLms.teamStates[tid].mirrorShield),
                  activeCurse: inLms.teamStates[tid].activeCurse ?? null,
                  jetpacks: inLms.teamStates[tid].jetpacks ?? 0,
                  step: inLms.teamStates[tid].step ?? 0,
                  isDarkFogged: Boolean(inLms.teamStates[tid].isDarkFogged),
                };
              }
            }
            return {
              lastMan: {
                ...baseLms,
                ...inLms,
                ...(inLms.amidakuji && { amidakuji: unpackAmidakuji(inLms.amidakuji) }),
                part2StartSteps: inLms.part2StartSteps || baseLms.part2StartSteps || {},
                part2HiddenStatementByTeam:
                  inLms.part2HiddenStatementByTeam ||
                  baseLms.part2HiddenStatementByTeam || {
                    team1: 0,
                    team2: 1,
                    team3: 2,
                    team4: 0,
                  },
                winnerTeamId: inLms.winnerTeamId ?? null,
                miseryPullTeamId: inLms.miseryPullTeamId ?? null,
                miseryEndsAt: inLms.miseryEndsAt ?? null,
                poisonedChalices: inLms.poisonedChalices || [],
                chalicePicks: inLms.chalicePicks || {},
                splitStealPicks: inLms.splitStealPicks || {},
                dareVotes: inLms.dareVotes || {},
                dareGifts: inLms.dareGifts || [],
                krampusDiceRoll: inLms.krampusDiceRoll ?? null,
                teamDiceRolls: inLms.teamDiceRolls || {},
                usedMinigames: inLms.usedMinigames || [],
                deathDiceSpectatorVotes: inLms.deathDiceSpectatorVotes || {},
                deathDiceModifier: inLms.deathDiceModifier ?? 0,
                deathDiceBaseKrampusRoll: inLms.deathDiceBaseKrampusRoll ?? null,
                krampusRolled: Boolean(inLms.krampusRolled),
                krampusDie1: inLms.krampusDie1 ?? null,
                krampusDie2: inLms.krampusDie2 ?? null,
                die2FakeFace: inLms.die2FakeFace ?? null,
                krampusRollStartedAt: inLms.krampusRollStartedAt ?? null,
                splitStealPredictions: inLms.splitStealPredictions || {},
                splitStealOutcome: inLms.splitStealOutcome ?? null,
                greedTaxReport: inLms.greedTaxReport || [],
                killFeed: inLms.killFeed || [],
                teamStates: mergedTeamStates,
              },
            };
          })()
        : {}),
      title: restRound.title ?? baseRound.title,
      subtitle: restRound.subtitle ?? baseRound.subtitle,
      questionText: restRound.questionText ?? baseRound.questionText,
      choices: rehydratedChoices,
      correctChoices: isRevealed ? restRound.correctChoices ?? baseRound.correctChoices : [],
      trapChoices: isRevealed ? restRound.trapChoices ?? baseRound.trapChoices : [],
      safeRankMin: isRevealed ? restRound.safeRankMin ?? baseRound.safeRankMin : undefined,
      safeRankMax: isRevealed ? restRound.safeRankMax ?? baseRound.safeRankMax : undefined,
      targetYear: isRevealed ? restRound.targetYear ?? baseRound.targetYear : 0,
      timerEndAt: derivedTimerEndAt,
      isTimerRunning:
        typeof restRound.isTimerRunning === 'boolean'
          ? restRound.isTimerRunning
          : restRound.status === 'ACTIVE' && typeof derivedTimerEndAt === 'number',
      eightDoorsSubRound: restRound.eightDoorsSubRound || 'SUB1_SURVIVAL',
      auctionIteration: restRound.auctionIteration || 1,
    },
  });
}
