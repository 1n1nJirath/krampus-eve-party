import type { AmidakujiHole, AmidakujiRung } from '../../types/game';
import {
  AMIDAKUJI_CROSS_REACH,
  AMIDAKUJI_GAPS,
  AMIDAKUJI_LANES,
  AMIDAKUJI_ROWS,
  canPlaceAmidakujiRung,
  getAmidakujiEnds,
  getAmidakujiX,
  getAmidakujiY,
} from '../../logic/amidakuji';
import { getLadderLeg, type LadderStop } from '../../logic/gallowsShow';
import { LADDER_PRANKS, LADDER_PRANK_MS, type LadderMove, type LadderPrank } from '../../logic/ladderPranks';
import { HOLE_LOOKS } from '../RopeField';

/*
 * The ghost ladder on the big screen, drawn anew for every frame. Each rope is a line of its own that sags,
 * swings and can be pulled about; everything else asks the rope where it hangs right now. All lengths are in
 * u, 1% of the stage's width, on a board of BOARD_W x BOARD_H.
 */

export const BOARD_W = 68;
export const BOARD_H = 37.4;
/** The canvas reaches so far beyond the board on each side, for whatever flies. */
export const BOARD_MARGIN = { x: 3, top: 7, bottom: 2 };
const PITCH = BOARD_H / AMIDAKUJI_LANES;
const STEP = 0.5;

type Pen = CanvasRenderingContext2D;
/** Where a rope hangs at `x`. */
type RopeY = (lane: number, x: number) => number;

/** What Krampus did to the board last, seen on this screen. */
export interface LadderChange {
  move: LadderMove;
  /** On the clock of `performance.now()`. */
  atMs: number;
  /** Pieces that came off and where they hang now, in the same order. */
  gone: AmidakujiRung[];
  moved: AmidakujiRung[];
  hole: { from: AmidakujiHole; to: AmidakujiHole } | null;
  /** Places, from 0 at the top, where another number begins now or something else waits at the end. */
  swapped: number[];
}

export interface LadderWalker {
  stops: LadderStop[];
  color: string;
  face: HTMLImageElement;
  isWalking: boolean;
  isFaded: boolean;
}

