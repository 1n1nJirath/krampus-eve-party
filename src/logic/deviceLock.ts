import { TEAM_ORDER } from '../data/initialData';
import type { KrampusGameState, TeamId } from '../types/game';

export type AppRoute = 'DISPLAY' | 'ADMIN' | 'PLAY' | 'MC' | 'HOME';

/** The gang a phone entered with a QR code of this game. */
export interface BoundDevice {
  teamId: TeamId;
  token: string;
}

const SEAL_LENGTH = 4;

/**
 * A short fingerprint of a secret. Many secrets share one, so it can be shown to everybody: a phone
 * can check its own token with it, but nobody can read a token from it.
 */
export function getSeal(label: string, secret: string): string {
  let hash = 0x811c9dc5;
  for (const char of `${label}:${secret}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  }
  return (hash % 36 ** SEAL_LENGTH).toString(36).padStart(SEAL_LENGTH, '0');
}

/** The seals of all gangs in one string. undefined while the GM has the lock off. */
export function getTeamSeals(
  state: Pick<KrampusGameState, 'teamSessionTokens' | 'teamTokenLockEnabled' | 'teamSeals'>
): string | undefined {
  const tokens = state.teamSessionTokens;
  if (!tokens) return state.teamSeals;
  if (state.teamTokenLockEnabled === false) return undefined;
  return TEAM_ORDER.map((tid) => getSeal(tid, tokens[tid])).join('');
}

export function isTokenSealed(seals: string, teamId: TeamId, token: string | undefined): boolean {
  const start = TEAM_ORDER.indexOf(teamId) * SEAL_LENGTH;
  return Boolean(token) && getSeal(teamId, token!) === seals.slice(start, start + SEAL_LENGTH);
}

/**
 * - `open`: show the page
 * - `trespass`: this phone belongs to a gang and wants to go elsewhere
 * - `scan`: needs the QR code of a gang of this game
 * - `pin`: only for the GM's own devices
 * - `checking`: the GM's screen has not answered yet
 */
export type Access = 'open' | 'trespass' | 'scan' | 'pin' | 'checking';

/** Whether a gang's phone is still its phone: a reset or the GM's unlock button gives it a new token. */
export const isStillBound = (bound: BoundDevice | null, seals: string | undefined) =>
  Boolean(bound && (!seals || isTokenSealed(seals, bound.teamId, bound.token)));

export function decideAccess({
  route,
  target,
  targetToken,
  bound,
  isGmDevice,
  hasState,
  seals,
}: {
  route: AppRoute;
  /** The gang that /play would open. */
  target: TeamId | null;
  targetToken: string | undefined;
  bound: BoundDevice | null;
  /** Somebody has entered the PIN on it. */
  isGmDevice: boolean;
  /** The state of the game has arrived. */
  hasState: boolean;
  seals: string | undefined;
}): Access {
  const isBound = !isGmDevice && isStillBound(bound, seals);
  if (route !== 'PLAY') {
    if (isBound) return 'trespass';
    return !isGmDevice && (route === 'DISPLAY' || route === 'MC') ? 'pin' : 'open';
  }
  const isElsewhere = isBound && target !== bound!.teamId;
  if (!hasState) return target && targetToken && !isElsewhere ? 'open' : 'checking';
  if (!seals) return 'open';
  if (isElsewhere) return 'trespass';
  // A made-up token in the link does not cost a gang its own page
  if (isBound) return 'open';
  return target && isTokenSealed(seals, target, targetToken) ? 'open' : 'scan';
}
