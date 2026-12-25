import type { AutoPick, KrampusGameState, LastManStandingState, Team, TeamId } from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { AMIDAKUJI_LANES, traceRope } from './amidakuji';
import { getDisplayTeamLabel } from './adminFlowLogic';
import { resolveGame4Minigame } from './game4';
import { closeBargainStep, getFreeFriends, hasDecided } from './ladderBargain';
import { chargeNoAnswer, getNoAnswerFine } from './noAnswer';
import { resolveGame1TurnTimeout } from './pollMine';
import { resolveToyFactoryTopicTimeout } from './toyFactoryLogic';

/** The time-up smash (TimeAlarm.tsx) plays this long before the page with Krampus's choice shows. */
export const TIME_UP_SHOW_MS = 3000;
/** How long that page stays before the game goes on as if the gang had chosen. */
export const AUTO_PICK_MS = 3000;

type Choice = Pick<AutoPick, 'kind' | 'picks' | 'fine'>;

/** The choice of every gang on the floor that has made none, in the minigames where it needs one. */
function pickInMinigame(lms: LastManStandingState, floor: TeamId[], rng: () => number): Choice | null {
  const any = <T>(from: T[]) => from[Math.floor(rng() * from.length)];
  const picks: Partial<Record<TeamId, string>> = {};
  if (lms.activeMinigame === 'POISONED_WINE') {
    const poisoned = lms.poisonedChalices ?? [];
    const cup = poisoned[0] ?? any([1, 2, 3, 4]);
    for (const tid of floor) if (typeof lms.chalicePicks?.[tid] !== 'number') picks[tid] = String(cup);
    return { kind: 'CUP', picks };
  }
  if (lms.activeMinigame === 'AMIDAKUJI' && lms.amidakuji) {
    const board = lms.amidakuji;
    const { lanePicks } = board;
    const lanes = Array.from({ length: AMIDAKUJI_LANES }, (_, i) => i + 1);
    const deadly = lanes.filter((lane) => traceRope(lane, board).outcome === 'EXECUTE');
    const used = new Set<number>(Object.values(lanePicks ?? {}));
    for (const tid of floor) {
      if (lanePicks?.[tid]) continue;
      const open = lanes.filter((lane) => !used.has(lane));
      const free = deadly.filter((lane) => open.includes(lane));
      const lane = any(free.length ? free : open);
      used.add(lane);
      picks[tid] = String(lane);
    }
    return { kind: 'ROPE', picks };
  }
  return null;
}

/** Before the ghost ladder: a friend for every gang that has dragged nobody along yet. */
function pickFriends({ bargain }: LastManStandingState, rng: () => number): Choice | null {
  if (bargain?.kind !== 'DRAG' || bargain.step === 'DONE') return null;
  const free = getFreeFriends(bargain);
  const picks: Partial<Record<TeamId, string>> = {};
  for (const tid of bargain.fallen) {
    if (hasDecided(bargain, tid) || free.length === 0) continue;
    [picks[tid]] = free.splice(Math.floor(rng() * free.length), 1);
  }
  return { kind: 'FRIEND', picks };
}

/**
 * Time is up and somebody still had to choose. Closes the clock and notes what Krampus chooses, but
 * plays nothing yet: the time-up smash comes first, then the page that tells his choice, and only
 * then `finishAutoPick`. null when nobody has to choose here.
 * With `reveals`, the GM ended the game before its clock did, and the result follows the page.
 */
export function startAutoPick(
  state: KrampusGameState,
  now: number,
  reveals = false,
  rng: () => number = Math.random
): KrampusGameState | null {
  if (state.round.autoPick) return state;
  const { round } = state;
  // The games change the round they are given, and nothing may happen yet
  const trial = () => structuredClone(state);
  const lms = round.lastMan;
  let choice: Choice | null = null;

  if (round.gameStage === 'POLL_MINE' && round.inputMode === 'MODE_A_CHOICE') {
    const { applied, nextState } = resolveGame1TurnTimeout(trial(), now);
    const pick = nextState.round.snakeDraftPicks?.at(-1);
    if (applied && pick) {
      const fine = getNoAnswerFine(state.teams[pick.teamId].noAnswers);
      choice = { kind: 'DOOR', picks: { [pick.teamId]: pick.doorKey }, fine };
    }
  } else if (round.gameStage === 'QUIXORT') {
    const { applied, nextState } = resolveToyFactoryTopicTimeout(trial(), now, rng);
    const tf = nextState.round.toyFactory;
    const sorter = tf?.pairings[tf.roundIndex - 1]?.sortingTeamId;
    if (applied && sorter) choice = { kind: 'BOX', picks: { [sorter]: String(tf!.categoryBoxIndex) } };
  } else if (round.gameStage === 'TRIVIA_MURDER' && lms?.phase === 'PART1_MINIGAME') {
    const floor = getActiveTeamIds(state.teams).filter(
      (tid) => lms.teamStates?.[tid]?.inKillingFloor && !lms.teamStates[tid].isGhost
    );
    choice = pickInMinigame(lms, floor, rng);
  } else if (round.gameStage === 'TRIVIA_MURDER' && lms?.phase === 'PART1_BARGAIN') {
    choice = pickFriends(lms, rng);
  }
  if (!choice || Object.keys(choice.picks).length === 0) return null;

  const showAt = now + (reveals ? 0 : TIME_UP_SHOW_MS);
  return {
    ...state,
    round: {
      ...round,
      status: 'LOCKED',
      isTimerRunning: false,
      timerStartedAt: null,
      timerEndAt: null,
      timerRemainingMs: 0,
      autoPick: {
        ...choice,
        showAt,
        applyAt: showAt + AUTO_PICK_MS,
        ...(reveals ? { reveals } : {}),
      },
    },
  };
}

