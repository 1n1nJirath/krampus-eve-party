import type { KrampusGameState, RoundConfig } from '../types/game';
import type { BgmTrack } from '../utils/bgm';
import { getActiveTeamIds } from '../data/initialData';
import { getAlarmDeadline } from './timeAlarm';

type CueState = Pick<
  KrampusGameState,
  'round' | 'teams' | 'submissions' | 'showLeaderboardOverlay' | 'elfAuction'
>;

const MINIGAMES = {
  DEATH_DICE: 'dice',
  POISONED_WINE: 'wine',
  AMIDAKUJI: 'ladder',
  DARE_VOTE: 'dare',
  SPLIT_OR_STEAL: 'split',
} as const;

/** Every activity has a calm track (rules, waiting, answers) and a tense one (a clock is running). */
function getActivityTracks(round: RoundConfig): { calm: BgmTrack; tense: BgmTrack } {
  switch (round.gameStage) {
    case 'POLL_MINE': {
      const part = round.eightDoorsSubRound;
      const n = part === 'SUB3_POLARITY' ? 3 : part === 'SUB2_SNAKE_DRAFT' ? 2 : 1;
      return { calm: `doors${n}-calm`, tense: `doors${n}-tense` };
    }
    case 'TIMEJINX': {
      const part = round.chronoSubRound;
      const n = part === 'CHRONO_SUB3_FAST_FINGER' ? 3 : part === 'CHRONO_SUB2_TRAP' ? 2 : 1;
      return { calm: `cinema${n}-calm`, tense: `cinema${n}-tense` };
    }
    case 'QUIXORT':
      return {
        calm: 'toys-calm',
        tense: round.toyFactory?.phase === 'PREP_10S' ? 'toys-memory-tense' : 'toys-sort-tense',
      };
    case 'TRIVIA_MURDER': {
      const phase = round.lastMan?.phase ?? '';
      if (phase.startsWith('PART2_')) return { calm: 'stairs-calm', tense: 'stairs-tense' };
      const minigame = round.lastMan?.activeMinigame;
      if (phase.includes('MINIGAME') && minigame) {
        const name = MINIGAMES[minigame];
        return { calm: `${name}-calm`, tense: `${name}-tense` };
      }
      return { calm: 'gallows-calm', tense: 'gallows-tense' };
    }
    default:
      return { calm: 'lobby', tense: 'lobby' };
  }
}

/** Somebody is about to reach the throne, or Krampus is right behind them. */
function isStairsClose({ round, teams }: CueState): boolean {
  const lms = round.lastMan;
  if (!lms) return false;
  return getActiveTeamIds(teams).some((tid) => {
    const team = lms.teamStates[tid];
    return team && !team.isGhost && (team.step >= 18 || team.step - lms.krampusStep <= 2);
  });
}

export interface BgmCue {
  track: BgmTrack;
  /** Likely to be played next, so worth loading now. */
  next?: BgmTrack;
  /** When the running clock hits 0; the music builds up towards its last 10 seconds. */
  deadline: number | null;
}

/** Picks the music for what the big screen is showing. */
export function getBgmCue(state: CueState, isBriefing: boolean): BgmCue {
  const { round } = state;
  if (round.gameStage === 'FINALE') {
    return { track: (round.finaleRevealStep ?? 0) >= 4 ? 'finale' : 'gallows-calm', next: 'finale', deadline: null };
  }
  if (round.isIntermission) return { track: 'lobby', deadline: null };
  if (state.showLeaderboardOverlay) return { track: 'money', deadline: null };
  if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan?.phase === 'CHAMPION') {
    return { track: 'finale', deadline: null };
  }
  if (state.elfAuction && state.elfAuction.phase !== 'DONE') return { track: 'money', deadline: null };

  const { calm, tense } = getActivityTracks(round);
  const deadline = isBriefing || round.elfIntro ? null : getAlarmDeadline(state);
  if (deadline === null) return { track: calm, next: tense, deadline };
  const isClose = tense === 'stairs-tense' && isStairsClose(state);
  return { track: isClose ? 'stairs-close-tense' : tense, next: calm, deadline };
}
