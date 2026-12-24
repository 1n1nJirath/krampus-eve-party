import type { LastManStandingState, RoundConfig, TeamId } from '../types/game';
import { glide, spinEase } from './spinMotion';

export type DareVote = 'SPARE' | 'EXECUTE';

/** Opening the ballots of the execution vote, in ms after the GM reveals them. */
const FIRST_BALLOT_MS = 1300;
const BALLOT_MS = 2100;
export const LAST_BALLOT_PAUSE_MS = 2700;
/** A gang lands on the scales this long after its ballot opens. */
export const PAN_LANDING_MS = 520;
/** The axe lands this long after `answer-gallows.mp3` starts. */
export const AXE_FALL_MS = 420;

/** The blade speaks for itself for a moment before the words come. */
const SHOCK_MS = 700;

/** One spin of the wheel for a tied vote. */
export const DARE_SPIN_MS = 8800;
/** Once it stops, the camera first finds the accused, then the blade moves. */
export const WHEEL_TO_BLADE_MS = 1500;

export interface Ballot {
  teamId: TeamId;
  vote: DareVote;
}

/** The ballots in the order they are opened: the two sides stay level for as long as they can. */
export function getBallots(votes: LastManStandingState['dareVotes'] | undefined): Ballot[] {
  const all = (Object.entries(votes ?? {}) as Array<[TeamId, DareVote | undefined]>).flatMap(
    ([teamId, vote]) => (vote ? [{ teamId, vote }] : [])
  );
  const spare = all.filter((b) => b.vote === 'SPARE');
  const execute = all.filter((b) => b.vote === 'EXECUTE');
  const [fewer, more] = spare.length < execute.length ? [spare, execute] : [execute, spare];
  return more.flatMap((ballot, i) => (fewer[i] ? [fewer[i], ballot] : [ballot]));
}

export interface DareShow {
  /** Changes with every show. */
  key: string;
  /** When each ballot opens. Empty for the wheel. */
  ballotsMs: number[];
  /** When the blade starts to move. */
  fallMs: number;
  /** When the gangs' fate shows, on the big screen and on the phones. */
  resultMs: number;
}

/** What the big screen plays before the result of an execution vote may show anywhere else. */
export function getDareShow(round: RoundConfig): DareShow | null {
  const lms = round.lastMan;
  if (
    round.gameStage !== 'TRIVIA_MURDER' ||
    lms?.phase !== 'PART1_MINIGAME_REVEAL' ||
    lms.activeMinigame !== 'DARE_VOTE'
  ) {
    return null;
  }
  if (lms.dareTieBreakerActive) {
    return lms.activeDareWheelSliceId
      ? {
          key: `wheel-${lms.part1Round}-${lms.activeDareWheelSliceId}`,
          ballotsMs: [],
          fallMs: DARE_SPIN_MS + WHEEL_TO_BLADE_MS,
          resultMs: DARE_SPIN_MS + WHEEL_TO_BLADE_MS + AXE_FALL_MS + SHOCK_MS,
        }
      : null;
  }
  const ballotsMs = getBallots(lms.dareVotes).map((_, i) => FIRST_BALLOT_MS + i * BALLOT_MS);
  const last = ballotsMs[ballotsMs.length - 1] ?? 0;
  return {
    key: `vote-${lms.part1Round}`,
    ballotsMs,
    fallMs: last + LAST_BALLOT_PAUSE_MS,
    resultMs: last + LAST_BALLOT_PAUSE_MS + AXE_FALL_MS + SHOCK_MS,
  };
}

/** The gangs being judged. The floor is emptied once they are, so after that the results name them. */
export function getAccused(lms: LastManStandingState, activeTeams: TeamId[]): TeamId[] {
  const judged = activeTeams.filter((tid) => lms.dareTieBreakResults?.[tid]);
  if (judged.length > 0) return judged;
  return activeTeams.filter(
    (tid) => lms.teamStates?.[tid]?.inKillingFloor && !lms.teamStates[tid].isGhost
  );
}

const part = (t: number, start: number, end: number) =>
  Math.max(0, Math.min(1, (t - start) / (end - start)));

/** When the wheel for a tied vote hangs between two wedges, as shares of the spin. */
export const DARE_WHEEL_HANGS = [0.58, 0.81];

/**
 * Rotation of the wheel at progress `t`, ending on `target` with the middle of a wedge of `wedge`
 * degrees on top. It hangs just before an edge twice. `isSlippingOver` starts it on the wedge
 * before the winner, which always means the opposite fate, so the first hang gives nothing away.
 */
export function getDareWheelRot(
  t: number,
  target: number,
  wedge: number,
  isSlippingOver: boolean
): number {
  const firstHang = target + (isSlippingOver ? -wedge * 0.57 : wedge * 0.36);
  const secondHang = target + wedge * 0.44;
  const shiver = (p: number) => Math.sin(p * Math.PI * 6) * Math.sin(p * Math.PI) * 0.7;
  return (
    firstHang * spinEase(part(t, 0, 0.58)) +
    shiver(part(t, 0.58, 0.71)) +
    (secondHang - firstHang) * glide(part(t, 0.71, 0.81)) +
    shiver(part(t, 0.81, 0.9)) -
    wedge * 0.44 * glide(part(t, 0.9, 1))
  );
}
