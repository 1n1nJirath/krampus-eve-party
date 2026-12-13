import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import {
  AMIDAKUJI_LANES,
  canPlaceAmidakujiRung,
  generateAmidakujiState,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import { applyPlayerAction, getCanonicalRoundId } from '../logic/syncLogic';

describe('Krampus Amidakuji Pure Logic', () => {
  it('generates 15-18 valid non-adjacent rungs across 8 columns and 6 shuffled outcomes', () => {
    const { rungs, outcomes } = generateAmidakujiState();
    expect(rungs.length).toBeGreaterThanOrEqual(15);
    expect(rungs.length).toBeLessThanOrEqual(18);
    expect(outcomes).toHaveLength(6);
    expect(outcomes.filter((o) => o === 'EXECUTE')).toHaveLength(3);
    expect(outcomes.filter((o) => o === 'SAFE_150')).toHaveLength(2);
    expect(outcomes.filter((o) => o === 'JACKPOT_300')).toHaveLength(1);
    // Every lane 1..6 must make >= 3 turns (waypoints >= 8)
    for (let lane = 1; lane <= AMIDAKUJI_LANES; lane++) {
      expect(traceAmidakujiPath(lane, rungs, outcomes).waypoints.length).toBeGreaterThanOrEqual(8);
    }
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
    expect(canPlaceAmidakujiRung(existing, 0, 5)).toBe(false);
  });

  it('guarantees a deterministic 1-to-1 bijection across all 6 lanes', () => {
    const { rungs, outcomes } = generateAmidakujiState();
    const endLanes = new Set<number>();
    for (let lane = 1; lane <= AMIDAKUJI_LANES; lane++) {
      const res = traceAmidakujiPath(lane, rungs, outcomes);
      endLanes.add(res.endLane);
      expect(res.waypoints.length).toBeGreaterThanOrEqual(2);
    }
    expect(endLanes.size).toBe(AMIDAKUJI_LANES);
  });

  it('supports POISONED_WINE 1-2 poison confirmation, KF chalice pick, and timeout lock', () => {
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
        payload: { subType: 'POISON_SET', chalices: [1, 3], confirm: true },
        clientTimestamp: 5000,
        actionId: 'pw-1',
        roundId: getCanonicalRoundId(state),
      },
      5000
    );
    expect(poisonRes.status).toBe('APPLIED');
    expect(poisonRes.nextState.round.lastMan!.poisonedChalices).toEqual([1, 3]);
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