export interface LadderScene {
  rungs: AmidakujiRung[];
  holes: AmidakujiHole[];
  change: LadderChange | null;
  /** On the gangs' clock, or null while no prank may happen. */
  secondsLeft: number | null;
  walkers: LadderWalker[];
  walkedMs: number;
  krampus: { run: HTMLImageElement; lantern: HTMLImageElement };
}

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const bell = (distance: number, width: number) => Math.exp(-((distance / width) ** 2));
/** Always the same chance for the same thing. */
const chance = (i: number, salt: number) => (((Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1) + 1) % 1;

const xOf = (row: number) => getAmidakujiX(row) * BOARD_W;
const restY = (lane: number) => getAmidakujiY(lane) * BOARD_H;
const isSamePiece = (a: AmidakujiRung, b: AmidakujiRung) =>
  a.row === b.row && a.gap === b.gap && a.kind === b.kind;

// ---------- When things happen ----------

const FLY_AFTER_MS = 250;
const FLY_EVERY_MS = 130;
const FLY_MS = 900;
const DRAG_MS = 2000;
/** Whatever hangs somewhere new shines for so long. */
export const LADDER_SHINE_MS = 7800;

interface PrankNow {
  prank: LadderPrank;
  secondsLeft: number;
  /** Seconds since it began, and how far it is: 0 to 1. */
  t: number;
  k: number;
}

export function getPranksAt(secondsLeft: number | null): PrankNow[] {
  if (secondsLeft === null) return [];
  return LADDER_PRANKS.flatMap((p) => {
    const t = p.secondsLeft - secondsLeft;
    const k = t / (LADDER_PRANK_MS[p.prank] / 1000);
    return k >= 0 && k < 1 ? [{ ...p, t, k }] : [];
  });
}

/** In at the start, out at the end, each within `edge` seconds. */
const fade = ({ prank, t }: PrankNow, edge: number) =>
  smooth(t / edge) * smooth((LADDER_PRANK_MS[prank] / 1000 - t) / edge);

// ---------- Ropes ----------

/** Two or three neighbours that creep over each other. */
const TANGLES: Record<number, number[][]> = { 42.8: [[2, 3, 4], [6, 7]], 26.8: [[5, 6, 7], [1, 2]] };

/** Two for every rope, never quite together. */
const SWARM = Array.from({ length: AMIDAKUJI_LANES * 2 }, (_, i) => ({
  lane: Math.floor(i / 2) + 1,
  isBack: (i + Math.floor(i / 2)) % 2 === 0,
  delay: (i % 2) * 0.9 + chance(i, 1) * 0.7,
  seconds: 1.7 + chance(i, 2) * 0.7,
}));

function getSwarm(pranks: PrankNow[]) {
  const swarm = pranks.find((p) => p.prank === 'swarm');
  if (!swarm) return [];
  return SWARM.flatMap(({ lane, isBack, delay, seconds }) => {
    const k = (swarm.t - delay) / seconds;
    if (k < 0 || k > 1) return [];
    const along = mix(-4, BOARD_W + 4, k);
    return [{ lane, x: isBack ? BOARD_W - along : along, isBack, t: swarm.t + delay }];
  });
}

/** When a piece is in its new place, in ms after the blow. */
const getHookedMs = (index: number) => FLY_AFTER_MS + index * FLY_EVERY_MS + FLY_MS;

interface Pull {
  lanes: [number, number];
  x: number;
  /** 1 brings both ropes together in the middle, as in a crossing. */
  amount: number;
}

/** A crossing opens or closes where both ropes touch, so no rope is ever cut. */
function getPulls({ change }: LadderScene, sinceMs: number): Pull[] {
  if (change?.move !== 'BLOW') return [];
  const t = sinceMs / 1000;
  const toPull = (r: AmidakujiRung, amount: number): Pull => ({ lanes: getAmidakujiEnds(r), x: xOf(r.row), amount });
  return [
    ...change.gone
      .filter((r) => r.kind === 'CROSS')
      .map((r) => toPull(r, t > 1.6 ? 0 : Math.exp(-4 * t) * Math.cos(13 * t))),
    ...change.moved.flatMap((r, i) => {
      const left = getHookedMs(i) - sinceMs;
      return r.kind === 'CROSS' && left > 0 && left < 450 ? [toPull(r, smooth(1 - left / 450))] : [];
    }),
  ];
}

const CROSS_REACH = xOf(AMIDAKUJI_CROSS_REACH + 1) - xOf(1);

function shapeRopes(scene: LadderScene, pranks: PrankNow[], nowMs: number): RopeY {
  const t = nowMs / 1000;
  const { change } = scene;
  const sinceMs = change ? nowMs - change.atMs : Infinity;
  const since = sinceMs / 1000;
  const wave = pranks.find((p) => p.prank === 'wave');
  const tangle = pranks.find((p) => p.prank === 'tangle');
  const groups = tangle ? TANGLES[tangle.secondsLeft] ?? [] : [];
  const tangled = tangle ? fade(tangle, 1) : 0;
  const pulls = getPulls(scene, sinceMs);
  const swarm = getSwarm(pranks);
  /** Feet and pieces that press a rope down, or make it jump when they land. */
  const loads = swarm.map(({ lane, x }) => ({ lane, x, weight: 0.75 }));
  if (change?.move === 'BLOW') {
    change.moved.forEach((r, i) => {
      const landed = (sinceMs - getHookedMs(i)) / 1000;
      if (landed < 0 || landed > 1.2) return;
      const weight = Math.exp(-4 * landed) * Math.sin(24 * landed) * 1.1;
      getAmidakujiEnds(r).forEach((lane) => loads.push({ lane, x: xOf(r.row), weight }));
    });
  }
  for (const { stops, isWalking } of scene.walkers) {
    if (!isWalking) continue;
    const { from, to, t: way } = getLadderLeg(stops, scene.walkedMs);
    if (from.lane === to.lane) loads.push({ lane: from.lane, x: mix(xOf(from.row), xOf(to.row), way), weight: 0.55 });
  }

  return (lane, x) => {
    const y = restY(lane);
    const atEnds = Math.min(smooth(x / 5), smooth((BOARD_W - x) / 5));
    let off = 0.3 * Math.sin((Math.PI * x) / BOARD_W) + 0.1 * Math.sin(t * 1.2 + lane * 1.7 + x * 0.14) * atEnds;
    if (change?.move === 'BLOW' && since < 2.4) {
      off += 1.05 * Math.exp(-2.3 * since) * Math.sin(since * 40 + x * 0.33 + lane * 2) * atEnds;
    }
    if (change && (change.move === 'ROPES' || change.move === 'ENDS') && since < 1.8) {
      const reach = change.move === 'ROPES' ? x : BOARD_W - x;
      off += 0.7 * Math.exp(-1.6 * since) * Math.sin(since * 30 + lane) * bell(reach - 4, 4);
    }
    if (wave) {
      const crest = mix(-0.15, 1.2, (wave.t - (lane - 1) * 0.16) / 2.1) * BOARD_W;
      off += (-2.1 * bell(x - crest, 4.2) + 0.9 * bell(x - crest + 7, 4)) * atEnds;
    }
    for (const group of groups) {
      const place = group.indexOf(lane);
      if (place < 0) continue;
      const middle = (restY(group[0]) + restY(group[group.length - 1])) / 2;
      const amp = (PITCH * (group.length - 1)) / 2 + 0.35;
      const inside = smooth((x - 3) / 11) * smooth((BOARD_W - 3 - x) / 11) * tangled;
      const turn = (Math.PI * 2 * place) / group.length + x * 0.3 + (tangle?.t ?? 0) * 1.5;
      off += inside * (middle - y + amp * Math.sin(turn));
    }
    for (const pull of pulls) {
      const place = pull.lanes.indexOf(lane);
      const u = (x - pull.x) / (2 * CROSS_REACH) + 0.5;
      if (place < 0 || u <= 0 || u >= 1) continue;
      const half = u < 0.5 ? smooth(u) : 1 - smooth(u);
      off += pull.amount * half * (restY(pull.lanes[1 - place]) - y);
    }
    for (const load of loads) {
      if (load.lane === lane) off += load.weight * Math.max(0, 1 - Math.abs(x - load.x) / 6) * atEnds;
    }
    return y + off;
  };
}

type Point = [number, number];

function trace(pen: Pen, points: Point[], dy = 0) {
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y + dy) : pen.moveTo(x, y + dy)));
}

