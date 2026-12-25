import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getAnswerBeats, getAnswerMoment } from '../components/display/AnswerTricks';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import { AMIDAKUJI_ROWS, generateAmidakujiState } from '../logic/amidakuji';
import { getBgmCue } from '../logic/bgmCues';
import {
  DICE_ROLL_MS,
  DICE_SCRIPT,
  getAnswerShow,
  getGallowsShow,
  getLadderLeg,
  getLadderSteps,
  getRoundLadderShow,
  isThrownBack,
  getRoundSplitShow,
  getRoundTaxShow,
  getRoundWineShow,
} from '../logic/gallowsShow';
import { getScreenSounds } from '../logic/screenSounds';
import type { KrampusGameState, LastManStandingState } from '../types/game';

const gallows = (lms: Partial<LastManStandingState>): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, {
    gameStage: 'TRIVIA_MURDER',
    status: 'REVEALED',
    choiceCount: 4,
    choices: ['A', 'B', 'C', 'D'].map((key) => ({ key, label: `ข้อ ${key}`, isCorrect: key === 'C' })),
    correctChoices: ['C'],
  });
  state.round.lastMan = { ...createInitialLastManState(state.teams), ...lms };
  return state;
};
const answer = (part1Round: number) =>
  getAnswerShow(gallows({ phase: 'PART1_TRIVIA_REVEAL', part1Round }).round)!;

describe('Answers of the killing floor', () => {
  it('gets rid of the wrong choices in another way in each of the 5 rounds', () => {
    expect(new Set([1, 2, 3, 4, 5].map((n) => answer(n).trick)).size).toBe(5);
  });

  it.each([1, 3, 4])('takes two wrong choices in round %i and leaves the right one and one more', (n) => {
    const show = answer(n);
    const hits = show.turns.filter((t) => t.kind === 'hit').map((t) => t.key);
    expect(new Set(hits).size).toBe(2);
    expect(hits).not.toContain('C');
    expect(show.finalists).toContain('C');
    expect([...hits, ...show.finalists].sort()).toEqual(['A', 'B', 'C', 'D']);
    const times = getAnswerBeats(show);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBe(times.length);
    expect(show.resultMs).toBeLessThan(18_000);
  });

  it('plays another joke in every round, and none of them twice', () => {
    const jokes = [1, 2, 3, 4, 5].map((n) => answer(n).joke);
    expect(new Set(jokes).size).toBe(5);
    const [comeback, cough] = [1, 2, 3, 4, 5].map((n) => answer(n).turns);
    expect(cough.map((t) => t.kind)).toEqual(['cough', 'hit', 'hit']);
    expect(comeback[2]).toMatchObject({ kind: 'return', key: comeback[0].key });
  });

  it('brings a choice back for a moment, and lets the wrong one win for a moment', () => {
    const back = answer(1);
    const { key, atMs, hitMs } = back.turns[2];
    expect(getAnswerMoment(back, atMs - 1).gone).toContain(key);
    expect(getAnswerMoment(back, atMs).gone).not.toContain(key);
    expect(getAnswerMoment(back, hitMs).gone).toContain(key);

    const fooled = answer(4);
    const moment = getAnswerMoment(fooled, fooled.fake!.atMs);
    expect(moment.fake).toBe('on');
    expect(moment.isRightShown).toBe(false);
    expect(moment.litKey).toBe(fooled.finalists.find((k) => k !== 'C'));
  });

  it('blows the right choice of round 2 away as well, and gets it back in the dark', () => {
    const show = answer(2);
    const hits = show.turns.filter((t) => t.kind === 'hit').map((t) => t.key);
    expect(hits).toHaveLength(2);
    expect(hits[1]).toBe('C');
    expect(show.finalists).not.toContain('C');
    expect(show.lights.every((light) => light.key !== 'C')).toBe(true);
    expect(getAnswerMoment(show, show.darkMs)).toMatchObject({ isDark: true, isFetched: false });
    expect(getAnswerMoment(show, show.darkMs).gone).toContain('C');
    expect(getAnswerMoment(show, show.fetchMs!)).toMatchObject({ isDark: true, isRightShown: false });
    expect(getAnswerMoment(show, show.rightMs).gone).toEqual([hits[0]]);
    const times = getAnswerBeats(show);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(show.resultMs).toBeLessThan(20_000);
  });

  it('snaps one choice away, another, brings everything back, and then takes two at once in round 5', () => {
    const show = answer(5);
    const [first, second, undo, last] = show.turns;
    expect(show.turns.map((t) => t.kind)).toEqual(['hit', 'hit', 'undo', 'hit']);
    expect(getAnswerMoment(show, first.hitMs).gone).toEqual([first.key]);
    expect(getAnswerMoment(show, second.hitMs).gone).toEqual([first.key, second.key]);
    expect(first.key).toBe('C');
    expect(second.key).not.toBe('C');
    const back = getAnswerMoment(show, undo.hitMs);
    expect(back.gone).toEqual([]);
    expect(back.restored).toEqual([first.key, second.key]);
    const { gone } = getAnswerMoment(show, last.hitMs);
    expect(gone).toHaveLength(2);
    expect(gone).not.toContain('C');
    expect([...gone, ...show.finalists].sort()).toEqual(['A', 'B', 'C', 'D']);
    const times = getAnswerBeats(show);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBe(times.length);
    expect(show.resultMs).toBeLessThan(22_000);
  });

  it('shows only the right one and what is left once the show is over', () => {
    const moment = getAnswerMoment(answer(3), Infinity);
    expect(moment).toMatchObject({ isDuel: false, isRightShown: true, target: null, litKey: null });
    expect(moment.gone).toHaveLength(2);
  });

  it('stays quiet about the answer until the show is over', () => {
    const before = gallows({ phase: 'PART1_TRIVIA' });
    before.round.status = 'LOCKED';
    const after = structuredClone(before);
    after.round.status = 'REVEALED';
    after.round.lastMan!.phase = 'PART1_TRIVIA_REVEAL';
    after.teams.team1.coins += 250;
    expect(getScreenSounds(before, after)).toEqual([]);
    expect(getBgmCue(after, false, true).track).toBe('gallows-think');
    expect(getBgmCue(after, false).track).toBe('gallows-result');
  });

  it('is over once the GM moves on', () => {
    expect(getGallowsShow(gallows({ phase: 'PART1_MINIGAME_POSTER' }).round)).toBeNull();
  });
});

