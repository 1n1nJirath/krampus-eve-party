import { INITIAL_TEAMS, TEAM_ORDER } from '../data/initialData';
import type { KrampusGameState, Team, TeamId } from '../types/game';

/** Left alone for this long, a game is probably over, so the GM is asked whether to go on with it. */
export const LONG_BREAK_MS = 3 * 60 * 60 * 1000;
const LAST_PLAYED_KEY = 'krampus_last_played_at';

/** The teams as nobody had signed in yet. Only the members stay: the GM has sorted them into gangs. */
export function clearTeamsForNewGame(teams: Record<TeamId, Team>): Record<TeamId, Team> {
  const cleared = structuredClone(INITIAL_TEAMS);
  for (const tid of TEAM_ORDER) {
    const { members, roster, subGm } = teams[tid];
    if (members?.length) {
      cleared[tid].members = structuredClone(members);
      cleared[tid].roster = members.map((m) => m.name);
    }
    if (roster?.length) cleared[tid].roster = [...roster];
    if (subGm?.name) cleared[tid].subGm = { ...structuredClone(subGm), isSubGm: true };
  }
  return cleared;
}

/**
 * A room saved at the gate by an older version may hold another starting amount. As long as no money
 * has moved, the gangs start with today's.
 */
export function withTodaysStart(state: KrampusGameState): KrampusGameState {
  const { round, elfAuction, transactions } = state;
  if (round.gameStage !== 'LOBBY' || elfAuction || transactions.length > 0) return state;
  const teams = { ...state.teams };
  for (const tid of TEAM_ORDER) teams[tid] = { ...teams[tid], coins: INITIAL_TEAMS[tid].coins };
  return { ...state, teams };
}

/** Whether there is anything of an earlier game that a new one would have to get rid of. */
export function hasBeenPlayed({ round, teams, elfAuction, submissions }: KrampusGameState): boolean {
  return (
    round.gameStage !== 'LOBBY' ||
    Boolean(elfAuction) ||
    Object.keys(submissions).length > 0 ||
    TEAM_ORDER.some((tid) => teams[tid].isRegistered || teams[tid].coins !== INITIAL_TEAMS[tid].coins)
  );
}

export const isLeftBehind = (state: KrampusGameState, lastPlayedAt: number, now: number): boolean =>
  now - lastPlayedAt >= LONG_BREAK_MS && hasBeenPlayed(state);

/** Remembers when somebody last did something. What the page does by itself doesn't count. */
export function markPlayed(now: number = Date.now()): void {
  try {
    localStorage.setItem(LAST_PLAYED_KEY, String(now));
  } catch {
    // Without storage the game asks nothing
  }
}

export function readLastPlayedAt(): number | null {
  try {
    return Number(localStorage.getItem(LAST_PLAYED_KEY)) || null;
  } catch {
    return null;
  }
}
