import { describe, expect, it } from 'vitest';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import {
  AMIDAKUJI_BLOW_REROUTES,
  AMIDAKUJI_LANES,
  AMIDAKUJI_SPECTATOR_COLS,
  generateAmidakujiState,
  knockAmidakuji,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import { enterGame4AutoMinigame } from '../logic/game4';
import {
  LADDER_BLOW_WARNING_MS,
  LADDER_PRANKS,
  LADDER_PRANK_MS,
  applyLadderBlow,
  getLadderBlowAt,
} from '../logic/ladderPranks';
import { sanitizeGameState } from '../logic/sanitizeState';

const T0 = 1_000_000;
const start = () => {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.round.gameStage = 'TRIVIA_MURDER';
  state.round.lastMan = { ...createInitialLastManState(state.teams), activeMinigame: 'AMIDAKUJI' };
  state.round.lastMan.teamStates.team1.inKillingFloor = true;
  return enterGame4AutoMinigame(state, T0).round;
};

describe('Krampus hits the ghost ladder', () => {
  it('moves a few pieces, sends most ropes elsewhere, and leaves the gangs their places', () => {
    for (let i = 0; i < 25; i++) {
      const board = generateAmidakujiState();
      const rungs = knockAmidakuji(board);
      expect(rungs).toHaveLength(board.rungs.length);
      const stayed = rungs.filter((r) => board.rungs.includes(r)).length;
      expect(board.rungs.length - stayed).toBe(9);
      const endOf = (lane: number, on: typeof rungs) =>
        traceAmidakujiPath(lane, on, board.outcomes, board.holes).endLane;
      const lanes = Array.from({ length: AMIDAKUJI_LANES }, (_, k) => k + 1);
      expect(new Set(lanes.map((lane) => endOf(lane, rungs))).size).toBe(AMIDAKUJI_LANES);
      expect(lanes.filter((lane) => endOf(lane, rungs) !== endOf(lane, board.rungs)).length)
        .toBeGreaterThanOrEqual(AMIDAKUJI_BLOW_REROUTES);
      for (const { row, kind } of rungs) {
        for (const col of AMIDAKUJI_SPECTATOR_COLS) {
          expect(Math.abs(row - col)).toBeGreaterThan(kind === 'CROSS' ? 1 : 0);
        }
      }
    }
  });

  it('does it with 60 and 30 seconds left, never after the ropes are locked', () => {
    const round = start();
    expect(getLadderBlowAt(round)).toBe(T0 + 30_000);
    expect(applyLadderBlow(round, T0 + 29_000)).toBe(false);
    expect(applyLadderBlow(round, T0 + 30_050)).toBe(true);
    expect(round.lastMan!.amidakuji!.lastBlow).toBe(60);
    expect(getLadderBlowAt(round)).toBe(T0 + 60_000);
    expect(applyLadderBlow(round, T0 + 60_050)).toBe(true);
    expect(getLadderBlowAt(round)).toBeNull();
  });

  it('hits once when the clock was cut short past both moments, and waits while it stands still', () => {
    const round = start();
    round.timerEndAt = T0 + 25_000;
    expect(applyLadderBlow(round, T0)).toBe(true);
    expect(getLadderBlowAt(round)).toBeNull();

    const locked = start();
    locked.timerEndAt = T0 + 12_000;
    expect(applyLadderBlow(locked, T0)).toBe(false);

    const paused = start();
    paused.isTimerRunning = false;
    expect(getLadderBlowAt(paused)).toBeNull();
  });

  it('remembers the last blow after a reload', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round = start();
    applyLadderBlow(state.round, T0 + 30_050);
    expect(sanitizeGameState(state).round.lastMan!.amidakuji!.lastBlow).toBe(60);
  });

  it('moves the crown to where a skull was, and leaves the other ends alone', () => {
    const round = start();
    const before = round.lastMan!.amidakuji!.outcomes;
    applyLadderBlow(round, T0 + 30_050);
    const after = round.lastMan!.amidakuji!.outcomes;
    const changed = before.flatMap((outcome, i) => (outcome === after[i] ? [] : [`${outcome} ${after[i]}`]));
    expect(changed.sort()).toEqual(['EXECUTE JACKPOT_300', 'JACKPOT_300 EXECUTE']);
  });

  it('never pranks while he really lifts his mallet, and hides nothing right after a blow', () => {
    const spans = LADDER_PRANKS.map(({ secondsLeft, prank }) => ({
      prank,
      from: secondsLeft * 1000,
      to: secondsLeft * 1000 - LADDER_PRANK_MS[prank],
    }));
    for (const blow of [60_000, 30_000]) {
      for (const { from, to } of spans) {
        expect(to >= blow + LADDER_BLOW_WARNING_MS || from <= blow - 3000).toBe(true);
      }
    }
    // He owns up as soon as a trick with words or the mallet is over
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
