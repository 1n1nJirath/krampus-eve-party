import type { KrampusGameState } from '../types/game';
import { getActiveTeamIds } from '../data/initialData';

/** The Host may stop the clock just before a screen sees 0; this close still counts as time up. */
export const TIME_UP_GRACE_MS = 600;

type AlarmState = Pick<KrampusGameState, 'round' | 'teams' | 'submissions'>;

/** When the running clock hits 0, or null while no clock runs that the players still have to beat. */
export function getAlarmDeadline({ round, teams, submissions }: AlarmState): number | null {
  if (round.status !== 'ACTIVE' || round.isTimerRunning === false || round.isIntermission) return null;
  if (round.gameStage === 'QUIXORT' && round.toyFactory?.phase === 'PREP_10S') {
    return round.toyFactory.prepEndsAt ?? null;
  }
  // 2.2 throwing ends as soon as every team is done, although its clock keeps running
  const isThrowing =
    round.chronoPhase === 'TRAP_PLACEMENT' || round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE';
  if (round.gameStage === 'TIMEJINX' && isThrowing) {
    const active = getActiveTeamIds(teams);
    if (active.length > 0 && active.every((tid) => Boolean(submissions[tid]))) return null;
  }
  if (typeof round.timerEndAt === 'number') return round.timerEndAt;
  return typeof round.timerStartedAt === 'number'
    ? round.timerStartedAt + round.durationSeconds * 1000
    : null;
}

/** Whether a clock that a screen was counting, and that has now stopped, stopped because it ran out. */
export function didClockRunOut(deadline: number, now: number): boolean {
  return deadline - now <= TIME_UP_GRACE_MS;
}
