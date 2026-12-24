import { describe, expect, it } from 'vitest';
import { CHRONO_GACHA_EFFECTS } from '../logic/chronoLogic';
import { getWheelPose, spinEase } from '../logic/spinMotion';

const FROM = { rot: 200, arrow: 60 };
const TARGET = 5 * 360 + 135;

describe('2.2 spin motion', () => {
  it('starts and ends at rest', () => {
    expect(spinEase(0)).toBe(0);
    expect(spinEase(1)).toBe(1);
    expect(spinEase(0.001)).toBeLessThan(0.0001);
    expect(1 - spinEase(0.999)).toBeLessThan(0.0001);
  });

  it.each(CHRONO_GACHA_EFFECTS.map((e) => [e.id, e.durationMs] as const))(
    '%s starts from the last pose, lands on the winner and never jumps',
    (id, durationMs) => {
      const pose = (t: number) => getWheelPose(id, t, FROM, TARGET);
      expect(pose(0).rot).toBeCloseTo(FROM.rot);
      expect(pose(0).arrow).toBeCloseTo(FROM.arrow);

      const end = pose(1);
      if (id === 'WEDGE_EXPAND') {
        // The winner stops short but has grown wide enough to reach the pointer.
        expect(TARGET - end.rot).toBeLessThan(end.span / 2);
      } else {
        expect((((end.rot - end.arrow - TARGET) % 360) + 360.001) % 360).toBeCloseTo(0.001);
      }

      const frames = Math.round(durationMs / (1000 / 60));
      let prev = pose(0);
      let prevStep = 0;
      for (let i = 1; i <= frames; i++) {
        const p = pose(i / frames);
        const step = p.rot - prev.rot;
        // Under half a wedge per frame, so the eye can follow the wheel at full speed.
        expect(Math.abs(step)).toBeLessThan(15);
        // Speed changes gradually; a sudden change looks like a stutter.
        expect(Math.abs(step - prevStep)).toBeLessThan(0.5);
        prev = p;
        prevStep = step;
      }
    }
  );
});
