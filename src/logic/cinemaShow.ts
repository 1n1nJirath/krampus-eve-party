import type { RoundConfig, TeamId, TeamSubmission } from '../types/game';
import { getNormalizedChairAssignments } from './adminFlowLogic';
import { CHAIR_COUNT } from './chairShow';

/*
 * How the haunted cinema tells an answer of room 2: every question has a joke of its own. All times
 * are in ms from the moment the GM reveals it, and no other screen may tell the result before.
 */

/** Three for the guesses in 2.1, three for 2.2 and three for the chairs of 2.3. */
export type CinemaTrick =
  /** The film stops on a wrong number, and then slips on. */
  | 'slip'
  /** The picture loads up to 99%, starts again, and burns through. */
  | 'burn'
  /** Krampus stands in front of the projector. */
  | 'shadow'
  /** A bomb that won't go off, until he pokes it. */
  | 'fuse'
  /** Advertisements, with a button that runs away. */
  | 'advert'
  /** The number is on its head. */
  | 'upside'
  /** The spotlight falls in love with the wrong chair. */
  | 'search'
  /** The wrong chairs drop through the floor, one after another. */
  | 'sink'
  /** Krampus smells his way along the chairs. */
  | 'sniff';

const TRICKS: Record<string, CinemaTrick[]> = {
  CHRONO_SUB1_CLASSIC: ['slip', 'burn', 'shadow'],
  CHRONO_SUB2_TRAP: ['fuse', 'advert', 'upside'],
  CHRONO_SUB3_FAST_FINGER: ['search', 'sink', 'sniff'],
};

/** The wrong chairs go faster and faster, and the last one keeps everybody waiting. */
const SINK_MS = [900, 1700, 2400, 3000, 3500, 3950, 4350, 4750, 7600];

/** When each step of the joke begins. The last one is the answer itself. */
const STEPS_MS: Record<CinemaTrick, number[]> = {
  slip: [2300, 4300, 6600],
  burn: [2000, 3900, 5600, 7000],
  shadow: [1500, 3500, 5000],
  fuse: [2500, 4000, 5400],
  advert: [1900, 3200, 4500, 6500],
  upside: [1800, 4000, 5600],
  search: [1400, 2500, 3600, 5700, 7300],
  sink: [...SINK_MS, 8500],
  sniff: [1700, 3300, 5200, 6900],
};

/** The number stands alone for a moment before the gangs learn what it did to them. */
const BEFORE_TICKETS_MS = 1500;
/** The gangs' tickets come one by one, the wildest guess first. */
export const TICKET_EVERY_MS = 450;

export interface CinemaShow {
  key: string;
  trick: CinemaTrick;
  stepsMs: number[];
  answerMs: number;
  ticketsMs: number;
  /** Everybody has their money, and the phones may tell. */
  resultMs: number;
}

/** Which of the three questions of its part is on, from the preset id (tj-1 to tj-9). */
export function getReelNumber(round: RoundConfig): number {
  const match = String(round.presetId || round.id || '').match(/(\d+)/);
  const parsed = match ? parseInt(match[1], 10) : 1;
  return ((Math.max(1, parsed) - 1) % 3) + 1;
}

export function getCinemaShow(round: RoundConfig): CinemaShow | null {
  if (round.gameStage !== 'TIMEJINX' || round.status !== 'REVEALED') return null;
  if (!Number.isFinite(round.targetYear) || round.cinemaSkipId === round.id) return null;
  const tricks =
    TRICKS[round.chronoSubRound ?? 'CHRONO_SUB1_CLASSIC'] ?? TRICKS.CHRONO_SUB1_CLASSIC;
  const trick = tricks[getReelNumber(round) - 1];
  const stepsMs = STEPS_MS[trick];
  const answerMs = stepsMs[stepsMs.length - 1];
  const ticketsMs = answerMs + BEFORE_TICKETS_MS;
  return {
    key: `cinema-${round.id}`,
    trick,
    stepsMs,
    answerMs,
    ticketsMs,
    resultMs: ticketsMs + 4 * TICKET_EVERY_MS,
  };
}

/** The round as it may be shown while the joke still runs: the answers are in, and nothing is out yet. */
export const hideCinemaAnswer = (round: RoundConfig): RoundConfig => ({
  ...round,
  status: 'LOCKED',
});

/**
 * The wrong number Krampus shows first. One that a gang has guessed, if there is any, so that somebody
 * cheers too early; the closest one, so that it is easy to believe.
 */
export function getFakeAnswer(
  round: RoundConfig,
  submissions: Partial<Record<TeamId, TeamSubmission>>
): number {
  const target = round.targetYear;
  const min = round.yearMin ?? 0;
  const max = round.yearMax ?? Infinity;
  const guesses = Object.values(submissions)
    .map((sub) => Number(sub?.value))
    .filter((guess) => Number.isFinite(guess) && guess !== target && guess >= min && guess <= max)
    .sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b);
  if (guesses.length > 0) return guesses[0];
  return target + 4 <= max ? target + 4 : Math.max(min, target - 4);
}

/** The frames of the film between the wrong number and the right one. */
export function getSlipFrames(fake: number, target: number): number[] {
  const between = [0.35, 0.6, 0.8]
    .map((share) => Math.round(fake + (target - fake) * share))
    .filter((year) => year !== fake && year !== target);
  return [fake, ...new Set(between), target];
}

export interface ChairHunt {
  /** Where the answer is, from 0. */
  right: number;
  /** The chair he falls for first: somebody sits on it, if anybody is wrong. */
  fake: number;
  /** All others, in the order in which they go. The last one is `fake`. */
  wrong: number[];
}

export function getChairHunt(round: RoundConfig): ChairHunt {
  const first = round.yearMin ?? (round.yearUnit === 'BE' ? 2533 : 1990);
  const right = Math.min(CHAIR_COUNT - 1, Math.max(0, round.targetYear - first));
  const assignments = getNormalizedChairAssignments(round);
  const others = Array.from({ length: CHAIR_COUNT }, (_, i) => i).filter((i) => i !== right);
  const byDistance = (a: number, b: number) => Math.abs(a - right) - Math.abs(b - right) || a - b;
  const taken = others.filter((i) => assignments[i]?.length);
  const fake = [...(taken.length > 0 ? taken : others)].sort(byDistance)[0];
  // Empty chairs first, so that everybody who sits stays in for as long as possible
  const wrong = others
    .filter((i) => i !== fake)
    .sort(
      (a, b) =>
        Number(taken.includes(a)) - Number(taken.includes(b)) ||
        ((a * 7 + right) % 10) - ((b * 7 + right) % 10)
    );
  return { right, fake, wrong: [...wrong, fake] };
}
