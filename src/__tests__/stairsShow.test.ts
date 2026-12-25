import { describe, expect, it } from 'vitest';
import {
  createInitialLastManState,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import { getBgmCue } from '../logic/bgmCues';
import { getPart2Statements, resolveGame4Part2Round } from '../logic/game4';
import { getScreenSounds } from '../logic/screenSounds';
import { getStairsFrames, getStairsMusic, getStairsShowKey } from '../logic/stairsShow';
import { getStairsPranks } from '../logic/stairsPranks';
import type { KrampusGameState, TeamId } from '../types/game';

const TEAMS: TeamId[] = ['team1', 'team2', 'team3', 'team4'];
const QUESTION = DEFAULT_LAST_MAN_PART2_QUESTIONS[0];
const TRUE_INDICES = getPart2Statements(QUESTION)
  .filter((s) => s.isMatch ?? s.isTrue)
  .map((s) => s.index);

/** `right`: gangs that answer everything right; the other gangs don't answer and fall a step. */
function answer(steps: number[], krampusStep: number, ghosts: TeamId[], right: TeamId[], throne?: TeamId) {
  const state = structuredClone(INITIAL_GAME_STATE) as KrampusGameState;
  Object.assign(state.round, { gameStage: 'TRIVIA_MURDER', status: 'ACTIVE' });
  const lms = createInitialLastManState(state.teams);
  Object.assign(lms, { phase: 'PART2_QUESTION', krampusStep });
  TEAMS.forEach((tid, i) => {
    state.teams[tid].isRegistered = true;
    Object.assign(lms.teamStates[tid], { step: steps[i], isGhost: ghosts.includes(tid) });
    if (right.includes(tid)) {
      const mine = TRUE_INDICES.filter((n) => ghosts.includes(tid) || n < 2);
      state.submissions[tid] = {
        teamId: tid,
        value: mine.length ? mine.join(',') : 'NONE',
        submittedAt: 1,
        elapsedMs: 1,
      } as KrampusGameState['submissions'][TeamId];
    }
  });
  if (throne) lms.stairs = { ...getStairsPranks(lms), throne };
  state.round.lastMan = lms;
  const next = resolveGame4Part2Round(structuredClone(state), QUESTION, 1000, () => 0);
  return { state, next, frames: getStairsFrames(next.round, next.teams) };
}

describe('Climb after an answer on the stairs', () => {
  it('moves all gangs at once, statement by statement, then Krampus', () => {
    const { frames, next } = answer([8, 9, 10, 11], 0, [], ['team1', 'team3']);
    expect(frames.map((f) => f.beat)).toEqual([
      'ready',
      'claim', 'truth', 'stride',
      'claim', 'truth', 'stride',
      'hunt', 'stomp', 'stomp', 'stomp',
      'settled',
    ]);
    const strides = frames.filter((f) => f.beat === 'stride');
    expect(strides[0].moves).toEqual({ team1: 'hop', team2: 'slip', team3: 'hop', team4: 'slip' });
    expect(strides[1].moves).toEqual({ team1: 'hop', team3: 'hop' });
    expect(strides.map((f) => f.steps)).toEqual([
      { team1: 9, team2: 8, team3: 11, team4: 10 },
      { team1: 10, team2: 8, team3: 12, team4: 10 },
    ]);
    expect(frames.every((f, i) => i === 0 || f.at > frames[i - 1].at)).toBe(true);
    expect(frames[0].krampusStep).toBe(0);
    expect(frames[frames.length - 1].krampusStep).toBe(next.round.lastMan!.krampusStep);
  });

  it('swaps a ghost with the gang it runs into halfway, and shows who Krampus grabs', () => {
    const { frames, next } = answer([2, 3, 12, 1], 0, ['team1'], ['team1', 'team3']);
    const beats = frames.map((f) => f.beat);
    // team2 falls to step 2 while team1 climbs to 3: they cross on the first statement of three
    expect(beats.indexOf('possess')).toBeLessThan(beats.lastIndexOf('stride'));
    const possessed = frames.find((f) => f.beat === 'possessed')!;
    expect(possessed).toMatchObject({ teamId: 'team1', victimId: 'team2' });
    expect(possessed.ghosts).toMatchObject({ team1: false, team2: true });
    expect(frames.find((f) => f.beat === 'caught')?.teamId).toBe('team4');
    TEAMS.forEach((tid) => {
      const last = frames[frames.length - 1];
      expect(last.steps[tid]).toBe(next.round.lastMan!.teamStates[tid].step);
      expect(last.ghosts[tid]).toBe(next.round.lastMan!.teamStates[tid].isGhost);
    });
  });

  it('brings a gang back when Krampus has caught everybody', () => {
    const { frames } = answer([1, 1, 1, 1], 5, [], []);
    expect(frames.filter((f) => f.beat === 'caught')).toHaveLength(4);
    expect(frames[frames.length - 2].beat).toBe('revived');
  });

  it('climbs to the throne before the champion is shown, without a hunt', () => {
    const seated = answer([24, 5, 6, 7], 0, [], ['team1']).next;
    expect(seated.round.lastMan!.phase).toBe('PART2_REVEAL');
    const { state, frames, next } = answer([25, 5, 6, 7], 0, [], ['team2'], 'team1');
    expect(getScreenSounds(state, next).map((s) => s.name)).toEqual(['answer-stairs']);
    expect(next.round.lastMan!.phase).toBe('CHAMPION');
    const beats = frames.map((f) => f.beat);
    expect(beats).not.toContain('hunt');
    expect(beats.slice(-2)).toEqual(['crown', 'settled']);
    expect(frames[frames.length - 2]).toMatchObject({ teamId: 'team1', steps: { team1: 25 } });
    // The champion's music waits for it
    expect(getBgmCue(next, false, false, getStairsMusic(frames[2])).track).toBe('stairs-run');
    expect(getBgmCue(next, false).track).toBe('finale');
  });

  it('changes the music for the hunt and leaves the steps to the show', () => {
    const { state, next, frames } = answer([8, 9, 10, 11], 0, [], ['team1']);
    expect(getStairsMusic(frames.find((f) => f.beat === 'hunt')!)).toBe('hunt');
    expect(getScreenSounds(state, next).map((s) => s.name)).toEqual(['answer-stairs']);
    expect(getStairsShowKey(state.round)).toBeNull();
    expect(getStairsShowKey(next.round)).toBe('0-PART2_REVEAL');
  });
});