/** A twisted rope with light from above. */
function drawRope(pen: Pen, points: Point[], isOver = false) {
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  const pass = (color: string, width: number, dy = 0) => {
    trace(pen, points, dy);
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.stroke();
  };
  pass('rgba(0, 0, 0, 0.4)', 0.6, 0.34);
  if (isOver) pass('#0e0908', 1.25);
  pass('#2e1d10', 0.72);
  pass('#b08a58', 0.52);
  pass('rgba(74, 48, 24, 0.55)', 0.18, 0.17);
  pen.beginPath();
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const slope = (y - points[i - 1][1]) / Math.max(0.01, x - points[i - 1][0]);
    pen.moveTo(x - 0.15, y - 0.2 - slope * 0.15);
    pen.lineTo(x + 0.15, y + 0.2 + slope * 0.15);
  }
  pen.strokeStyle = '#6b4a29';
  pen.lineWidth = 0.11;
  pen.stroke();
  pass('rgba(255, 232, 186, 0.5)', 0.09, -0.15);
}

const sample = (from: number, to: number, y: (x: number) => number): Point[] => {
  const count = Math.max(1, Math.ceil((to - from) / STEP));
  return Array.from({ length: count + 1 }, (_, i): Point => {
    const x = mix(from, to, i / count);
    return [x, y(x)];
  });
};

function drawRopes(pen: Pen, crossings: AmidakujiRung[], ropeY: RopeY) {
  for (let lane = 1; lane <= AMIDAKUJI_LANES; lane++) {
    const own = crossings
      .filter((r) => getAmidakujiEnds(r).includes(lane))
      .map((r) => xOf(r.row))
      .sort((a, b) => a - b);
    let from = 0;
    for (const x of [...own, Infinity]) {
      const to = Math.min(BOARD_W, x - CROSS_REACH);
      if (to > from) drawRope(pen, sample(from, to, (at) => ropeY(lane, at)));
      from = x + CROSS_REACH;
    }
  }
  for (const r of crossings) {
    const x = xOf(r.row);
    const [low, high] = getAmidakujiEnds(r);
    [[low, high], [high, low]].forEach(([a, b], i) =>
      drawRope(
        pen,
        sample(x - CROSS_REACH, x + CROSS_REACH, (at) =>
          mix(ropeY(a, at), ropeY(b, at), smooth((at - x) / (2 * CROSS_REACH) + 0.5))
        ),
        i === 1
      )
    );
  }
}

// ---------- What hangs on them ----------

/** From one end to the other, wherever both are right now. */
interface Pose {
  a: Point;
  b: Point;
}

const WOODS = ['#a9713d', '#b98048', '#98632f', '#ad7a45'];