describe('Minigames of the killing floor', () => {
  const result = (lms: Partial<LastManStandingState>) =>
    gallows({ phase: 'PART1_MINIGAME_REVEAL', ...lms }).round;

  it('lets no die be talked about before it has stopped', () => {
    expect(DICE_SCRIPT.teamsLanded - DICE_SCRIPT.teamsRoll).toBe(DICE_ROLL_MS);
    expect(DICE_SCRIPT.bloodLanded - DICE_SCRIPT.bloodRolls).toBe(DICE_ROLL_MS);
    expect(DICE_SCRIPT.illusionLanded - DICE_SCRIPT.illusionRolls).toBe(DICE_ROLL_MS);
  });

  it('drinks every cup once, however many gangs share it', () => {
    const show = getRoundWineShow(
      result({ activeMinigame: 'POISONED_WINE', chalicePicks: { team1: 3, team2: 1, team3: 3 } })
    )!;
    expect(show.cups.map((c) => c.cup)).toEqual([1, 3]);
    expect(show.resultMs).toBeGreaterThan(show.cups[1].tellMs);
  });

  it('opens the hand of whoever steals last', () => {
    const show = getRoundSplitShow(
      result({ activeMinigame: 'SPLIT_OR_STEAL', splitStealPicks: { team1: 'STEAL', team2: 'SPLIT' } })
    )!;
    expect(show.hands.map((h) => h.teamId)).toEqual(['team2', 'team1']);
  });

  it('walks every rope to the right end, in a bearable time', () => {
    for (let i = 0; i < 40; i++) {
      const show = getRoundLadderShow(
        result({
          activeMinigame: 'AMIDAKUJI',
          amidakuji: { ...generateAmidakujiState(), lanePicks: { team1: 5, team2: 4, team3: 8, team4: 2 } },
        })
      )!;
      expect(show.resultMs).toBeLessThan(57_000);
      for (const { stops, startLane, endLane } of show.runners) {
        expect(getLadderLeg(stops, 0)).toMatchObject({ from: { row: -1, lane: startLane }, t: 0 });
        expect(getLadderLeg(stops, show.resultMs)).toMatchObject({ to: { row: AMIDAKUJI_ROWS, lane: endLane }, t: 1 });
        const times = stops.map((stop) => stop.atMs);
        expect(times).toEqual([...times].sort((a, b) => a - b));
      }
    }
  });

  it('walks one rope after the other', () => {
    const { runners } = getRoundLadderShow(
      result({
        activeMinigame: 'AMIDAKUJI',
        amidakuji: { ...generateAmidakujiState(), lanePicks: { team1: 7, team2: 3, team3: 5 } },
      })
    )!;
    expect(runners.map((r) => r.teamId)).toEqual(['team2', 'team3', 'team1']);
    const [first, second, third] = runners;
    expect(second.stops[0].atMs).toBeGreaterThan(first.stops.at(-1)!.atMs);
    expect(third.stops[0].atMs).toBeGreaterThan(second.stops.at(-1)!.atMs);
  });

  it('sets a foot on every bridge and chain, and none inside a hole', () => {
    const steps = getLadderSteps([
      { row: -1, lane: 1, atMs: 0 },
      { row: 3, lane: 1, atMs: 600 },
      { row: 3, lane: 2, atMs: 1000 },
      { row: 5, lane: 2, atMs: 1300 },
      { row: 5, lane: 4, atMs: 2100 },
      { row: 9, lane: 4, atMs: 2600 },
      { row: 6, lane: 7, atMs: 3200, isJump: true },
      { row: 32, lane: 7, atMs: 3700 },
    ]);
    expect(steps.find((s) => s.atMs === 600)?.on).toBe('bridge');
    expect(steps.find((s) => s.atMs === 1300)?.on).toBe('chain');
    expect(steps.some((s) => s.atMs >= 2600 && s.atMs < 3200)).toBe(false);
    expect(steps.at(-1)).toMatchObject({ on: 'rope' });
  });

  it('gloats right after a hole that led back, and only then', () => {
    const stops = [
      { row: -1, lane: 1, atMs: 0 },
      { row: 4, lane: 1, atMs: 1000 },
      { row: 9, lane: 4, atMs: 1600, isJump: true },
      { row: 20, lane: 4, atMs: 4000 },
      { row: 8, lane: 2, atMs: 4600, isJump: true },
      { row: 32, lane: 2, atMs: 9000 },
    ];
    expect([1700, 4500, 4700, 8000].map((ms) => isThrownBack(stops, ms))).toEqual([false, false, true, false]);
  });

  it('collects the tax from the richest gang last, and tells each phone at its own turn', () => {
    const state = gallows({ phase: 'PART1_GREED_TAX', part1Round: 5 });
    state.round.lastMan!.greedTaxReport = [
      { teamId: 'team1', before: 3500, after: 2750, lost: 750 },
      { teamId: 'team3', before: 2400, after: 2200, lost: 200 },
    ];
    const { turns, resultMs } = getRoundTaxShow(state.round)!;
    expect(turns.map((t) => t.teamId)).toEqual(['team2', 'team4', 'team3', 'team1']);
    expect(getGallowsShow(state.round, 'team3')?.resultMs).toBe(turns[2].tellMs);
    expect(getGallowsShow(state.round)?.resultMs).toBe(resultMs);
    expect(getScreenSounds(gallows({ phase: 'PART1_MINIGAME_REVEAL' }), state)).toEqual([]);
  });

  it('has every sound it plays', () => {
    for (const name of [
      'axe-air', 'axe-swing', 'chain-yank', 'choice-right', 'choice-scatter', 'dice-land', 'dice-roll',
      'dice-toss', 'fire-burst', 'hole-in', 'hole-out', 'finger-snap', 'snap-ready', 'snap-return', 'snap-rewind', 'pot-burst',
      'pot-grab', 'rope-step', 'bridge-step', 'chain-step', 'ladder-blow', 'wine-poison', 'wine-safe', 'wine-sip',
    ]) {
      expect(existsSync(`public/audio/sfx/${name}.mp3`)).toBe(true);
    }
  });
});
