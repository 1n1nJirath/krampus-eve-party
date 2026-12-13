import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AMIDAKUJI_GAPS,
  AMIDAKUJI_KRAMPUS_COLS,
  AMIDAKUJI_LANES,
  AMIDAKUJI_SPECTATOR_COLS,
  canPlaceAmidakujiRung,
  generateAmidakujiState,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import { getTeamRecord, sanitizeGameState } from '../logic/sanitizeState';
import { applyPlayerAction, rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { INITIAL_GAME_STATE, TEAM_ORDER } from '../data/initialData';
import { DeathDiceRitualStage } from '../components/DeathDiceRitualStage';
import { KrampusGameState } from '../types/game';

describe('4-Layer Live-Event Crash-Immunity & Game 4 UX Overhaul', () => {
  it('Layer 1: sanitizeGameState repairs stripped/corrupt states with missing team1-team4 maps across all games', () => {
    // Simulate a badly stripped / partial state missing teams, chrono maps, and Game 4 nested maps
    const broken = {
      teams: { team1: { coins: 1500 } },
      round: {
        gameStage: 'TRIVIA_MURDER',
        chronoSubRound: 'CHRONO_SUB2_TRAP',
        chronoPhase: 'GAME2_2_TACTICAL_ALLOCATE',
        chronoTrapsPlaced: undefined,
        chronoQuotas: undefined,
        lastMan: {
          phase: 'PART2_QUESTION',
          teamStates: { team1: { hearts: 2 } },
          amidakuji: { rungs: undefined, outcomes: undefined, lanePicks: undefined, teamRungs: undefined },
          part2StartSteps: undefined,
          chalicePicks: undefined,
          teamDiceRolls: undefined,
        },
      },
    } as unknown as Partial<KrampusGameState>;

    const clean = sanitizeGameState(broken);

    for (const tid of TEAM_ORDER) {
      expect(clean.teams[tid]).toBeDefined();
      expect(clean.teams[tid].id).toBe(tid);
      expect(clean.round.chronoQuotas?.[tid]).toBe(0);
      expect(clean.round.chronoShields?.[tid]).toBe(0);
      expect(clean.round.lastMan?.teamStates[tid]).toBeDefined();
      expect(typeof clean.round.lastMan?.teamStates[tid].hearts).toBe('number');
      expect(typeof clean.round.lastMan?.teamStates[tid].step).toBe('number');
      expect(clean.round.lastMan?.part2StartSteps?.[tid]).toBe(0);
    }

    expect(clean.round.lastMan?.amidakuji?.lanePicks).toEqual({});
    expect(clean.round.lastMan?.amidakuji?.teamRungs).toEqual({});
    expect(clean.round.lastMan?.chalicePicks).toEqual({});
    expect(clean.round.lastMan?.teamDiceRolls).toEqual({});
    expect(getTeamRecord(undefined, 'team2', 99)).toBe(99);

    // Rehydration through STATE_SYNC preserves safety and stays < 3 KB
    const compact = stripStaticDataForSync(clean);
    const syncBytes = new TextEncoder().encode(JSON.stringify(compact)).length;
    expect(syncBytes).toBeLessThan(3072);
    const rehydrated = rehydrateStateFromLocal(compact);
    for (const tid of TEAM_ORDER) {
      expect(rehydrated.round.lastMan?.teamStates[tid]).toBeDefined();
    }
  });

  it('Amidakuji 10-column redesign guarantees 15 initial open + slots across [1, 4, 7] and strict 1-to-1 bijection', () => {
    for (let trial = 0; trial < 20; trial++) {
      const board = generateAmidakujiState();

      // Zero Krampus bridges in spectator columns [1, 4, 7]
      for (const rung of board.rungs) {
        expect(AMIDAKUJI_KRAMPUS_COLS).toContain(rung.row);
        expect(AMIDAKUJI_SPECTATOR_COLS).not.toContain(rung.row);
      }

      // Count open slots across dedicated spectator columns [1, 4, 7] x 5 gaps = exactly 15
      let openCount = 0;
      for (const col of AMIDAKUJI_SPECTATOR_COLS) {
        for (let gap = 0; gap < AMIDAKUJI_GAPS; gap++) {
          if (canPlaceAmidakujiRung(board.rungs, col, gap)) {
            openCount++;
          }
        }
      }
      expect(openCount).toBe(15);

      // After 1 spectator places a bridge at (col=4, gap=2), at least 12 diverse slots remain open
      const withOneSpectator = [...board.rungs, { row: 4, gap: 2, placedBy: 'team2' as const }];
      let remainingOpen = 0;
      for (const col of AMIDAKUJI_SPECTATOR_COLS) {
        for (let gap = 0; gap < AMIDAKUJI_GAPS; gap++) {
          if (canPlaceAmidakujiRung(withOneSpectator, col, gap)) {
            remainingOpen++;
          }
        }
      }
      expect(remainingOpen).toBeGreaterThanOrEqual(12);

      // Strict 1-to-1 bijection across all 6 lanes
      const endLanes = new Set<number>();
      for (let lane = 1; lane <= AMIDAKUJI_LANES; lane++) {
        const traced = traceAmidakujiPath(lane, withOneSpectator, board.outcomes);
        endLanes.add(traced.endLane);
      }
      expect(endLanes.size).toBe(AMIDAKUJI_LANES);
    }
  });

  it('Death Dice hides player rolled pip values on /display while active and shows sealed badge', () => {
    const clean = sanitizeGameState({
      ...INITIAL_GAME_STATE,
      round: {
        ...INITIAL_GAME_STATE.round,
        gameStage: 'TRIVIA_MURDER',
        lastMan: {
          ...sanitizeGameState({ round: { gameStage: 'TRIVIA_MURDER' } }).round.lastMan!,
          phase: 'PART1_MINIGAME',
          activeMinigame: 'DEATH_DICE',
          krampusRolled: false,
          teamDiceRolls: { team1: 6 },
          teamStates: {
            team1: { hearts: 3, isGhost: false, inKillingFloor: true, mirrorShield: false, activeCurse: null, jetpacks: 0, step: 0 },
            team2: { hearts: 3, isGhost: false, inKillingFloor: false, mirrorShield: false, activeCurse: null, jetpacks: 0, step: 0 },
            team3: { hearts: 3, isGhost: false, inKillingFloor: false, mirrorShield: false, activeCurse: null, jetpacks: 0, step: 0 },
            team4: { hearts: 3, isGhost: false, inKillingFloor: false, mirrorShield: false, activeCurse: null, jetpacks: 0, step: 0 },
          },
        },
      },
    });

    const html = renderToStaticMarkup(
      React.createElement(DeathDiceRitualStage, {
        lms: clean.round.lastMan!,
        teams: clean.teams,
        activeTeams: TEAM_ORDER,
        getTeamLabel: (t) => `Team ${t.number}`,
      })
    );

    expect(html).toContain('🔒 ทอยแล้ว!');
    expect(html).not.toContain('เปิดแต้ม: 6');
    expect(html).not.toContain('animate-bounce');
  });

  it('REGISTER_TEAM always bypasses stale roundId & timer locks and returns explicit INVALID_TEAM_TOKEN on mismatch', () => {
    const state = sanitizeGameState({
      ...INITIAL_GAME_STATE,
      teamSessionTokens: {
        team1: 'TOK111',
        team2: 'TOK222',
        team3: 'TOK333',
        team4: 'TOK444',
      },
      round: {
        ...INITIAL_GAME_STATE.round,
        id: 'live-round-99',
        status: 'IDLE',
        isTimerRunning: false,
      },
    });

    // Valid token + completely stale roundId + timer stopped -> MUST SUCCEED
    const okRes = applyPlayerAction(
      state,
      {
        type: 'REGISTER_TEAM',
        teamId: 'team1',
        payload: { name: 'ทีมหิมะเดือด', icon: '🔥' },
        clientTimestamp: 1000,
        actionId: 'act-reg-1',
        roundId: 'stale-old-round-1',
        teamToken: 'TOK111',
      },
      1005
    );
    expect(okRes.status).toBe('APPLIED');
    expect(okRes.nextState.teams.team1.name).toBe('ทีมหิมะเดือด');
    expect(okRes.nextState.teams.team1.isRegistered).toBe(true);

    // Mismatched token -> explicit INVALID_TEAM_TOKEN rejection
    const badRes = applyPlayerAction(
      state,
      {
        type: 'REGISTER_TEAM',
        teamId: 'team1',
        payload: { name: 'แฮกเกอร์' },
        clientTimestamp: 1010,
        actionId: 'act-reg-2',
        roundId: 'stale-old-round-1',
        teamToken: 'WRONG9',
      },
      1015
    );
    expect(badRes.status).toBe('REJECTED');
    expect(badRes.reason).toBe('INVALID_TEAM_TOKEN');
  });
});
