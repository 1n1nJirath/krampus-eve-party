import type { RoundConfig, TeamId } from '../types/game';
import { getNormalizedChairAssignments } from './adminFlowLogic';
import { calculateSingleChronoChairDelta } from './chronoLogic';
import { withElfMoney } from './elfMoney';

export const CHAIR_COUNT = 10;

export interface ShownChair {
  /** Counted from the left, from 1 */
  number: number;
  year: number;
  isYearShown: boolean;
  seated: TeamId[];
  miss: number;
  /** Empty until the answer is out */
  look: '' | 'is-exact' | 'is-near' | 'is-far';
}

export function areChairYearsShown(round: RoundConfig): boolean {
  return round.status !== 'IDLE' || Boolean(round.game23ChoicesRevealed);
}

/** The ten chairs of 2.3 as every screen may show them right now. */
export function getShownChairs(round: RoundConfig): ShownChair[] {
  const isRevealed = round.status === 'REVEALED';
  const isEndsOnly = round.offlineChairMode === 'anchors_only';
  const areYearsShown = areChairYearsShown(round);
  const first = round.yearMin ?? (round.yearUnit === 'BE' ? 2533 : 1990);
  const assignments = getNormalizedChairAssignments(round);
  return Array.from({ length: CHAIR_COUNT }, (_, i) => {
    const year = first + i;
    const miss = Math.abs(year - round.targetYear);
    const isEnd = i === 0 || i === CHAIR_COUNT - 1;
    return {
      number: i + 1,
      year,
      isYearShown: areYearsShown && (isRevealed || !isEndsOnly || isEnd),
      seated: assignments[i] ?? [],
      miss,
      look: !isRevealed ? '' : miss === 0 ? 'is-exact' : miss <= 2 ? 'is-near' : 'is-far',
    };
  });
}

/** What a gang on this chair wins or loses, with its elf's help. */
export function getChairMoney(round: RoundConfig, chair: ShownChair, tid: TeamId): number {
  const { delta } = calculateSingleChronoChairDelta(chair.year, round.targetYear);
  return withElfMoney(round, tid, delta);
}
