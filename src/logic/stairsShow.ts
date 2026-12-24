import type { RoundConfig, Team, TeamId } from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getDefaultPart2KrampusSpeed } from './game4';

const LAST_STEP = 25;
/** The highest step a ghost may climb to by itself. */
const GHOST_LAST_STEP = 24.5;

export type StairsBeat =
  | 'answers' // the truths are shown
  | 'focus' // all eyes on one gang
  | 'hop' // it climbs a step
  | 'stay' // it doesn't dare to move
  | 'slip' // it falls a step
  | 'land' // it has arrived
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
  /** Which hop of this gang it is, from 1. */
  hop?: number;
  steps: Partial<Record<TeamId, number>>;
  ghosts: Partial<Record<TeamId, boolean>>;
  krampusStep: number;
}

const MS: Record<StairsBeat, number> = {
  answers: 2200,
  focus: 700,
  hop: 720,
  stay: 1700,
  slip: 1800,
  land: 550,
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
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Everything that happens on the stairs after an answer, one gang at a time and in the order of
 * `resolveGame4Part2Round`: the climbs, the possessions, then Krampus.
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

  add('answers');
  entries.forEach(({ teamId, stepsClimbed }) => {
    add('focus', { teamId });
    const from = steps[teamId] ?? 0;
    const to = Math.max(
      0,
      Math.min(ghosts[teamId] ? GHOST_LAST_STEP : LAST_STEP, from + stepsClimbed)
    );
    if (stepsClimbed < 0) {
      steps[teamId] = to;
      add('slip', { teamId });
    } else if (to <= from) {
      add('stay', { teamId });
    } else {
      for (let hop = 1; hop <= Math.ceil(to - from); hop++) {
        steps[teamId] = Math.min(to, from + hop);
        add('hop', { teamId, hop });
      }
      add('land', { teamId });
    }
  });

  (lms.part2PossessionPairs ?? []).forEach(({ ghostTeamId, humanTeamId }) => {
    add('possess', { teamId: ghostTeamId, victimId: humanTeamId });
    ghosts[ghostTeamId] = false;
    ghosts[humanTeamId] = true;
    add('possessed', { teamId: ghostTeamId, victimId: humanTeamId });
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
