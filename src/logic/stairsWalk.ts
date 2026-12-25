import type { TeamId } from '../types/game';

export const LAST_STEP = 25;
/** The highest step a ghost can reach: only the living may go up to the throne. */
export const GHOST_LAST_STEP = 24.5;
/** As far as anybody gets while somebody else sits on the throne. */
export const OCCUPIED_LAST_STEP = 24;

export interface StairsWalker {
  teamId: TeamId;
  step: number;
  isGhost: boolean;
  /** For each statement of the question, whether the gang judged it right. null: it didn't answer. */
  hits: boolean[] | null;
  answeredInMs: number | null;
  /** Runs for double or nothing: two steps at a time, but one mistake and it falls to below where it began. */
  isRun?: boolean;
}

export interface StairsSwap {
  ghostTeamId: TeamId;
  humanTeamId: TeamId;
  atStep: number;
}

/** One statement: every gang moves at the same time, then ghosts take the bodies they ran into. */
export interface StairsStride {
  moves: Partial<Record<TeamId, 'hop' | 'dash' | 'slip' | 'tumble' | 'stay'>>;
  /** Where everybody stands after the move. */
  steps: Partial<Record<TeamId, number>>;
  swaps: StairsSwap[];
  ghostsAfter: Partial<Record<TeamId, boolean>>;
}

const answerOrder = (ms: number | null) => ms ?? Number.MAX_SAFE_INTEGER;

/**
 * The climb after an answer. The statements are settled one by one, and on each of them all gangs
 * that judged it right go up a step together. A ghost that comes to the same step as a living gang,
 * or crosses it, swaps places with it at once; each gang swaps at most once per question. When
 * several ghosts meet the same gang, the one that answered first gets the body. There is one throne:
 * the first living gang on it, or the one that answered first, keeps the others a step below.
 */
export function walkStairs(walkers: StairsWalker[], isThroneTaken = false): StairsStride[] {
  const now = walkers.map((w) => ({ ...w, start: w.step, hasFallen: false, hasSwapped: false }));
  let isTaken = isThroneTaken;
  const strideCount = Math.max(1, ...walkers.map((w) => w.hits?.length ?? 0));

  return Array.from({ length: strideCount }, (_, i) => {
    const before = new Map(now.map((w) => [w.teamId, w.step]));
    const moves: StairsStride['moves'] = {};
    now.forEach((w) => {
      if (w.hits === null) {
        // No answer costs a single step, on the first statement
        if (i === 0) {
          moves[w.teamId] = 'slip';
          w.step = Math.max(0, w.step - 1);
        }
      } else if (w.isRun && !w.hasFallen && w.hits[i] === false) {
        w.hasFallen = true;
        moves[w.teamId] = 'tumble';
        w.step = Math.max(0, w.start - 1);
      } else if (w.hits[i] && !w.hasFallen) {
        // A runner isn't there until all of it is right
        const isSeatOpen = !isTaken && !(w.isRun && i < w.hits.length - 1);
        const limit = w.isGhost ? GHOST_LAST_STEP : isSeatOpen ? LAST_STEP : OCCUPIED_LAST_STEP;
        const to = Math.min(limit, w.isRun ? w.start + 2 * (i + 1) : w.step + 1);
        moves[w.teamId] = to > w.step ? (w.isRun ? 'dash' : 'hop') : 'stay';
        w.step = Math.max(w.step, to);
      } else if (i < w.hits.length) {
        moves[w.teamId] = 'stay';
      }
    });

    if (!isTaken) {
      const [first, ...late] = now
        .filter((w) => !w.isGhost && w.step >= LAST_STEP)
        .sort((a, b) => answerOrder(a.answeredInMs) - answerOrder(b.answeredInMs));
      late.forEach((w) => {
        w.step = OCCUPIED_LAST_STEP;
        if ((before.get(w.teamId) ?? 0) >= OCCUPIED_LAST_STEP) moves[w.teamId] = 'stay';
      });
      isTaken = first !== undefined;
    }

    const swaps: StairsSwap[] = [];
    const hasMet = (ghost: StairsWalker, human: StairsWalker) => {
      const from = (before.get(human.teamId) ?? 0) - (before.get(ghost.teamId) ?? 0);
      const to = human.step - ghost.step;
      const hasMoved = [ghost, human].some((w) => before.get(w.teamId) !== w.step);
      return hasMoved && (Math.floor(human.step) === Math.floor(ghost.step) || from * to < 0);
    };
    now
      .filter((w) => w.isGhost && !w.hasSwapped)
      .sort((a, b) => answerOrder(a.answeredInMs) - answerOrder(b.answeredInMs))
      .forEach((ghost) => {
        const human = now.find(
          (w) => !w.isGhost && !w.hasSwapped && w.step < LAST_STEP && hasMet(ghost, w)
        );
        if (!human) return;
        ghost.isGhost = false;
        human.isGhost = true;
        ghost.hasSwapped = true;
        human.hasSwapped = true;
        swaps.push({
          ghostTeamId: ghost.teamId,
          humanTeamId: human.teamId,
          atStep: ghost.step,
        });
      });

    return {
      moves,
      swaps,
      steps: Object.fromEntries(now.map((w) => [w.teamId, w.step])),
      ghostsAfter: Object.fromEntries(now.map((w) => [w.teamId, w.isGhost])),
    };
  });
}
