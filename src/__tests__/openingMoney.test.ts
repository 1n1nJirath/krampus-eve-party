import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, TEAM_ORDER } from '../data/initialData';
import { getShownMoney, startElfAuction } from '../logic/elfAuction';
import { withTodaysStart } from '../logic/newGame';
import { getMcCue } from '../logic/mcCues';
import { advanceOpeningMoney, setOpeningCount } from '../logic/openingMoney';
import { initPollMineGame } from '../logic/pollMine';
import { sanitizeGameState } from '../logic/sanitizeState';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState } from '../types/game';

const coins = (state: KrampusGameState) => TEAM_ORDER.map((tid) => state.teams[tid].coins);

/** The auction is over: gang 1 has 150 left, gang 2 has 80, gang 3 has 200 and gang 4 nothing. */
function sold(): KrampusGameState {
  const state = startElfAuction(structuredClone(INITIAL_GAME_STATE));
  Object.assign(state.round, { gameStage: 'WORLD_MAP', introStep: 'AUCTION' });
  const elves = ['AI', 'OMSIN', 'RAIN', 'TO'] as const;
  [150, 220, 100, 300].forEach((price, i) => {
    const tid = TEAM_ORDER[i];
    state.teams[tid].elf = elves[i];
    state.teams[tid].coins += 300 - price;
    state.elfAuction!.sales[elves[i]] = { teamId: tid, price, how: 'BID' };
  });
  state.elfAuction!.phase = 'DONE';
  return state;
}

/** Everything announced: gang 1 has 3 in red or green and 4 bare heads, gang 2 has 5 and 12. */
function announced(): KrampusGameState {
  let state = advanceOpeningMoney(advanceOpeningMoney(sold(), 1), 2);
  state = setOpeningCount(setOpeningCount(state, 'team1', 3), 'team2', 5);
  state = advanceOpeningMoney(advanceOpeningMoney(state, 3), 4);
  state = setOpeningCount(setOpeningCount(state, 'team1', 4), 'team2', 12);
  return advanceOpeningMoney(advanceOpeningMoney(state, 5), 6);
}

describe('the money page after the auction', () => {
  it('shows what is left and the starting money without paying them twice', () => {
    const state = advanceOpeningMoney(sold(), 1);
    expect(state.elfAuction?.opening?.step).toBe('START');
    expect(coins(state)).toEqual([2150, 2080, 2200, 2000]);
    expect(getShownMoney(state, 'team1')).toBe(2150);
  });

  it('waits for the auction to end', () => {
    const state = sold();
    state.elfAuction!.phase = 'SOLD';
    expect(advanceOpeningMoney(state, 1)).toBe(state);
  });

  it('pays 50 for red or green only once the Host goes on', () => {
    let state = advanceOpeningMoney(advanceOpeningMoney(sold(), 1), 2);
    state = setOpeningCount(setOpeningCount(state, 'team1', 3), 'team3', -2);
    expect(coins(state)).toEqual([2150, 2080, 2200, 2000]);
    state = advanceOpeningMoney(state, 3);
    expect(coins(state)).toEqual([2300, 2080, 2200, 2000]);
    // The count is closed now
    expect(setOpeningCount(state, 'team1', 9)).toBe(state);
  });

  it('takes 50 per bare head, then gives 150 to the gangs of the three lone campers', () => {
    const state = announced();
    expect(state.elfAuction?.opening?.lone).toEqual({
      team1: ['แสตมป์'],
      team3: ['หมิง'],
      team4: ['โตโต้'],
    });
    expect(coins(state)).toEqual([2250, 1730, 2350, 2150]);
    expect(advanceOpeningMoney(state, 7)).toBe(state);
  });

  it('follows a lone camper to another gang', () => {
    let state = sold();
    state.teams.team1.members = state.teams.team1.members!.filter((m) => m.name !== 'แสตมป์');
    state.teams.team2.members = [
      ...state.teams.team2.members!,
      { id: 'x', name: 'แสตมป์', dept: 'Biozoo', year: '1' },
    ];
    for (let i = 1; i <= 6; i += 1) state = advanceOpeningMoney(state, i);
    expect(coins(state)).toEqual([2150, 2230, 2350, 2150]);
  });

  it('keeps the money when game 1 starts, and takes it back with a new auction', () => {
    const state = announced();
    expect(coins(initPollMineGame(state))).toEqual(coins(state));
    expect(coins(startElfAuction(state))).toEqual([2000, 2000, 2000, 2000]);
  });

  it('starts every gang at 2,000 in a room saved by an older version', () => {
    const old = structuredClone(INITIAL_GAME_STATE);
    old.round = { ...old.round, gameStage: 'LOBBY' };
    for (const team of Object.values(old.teams)) team.coins = 1000;
    expect(coins(withTodaysStart(old))).toEqual([2000, 2000, 2000, 2000]);
  });

  it('reaches the other screens, even where Firebase drops what is empty', () => {
    const state = advanceOpeningMoney(sold(), 1);
    expect(rehydrateStateFromLocal(stripStaticDataForSync(state)).elfAuction?.opening).toEqual(
      state.elfAuction!.opening
    );
    const { step } = state.elfAuction!.opening!;
    const bare = { ...state, elfAuction: { ...state.elfAuction!, opening: { step } } };
    expect(sanitizeGameState(bare as unknown as KrampusGameState).elfAuction?.opening).toEqual(
      state.elfAuction!.opening
    );
  });

  it('tells the MC the counts and the names', () => {
    let state = advanceOpeningMoney(advanceOpeningMoney(sold(), 1), 2);
    state = setOpeningCount(state, 'team2', 5);
    expect(getMcCue(state).stress!.join(' ')).toContain('นับได้ 5 คน');
    expect(getMcCue(announced()).stress!.join(' ')).toContain('หมิง');
  });
});
