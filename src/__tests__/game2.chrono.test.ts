import { describe, expect, it } from 'vitest';
import {
  getGame2SubRoundPhases,
  resolveCurrentGame2Phase,
} from '../logic/game2Phases';
import {
  computeChronoRankings,
  createRoundFromPreset,
  DEFAULT_PRESETS,
  getChronoNetTraps,
  getChronoSliderStep,
  INITIAL_GAME_STATE,
  scoreChronoTeam,
} from '../data/initialData';
import {
  applyBrutalPreTacticalEvent,
  applyChronoClaimToState,
  applyChronoTrapsToState,
  applyChronoWheelSpinToState,
  buildChronoKillFeedData,
  calculateOfflineChronoScores,
  calculateSingleChronoChairDelta,
  CHRONO_BRUTAL_EVENTS,
  CHRONO_GACHA_EFFECTS,
  CHRONO_WHEEL_WEDGES,
  cleanupGameSpecificResources,
  computeChronoSliderBounds,
  drawUnusedBrutalEvent,
  formatChronoHandicapText,
  formatChronoRevealAnswer,
  formatChronoValue,
  getDeterministicLockedParity,
  getEligibleBrutalEvents,
  isBrutalEventEligible,
  resolveChronoTacticalPhase,
  selectWeightedGachaEffect,
  settleChronoWheelSpinToState,
  snapAndValidateChronoYear,
  unlockChronoWheelTeamToState,
} from '../logic/chronoLogic';
import {
  applyOfflineChairRewardsToState,
  computeFinaleSharedRanking,
  computeSharedTeamsRanking,
  finishMainGameToLobby,
  scoreGame23ChairAssignment,
  toggleTeamOnChair,
} from '../logic/adminFlowLogic';
import { applyPlayerAction, stripStaticDataForSync } from '../logic/syncLogic';
import { KrampusGameState } from '../types/game';

function makeChronoState(): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.round.gameStage = 'TIMEJINX';
  state.round.status = 'ACTIVE';
  state.round.targetYear = 2005;
  state.round.yearMin = 2012;
  state.round.yearMax = 2021;
  state.round.yearPenaltyPerDiff = 100;
  state.round.yearFastestBonus = 0;
  state.round.chronoQuotas = { team1: 3, team2: 2, team3: 1, team4: 0 };
  state.round.timerStartedAt = 1000;
  return state;
}

