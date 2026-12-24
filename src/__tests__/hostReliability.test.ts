import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE } from '../data/initialData';
import { applyEmergencyUndo } from '../logic/emergencyRecovery';
import { enterGame4AutoMinigame, resolveGame4Minigame } from '../logic/game4';
import { canClaimHostLease, HOST_LEASE_STALE_MS } from '../logic/hostLease';
import {
  isUndoTransparentAction,
  replayActionOnSnapshot,
  restoreHostSnapshot,
} from '../logic/hostUndo';
import { applyPlayerAction, sanitizeRemotePlayerEvent } from '../logic/syncLogic';
import { sanitizeGameState } from '../logic/sanitizeState';
import { KrampusGameState, LastManMinigameId, PlayerActionEvent } from '../types/game';

const TOKENS = { team1: 'TOK111', team2: 'TOK222', team3: 'TOK333', team4: 'TOK444' };

function makeActiveState(): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.teamSessionTokens = { ...TOKENS };
  state.round.gameStage = 'TIMEJINX';
  state.round.chronoSubRound = 'CHRONO_SUB1_CLASSIC';
  state.round.status = 'ACTIVE';
  state.round.isTimerRunning = true;
  state.round.timerStartedAt = 1000;
  state.round.timerEndAt = 61000;
  return state;
}

function answer(overrides: Partial<PlayerActionEvent> = {}): PlayerActionEvent {
  return {
    type: 'SUBMIT_ANSWER',
    teamId: 'team1',
    payload: { value: 1999 },
    clientTimestamp: 5000,
    actionId: 'a1',
    teamToken: TOKENS.team1,
    ...overrides,
  };
}

describe('Host lease', () => {
  it('lets a second /admin in only when the room is free, its own, or abandoned', () => {
    const live = { hostId: 'host-a', ts: 100_000 };
    expect(canClaimHostLease(null, 'host-b', 100_000)).toBe(true);
    expect(canClaimHostLease(live, 'host-a', 100_500)).toBe(true);
    expect(canClaimHostLease(live, 'host-b', 100_500)).toBe(false);
    expect(canClaimHostLease(live, 'host-b', 100_000 + HOST_LEASE_STALE_MS)).toBe(false);
    expect(canClaimHostLease(live, 'host-b', 100_001 + HOST_LEASE_STALE_MS)).toBe(true);
  });
});

describe('Team token lock', () => {
  it('switches enforcement off without losing the tokens on scanned phones', () => {
    const state = makeActiveState();
    const wrongToken = answer({ teamToken: 'NOPE' });
    expect(applyPlayerAction(state, wrongToken, 5000).reason).toBe('INVALID_TEAM_TOKEN');

    const unlocked = sanitizeGameState({ ...state, teamTokenLockEnabled: false });
    expect(unlocked.teamSessionTokens).toEqual(TOKENS);
    expect(applyPlayerAction(unlocked, wrongToken, 5000).status).toBe('APPLIED');

    const relocked = { ...unlocked, teamTokenLockEnabled: true };
    expect(applyPlayerAction(relocked, answer(), 5000).status).toBe('APPLIED');
    expect(applyPlayerAction(relocked, wrongToken, 5000).status).toBe('REJECTED');
  });
});

describe('Actions arriving from other screens', () => {
  it('cannot submit after the round is locked by sending force', () => {
    const state = makeActiveState();
    state.round.status = 'LOCKED';
    const event = sanitizeRemotePlayerEvent(answer({ payload: { value: 1, force: true } }), state)!;
    expect(applyPlayerAction(state, event, 5000).reason).toBe('ROUND_NOT_ACTIVE');
  });

  it('cannot skip the team token by claiming to be the projector', () => {
    const state = makeActiveState();
    const event = sanitizeRemotePlayerEvent(
      answer({ teamToken: undefined, payload: { value: 1, fromDisplay: true } }),
      state
    )!;
    expect(applyPlayerAction(state, event, 5000).reason).toBe('INVALID_TEAM_TOKEN');
  });

  it('cannot choose a dice value, a tie-break result, or clear a locked answer', () => {
    const state = makeActiveState();
    const dice = sanitizeRemotePlayerEvent(
      answer({ type: 'LMS_MINIGAME_ACTION', payload: { subType: 'DEATH_DICE', value: 6 } }),
      state
    );
    expect(dice?.payload).toEqual({ subType: 'DEATH_DICE' });
    expect(
      sanitizeRemotePlayerEvent(
        answer({
          type: 'LMS_MINIGAME_ACTION',
          payload: { subType: 'DARE_TIE_SPIN', result: 'SURVIVE' },
        }),
        state
      )
    ).toBeNull();
    expect(
      sanitizeRemotePlayerEvent(answer({ type: 'CLEAR_TEAM_SUBMISSION', payload: {} }), state)
    ).toBeNull();
  });

  it('lets the projector spin for the team whose turn it is, and only once', () => {
    const state = makeActiveState();
    state.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    state.round.chronoPhase = 'SPIN_WHEEL';
    state.round.briefingOpen = false;
    state.round.isDemoOpen = false;
    state.round.chronoSpinOrder = ['team2', 'team1', 'team3', 'team4'];
    state.round.chronoSpinIndex = 0;
    const spin = (teamId: 'team1' | 'team2') =>
      answer({
        type: 'SPIN_WHEEL',
        teamId,
        teamToken: undefined,
        payload: { fromDisplay: true, force: true, deferSettle: true, forcedWedgeIndex: 11 },
      });

    expect(sanitizeRemotePlayerEvent(spin('team1'), state)).toBeNull();
    const allowed = sanitizeRemotePlayerEvent(spin('team2'), state)!;
    expect(allowed.payload.forcedWedgeIndex).toBeUndefined();
    const spun = applyPlayerAction(state, allowed, 5000);
    expect(spun.status).toBe('APPLIED');
    expect(sanitizeRemotePlayerEvent(spin('team2'), spun.nextState)).toBeNull();
  });
});

