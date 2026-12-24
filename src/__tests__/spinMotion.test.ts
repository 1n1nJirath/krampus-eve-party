import { describe, expect, it } from 'vitest';
import { CHRONO_GACHA_EFFECTS } from '../logic/chronoLogic';
import {
  getHackFrame,
  getReelStop,
  getTrickFrame,
  getWheelPose,
  spinEase,
  WHEEL_CUES,
  WHEEL_TRICKS,
} from '../logic/spinMotion';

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

      // The hacked wheel jumps on purpose; see the next test
      if (id === 'GLITCH') return;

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

  it.each(CHRONO_GACHA_EFFECTS.filter((e) => e.id !== 'GLITCH').map((e) => [e.id] as const))(
    '%s has a show in order, and sound from the first beat',
    (id) => {
      const beats = WHEEL_TRICKS[id];
      expect(beats.length).toBeGreaterThan(1);
      expect(getTrickFrame(id, beats[0][0] - 0.01)).toBeNull();
      expect(getTrickFrame(id, 1)).toBeNull();
      let end = beats[0][0];
      for (const [at, beat] of beats) {
        expect(at).toBeCloseTo(end);
        const frame = getTrickFrame(id, at)!;
        expect(frame.beat).toBe(beat);
        end = at + frame.length;
      }
      expect(end).toBeCloseTo(1);
      expect(WHEEL_CUES[id][0][0]).toBe(beats[0][0]);
    }
  );

  it('TEASE rolls back from the line twice before it goes over', () => {
    // Under a pointer at 12 o'clock the winner reaches 15 degrees to either side
    const short = (t: number) => TARGET - getWheelPose('TEASE', t, FROM, TARGET).rot;
    for (let t = 0.5; t < 0.88; t += 0.002) expect(short(t)).toBeGreaterThan(15);
    expect(short(0.98)).toBeLessThan(1);
  });

  it('FAKE_OUT celebrates the wedge next to the winner', () => {
    expect(TARGET - getWheelPose('FAKE_OUT', 0.6, FROM, TARGET).rot).toBeCloseTo(30);
  });

  it('GLITCH spins normally until it is hacked, and is back on the winner before the screen returns', () => {
    const DURATION = 10500;
    let jumps = 0;
    let prev = getWheelPose('GLITCH', 0, FROM, TARGET).rot;
    for (let ms = 16; ms <= DURATION; ms += 16) {
      const t = ms / DURATION;
      const { rot } = getWheelPose('GLITCH', t, FROM, TARGET);
      const stage = getHackFrame(t, DURATION)?.stage;
      if (!stage && t < 1) expect(Math.abs(rot - prev)).toBeLessThan(15);
      if (stage === 'hacked' && rot !== prev) jumps++;
      if (stage === 'dark' || stage === 'reboot') expect(rot).toBe(TARGET);
      prev = rot;
    }
    expect(jumps).toBeGreaterThan(12);
    expect(getHackFrame(1, DURATION)).toBeNull();
  });
});

describe('2.2 event reel stop', () => {
  const CYCLE = 896;
  const SPEED = 0.9;
  const DURATION = 3500;

  it('lands on the drawn event from any position without a jerk', () => {
    for (let from = 0; from < CYCLE * 1.5; from += 37) {
      for (let row = 0; row < 8; row++) {
        const target = (row - 1) * 112;
        const { end, at } = getReelStop(from, target, CYCLE, SPEED, DURATION);
        expect((end - target) % CYCLE).toBe(0);
        expect(at(0)).toBeCloseTo(from);
        expect(at(1)).toBeCloseTo(end);
        // The strip shows 5 cycles, and the window is 3 rows tall.
        expect(end + 3 * 112).toBeLessThanOrEqual(5 * CYCLE);
        // Picks up at the free-spin speed, then only ever slows down.
        const frame = 16 / DURATION;
        let prev = at(frame) - at(0);
        expect(Math.abs(prev / 16 - SPEED)).toBeLessThan(0.03);
        for (let t = frame * 2; t < 1; t += frame) {
          const step = at(t) - at(t - frame);
          expect(step).toBeGreaterThanOrEqual(0);
          expect(step).toBeLessThanOrEqual(prev + 1e-6);
          prev = step;
        }
      }
    }
  });
});
