import type { KrampusGameState, RoundConfig } from '../types/game';
import type { BgmTrack } from '../utils/bgm';
import { getActiveTeamIds } from '../data/initialData';
import { shouldShowQuestionOnPlayerScreen } from './adminFlowLogic';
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

/** Every activity has a calm track (rules, waiting) and a tense one (a clock is running). */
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
        tense:
          round.toyFactory?.phase === 'PREP_10S'
            ? 'toys-memory-tense'
            : round.toyFactory?.phase === 'TOPIC_SELECT'
            ? 'toys-box-tense'
            : 'toys-sort-tense',
      };
    case 'TRIVIA_MURDER': {
      const phase = round.lastMan?.phase ?? '';
      if (phase.startsWith('PART2_')) return { calm: 'stairs-calm', tense: 'stairs-tense' };
      if (phase === 'PART1_BARGAIN') return { calm: 'bargain-show', tense: 'bargain-tense' };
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

/** Music of its own for a moment in which no clock runs: a question to read, a draw, an answer. */
function getMomentTrack(round: RoundConfig, isSecret: boolean): BgmTrack | null {
  const isReading = round.status !== 'REVEALED' && shouldShowQuestionOnPlayerScreen(round);
  switch (round.gameStage) {
    case 'WORLD_MAP':
      return round.introStep === 'MANSION' ? 'mansion' : 'map';
    case 'POLL_MINE': {
      if (isSecret) return null;
      if (round.pollMineTurnPhase === 'AWAITING_NEXT_TURN') {
        const outcome = round.pollMineLastTurnOutcome;
        return outcome ? (outcome.isCorrect ? 'doors-good' : 'doors-bad') : null;
      }
      if (round.status === 'REVEALED') return 'doors-result';
      return isReading ? 'doors-think' : null;
    }
    case 'TIMEJINX': {
      if (round.chronoSubRound === 'CHRONO_SUB2_TRAP') {
        switch (round.chronoPhase) {
          case 'SPIN_WHEEL':
            return round.chronoSpinStatus === 'SPINNING' ? 'wheel' : null;
          case 'GAME2_2_EVENT':
            return 'slots';
          case 'GAME2_2_TACTICAL_REVEAL':
            return 'attack';
        }
      }
      if (round.status === 'REVEALED') return isSecret ? null : 'cinema-result';
      return isReading ? 'cinema-think' : null;
    }
    case 'QUIXORT':
      switch (round.toyFactory?.phase) {
        case 'TOPIC_REVEAL':
          return 'toys-box';
        case 'REVEAL_JUDGE':
          return 'toys-judge';
        case 'ROUND_SUMMARY':
          return 'toys-result';
        case 'PREP_10S':
        case 'ACTION':
          return isReading ? 'toys-think' : null;
        default:
          return null;
      }
    case 'TRIVIA_MURDER': {
      const lms = round.lastMan;
      if (!lms) return null;
      if (lms.activeDareWheelSliceId) return 'dare-show';
      switch (lms.phase) {
        case 'PART1_TRIVIA':
          return isReading ? 'gallows-think' : null;
        case 'PART1_TRIVIA_REVEAL':
          return isSecret ? 'gallows-think' : 'gallows-result';
        case 'PART1_BARGAIN':
          return isSecret ? 'bargain-tense' : 'bargain-show';
        case 'PART1_MINIGAME_POSTER':
          return 'minigame-draw';
        case 'PART1_MINIGAME_REVEAL':
          return lms.activeMinigame ? `${MINIGAMES[lms.activeMinigame]}-show` : null;
        case 'PART1_GREED_TAX':
          return isSecret ? 'split-show' : 'gallows-result';
        case 'PART2_INTRO':
        case 'PART2_STAIRCASE_PREVIEW':
          return 'stairs-intro';
        case 'PART2_QUESTION':
          return isReading ? 'stairs-think' : null;
        default:
          return null;
      }
    }
    default:
      return null;
  }
}

/** Likely to follow the running clock, so worth loading while it runs. */
function getTrackAfterClock(round: RoundConfig, calm: BgmTrack): BgmTrack {
  switch (round.gameStage) {
    case 'TIMEJINX':
      return round.chronoSubRound === 'CHRONO_SUB2_TRAP' && round.chronoPhase !== 'YEAR_GUESS'
        ? 'attack'
        : 'cinema-result';
    case 'QUIXORT':
      return round.toyFactory?.phase === 'ACTION' ? 'toys-judge' : calm;
    case 'TRIVIA_MURDER': {
      const lms = round.lastMan;
      if (lms?.phase.startsWith('PART2_')) return 'stairs-run';
      if (lms?.phase === 'PART1_MINIGAME' && lms.activeMinigame) {
        return `${MINIGAMES[lms.activeMinigame]}-show`;
      }
      return lms?.phase === 'PART1_BARGAIN' ? calm : 'gallows-result';
    }
    default:
      return calm;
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

/**
 * Picks the music for what the big screen is showing. `isSecret` is on while the big screen
 * still keeps a result to itself (a door in game 1, an answer in the killing floor), and `stairsMusic` is set while the gangs climb after an answer.
 */
export function getBgmCue(
  state: CueState,
  isBriefing: boolean,
  isSecret = false,
  stairsMusic: 'run' | 'hunt' | null = null
): BgmCue {
  const { round } = state;
  if (round.gameStage === 'FINALE') {
    return { track: (round.finaleRevealStep ?? 0) >= 4 ? 'finale' : 'podium', next: 'finale', deadline: null };
  }
  if (round.isIntermission) return { track: 'break', deadline: null };
  if (state.showLeaderboardOverlay) return { track: 'money', deadline: null };
  const isChampion = round.gameStage === 'TRIVIA_MURDER' && round.lastMan?.phase === 'CHAMPION';
  if (stairsMusic) {
    const next = isChampion ? 'finale' : stairsMusic === 'run' ? 'stairs-hunt' : 'stairs-calm';
    return { track: `stairs-${stairsMusic}`, next, deadline: null };
  }
  if (isChampion) {
    return { track: 'finale', deadline: null };
  }
  if (round.gameStage === 'WORLD_MAP' && round.introStep === 'AUCTION' && state.elfAuction) {
    const { phase, opening } = state.elfAuction;
    if (opening) return { track: 'money', next: 'guests', deadline: null };
    if (phase === 'DRAWING') return { track: 'elf-draw', next: 'auction', deadline: null };
    return { track: phase === 'BIDDING' ? 'auction' : 'elf', next: 'elf-draw', deadline: null };
  }
  // Once everybody has an elf, the gangs sign in
  if (round.gameStage === 'LOBBY' && state.elfAuction) {
    return { track: 'guests', next: 'mansion', deadline: null };
  }
  if (round.elfIntro) return { track: 'elf', deadline: null };

  const { calm, tense } = getActivityTracks(round);
  const deadline = isBriefing ? null : getAlarmDeadline(state);
  if (deadline === null) {
    const moment = isBriefing ? null : getMomentTrack(round, isSecret);
    return { track: moment ?? calm, next: tense, deadline };
  }
  const isClose = tense === 'stairs-tense' && isStairsClose(state);
  return { track: isClose ? 'stairs-close-tense' : tense, next: getTrackAfterClock(round, calm), deadline };
}