describe('Host undo', () => {
  it('keeps answers that arrived after the undone Host step', () => {
    const beforeHostStep = makeActiveState();
    const afterHostStep = structuredClone(beforeHostStep);
    afterHostStep.teams.team3.coins += 500;

    const event = answer();
    expect(isUndoTransparentAction(event)).toBe(true);
    const live = applyPlayerAction(afterHostStep, event, 5000).nextState;
    const snapshot = replayActionOnSnapshot(beforeHostStep, event, 5000, afterHostStep);

    const undone = restoreHostSnapshot(snapshot, live);
    expect(undone.teams.team3.coins).toBe(beforeHostStep.teams.team3.coins);
    expect(undone.submissions.team1?.value).toBe(1999);
  });

  it('leaves snapshots from before answering opened untouched', () => {
    const idle = makeActiveState();
    idle.round.status = 'IDLE';
    expect(replayActionOnSnapshot(idle, answer(), 5000, makeActiveState())).toBe(idle);
  });

  it('keeps chance-based turns as undo steps of their own', () => {
    const dice = { type: 'LMS_MINIGAME_ACTION' as const, payload: { subType: 'DEATH_DICE' } };
    expect(isUndoTransparentAction(answer(dice))).toBe(false);
    expect(isUndoTransparentAction(answer({ type: 'SPIN_WHEEL' }))).toBe(false);
    expect(isUndoTransparentAction(answer({ type: 'POLL_MINE_PICK' }))).toBe(false);
  });

  it('never brings back tokens that were rotated since the snapshot', () => {
    const snapshot = makeActiveState();
    const current = makeActiveState();
    current.teamSessionTokens = { ...TOKENS, team1: 'NEW111' };
    current.teamTokenLockEnabled = false;
    for (const restored of [
      restoreHostSnapshot(snapshot, current),
      applyEmergencyUndo(current, snapshot),
    ]) {
      expect(restored.teamSessionTokens?.team1).toBe('NEW111');
      expect(restored.teamTokenLockEnabled).toBe(false);
    }
  });
});

describe('Game 4 minigames: Host proxy picks', () => {
  // Teams 1 and 2 stand on the killing floor; the minigame's 30 seconds end at 31000.
  function startMinigame(minigame: LastManMinigameId): KrampusGameState {
    const state = structuredClone(INITIAL_GAME_STATE);
    state.round.gameStage = 'TRIVIA_MURDER';
    state.round.lastMan = { ...createInitialLastManState(state.teams), activeMinigame: minigame };
    (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid) => {
      state.teams[tid].isRegistered = true;
      state.round.lastMan!.teamStates[tid].inKillingFloor = tid === 'team1' || tid === 'team2';
    });
    return enterGame4AutoMinigame(state, 1000, 30);
  }

  let actionCount = 0;
  function pick(
    state: KrampusGameState,
    teamId: PlayerActionEvent['teamId'],
    payload: Record<string, unknown>,
    now = 5000
  ) {
    actionCount += 1;
    return applyPlayerAction(
      state,
      {
        type: 'LMS_MINIGAME_ACTION',
        teamId,
        payload,
        clientTimestamp: now,
        actionId: `mg-${actionCount}`,
        teamToken: state.teamSessionTokens?.[teamId],
      },
      now
    );
  }

  it('reveals the corrected pick, while a player stays locked to the first one', () => {
    const first = pick(startMinigame('SPLIT_OR_STEAL'), 'team1', {
      subType: 'SPLIT_STEAL',
      choice: 'SPLIT',
    }).nextState;
    const change = { subType: 'SPLIT_STEAL', choice: 'STEAL' };
    expect(pick(first, 'team1', change).status).not.toBe('APPLIED');

    const corrected = pick(first, 'team1', { ...change, force: true }).nextState;
    const both = pick(corrected, 'team2', { subType: 'SPLIT_STEAL', choice: 'SPLIT', force: true });
    const revealed = resolveGame4Minigame(both.nextState, 6000);
    expect(revealed.round.lastMan!.splitStealPicks.team1).toBe('STEAL');
    expect(revealed.round.lastMan!.splitStealOutcome).toBe('MIXED');
  });

  it('poisons exactly the chalices the Host has selected', () => {
    let state = startMinigame('POISONED_WINE');
    for (const [teamId, chalices] of [
      ['team3', [3]],
      ['team3', [3, 4]],
      ['team4', [4, 1]],
    ] as const) {
      state = pick(state, teamId, { subType: 'POISON_SET', chalices, force: true }).nextState;
      expect(state.round.lastMan!.poisonedChalices).toEqual(chalices);
    }
    state = pick(state, 'team4', { subType: 'POISON_SET', chalices: [], force: true }).nextState;
    expect(state.round.lastMan!.poisonedChalices).toEqual([]);
  });

  it('accepts a Host pick after time runs out, but not once a tied vote is on screen', () => {
    const vote = { subType: 'DARE_VOTE', vote: 'EXECUTE' };
    const state = startMinigame('DARE_VOTE');
    expect(pick(state, 'team3', vote, 40_000).status).not.toBe('APPLIED');
    expect(pick(state, 'team3', { ...vote, force: true }, 40_000).status).toBe('APPLIED');

    const tied = resolveGame4Minigame(state, 40_000);
    expect(tied.round.lastMan!.dareTieBreakerActive).toBe(true);
    expect(pick(tied, 'team3', { ...vote, force: true }, 41_000).status).not.toBe('APPLIED');
  });
});
