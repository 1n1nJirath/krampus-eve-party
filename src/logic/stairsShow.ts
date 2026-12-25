import type { RoundConfig, StairsMystery, Team, TeamId } from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getSparedStep, getStairsPranks, THRONE_FALL_STEP } from './stairsPranks';
import { LAST_STEP, walkStairs, type StairsStride } from './stairsWalk';

export type StairsBeat =
  | 'ready' // everybody on the stairs
  | 'claim' // a statement of the question, not yet judged
  | 'truth' // whether it is true
  | 'flipped' // no, it isn't: Krampus lied about it
  | 'stride' // all gangs move at once
  | 'lit' // the lights come back after a climb in the dark
  | 'possess' // a ghost flies into a gang
  | 'possessed' // they have swapped places
  | 'mystery' // the step under a gang opens
  | 'surprise' // and moves it
  | 'kicked' // the gang on the throne is thrown off it
  | 'seated' // a gang sits down on the throne, but has not won yet
  | 'bribed' // Krampus counts the money he has been given
  | 'hunt' // Krampus wakes up
  | 'stomp' // he climbs and smashes the stairs behind him
  | 'tired' // he pretends that he can't go on
  | 'spared' // he puts the gang that has paid him down in front of him
  | 'caught' // he grabs a gang
  | 'revived' // everybody was dead, so the best ghost gets its body back
  | 'crown' // somebody has won the throne
  | 'settled'; // the summary

export interface StairsFrame {
  /** ms after the answers were revealed. */
  at: number;
  beat: StairsBeat;
  teamId?: TeamId;
  /** The gang whose body is taken. */
  victimId?: TeamId;
  /** Which statement of the question it is about, from 0. */
  statement?: number;
  /** What each gang does in a stride. */
  moves?: StairsStride['moves'];
  /** A ghost right behind or ahead of a living gang, before a stride that may bring them together. */
  near?: [ghost: TeamId, human: TeamId];
  steps: Partial<Record<TeamId, number>>;
  ghosts: Partial<Record<TeamId, boolean>>;
  krampusStep: number;
  /** Krampus calls a lie true. */
  isFlip?: boolean;
  /** The lights are out. */
  isDark?: boolean;
  mystery?: StairsMystery;
  /** Who throws a gang off the throne. */
  kickers?: TeamId[];
  /** What Krampus has been paid, in all and by the gang that paid the most. */
  bribe?: { total: number; most: number };
}

const MS: Record<StairsBeat, number> = {
  ready: 1500,
  claim: 1700,
  truth: 1000,
  flipped: 2000,
  stride: 1350,
  lit: 1500,
  possess: 1450,
  possessed: 2100,
  mystery: 1700,
  surprise: 2100,
  kicked: 2800,
  seated: 2600,
  bribed: 2700,
  hunt: 1500,
  stomp: 750,
  tired: 2600,
  spared: 2300,
  caught: 2300,
  revived: 2000,
  crown: 3000,
  settled: 0,
};
/** Long enough to wonder who is falling. */
const DARK_STRIDE_MS = 2400;
const STOMPS = 3;
/** Krampus is on the move. */
export const HUNT_BEATS: ReadonlySet<StairsBeat> = new Set<StairsBeat>([
  'hunt',
  'stomp',
  'tired',
  'spared',
  'caught',
  'revived',
]);
/** Closer than this, a ghost may meet a living gang in the next stride. */
const NEAR_STEPS = 2;

/**
 * Everything that happens on the stairs after an answer, in the order of `resolveGame4Part2Round`:
 * statement by statement all gangs climb at once and ghosts take bodies on the way, then Krampus.
 */
