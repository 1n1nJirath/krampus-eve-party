import { describe, expect, it } from 'vitest';
import {
  createRoundFromPreset,
  DEFAULT_PRESETS,
  INITIAL_GAME_STATE,
  scoreChronoTeam,
} from '../data/initialData';
import { applyOfflineChairRewardsToState } from '../logic/adminFlowLogic';
import { describeGuessPay } from '../logic/chronoLogic';
import { getChronoLoss, getGuessLoss, takeCoins } from '../logic/money';
import { chargeNoAnswer } from '../logic/noAnswer';

describe('What a gang can lose in room 2', () => {
  it('takes 100 per chair off, 600 at most', () => {
    expect([3, 5, 6, 40].map(getChronoLoss)).toEqual([300, 500, 600, 600]);
  });

  it('pays for a guess up to 5 off, then takes 100 more per unit, and twice that on a bloody night', () => {
    expect([5, 6, 7, 11, 40].map((diff) => getGuessLoss({}, diff))).toEqual([0, 100, 200, 400, 400]);
    const round = { ...INITIAL_GAME_STATE.round, targetYear: 2010 };
    expect(scoreChronoTeam(round, 'team1', 2015, 5).delta).toBe(300);
    expect(scoreChronoTeam(round, 'team1', 2017, 7).delta).toBe(-200);
    const bloody = {
      ...round,
      chronoSubRound: 'CHRONO_SUB2_TRAP' as const,
      chronoActiveEvent: 'DOUBLE_BLOOD' as const,
      chronoTrapsPlaced: { team2: { team1: 1 } },
    } as typeof round;
    expect(scoreChronoTeam(bloody, 'team1', 1990, 20).delta).toBe(-1000);
  });

  it('lets a question have its own distance and its own steps', () => {
    const rule = { nearMiss: 10, lossEvery: 5 };
    expect([10, 11, 15, 16, 36].map((diff) => getGuessLoss(rule, diff))).toEqual([
      0, 100, 100, 200, 400,
    ]);
    const round = { ...INITIAL_GAME_STATE.round, ...rule, targetYear: 30 };
    expect(scoreChronoTeam(round, 'team1', 40, 10).delta).toBe(300);
    expect(scoreChronoTeam(round, 'team1', 0, 30).delta).toBe(-400);
    expect(describeGuessPay({ ...round, answerType: 'quantity', unitLabel: 'สถานี' })).toEqual({
      near: 'พลาดไม่เกิน 10 สถานี ได้ 300 ฿',
      far: 'พลาดตั้งแต่ 11 เสีย 100 ฿',
      more: 'เพิ่มทีละ 100 ฿ ทุก 5 สถานี ไม่เกิน 400 ฿',
    });
  });

  it('tells a trapped gang what it really wins and loses', () => {
    const round = {
      ...INITIAL_GAME_STATE.round,
      chronoSubRound: 'CHRONO_SUB2_TRAP' as const,
      chronoActiveEvent: 'DOUBLE_BLOOD' as const,
      chronoTrapsPlaced: { team2: { team1: 1 } },
      nearMiss: 5,
      lossEvery: 1,
      targetYear: 2000,
    };
    const trapped = describeGuessPay(round, 'team1');
    expect(trapped.trapped).toContain('2 เท่า');
    expect([trapped.far, trapped.more].join()).toMatch(/เสีย 200 ฿.*ทีละ 200 ฿.*ไม่เกิน 1,000 ฿/);
    expect(scoreChronoTeam(round, 'team1', 2006, 6).delta).toBe(-200);
    expect(scoreChronoTeam(round, 'team1', 2050, 50).delta).toBe(-1000);
    const free = describeGuessPay(round, 'team3');
    expect(free.trapped).toBeUndefined();
    expect(free.more).toContain('ไม่เกิน 500 ฿');
    expect(scoreChronoTeam(round, 'team3', 2050, 50).delta).toBe(-500);
  });

  it('never lets a blind guess on the built-in questions pay more often than one time in seven', () => {
    const guesses = DEFAULT_PRESETS.filter(
      (p) => p.gameStage === 'TIMEJINX' && p.chronoSubRound !== 'CHRONO_SUB3_FAST_FINGER'
    );
    expect(guesses).toHaveLength(6);
    for (const preset of guesses) {
      const round = createRoundFromPreset(preset);
      const [min, max] = [round.yearMin!, round.yearMax!];
      const all = Array.from({ length: max - min + 1 }, (_, i) => min + i);
      const paid = all.filter((n) => scoreChronoTeam(round, 'team1', n, 0).delta > 0);
      expect(paid.length / all.length).toBeLessThan(1 / 7);
    }
  });

  it('never takes more than a gang has', () => {
    const team = { coins: 120 };
    expect(takeCoins(team, 300)).toBe(120);
    expect(team.coins).toBe(0);
    const state = structuredClone(INITIAL_GAME_STATE);
    state.teams.team1.coins = 40;
    // The fine is told in full, though the gang had less
    expect(chargeNoAnswer(state, 'team1')).toBe(300);
    expect(state.teams.team1.coins).toBe(0);
  });

  it('gives back only what was really paid when the chairs are counted again', () => {
    const state = structuredClone(INITIAL_GAME_STATE);
    Object.assign(state.round, {
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
      yearMin: 2010,
      yearMax: 2019,
      targetYear: 2019,
      chairAssignments: { 0: ['team1'], 9: ['team2'] },
      chairAbsent: ['team3', 'team4'],
    });
    state.teams.team1.coins = 100;
    const first = applyOfflineChairRewardsToState(state, 1).nextState;
    expect(first.teams.team1.coins).toBe(0);
    const again = applyOfflineChairRewardsToState(first, 2, { allowReaward: true }).nextState;
    expect(again.teams).toEqual(first.teams);
  });
});
