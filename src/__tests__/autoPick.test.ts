import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE } from '../data/initialData';
import { AUTO_PICK_MS, finishAutoPick, startAutoPick, TIME_UP_SHOW_MS } from '../logic/autoPick';
import { enterGame4AutoMinigame } from '../logic/game4';
import { initPollMineGame, startPollMineQuestion } from '../logic/pollMine';
import { sanitizeGameState } from '../logic/sanitizeState';
import { applyPlayerAction } from '../logic/syncLogic';
import type { KrampusGameState, LastManStandingState, TeamId, ToyFactoryState } from '../types/game';

const CHOICES = [...'ABCDEFGHIJKL'].map((key, i) => ({ key, label: `ข้อ ${key}`, rank: i + 1 }));
const NOW = 100_000;

function makeDoors(mode: 'instant' | 'after_all' = 'instant'): KrampusGameState {
  const base = structuredClone(INITIAL_GAME_STATE);
  base.round.doorRevealMode = mode;
  return startPollMineQuestion(initPollMineGame(base), 1, CHOICES, 25, 1000);
}

function makeToys(): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  Object.assign(state.round, { gameStage: 'QUIXORT', status: 'ACTIVE' });
  state.round.toyFactory = {
    roundIndex: 1,
    pairings: [{ sortingTeamId: 'team2', holdingTeamId: 'team1' }],
    usedDatasetIds: [],
    phase: 'TOPIC_SELECT',
  } as unknown as ToyFactoryState;
  return sanitizeGameState(state);
}

function makeFloor(activeMinigame: LastManStandingState['activeMinigame'], floor: TeamId[]): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.round.gameStage = 'TRIVIA_MURDER';
  state.round.lastMan = { activeMinigame } as LastManStandingState;
  const ready = sanitizeGameState(state);
  for (const tid of floor) ready.round.lastMan!.teamStates[tid].inKillingFloor = true;
  return enterGame4AutoMinigame(ready, 1000);
}

describe('Krampus chooses when time is up', () => {
  it('waits for the time-up smash and his page before the door opens, and then opens the door he named', () => {
    for (const mode of ['instant', 'after_all'] as const) {
      const state = makeDoors(mode);
      const waiting = sanitizeGameState(startAutoPick(state, NOW)!);
      const door = waiting.round.autoPick!.picks.team1;
      expect(waiting.round.autoPick).toEqual({
        kind: 'DOOR',
        fine: 300,
        picks: { team1: door },
        showAt: NOW + TIME_UP_SHOW_MS,
        applyAt: NOW + TIME_UP_SHOW_MS + AUTO_PICK_MS,
      });
      expect(waiting.round.pollMineTurnPhase).toBe('PICKING');
      expect(waiting.round.snakeDraftPicks ?? []).toEqual([]);
      expect(waiting.teams.team1).toEqual(sanitizeGameState(state).teams.team1);
      expect(startAutoPick(waiting, NOW + 50)).toBe(waiting);

      // Too late to choose oneself
      const late = applyPlayerAction(
        waiting,
        { type: 'POLL_MINE_PICK', teamId: 'team1', payload: { doorKey: 'A' }, clientTimestamp: 1, actionId: 'x' },
        NOW + 100
      );
      expect(late.nextState.round.snakeDraftPicks ?? []).toEqual([]);

      const done = finishAutoPick(waiting, NOW + 6000);
      expect(done.round.autoPick).toBeUndefined();
      expect(done.round.snakeDraftPicks!.map((p) => p.doorKey)).toEqual([door]);
      expect(finishAutoPick(done, NOW + 7000)).toBe(done);
      if (mode === 'instant') {
        expect(done.round.pollMineLastTurnOutcome).toMatchObject({ doorKey: door, isTimeout: true });
      } else {
        // The next gang's clock starts only now
        expect(done.round.timerEndAt).toBeGreaterThan(NOW + 6000);
      }
    }
  });

  it('opens the present he named', () => {
    const waiting = startAutoPick(makeToys(), NOW)!;
    const box = waiting.round.autoPick!.picks.team2;
    expect(waiting.round.toyFactory!.phase).toBe('TOPIC_SELECT');
    const done = finishAutoPick(waiting, NOW + 6000);
    expect(done.round.toyFactory).toMatchObject({ phase: 'TOPIC_REVEAL', categoryBoxIndex: Number(box) });
    expect(done.round.status).toBe('ACTIVE');
  });

  it('hands out cups and ropes only to the gangs that took none, and leaves the result to the GM', () => {
    const wine = makeFloor('POISONED_WINE', ['team1', 'team2']);
    wine.round.lastMan!.poisonedChalices = [3];
    wine.round.lastMan!.chalicePicks = { team1: 2 };
    const waiting = startAutoPick(wine, NOW)!;
    expect(waiting.round.autoPick).toMatchObject({ kind: 'CUP', picks: { team2: '3' } });
    const done = finishAutoPick(waiting, NOW + 6000);
    expect(done.round.status).toBe('LOCKED');
    expect(done.round.lastMan).toMatchObject({ phase: 'PART1_MINIGAME', chalicePicks: { team1: 2, team2: 3 } });

    const ropes = finishAutoPick(startAutoPick(makeFloor('AMIDAKUJI', ['team1', 'team3']), NOW)!, NOW + 6000);
    const { team1, team3 } = ropes.round.lastMan!.amidakuji!.lanePicks;
    expect(team1).toBeGreaterThan(0);
    expect(team3).toBeGreaterThan(0);
    expect(team1).not.toBe(team3);
  });

  it('tells his choice first and then goes on to the result when the GM ends the game early', () => {
    const waiting = startAutoPick(makeFloor('POISONED_WINE', ['team1', 'team2']), NOW, true)!;
    expect(waiting.round.autoPick!.showAt).toBe(NOW);
    expect(finishAutoPick(waiting, NOW + 3000).round.lastMan!.phase).toBe('PART1_MINIGAME_REVEAL');
  });

  it('chooses nothing where everybody has chosen, or where nothing is chosen for a gang', () => {
    const wine = makeFloor('POISONED_WINE', ['team1']);
    wine.round.lastMan!.chalicePicks = { team1: 1 };
    expect(startAutoPick(wine, NOW)).toBeNull();
    expect(startAutoPick(makeFloor('SPLIT_OR_STEAL', ['team1', 'team2']), NOW)).toBeNull();
    expect(startAutoPick(structuredClone(INITIAL_GAME_STATE), NOW)).toBeNull();
  });
});
