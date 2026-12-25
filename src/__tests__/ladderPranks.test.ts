import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import {
  AMIDAKUJI_BLOW_REROUTES,
  AMIDAKUJI_LANES,
  dragHole,
  generateAmidakujiState,
  getAmidakujiEnds,
  knockAmidakuji,
  swapEnds,
  swapRopes,
  traceAmidakujiPath,
  traceRope,
} from '../logic/amidakuji';
import { AMIDAKUJI_LANE_LOCK_SECONDS, enterGame4AutoMinigame } from '../logic/game4';
import {
  LADDER_MOVES,
  LADDER_MOVE_MS,
  LADDER_PRANKS,
  LADDER_PRANK_MS,
  LADDER_WARNING_MS,
  applyLadderMove,
  getNextLadderMove,
} from '../logic/ladderPranks';
import { sanitizeGameState } from '../logic/sanitizeState';

const T0 = 1_000_000;
const LANES = Array.from({ length: AMIDAKUJI_LANES }, (_, k) => k + 1);
const start = () => {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.round.gameStage = 'TRIVIA_MURDER';
  state.round.lastMan = { ...createInitialLastManState(state.teams), activeMinigame: 'AMIDAKUJI' };
  state.round.lastMan.teamStates.team1.inKillingFloor = true;
  return enterGame4AutoMinigame(state, T0).round;
};
/** On about one board in a thousand no hole can go anywhere, so these boards are always the same. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
/** ms after which `seconds` are left on the clock. */
const at = (seconds: number) => T0 + (90 - seconds) * 1000;

