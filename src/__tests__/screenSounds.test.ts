import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE } from '../data/initialData';
import { adjustChronoItemState } from '../logic/chronoLogic';
import { getBgmCue } from '../logic/bgmCues';
import { getScreenSounds } from '../logic/screenSounds';
import { WHEEL_CUES } from '../logic/spinMotion';
import { getDoorKnockKey } from '../utils/useDoorKnock';
import type { KrampusGameState, LastManPhase, RoundConfig, TeamSubmission } from '../types/game';

const make = (round: Partial<RoundConfig>): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, { briefingOpen: false, isIntermission: false }, round);
  return state;
};
const change = (state: KrampusGameState, edit: (next: KrampusGameState) => void) => {
  const next = structuredClone(state);
  edit(next);
  return next;
};
const names = (a: KrampusGameState, b: KrampusGameState) => getScreenSounds(a, b).map((s) => s.name);
const clock = { status: 'ACTIVE', isTimerRunning: true, timerStartedAt: 1000, timerEndAt: 31_000 } as const;
const gallows = (phase: LastManPhase, extra: Partial<RoundConfig> = {}) => {
  const state = make({ gameStage: 'TRIVIA_MURDER', ...extra });
  state.round.lastMan = { ...createInitialLastManState(state.teams), phase };
  return state;
};

describe('Music of the big screen', () => {
  const activities: Array<[string, KrampusGameState]> = [
    ['doors1', make({ gameStage: 'POLL_MINE', eightDoorsSubRound: 'SUB1_SURVIVAL' })],
    ['doors2', make({ gameStage: 'POLL_MINE', eightDoorsSubRound: 'SUB2_SNAKE_DRAFT' })],
    ['doors3', make({ gameStage: 'POLL_MINE', eightDoorsSubRound: 'SUB3_POLARITY' })],
    ['cinema1', make({ gameStage: 'TIMEJINX', chronoSubRound: 'CHRONO_SUB1_CLASSIC' })],
    ['cinema2', make({ gameStage: 'TIMEJINX', chronoSubRound: 'CHRONO_SUB2_TRAP', chronoPhase: 'YEAR_GUESS' })],
    ['cinema3', make({ gameStage: 'TIMEJINX', chronoSubRound: 'CHRONO_SUB3_FAST_FINGER' })],
    ['gallows', gallows('PART1_TRIVIA')],
    ['dice', change(gallows('PART1_MINIGAME'), (s) => { s.round.lastMan!.activeMinigame = 'DEATH_DICE'; })],
    ['wine', change(gallows('PART1_MINIGAME'), (s) => { s.round.lastMan!.activeMinigame = 'POISONED_WINE'; })],
    ['ladder', change(gallows('PART1_MINIGAME'), (s) => { s.round.lastMan!.activeMinigame = 'AMIDAKUJI'; })],
    ['dare', change(gallows('PART1_MINIGAME'), (s) => { s.round.lastMan!.activeMinigame = 'DARE_VOTE'; })],
    ['split', change(gallows('PART1_MINIGAME'), (s) => { s.round.lastMan!.activeMinigame = 'SPLIT_OR_STEAL'; })],
  ];

  it.each(activities)('%s has its own calm and tense track', (name, state) => {
    expect(getBgmCue(state, false).track).toBe(`${name}-calm`);
    const timed = change(state, (s) => Object.assign(s.round, clock));
    expect(getBgmCue(timed, false)).toMatchObject({ track: `${name}-tense`, deadline: 31_000 });
    // The rules may be opened again while the clock runs
    expect(getBgmCue(timed, true).track).toBe(`${name}-calm`);
    const paused = change(timed, (s) => { s.round.isTimerRunning = false; });
    expect(getBgmCue(paused, false).track).toBe(`${name}-calm`);
    for (const mood of ['calm', 'tense']) {
      expect(existsSync(`public/audio/music/${name}-${mood}.mp3`)).toBe(true);
    }
  });

  it('gets faster on the stairs when somebody is close to the throne', () => {
    const stairs = gallows('PART2_QUESTION', clock);
    Object.values(stairs.round.lastMan!.teamStates).forEach((t) => { t.step = 10; });
    stairs.round.lastMan!.krampusStep = 0;
    expect(getBgmCue(stairs, false).track).toBe('stairs-tense');
    stairs.round.lastMan!.teamStates.team2.step = 19;
    expect(getBgmCue(stairs, false).track).toBe('stairs-close-tense');
  });
});

