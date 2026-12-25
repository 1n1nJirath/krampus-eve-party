import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { getCurrentStop, getJourney, getNextPlace, JOURNEY_MS, JOURNEY_STAGES } from '../logic/journey';
import { getRideRoad, getRideView, MAP_H, MAP_W, pointOn, STOPS } from '../logic/journeyFilm';
import { getScreenSounds } from '../logic/screenSounds';
import type { GameStage } from '../types/game';

const at = (gameStage: GameStage) => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, { gameStage, briefingOpen: false, isIntermission: false });
  return state;
};

describe('The ride across the map', () => {
  it('starts at the mansion and stands at the furthest place played', () => {
    expect(getCurrentStop([])).toBe(0);
    expect(getCurrentStop(['TIMEJINX', 'POLL_MINE'])).toBe(2);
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

describe('the film of the ride', () => {
  const rides = JOURNEY_STAGES.map((_, i) => ({ from: i, to: i + 1 }));
  const screens = [16 / 9, 4 / 3, 0.7];

  it('draws the line from the X of the last stop to the X of the next, also when it skips or goes back', () => {
    for (const journey of [...rides, { from: 0, to: 3 }, { from: 4, to: 2 }]) {
      const road = getRideRoad(journey);
      expect(road[0]).toEqual(STOPS[journey.from]);
      expect(pointOn(road, 1).map(Math.round)).toEqual(STOPS[journey.to]);
    }
  });

  it('never shows anything outside the map, and never jumps between frames', () => {
    for (const journey of rides) {
      const road = getRideRoad(journey);
      for (const aspect of screens) {
        let last = getRideView(journey, road, 0, aspect);
        for (let ms = 16; ms <= JOURNEY_MS; ms += 16) {
          const view = getRideView(journey, road, ms, aspect);
          const h = view.span / aspect;
          expect(view.x - view.span / 2).toBeGreaterThanOrEqual(-0.01);
          expect(view.x + view.span / 2).toBeLessThanOrEqual(MAP_W + 0.01);
          expect(view.y - h / 2).toBeGreaterThanOrEqual(-0.01);
          expect(view.y + h / 2).toBeLessThanOrEqual(MAP_H + 0.01);
          expect(Math.hypot(view.x - last.x, view.y - last.y) / view.span).toBeLessThan(0.04);
          last = view;
        }
      }
    }
  });
});
