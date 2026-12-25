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

export type TrickBeat =
  | 'stop1' | 'kick1' | 'stop2' | 'kick2' | 'stop3' | 'kick3'
  | 'aim' | 'punch'
  | 'throw' | 'splat' | 'slip' | 'crash'
  | 'zoom' | 'blow1' | 'blow2' | 'breath' | 'blow3'
  | 'tada' | 'scratch' | 'busted' | 'fix'
  | 'wake' | 'bribe' | 'tiptoe' | 'paid'
  | 'run' | 'pant' | 'spotted' | 'chase' | 'caught'
  | 'pump' | 'full';

/** What happens around the wheel, from which progress of the spin. The motion below follows these. */
export const WHEEL_TRICKS: Record<ChronoGachaEffectId, Array<[at: number, beat: TrickBeat]>> = {
  FALSE_STOP_BOUNCE: [
    [0.5, 'stop1'], [0.6, 'kick1'], [0.67, 'stop2'], [0.745, 'kick2'], [0.81, 'stop3'], [0.885, 'kick3'],
  ],
  BOUNCE: [[0.5, 'aim'], [0.6, 'punch']],
  SLIDE: [[0.5, 'throw'], [0.6, 'splat'], [0.68, 'slip'], [0.88, 'crash']],
  TEASE: [[0.48, 'zoom'], [0.58, 'blow1'], [0.68, 'blow2'], [0.78, 'breath'], [0.87, 'blow3']],
  // A show of its own; see getHackFrame
  GLITCH: [],
  FAKE_OUT: [[0.51, 'tada'], [0.71, 'scratch'], [0.76, 'busted'], [0.87, 'fix']],
  ARROW_TROLL: [[0.51, 'wake'], [0.59, 'bribe'], [0.69, 'tiptoe'], [0.9, 'paid']],
  ARROW_CHASE: [
    [0.45, 'wake'], [0.52, 'run'], [0.59, 'pant'], [0.65, 'spotted'], [0.71, 'chase'], [0.93, 'caught'],
  ],
  WEDGE_EXPAND: [[0.47, 'wake'], [0.55, 'pump'], [0.91, 'full']],
};

/** Steps of the pointer on its way to the bribe, and strokes of the pump that inflates the winner. */
export const TIPTOE_STEPS = 3;
export const PUMP_STROKES = 6;

export interface TrickFrame {
  beat: TrickBeat;
  /** How long the beat lasts, as a share of the spin. */
  length: number;
}

/** What is going on around the wheel at progress `t`, or null while it just spins. */
export function getTrickFrame(effect: ChronoGachaEffectId, t: number): TrickFrame | null {
  const beats = WHEEL_TRICKS[effect];
  let i = beats.length - 1;
  while (i >= 0 && t < beats[i][0]) i--;
  if (i < 0 || t >= 1) return null;
  return { beat: beats[i][1], length: (beats[i + 1]?.[0] ?? 1) - beats[i][0] };
}

const beatAt = (effect: ChronoGachaEffectId, beat: TrickBeat) =>
  WHEEL_TRICKS[effect].find(([, name]) => name === beat)![0];

const evenly = (from: number, to: number, count: number, sound: SfxName) =>
  Array.from({ length: count }, (_, i): [number, SfxName] => [from + ((to - from) * i) / count, sound]);