/** Planks on two cords. `grown` lets them appear one by one, `melted` lets them drip away. */
function drawBridge(pen: Pen, { a, b }: Pose, seed: number, grown = 1, melted = 0) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < 0.1) return;
  const count = Math.max(4, Math.round(length / 0.72));
  pen.save();
  pen.translate(a[0], a[1]);
  pen.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2);
  // From here on the bridge hangs straight down
  const cordEnd = length * Math.min(1, grown * 1.05);
  pen.globalAlpha = 1 - melted;
  for (const [color, width] of [['#1a0f08', 0.34], ['#c79f69', 0.17]] as const) {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    for (const side of [-0.52, 0.52]) {
      pen.beginPath();
      pen.moveTo(side, 0);
      pen.quadraticCurveTo(side * 1.25, cordEnd / 2, side, cordEnd);
      pen.stroke();
    }
  }
  for (let i = 0; i < count; i++) {
    const pop = clamp(grown * (count + 1) - i);
    if (pop <= 0) break;
    const drop = Math.max(0, melted * 1.7 - chance(i, seed) * 0.7);
    const y = (length * (i + 0.5)) / count + drop * drop * 5;
    const wide = 0.86 * pop * (1 - drop * 0.35);
    const thick = 0.23 * pop * (1 + drop * 1.6);
    pen.globalAlpha = clamp(1 - drop);
    pen.save();
    pen.translate((chance(i, seed + 1) - 0.5) * 0.12, y);
    pen.rotate((chance(i, seed + 2) - 0.5) * 0.16);
    pen.fillStyle = '#1a0f08';
    pen.fillRect(-wide - 0.07, -thick - 0.07, wide * 2 + 0.14, thick * 2 + 0.14);
    pen.fillStyle = WOODS[Math.floor(chance(i, seed + 3) * WOODS.length)];
    pen.fillRect(-wide, -thick, wide * 2, thick * 2);
    pen.fillStyle = 'rgba(255, 224, 170, 0.4)';
    pen.fillRect(-wide, -thick, wide * 2, 0.09);
    pen.fillStyle = 'rgba(50, 26, 10, 0.4)';
    pen.fillRect(-wide * 0.7, thick * 0.1, wide * 1.1, 0.06);
    pen.restore();
  }
  pen.globalAlpha = 1;
  pen.restore();
}

/** Iron links from rope to rope; the chain bulges where it hops over a rope in between. */
function drawChain(pen: Pen, { a, b }: Pose, hops: number[]) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < 0.1) return;
  pen.save();
  pen.translate(a[0], a[1]);
  pen.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2);
  const bulge = (y: number) => hops.reduce((sum, hop) => sum + 0.85 * bell(y - hop, 0.7), 0);
  const count = Math.max(3, Math.round(length / 0.46));
  const links = Array.from({ length: count }, (_, i) => {
    const y = (length * (i + 0.5)) / count;
    return { x: bulge(y), y, turn: -Math.atan((bulge(y + 0.1) - bulge(y - 0.1)) / 0.2) };
  });
  const pass = (color: string, flat: number, edge: number) => {
    pen.strokeStyle = color;
    links.forEach(({ x, y, turn }, i) => {
      pen.beginPath();
      if (i % 2) {
        pen.lineWidth = edge;
        pen.moveTo(x - Math.sin(-turn) * 0.27, y - 0.27);
        pen.lineTo(x + Math.sin(-turn) * 0.27, y + 0.27);
      } else {
        pen.lineWidth = flat;
        pen.ellipse(x, y, 0.23, 0.36, turn, 0, Math.PI * 2);
      }
      pen.stroke();
    });
  };
  pen.lineCap = 'round';
  // Its dark edge covers the ropes it passes
  pass('#07080b', 0.52, 0.6);
  pass('#8c9aab', 0.2, 0.26);
  pass('#dfe8f1', 0.07, 0.09);
  for (const y of [0, length]) {
    pen.beginPath();
    pen.arc(0, y, 0.5, 0, Math.PI * 2);
    pen.fillStyle = '#07080b';
    pen.fill();
    pen.lineWidth = 0.24;
    pen.strokeStyle = '#a9b7c9';
    pen.stroke();
    pen.beginPath();
    pen.arc(0, y, 0.5, Math.PI * 1.05, Math.PI * 1.6);
    pen.lineWidth = 0.08;
    pen.strokeStyle = '#fff';
    pen.stroke();
  }
  pen.restore();
}

const signs = new Map<string, Path2D>();
const getSign = (d: string) => {
  const known = signs.get(d) ?? new Path2D(d);
  signs.set(d, known);
  return known;
};

