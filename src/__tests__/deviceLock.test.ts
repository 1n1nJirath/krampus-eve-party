import { describe, expect, it } from 'vitest';
import { decideAccess, getTeamSeals, isTokenSealed, type BoundDevice } from '../logic/deviceLock';
import type { TeamId } from '../types/game';

const TOKENS = { team1: 'AAA111', team2: 'BBB222', team3: 'CCC333', team4: 'DDD444' };
const seals = getTeamSeals({ teamSessionTokens: TOKENS })!;
const reset = getTeamSeals({ teamSessionTokens: { ...TOKENS, team1: 'NEW999' } })!;
const phone: BoundDevice = { teamId: 'team1', token: TOKENS.team1 };

type Input = Parameters<typeof decideAccess>[0];
const go = (more: Partial<Input>) =>
  decideAccess({
    route: 'PLAY',
    target: null,
    targetToken: undefined,
    bound: null,
    isGmDevice: false,
    hasState: true,
    seals,
    ...more,
  });
const play = (target: TeamId, targetToken?: string, more: Partial<Input> = {}) =>
  go({ target, targetToken, ...more });

describe('Seals', () => {
  it('let a phone check its own token, and are gone while the lock is off', () => {
    expect(seals).toHaveLength(16);
    expect(isTokenSealed(seals, 'team2', 'BBB222')).toBe(true);
    expect(isTokenSealed(seals, 'team2', 'AAA111')).toBe(false);
    expect(isTokenSealed(seals, 'team2', undefined)).toBe(false);
    expect(
      getTeamSeals({ teamSessionTokens: TOKENS, teamTokenLockEnabled: false })
    ).toBeUndefined();
  });
});

describe('What a device may open', () => {
  it('lets a phone in with the QR code of a gang, not with a made-up token or none', () => {
    expect(play('team2', 'BBB222')).toBe('open');
    expect(play('team2', 'ZZZZZZ')).toBe('scan');
    expect(play('team2')).toBe('scan');
    expect(go({})).toBe('scan');
  });

  it("stops a gang's phone everywhere but at home, even with the QR code of another gang", () => {
    expect(play('team1', TOKENS.team1, { bound: phone })).toBe('open');
    expect(play('team1', 'ZZZZZZ', { bound: phone })).toBe('open');
    expect(play('team2', TOKENS.team2, { bound: phone })).toBe('trespass');
    for (const route of ['ADMIN', 'MC', 'DISPLAY', 'HOME'] as const)
      expect(go({ route, bound: phone })).toBe('trespass');
  });

  it('lets the phone choose again after a reset or an unlock', () => {
    expect(play('team1', TOKENS.team1, { bound: phone, seals: reset })).toBe('scan');
    expect(play('team2', TOKENS.team2, { bound: phone, seals: reset })).toBe('open');
  });

  it('waits for the state before it accuses anybody', () => {
    const early = { hasState: false, seals: undefined };
    expect(play('team2', TOKENS.team2, { bound: phone, ...early })).toBe('checking');
    expect(play('team1', TOKENS.team1, { bound: phone, ...early })).toBe('open');
  });

  it("asks for the PIN on the GM's screens, once per device, and never holds a GM's device", () => {
    expect(go({ route: 'DISPLAY' })).toBe('pin');
    expect(go({ route: 'MC' })).toBe('pin');
    expect(go({ route: 'HOME' })).toBe('open');
    expect(go({ route: 'DISPLAY', isGmDevice: true })).toBe('open');
    expect(play('team2', TOKENS.team2, { bound: phone, isGmDevice: true })).toBe('open');
  });

  it('is open to all while the GM has the lock off', () => {
    expect(play('team2', undefined, { seals: undefined, bound: phone })).toBe('open');
  });
});
