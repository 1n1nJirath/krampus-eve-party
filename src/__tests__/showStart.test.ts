import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import { getGallowsShow } from '../logic/gallowsShow';
import { getMsIntoShow, trackShowStart } from '../logic/showStart';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState } from '../types/game';

const gallows = (phase: 'PART1_MINIGAME' | 'PART1_MINIGAME_REVEAL'): KrampusGameState => {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.round.gameStage = 'TRIVIA_MURDER';
  state.round.lastMan = {
    ...createInitialLastManState(state.teams),
    phase,
    activeMinigame: 'POISONED_WINE',
    chalicePicks: { team1: 1, team2: 3 },
  };
  return state;
};

describe('Show start: phones wait for the big screen', () => {
  const playing = gallows('PART1_MINIGAME');
  const revealed = trackShowStart(playing, gallows('PART1_MINIGAME_REVEAL'), 50_000);

  it('notes when a result starts to be told, and keeps it while it is told', () => {
    const key = getGallowsShow(revealed.round)!.key;
    expect(revealed.round.showStart).toEqual({ key, at: 50_000 });
    const later = trackShowStart(revealed, { ...revealed, stateVersion: 9 }, 60_000);
    expect(later.round.showStart?.at).toBe(50_000);
    expect(trackShowStart(revealed, playing, 70_000).round.showStart).toBeNull();
  });

  it('reaches the phones', () => {
    const wire = JSON.parse(JSON.stringify(stripStaticDataForSync(revealed)));
    expect(rehydrateStateFromLocal(wire).round.showStart).toEqual(revealed.round.showStart);
  });

  it('lets a phone that opens in the middle join there, and one with a slow line start with the rest', () => {
    const { showStart } = revealed.round;
    expect(getMsIntoShow(showStart, showStart!.key, 57_000)).toBe(7_000);
    expect(getMsIntoShow(showStart, showStart!.key, 51_000)).toBe(0);
    expect(getMsIntoShow(showStart, showStart!.key, 49_000)).toBe(0);
    expect(getMsIntoShow(showStart, 'another', 57_000)).toBeNull();
  });

  it('keeps a ghost ladder result back until every gang has walked its rope', () => {
    const state = gallows('PART1_MINIGAME_REVEAL');
    const lms = state.round.lastMan!;
    lms.activeMinigame = 'AMIDAKUJI';
    lms.amidakuji = { rungs: [], outcomes: [], lanePicks: {}, teamRungs: {}, showSummary: false };
    expect(getGallowsShow(state.round)?.resultMs).toBeGreaterThan(3000);
    lms.amidakuji.showSummary = true;
    expect(getGallowsShow(state.round)).toBeNull();
  });
});
