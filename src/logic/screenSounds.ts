import type { KrampusGameState, RoundConfig } from '../types/game';
import type { PlayOptions, SfxName } from '../utils/sound';
import { TEAM_ORDER } from '../data/initialData';
import { shouldShowQuestionOnPlayerScreen } from './adminFlowLogic';

export interface ScreenSound extends PlayOptions {
  name: SfxName;
}

/** Money and hearts change while the answer is still being announced, so their sounds wait for it. */
const AFTER_REVEAL_MS = 1700;
/** Steps are climbed after everybody has heard who was right. */
const AFTER_RESULT_MS = AFTER_REVEAL_MS + 1900;

/** Which room's own sound a question opens with, and its answer lands with. */
function getRoomFlavour({ gameStage, lastMan }: RoundConfig) {
  if (gameStage === 'POLL_MINE') return 'doors';
  if (gameStage === 'TIMEJINX') return 'cinema';
  if (gameStage === 'QUIXORT') return 'toys';
  return lastMan?.phase.startsWith('PART2_') ? 'stairs' : 'gallows';
}

/**
 * Sounds for what changed on the big screen between two states. Screens with a show of their own
 * (doors, wheels, dice, money page, countdown) play their sounds themselves.
 */
export function getScreenSounds(prev: KrampusGameState, next: KrampusGameState): ScreenSound[] {
  const a = prev.round;
  const b = next.round;

  if (a.gameStage !== b.gameStage) return [{ name: 'scene' }];
  if (!a.isIntermission && b.isIntermission) return [{ name: 'bell' }];

  const sounds: ScreenSound[] = [];
  const phaseA = a.lastMan?.phase;
  const phaseB = b.lastMan?.phase;
  const isNewPhase = phaseA !== phaseB;

  // What is on the screen
  if (!a.briefingOpen && b.briefingOpen) sounds.push({ name: 'page' });
  if (isNewPhase && phaseB === 'PART1_MINIGAME_POSTER') sounds.push({ name: 'sneak' });
  if (isNewPhase && phaseB === 'MINIGAME_RULES') sounds.push({ name: 'page' });
  if (isNewPhase && phaseB === 'PART2_INTRO') sounds.push({ name: 'scene' });
  if (!shouldShowQuestionOnPlayerScreen(a) && shouldShowQuestionOnPlayerScreen(b) && !b.briefingOpen) {
    sounds.push({ name: `question-${getRoomFlavour(b)}` });
  }
  if (a.chronoPhase !== b.chronoPhase && b.chronoPhase === 'PRE_TRAP_WARNING') {
    sounds.push({ name: 'sneak' });
  }

  // Answers
  const count = (state: KrampusGameState) =>
    Object.values(state.submissions).filter((sub) => sub && !sub.isAutoTimeout).length;
  const answered = count(next);
  if (answered > count(prev)) {
    // Every gang that locks in sounds a little higher than the last
    sounds.push({ name: 'lock', rate: 1 + (answered - 1) * 0.12 });
  }
  const countVotes = (round: typeof a) => Object.keys(round.lastMan?.dareVotes ?? {}).length;
  if (phaseB === 'PART1_MINIGAME' && countVotes(b) > countVotes(a)) {
    sounds.push({ name: 'lock', rate: 1 + (countVotes(b) - 1) * 0.12 });
  }
  if (!a.lastMan?.dareTieBreakerActive && b.lastMan?.dareTieBreakerActive) {
    sounds.push({ name: 'laugh' });
  }
  if (next.buzzerQueue.length > prev.buzzerQueue.length) sounds.push({ name: 'buzzer' });

  const hasOwnReveal =
    b.gameStage === 'POLL_MINE' ||
    b.lastMan?.activeMinigame === 'DEATH_DICE' ||
    b.lastMan?.activeMinigame === 'DARE_VOTE';
  const isAnswerRevealed = a.status !== 'REVEALED' && b.status === 'REVEALED';
  const isMinigameRevealed = isNewPhase && phaseB === 'PART1_MINIGAME_REVEAL';
  const isReveal = (isAnswerRevealed || isMinigameRevealed) && !hasOwnReveal;
  const flavour = getRoomFlavour(b);
  const isQuestionAnswered = isReveal && !isMinigameRevealed;
  if (isQuestionAnswered && flavour !== 'doors') sounds.push({ name: `answer-${flavour}` });
  else if (isReveal) sounds.push({ name: 'reveal' });

  if (a.chronoPhase !== b.chronoPhase && b.chronoPhase === 'GAME2_2_TACTICAL_REVEAL') {
    const kinds = new Set((b.chronoKillFeed ?? []).map((entry) => entry.kind));
    sounds.push({ name: 'bomb-throw' });
    if (kinds.has('ATTACK')) sounds.push({ name: 'bomb', delayMs: 550 });
    if (kinds.has('DEFENSE')) sounds.push({ name: 'shield', delayMs: 1100 });
  }

  // Toys being checked one by one
  const slotsA = a.toyFactory?.revealSlots ?? [];
  const judged = (b.toyFactory?.revealSlots ?? []).find(
    (slot, i) => slot.verdict && slot.verdict !== slotsA[i]?.verdict
  );
  if (judged) sounds.push({ name: judged.verdict === 'CORRECT' ? 'toy-good' : 'toy-bad' });

  // What the gangs own
  const delayMs = isQuestionAnswered ? AFTER_RESULT_MS : isReveal ? AFTER_REVEAL_MS : 0;
  const teamsA = a.lastMan?.teamStates;
  const teamsB = b.lastMan?.teamStates;
  const some = (test: (tid: (typeof TEAM_ORDER)[number]) => boolean) => TEAM_ORDER.some(test);
  const lostHeart =
    teamsA && teamsB && some((tid) => (teamsB[tid]?.hearts ?? 0) < (teamsA[tid]?.hearts ?? 0));
  const climbed =
    teamsA && teamsB && some((tid) => (teamsB[tid]?.step ?? 0) > (teamsA[tid]?.step ?? 0));
  // The dice and the execution vote show it themselves, after their own suspense
  if (lostHeart && !hasOwnReveal) {
    sounds.push({ name: 'heart-lost', delayMs });
  }
  if (climbed) sounds.push({ name: 'climb', delayMs });
  const earned = some((tid) => next.teams[tid].coins > prev.teams[tid].coins);
  if (isQuestionAnswered && flavour !== 'doors') {
    // Somebody was right, or Krampus laughs at everybody
    const result = earned || climbed ? 'win' : 'lose';
    sounds.push({ name: `${result}-${flavour}`, delayMs: AFTER_REVEAL_MS });
  } else if (!judged && !next.showLeaderboardOverlay && !hasOwnReveal) {
    if (earned) {
      sounds.push({ name: 'coin-up', delayMs });
    } else if (some((tid) => next.teams[tid].coins < prev.teams[tid].coins)) {
      sounds.push({ name: 'coin-down', delayMs });
    }
  }

  // Time bought by a gang or given by the GM
  if (
    a.status === 'ACTIVE' &&
    b.status === 'ACTIVE' &&
    a.id === b.id &&
    a.isTimerRunning !== false &&
    typeof a.timerEndAt === 'number' &&
    typeof b.timerEndAt === 'number' &&
    a.timerStartedAt === b.timerStartedAt &&
    b.timerEndAt - a.timerEndAt > 1500
  ) {
    sounds.push({ name: 'time-add' });
  } else if (!a.extraTime?.teamId && b.extraTime?.teamId) {
    sounds.push({ name: 'time-add' });
  }

  if (next.krampusAlertMessage && next.krampusAlertMessage !== prev.krampusAlertMessage) {
    sounds.push({ name: 'sneak' });
  }
  return sounds;
}
