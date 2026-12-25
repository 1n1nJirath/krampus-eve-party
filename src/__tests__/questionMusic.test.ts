import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE } from '../data/initialData';
import { EMPTY_GM_PLAN } from '../logic/gmPlan';
import { getMusicKey, getPlannedMusic, parseYouTubeLink } from '../logic/questionMusic';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState, RoundConfig } from '../types/game';

const ID = 'dQw4w9WgXcQ';
const at = (round: Partial<RoundConfig>, rest: Partial<KrampusGameState> = {}): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, round);
  return Object.assign(state, rest);
};
const gallows = (phase: string, extra: object = {}) =>
  at({
    gameStage: 'TRIVIA_MURDER',
    lastMan: { ...createInitialLastManState(INITIAL_GAME_STATE.teams), phase, part1Round: 2, ...extra },
  } as Partial<RoundConfig>);

describe('YouTube music of a question', () => {
  it('reads every kind of link people copy, and where it starts', () => {
    [
      `https://www.youtube.com/watch?v=${ID}&list=RD${ID}`,
      `https://youtu.be/${ID}?si=abc`,
      `youtube.com/shorts/${ID}`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://music.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com/live/${ID}`,
    ].forEach((link) => expect(parseYouTubeLink(link)).toEqual({ id: ID, start: 0 }));
    expect(parseYouTubeLink(`https://youtu.be/${ID}?t=90`)?.start).toBe(90);
    expect(parseYouTubeLink(`https://youtu.be/${ID}?t=1m30s`)?.start).toBe(90);
    ['', 'เพลง', 'https://example.com/watch?v=' + ID, 'https://www.youtube.com/@krampus'].forEach((link) =>
      expect(parseYouTubeLink(link)).toBeNull()
    );
  });

  it('knows which question or minigame is up', () => {
    expect(getMusicKey(at({ gameStage: 'TIMEJINX', presetId: 'demo-tj-4' }))).toBe('tj-4');
    expect(getMusicKey(gallows('PART1_TRIVIA'))).toBe('gallows-2');
    expect(getMusicKey(gallows('PART1_MINIGAME', { activeMinigame: 'DEATH_DICE' }))).toBe('minigame-DEATH_DICE');
    expect(getMusicKey(gallows('PART2_QUESTION'))).toMatch(/^stairs-/);
    expect(getMusicKey(gallows('CHAMPION'))).toBeNull();
    expect(getMusicKey(at({ gameStage: 'WORLD_MAP', presetId: 'tj-4' }))).toBeNull();
  });

  it('plays only where a link is set, and never over a break or the money page', () => {
    const plan = { ...EMPTY_GM_PLAN, music: { 'tj-4': `https://youtu.be/${ID}` } };
    const up = { gameStage: 'TIMEJINX', presetId: 'tj-4' } as const;
    expect(getPlannedMusic(at(up), plan)).toEqual({ id: ID, start: 0 });
    expect(getPlannedMusic(at({ ...up, presetId: 'tj-5' }), plan)).toBeNull();
    expect(getPlannedMusic(at({ ...up, isIntermission: true }), plan)).toBeNull();
    expect(getPlannedMusic(at(up, { showLeaderboardOverlay: true }), plan)).toBeNull();
  });

  it('reaches the big screen', () => {
    const state = at({}, { musicVideo: { id: ID, start: 90 } });
    expect(rehydrateStateFromLocal(stripStaticDataForSync(state)).musicVideo).toEqual({ id: ID, start: 90 });
  });
});