describe('Suite 3: Game 2 — THE CHRONO CRUSH (12-Wedge Wheel + 11 Gacha Effects + 8 Brutal Events + Kill Feed)', () => {
  it('computeChronoRankings gives richer teams higher trap quotas (3 / 2 / 1 / 0) and getChronoSliderStep handles 1/2/3+ traps', () => {
    const state = makeChronoState();
    state.teams.team3.coins = 2000;
    state.teams.team1.coins = 1500;
    state.teams.team4.coins = 1200;
    state.teams.team2.coins = 500;

    const { ordered, quotas } = computeChronoRankings(state.teams);
    expect(ordered).toEqual(['team3', 'team1', 'team4', 'team2']);
    expect(quotas).toEqual({ team3: 3, team1: 2, team4: 1, team2: 0 });

    expect(getChronoSliderStep(0)).toBe(1);
    expect(getChronoSliderStep(1)).toBe(2);  // 1 trap = Strict locked EVEN or ODD parity (step = 2)
    expect(getChronoSliderStep(2)).toBe(5);  // 2 traps = 5-yr step (divisible by 5)
    expect(getChronoSliderStep(3)).toBe(10); // 3+ traps = 10-yr step (divisible by 10)
  });

  it('enforces Deterministic Parity Lock (EVEN | ODD) for 1 trap, 5-year/10-year multiples for 2/3+ traps, and PLAYER_ACTION validation', () => {
    const state = makeChronoState();
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state.round.chronoPhase = 'YEAR_GUESS';
    state.round.presetId = 'tj-4'; // roundIndex = 4
    state.round.yearMin = 1995;
    state.round.yearMax = 2015; // raw midpoint = 2005 (ODD)

    // Deterministic parity per (roundIndex=4, teamId):
    // team1 (4+1=5 -> ODD), team2 (4+2=6 -> EVEN), team3 (4+3=7 -> ODD), team4 (4+4=8 -> EVEN)
    expect(getDeterministicLockedParity(state.round, 'team1')).toBe('ODD');
    expect(getDeterministicLockedParity(state.round, 'team2')).toBe('EVEN');
    expect(getDeterministicLockedParity(state.round, 'team3')).toBe('ODD');
    expect(getDeterministicLockedParity(state.round, 'team4')).toBe('EVEN');

    // Next round (tj-5 -> roundIndex=5) flips parities deterministically
    expect(getDeterministicLockedParity('tj-5', 'team1')).toBe('EVEN');
    expect(getDeterministicLockedParity('tj-5', 'team2')).toBe('ODD');

    // Case A: team2 hit by 1 trap -> locked to EVEN years only, step = 2
    // Since raw midpoint 2005 is ODD, defaultYear MUST snap to an EVEN year (2004 or 2006)
    state.round.chronoTrapsPlaced = { team1: { team2: 1, team3: 2, team4: 3 } };
    state.round.chronoShields = { team1: 0, team2: 0, team3: 0, team4: 0 };

    const boundsTeam2 = computeChronoSliderBounds(state.round, 'team2');
    expect(boundsTeam2.lockedParity).toBe('EVEN');
    expect(boundsTeam2.step).toBe(2);
    expect(boundsTeam2.sliderMin).toBe(1996);
    expect(boundsTeam2.sliderMax).toBe(2014);
    expect(boundsTeam2.defaultYear % 2).toBe(0); // snapped away from 2005 (ODD) to an EVEN year

    // Validation for team2 (1 trap, EVEN, step=2):
    expect(snapAndValidateChronoYear(state.round, 'team2', 2004).isValid).toBe(true);
    expect(snapAndValidateChronoYear(state.round, 'team2', 2005).isValid).toBe(false); // ODD rejected!

    // Case B: team3 hit by 2 traps -> step = 5 (multiples of 5: 1995, 2000, 2005, 2010, 2015)
    const boundsTeam3 = computeChronoSliderBounds(state.round, 'team3');
    expect(boundsTeam3.lockedParity).toBeNull();
    expect(boundsTeam3.step).toBe(5);
    expect(boundsTeam3.sliderMin).toBe(1995);
    expect(boundsTeam3.sliderMax).toBe(2015);
    expect(boundsTeam3.defaultYear % 5).toBe(0);

    expect(snapAndValidateChronoYear(state.round, 'team3', 2000).isValid).toBe(true);
    expect(snapAndValidateChronoYear(state.round, 'team3', 2005).isValid).toBe(true);
    expect(snapAndValidateChronoYear(state.round, 'team3', 2003).isValid).toBe(false); // not divisible by 5!

    // Case C: team4 hit by 3 traps -> step = 10 (multiples of 10: 2000, 2010)
    const boundsTeam4 = computeChronoSliderBounds(state.round, 'team4');
    expect(boundsTeam4.lockedParity).toBeNull();
    expect(boundsTeam4.step).toBe(10);
    expect(boundsTeam4.sliderMin).toBe(2000);
    expect(boundsTeam4.sliderMax).toBe(2010);
    expect(boundsTeam4.defaultYear % 10).toBe(0);

    expect(snapAndValidateChronoYear(state.round, 'team4', 2000).isValid).toBe(true);
    expect(snapAndValidateChronoYear(state.round, 'team4', 2010).isValid).toBe(true);
    expect(snapAndValidateChronoYear(state.round, 'team4', 2005).isValid).toBe(false); // not divisible by 10!

    // Server-side PLAYER_ACTION validation on /admin rejects tampered wrong-parity or wrong-step submissions
    const tamperedOddOnEvenTeam = applyPlayerAction(
      state,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team2',
        payload: { value: 2005 }, // team2 has 1 trap and is locked EVEN!
      },
      3000
    );
    expect(tamperedOddOnEvenTeam.status).toBe('REJECTED');
    expect(tamperedOddOnEvenTeam.reason).toBe('INVALID_TRAPPED_YEAR_PARITY_OR_STEP');
    expect(tamperedOddOnEvenTeam.nextState.submissions.team2).toBeUndefined();

    const validEvenOnEvenTeam = applyPlayerAction(
      state,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team2',
        payload: { value: 2006 },
      },
      3100
    );
    expect(validEvenOnEvenTeam.status).toBe('APPLIED');
    expect(validEvenOnEvenTeam.nextState.submissions.team2?.value).toBe(2006);

    const tamperedStepOn2TrapTeam = applyPlayerAction(
      state,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team3',
        payload: { value: 2003 }, // not divisible by 5!
      },
      3200
    );
    expect(tamperedStepOn2TrapTeam.status).toBe('REJECTED');
    expect(tamperedStepOn2TrapTeam.reason).toBe('INVALID_TRAPPED_YEAR_PARITY_OR_STEP');

    const validStepOn2TrapTeam = applyPlayerAction(
      state,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team3',
        payload: { value: 2005 }, // divisible by 5!
      },
      3300
    );
    expect(validStepOn2TrapTeam.status).toBe('APPLIED');
    expect(validStepOn2TrapTeam.nextState.submissions.team3?.value).toBe(2005);

    const tamperedStepOn3TrapTeam = applyPlayerAction(
      state,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team4',
        payload: { value: 2005 }, // team4 has 3 traps -> must be divisible by 10!
      },
      3400
    );
    expect(tamperedStepOn3TrapTeam.status).toBe('REJECTED');
    expect(tamperedStepOn3TrapTeam.reason).toBe('INVALID_TRAPPED_YEAR_PARITY_OR_STEP');

    const validStepOn3TrapTeam = applyPlayerAction(
      state,
      {
        type: 'SUBMIT_ANSWER',
        teamId: 'team4',
        payload: { value: 2010 }, // divisible by 10!
      },
      3500
    );
    expect(validStepOn3TrapTeam.status).toBe('APPLIED');
    expect(validStepOn3TrapTeam.nextState.submissions.team4?.value).toBe(2010);
  });

  it('applyChronoTrapsToState rejects exceeding quota and ignores self-traps', () => {
    const state = makeChronoState();
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state.round.chronoPhase = 'TRAP_PLACEMENT';

    expect(applyChronoTrapsToState(state, 'team1', { team2: 2, team3: 2 }, 2000)).toBe(false);

    expect(
      applyChronoTrapsToState(state, 'team1', { team1: 2, team2: 2, team3: 1 }, 2000)
    ).toBe(true);
    expect(state.round.chronoTrapsPlaced?.team1).toEqual({ team2: 2, team3: 1 });

    // Empty-Inventory "Pray Button" (0 traps & 0 shields): team4 can lock in { traps: {}, shields: 0 }
    state.round.chronoQuotas = { team1: 3, team2: 2, team3: 1, team4: 0 };
    state.round.chronoShieldInventory = { team1: 1, team2: 1, team3: 1, team4: 0 };
    expect(applyChronoTrapsToState(state, 'team4', {}, 2100, false, 0)).toBe(true);
    expect(state.submissions.team4?.locked).toBe(true);
  });

  it('applyChronoClaimToState enforces first-come-first-served year lock', () => {
    const state = makeChronoState();
    state.round.chronoSubRound = 'CHRONO_SUB3_FAST_FINGER';

    expect(applyChronoClaimToState(state, 'team1', 2015, 2000)).toBe(true);
    expect(state.round.chronoFastFingerClaims?.['2015']).toBe('team1');
    expect(applyChronoClaimToState(state, 'team2', 2015, 2100)).toBe(false);
    expect(applyChronoClaimToState(state, 'team2', 2025, 2200)).toBe(false);
  });

  it('scoreChronoTeam applies +600 / up to 5 off (+300) / then -100 per yr (max 400, 500 in 2.2) and x2 when trapped', () => {
    const state = makeChronoState();
    state.round.chronoSubRound = 'CHRONO_SUB1_CLASSIC';
    state.round.targetYear = 2005;

    expect(scoreChronoTeam(state.round, 'team1', 2005, 10).delta).toBe(600);
    expect(scoreChronoTeam(state.round, 'team1', 2004, 10).delta).toBe(300);
    expect(scoreChronoTeam(state.round, 'team1', 2000, 10).delta).toBe(300);
    expect(scoreChronoTeam(state.round, 'team1', 1999, 10).delta).toBe(-100);
    expect(scoreChronoTeam(state.round, 'team1', 1994, 25).delta).toBe(-400);
    expect(scoreChronoTeam(state.round, 'team1', 1980, 25).delta).toBe(-400);

    // Sub 2 Trap Breaker x2
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    expect(scoreChronoTeam(state.round, 'team1', 1980, 25).delta).toBe(-500);
    state.round.chronoTrapsPlaced = { team2: { team1: 1 } };
    expect(scoreChronoTeam(state.round, 'team1', 2005, 5).delta).toBe(1200);
    expect(scoreChronoTeam(state.round, 'team1', 2006, 5).delta).toBe(600);
    expect(scoreChronoTeam(state.round, 'team1', 2008, 5).delta).toBe(300);
  });

  it('defines 12 exact wheel wedges and 10 weighted dramatic Gacha effects summing to 100% with Host override & non-repeating filter', () => {
    expect(CHRONO_WHEEL_WEDGES).toHaveLength(12);
    expect(CHRONO_WHEEL_WEDGES[0]).toMatchObject({ traps: 0, shields: 0, label: '0 / 0', weight: 5 });
    expect(CHRONO_WHEEL_WEDGES[10]).toMatchObject({ traps: 9, shields: 2, label: '💣9 🛡️2', weight: 4 });
    expect(CHRONO_WHEEL_WEDGES[11]).toMatchObject({ traps: 8, shields: 4, label: '💣8 🛡️4', weight: 3 });
    const wheelWeightSum = CHRONO_WHEEL_WEDGES.reduce((sum, w) => sum + (w.weight ?? 0), 0);
    expect(wheelWeightSum).toBe(100);

    expect(CHRONO_GACHA_EFFECTS).toHaveLength(9);
    expect(CHRONO_GACHA_EFFECTS.some((e) => (e.id as string) === 'DROP_AND_REPLACE')).toBe(false);
    const totalWeight = CHRONO_GACHA_EFFECTS.reduce((sum, e) => sum + e.weight, 0);
    expect(totalWeight).toBe(100);

    // Deterministic weighted rolls across [0, 1) (9 effects, 0..100)
    expect(selectWeightedGachaEffect(0.01)).toBe('FALSE_STOP_BOUNCE'); // 0..20
    expect(selectWeightedGachaEffect(0.25)).toBe('ARROW_TROLL');       // 20..36
    expect(selectWeightedGachaEffect(0.40)).toBe('BOUNCE');            // 36..49
    expect(selectWeightedGachaEffect(0.55)).toBe('SLIDE');             // 49..62
    expect(selectWeightedGachaEffect(0.65)).toBe('TEASE');             // 62..72
    expect(selectWeightedGachaEffect(0.75)).toBe('GLITCH');            // 72..80
    expect(selectWeightedGachaEffect(0.83)).toBe('FAKE_OUT');          // 80..88
    expect(selectWeightedGachaEffect(0.90)).toBe('ARROW_CHASE');       // 88..94
    expect(selectWeightedGachaEffect(0.96)).toBe('WEDGE_EXPAND');      // 94..100

    // Non-repeating filter avoids already-used animations
    expect(selectWeightedGachaEffect(0.01, 'AUTO', ['FALSE_STOP_BOUNCE'])).not.toBe(
      'FALSE_STOP_BOUNCE'
    );

    // Host Forced-Effect Override overrides RNG roll
    expect(selectWeightedGachaEffect(0.01, 'ARROW_TROLL')).toBe('ARROW_TROLL');
    expect(selectWeightedGachaEffect(0.15, 'WEDGE_EXPAND')).toBe('WEDGE_EXPAND');
    expect(selectWeightedGachaEffect(0.01, 'AUTO')).toBe('FALSE_STOP_BOUNCE');
  });

  it('enforces Anti-Spoiler SPINNING -> SETTLED inventory commit timing and multi-source trigger', () => {
    const state = makeChronoState();
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state.round.chronoPhase = 'SPIN_WHEEL';
    state.round.chronoSpinOrder = ['team1', 'team2', 'team3', 'team4'];
    state.round.chronoSpinIndex = 0;
    state.round.chronoQuotas = { team1: 0, team2: 0, team3: 0, team4: 0 };
    state.round.chronoShieldInventory = { team1: 0, team2: 0, team3: 0, team4: 0 };
    state.round.chronoForcedGachaEffect = 'WEDGE_EXPAND';

    // Out-of-turn team cannot spin via non-admin
    expect(
      applyChronoWheelSpinToState(state, 'team2', 2000, { forcedWedgeIndex: 11 }).ok
    ).toBe(false);

    // Demo Modal Gate: when isDemoOpen === true, spinning is blocked across all sources
    state.round.isDemoOpen = true;
    expect(
      applyChronoWheelSpinToState(state, 'team1', 2000, { forcedWedgeIndex: 11, force: true }).ok
    ).toBe(false);
    state.round.isDemoOpen = false;

    // Phase 1: Team 1 starts spinning with deferSettle=true (Anti-Spoiler SPINNING state)
    const spinStart = applyPlayerAction(
      state,
      {
        type: 'SPIN_WHEEL',
        teamId: 'team1',
        payload: { forcedWedgeIndex: 11, deferSettle: true },
      },
      2000
    );
    expect(spinStart.status).toBe('APPLIED');
    const spinningState = spinStart.nextState;
    expect(spinningState.round.chronoSpinStatus).toBe('SPINNING');
    expect(spinningState.round.chronoLastSpin?.status).toBe('SPINNING');
    expect(spinningState.round.chronoLastSpin?.gachaEffect).toBe('WEDGE_EXPAND');
    // Inventory & spun wedge MUST NOT be committed while SPINNING!
    expect(spinningState.round.chronoQuotas?.team1).toBe(0);
    expect(spinningState.round.chronoShieldInventory?.team1).toBe(0);
    expect(spinningState.round.chronoSpunWedges?.team1).toBeUndefined();
    expect(spinningState.round.chronoSpinIndex).toBe(0);

    // Phase 2: Wheel animation finishes on /display -> SETTLE_WHEEL_SPIN commits inventory
    const settledRes = applyPlayerAction(
      spinningState,
      {
        type: 'SETTLE_WHEEL_SPIN',
        teamId: 'team1',
        payload: { fromDisplay: true },
      },
      6800
    );
    expect(settledRes.status).toBe('APPLIED');
    const settledState = settledRes.nextState;
    expect(settledState.round.chronoSpinStatus).toBe('SETTLED');
    expect(settledState.round.chronoLastSpin?.status).toBe('SETTLED');
    expect(settledState.round.chronoQuotas?.team1).toBe(8);
    expect(settledState.round.chronoShieldInventory?.team1).toBe(4);
    expect(settledState.round.chronoSpunWedges?.team1).toBe(11);
    expect(settledState.round.chronoSpinIndex).toBe(1);

    // Direct /display Spacebar trigger for team2 works even if teamSessionTokens are enabled
    settledState.teamSessionTokens = {
      team1: 'TOK111',
      team2: 'TOK222',
      team3: 'TOK333',
      team4: 'TOK444',
    };
    const displaySpin = applyPlayerAction(
      settledState,
      {
        type: 'SPIN_WHEEL',
        teamId: 'team2',
        payload: { fromDisplay: true, force: true, deferSettle: true, forcedWedgeIndex: 10 },
      },
      7500
    );
    expect(displaySpin.status).toBe('APPLIED');
    expect(displaySpin.nextState.round.chronoSpinStatus).toBe('SPINNING');
    expect(displaySpin.nextState.round.chronoQuotas?.team2).toBe(0);
    expect(settleChronoWheelSpinToState(displaySpin.nextState)).toBe(true);
    expect(displaySpin.nextState.round.chronoQuotas?.team2).toBe(9);
    expect(displaySpin.nextState.round.chronoShieldInventory?.team2).toBe(2);
  });

  it('enforces Smart Eligibility Filter so dead events are excluded before drawing', () => {
    const state = makeChronoState();
    // All teams have 1 trap and 1 shield (total = 2, identical across all 4 teams)
    state.round.chronoQuotas = { team1: 1, team2: 1, team3: 1, team4: 1 };
    state.round.chronoShieldInventory = { team1: 1, team2: 1, team3: 1, team4: 1 };

    // Ineligible events when everyone has 1 trap & 1 shield:
    expect(isBrutalEventEligible(state, 'HOARDER_TAX')).toBe(false);            // no team > 8 items
    expect(isBrutalEventEligible(state, 'MANDATORY_MAYHEM')).toBe(false);       // no team >= 3 traps
    expect(isBrutalEventEligible(state, 'MIRROR_CURSE')).toBe(false);           // no team > 2 traps
    expect(isBrutalEventEligible(state, 'SHIELD_SHATTER')).toBe(false);         // no team > 1 shield
    expect(isBrutalEventEligible(state, 'KRAMPUS_REDISTRIBUTION')).toBe(false); // diff = 0 < 5
    expect(isBrutalEventEligible(state, 'TRAP_SWAP')).toBe(false);              // all trap counts equal

    // Eligible events: RICHEST_TARGET (rank #1 has 1 shield) & DOUBLE_BLOOD (traps >= 1 exist)
    expect(isBrutalEventEligible(state, 'RICHEST_TARGET')).toBe(true);
    expect(isBrutalEventEligible(state, 'DOUBLE_BLOOD')).toBe(true);

    const eligibleList = getEligibleBrutalEvents(state, []).map((e) => e.id);
    expect(eligibleList).toEqual(['RICHEST_TARGET', 'DOUBLE_BLOOD']);
    expect(drawUnusedBrutalEvent([], 0.0, state)).toBe('RICHEST_TARGET');
    expect(drawUnusedBrutalEvent(['RICHEST_TARGET'], 0.0, state)).toBe('DOUBLE_BLOOD');
  });

  it('evaluates all 8 Brutal Events, fallback shield confiscation, tie-breakers, True Trap reflection, and showTacticalReveal skip flow', () => {
    expect(CHRONO_BRUTAL_EVENTS).toHaveLength(8);
    // Ensure friendly Thai copy has no raw math comparison symbols (>=, <=, >, <)
    for (const ev of CHRONO_BRUTAL_EVENTS) {
      expect(ev.ruleSummary).not.toMatch(/[><]=?/);
    }

    // 1. HOARDER_TAX with fallback shield confiscation when traps < 2
    const s1 = makeChronoState();
    // team1 has 1 trap + 8 shields = 9 items (>8) -> loses 1 trap and 1 shield!
    s1.round.chronoQuotas = { team1: 1, team2: 4, team3: 2, team4: 1 };
    s1.round.chronoShieldInventory = { team1: 8, team2: 4, team3: 1, team4: 1 };
    applyBrutalPreTacticalEvent(s1, 'HOARDER_TAX');
    expect(s1.round.chronoQuotas.team1).toBe(0);
    expect(s1.round.chronoShieldInventory.team1).toBe(7);
    expect(s1.round.chronoQuotas.team2).toBe(4); // total 8 is not > 8

    // 6. KRAMPUS_REDISTRIBUTION with Holy Coins tie-breaker (richest gives, poorest receives)
    const s6 = makeChronoState();
    // team1 and team2 are tied at 10 items (8 traps + 2 shields), but team2 has more coins (2500 vs 1500) -> team2 gives!
    // team3 and team4 are tied at 2 items (1 trap + 1 shield), but team4 has fewer coins (400 vs 900) -> team4 receives!
    s6.teams.team1.coins = 1500;
    s6.teams.team2.coins = 2500;
    s6.teams.team3.coins = 900;
    s6.teams.team4.coins = 400;
    s6.round.chronoQuotas = { team1: 8, team2: 8, team3: 1, team4: 1 };
    s6.round.chronoShieldInventory = { team1: 2, team2: 2, team3: 1, team4: 1 };
    applyBrutalPreTacticalEvent(s6, 'KRAMPUS_REDISTRIBUTION');
    expect(s6.round.chronoQuotas.team2).toBe(6); // richest donor lost 2 traps
    expect(s6.round.chronoQuotas.team1).toBe(8); // untouched
    expect(s6.round.chronoQuotas.team4).toBe(3); // poorest recipient gained 2 traps
    expect(s6.round.chronoQuotas.team3).toBe(1); // untouched

    // 8. TRAP_SWAP with Holy Coins tie-breaker (richest swaps from highest, poorest swaps from lowest)
    const s8 = makeChronoState();
    // team1 & team2 tied at 9 traps (team2 richer: 3000 vs 1200) -> team2 selected
    // team3 & team4 tied at 1 trap (team3 poorer: 200 vs 800) -> team3 selected
    s8.teams.team1.coins = 1200;
    s8.teams.team2.coins = 3000;
    s8.teams.team3.coins = 200;
    s8.teams.team4.coins = 800;
    s8.round.chronoQuotas = { team1: 9, team2: 9, team3: 1, team4: 1 };
    s8.round.chronoShieldInventory = { team1: 2, team2: 2, team3: 2, team4: 2 };
    applyBrutalPreTacticalEvent(s8, 'TRAP_SWAP');
    expect(s8.round.chronoQuotas.team2).toBe(1);
    expect(s8.round.chronoQuotas.team3).toBe(9);
    expect(s8.round.chronoQuotas.team1).toBe(9);
    expect(s8.round.chronoQuotas.team4).toBe(1);

    // 2. MANDATORY_MAYHEM: team with >= 3 traps throwing 0 traps loses -300 coins
    const s2 = makeChronoState();
    s2.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    s2.round.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    s2.round.chronoActiveEvent = 'MANDATORY_MAYHEM';
    s2.round.chronoQuotas = { team1: 4, team2: 2, team3: 3, team4: 0 };
    s2.round.chronoShieldInventory = { team1: 2, team2: 2, team3: 2, team4: 2 };
    applyChronoTrapsToState(s2, 'team1', {}, 4000, false, 1);
    applyChronoTrapsToState(s2, 'team3', { team2: 1 }, 4000, false, 0);
    resolveChronoTacticalPhase(s2);
    expect(s2.teams.team1.coins).toBe(1700); // 1000 - 300
    expect(s2.teams.team3.coins).toBe(2000);

    // 3. MIRROR_CURSE: reflected trap is a TRUE TRAP (bypasses sender's shields!)
    const s3 = makeChronoState();
    s3.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    s3.round.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    s3.round.chronoActiveEvent = 'MIRROR_CURSE';
    s3.round.chronoQuotas = { team1: 5, team2: 2, team3: 2, team4: 2 };
    s3.round.chronoShieldInventory = { team1: 4, team2: 1, team3: 0, team4: 0 };
    // team1 throws 3 traps at team2 AND raises 3 shields for themselves
    applyChronoTrapsToState(s3, 'team1', { team2: 3 }, 5000, false, 3);
    applyChronoTrapsToState(s3, 'team2', {}, 5000, false, 1);
    const res3 = resolveChronoTacticalPhase(s3);
    // Even though team1 raised 3 shields, the 1 reflected True Trap bypasses team1's shields!
    expect(s3.round.chronoTrueTraps?.team1).toBe(1);
    expect(getChronoNetTraps(s3.round, 'team1')).toBe(1);
    expect(getChronoNetTraps(s3.round, 'team2')).toBe(1); // 2 remaining traps - 1 shield = 1
    expect(res3.killFeed.some((k) => k.kind === 'EVENT_PENALTY')).toBe(true);
    expect(res3.killFeed.some((k) => k.kind === 'ATTACK')).toBe(true);
    expect(res3.killFeed.some((k) => k.kind === 'DEFENSE')).toBe(true);

    // 4. SHIELD_SHATTER: activating > 1 shield shatters all shields to 0
    const s4 = makeChronoState();
    s4.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    s4.round.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    s4.round.chronoActiveEvent = 'SHIELD_SHATTER';
    s4.round.chronoQuotas = { team1: 3, team2: 0, team3: 0, team4: 0 };
    s4.round.chronoShieldInventory = { team1: 0, team2: 4, team3: 2, team4: 0 };
    applyChronoTrapsToState(s4, 'team1', { team2: 2, team3: 1 }, 6000, false, 0);
    applyChronoTrapsToState(s4, 'team2', {}, 6000, false, 2); // >1 shield -> shatters!
    applyChronoTrapsToState(s4, 'team3', {}, 6000, false, 1); // 1 shield -> blocks 1 trap!
    resolveChronoTacticalPhase(s4);
    expect(getChronoNetTraps(s4.round, 'team2')).toBe(2);
    expect(getChronoNetTraps(s4.round, 'team3')).toBe(0);

    // 5. RICHEST_TARGET: ALL teams tied for #1 in coins cannot activate shields
    const s5 = makeChronoState();
    s5.teams.team1.coins = 2500; // Tied #1
    s5.teams.team2.coins = 2500; // Tied #1
    s5.teams.team3.coins = 1200;
    s5.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    s5.round.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    s5.round.chronoActiveEvent = 'RICHEST_TARGET';
    s5.round.chronoQuotas = { team1: 2, team2: 2, team3: 0, team4: 0 };
    s5.round.chronoShieldInventory = { team1: 5, team2: 4, team3: 2, team4: 0 };
    expect(applyChronoTrapsToState(s5, 'team1', {}, 7000, false, 1)).toBe(false);
    expect(applyChronoTrapsToState(s5, 'team2', {}, 7000, false, 1)).toBe(false);
    expect(applyChronoTrapsToState(s5, 'team3', {}, 7000, false, 1)).toBe(true);

    // Host toggle chronoShowTacticalReveal = false skips GAME2_2_TACTICAL_REVEAL directly to YEAR_GUESS
    s5.round.chronoShowTacticalReveal = false;
    resolveChronoTacticalPhase(s5);
    expect(s5.round.chronoPhase).toBe('YEAR_GUESS');
    expect(s5.round.status).toBe('IDLE');

    // 7. DOUBLE_BLOOD: unblocked traps inflict 2x coin penalty
    const s7 = makeChronoState();
    s7.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    s7.round.chronoActiveEvent = 'DOUBLE_BLOOD';
    s7.round.chronoTrapsPlaced = { team2: { team1: 1 } };
    s7.round.chronoShields = { team1: 0, team2: 0 };
    s7.round.targetYear = 2005;
    expect(scoreChronoTeam(s7.round, 'team1', 1997, 8).delta).toBe(-600); // 3 past the near 5, doubled
    expect(scoreChronoTeam(s7.round, 'team2', 1997, 8).delta).toBe(-300);
  });

  it('enforces Global Resource Rule: Coins ONLY persist across games while Traps, Shields, Doors, and Curses are cleared', () => {
    const state = makeChronoState();
    state.teams.team1.coins = 2400;
    state.teams.team2.coins = 1850;
    state.teams.team1.shields = 1;
    state.teams.team2.toyFactoryCurse = true;
    state.round.chronoQuotas = { team1: 7, team2: 5, team3: 3, team4: 0 };
    state.round.chronoShieldInventory = { team1: 4, team2: 6, team3: 2, team4: 8 };
    state.round.chronoTrapsPlaced = { team2: { team1: 2 } };

    const cleaned = cleanupGameSpecificResources(state);
    expect(cleaned.teams.team1.coins).toBe(2400);
    expect(cleaned.teams.team2.coins).toBe(1850);
    expect(cleaned.teams.team1.shields).toBe(3);
    expect(cleaned.teams.team2.toyFactoryCurse).toBe(false);
    expect(cleaned.round.chronoQuotas).toEqual({});
    expect(cleaned.round.chronoShieldInventory).toEqual({});
    expect(cleaned.round.chronoTrapsPlaced).toEqual({});

    const lobbyState = finishMainGameToLobby(state, 'TIMEJINX', 9000);
    expect(lobbyState.teams.team1.coins).toBe(2400);
    expect(lobbyState.teams.team2.coins).toBe(1850);
    expect(lobbyState.teams.team2.toyFactoryCurse).toBe(false);
    expect(lobbyState.round.chronoQuotas).toEqual({});
    expect(lobbyState.round.chronoShieldInventory).toEqual({});

    // Verify Low-Egress STATE_SYNC payload stays well below 3 KB (< 3072 bytes)
    const stripped = stripStaticDataForSync(state);
    const payloadBytes = new TextEncoder().encode(JSON.stringify(stripped)).length;
    expect(payloadBytes).toBeLessThan(3072);
  });

  it('computeSharedTeamsRanking & computeChronoRankings handle 2-way tie for 1st, 3-way tie for 2nd, and 4-way tie using Standard Competition Ranking', () => {
    const fourWayState = makeChronoState();
    const fourWay = computeSharedTeamsRanking(fourWayState.teams);
    expect(fourWay.map((e) => e.rank)).toEqual([1, 1, 1, 1]);
    expect(fourWay.map((e) => e.rankLabel)).toEqual(['ที่ 1 ร่วม', 'ที่ 1 ร่วม', 'ที่ 1 ร่วม', 'ที่ 1 ร่วม']);
    expect(fourWay.every((e) => e.isNiceLeader && !e.isNaughty)).toBe(true);

    const threeWayState = makeChronoState();
    threeWayState.teams.team1.coins = 1300;
    threeWayState.teams.team2.coins = 1000;
    threeWayState.teams.team3.coins = 1000;
    threeWayState.teams.team4.coins = 1000;
    const threeWay = computeSharedTeamsRanking(threeWayState.teams);
    expect(threeWay.map((e) => e.rank)).toEqual([1, 2, 2, 2]);
    expect(threeWay.map((e) => e.rankLabel)).toEqual(['ที่ 1', 'ที่ 2 ร่วม', 'ที่ 2 ร่วม', 'ที่ 2 ร่วม']);
    expect(threeWay.every((e) => !e.isNaughty)).toBe(true);

    const { quotas } = computeChronoRankings(threeWayState.teams);
    expect(quotas).toEqual({ team1: 3, team2: 2, team3: 2, team4: 2 });

    const twoWayState = makeChronoState();
    twoWayState.teams.team1.coins = 1500;
    twoWayState.teams.team2.coins = 1500;
    twoWayState.teams.team3.coins = 1000;
    twoWayState.teams.team4.coins = 800;
    const twoWay = computeSharedTeamsRanking(twoWayState.teams);
    expect(twoWay.map((e) => e.rank)).toEqual([1, 1, 3, 4]);
    expect(twoWay.map((e) => e.rankLabel)).toEqual(['ที่ 1 ร่วม', 'ที่ 1 ร่วม', 'ที่ 3', 'ที่ 4']);
    expect(twoWay[0].isNiceLeader).toBe(true);
    expect(twoWay[1].isNiceLeader).toBe(true);
    expect(twoWay[2].isNaughty).toBe(false);
    expect(twoWay[3].isNaughty).toBe(true);

    const finaleTwoWay = computeFinaleSharedRanking(twoWayState);
    expect(finaleTwoWay.map((e) => e.ordinalLabel)).toEqual(['1ST ร่วม', '1ST ร่วม', '3RD', '4TH']);
  });

  it('separates pre-shield rawAttacks from post-shield teamSummaries & eventEffects (even on 100% shield block) and stays < 3 KB', () => {
    // 1. 100% Shield Block: team1 throws 2 at team3, team2 throws 3 at team3; team3 raises 5 shields (blocks 100%)
    const s = makeChronoState();
    s.round.presetId = 'tj-4';
    s.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    s.round.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    s.round.chronoQuotas = { team1: 5, team2: 5, team3: 4, team4: 4 };
    s.round.chronoShieldInventory = { team1: 2, team2: 2, team3: 6, team4: 3 };

    applyChronoTrapsToState(s, 'team1', { team3: 2, team4: 1 }, 3000, false, 0);
    applyChronoTrapsToState(s, 'team2', { team3: 3 }, 3100, false, 1);
    applyChronoTrapsToState(s, 'team3', {}, 3200, false, 5); // blocks all 5 incoming traps!
    applyChronoTrapsToState(s, 'team4', {}, 3300, false, 0);

    const res = resolveChronoTacticalPhase(s);

    // rawAttacks MUST preserve exact pre-shield throw counts per (fromTeamId, toTeamId) pair!
    expect(res.rawAttacks).toEqual([
      { fromTeamId: 'team1', toTeamId: 'team3', count: 2 },
      { fromTeamId: 'team1', toTeamId: 'team4', count: 1 },
      { fromTeamId: 'team2', toTeamId: 'team3', count: 3 },
    ]);
    expect(s.round.chronoRawAttacks).toEqual(res.rawAttacks);

    // team3 blocked all 5 incoming traps -> netTrapsReceived === 0, while rawIncomingTraps === 5
    expect(res.teamSummaries.team3).toEqual({
      rawIncomingTraps: 5,
      shieldsActivated: 5,
      effectiveShields: 5,
      netTrapsReceived: 0,
    });
    expect(res.teamSummaries.team4).toEqual({
      rawIncomingTraps: 1,
      shieldsActivated: 0,
      effectiveShields: 0,
      netTrapsReceived: 1,
    });

    // 2. Event Effects: SHATTER, FINE, and REFLECT
    const sShatter = makeChronoState();
    const tj5 = DEFAULT_PRESETS.find((p) => p.id === 'tj-5')!;
    sShatter.round = {
      ...createRoundFromPreset(tj5),
      chronoSubRound: 'CHRONO_SUB2_TRAP',
      chronoPhase: 'GAME2_2_TACTICAL_ALLOCATE',
      chronoActiveEvent: 'SHIELD_SHATTER',
      chronoQuotas: { team1: 4, team2: 4, team3: 4, team4: 4 },
      chronoShieldInventory: { team1: 3, team2: 3, team3: 3, team4: 3 },
      status: 'ACTIVE',
      timerStartedAt: 1000,
    };
    // Full 12-attack all-out war + team2 shatters 2 shields
    applyChronoTrapsToState(sShatter, 'team1', { team2: 2, team3: 1, team4: 1 }, 4000, false, 1);
    applyChronoTrapsToState(sShatter, 'team2', { team1: 1, team3: 1, team4: 1 }, 4100, false, 2); // >1 -> shatters!
    applyChronoTrapsToState(sShatter, 'team3', { team1: 1, team2: 1, team4: 1 }, 4200, false, 1);
    applyChronoTrapsToState(sShatter, 'team4', { team1: 1, team2: 1, team3: 1 }, 4300, false, 1);

    const resWar = resolveChronoTacticalPhase(sShatter);
    expect(resWar.rawAttacks).toHaveLength(12);
    expect(resWar.eventEffects).toEqual([
      expect.objectContaining({ type: 'SHATTER', teamId: 'team2', value: 2 }),
    ]);
    expect(resWar.teamSummaries.team2).toEqual({
      rawIncomingTraps: 4,
      shieldsActivated: 2,
      effectiveShields: 0,
      netTrapsReceived: 4,
    });

    // 3. Verify Low-Egress STATE_SYNC payload stays strictly < 3 KB (< 3072 bytes) even with all 12 rawAttacks!
    const strippedWar = stripStaticDataForSync(sShatter);
    const warBytes = new TextEncoder().encode(JSON.stringify(strippedWar)).length;
    expect(warBytes).toBeLessThan(3072);
  });

  it('Game 2.3 calculateOfflineChronoScores supports unlimited chairs per team, shared chairs, double-award guard, allowReaward, and < 3 KB sync', () => {
    // startYear = 2012..2021 (10 chairs: indices 0..9), correctYear = 2016 (chairIndex 4)
    expect(calculateSingleChronoChairDelta(2016, 2016)).toMatchObject({ diff: 0, delta: 1000 });
    expect(calculateSingleChronoChairDelta(2018, 2016)).toMatchObject({ diff: 2, delta: 400 });
    expect(calculateSingleChronoChairDelta(2012, 2016)).toMatchObject({ diff: 4, delta: -400 });
    expect(calculateSingleChronoChairDelta(2000, 2016)).toMatchObject({ diff: 16, delta: -600 }); // capped at -600

    // Team 1 occupies 3 chairs: 2016 (+1000), 2018 (+400), and 2012 (-400) -> net +1000
    // Team 2 shares 2016 (+1000) AND sits on 2017 (+400) -> net +1400
    // Team 3 occupies 2 losing chairs: 2012 (-400) and 2021 (-500) -> net -900
    // Team 4 occupies 0 chairs -> 0 ฿
    const chairAssignments = {
      0: ['team1', 'team3'] as ('team1' | 'team2' | 'team3' | 'team4')[], // 2012 -> -400
      4: ['team1', 'team2'] as ('team1' | 'team2' | 'team3' | 'team4')[], // 2016 -> +1000
      5: ['team2'] as ('team1' | 'team2' | 'team3' | 'team4')[],          // 2017 -> +400
      6: ['team1'] as ('team1' | 'team2' | 'team3' | 'team4')[],          // 2018 -> +400
      9: ['team3'] as ('team1' | 'team2' | 'team3' | 'team4')[],          // 2021 -> -500
    };

    const scores = calculateOfflineChronoScores(chairAssignments, 2012, 2016);
    expect(scores.team1.chairCount).toBe(3);
    expect(scores.team1.years).toEqual([2012, 2016, 2018]);
    expect(scores.team1.coinDelta).toBe(1000); // -400 + 1000 + 400

    expect(scores.team2.chairCount).toBe(2);
    expect(scores.team2.years).toEqual([2016, 2017]);
    expect(scores.team2.coinDelta).toBe(1400); // 1000 + 400

    expect(scores.team3.chairCount).toBe(2);
    expect(scores.team3.years).toEqual([2012, 2021]);
    expect(scores.team3.coinDelta).toBe(-900); // -400 + -500

    expect(scores.team4.chairCount).toBe(0);
    expect(scores.team4.years).toEqual([]);
    expect(scores.team4.coinDelta).toBe(0);

    // State integration + double-award guard + allowReaward recalculation
    const s23 = makeChronoState();
    s23.round.chronoSubRound = 'CHRONO_SUB3_FAST_FINGER';
    s23.round.yearMin = 2012;
    s23.round.yearMax = 2021;
    s23.round.targetYear = 2016;
    s23.round.status = 'REVEALED';
    s23.round.rewardsApplied = true;
    s23.round.offlineChairsAwarded = false;
    s23.round.chairAssignments = chairAssignments;
    s23.round.chairAbsent = ['team4'];

    expect(scoreGame23ChairAssignment(s23.round, 'team1').delta).toBe(1000);
    expect(scoreGame23ChairAssignment(s23.round, 'team2').delta).toBe(1400);
    expect(scoreGame23ChairAssignment(s23.round, 'team3').delta).toBe(-900);
    expect(scoreGame23ChairAssignment(s23.round, 'team4').delta).toBe(0);

    const first = applyOfflineChairRewardsToState(s23, 8000);
    expect(first.entries).toHaveLength(4);
    expect(first.nextState.teams.team1.coins).toBe(3000);
    expect(first.nextState.teams.team2.coins).toBe(3400);
    expect(first.nextState.teams.team3.coins).toBe(1100);
    expect(first.nextState.teams.team4.coins).toBe(1900);

    // Double-award guard blocks accidental second click
    const second = applyOfflineChairRewardsToState(first.nextState, 8500);
    expect(second.entries).toHaveLength(0);
    expect(second.nextState.teams.team2.coins).toBe(3400);

    // Host edits chairs (adds team4 onto 2016 exact year) and triggers allowReaward
    const edited = structuredClone(first.nextState);
    edited.round.chairAssignments = toggleTeamOnChair(edited.round.chairAssignments, 4, 'team4');
    const reaward = applyOfflineChairRewardsToState(edited, 9000, { allowReaward: true });
    expect(reaward.entries).toHaveLength(4);
    expect(reaward.nextState.teams.team1.coins).toBe(3000);
    expect(reaward.nextState.teams.team2.coins).toBe(3400);
    expect(reaward.nextState.teams.team3.coins).toBe(1100);
    expect(reaward.nextState.teams.team4.coins).toBe(3000);

    // Even if all 10 chairs have all 4 teams assigned, STATE_SYNC payload stays strictly < 3 KB (< 3072 bytes)
    const maxMatrixState = structuredClone(reaward.nextState);
    maxMatrixState.round.chairAssignments = Object.fromEntries(
      Array.from({ length: 10 }, (_, idx) => [idx, ['team1', 'team2', 'team3', 'team4']])
    );
    const strippedMax = stripStaticDataForSync(maxMatrixState);
    const maxBytes = new TextEncoder().encode(JSON.stringify(strippedMax)).length;
    expect(maxBytes).toBeLessThan(3072);
  });

  it('enforces single-source Game 2 phase sequences (2.2.1-2.2.2 vs 2.2.3 retroactive event, and 2.3 4-step flow)', () => {
    // 2.2.1 & 2.2.2: Event BEFORE Trap Placement
    expect(
      getGame2SubRoundPhases({ chronoSubRound: 'CHRONO_SUB2_TRAP', presetId: 'tj-4' })
    ).toEqual([
      'WHEEL_SPIN',
      'EVENT_SPIN',
      'EVENT_REVEAL',
      'PRE_TRAP_WARNING',
      'TRAP_PLACEMENT',
      'KILL_FEED',
      'STAGE_BLANK',
      'QUESTION_PREVIEW',
      'ANSWERING',
      'REVEAL',
    ]);

    // 2.2.3: Pre-Trap Warning -> Trap Placement FIRST -> Event AFTER
    expect(
      getGame2SubRoundPhases({ chronoSubRound: 'CHRONO_SUB2_TRAP', presetId: 'tj-6' })
    ).toEqual([
      'PRE_TRAP_WARNING',
      'TRAP_PLACEMENT',
      'EVENT_SPIN',
      'EVENT_REVEAL',
      'KILL_FEED',
      'STAGE_BLANK',
      'QUESTION_PREVIEW',
      'ANSWERING',
      'REVEAL',
    ]);

    // 2.3: STAGE_BLANK -> QUESTION_ONLY -> CHOICES_REVEALED -> ANSWERING -> REVEAL
    expect(
      getGame2SubRoundPhases({ chronoSubRound: 'CHRONO_SUB3_FAST_FINGER', presetId: 'tj-7' })
    ).toEqual(['STAGE_BLANK', 'QUESTION_ONLY', 'CHOICES_REVEALED', 'ANSWERING', 'REVEAL']);

    const g23Round = structuredClone(INITIAL_GAME_STATE.round);
    g23Round.gameStage = 'TIMEJINX';
    g23Round.chronoSubRound = 'CHRONO_SUB3_FAST_FINGER';
    g23Round.briefingOpen = false;
    g23Round.status = 'IDLE';
    g23Round.questionPreviewOpen = false;
    g23Round.game23ChoicesRevealed = false;
    expect(resolveCurrentGame2Phase(g23Round)).toBe('STAGE_BLANK');

    g23Round.questionPreviewOpen = true;
    expect(resolveCurrentGame2Phase(g23Round)).toBe('QUESTION_ONLY');

    g23Round.game23ChoicesRevealed = true;
    expect(resolveCurrentGame2Phase(g23Round)).toBe('CHOICES_REVEALED');

    g23Round.status = 'ACTIVE';
    expect(resolveCurrentGame2Phase(g23Round)).toBe('ANSWERING');

    g23Round.status = 'REVEALED';
    expect(resolveCurrentGame2Phase(g23Round)).toBe('REVEAL');

    // Retroactive 2.2.3 Event application on already-locked bombs & shields
    const state223 = structuredClone(INITIAL_GAME_STATE);
    state223.round.gameStage = 'TIMEJINX';
    state223.round.presetId = 'tj-6';
    state223.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state223.round.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    state223.round.chronoQuotas = { team1: 4, team2: 2, team3: 2, team4: 2 };
    state223.round.chronoShieldInventory = { team1: 2, team2: 2, team3: 2, team4: 2 };
    state223.round.chronoTrapsPlaced = { team1: { team2: 3 } };
    state223.round.chronoShieldsActivated = { team2: 2 };

    applyBrutalPreTacticalEvent(state223, 'SHIELD_SHATTER');
    resolveChronoTacticalPhase(state223);

    expect(state223.round.chronoTeamSummaries?.team2.effectiveShields).toBe(0);
    expect(state223.round.chronoTeamSummaries?.team2.netTrapsReceived).toBe(3);
  });

  it('formats dynamic question units (year / year_diff / quantity), enforces 60-80 wide bounds & edge start, and gates wheel/trap flows', () => {
    const tj1 = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === 'tj-1')!);
    const tj2 = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === 'tj-2')!);
    const tj3 = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === 'tj-3')!);
    const tj4 = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === 'tj-4')!);

    expect(formatChronoRevealAnswer(2007, tj1)).toBe('ค.ศ. 2007');
    expect(formatChronoRevealAnswer(3, tj2)).toBe('ห่างกัน 3 ปี');
    expect(formatChronoRevealAnswer(30, tj3)).toBe('30 ร้อยล้านเครื่อง');
    expect(formatChronoValue(30, tj3)).not.toContain('ค.ศ.');
    expect(formatChronoRevealAnswer(2548, tj4)).toBe('พ.ศ. 2548');

    // Wider bounds (>= 60 span) & extreme edge starting value (defaultYear === sliderMin)
    for (const pid of ['tj-1', 'tj-2', 'tj-3', 'tj-4', 'tj-5', 'tj-6']) {
      const r = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === pid)!);
      expect((r.yearMax ?? 0) - (r.yearMin ?? 0)).toBeGreaterThanOrEqual(60);
      const bounds = computeChronoSliderBounds(r, 'team1', 0);
      expect(bounds.defaultYear).toBe(bounds.sliderMin);
    }

    // Rules slide blocks wheel spin; Admin unlock enables ONLY active team; auto-locks after spin
    const s = structuredClone(INITIAL_GAME_STATE);
    s.round.gameStage = 'TIMEJINX';
    s.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    s.round.chronoPhase = 'SPIN_WHEEL';
    s.round.briefingOpen = true;
    s.round.wheelSpinUnlocked = false;
    expect(applyChronoWheelSpinToState(s, 'team1', 1000).ok).toBe(false);

    unlockChronoWheelTeamToState(s, 'team1');
    expect(s.round.briefingOpen).toBe(false);
    expect(s.round.wheelSpinUnlocked).toBe(true);
    expect(applyChronoWheelSpinToState(s, 'team2', 1100).ok).toBe(false);
    expect(applyChronoWheelSpinToState(s, 'team1', 1200).ok).toBe(true);
    expect(s.round.wheelSpinUnlocked).toBe(false);

    // Trap placement auto-finishes timer immediately once all 4 active teams submit
    s.round.chronoPhase = 'GAME2_2_TACTICAL_ALLOCATE';
    s.round.status = 'ACTIVE';
    s.round.isTimerRunning = true;
    s.round.timerEndAt = 50000;
    s.round.chronoQuotas = { team1: 2, team2: 2, team3: 2, team4: 2 };
    s.submissions = {};
    applyChronoTrapsToState(s, 'team1', { team2: 1 }, 2000);
    applyChronoTrapsToState(s, 'team2', { team3: 1 }, 2100);
    applyChronoTrapsToState(s, 'team3', { team4: 1 }, 2200);
    expect(s.round.isTimerRunning).toBe(true);
    applyChronoTrapsToState(s, 'team4', { team1: 1 }, 2300);
    expect(s.round.isTimerRunning).toBe(false);
    expect(s.round.timerEndAt).toBeNull();
  });

  it('builds grouped Kill Feed rows, shield blocks, event penalties, descending Net Impact, and unit-aware handicaps', () => {
    const yearRound = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === 'tj-4')!);
    yearRound.chronoRawAttacks = [
      { fromTeamId: 'team1', toTeamId: 'team2', count: 1 },
      { fromTeamId: 'team1', toTeamId: 'team2', count: 2 },
      { fromTeamId: 'team3', toTeamId: 'team4', count: 1 },
    ];
    yearRound.chronoTeamSummaries = {
      team1: { shieldsActivated: 0, effectiveShields: 0, rawTrapsReceived: 0, netTrapsReceived: 0 },
      team2: { shieldsActivated: 1, effectiveShields: 1, rawTrapsReceived: 3, netTrapsReceived: 2 },
      team3: { shieldsActivated: 1, effectiveShields: 1, rawTrapsReceived: 0, netTrapsReceived: 0 },
      team4: { shieldsActivated: 0, effectiveShields: 0, rawTrapsReceived: 1, netTrapsReceived: 1 },
    };
    yearRound.chronoEventEffects = [
      { teamId: 'team4', type: 'FINE', value: -300, description: 'ไม่ยอมปาเลย' },
    ];

    const result = buildChronoKillFeedData(yearRound, INITIAL_GAME_STATE.teams);

    // Multi-bomb throws from team1 -> team2 (1 + 2 = 3) are grouped into a single attack row
    const team1To2 = result.feedRows.find((r) => r.kind === 'attack' && r.from === 'team1' && r.to === 'team2');
    expect(team1To2).toBeDefined();
    if (team1To2 && team1To2.kind === 'attack') {
      expect(team1To2.count).toBe(3);
    }

    // Shield rows reflect actual blocked count vs 0 blocked
    const team2Shield = result.feedRows.find((r) => r.kind === 'defense' && r.from === 'team2');
    expect(team2Shield && 'text' in team2Shield ? team2Shield.text : '').toContain('กันได้ 1 ลูก');
    const team3Shield = result.feedRows.find((r) => r.kind === 'defense' && r.from === 'team3');
    expect(team3Shield && 'text' in team3Shield ? team3Shield.text : '').toContain('ไม่มีใครปาใส่');

    // Event penalty row (-300 ฿) is emitted
    const fineRow = result.feedRows.find((r) => r.kind === 'penalty' && r.from === 'team4');
    expect(fineRow && 'text' in fineRow ? fineRow.text : '').toContain('เสีย 300 ฿');

    // Net Impact list ALWAYS preserves fixed team order: team1 -> team2 -> team3 -> team4
    expect(result.netImpacts.map((n) => [n.teamId, n.netTraps])).toEqual([
      ['team1', 0],
      ['team2', 2],
      ['team3', 0],
      ['team4', 1],
    ]);

    // Shield block calculation accurately uses incoming rawAttacks even if summary rawTrapsReceived is 0
    const staleSummaryRound = structuredClone(yearRound);
    staleSummaryRound.chronoTeamSummaries!.team2.rawTrapsReceived = 0;
    const staleFeed = buildChronoKillFeedData(staleSummaryRound, INITIAL_GAME_STATE.teams);
    const fixedTeam2Shield = staleFeed.feedRows.find((r) => r.kind === 'defense' && r.from === 'team2');
    expect(fixedTeam2Shield && 'text' in fixedTeam2Shield ? fixedTeam2Shield.text : '').toContain('กันได้ 1 ลูก');
    expect(fixedTeam2Shield && 'text' in fixedTeam2Shield ? fixedTeam2Shield.text : '').not.toContain('ไม่มีใครปาใส่');

    // Year question handicap uses year unit
    expect(formatChronoHandicapText(yearRound, 'team2', 2)).toBe('ทายได้ทีละ 5 ปี');
    expect(formatChronoHandicapText(yearRound, 'team2', 3)).toBe('ทายได้ทีละ 10 ปี');
    expect(formatChronoHandicapText(yearRound, 'team4', 1)).toMatch(/^ทายได้แค่ปีเลข(คู่|คี่)$/);
    expect(formatChronoHandicapText(yearRound, 'team1', 0)).toBe('รอด! ทายได้ตามใจ');

    // Quantity question NEVER hardcodes "ปี" in handicap
    const qtyRound = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === 'tj-3')!);
    expect(formatChronoHandicapText(qtyRound, 'team2', 1)).toMatch(/^ทายได้แค่เลข(คู่|คี่)$/);
    expect(formatChronoHandicapText(qtyRound, 'team2', 1)).not.toContain('ปี');
    const qtyHandicap2 = formatChronoHandicapText(qtyRound, 'team2', 2);
    expect(qtyHandicap2).not.toContain('ปี');
    expect(qtyHandicap2).toContain('ร้อยล้านเครื่อง');
  });

  it('includes PRE_TRAP_WARNING interstitial before TRAP_PLACEMENT in Game 2.2.3 and resolves it cleanly', () => {
    const r223 = createRoundFromPreset(DEFAULT_PRESETS.find((p) => p.id === 'tj-6')!);
    const phases = getGame2SubRoundPhases(r223, { includeWheel: true });
    const preIdx = phases.indexOf('PRE_TRAP_WARNING');
    const trapIdx = phases.indexOf('TRAP_PLACEMENT');
    expect(preIdx).toBeGreaterThan(-1);
    expect(trapIdx).toBe(preIdx + 1);

    r223.chronoPhase = 'PRE_TRAP_WARNING';
    expect(resolveCurrentGame2Phase(r223)).toBe('PRE_TRAP_WARNING');
  });
});
