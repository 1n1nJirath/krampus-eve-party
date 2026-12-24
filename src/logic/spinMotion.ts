import type { ChronoGachaEffectId } from '../types/game';
import type { SfxName } from '../utils/sound';

export interface WheelPose {
  /** Wheel rotation in degrees. */
  rot: number;
  /** Pointer rotation in degrees. */
  arrow: number;
  /** Width in degrees of the winning wedge (30 unless it is being inflated). */
  span: number;
}

/** Share of a spin spent picking up speed before it starts slowing down. */
const RAMP = 0.12;
const PEAK_SPEED = 1 / (RAMP / 2 + (1 - RAMP) / 3);

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Starts from rest, speeds up briefly, then slows down for the rest of the spin. */
export function spinEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < RAMP) return (PEAK_SPEED * t * t) / (2 * RAMP);
  const u = (t - RAMP) / (1 - RAMP);
  return (PEAK_SPEED * RAMP) / 2 + ((PEAK_SPEED * (1 - RAMP)) / 3) * (1 - Math.pow(1 - u, 3));
}

/** Starts and ends at rest, so consecutive moves join without a jerk. */
export function glide(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** When the 'GLITCH' wheel is cut off mid-spin, taken over, switched off and given back. */
const HACK = { cut: 0.46, hacked: 0.5, dark: 0.86, reboot: 0.92 };
/** Where the hacked wheel jumps to, in degrees from the winner, and how many beats it stays there. */
const HACK_JUMPS = [
  [-75, 3], [120, 1], [-30, 4], [195, 1], [60, 2], [-150, 1], [15, 3], [90, 1],
  [-105, 2], [-15, 5], [165, 1], [30, 2], [-60, 1], [240, 1], [-45, 4], [75, 2],
];
const HACK_JUMP_BEATS = HACK_JUMPS.reduce((sum, [, beats]) => sum + beats, 0);
const HACK_BEAT_MS = 100;

export interface HackFrame {
  stage: keyof typeof HACK;
  /** Changes about ten times a second; every beat looks different. */
  beat: number;
  /** Beats since this stage began. */
  stageBeat: number;
}

/** What the hack looks like at progress `t` of a 'GLITCH' spin, or null while the wheel is itself. */
export function getHackFrame(t: number, durationMs: number): HackFrame | null {
  if (t < HACK.cut || t >= 1) return null;
  const stage =
    t < HACK.hacked ? 'cut' : t < HACK.dark ? 'hacked' : t < HACK.reboot ? 'dark' : 'reboot';
  return {
    stage,
    beat: Math.floor((t * durationMs) / HACK_BEAT_MS),
    stageBeat: Math.floor(((t - HACK[stage]) * durationMs) / HACK_BEAT_MS),
  };
}

/** What each trick of the 2.2 wheel sounds like, at which progress of the spin (see getWheelPose). */
export const WHEEL_CUES: Record<ChronoGachaEffectId, Array<[at: number, sound: SfxName]>> = {
  FALSE_STOP_BOUNCE: [[0.54, 'wheel-stall'], [0.62, 'wheel-hop'], [0.76, 'wheel-hop'], [0.92, 'wheel-hop']],
  BOUNCE: [[0.66, 'wheel-boing']],
  SLIDE: [[0.58, 'wheel-stall'], [0.74, 'wheel-slip']],
  TEASE: [[0.66, 'wheel-tense'], [0.94, 'wheel-hop']],
  GLITCH: [],
  FAKE_OUT: [[0.58, 'wheel-stall'], [0.8, 'sneak']],
  ARROW_TROLL: [[0.6, 'wheel-stall'], [0.72, 'wheel-arrow']],
  ARROW_CHASE: [[0.54, 'wheel-arrow'], [0.75, 'wheel-chase']],
  WEDGE_EXPAND: [[0.54, 'wheel-stall'], [0.68, 'wheel-grow']],
};

/**
 * Wheel, pointer and wedge positions at progress `t` (0 to 1) of a 2.2 spin.
 * `from` is the pose the last spin left behind; `target` is the rotation that puts the
 * winning wedge under a pointer at 12 o'clock.
 */
export function getWheelPose(
  effect: ChronoGachaEffectId,
  t: number,
  from: { rot: number; arrow: number },
  target: number,
  lockedArrowDeg: number = 60
): WheelPose {
  const spinTo = (to: number, p: number) => from.rot + (to - from.rot) * spinEase(p);
  const part = (start: number, end: number) => clamp01((t - start) / (end - start));

  let rot = spinTo(target, t);
  let arrow = from.arrow * (1 - glide(t / 0.15));
  let span = 30;

  switch (effect) {
    case 'FALSE_STOP_BOUNCE':
      rot =
        spinTo(target - 90, part(0, 0.55)) +
        30 * (glide(part(0.57, 0.69)) + glide(part(0.71, 0.83)) + glide(part(0.86, 1)));
      break;
    case 'BOUNCE': {
      const p = part(0.66, 1);
      rot =
        t < 0.66
          ? spinTo(target + 60, part(0, 0.66))
          : target + 60 * Math.cos(p * Math.PI * 2.5) * (1 - glide(p));
      break;
    }
    case 'SLIDE':
      rot = spinTo(target - 90, part(0, 0.62)) + 90 * glide(part(0.72, 1));
      break;
    case 'TEASE': {
      const w = part(0.66, 0.84);
      rot =
        spinTo(target - 14.3, part(0, 0.66)) +
        Math.sin(w * Math.PI * 6) * Math.sin(w * Math.PI) * 1.3 +
        14.3 * glide(part(0.84, 1));
      break;
    }
    case 'GLITCH': {
      // Cut off while still turning fast, then jumps about; it is put right while the screen is dark
      const spinning = (p: number) => spinTo(target + 45, p / 0.8);
      if (t < HACK.cut) {
        rot = spinning(t);
      } else if (t < HACK.hacked) {
        rot = spinning(HACK.cut);
      } else if (t < HACK.dark) {
        let beats = part(HACK.hacked, HACK.dark) * HACK_JUMP_BEATS;
        const jump = HACK_JUMPS.find(([, length]) => (beats -= length) < 0) ?? HACK_JUMPS[0];
        rot = target + jump[0];
      } else {
        rot = target;
      }
      break;
    }
    case 'FAKE_OUT':
      rot = spinTo(target - 30, part(0, 0.62)) + 30 * glide(part(0.8, 1));
      break;
    case 'ARROW_TROLL':
      rot = spinTo(target + lockedArrowDeg, part(0, 0.64));
      arrow += lockedArrowDeg * glide(part(0.68, 1));
      break;
    case 'ARROW_CHASE':
      rot = spinTo(target, part(0, 0.52)) + 360 * glide(part(0.72, 1));
      arrow += 120 * (glide(part(0.54, 0.72)) - glide(part(0.72, 1)));
      break;
    case 'WEDGE_EXPAND': {
      const p = glide(part(0.64, 1));
      rot = spinTo(target - 150, part(0, 0.57)) + 45 * p;
      span = 30 + 288 * p;
      break;
    }
  }

  return { rot, arrow, span };
}

/**
 * Slows a reel moving at `speed` (px per ms) to a stop exactly on `target`, without a jerk.
 * `from` and `target` are positions within one `cycle` of the repeating strip; the result keeps
 * counting past the end of the cycle.
 */
export function getReelStop(
  from: number,
  target: number,
  cycle: number,
  speed: number,
  durationMs: number
): { end: number; at: (t: number) => number } {
  // The curve needs at least 1.8 to come gently to rest, and at most one cycle of slack.
  const reach = (speed * durationMs) / 1.8;
  let end = target;
  while (end - from <= reach - cycle) end += cycle;
  const distance = end - from;
  const power = (speed * durationMs) / distance;
  return { end, at: (t) => from + distance * (1 - Math.pow(1 - clamp01(t), power)) };
}

/** Evenly spaced samples of a 0-to-1 motion, dense enough to play back linearly. */
export function sampleMotion<T>(durationMs: number, at: (t: number) => T): T[] {
  const steps = Math.max(2, Math.ceil(durationMs / 32));
  return Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
}
