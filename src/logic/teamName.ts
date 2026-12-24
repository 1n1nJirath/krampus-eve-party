import { Team, TeamId } from '../types/game';

/** Names that look the same on screen count as the same: ignores case, spaces and punctuation. */
export function normalizeTeamName(name: string): string {
  return name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '') || name.trim();
}

/** The other registered team already using this name, if any. */
export function findTeamUsingName(
  teams: Record<TeamId, Team>,
  name: string,
  exceptTeamId: TeamId
): Team | null {
  const wanted = normalizeTeamName(name);
  return (
    Object.values(teams).find(
      (t) => t.id !== exceptTeamId && t.isRegistered && normalizeTeamName(t.name) === wanted
    ) || null
  );
}

/**
 * Picks a random name no other team is using and this phone has not rolled yet.
 * Once every free name has been rolled, it starts over without repeating the last one.
 */
export function rollTeamName(
  names: string[],
  teams: Record<TeamId, Team>,
  teamId: TeamId,
  rolled: string[],
  random: () => number = Math.random
): string | null {
  const free = names.filter((n) => !findTeamUsingName(teams, n, teamId));
  const fresh = free.filter((n) => !rolled.includes(n));
  const last = rolled[rolled.length - 1];
  const pool = fresh.length > 0 ? fresh : free.length > 1 ? free.filter((n) => n !== last) : free;
  return pool.length > 0 ? pool[Math.floor(random() * pool.length)] : null;
}
