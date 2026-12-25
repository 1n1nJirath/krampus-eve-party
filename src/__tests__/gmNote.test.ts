import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { getNoteChanges, withGmNote } from '../logic/gmNote';
import { getCurrentStop, getJourney, trackMapStop } from '../logic/journey';
import { stripStaticDataForSync, rehydrateStateFromLocal } from '../logic/syncLogic';
import type { GameStage, KrampusGameState } from '../types/game';

const pay = (state: KrampusGameState, delta: number, now: number) => {
  const next = structuredClone(state);
  next.teams.team1.coins += delta;
  return withGmNote(state, next, now);
};
const at = (state: KrampusGameState, gameStage: GameStage): KrampusGameState =>
  trackMapStop(state, { ...state, round: { ...state.round, gameStage } });

describe('A change by the GM', () => {
  it('is shown as one sum while the GM keeps pressing', () => {
    const once = pay(INITIAL_GAME_STATE, 100, 1000);
    const twice = pay(once, 50, 2000);
    expect(twice.gmNote).toEqual({ at: 2000, changes: [{ teamId: 'team1', thing: 'MONEY', delta: 150 }] });
    expect(pay(twice, -150, 3000).gmNote).toBeNull();
    expect(pay(twice, -20, 9000).gmNote?.changes[0].delta).toBe(-20);
  });

  it('reaches the other screens, and a phone shows only its own gang', () => {
    const { gmNote } = rehydrateStateFromLocal(stripStaticDataForSync(pay(INITIAL_GAME_STATE, 100, 1000)));
    expect(getNoteChanges(gmNote)).toHaveLength(1);
    expect(getNoteChanges(gmNote, 'team1')).toHaveLength(1);
    expect(getNoteChanges(gmNote, 'team2')).toHaveLength(0);
  });
});

describe('The map', () => {
  it('goes on from the place just left, even if its game was not finished', () => {
    const left = at(at(at(INITIAL_GAME_STATE, 'WORLD_MAP'), 'TIMEJINX'), 'WORLD_MAP');
    expect(getCurrentStop(left.clearedStages, left.mapStop)).toBe(2);
    expect(getJourney('WORLD_MAP', 'QUIXORT', left.clearedStages, left.mapStop)).toEqual({ from: 2, to: 3 });
  });

  it('never draws the whole road again when the GM skips places', () => {
    expect(getJourney('WORLD_MAP', 'TRIVIA_MURDER')).toEqual({ from: 3, to: 4 });
  });
});