describe('Tricks of the wheel', () => {
  it.each(Object.entries(WHEEL_CUES))('%s plays its sounds in order', (effect, cues) => {
    // A glitch is a show of its own, played by soundFX.playHack
    expect(cues.length > 0 || effect === 'GLITCH').toBe(true);
    const times = cues.map(([at]) => at);
    expect(times).toEqual([...times].sort());
    cues.forEach(([, name]) => expect(existsSync(`public/audio/sfx/${name}.mp3`)).toBe(true));
  });
});

describe('Knocking on the doors of game 1', () => {
  const outcome = { teamId: 'team1', doorIndex: 0, doorKey: 'A', isCorrect: true, coinDelta: 200, torchDelta: 1, timestamp: 5 } as const;
  const doors = (round: Partial<RoundConfig>) =>
    getDoorKnockKey(make({ gameStage: 'POLL_MINE', eightDoorsSubRound: 'SUB1_SURVIVAL', ...round }).round);

  it('knocks once for every opened door, and once for all of them in wait mode', () => {
    expect(doors({ pollMineTurnPhase: 'PICKING' })).toBeNull();
    expect(doors({ pollMineTurnPhase: 'AWAITING_NEXT_TURN', pollMineLastTurnOutcome: outcome })).toBe('5');
    expect(doors({ pollMineTurnPhase: 'AWAITING_NEXT_TURN', pollMineLastTurnOutcome: null })).toBeNull();
    // Each door has been knocked on already by the end of a normal question
    expect(doors({ pollMineTurnPhase: 'QUESTION_REVEAL' })).toBeNull();
    expect(doors({ pollMineTurnPhase: 'QUESTION_REVEAL', doorRevealMode: 'after_all' })).toBe('all-SUB1_SURVIVAL');
  });
});

describe('Sounds of the big screen', () => {
  it('stays quiet when nothing on the screen changed', () => {
    const state = make({ gameStage: 'TIMEJINX', ...clock });
    expect(names(state, change(state, (s) => { s.stateVersion += 1; }))).toEqual([]);
  });

  it('plays a higher note for every gang that locks in, but not for answers the clock filled in', () => {
    const lock = (tid: 'team1' | 'team2', isAutoTimeout = false) => (s: KrampusGameState) => {
      s.submissions[tid] = { teamId: tid, value: 2000, locked: true, isAutoTimeout } as TeamSubmission;
    };
    const none = make({ gameStage: 'TIMEJINX', ...clock });
    const one = change(none, lock('team1'));
    const two = change(one, lock('team2'));
    const [first] = getScreenSounds(none, one);
    const [second] = getScreenSounds(one, two);
    expect([first.name, second.name]).toEqual(['lock', 'lock']);
    expect(second.rate!).toBeGreaterThan(first.rate!);
    expect(names(one, change(one, lock('team2', true)))).toEqual([]);
  });

  it('announces the answer first, then the money', () => {
    const before = make({ gameStage: 'TIMEJINX', ...clock });
    const sounds = getScreenSounds(before, change(before, (s) => {
      s.round.status = 'REVEALED';
      s.teams.team1.coins += 300;
      s.teams.team2.coins -= 100;
    }));
    expect(sounds.map((s) => s.name)).toEqual(['reveal', 'coin-up']);
    expect(sounds[1].delayMs).toBeGreaterThan(1000);
  });

  it('leaves doors to the doors, and hears extra time', () => {
    const doors = make({ gameStage: 'POLL_MINE', ...clock });
    expect(names(doors, change(doors, (s) => { s.round.status = 'REVEALED'; }))).toEqual([]);
    expect(names(doors, change(doors, (s) => { s.round.timerEndAt! += 15_000; }))).toEqual(['time-add']);
    expect(names(doors, change(doors, (s) => { s.round.timerEndAt! -= 15_000; }))).toEqual([]);
  });
});

describe('GM hands out traps and shields', () => {
  it('works in 2.2 only, and never goes below 0', () => {
    const room = make({ gameStage: 'TIMEJINX', chronoSubRound: 'CHRONO_SUB2_TRAP', chronoQuotas: { team1: 2 } });
    expect(adjustChronoItemState(room, 'team1', 'TRAP', 1).round.chronoQuotas?.team1).toBe(3);
    expect(adjustChronoItemState(room, 'team1', 'TRAP', -5).round.chronoQuotas?.team1).toBe(0);
    expect(adjustChronoItemState(room, 'team2', 'SHIELD', 1).round.chronoShieldInventory?.team2).toBe(1);
    const doors = make({ gameStage: 'POLL_MINE' });
    expect(adjustChronoItemState(doors, 'team1', 'TRAP', 1)).toBe(doors);
  });
});
