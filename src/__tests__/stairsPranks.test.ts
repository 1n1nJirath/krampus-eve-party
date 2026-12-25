import { describe, expect, it } from 'vitest';
import {
  createInitialLastManState,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import { areAllActiveTeamsSubmitted, getPlayerRulesForRound } from '../logic/adminFlowLogic';
import { getPart2Statements, resolveGame4Part2Round } from '../logic/game4';
import { getMcCue } from '../logic/mcCues';
import { sanitizeGameState } from '../logic/sanitizeState';
import { getStairsFrames, getStairsShowMs } from '../logic/stairsShow';
import {
  getHauntTargets,
  getPullTargets,
  getStairsPranks,
  openMysterySteps,
  setStairsBribe,
  setStairsRun,
} from '../logic/stairsPranks';
import { applyPlayerAction, stripStaticDataForSync } from '../logic/syncLogic';
import type {
  KrampusGameState,
  PlayerActionEvent,
  StairsPranks,
  TeamId,
} from '../types/game';

const TEAMS: TeamId[] = ['team1', 'team2', 'team3', 'team4'];
const QUESTION = DEFAULT_LAST_MAN_PART2_QUESTIONS[0];
const TRUE_INDICES = getPart2Statements(QUESTION)
  .filter((s) => s.isMatch)
  .map((s) => s.index);
const NOW = 100_000;

interface Setup {
  steps: number[];
  krampusStep?: number;
  ghosts?: TeamId[];
  /** Gangs that answer everything right. */
  right?: TeamId[];
  /** Gangs that answer everything wrong. */
  wrong?: TeamId[];
  coins?: number[];
  pranks?: Partial<StairsPranks>;
}

function onStairs({ steps, krampusStep = 0, ghosts = [], right = [], wrong = [], coins, pranks }: Setup) {
  const state = structuredClone(INITIAL_GAME_STATE) as KrampusGameState;
  Object.assign(state.round, {
    id: 'q1',
    gameStage: 'TRIVIA_MURDER',
    status: 'ACTIVE',
    timerStartedAt: NOW - 10_000,
    timerEndAt: NOW + 80_000,
  });
  const lms = createInitialLastManState(state.teams);
  Object.assign(lms, { phase: 'PART2_QUESTION', krampusStep });
  if (pranks) lms.stairs = { ...getStairsPranks(lms), ...pranks };
  state.round.lastMan = lms;
  TEAMS.forEach((tid, i) => {
    Object.assign(state.teams[tid], { isRegistered: true, coins: coins?.[i] ?? 0 });
    Object.assign(lms.teamStates[tid], { step: steps[i], isGhost: ghosts.includes(tid) });
    const eligible = ghosts.includes(tid) ? [0, 1, 2] : [0, 1];
    const isRight = right.includes(tid);
    if (!isRight && !wrong.includes(tid)) return;
    const mine = eligible.filter((n) => TRUE_INDICES.includes(n as 0 | 1 | 2) === isRight);
    state.submissions[tid] = {
      teamId: tid,
      value: mine.length ? mine.join(',') : 'NONE',
      submittedAt: 1,
      elapsedMs: 1,
    } as KrampusGameState['submissions'][TeamId];
  });
  return state;
}

/** `random` 0: no eye tricks, and every mystery step throws its gang up. */
const resolve = (state: KrampusGameState, random = () => 0) =>
  resolveGame4Part2Round(state, QUESTION, NOW, random);
const stepsOf = (state: KrampusGameState) =>
  TEAMS.map((tid) => state.round.lastMan!.teamStates[tid].step);
const act = (state: KrampusGameState, type: PlayerActionEvent['type'], teamId: TeamId, payload: object, at = NOW) =>
  applyPlayerAction(
    state,
    { type, teamId, payload, clientTimestamp: at, actionId: `${type}-${teamId}-${at}`, roundId: state.round.id } as PlayerActionEvent,
    at
  );

/** What the big screen ends on must be what the game has worked out. */
function expectShowToAgree(next: KrampusGameState) {
  const frames = getStairsFrames(next.round, next.teams);
  const beforeLast = frames[frames.length - 2];
  TEAMS.forEach((tid) => {
    const { step, isGhost } = next.round.lastMan!.teamStates[tid];
    expect(beforeLast.steps[tid]).toBe(step);
    expect(beforeLast.ghosts[tid]).toBe(isGhost);
  });
  return frames.map((f) => f.beat);
}

describe('The throne has to be held for one more question', () => {
  it('seats the gang first, and lets it win if nobody throws it off', () => {
    const next = resolve(onStairs({ steps: [24, 9, 8, 7], right: ['team1'], wrong: ['team2', 'team3', 'team4'] }));
    expect(next.round.lastMan).toMatchObject({ phase: 'PART2_REVEAL', winnerTeamId: null });
    expect(getStairsPranks(next.round.lastMan).throne).toBe('team1');
    expect(expectShowToAgree(next)).toContain('seated');

    const held = resolve(
      onStairs({ steps: [25, 9, 8, 7], right: ['team2'], wrong: ['team3', 'team4'], pranks: { throne: 'team1' } })
    );
    expect(held.round.lastMan).toMatchObject({ phase: 'CHAMPION', winnerTeamId: 'team1' });
    expect(expectShowToAgree(held).slice(-2)).toEqual(['crown', 'settled']);
  });

  it('is lost when two other gangs, ghosts too, have every statement right', () => {
    const next = resolve(
      onStairs({
        steps: [25, 9, 14, 7],
        ghosts: ['team3'],
        right: ['team2', 'team3'],
        wrong: ['team4'],
        pranks: { throne: 'team1' },
      })
    );
    expect(next.round.lastMan!.phase).toBe('PART2_REVEAL');
    expect(next.round.lastMan!.teamStates.team1.step).toBe(22);
    expect(getStairsPranks(next.round.lastMan).throne).toBeNull();
    expect(expectShowToAgree(next)).toContain('kicked');
  });

  it('is out of reach for Krampus, and won at once with the last question', () => {
    const chased = resolve(onStairs({ steps: [24, 3, 3, 3], krampusStep: 24, right: ['team1'] }));
    expect(chased.round.lastMan!.teamStates.team1.isGhost).toBe(false);
    const last = onStairs({ steps: [24, 3, 3, 3], right: ['team1'] });
    last.round.lastMan!.part2QuestionOrder = [QUESTION.id];
    expect(resolve(last).round.lastMan).toMatchObject({ phase: 'CHAMPION', winnerTeamId: 'team1' });
  });

  it('needs no answer from the gang on it', () => {
    const state = onStairs({ steps: [25, 9, 8, 7], right: ['team2', 'team3', 'team4'], pranks: { throne: 'team1' } });
    expect(areAllActiveTeamsSubmitted(state)).toBe(true);
    delete state.submissions.team4;
    expect(areAllActiveTeamsSubmitted(state)).toBe(false);
  });
});

describe('Mystery steps', () => {
  it('move whoever stops on one up, down or to the nearest gang', () => {
    const run = (value: number) => {
      const lms = onStairs({ steps: [6, 9, 2, 25], pranks: { throne: 'team4' } }).round.lastMan!;
      const found = openMysterySteps(lms, TEAMS, () => value);
      return [found[0].effect, ...TEAMS.map((tid) => lms.teamStates[tid].step)];
    };
    expect(run(0)).toEqual(['UP', 8, 9, 2, 25]);
    expect(run(0.5)).toEqual(['DOWN', 4, 9, 2, 25]);
    expect(run(0.9)).toEqual(['SWAP', 9, 6, 2, 25]);
  });

  it('open after the climb and before Krampus, as the big screen shows it', () => {
    const next = resolve(onStairs({ steps: [9, 17, 14, 3], right: ['team1'], wrong: ['team2', 'team3', 'team4'] }));
    expect(stepsOf(next)[0]).toBe(13);
    const beats = expectShowToAgree(next);
    expect(beats.indexOf('surprise')).toBeLessThan(beats.indexOf('hunt'));
  });
});

describe('Walk or run', () => {
  it('can be chosen twice per gang between questions', () => {
    const lms = onStairs({ steps: [5, 9, 8, 7] }).round.lastMan!;
    expect(setStairsRun(lms, 'team1', true)).toBe(false);
    lms.phase = 'PART2_REVEAL';
    expect(setStairsRun(lms, 'team1', true)).toBe(true);
    expect(setStairsRun(lms, 'team1', false)).toBe(true);
    expect(getStairsPranks(lms).runs).toEqual([]);
    lms.stairs!.runsUsed = { team1: 2 };
    expect(setStairsRun(lms, 'team1', true)).toBe(false);
  });

  it('counts double when all is right, and costs a step otherwise', () => {
    const next = resolve(
      onStairs({
        steps: [9, 9, 3, 17],
        right: ['team1', 'team4'],
        wrong: ['team2', 'team3'],
        pranks: { runs: ['team1', 'team2'], runsUsed: { team1: 1 } },
      })
    );
    expect(stepsOf(next)).toEqual([13, 8, 3, 19]);
    expect(getStairsPranks(next.round.lastMan)).toMatchObject({ runs: [], runsUsed: { team1: 2, team2: 1 } });
    expectShowToAgree(next);
  });
});

describe('Pulling a gang down', () => {
  it('is for gangs with every statement right, once each and never twice at the same gang', () => {
    const next = resolve(
      onStairs({ steps: [9, 9, 3, 17], right: ['team1', 'team2'], wrong: ['team3', 'team4'] })
    );
    const { pullEndsAt } = getStairsPranks(next.round.lastMan);
    // Ten seconds from the end of the show
    expect(pullEndsAt).toBe(NOW + getStairsShowMs(next.round, next.teams) + 10_000);
    expect(act(next, 'STAIRS_PULL', 'team3', { target: 'team4' }).status).toBe('REJECTED');
    const one = act(next, 'STAIRS_PULL', 'team1', { target: 'team4' });
    expect(one.status).toBe('APPLIED');
    expect(stepsOf(one.nextState)[3]).toBe(16);
    expect(act(one.nextState, 'STAIRS_PULL', 'team1', { target: 'team3' }, NOW + 1).status).toBe('REJECTED');
    expect(getPullTargets(one.nextState.round.lastMan!, TEAMS, 'team2', NOW)).toEqual(['team1', 'team3']);
    expect(act(next, 'STAIRS_PULL', 'team1', { target: 'team4' }, pullEndsAt! + 1).status).toBe('REJECTED');
  });

  it('leaves the throne and ghosts at the edge of the rubble alone', () => {
    const lms = onStairs({ steps: [9, 25, 4, 8], krampusStep: 4, ghosts: ['team3'] }).round.lastMan!;
    lms.phase = 'PART2_REVEAL';
    lms.stairs = { ...getStairsPranks(lms), throne: 'team2', pullers: ['team1'], pullEndsAt: NOW };
    expect(getPullTargets(lms, TEAMS, 'team1', NOW)).toEqual(['team4']);
  });
});

describe('Haunting', () => {
  it('covers a living gang once per question while there is time to answer', () => {
    const state = onStairs({ steps: [9, 8, 7, 6], ghosts: ['team3', 'team4'], right: ['team2'] });
    // team2 has answered already
    expect(getHauntTargets(state, 'team3', NOW)).toEqual(['team1']);
    const haunted = act(state, 'STAIRS_HAUNT', 'team3', { target: 'team1' });
    expect(getStairsPranks(haunted.nextState.round.lastMan).haunts).toEqual([
      { by: 'team3', target: 'team1', endsAt: NOW + 10_000 },
    ]);
    expect(getHauntTargets(haunted.nextState, 'team4', NOW)).toEqual([]);
    expect(getHauntTargets(state, 'team1', NOW)).toEqual([]);
    expect(getHauntTargets(state, 'team3', NOW + 65_000)).toEqual([]);
  });
});

describe('Bribes', () => {
  it('are offered in steps of 50 by living gangs that have the money', () => {
    const lms = onStairs({ steps: [9, 8, 7, 6], ghosts: ['team3'] }).round.lastMan!;
    lms.phase = 'PART2_STAIRCASE_PREVIEW';
    expect(setStairsBribe(lms, 'team1', 300, 300)).toBe(true);
    expect(setStairsBribe(lms, 'team1', 300, 350)).toBe(false);
    expect(setStairsBribe(lms, 'team1', 300, 25)).toBe(false);
    expect(setStairsBribe(lms, 'team3', 300, 50)).toBe(false);
  });

  it('cost everybody, but only the highest gets away', () => {
    const setup: Setup = {
      steps: [3, 3, 9, 10],
      krampusStep: 5,
      wrong: TEAMS,
      coins: [500, 500, 500, 500],
      pranks: { bribes: { team1: 300, team2: 100 } },
    };
    const next = resolve(onStairs(setup));
    expect(TEAMS.map((tid) => next.teams[tid].coins)).toEqual([200, 400, 500, 500]);
    expect(next.round.lastMan!.teamStates.team1).toMatchObject({ isGhost: false, step: 7 });
    expect(next.round.lastMan!.teamStates.team2.isGhost).toBe(true);
    expect(expectShowToAgree(next)).toContain('spared');

    const tie = resolve(onStairs({ ...setup, pranks: { bribes: { team1: 200, team2: 200 } } }));
    expect(tie.round.lastMan!.part2CollapsedCaughtTeams).toEqual(['team1', 'team2']);
    expect(tie.teams.team1.coins).toBe(300);
  });
});

describe('Tricks on the eyes', () => {
  it('lie about a statement and put the lights out once per game, and change no step', () => {
    const setup: Setup = { steps: [8, 9, 3, 17], right: ['team1'], wrong: ['team2', 'team3', 'team4'] };
    const plain = resolve(onStairs({ ...setup }), () => 0.4);
    const tricked = resolve(onStairs({ ...setup }), () => 0.99);
    expect(stepsOf(tricked)).toEqual(stepsOf(plain));
    const { show, hasFlipped, hasDarkened } = getStairsPranks(tricked.round.lastMan);
    expect(show!.isTired).toBe(true);
    expect(hasFlipped).not.toBe(hasDarkened);
    const beats = expectShowToAgree(tricked);
    expect(beats).toContain('tired');
    expect(beats.some((b) => b === 'flipped' || b === 'lit')).toBe(true);
    const spent = resolve(
      onStairs({ ...setup, pranks: { hasFlipped: true, hasDarkened: true } }),
      () => 0.99
    );
    expect(getStairsPranks(spent.round.lastMan).show).toEqual({ krampusFrom: 0, isTired: true });
  });

  it('only call a lie true', () => {
    for (const question of DEFAULT_LAST_MAN_PART2_QUESTIONS) {
      const state = onStairs({ steps: [9, 9, 3, 17] });
      const next = resolveGame4Part2Round(state, question, NOW, () => 0.99);
      const { flip } = getStairsPranks(next.round.lastMan).show!;
      if (flip !== undefined) expect(getPart2Statements(question)[flip].isMatch).toBe(false);
    }
  });
});

describe('Everybody hears about it', () => {
  it('survives a reload and stays small when synced', () => {
    const next = resolve(
      onStairs({ steps: [9, 9, 3, 17], right: TEAMS, coins: [900, 900, 900, 900], pranks: { bribes: { team1: 50 } } }),
      () => 0.99
    );
    expect(sanitizeGameState(next).round.lastMan!.stairs).toEqual(next.round.lastMan!.stairs);
    // Firebase drops everything that is empty
    const synced = { ...next.round.lastMan!, stairs: { show: null } as unknown as StairsPranks };
    expect(getStairsPranks(synced)).toMatchObject({ show: null, runs: [], pulls: [] });
    expect(JSON.stringify(stripStaticDataForSync(next)).length).toBeLessThan(6000);
  });

  it('is in the rules on the phones and on the MC page', () => {
    const state = onStairs({ steps: [0, 0, 0, 0] });
    const rules = getPlayerRulesForRound(state.round).howToPlay.join(' ');
    state.round.lastMan!.phase = 'PART2_INTRO';
    const mc = JSON.stringify(getMcCue(state));
    ['วิ่ง', 'ดึง', 'หลอก', 'ยัดเงิน', '6, 11, 16, 21', 'นั่งให้รอด'].forEach((word) => {
      expect(rules).toContain(word);
      expect(mc).toContain(word);
    });
  });
});