/** Krampus's choice is told: from here on the game goes on as if the gang had made it. */
export function finishAutoPick(state: KrampusGameState, now: number): KrampusGameState {
  const { autoPick, ...round } = state.round;
  if (!autoPick) return state;
  const { kind, picks } = autoPick;
  const [pick] = Object.values(picks);
  const [silent] = Object.keys(picks) as TeamId[];
  const open: KrampusGameState = { ...state, round: structuredClone({ ...round, status: 'ACTIVE' }) };

  if (kind === 'DOOR') {
    const res = resolveGame1TurnTimeout(open, now, pick);
    if (res.applied) {
      const next = structuredClone(res.nextState);
      chargeNoAnswer(next, silent);
      return next;
    }
  } else if (kind === 'BOX') {
    const res = resolveToyFactoryTopicTimeout(open, now, Math.random, Number(pick));
    if (res.applied) return res.nextState;
  } else if (kind === 'FRIEND') {
    const next = structuredClone({ ...state, round });
    const bargain = next.round.lastMan?.bargain;
    if (bargain) bargain.drags = { ...bargain.drags, ...(picks as Partial<Record<TeamId, TeamId>>) };
    if (closeBargainStep(next, now)) return next;
  } else if (round.lastMan?.phase === 'PART1_MINIGAME') {
    const lms = structuredClone(round.lastMan);
    const chosen = Object.fromEntries(Object.entries(picks).map(([tid, n]) => [tid, Number(n)]));
    if (kind === 'CUP') {
      lms.chalicePicks = { ...lms.chalicePicks, ...chosen };
      // Nobody poisoned a cup, but Krampus pours nothing else
      if (!lms.poisonedChalices?.length) lms.poisonedChalices = [Number(pick)];
    } else if (lms.amidakuji) {
      lms.amidakuji.lanePicks = { ...lms.amidakuji.lanePicks, ...chosen };
    }
    const next = { ...state, round: { ...round, lastMan: lms } };
    return autoPick.reveals ? resolveGame4Minigame(next, now) : next;
  }
  // The GM has moved on to something else in the meantime
  return { ...state, round };
}

export const AUTO_PICK_THINGS: Record<AutoPick['kind'], { name: string; line: string }> = {
  DOOR: { name: 'ประตู', line: 'มัวแต่คิด ข้าเปิดให้เองเลยละกัน~' },
  BOX: { name: 'กล่อง', line: 'มัวแต่เลือก ข้าเปิดให้เองเลยละกัน~' },
  CUP: { name: 'แก้ว', line: 'ไม่ยอมหยิบแก้ว ข้ารินให้เองแล้ว ดื่มซะ~' },
  ROPE: { name: 'เส้น', line: 'ไม่ยอมจับเส้นไหนเลย ข้าจับให้แล้วนะ~' },
  FRIEND: { name: 'เพื่อน', line: 'ไม่ยอมลากใครมา ข้าลากมาให้เองเลย~' },
};

/** "แก๊ง 1 ได้ประตู D" */
export function describeAutoPick(
  teams: Record<TeamId, Team>,
  kind: AutoPick['kind'],
  teamId: TeamId,
  pick: string
): string {
  const gang = getDisplayTeamLabel(teams[teamId]);
  return kind === 'FRIEND'
    ? `${gang} ลาก ${getDisplayTeamLabel(teams[pick as TeamId])}`
    : `${gang} ได้${AUTO_PICK_THINGS[kind].name} ${pick}`;
}
