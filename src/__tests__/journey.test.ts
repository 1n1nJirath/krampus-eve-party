import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { getJourney, getNextPlace, getSleighStop, JOURNEY_STAGES } from '../logic/journey';
import { getScreenSounds } from '../logic/screenSounds';
import type { GameStage } from '../types/game';

const at = (gameStage: GameStage) => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, { gameStage, briefingOpen: false, isIntermission: false });
  return state;
};

describe('The ride across the map', () => {
  it('starts at the mansion and stands at the furthest place played', () => {
    expect(getSleighStop([])).toBe(0);
    expect(getSleighStop(['TIMEJINX', 'POLL_MINE'])).toBe(2);
    expect(getNextPlace(['POLL_MINE'])).toBe('TIMEJINX');
    expect(getNextPlace([...JOURNEY_STAGES])).toBeNull();
  });

  it('happens only from the map to a place', () => {
    expect(getJourney('WORLD_MAP', 'QUIXORT', ['POLL_MINE', 'TIMEJINX'])).toEqual({ from: 2, to: 3 });
    expect(getJourney('POLL_MINE', 'WORLD_MAP')).toBeNull();
    expect(getJourney('LOBBY', 'POLL_MINE')).toBeNull();
    expect(getJourney('WORLD_MAP', 'FINALE')).toBeNull();
  });

  it('has its own sound for each place', () => {
    const sounds = JOURNEY_STAGES.map((stage) => getScreenSounds(at('WORLD_MAP'), at(stage))[0].name);
    expect(sounds).toEqual(['journey-doors', 'journey-cinema', 'journey-toys', 'journey-gallows']);
    for (const name of sounds) expect(existsSync(`public/audio/sfx/${name}.mp3`)).toBe(true);
  });
});
