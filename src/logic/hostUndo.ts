import { withLostAnswers } from './questionModeLogic';
import { KrampusGameState, PlayerActionEvent } from '../types/game';
import { applyPlayerAction } from './syncLogic';

/**
 * Player answers whose outcome never depends on chance. They are written into the Host's undo
 * snapshots instead of becoming undo steps, so "ย้อนกลับ" only reverts what the Host did.
 * Stage turns and random draws (door picks, wheel spins, dice) stay undoable steps of their own.
 */
const UNDO_TRANSPARENT_ACTIONS = new Set<PlayerActionEvent['type']>([
  'SUBMIT_ANSWER',
  'REGISTER_TEAM',
  'KNOCK_MANSION_DOOR',
  'DOOR_BET',
  'STAIRS_RUN',
  'STAIRS_BRIBE',
  'STAIRS_HAUNT',
  'PRESS_BUZZER',
  'PLACE_CHRONO_TRAPS',
  'CLAIM_CHRONO_YEAR',
  'TOY_SABOTEUR_SORT',
]);

export function isUndoTransparentAction(event: PlayerActionEvent): boolean {
  if (event.type === 'LMS_MINIGAME_ACTION') {
    return event.payload?.subType !== 'DEATH_DICE';
  }
  return UNDO_TRANSPARENT_ACTIONS.has(event.type);
}

/**
 * Restores a snapshot without rolling back device access: tokens scanned since the snapshot
 * was taken, the token-lock switch and the security log always stay current. An elf auction call
 * stops, because its 5 seconds have usually run out by now and would sell the elf again at once.
 */
export function restoreHostSnapshot(
  snapshot: KrampusGameState,
  current: KrampusGameState
): KrampusGameState {
  return {
    ...withLostAnswers(snapshot, snapshot.gameMode),
    ...(snapshot.elfAuction?.countdownEndsAt
      ? { elfAuction: { ...snapshot.elfAuction, countdownEndsAt: null } }
      : {}),
    teamSessionTokens: current.teamSessionTokens ?? snapshot.teamSessionTokens,
    teamTokenLockEnabled: current.teamTokenLockEnabled,
    securityWarnings: current.securityWarnings,
  };
}

/**
 * Replays an already accepted player action onto one undo snapshot. A snapshot from another round,
 * or from before answering opened, rejects the action and is returned unchanged.
 */
export function replayActionOnSnapshot(
  snapshot: KrampusGameState,
  event: PlayerActionEvent,
  hostNow: number,
  current: KrampusGameState
): KrampusGameState {
  const res = applyPlayerAction(restoreHostSnapshot(snapshot, current), event, hostNow);
  return res.status === 'APPLIED' ? res.nextState : snapshot;
}