/** What each trick of the 2.2 wheel sounds like, at which progress of the spin. */
export const WHEEL_CUES: Record<ChronoGachaEffectId, Array<[at: number, sound: SfxName]>> = {
  FALSE_STOP_BOUNCE: [
    [0.5, 'trick-stop'], [0.6, 'trick-kick'],
    [0.67, 'trick-stop'], [0.745, 'trick-kick'],
    [0.81, 'trick-stop'], [0.885, 'trick-kick'],
  ],
  BOUNCE: [[0.5, 'trick-wind-up'], [0.6, 'trick-punch']],
  SLIDE: [[0.5, 'trick-peel'], [0.68, 'trick-slide'], [0.88, 'trick-crash']],
  TEASE: [[0.48, 'trick-heartbeat'], [0.58, 'trick-blow'], [0.68, 'trick-blow'], [0.78, 'trick-inhale'], [0.87, 'trick-gale']],
  GLITCH: [],
  FAKE_OUT: [[0.51, 'trick-tada'], [0.71, 'trick-scratch'], [0.76, 'trick-snigger'], [0.87, 'wheel-hop']],
  ARROW_TROLL: [
    [0.51, 'trick-wake'], [0.59, 'trick-bribe'],
    ...evenly(0.69, 0.9, TIPTOE_STEPS, 'trick-tiptoe'),
    [0.9, 'trick-paid'],
  ],
  ARROW_CHASE: [
    [0.45, 'trick-wake'], [0.52, 'wheel-arrow'], [0.59, 'trick-pant'], [0.65, 'trick-spotted'],
    [0.71, 'trick-chase'], [0.93, 'trick-caught'],
  ],
  WEDGE_EXPAND: [
    [0.47, 'trick-wake'],
    ...evenly(0.55, 0.91, PUMP_STROKES, 'trick-pump'),
    [0.91, 'trick-burst'],
  ],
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

  const at = (beat: TrickBeat) => beatAt(effect, beat);
  /** `count` moves with a rest after each. */
  const inSteps = (p: number, count: number) => {
    const step = Math.min(count - 1, Math.floor(p * count));
    return (step + glide((p * count - step) / 0.7)) / count;
  };

  let rot = spinTo(target, t);
  let arrow = from.arrow * (1 - glide(t / 0.15));
  let span = 30;

  switch (effect) {
    case 'FALSE_STOP_BOUNCE':
      rot =
        spinTo(target - 90, part(0, at('stop1') + 0.02)) +
        30 *
          (glide(part(at('kick1') + 0.01, at('stop2') + 0.005)) +
            glide(part(at('kick2') + 0.01, at('stop3') + 0.005)) +
            glide(part(at('kick3') + 0.01, 0.96)));
      break;
    case 'BOUNCE': {
      // Knocked off its place, then swings about the winner like a jelly
      const p = part(at('punch') + 0.01, 1);
      rot =
        spinTo(target - 60, part(0, at('aim') + 0.02)) +
        60 * (1 - Math.cos(p * Math.PI * 5) * (1 - glide(p)));
      break;
    }
    case 'SLIDE':
      rot =
        spinTo(target - 90, part(0, at('throw') + 0.02)) + 90 * glide(part(at('slip'), at('crash') + 0.01));
      break;
    case 'TEASE': {
      // Two puffs roll it up to the line and it falls back; the third one tips it over
      const puff = (beat: TrickBeat) => Math.sin(part(at(beat) + 0.015, at(beat) + 0.095) * Math.PI) ** 2;
      rot =
        spinTo(target - 22, part(0, at('zoom') + 0.02)) +
        3.4 * puff('blow1') +
        6.2 * puff('blow2') +
        22 * glide(part(at('blow3') + 0.02, 0.98));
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
      rot = spinTo(target - 30, part(0, at('tada') + 0.01)) + 30 * glide(part(at('fix') + 0.01, 0.95));
      break;
    case 'ARROW_TROLL':
      rot = spinTo(target + lockedArrowDeg, part(0, at('wake') + 0.02));
      arrow += lockedArrowDeg * inSteps(part(at('tiptoe'), at('paid')), TIPTOE_STEPS);
      break;
    case 'ARROW_CHASE': {
      // The pointer runs off, and wheel and Krampus go after it until it is back at the top
      const chase = part(at('chase'), at('caught'));
      rot = spinTo(target, part(0, at('wake') + 0.02)) + 360 * glide(chase);
      arrow += 110 * glide(part(at('run'), at('pant'))) + 610 * glide(chase);
      break;
    }
    case 'WEDGE_EXPAND': {
      const p = inSteps(part(at('pump'), at('full')), PUMP_STROKES);
      rot = spinTo(target - 150, part(0, at('wake') + 0.02)) + 45 * p;
      span = 30 + 288 * p;
      break;
    }
  }

  return { rot, arrow, span };
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The drawing of the wheel is 400 units wide; its rim and the pointer reach a little further. */
const WHEEL_REACH = 424 / 400;
/** How much of the house the wheel may fill, so that nothing ever touches the edge. */
const WHEEL_ROOM = 0.95;

/**
 * Moves and scales a wheel of this `size`, which stands at the bottom of its `column`, so that it fills
 * the middle of the `house` with all of it in sight.
 */
export function getWheelFit(size: number, column: Box, house: Box): { x: number; y: number; scale: number } {
  const scale =
    (Math.min(house.width, house.height) * WHEEL_ROOM) / (size * WHEEL_REACH);
  // The pointer sticks out at the top, so the middle of the whole is a little above the hub
  const hub =
    house.top + house.height / 2 + (size * scale * (16 - 8)) / 400 / 2;
  return {
    x: house.left + house.width / 2 - (column.left + column.width / 2),
    y: hub - (column.top + column.height - size / 2),
    scale,
  };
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
