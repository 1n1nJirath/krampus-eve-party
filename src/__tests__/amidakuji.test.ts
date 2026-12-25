import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import {
  AMIDAKUJI_LANES,
  AMIDAKUJI_MIN_TURNS,
  AMIDAKUJI_ROWS,
  AMIDAKUJI_SPECTATOR_COLS,
  AMIDAKUJI_TRICKS,
  canPlaceAmidakujiRung,
  AMIDAKUJI_MIN_SETBACKS,
  AMIDAKUJI_SETBACK,
  countAmidakujiTurns,
  generateAmidakujiState,
  getAmidakujiEnds,
  getLongestSetback,
  packAmidakuji,
  traceAmidakujiPath,
  unpackAmidakuji,
} from '../logic/amidakuji';
import { enterGame4AutoMinigame, resolveGame4Minigame } from '../logic/game4';
import { applyPlayerAction, getCanonicalRoundId } from '../logic/syncLogic';
import type { TeamId } from '../types/game';

describe('Krampus Amidakuji Pure Logic', () => {
  it('hangs bridges and chains, crosses ropes, digs six pairs of holes that touch none of them, and shuffles 8 ends', () => {
    const { rungs, holes, outcomes } = generateAmidakujiState();
    for (const [kind, count] of Object.entries(AMIDAKUJI_TRICKS)) {
      expect(rungs.filter((r) => r.kind === kind)).toHaveLength(count);
    }
    expect(rungs.filter((r) => !r.kind).length).toBeGreaterThanOrEqual(28);
    // A crossing never reaches into a place kept for the gangs
    for (const { row } of rungs.filter((r) => r.kind === 'CROSS')) {
      for (const col of AMIDAKUJI_SPECTATOR_COLS) expect(Math.abs(row - col)).toBeGreaterThan(1);
    }
    for (const pair of [0, 1, 2, 3, 4, 5]) {
      const [a, b] = holes.filter((h) => h.pair === pair);
      expect(Math.abs(a.lane - b.lane)).toBeGreaterThanOrEqual(2);
    }
    for (const hole of holes) {
      const touches = rungs.some((r) => {
        const [low, high] = getAmidakujiEnds(r);
        return r.row === hole.row && low <= hole.lane && hole.lane <= high;
      });
      expect(touches).toBe(false);
    }
    expect(outcomes).toHaveLength(AMIDAKUJI_LANES);
    expect(outcomes.filter((o) => o === 'EXECUTE')).toHaveLength(4);
    expect(outcomes.filter((o) => o === 'SAFE_150')).toHaveLength(3);
    expect(outcomes.filter((o) => o === 'JACKPOT_300')).toHaveLength(1);
    for (let lane = 1; lane <= AMIDAKUJI_LANES; lane++) {
      expect(
        countAmidakujiTurns(traceAmidakujiPath(lane, rungs, outcomes, holes))
      ).toBeGreaterThanOrEqual(AMIDAKUJI_MIN_TURNS);
    }
  });

  it('throws three ropes or more a long way back, and still brings each to its end', () => {
    for (let i = 0; i < 10; i++) {
      const { rungs, holes, outcomes } = generateAmidakujiState();
      const paths = Array.from({ length: AMIDAKUJI_LANES }, (_, lane) =>
        traceAmidakujiPath(lane + 1, rungs, outcomes, holes)
      );
      expect(paths.filter((path) => getLongestSetback(path) >= AMIDAKUJI_SETBACK).length)
        .toBeGreaterThanOrEqual(AMIDAKUJI_MIN_SETBACKS);
      for (const { waypoints } of paths) expect(waypoints.at(-1)!.row).toBe(AMIDAKUJI_ROWS);
    }
  });

  it('arrives whole after it was packed to be sent', () => {
    const board = { ...generateAmidakujiState(), lanePicks: {}, teamRungs: {} };
    expect(unpackAmidakuji(JSON.parse(JSON.stringify(packAmidakuji(board))))).toEqual(board);
    expect(unpackAmidakuji(board)).toEqual(board);
  });

  it('crosses a chain to its other end and leaves the ropes in between alone', () => {
    const chain = { row: 3, gap: 1, kind: 'CHAIN' as const };
    const { outcomes } = generateAmidakujiState();
    const endOf = (lane: number) => traceAmidakujiPath(lane, [chain], outcomes).endLane;
    expect([1, 2, 3, 4, 5].map(endOf)).toEqual([1, 4, 3, 2, 5]);
    for (const gap of [0, 1, 2, 3]) expect(canPlaceAmidakujiRung([chain], 3, gap)).toBe(false);
    expect(canPlaceAmidakujiRung([chain], 3, 4)).toBe(true);
    const long = { row: 3, gap: 1, kind: 'LONG_CHAIN' as const };
    const longEndOf = (lane: number) => traceAmidakujiPath(lane, [long], outcomes).endLane;
    expect([1, 2, 3, 4, 5, 6].map(longEndOf)).toEqual([1, 5, 3, 4, 2, 6]);
    // No chain past the last rope
    expect(canPlaceAmidakujiRung([], 3, AMIDAKUJI_LANES - 2, [], 'CHAIN')).toBe(false);
    expect(canPlaceAmidakujiRung([], 3, AMIDAKUJI_LANES - 3, [], 'LONG_CHAIN')).toBe(false);
  });

  it('takes two crossing ropes to each other’s side, with nothing hanging on them there', () => {
    const cross = { row: 5, gap: 2, kind: 'CROSS' as const };
    const { outcomes } = generateAmidakujiState();
    const endOf = (lane: number) => traceAmidakujiPath(lane, [cross], outcomes).endLane;
    expect([2, 3, 4, 5].map(endOf)).toEqual([2, 4, 3, 5]);
    for (const row of [4, 5, 6]) {
      expect(canPlaceAmidakujiRung([cross], row, 2)).toBe(false);
      expect(canPlaceAmidakujiRung([cross], row, 4)).toBe(true);
    }
    expect(canPlaceAmidakujiRung([cross], 7, 2)).toBe(true);
    expect(canPlaceAmidakujiRung([], 5, 2, [{ pair: 0, row: 6, lane: 3 }], 'CROSS')).toBe(false);
  });

  it('enforces non-adjacent horizontal rung rule on the same row', () => {
    const existing = [{ row: 1, gap: 2 }];
    expect(canPlaceAmidakujiRung(existing, 1, 2)).toBe(false); // same gap
    expect(canPlaceAmidakujiRung(existing, 1, 1)).toBe(false); // adjacent left
    expect(canPlaceAmidakujiRung(existing, 1, 3)).toBe(false); // adjacent right
    expect(canPlaceAmidakujiRung(existing, 1, 0)).toBe(true);  // non-adjacent
    expect(canPlaceAmidakujiRung(existing, 1, 4)).toBe(true);  // non-adjacent
    expect(canPlaceAmidakujiRung(existing, 2, 2)).toBe(true);  // different row
    expect(canPlaceAmidakujiRung(existing, -1, 0)).toBe(false);
    expect(canPlaceAmidakujiRung(existing, 0, AMIDAKUJI_LANES - 1)).toBe(false);
  });

  it('guarantees a deterministic 1-to-1 bijection across all lanes', () => {
    for (let board = 0; board < 60; board++) {
      const { rungs, holes, outcomes } = generateAmidakujiState();
      const endLanes = new Set<number>();
      for (let lane = 1; lane <= AMIDAKUJI_LANES; lane++) {
        endLanes.add(traceAmidakujiPath(lane, rungs, outcomes, holes).endLane);
      }
      expect(endLanes.size).toBe(AMIDAKUJI_LANES);
    }
  });

  it('falls into a hole, climbs out of the other one of its colour and runs on', () => {
    const holes = [
      { pair: 0, row: 3, lane: 2 },
      { pair: 0, row: 5, lane: 6 },
    ];
    const outcomes = generateAmidakujiState().outcomes;
    const path = traceAmidakujiPath(2, [{ row: 8, gap: 4 }], outcomes, holes);
    expect(path.waypoints).toEqual([
      { row: -1, lane: 2 },
      { row: 3, lane: 2 },
      { row: 5, lane: 6, isJump: true },
      { row: 8, lane: 6 },
      { row: 8, lane: 5 },
      { row: AMIDAKUJI_ROWS, lane: 5 },
    ]);
    // The way back works too, and goes backwards on the board
    expect(traceAmidakujiPath(6, [], outcomes, holes).endLane).toBe(2);
    expect(canPlaceAmidakujiRung([], 3, 1, holes)).toBe(false);
    expect(canPlaceAmidakujiRung([], 3, 2, holes)).toBe(true);
  });

  it('gives a rope to one gang only, whoever asks first', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TRIVIA_MURDER';
    state.round.lastMan = { ...createInitialLastManState(state.teams), activeMinigame: 'AMIDAKUJI' };
    for (const tid of ['team1', 'team2', 'team3'] as const) {
      state.round.lastMan.teamStates[tid].inKillingFloor = true;
    }
    let now = enterGame4AutoMinigame(state, 1000);
    const pick = (teamId: TeamId, lane: number, force = false) => {
      const result = applyPlayerAction(
        now,
        {
          type: 'LMS_MINIGAME_ACTION',
          teamId,
          payload: { subType: 'AMIDAKUJI_PICK_LANE', lane, force },
          clientTimestamp: 5000,
          actionId: `${teamId}-${lane}-${force}`,
          roundId: getCanonicalRoundId(now),
        },
        5000
      );
      now = result.nextState;
      return result.reason ?? result.status;
    };
    expect(pick('team1', 4)).toBe('APPLIED');
    expect(pick('team2', 4)).toBe('ROPE_TAKEN');
    expect(pick('team2', 4, true)).toBe('ROPE_TAKEN');
    expect(now.round.lastMan!.amidakuji!.lanePicks).toEqual({ team1: 4 });
    // Whoever moves on leaves the old rope to the others
    expect(pick('team1', 6)).toBe('APPLIED');
    expect(pick('team2', 4)).toBe('APPLIED');
    // Krampus never puts a gang that did not choose on a rope that is taken
    for (let i = 0; i < 20; i++) {
      const { lanePicks } = resolveGame4Minigame(now, 100_000).round.lastMan!.amidakuji!;
      expect(lanePicks).toMatchObject({ team1: 6, team2: 4 });
      expect(new Set(Object.values(lanePicks)).size).toBe(3);
    }
  });

  it('supports POISONED_WINE poison confirmation, KF chalice pick, and timeout lock', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TRIVIA_MURDER';
    state.round.status = 'ACTIVE';
    state.round.isTimerRunning = true;
    state.round.timerStartedAt = 1000;
    state.round.timerEndAt = 20000;
    state.round.lastMan = createInitialLastManState(state.teams);
    state.round.lastMan.phase = 'PART1_MINIGAME';
    state.round.lastMan.activeMinigame = 'POISONED_WINE';
    state.round.lastMan.teamStates.team1.inKillingFloor = true;
    state.round.lastMan.teamStates.team2.inKillingFloor = false;

    const poisonRes = applyPlayerAction(
      state,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team2',
        payload: { subType: 'POISON_SET', chalices: [3], confirm: true },
        clientTimestamp: 5000,
        actionId: 'pw-1',
        roundId: getCanonicalRoundId(state),
      },
      5000
    );
    expect(poisonRes.status).toBe('APPLIED');
    expect(poisonRes.nextState.round.lastMan!.poisonedChalices).toEqual([3]);
    expect(poisonRes.nextState.round.lastMan!.poisonConfirmedTeams?.team2).toBe(true);

    const pickRes = applyPlayerAction(
      poisonRes.nextState,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'CHALICE_PICK', chalice: 2 },
        clientTimestamp: 6000,
        actionId: 'pw-2',
        roundId: getCanonicalRoundId(poisonRes.nextState),
      },
      6000
    );
    expect(pickRes.status).toBe('APPLIED');
    expect(pickRes.nextState.round.lastMan!.chalicePicks.team1).toBe(2);

    const expiredRes = applyPlayerAction(
      pickRes.nextState,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId: 'team1',
        payload: { subType: 'CHALICE_PICK', chalice: 4 },
        clientTimestamp: 20500,
        actionId: 'pw-3',
        roundId: getCanonicalRoundId(pickRes.nextState),
      },
      20500
    );
    expect(expiredRes.status).toBe('REJECTED');
    expect(expiredRes.reason).toBe('ROUND_TIMER_EXPIRED');
  });
});
