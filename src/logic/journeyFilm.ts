import { ARRIVE_MS, type Journey, JOURNEY_MS, LINE_FROM_MS, LINE_TO_MS } from './journey';

/** Size of `krampus-map.webp`; every place below is in its pixels. */
export const MAP_W = 3200;
export const MAP_H = 1800;
/** The engravings on the map, which have the shape of the paintings they turn into */
export const PLACE_W = 680;
export const PLACE_H = 382;

type Point = readonly [x: number, y: number];

/** Middle of each engraving: the mansion, then the four places. */
export const PLACE_AT: Point[] = [
  [560, 1270],
  [1130, 800],
  [1640, 1290],
  [2140, 690],
  [2720, 1040],
];

/** Where the X of each stop is marked. */
export const STOPS: Point[] = [
  [560, 1480],
  [1130, 1010],
  [1640, 1500],
  [2140, 900],
  [2720, 1250],
];

const BENDS: Array<[Point, Point]> = [
  [[960, 1540], [800, 1120]],
  [[1350, 960], [1060, 1640]],
  [[2140, 1590], [1880, 1030]],
  [[2420, 960], [2200, 1330]],
];

const STEPS = 120;

/** Each road as evenly spaced points, so the line grows at one speed. */
export const ROADS: Point[][] = BENDS.map(([b, c], i) => {
  const a = STOPS[i];
  const d = STOPS[i + 1];
  const curve = Array.from({ length: 400 }, (_, k): Point => {
    const t = k / 399;
    const u = 1 - t;
    const mix = (n: 0 | 1) =>
      u ** 3 * a[n] + 3 * u * u * t * b[n] + 3 * u * t * t * c[n] + t ** 3 * d[n];
    return [mix(0), mix(1)];
  });
  const far = [0];
  for (let k = 1; k < curve.length; k++) {
    far.push(far[k - 1] + Math.hypot(curve[k][0] - curve[k - 1][0], curve[k][1] - curve[k - 1][1]));
  }
  let k = 0;
  return Array.from({ length: STEPS + 1 }, (_, n): Point => {
    const target = (far[far.length - 1] * n) / STEPS;
    while (k < curve.length - 2 && far[k + 1] < target) k++;
    const t = (target - far[k]) / (far[k + 1] - far[k]);
    return [
      curve[k][0] + (curve[k + 1][0] - curve[k][0]) * t,
      curve[k][1] + (curve[k + 1][1] - curve[k][1]) * t,
    ];
  });
});

/** The road of a whole ride, which may pass other stops or go back. */
export function getRideRoad({ from, to }: Journey): Point[] {
  const roads = ROADS.slice(Math.min(from, to), Math.max(from, to));
  const road = roads.flatMap((points, i) => (i ? points.slice(1) : points));
  if (!road.length) return [STOPS[to], STOPS[to]];
  return from > to ? road.reverse() : road;
}

export function pointOn(road: Point[], share: number): Point {
  const at = Math.min(1, Math.max(0, share)) * (road.length - 1);
  const i = Math.min(road.length - 2, Math.floor(at));
  const t = at - i;
  return [
    road[i][0] + (road[i + 1][0] - road[i][0]) * t,
    road[i][1] + (road[i + 1][1] - road[i][1]) * t,
  ];
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
/** Starts and stops without a jerk, in speed and in acceleration. */
export const ease = (n: number) => {
  const t = clamp01(n);
  return t * t * t * (t * (6 * t - 15) + 10);
};
const between = (ms: number, from: number, to: number) => clamp01((ms - from) / (to - from));

/** How much of the red line is drawn. */
export const lineShare = (ms: number) => {
  const t = between(ms, LINE_FROM_MS, LINE_TO_MS);
  return t * t * (3 - 2 * t);
};
/** How much of the X at the end is drawn. */
export const crossShare = (ms: number) => between(ms, LINE_TO_MS - 60, LINE_TO_MS + 320);
/** How far the engraving has turned into the painting. */
export const paintingShare = (ms: number) => ease(between(ms, LINE_TO_MS + 250, ARRIVE_MS - 100));
/** The last frames dissolve into the room. */
export const curtainShare = (ms: number) => 1 - ease(between(ms, JOURNEY_MS - 700, JOURNEY_MS));

/** What the view shows: the middle, and how many map pixels it is wide. */
export interface View {
  x: number;
  y: number;
  span: number;
}

/** Keeps the view inside the map. `aspect` is width / height of the screen. */
export function fitView({ x, y, span }: View, aspect: number): View {
  const w = Math.min(span, MAP_W, MAP_H * aspect);
  const h = w / aspect;
  return {
    span: w,
    x: Math.min(MAP_W - w / 2, Math.max(w / 2, x)),
    y: Math.min(MAP_H - h / 2, Math.max(h / 2, y)),
  };
}

/** The view at rest: the whole map, or on a phone the road from here to the next place. */
export function getRestView(stop: number, target: number, aspect: number): View {
  if (aspect > 1.4) return fitView({ x: MAP_W / 2, y: MAP_H / 2, span: MAP_W }, aspect);
  const [a, b] = [PLACE_AT[stop], PLACE_AT[target]];
  const span = Math.max(PLACE_W * 1.15, Math.abs(a[0] - b[0]) + PLACE_W * 1.12);
  return fitView({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, span }, aspect);
}

/** The camera of the ride: moves in, follows the tip of the line, then goes into the engraving. */
export function getRideView(journey: Journey, road: Point[], ms: number, aspect: number): View {
  const rest = getRestView(journey.from, journey.to, aspect);
  const close = aspect > 1.4 ? 1560 : 1000;
  // The mean of the tip over a second: the camera trails, and never shakes on a bend
  let x = 0;
  let y = 0;
  const N = 13;
  for (let i = 0; i < N; i++) {
    const [px, py] = pointOn(road, lineShare(ms + (i / (N - 1) - 0.35) * 1000));
    x += px / N;
    y += (py - 90) / N;
  }
  const moveIn = ease(between(ms, 0, 1500));
  const follow = {
    x: rest.x + (x - rest.x) * moveIn,
    y: rest.y + (y - rest.y) * moveIn,
    span: rest.span * (close / rest.span) ** moveIn,
  };
  const [tx, ty] = PLACE_AT[journey.to];
  const dive = ease(between(ms, LINE_TO_MS - 350, ARRIVE_MS + 150));
  const end = Math.min(PLACE_W, PLACE_H * aspect) * 0.97;
  // Slow drift afterwards, so the painting is never a still
  const drift = 1 - 0.05 * between(ms, ARRIVE_MS - 200, JOURNEY_MS);
  return fitView(
    {
      x: follow.x + (tx - follow.x) * dive,
      y: follow.y + (ty - follow.y) * dive,
      span: follow.span * (end / follow.span) ** dive * drift,
    },
    aspect
  );
}