export function getStairsFrames(round: RoundConfig, teams: Record<TeamId, Team>): StairsFrame[] {
  const lms = round.lastMan;
  if (!lms) return [];
  const active = getActiveTeamIds(teams);
  const entries = active.flatMap(
    (tid) => (lms.part2RevealBreakdown ?? []).find((b) => b.teamId === tid) ?? []
  );
  const isChampion = lms.phase === 'CHAMPION' && Boolean(lms.winnerTeamId);

  const { throneBefore, kickedBy, briber, bribes, ...show } = getStairsPranks(lms).show ?? {
    krampusFrom: lms.krampusStep,
  };

  const steps: StairsFrame['steps'] = {};
  const ghosts: StairsFrame['ghosts'] = {};
  active.forEach((tid) => {
    const b = entries.find((e) => e.teamId === tid);
    steps[tid] = tid === throneBefore ? LAST_STEP : b?.prevStep ?? lms.teamStates?.[tid]?.step ?? 0;
    ghosts[tid] = b ? Boolean(b.wasGhostBefore) : Boolean(lms.teamStates?.[tid]?.isGhost);
  });
  let krampusStep = show.krampusFrom;
  const frames: StairsFrame[] = [];
  let at = 0;
  const add = (beat: StairsBeat, more: Partial<StairsFrame> = {}, ms = MS[beat]) => {
    frames.push({ at, beat, steps: { ...steps }, ghosts: { ...ghosts }, krampusStep, ...more });
    at += ms;
  };

  const getNear = (): StairsFrame['near'] => {
    const pairs = active
      .filter((g) => ghosts[g])
      .flatMap((g) => active.filter((h) => !ghosts[h]).map((h): [TeamId, TeamId] => [g, h]));
    const gap = ([g, h]: [TeamId, TeamId]) => Math.abs((steps[g] ?? 0) - (steps[h] ?? 0));
    const closest = pairs.sort((a, b) => gap(a) - gap(b))[0];
    return closest && gap(closest) <= NEAR_STEPS ? closest : undefined;
  };

  add('ready');
  const strides = walkStairs(
    entries.map((e) => ({
      teamId: e.teamId,
      step: steps[e.teamId] ?? 0,
      isGhost: Boolean(ghosts[e.teamId]),
      hits: e.hits === undefined ? null : [...e.hits].map((c) => c === '1'),
      answeredInMs: e.answeredInMs,
      isRun: e.isRun,
    })),
    throneBefore !== undefined
  );
  strides.forEach((stride, statement) => {
    const near = getNear();
    const isFlip = show.flip === statement;
    const isDark = show.dark === statement;
    add('claim', { statement, near });
    add('truth', { statement, near, isFlip });
    if (isFlip) add('flipped', { statement });
    Object.assign(steps, stride.steps);
    if (isDark) {
      add('stride', { statement, moves: stride.moves, isDark }, DARK_STRIDE_MS);
      add('lit', { statement });
    } else {
      add('stride', { statement, near, moves: stride.moves });
    }
    stride.swaps.forEach(({ ghostTeamId, humanTeamId }) => {
      add('possess', { statement, teamId: ghostTeamId, victimId: humanTeamId });
      ghosts[ghostTeamId] = false;
      ghosts[humanTeamId] = true;
      add('possessed', { statement, teamId: ghostTeamId, victimId: humanTeamId });
    });
  });

  show.mysteries?.forEach((mystery) => {
    const { teamId, withTeamId, step, to } = mystery;
    add('mystery', { teamId, mystery });
    steps[teamId] = to;
    if (withTeamId) steps[withTeamId] = step;
    add('surprise', { teamId, victimId: withTeamId, mystery });
  });
  if (throneBefore && kickedBy) {
    steps[throneBefore] = THRONE_FALL_STEP;
    add('kicked', { teamId: throneBefore, kickers: kickedBy });
  }

  if (isChampion) {
    add('crown', { teamId: lms.winnerTeamId ?? undefined });
  } else {
    const seated = active.find((tid) => !ghosts[tid] && steps[tid] === LAST_STEP);
    if (seated) add('seated', { teamId: seated });
    const paid = Object.values(bribes ?? {});
    if (paid.length > 0) {
      const bribe = { total: paid.reduce((a, b) => a + b, 0), most: Math.max(...paid) };
      add('bribed', { teamId: briber ?? undefined, bribe });
    }
    const { krampusFrom } = show;
    add('hunt');
    for (let i = 1; i <= STOMPS; i++) {
      krampusStep =
        i === STOMPS
          ? lms.krampusStep
          : krampusFrom + ((lms.krampusStep - krampusFrom) * i) / STOMPS;
      // Ghosts float up ahead of the rubble
      active.forEach((tid) => {
        if (ghosts[tid]) steps[tid] = Math.max(steps[tid] ?? 0, krampusStep);
      });
      add('stomp');
      // So close to the end that everybody believes it
      if (show.isTired && i === STOMPS - 1) add('tired');
    }
    if (briber && show.isBriberSpared) {
      steps[briber] = getSparedStep(krampusStep);
      add('spared', { teamId: briber });
    }
    (lms.part2CollapsedCaughtTeams ?? []).forEach((teamId) => {
      ghosts[teamId] = true;
      add('caught', { teamId });
    });
    active
      .filter((tid) => ghosts[tid] && lms.teamStates[tid] && !lms.teamStates[tid].isGhost)
      .forEach((teamId) => {
        ghosts[teamId] = false;
        add('revived', { teamId });
      });
  }
  active.forEach((tid) => {
    steps[tid] = lms.teamStates?.[tid]?.step ?? steps[tid];
    ghosts[tid] = Boolean(lms.teamStates?.[tid]?.isGhost);
  });
  krampusStep = lms.krampusStep;
  add('settled');
  return frames;
}

export const getStairsShowMs = (round: RoundConfig, teams: Record<TeamId, Team>): number =>
  getStairsFrames(round, teams).slice(-1)[0]?.at ?? 0;

/** Changes with every answer whose climb has to be shown first. */
export function getStairsShowKey(round: RoundConfig): string | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || !lms?.part2RevealBreakdown?.length) return null;
  if (lms.phase !== 'PART2_REVEAL' && lms.phase !== 'CHAMPION') return null;
  return `${lms.part2QuestionIndex ?? 0}-${lms.phase}`;
}

/** Which music the show on the stairs needs: gangs on the run, or Krampus on the hunt. */
export function getStairsMusic(frame: StairsFrame): 'run' | 'hunt' {
  return HUNT_BEATS.has(frame.beat) ? 'hunt' : 'run';
}
