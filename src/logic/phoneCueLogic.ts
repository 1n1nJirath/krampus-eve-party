import type { KrampusGameState, RoundConfig, TeamId } from '../types/game';
import type { PhoneCue } from '../utils/phoneCues';
import { shouldShowQuestionOnPlayerScreen } from './adminFlowLogic';
import { getBargainDeciders, hasDecided } from './ladderBargain';

const isInBargain = ({ lastMan }: RoundConfig) =>
  lastMan?.phase === 'PART1_BARGAIN' && Boolean(lastMan.bargain);

/** What a gang has handed in for what is on its phone now. */
const hasHandedIn = ({ submissions, round }: KrampusGameState, tid: TeamId) =>
  Boolean(
    (submissions[tid] && !submissions[tid]?.isAutoTimeout) ||
      round.lastMan?.dareVotes?.[tid] ||
      (isInBargain(round) && round.lastMan!.bargain!.step !== 'DONE' && hasDecided(round.lastMan!.bargain!, tid))
  );

/** Whether the phone of this gang waits for it to do something. */
function isAskedToAct({ round }: KrampusGameState, tid: TeamId): boolean {
  const { toyFactory, lastMan } = round;
  if (round.status !== 'ACTIVE' || round.briefingOpen || round.isIntermission) return false;
  if (round.gameStage === 'QUIXORT' && toyFactory) {
    const pair = toyFactory.pairings[toyFactory.roundIndex - 1];
    if (toyFactory.phase === 'TOPIC_SELECT') return pair?.sortingTeamId === tid;
    if (toyFactory.phase === 'PREP_10S') return pair?.holdingTeamId === tid;
    return toyFactory.phase === 'ACTION';
  }
  if (isInBargain(round)) return getBargainDeciders(lastMan!.bargain!).includes(tid);
  if (lastMan?.phase === 'PART1_MINIGAME') {
    // Only its friends vote on a gang under the blade
    return !(lastMan.activeMinigame === 'DARE_VOTE' && lastMan.teamStates[tid]?.inKillingFloor);
  }
  return shouldShowQuestionOnPlayerScreen(round);
}

/** Nothing left to hurry for: the last seconds don't concern this gang. */
export const isDoneForNow = (state: KrampusGameState, tid: TeamId) =>
  hasHandedIn(state, tid) || !isAskedToAct(state, tid);

/**
 * What a gang feels in its hand when the game goes from one state to the next. Only what happens to
 * this very gang counts, at most one thing at a time: the big screen tells everything else.
 */
export function getPhoneCue(
  prev: KrampusGameState,
  next: KrampusGameState,
  tid: TeamId
): PhoneCue | null {
  const [a, b] = [prev.round.lastMan?.teamStates?.[tid], next.round.lastMan?.teamStates?.[tid]];
  const isWinner = ({ round }: KrampusGameState) => round.lastMan?.winnerTeamId === tid;
  if (isWinner(next) && !isWinner(prev)) return 'joy';
  if (a && b) {
    if (a.isGhost && !b.isGhost) return 'joy';
    if ((!a.isGhost && b.isGhost) || b.hearts < a.hearts) return 'hurt';
  }
  const hits = ({ round }: KrampusGameState) =>
    (round.chronoRawAttacks ?? []).filter((x) => x.toTeamId === tid).length;
  if (hits(next) > hits(prev)) return 'hurt';
  if (hasHandedIn(next, tid) && !hasHandedIn(prev, tid)) return 'sent';
  const turnOf = (state: KrampusGameState) =>
    isAskedToAct(state, tid)
      ? [
          state.round.id,
          state.round.toyFactory?.phase,
          state.round.lastMan?.phase,
          state.round.lastMan?.bargain?.step,
          state.round.lastMan?.part2QuestionIndex,
        ].join()
      : null;
  const turn = turnOf(next);
  return turn !== null && turn !== turnOf(prev) ? 'your-turn' : null;
}
