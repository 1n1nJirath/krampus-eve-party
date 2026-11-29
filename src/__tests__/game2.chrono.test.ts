import { describe, expect, it } from 'vitest';
import {
  computeChronoRankings,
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
  CHRONO_BRUTAL_EVENTS,
  CHRONO_GACHA_EFFECTS,
  CHRONO_WHEEL_WEDGES,
  cleanupGameSpecificResources,
  drawUnusedBrutalEvent,
  getEligibleBrutalEvents,
  isBrutalEventEligible,
  resolveChronoTacticalPhase,
  selectWeightedGachaEffect,
  settleChronoWheelSpinToState,
} from '../logic/chronoLogic';
import {
  computeFinaleSharedRanking,
  computeSharedTeamsRanking,
  finishMainGameToLobby,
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
    expect(getChronoSliderStep(1)).toBe(2);  // 1 trap = Even/Odd parity
    expect(getChronoSliderStep(2)).toBe(5);  // 2 traps = 5-yr step
    expect(getChronoSliderStep(3)).toBe(10); // 3 traps = 10-yr step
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
  });

  it('applyChronoClaimToState enforces first-come-first-served year lock', () => {
    const state = makeChronoState();
    state.round.chronoSubRound = 'CHRONO_SUB3_FAST_FINGER';

    expect(applyChronoClaimToState(state, 'team1', 2015, 2000)).toBe(true);
    expect(state.round.chronoFastFingerClaims?.['2015']).toBe('team1');
    expect(applyChronoClaimToState(state, 'team2', 2015, 2100)).toBe(false);
    expect(applyChronoClaimToState(state, 'team2', 2025, 2200)).toBe(false);
  });

  it('scoreChronoTeam applies +600 / +-1 (+300) / +-2 (0) / -100 per yr (max 1000) and x2 when trapped', () => {
    const state = makeChronoState();
    state.round.chronoSubRound = 'CHRONO_SUB1_CLASSIC';
    state.round.targetYear = 2005;

    expect(scoreChronoTeam(state.round, 'team1', 2005, 10).delta).toBe(600);
    expect(scoreChronoTeam(state.round, 'team1', 2004, 10).delta).toBe(300);
    expect(scoreChronoTeam(state.round, 'team1', 2007, 10).delta).toBe(0);
    expect(scoreChronoTeam(state.round, 'team1', 2000, 10).delta).toBe(-500);
    expect(scoreChronoTeam(state.round, 'team1', 1980, 25).delta).toBe(-1000);

    // Sub 2 Trap Breaker x2
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state.round.chronoTrapsPlaced = { team2: { team1: 1 } };
    expect(scoreChronoTeam(state.round, 'team1', 2005, 5).delta).toBe(1200);
    expect(scoreChronoTeam(state.round, 'team1', 2006, 5).delta).toBe(600);
  });

  it('defines 12 exact wheel wedges and 11 weighted Gacha effects summing to 100% with Host override', () => {
    expect(CHRONO_WHEEL_WEDGES).toHaveLength(12);
    expect(CHRONO_WHEEL_WEDGES[0]).toMatchObject({ traps: 0, shields: 0, label: '0 / 0' });
    expect(CHRONO_WHEEL_WEDGES[10]).toMatchObject({ traps: 10, shields: 5, label: '💣10 🛡️5' });
    expect(CHRONO_WHEEL_WEDGES[11]).toMatchObject({ traps: 9, shields: 9, label: '💣9 🛡️9' });

    expect(CHRONO_GACHA_EFFECTS).toHaveLength(11);
    const totalWeight = CHRONO_GACHA_EFFECTS.reduce((sum, e) => sum + e.weight, 0);
    expect(totalWeight).toBe(100);

    // Deterministic weighted rolls across [0, 1)
    expect(selectWeightedGachaEffect(0.01)).toBe('NORMAL');      // 0..17
    expect(selectWeightedGachaEffect(0.20)).toBe('SPEEDSTER');   // 17..29
    expect(selectWeightedGachaEffect(0.35)).toBe('BOUNCE');      // 29..41
    expect(selectWeightedGachaEffect(0.45)).toBe('SLIDE');       // 41..51
    expect(selectWeightedGachaEffect(0.55)).toBe('TEASE');       // 51..61
    expect(selectWeightedGachaEffect(0.65)).toBe('SNAIL');       // 61..69
    expect(selectWeightedGachaEffect(0.72)).toBe('GLITCH');      // 69..77
    expect(selectWeightedGachaEffect(0.80)).toBe('FAKE_OUT');    // 77..83
    expect(selectWeightedGachaEffect(0.86)).toBe('ARROW_TROLL'); // 83..89
    expect(selectWeightedGachaEffect(0.91)).toBe('ARROW_CHASE'); // 89..94
    expect(selectWeightedGachaEffect(0.97)).toBe('WEDGE_EXPAND');// 94..100

    // Host Forced-Effect Override overrides RNG roll
    expect(selectWeightedGachaEffect(0.01, 'ARROW_TROLL')).toBe('ARROW_TROLL');
    expect(selectWeightedGachaEffect(0.15, 'WEDGE_EXPAND')).toBe('WEDGE_EXPAND');
    expect(selectWeightedGachaEffect(0.01, 'AUTO')).toBe('NORMAL');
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
    expect(settledState.round.chronoQuotas?.team1).toBe(9);
    expect(settledState.round.chronoShieldInventory?.team1).toBe(9);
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
    expect(displaySpin.nextState.round.chronoQuotas?.team2).toBe(10);
    expect(displaySpin.nextState.round.chronoShieldInventory?.team2).toBe(5);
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
    expect(s2.teams.team1.coins).toBe(700); // 1000 - 300
    expect(s2.teams.team3.coins).toBe(1000);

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
    expect(scoreChronoTeam(s7.round, 'team1', 2000, 8).delta).toBe(-1000);
    expect(scoreChronoTeam(s7.round, 'team2', 2000, 8).delta).toBe(-500);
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
    expect(fourWay.map((e) => e.rankLabel)).toEqual(['#1 ร่วม', '#1 ร่วม', '#1 ร่วม', '#1 ร่วม']);
    expect(fourWay.every((e) => e.isNiceLeader && !e.isNaughty)).toBe(true);

    const threeWayState = makeChronoState();
    threeWayState.teams.team1.coins = 1300;
    threeWayState.teams.team2.coins = 1000;
    threeWayState.teams.team3.coins = 1000;
    threeWayState.teams.team4.coins = 1000;
    const threeWay = computeSharedTeamsRanking(threeWayState.teams);
    expect(threeWay.map((e) => e.rank)).toEqual([1, 2, 2, 2]);
    expect(threeWay.map((e) => e.rankLabel)).toEqual(['#1', '#2 ร่วม', '#2 ร่วม', '#2 ร่วม']);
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
    expect(twoWay.map((e) => e.rankLabel)).toEqual(['#1 ร่วม', '#1 ร่วม', '#3', '#4']);
    expect(twoWay[0].isNiceLeader).toBe(true);
    expect(twoWay[1].isNiceLeader).toBe(true);
    expect(twoWay[2].isNaughty).toBe(false);
    expect(twoWay[3].isNaughty).toBe(true);

    const finaleTwoWay = computeFinaleSharedRanking(twoWayState);
    expect(finaleTwoWay.map((e) => e.ordinalLabel)).toEqual(['1ST ร่วม', '1ST ร่วม', '3RD', '4TH']);
  });
});
