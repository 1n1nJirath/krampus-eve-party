import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESETS } from '../data/initialData';
import {
  getCinemaShow,
  getChairHunt,
  getFakeAnswer,
  getSlipFrames,
  hideCinemaAnswer,
} from '../logic/cinemaShow';
import { getWheelFit } from '../logic/spinMotion';
import type { RoundConfig, TeamId, TeamSubmission } from '../types/game';

const makeRound = (n: number, extra: Partial<RoundConfig> = {}) => {
  const preset = DEFAULT_PRESETS.find((p) => p.id === `tj-${n}`)!;
  return { ...preset, id: `r${n}`, presetId: preset.id, status: 'REVEALED', ...extra } as unknown as RoundConfig;
};
const guesses = (values: Partial<Record<TeamId, number>>) =>
  Object.fromEntries(
    Object.entries(values).map(([teamId, value]) => [teamId, { teamId, value }])
  ) as unknown as Partial<Record<TeamId, TeamSubmission>>;

describe('Answers of the haunted cinema', () => {
  it('has another joke for each of the nine questions', () => {
    const shows = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => getCinemaShow(makeRound(n))!);
    expect(new Set(shows.map((show) => show.trick)).size).toBe(9);
    shows.forEach(({ stepsMs, answerMs, ticketsMs, resultMs }) => {
      expect([...stepsMs].sort((a, b) => a - b)).toEqual(stepsMs);
      expect(stepsMs[stepsMs.length - 1]).toBe(answerMs);
      expect(ticketsMs).toBeGreaterThan(answerMs);
      expect(resultMs).toBeGreaterThan(ticketsMs);
      expect(resultMs).toBeLessThan(13000);
    });
  });

  it('only runs once the answer is out, and stops when the GM skips it', () => {
    expect(getCinemaShow(makeRound(1, { status: 'LOCKED' }))).toBeNull();
    expect(getCinemaShow(hideCinemaAnswer(makeRound(1)))).toBeNull();
    expect(getCinemaShow(makeRound(1, { cinemaSkipId: 'r1' }))).toBeNull();
    expect(getCinemaShow(makeRound(1, { cinemaSkipId: 'r0' }))).not.toBeNull();
  });

  it('fools the room with the closest wrong guess, never with the answer', () => {
    const round = makeRound(1);
    const target = round.targetYear;
    expect(getFakeAnswer(round, guesses({ team1: target, team2: target - 9, team3: target + 2 }))).toBe(target + 2);
    const alone = getFakeAnswer(round, guesses({ team1: target }));
    expect(alone).not.toBe(target);
    expect(alone).toBeLessThanOrEqual(round.yearMax!);
    const frames = getSlipFrames(target + 3, target);
    expect(frames[0]).toBe(target + 3);
    expect(frames.filter((year) => year === target)).toEqual([target]);
    expect(frames[frames.length - 1]).toBe(target);
  });

  it('drops the nine wrong chairs, and the one people sit on last', () => {
    const round = makeRound(8, { chairAssignments: { 2: ['team1'], 3: ['team2'], 9: ['team3'] } });
    const { right, fake, wrong } = getChairHunt(round);
    expect(right).toBe(round.targetYear - round.yearMin!);
    expect(new Set(wrong).size).toBe(9);
    expect(wrong).not.toContain(right);
    expect(fake).toBe(3);
    expect(wrong[wrong.length - 1]).toBe(fake);
  });
});

describe('Size of the spinning wheel', () => {
  it('keeps the whole wheel and its pointer on the screen', () => {
    [
      [1920, 1080, 760],
      [1366, 768, 508],
      [1280, 1024, 588],
      [1024, 768, 471],
    ].forEach(([width, height, size]) => {
      const column = { left: 40, top: 150, width: size, height: height - 170 };
      const { x, y, scale } = getWheelFit(size, column, { left: 0, top: 0, width, height });
      const hubX = column.left + column.width / 2 + x;
      const hubY = column.top + column.height - size / 2 + y;
      const unit = (size * scale) / 400;
      expect(hubX).toBeCloseTo(width / 2);
      expect(hubY - 216 * unit).toBeGreaterThan(0);
      expect(hubY + 206 * unit).toBeLessThan(height);
      expect((410 * unit) / Math.min(width, height)).toBeGreaterThan(0.88);
    });
  });
});
