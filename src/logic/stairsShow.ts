import type { RoundConfig, Team, TeamId } from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getDefaultPart2KrampusSpeed } from './game4';
import { getArrival, walkStairs, type StairsStride } from './stairsWalk';

export type StairsBeat =
  | 'ready' // everybody on the stairs
  | 'claim' // a statement of the question, not yet judged
  | 'truth' // whether it is true
  | 'stride' // all gangs move at once
  | 'possess' // a ghost flies into a gang
  | 'possessed' // they have swapped places
  | 'hunt' // Krampus wakes up
  | 'stomp' // he climbs and smashes the stairs behind him
  | 'caught' // he grabs a gang
  | 'revived' // everybody was dead, so the best ghost gets its body back
  | 'crown' // somebody has reached the throne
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
}

const MS: Record<StairsBeat, number> = {
  ready: 1500,
  claim: 1700,
  truth: 1000,
  stride: 1350,
  possess: 1450,
  possessed: 2100,
  hunt: 1500,
  stomp: 750,
  caught: 2300,
  revived: 2000,
  crown: 3000,
  settled: 0,
};
const STOMPS = 3;
/** Closer than this, a ghost may meet a living gang in the next stride. */
const NEAR_STEPS = 2;
const round1 = (n: number) => Math.round(n * 10) / 10;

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

  const steps: StairsFrame['steps'] = {};
  const ghosts: StairsFrame['ghosts'] = {};
  active.forEach((tid) => {
    const b = entries.find((e) => e.teamId === tid);
    steps[tid] = b?.prevStep ?? lms.teamStates?.[tid]?.step ?? 0;
    ghosts[tid] = b ? Boolean(b.wasGhostBefore) : Boolean(lms.teamStates?.[tid]?.isGhost);
  });
  let krampusStep = 0;
  const frames: StairsFrame[] = [];
  let at = 0;
  const add = (beat: StairsBeat, more: Partial<StairsFrame> = {}) => {
    frames.push({ at, beat, steps: { ...steps }, ghosts: { ...ghosts }, krampusStep, ...more });
    at += MS[beat];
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
      // Rounds saved before `hits` existed know only the number of steps
      hits: e.stepsClimbed < 0 ? null : [...(e.hits ?? '1'.repeat(e.stepsClimbed))].map((c) => c === '1'),
      answeredInMs: e.answeredInMs,
    }))
  );
  // Nobody watches the rest once somebody sits on the throne
  const lastStride =
    isChampion && lms.winnerTeamId
      ? Math.min(strides.length - 1, getArrival(strides, lms.winnerTeamId))
      : strides.length - 1;
  strides.slice(0, lastStride + 1).forEach((stride, statement) => {
    const near = getNear();
    add('claim', { statement, near });
    add('truth', { statement, near });
    Object.assign(steps, stride.steps);
    add('stride', { statement, near, moves: stride.moves });
    stride.swaps.forEach(({ ghostTeamId, humanTeamId }) => {
      add('possess', { statement, teamId: ghostTeamId, victimId: humanTeamId });
      ghosts[ghostTeamId] = false;
      ghosts[humanTeamId] = true;
      add('possessed', { statement, teamId: ghostTeamId, victimId: humanTeamId });
    });
  });

  const advance = getDefaultPart2KrampusSpeed(
    lms.part2QuestionIndex,
    Object.fromEntries(
      active.map((tid) => [
        tid,
        { ...lms.teamStates[tid], step: steps[tid] ?? 0, isGhost: Boolean(ghosts[tid]) },
      ])
    ),
    active
  );
  const krampusFrom = Math.max(0, round1(lms.krampusStep - advance));
  // How far he climbs depends on where the gangs got to, so the frames above learn it only now
  frames.forEach((f) => {
    f.krampusStep = krampusFrom;
  });
  krampusStep = krampusFrom;

  if (isChampion) {
    add('crown', { teamId: lms.winnerTeamId ?? undefined });
  } else {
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

/** Changes with every answer whose climb has to be shown first. */
export function getStairsShowKey(round: RoundConfig): string | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || !lms?.part2RevealBreakdown?.length) return null;
  if (lms.phase !== 'PART2_REVEAL' && lms.phase !== 'CHAMPION') return null;
  return `${lms.part2QuestionIndex ?? 0}-${lms.phase}`;
}

/** Which music the show on the stairs needs: gangs on the run, or Krampus on the hunt. */
export function getStairsMusic(frame: StairsFrame): 'run' | 'hunt' {
  return ['hunt', 'stomp', 'caught', 'revived'].includes(frame.beat) ? 'hunt' : 'run';
}
