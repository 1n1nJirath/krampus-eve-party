import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Game3SaboteurSortBoard } from '../components/Game3SaboteurSortBoard';
import { DEFAULT_TOY_FACTORY_DATASETS } from '../data/initialData';
import { isToyFactoryWildcard, ToyFactoryTimerStage } from '../logic/toyFactoryLogic';

const items = DEFAULT_TOY_FACTORY_DATASETS[0].items;

function renderBoard(timerStage: ToyFactoryTimerStage): string {
  return renderToStaticMarkup(
    <Game3SaboteurSortBoard
      items={items}
      timerStage={timerStage}
      hasSubmitted={false}
      isPending={false}
      storageKey="test"
      onSubmit={() => undefined}
    />
  );
}

describe('Game 3 sort board on the prank teams’ phones', () => {
  it('shows what the holding team sees: names without values, wildcards as a value without a name', () => {
    const html = renderBoard('RUNNING');
    const wildcards = items.filter((it) => isToyFactoryWildcard(it));
    expect(wildcards.length).toBeGreaterThan(0);
    for (const it of items) {
      const isWildcard = isToyFactoryWildcard(it);
      expect(html.includes(`>${it.label}<`)).toBe(!isWildcard);
      expect(html.includes(it.realValue)).toBe(isWildcard);
    }
  });

  it('lists nothing until the sorting clock starts', () => {
    const html = renderBoard('NOT_STARTED');
    for (const it of items) {
      expect(html.includes(it.label)).toBe(false);
    }
  });
});
