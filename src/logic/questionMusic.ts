import type { KrampusGameState, LastManMinigameId, MusicVideo, RoundConfig } from '../types/game';
import { getPart2QuestionByIndex } from './game4';
import { getPlanKey, type GmPlan } from './gmPlan';
import { getQuestionsForMode } from './questionModeLogic';

const VIDEO_ID = /^[\w-]{11}$/;

/** "90", "90s" and "1h2m3s", the ways YouTube writes where to start. */
function parseStart(text: string | null): number {
  const [, h, m, s] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(text ?? '') ?? [];
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
}

/** The video in a link as people copy it from YouTube, or null if there is none in it. */
export function parseYouTubeLink(link: string): Pick<MusicVideo, 'id' | 'start'> | null {
  const text = link.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const path = url.pathname.split('/').filter(Boolean);
  let id: string | null | undefined;
  if (host === 'youtu.be') id = path[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = ['shorts', 'embed', 'live'].includes(path[0]) ? path[1] : url.searchParams.get('v');
  }
  if (!id || !VIDEO_ID.test(id)) return null;
  return { id, start: parseStart(url.searchParams.get('t') ?? url.searchParams.get('start')) };
}

export const getToysMusicKey = (roundIndex: number) => `toys-${roundIndex}`;
export const getTriviaMusicKey = (part1Round: number) => `gallows-${part1Round}`;
export const getMinigameMusicKey = (id: LastManMinigameId) => `minigame-${id}`;
export const getStairsMusicKey = (questionId: string) => `stairs-${questionId}`;

type MusicState = Pick<KrampusGameState, 'round' | 'gameMode' | 'lastManPart2Questions'>;

function getGallowsKey(state: MusicState, lms: NonNullable<RoundConfig['lastMan']>): string | null {
  if (lms.phase === 'CHAMPION') return null;
  if (lms.phase.startsWith('PART2_')) {
    const questions =
      state.lastManPart2Questions ||
      getQuestionsForMode(state.gameMode || 'live').lastManPart2Questions;
    const question = getPart2QuestionByIndex(
      questions,
      lms.part2QuestionIndex,
      lms.part2QuestionOrder
    );
    return question ? getStairsMusicKey(question.id) : null;
  }
  if (lms.phase.includes('MINIGAME') && lms.activeMinigame)
    return getMinigameMusicKey(lms.activeMinigame);
  return getTriviaMusicKey(lms.part1Round);
}

/** Which question or minigame is up, as the key of its music in the GM's plan. */
export function getMusicKey(state: MusicState): string | null {
  const { round } = state;
  if (round.isIntermission || round.elfIntro) return null;
  switch (round.gameStage) {
    case 'POLL_MINE':
    case 'TIMEJINX':
      return getPlanKey(round.presetId) || null;
    case 'QUIXORT':
      return round.toyFactory ? getToysMusicKey(round.toyFactory.roundIndex) : null;
    case 'TRIVIA_MURDER':
      return round.lastMan ? getGallowsKey(state, round.lastMan) : null;
    default:
      return null;
  }
}

/** The GM's own music for what is up now, or null for the music of the game. */
export function getPlannedMusic(
  state: MusicState & Pick<KrampusGameState, 'showLeaderboardOverlay'>,
  plan: GmPlan
): MusicVideo | null {
  const key = state.showLeaderboardOverlay ? null : getMusicKey(state);
  const link = key && plan.music[key];
  return link ? parseYouTubeLink(link) : null;
}
