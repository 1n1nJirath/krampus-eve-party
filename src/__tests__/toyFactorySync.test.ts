import { describe, expect, it } from 'vitest';
import { DEFAULT_TOY_FACTORY_DATASETS, INITIAL_GAME_STATE, buildToyFactoryPairings } from '../data/initialData';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { buildToyFactoryAssignments, isToyFactoryWildcard } from '../logic/toyFactoryLogic';
import type { KrampusGameState, ToyFactoryState } from '../types/game';

/** What a phone or the big screen gets from the GM page. */
const received = (state: KrampusGameState) => rehydrateStateFromLocal(stripStaticDataForSync(state));

function factory(phase: ToyFactoryState['phase'], isEdited: boolean): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  const box = structuredClone(DEFAULT_TOY_FACTORY_DATASETS[0]);
  if (isEdited) {
    // The GM has written new values on the prepare page
    box.items = box.items.map((item, i) => ({ ...item, label: `ของ ${i + 1}`, realValue: `${i + 1} ชิ้น` }));
  }
  state.toyFactoryDatasets = [box, ...DEFAULT_TOY_FACTORY_DATASETS.slice(1)];
  Object.assign(state.round, {
    gameStage: 'QUIXORT',
    status: 'ACTIVE',
    toyFactory: {
      roundIndex: 1,
      pairings: buildToyFactoryPairings(['team1', 'team2', 'team3', 'team4']),
      usedDatasetIds: [],
      selectedDatasetId: box.id,
      phase,
      assignments: buildToyFactoryAssignments([], box.items),
      revealSlots: box.items.map((item, index) => ({ ...item, index, itemId: item.id, revealed: index < 3 })),
    },
  });
  return state;
}

describe.each([
  ['a box as it came', false],
  ['a box the GM has edited', true],
])('the odd cards of game 3 on the other screens, with %s', (_name, isEdited) => {
  it('show the holding gang their values while it memorises', () => {
    const state = factory('PREP_10S', isEdited);
    const values = new Map(state.toyFactoryDatasets![0].items.map((item) => [item.id, item.realValue]));
    for (const card of received(state).round.toyFactory!.assignments) {
      if (isToyFactoryWildcard(card)) expect(card).toMatchObject({ label: '?', realValue: values.get(card.itemId) });
      else expect(card.realValue).toBe('');
    }
  });

  it('show the prank gangs their values while they sort, and nobody the others', () => {
    const state = factory('ACTION', isEdited);
    const sent = state.toyFactoryDatasets![0].items;
    received(state).toyFactoryDatasets![0].items.forEach((item, i) => {
      expect(item.realValue).toBe(isToyFactoryWildcard(item) ? sent[i].realValue : '');
    });
  });

  it('stay blank before the box is played', () => {
    const items = received(factory('TOPIC_SELECT', isEdited)).toyFactoryDatasets![0].items;
    expect(items.every((item) => item.realValue === '')).toBe(true);
  });

  it('show the big screen the value of each opened box only', () => {
    const state = factory('REVEAL_JUDGE', isEdited);
    const slots = received(state).round.toyFactory!.revealSlots!;
    slots.forEach((slot, i) => {
      expect(slot.realValue).toBe(i < 3 ? state.toyFactoryDatasets![0].items[i].realValue : '');
    });
  });
});
