import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { getCardHolders, toggleElfHelper } from '../logic/cardHolders';
import { sanitizeGameState } from '../logic/sanitizeState';
import { applyToyDatasetSelection } from '../logic/toyFactoryLogic';
import type { KrampusGameState, TeamId, ToyFactoryState } from '../types/game';

/** Gang 1 sorts, gang 2 holds the cards with this many children. */
function makeState(children: number): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  const elves = { team1: 'AI', team2: 'TO', team3: 'RAIN', team4: 'OMSIN' } as const;
  for (const tid of Object.keys(elves) as TeamId[]) state.teams[tid].elf = elves[tid];
  state.teams.team2.members = Array.from({ length: children }, (_, i) => ({
    id: `m${i}`,
    name: `คน${i}`,
    dept: '',
    year: '1',
  }));
  state.round.gameStage = 'QUIXORT';
  state.round.toyFactory = {
    roundIndex: 1,
    pairings: [{ sortingTeamId: 'team1', holdingTeamId: 'team2' }],
    usedDatasetIds: [],
    selectedDatasetId: null,
    phase: 'TOPIC_SELECT',
    prepEndsAt: null,
    assignments: [],
    blackoutUsedByTeams: [],
    blackoutEndAt: null,
    revealSlots: [],
  } as ToyFactoryState;
  return state;
}

describe('who holds the cards in game 3', () => {
  it('needs no elf with 12 children', () => {
    const state = makeState(12);
    expect(getCardHolders(state, 'team2')).toMatchObject({ elves: [], missing: 0 });
    expect(toggleElfHelper(state, 'TO')).toBe(state);
  });

  it('adds the elf the gang won to 11 children, unless the GM says no', () => {
    const state = makeState(11);
    expect(getCardHolders(state, 'team2')).toMatchObject({ elves: ['TO'], missing: 0 });
    expect(toggleElfHelper(state, 'RAIN')).toBe(state);
    const without = toggleElfHelper(state, 'TO');
    expect(getCardHolders(without, 'team2')).toMatchObject({ elves: [], missing: 1 });
    // Saving must keep "no elf", so nothing in it may be an empty list, which Firebase drops
    expect(without.round.toyFactory!.elfHelpers).toEqual({ team2: '' });
    expect(getCardHolders(sanitizeGameState(without), 'team2').elves).toEqual([]);
    // The gang's own elf goes first
    expect(toggleElfHelper(without, 'RAIN')).toBe(without);
    expect(getCardHolders(toggleElfHelper(without, 'TO'), 'team2').elves).toEqual(['TO']);
  });

  it('lets the GM pick other elves until there are 12', () => {
    let state = makeState(10);
    expect(getCardHolders(state, 'team2').missing).toBe(1);
    state = toggleElfHelper(state, 'RAIN');
    expect(getCardHolders(state, 'team2')).toMatchObject({ elves: ['TO', 'RAIN'], missing: 0 });
    expect(toggleElfHelper(state, 'AI')).toBe(state);
  });

  it('deals one card each, and cards change hands but not faces until they are looked at', () => {
    let state = makeState(10);
    const box = state.toyFactoryDatasets![0];
    expect(applyToyDatasetSelection(state, 'team1', box.id, 0, true)).toBe(true);
    const dealt = state.round.toyFactory!.assignments;
    state = toggleElfHelper(state, 'RAIN');
    const cards = state.round.toyFactory!.assignments;
    expect(cards.map((c) => c.itemId)).toEqual(dealt.map((c) => c.itemId));
    expect(new Set(cards.map((c) => c.memberName)).size).toBe(12);
    expect(cards.at(-1)!.memberName).toBe('เอลฟ์เรน');
    state.round.toyFactory!.phase = 'PREP_10S';
    expect(toggleElfHelper(state, 'RAIN')).toBe(state);
  });
});