describe('Krampus changes the ghost ladder', () => {
  it('hits it: a few pieces move, and most ropes lead elsewhere', () => {
    for (let i = 0; i < 25; i++) {
      const board = generateAmidakujiState();
      const rungs = knockAmidakuji(board);
      expect(rungs).toHaveLength(board.rungs.length);
      const stayed = rungs.filter((r) => board.rungs.includes(r)).length;
      expect(board.rungs.length - stayed).toBe(9);
      const endOf = (lane: number, on: typeof rungs) =>
        traceAmidakujiPath(lane, on, board.outcomes, board.holes).endLane;
      expect(new Set(LANES.map((lane) => endOf(lane, rungs))).size).toBe(AMIDAKUJI_LANES);
      expect(LANES.filter((lane) => endOf(lane, rungs) !== endOf(lane, board.rungs)).length)
        .toBeGreaterThanOrEqual(AMIDAKUJI_BLOW_REROUTES);
    }
  });

  it('drags one hole to a free place, and some ropes lead elsewhere', () => {
    const rng = seeded(7);
    for (let i = 0; i < 25; i++) {
      const board = generateAmidakujiState(rng);
      const holes = dragHole(board, rng);
      const moved = holes.filter((h) => !board.holes.includes(h));
      expect(moved).toHaveLength(1);
      expect(
        board.rungs.some((r) => {
          const [low, high] = getAmidakujiEnds(r);
          return r.row === moved[0].row && low <= moved[0].lane && moved[0].lane <= high;
        })
      ).toBe(false);
      const ends = (on: typeof holes) =>
        LANES.map((lane) => traceAmidakujiPath(lane, board.rungs, board.outcomes, on).endLane);
      expect(new Set(ends(holes)).size).toBe(AMIDAKUJI_LANES);
      expect(ends(holes)).not.toEqual(ends(board.holes));
    }
  });

  it('swaps two ropes: a gang keeps its number, but runs to another end', () => {
    for (let i = 0; i < 25; i++) {
      const board = { ...generateAmidakujiState(), lanePicks: { team1: 3 } };
      const starts = swapRopes(board);
      const changed = LANES.filter((lane) => starts[lane - 1] !== lane);
      expect(changed).toHaveLength(2);
      expect(changed).toContain(3);
      expect([...starts].sort()).toEqual(LANES);
      const after = traceRope(3, { ...board, starts });
      expect(after.startLane).toBe(3);
      expect(after.outcome).not.toBe(traceRope(3, board).outcome);
    }
  });

  it('swaps two different ends', () => {
    const { outcomes } = generateAmidakujiState();
    const after = swapEnds(outcomes);
    expect(after.filter((outcome, i) => outcome !== outcomes[i])).toHaveLength(2);
    expect([...after].sort()).toEqual([...outcomes].sort());
  });

  it('makes every move at its time, and none after the ropes are locked', () => {
    const round = start();
    for (const { secondsLeft, move } of LADDER_MOVES) {
      expect(getNextLadderMove(round)).toEqual({ secondsLeft, move, atMs: at(secondsLeft) });
      expect(applyLadderMove(round, at(secondsLeft) - 50)).toBe(false);
      expect(applyLadderMove(round, at(secondsLeft) + 50)).toBe(true);
      expect(round.lastMan!.amidakuji!.lastMove).toBe(secondsLeft);
      // The gangs can still run to another rope once they have seen it
      expect(secondsLeft - LADDER_MOVE_MS[move] / 1000).toBeGreaterThan(AMIDAKUJI_LANE_LOCK_SECONDS);
    }
    expect(getNextLadderMove(round)).toBeNull();
  });

  it('makes only the last move a clock was cut short past, and waits while it stands still', () => {
    const round = start();
    round.timerEndAt = T0 + 25_000;
    expect(applyLadderMove(round, T0)).toBe(true);
    expect(round.lastMan!.amidakuji!.lastMove).toBe(30);
    expect(getNextLadderMove(round)?.secondsLeft).toBe(20);

    const locked = start();
    locked.timerEndAt = T0 + 4_000;
    expect(applyLadderMove(locked, T0)).toBe(false);

    const paused = start();
    paused.isTimerRunning = false;
    expect(getNextLadderMove(paused)).toBeNull();
  });

  it('remembers the last move and the swapped ropes after a reload', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round = start();
    applyLadderMove(state.round, at(67) + 50);
    const { lastMove, starts } = state.round.lastMan!.amidakuji!;
    expect(starts).not.toEqual(LANES);
    expect(sanitizeGameState(state).round.lastMan!.amidakuji).toMatchObject({ lastMove, starts });
  });

  it('moves the crown to where a skull was, and leaves the other ends alone', () => {
    const round = start();
    const before = round.lastMan!.amidakuji!.outcomes;
    applyLadderMove(round, at(60) + 50);
    const after = round.lastMan!.amidakuji!.outcomes;
    const changed = before.flatMap((outcome, i) => (outcome === after[i] ? [] : [`${outcome} ${after[i]}`]));
    expect(changed.sort()).toEqual(['EXECUTE JACKPOT_300', 'JACKPOT_300 EXECUTE']);
  });

  it('pranks only while nothing changes, and owns up to his lies', () => {
    const spans = LADDER_PRANKS.map(({ secondsLeft, prank }) => ({
      prank,
      from: secondsLeft * 1000,
      to: secondsLeft * 1000 - LADDER_PRANK_MS[prank],
    }));
    // Nothing hides or moves the ropes while he warns and changes them, except a wave
    for (const { secondsLeft, move } of LADDER_MOVES) {
      const begins = secondsLeft * 1000 + LADDER_WARNING_MS[move];
      const ends = secondsLeft * 1000 - LADDER_MOVE_MS[move];
      const during = spans.filter(
        ({ prank, from, to }) => prank !== 'wave' && from > ends && to < begins
      );
      expect({ secondsLeft, during }).toEqual({ secondsLeft, during: [] });
    }
    for (const { to } of spans.filter(({ prank }) => prank === 'lies' || prank === 'feint')) {
      expect(spans.some(({ prank, from }) => prank === 'tease' && from === to)).toBe(true);
    }
    // The same one never overlaps itself, but for the smoke from both sides
    for (const a of spans) {
      for (const b of spans) {
        if (a !== b && a.prank === b.prank && a.prank !== 'smoke') {
          expect(a.to >= b.from || b.to >= a.from).toBe(true);
        }
      }
    }
  });
});
