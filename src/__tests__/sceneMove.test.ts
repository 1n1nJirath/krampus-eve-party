import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE } from '../data/initialData';
import { getScene, getSceneMove } from '../logic/sceneMove';
import type { KrampusGameState, LastManPhase, RoundConfig } from '../types/game';

const at = (round: Partial<RoundConfig>, extra: Partial<KrampusGameState> = {}) =>
  getScene({
    ...INITIAL_GAME_STATE,
    ...extra,
    round: { ...INITIAL_GAME_STATE.round, briefingOpen: false, ...round },
  });
const lastMan = (phase: LastManPhase, part1Round = 1) =>
  at({
    gameStage: 'TRIVIA_MURDER',
    lastMan: { ...createInitialLastManState(INITIAL_GAME_STATE.teams), phase, part1Round },
  });

const mansion = at({ gameStage: 'WORLD_MAP', introStep: 'MANSION' });
const map = at({ gameStage: 'WORLD_MAP', introStep: 'HALL' });
const doors = at({ gameStage: 'POLL_MINE', id: 'q1' });
const treasury = at({ gameStage: 'POLL_MINE', id: 'q1' }, { showLeaderboardOverlay: true });

describe('how one scene gives way to the next', () => {
  it('goes through the front door, over the map and through the dark', () => {
    expect(getSceneMove(at({ gameStage: 'LOBBY' }), mansion)).toBe('FADE');
    expect(getSceneMove(mansion, map)).toBe('ENTER');
    // The ride over the map has a show of its own
    expect(getSceneMove(map, doors)).toBeNull();
    expect(getSceneMove(doors, treasury)).toBe('WALK');
    expect(getSceneMove(treasury, map)).toBe('WALK');
  });

  it('puts the lamp out for a break and lights it again', () => {
    const pause = at({ gameStage: 'POLL_MINE', id: 'q1', isIntermission: true });
    expect(getSceneMove(doors, pause)).toBe('LAMP');
    expect(getSceneMove(pause, doors)).toBe('LAMP');
  });

  it('fades between pages of a room, but never over an answer that moves by itself', () => {
    expect(getSceneMove(doors, at({ gameStage: 'POLL_MINE', id: 'q2' }))).toBe('FADE');
    expect(getSceneMove(doors, at({ gameStage: 'POLL_MINE', id: 'q1', status: 'REVEALED' }))).toBeNull();
    expect(getSceneMove(lastMan('PART1_TRIVIA'), lastMan('PART1_TRIVIA_REVEAL'))).toBeNull();
    expect(getSceneMove(lastMan('PART1_MINIGAME'), lastMan('PART1_MINIGAME_REVEAL'))).toBeNull();
    expect(getSceneMove(lastMan('PART2_QUESTION'), lastMan('PART2_REVEAL'))).toBeNull();
    expect(getSceneMove(lastMan('PART1_TRIVIA_REVEAL'), lastMan('MINIGAME_RULES'))).toBe('FADE');
  });

  it('climbs from the gallows to the stairs', () => {
    expect(getSceneMove(lastMan('PART1_GREED_TAX'), lastMan('PART2_INTRO'))).toBe('RISE');
  });
});