/** A whirl that swallows whoever comes by. Both of a pair have the same colour and sign. */
function drawHole(pen: Pen, x: number, y: number, pair: number, t: number, scale = 1) {
  const { rim, sign } = HOLE_LOOKS[pair % HOLE_LOOKS.length];
  pen.save();
  pen.translate(x, y);
  pen.scale(scale, scale);
  const halo = pen.createRadialGradient(0, 0, 0.9, 0, 0, 2);
  halo.addColorStop(0, `${rim}88`);
  halo.addColorStop(1, `${rim}00`);
  pen.fillStyle = halo;
  pen.fillRect(-2, -2, 4, 4);
  pen.beginPath();
  for (let i = 0; i <= 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    const r = 1.12 + 0.05 * Math.sin(5 * angle + t * 3 + pair) + 0.03 * Math.sin(3 * angle - t * 2);
    pen.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  pen.closePath();
  const pit = pen.createRadialGradient(0, 0, 0.2, 0, 0, 1.15);
  pit.addColorStop(0, '#020102');
  pit.addColorStop(1, '#1d0f1a');
  pen.fillStyle = pit;
  pen.fill();
  pen.strokeStyle = '#0a0607';
  pen.lineWidth = 0.44;
  pen.stroke();
  pen.strokeStyle = rim;
  pen.lineWidth = 0.26;
  pen.stroke();
  pen.globalAlpha = 0.55;
  pen.lineWidth = 0.12;
  for (let arm = 0; arm < 3; arm++) {
    pen.beginPath();
    for (let i = 0; i <= 10; i++) {
      const r = mix(1, 0.5, i / 10);
      const angle = (arm * Math.PI * 2) / 3 + t * 2.4 + (1 - r) * 4;
      pen.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    pen.stroke();
  }
  pen.globalAlpha = 1;
  pen.fillStyle = rim;
  pen.save();
  pen.scale(0.86, 0.86);
  pen.fill(getSign(sign));
  pen.restore();
  pen.restore();
}

const poseOf = (r: AmidakujiRung, ropeY: RopeY): Pose => {
  const [low, high] = getAmidakujiEnds(r);
  const x = xOf(r.row);
  return { a: [x, ropeY(low, x)], b: [x, ropeY(high, x)] };
};

/** Off the ropes, up in a curve, once around itself, and onto the next ones. */
function flyPose(from: Pose, to: Pose, k: number, index: number): Pose {
  const turn = (pose: Pose) => Math.atan2(pose.b[1] - pose.a[1], pose.b[0] - pose.a[0]);
  const size = (pose: Pose) => Math.hypot(pose.b[0] - pose.a[0], pose.b[1] - pose.a[1]);
  const middle = (pose: Pose, axis: 0 | 1) => (pose.a[axis] + pose.b[axis]) / 2;
  const way = smooth(k);
  const x = mix(middle(from, 0), middle(to, 0), way);
  const y = mix(middle(from, 1), middle(to, 1), way) - Math.sin(Math.PI * k) * (4 + chance(index, 5) * 4);
  const angle = mix(turn(from), turn(to), way) + way * Math.PI * 2 * (index % 2 ? 1 : -1);
  const half = (mix(size(from), size(to), way) / 2) * (1 + 0.2 * Math.sin(Math.PI * k));
  return {
    a: [x - Math.cos(angle) * half, y - Math.sin(angle) * half],
    b: [x + Math.cos(angle) * half, y + Math.sin(angle) * half],
  };
}

function drawPiece(pen: Pen, r: AmidakujiRung, pose: Pose, ropeY: RopeY | null) {
  if (r.kind === 'CROSS') return;
  if (!r.kind) {
    drawBridge(pen, pose, r.row * 7 + r.gap);
    return;
  }
  const [low, high] = getAmidakujiEnds(r);
  const between = Array.from({ length: high - low - 1 }, (_, i) => low + i + 1);
  drawChain(pen, pose, ropeY ? between.map((lane) => ropeY(lane, pose.a[0]) - pose.a[1]) : []);
}

/** Gold behind whatever hangs somewhere new, so everyone sees what to follow again. */
function drawShine(pen: Pen, r: AmidakujiRung, ropeY: RopeY, ageMs: number) {
  if (ageMs < 0 || ageMs > LADDER_SHINE_MS) return;
  const alpha = (0.42 + 0.3 * Math.cos(ageMs / 230)) * smooth((LADDER_SHINE_MS - ageMs) / 900);
  const { a, b } = poseOf(r, ropeY);
  pen.lineCap = 'round';
  pen.strokeStyle = `rgba(255, 201, 77, ${alpha})`;
  pen.lineWidth = 2.5;
  pen.beginPath();
  if (r.kind === 'CROSS') {
    pen.moveTo(a[0] - CROSS_REACH, a[1]);
    pen.lineTo(b[0] + CROSS_REACH, b[1]);
    pen.moveTo(a[0] - CROSS_REACH, b[1]);
    pen.lineTo(b[0] + CROSS_REACH, a[1]);
  } else {
    pen.moveTo(...a);
    pen.lineTo(...b);
  }
  pen.stroke();
}

// ---------- Krampus and his pranks ----------

function drawFigure(pen: Pen, image: HTMLImageElement, x: number, y: number, height: number, isMirrored: boolean, tilt = 0) {
  if (!image.complete || image.naturalWidth === 0) return;
  const width = (height * image.naturalWidth) / image.naturalHeight;
  pen.save();
  pen.translate(x, y);
  pen.rotate(tilt);
  if (isMirrored) pen.scale(-1, 1);
  pen.drawImage(image, -width / 2, -height, width, height);
  pen.restore();
}

/** Smoke in a few shades, drawn once and stamped for every puff. */
let puffs: HTMLCanvasElement[] | null = null;
function getPuffs(): HTMLCanvasElement[] {
  puffs ??= ['#3a322f', '#4b423d', '#5c524c'].map((color) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const pen = canvas.getContext('2d');
    if (!pen) return canvas;
    for (let i = 0; i < 16; i++) {
      const angle = chance(i, 11) * Math.PI * 2;
      const away = chance(i, 12) * 30;
      const [x, y, r] = [64 + Math.cos(angle) * away, 64 + Math.sin(angle) * away, 18 + chance(i, 13) * 16];
      const fill = pen.createRadialGradient(x, y - 4, 0, x, y, r);
      fill.addColorStop(0, `${color}aa`);
      fill.addColorStop(0.6, `${color}55`);
      fill.addColorStop(1, `${color}00`);
      pen.fillStyle = fill;
      pen.fillRect(0, 0, 128, 128);
    }
    return canvas;
  });
  return puffs;
}

const DASH_SECONDS = 2.2;

/** He runs across and leaves a wall of smoke behind. */
function drawSmoke(pen: Pen, { t, k, secondsLeft }: PrankNow, runner: HTMLImageElement) {
  const isBack = secondsLeft % 1 === 0.5;
  const height = isBack ? 0.72 : 0.32;
  const at = (seconds: number) => {
    const along = mix(-6, BOARD_W + 6, seconds / DASH_SECONDS);
    return isBack ? BOARD_W - along : along;
  };
  const images = getPuffs();
  for (let i = 0; i < 54; i++) {
    const born = (i / 54) * DASH_SECONDS;
    const age = t - born;
    const x = at(born);
    if (age < 0 || x < 1 || x > BOARD_W - 1) continue;
    const size = mix(1.6, 5.6 + chance(i, 21) * 2, 1 - Math.exp(-1.6 * age));
    pen.globalAlpha = smooth(age / 0.25) * smooth((1 - k) / 0.28) * 0.95;
    const y = BOARD_H * height + (chance(i, 22) - 0.5) * 11 - age * 0.5;
    pen.save();
    pen.translate(x + (chance(i, 23) - 0.5) * 3 + age * 0.4, y);
    pen.rotate(chance(i, 24) * 6 + age * 0.25);
    pen.drawImage(images[i % images.length], -size, -size, size * 2, size * 2);
    pen.restore();
  }
  pen.globalAlpha = 1;
  if (t < DASH_SECONDS) {
    const hop = Math.abs(Math.sin(t * 11));
    drawFigure(pen, runner, at(t), BOARD_H * height + 6 - hop * 1.4, 13, isBack, Math.sin(t * 11) * 0.1);
  }
}

/** No light but the lantern he carries along the ropes. */
function drawDark(pen: Pen, prank: PrankNow, krampus: HTMLImageElement) {
  const { t, k } = prank;
  const x = mix(3, BOARD_W - 3, smooth(k * 1.06 - 0.03));
  const y = BOARD_H * (0.5 + 0.3 * Math.cos(k * Math.PI * 4));
  const flicker = 1 + 0.025 * Math.sin(t * 31) + 0.02 * Math.sin(t * 17);
  const light = pen.createRadialGradient(x, y, 4, x, y, 12.5 * flicker);
  light.addColorStop(0, 'rgba(255, 176, 70, 0.1)');
  light.addColorStop(0.45, 'rgba(40, 18, 6, 0.25)');
  light.addColorStop(0.75, 'rgba(12, 6, 4, 0.82)');
  light.addColorStop(1, '#070403');
  pen.globalAlpha = fade(prank, 0.22);
  pen.fillStyle = light;
  pen.fillRect(-0.4, -2.2, BOARD_W + 0.8, BOARD_H + 2.6);
  drawFigure(pen, krampus, x, y + 4.5 - Math.abs(Math.sin(t * 9)) * 0.7, 9, false, Math.sin(t * 9) * 0.05);
  pen.globalAlpha = 1;
}

/** Free places all over the board for bridges that aren't there. */
function findFakes(rungs: AmidakujiRung[], holes: AmidakujiHole[], salt: number): AmidakujiRung[] {
  const fakes: AmidakujiRung[] = [];
  for (let i = 0; i < 400 && fakes.length < 6; i++) {
    const row = Math.floor(((fakes.length + chance(i, salt)) / 6) * AMIDAKUJI_ROWS);
    const gap = Math.floor(chance(i, salt + 1) * AMIDAKUJI_GAPS);
    if (canPlaceAmidakujiRung([...rungs, ...fakes], row, gap, holes)) fakes.push({ row, gap });
  }
  return fakes;
}

// ---------- The walk ----------

function getWalkedPoint(stops: LadderStop[], ms: number, ropeY: RopeY): { point: Point; depth: number } {
  const { from, to, t } = getLadderLeg(stops, ms);
  const [x1, x2] = [xOf(from.row), xOf(to.row)];
  if (to.isJump) {
    const [x, lane] = t < 0.5 ? [x1, from.lane] : [x2, to.lane];
    return { point: [x, ropeY(lane, x)], depth: 1 - Math.abs(t - 0.5) * 2 };
  }
  const x = mix(x1, x2, t);
  const y = mix(ropeY(from.lane, x), ropeY(to.lane, x), x1 === x2 ? t : smooth(t));
  return { point: [x, y], depth: 0 };
}

function drawTrail(pen: Pen, { stops, color, isFaded }: LadderWalker, ms: number, ropeY: RopeY) {
  pen.globalAlpha = isFaded ? 0.4 : 1;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.strokeStyle = color;
  pen.lineWidth = 0.75;
  pen.beginPath();
  pen.moveTo(...getWalkedPoint(stops, stops[0].atMs, ropeY).point);
  for (let i = 1; i < stops.length && stops[i - 1].atMs < ms; i++) {
    const [from, to] = [stops[i - 1], stops[i]];
    if (to.isJump) {
      if (to.atMs <= ms) pen.moveTo(xOf(to.row), ropeY(to.lane, xOf(to.row)));
      continue;
    }
    const until = Math.min(ms, to.atMs);
    const count = Math.max(2, Math.ceil(Math.abs(xOf(to.row) - xOf(from.row)) / STEP));
    for (let k = 1; k <= count; k++) {
      pen.lineTo(...getWalkedPoint(stops, mix(from.atMs, until, k / count), ropeY).point);
    }
  }
  pen.stroke();
  pen.globalAlpha = 1;
}

function drawWalker(pen: Pen, { stops, color, face, isWalking }: LadderWalker, ms: number, ropeY: RopeY) {
  const { point, depth } = getWalkedPoint(stops, ms, ropeY);
  // Beside the number and its end, never over them
  const x = Math.max(2.1, Math.min(BOARD_W - 2.1, point[0]));
  pen.save();
  pen.translate(x, point[1]);
  pen.rotate(depth * 5);
  pen.scale(1 - depth, 1 - depth);
  pen.beginPath();
  pen.arc(0, 0, 1.9, 0, Math.PI * 2);
  pen.fillStyle = '#171211';
  pen.fill();
  pen.save();
  pen.clip();
  if (isWalking) {
    const jog = Math.sin(ms / 51);
    pen.translate(0, -Math.abs(jog) * 0.3);
    pen.rotate(jog * 0.12);
  }
  drawFigure(pen, face, 0, 1.75, 3.5, false);
  pen.restore();
  pen.lineWidth = 0.36;
  pen.strokeStyle = color;
  pen.stroke();
  pen.restore();
}

// ---------- One frame ----------

/** Keeps what has to stay the same for as long as a prank lasts. */
export function createLadderField() {
  let fakes: { key: string; rungs: AmidakujiRung[] } | null = null;

  return function drawLadder(pen: Pen, scene: LadderScene, nowMs: number) {
    const { rungs, holes, change, krampus } = scene;
    const t = nowMs / 1000;
    const pranks = getPranksAt(scene.secondsLeft);
    const sinceMs = change ? nowMs - change.atMs : Infinity;
    const ropeY = shapeRopes(scene, pranks, nowMs);
    const isBlow = change?.move === 'BLOW';
    /** The place of a piece among those the last blow has moved, while it isn't hooked in yet. */
    const getFlight = (r: AmidakujiRung) => {
      const index = isBlow ? change.moved.findIndex((m) => isSamePiece(m, r)) : -1;
      return index >= 0 && sinceMs < getHookedMs(index) ? index : -1;
    };
    const hung = rungs.filter((r) => getFlight(r) < 0);

    if (isBlow) change.moved.forEach((r, i) => drawShine(pen, r, ropeY, sinceMs - getHookedMs(i)));
    drawRopes(pen, hung.filter((r) => r.kind === 'CROSS'), ropeY);

    const bridges = pranks.find((p) => p.prank === 'bridges');
    if (bridges) {
      const key = `${bridges.secondsLeft} ${change?.atMs}`;
      if (fakes?.key !== key) fakes = { key, rungs: findFakes(rungs, holes, bridges.secondsLeft) };
      fakes.rungs.forEach((r, i) =>
        drawBridge(pen, poseOf(r, ropeY), 90 + i, clamp((bridges.t - i * 0.16) / 0.9), smooth((bridges.t - 3.5 - i * 0.06) / 1.1))
      );
    }
    hung.forEach((r) => drawPiece(pen, r, poseOf(r, ropeY), ropeY));

    const dragged = change?.move === 'HOLE' ? change.hole : null;
    for (const hole of holes) {
      const isDragged = dragged !== null && hole.row === dragged.to.row && hole.lane === dragged.to.lane;
      if (isDragged && sinceMs < DRAG_MS) continue;
      const x = xOf(hole.row);
      const y = ropeY(hole.lane, x);
      if (isDragged && sinceMs < LADDER_SHINE_MS) {
        pen.beginPath();
        pen.arc(x, y, 2 + 0.25 * Math.sin(sinceMs / 130), 0, Math.PI * 2);
        pen.strokeStyle = `rgba(255, 201, 77, ${0.9 * smooth((LADDER_SHINE_MS - sinceMs) / 900)})`;
        pen.lineWidth = 0.35;
        pen.stroke();
      }
      drawHole(pen, x, y, hole.pair, t + hole.row);
    }
    if (dragged && sinceMs < DRAG_MS) {
      const k = sinceMs / DRAG_MS;
      const placeAt = (way: number): Point => {
        const [x1, x2] = [xOf(dragged.from.row), xOf(dragged.to.row)];
        const y1 = ropeY(dragged.from.lane, x1);
        const y2 = ropeY(dragged.to.lane, x2);
        // It resists: he pulls it along in jerks
        const pulled = smooth(way) + 0.035 * Math.sin(way * Math.PI * 8) * (1 - way);
        return [mix(x1, x2, pulled), mix(y1, y2, pulled) - 2.5 * Math.sin(Math.PI * clamp(way))];
      };
      for (const late of [0.12, 0.06]) {
        pen.globalAlpha = 0.3;
        drawHole(pen, ...placeAt(Math.max(0, k - late)), dragged.from.pair, t, 0.85);
      }
      pen.globalAlpha = 1;
      const [x, y] = placeAt(k);
      drawHole(pen, x, y, dragged.from.pair, t * 2, 1.15);
      const isLeft = dragged.to.row < dragged.from.row;
      drawFigure(pen, krampus.run, x + (isLeft ? -4 : 4), y + 4 - Math.abs(Math.sin(t * 13)) * 0.8, 9.5, isLeft, Math.sin(t * 13) * 0.09);
    }

    if (isBlow) {
      change.moved.forEach((r, i) => {
        if (r.kind === 'CROSS' || sinceMs >= getHookedMs(i)) return;
        const from = poseOf(change.gone[i], ropeY);
        const k = clamp((sinceMs - FLY_AFTER_MS - i * FLY_EVERY_MS) / FLY_MS);
        drawPiece(pen, r, k > 0 ? flyPose(from, poseOf(r, ropeY), k, i) : from, null);
      });
    }

    const { walkers, walkedMs } = scene;
    walkers.forEach((walker) => drawTrail(pen, walker, walkedMs, ropeY));
    walkers.forEach((walker) => drawWalker(pen, walker, walkedMs, ropeY));

    getSwarm(pranks).forEach(({ lane, x, isBack, t: beat }) => {
      const y = ropeY(lane, Math.max(0, Math.min(BOARD_W, x)));
      drawFigure(pen, krampus.run, x, y + 0.9 - Math.abs(Math.sin(beat * 12)) * 0.9, 6.8, isBack, Math.sin(beat * 12) * 0.12);
    });
    pranks.filter((p) => p.prank === 'smoke').forEach((p) => drawSmoke(pen, p, krampus.run));
    pranks.filter((p) => p.prank === 'dark').forEach((p) => drawDark(pen, p, krampus.lantern));
  };
}
