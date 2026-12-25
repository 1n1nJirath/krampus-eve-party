import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import { getBgmCue } from '../logic/bgmCues';
import {
  DICE_ROLL_MS,
  DICE_SCRIPT,
  getAnswerShow,
  getGallowsShow,
  getRoundSplitShow,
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

  it.each([1, 2, 3, 4, 5])('hits every wrong choice of round %i once, and never the right one', (n) => {
    const show = answer(n);
    const hits = show.turns.filter((t) => !t.isFeint).map((t) => t.key);
    expect([...hits].sort()).toEqual(['A', 'B', 'D']);
    show.turns.filter((t) => t.isFeint).forEach((t) => expect(t.key).toBe('C'));
    const times = [...show.turns.flatMap((t) => [t.atMs, t.hitMs]), show.rightMs, show.resultMs];
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(show.resultMs).toBeLessThan(16_000);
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

  it('tells the ghost ladder at once, with its sound', () => {
    const before = gallows({ activeMinigame: 'AMIDAKUJI', phase: 'PART1_MINIGAME' });
    const after = gallows({ activeMinigame: 'AMIDAKUJI', phase: 'PART1_MINIGAME_REVEAL' });
    expect(getGallowsShow(after.round)).toBeNull();
    expect(getScreenSounds(before, after).map((s) => s.name)).toEqual(['reveal']);
  });

  it('has every sound it plays', () => {
    for (const name of [
      'axe-air', 'axe-swing', 'chain-yank', 'choice-right', 'choice-scatter', 'dice-land', 'dice-roll',
      'dice-toss', 'fire-burst', 'hole-in', 'hole-out', 'mallet-feint', 'mallet-smash', 'pot-burst',
      'pot-grab', 'rope-turn', 'wine-poison', 'wine-safe', 'wine-sip',
    ]) {
      expect(existsSync(`public/audio/sfx/${name}.mp3`)).toBe(true);
    }
  });
});
