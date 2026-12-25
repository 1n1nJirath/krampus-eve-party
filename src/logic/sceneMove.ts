import type { KrampusGameState } from '../types/game';

export type ScenePlace =
  | 'gate'
  | 'mansion'
  | 'map'
  | 'doors'
  | 'cinema'
  | 'factory'
  | 'gallows'
  | 'stairs'
  | 'treasury'
  | 'break'
  | 'finale';

/** Where the big screen is, and which page of that place is up. */
export interface Scene {
  place: ScenePlace;
  view: string;
}

/**
 * How one scene gives way to the next. FADE: another page of the same place. ENTER: through the
 * mansion's front door. RISE: up to the stairs. LAMP: the light closes in, then opens again.
 * WALK: through the dark to another place.
 */
export type SceneMove = 'FADE' | 'ENTER' | 'RISE' | 'LAMP' | 'WALK';

function getPlace({ round, showLeaderboardOverlay }: KrampusGameState): ScenePlace {
  if (round.isIntermission) return 'break';
  if (round.gameStage === 'FINALE') return 'finale';
  if (showLeaderboardOverlay) return 'treasury';
  switch (round.gameStage) {
    case 'LOBBY':
      return 'gate';
    case 'WORLD_MAP':
      if (round.introStep === 'AUCTION') return 'gate';
      return round.introStep === 'MANSION' ? 'mansion' : 'map';
    case 'POLL_MINE':
      return 'doors';
    case 'TIMEJINX':
      return 'cinema';
    case 'QUIXORT':
      return 'factory';
    default: {
      const phase = round.lastMan?.phase ?? '';
      return phase.startsWith('PART2_') || phase === 'CHAMPION' ? 'stairs' : 'gallows';
    }
  }
}

/**
 * Answers are shown on the page the question was on, where every piece moves by itself, so a
 * reveal is not another page.
 */
const SAME_PAGE: Record<string, string> = {
  PART1_TRIVIA_REVEAL: 'PART1_TRIVIA',
  PART1_MINIGAME_REVEAL: 'PART1_MINIGAME',
  PART2_REVEAL: 'PART2_QUESTION',
  CHAMPION: 'PART2_QUESTION',
};

function getView(state: KrampusGameState, place: ScenePlace): string {
  const { round, elfAuction } = state;
  if (place === 'treasury' || place === 'break' || place === 'finale' || place === 'map') return '';
  const sheet = [state.storySlideIndex ?? '', Boolean(round.elfIntro), Boolean(round.briefingOpen)];
  switch (place) {
    case 'gate':
      return [
        ...sheet,
        round.gameStage,
        elfAuction?.phase,
        elfAuction?.opening?.step,
      ].join();
    case 'doors':
      return [
        ...sheet,
        round.id,
        round.pollMineTurnPhase === 'QUESTION_REVEAL',
        round.pollMineTurnPhase === 'GAME1_SUMMARY',
      ].join();
    case 'cinema':
      return [
        ...sheet,
        round.id,
        round.chronoPhase,
        Boolean(round.chronoShowTacticalReveal),
        Boolean(round.questionPreviewOpen),
      ].join();
    case 'factory':
      return [...sheet, round.toyFactory?.roundIndex, round.toyFactory?.phase].join();
    case 'gallows':
    case 'stairs': {
      const lms = round.lastMan;
      const phase = lms?.phase ?? '';
      return [
        ...sheet,
        SAME_PAGE[phase] ?? phase,
        place === 'gallows' ? lms?.part1Round : lms?.part2QuestionIndex,
      ].join();
    }
    default:
      return sheet.join();
  }
}

export function getScene(state: KrampusGameState): Scene {
  const place = getPlace(state);
  return { place, view: getView(state, place) };
}

export const isSameScene = (a: Scene, b: Scene) => a.place === b.place && a.view === b.view;

const ROOMS: ScenePlace[] = ['doors', 'cinema', 'factory', 'gallows'];

/** Null when nothing changes, or when the ride over the map already links the two. */
export function getSceneMove(from: Scene, to: Scene): SceneMove | null {
  if (isSameScene(from, to)) return null;
  if (from.place === to.place) return 'FADE';
  if (from.place === 'map' && ROOMS.includes(to.place)) return null;
  if (from.place === 'break' || to.place === 'break' || to.place === 'finale') return 'LAMP';
  // The same mansion in the same snow
  if (from.place === 'gate' && to.place === 'mansion') return 'FADE';
  if (from.place === 'mansion' && to.place === 'map') return 'ENTER';
  if (from.place === 'gallows' && to.place === 'stairs') return 'RISE';
  return 'WALK';
}
