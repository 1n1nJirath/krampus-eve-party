import React, { useEffect, useRef } from 'react';
import type { GameStage } from '../../types/game';
import {
  getNextPlace,
  getCurrentStop,
  type Journey,
  JOURNEY_MS,
  JOURNEY_STAGES,
  PLACES,
  stopOf,
} from '../../logic/journey';
import {
  crossShare,
  curtainShare,
  ease,
  getRestView,
  getRideRoad,
  getRideView,
  lineShare,
  MAP_H,
  MAP_W,
  paintingShare,
  PLACE_AT,
  PLACE_H,
  PLACE_W,
  pointOn,
  ROADS,
  STOPS,
  type View,
} from '../../logic/journeyFilm';
import '../../styles/journeyMap.css';

const MAP_SRC = '/assets/art/krampus-map.webp';
/** The painting that each engraving turns into */
const PAINTINGS = [
  '/assets/art/bg-lobby.webp',
  '/assets/art/bg-game1-doors.webp',
  '/assets/art/bg-game2-chrono.webp',
  '/assets/art/bg-game3-toy.webp',
  '/assets/art/bg-game4-lms.webp',
];
const NAMES = ['คฤหาสน์ข้า', ...JOURNEY_STAGES.map((stage) => PLACES[stage].name)];
const TITLE = 'ยินดีต้อนรับสู่ดินแดนของข้า~';
const TITLE_LINES = [
  '3 ที่แรก กอบโกยเงินไปให้เต็มที่',
  'ที่สุดท้าย เอาเงินมาแลกขั้นบันได ใครยึดบัลลังก์ข้าได้ก่อน ชนะ!',
];
const INK = '#38200f';
const RED = '#a3141a';

const images = new Map<string, HTMLImageElement>();
function loadImage(src: string): HTMLImageElement {
  let image = images.get(src);
  if (!image) {
    image = new Image();
    image.src = src;
    images.set(src, image);
  }
  return image;
}
const isReady = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;

/** A painting with soft edges, so that it comes up out of its engraving. */
const softPaintings = new Map<string, HTMLCanvasElement>();
function getSoftPainting(src: string): HTMLCanvasElement | null {
  const image = loadImage(src);
  if (!isReady(image)) return null;
  let canvas = softPaintings.get(src);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = 1360;
    canvas.height = 764;
    const c = canvas.getContext('2d')!;
    c.drawImage(image, 0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = 'destination-in';
    c.setTransform(canvas.width / 2, 0, 0, canvas.height / 2, canvas.width / 2, canvas.height / 2);
    const fade = c.createRadialGradient(0, 0, 0.62, 0, 0, 1.04);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    c.fillStyle = fade;
    c.fillRect(-1, -1, 2, 2);
    softPaintings.set(src, canvas);
  }
  return canvas;
}

type Point = readonly [number, number];

/** The red line. A second, thinner pass gives it the uneven weight of a brush. */
function drawLine(c: CanvasRenderingContext2D, points: Point[], strength = 1) {
  if (points.length < 2) return;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = RED;
  c.globalAlpha = 0.82 * strength;
  c.lineWidth = 13;
  c.stroke();
  c.globalAlpha = 0.5 * strength;
  c.lineWidth = 5;
  c.strokeStyle = '#5f0a0f';
  c.stroke();
  c.globalAlpha = 1;
}

/** The X on a stop, stroke by stroke. */
function drawCross(c: CanvasRenderingContext2D, [x, y]: Point, share: number, strength = 1) {
  const r = 34;
  const strokes: Array<[number, number, number, number]> = [
    [x - r, y - r * 0.8, x + r, y + r * 0.85],
    [x + r * 0.9, y - r * 0.95, x - r * 0.95, y + r * 0.8],
  ];
  strokes.forEach(([x1, y1, x2, y2], i) => {
    const t = Math.min(1, Math.max(0, share * 2 - i));
    if (t === 0) return;
    drawLine(
      c,
      [
        [x1, y1],
        [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t],
      ],
      strength
    );
  });
}

/** Sharp up to this zoom */
const WORD_SCALE = 2;
const words = new Map<string, HTMLCanvasElement>();

/** Lettering in ink. Each text is drawn once and kept, because its glow is slow to draw every frame. */
function getWords(text: string, size: number): HTMLCanvasElement {
  const key = `${size} ${text}`;
  const kept = words.get(key);
  if (kept) return kept;
  const font = `${size}px Itim, 'IBM Plex Sans Thai Looped', sans-serif`;
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  c.font = font;
  canvas.width = Math.ceil((c.measureText(text).width + size) * WORD_SCALE);
  canvas.height = Math.ceil(size * 2.2 * WORD_SCALE);
  c.scale(WORD_SCALE, WORD_SCALE);
  c.font = font;
  c.textBaseline = 'middle';
  // A little of the paper's own light around the letters keeps them readable over the drawing
  c.shadowColor = 'rgba(244, 222, 170, 0.95)';
  c.shadowBlur = size * 0.3 * WORD_SCALE;
  c.fillStyle = INK;
  c.fillText(text, size / 2, size * 1.1);
  c.fillText(text, size / 2, size * 1.1);
  c.shadowBlur = 0;
  c.strokeStyle = INK;
  c.lineWidth = size * 0.022;
  c.strokeText(text, size / 2, size * 1.1);
  if (document.fonts.check(`${size}px Itim`, text)) words.set(key, canvas);
  return canvas;
}

function drawWords(
  c: CanvasRenderingContext2D,
  text: string,
  [x, y]: Point,
  size: number,
  isCentred = false
) {
  const canvas = getWords(text, size);
  const w = canvas.width / WORD_SCALE;
  const h = canvas.height / WORD_SCALE;
  c.drawImage(canvas, x - (isCentred ? w / 2 : size / 2), y - h / 2, w, h);
}

interface Scene {
  stop: number;
  /** The stop where the red line ended when the map was last at rest */
  reached: number;
  target: number;
  cleared: number[];
  journey: Journey | null;
  hasTitle: boolean;
}

function drawFrame(c: CanvasRenderingContext2D, scene: Scene, ms: number, now: number) {
  const { width, height } = c.canvas;
  const { journey, stop, reached, target, cleared } = scene;
  const road = journey ? getRideRoad(journey) : null;
  const aspect = width / height;
  const view: View =
    journey && road ? getRideView(journey, road, ms, aspect) : getRestView(stop, target, aspect);
  const zoom = width / view.span;

  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#120a06';
  c.fillRect(0, 0, width, height);
  c.setTransform(zoom, 0, 0, zoom, width / 2 - view.x * zoom, height / 2 - view.y * zoom);
  const map = loadImage(MAP_SRC);
  if (isReady(map)) c.drawImage(map, 0, 0, MAP_W, MAP_H);

  c.lineCap = 'round';
  c.lineJoin = 'round';

  const share = journey ? lineShare(ms) : 0;
  const tip = road ? Math.floor(share * (road.length - 1)) : 0;

  // Roads not taken yet: a faint pencil trail, which the red line covers as it goes
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.setLineDash([3, 20]);
  c.globalAlpha = 0.55;
  const isOnRide = (i: number) => journey !== null && i >= journey.from && i < journey.to;
  const untaken = ROADS.filter((_, i) => i >= stop && !isOnRide(i));
  if (road && journey && journey.to > journey.from) untaken.push(road.slice(tip));
  untaken.forEach((points) => {
    c.beginPath();
    points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  });
  c.setLineDash([]);
  c.globalAlpha = 1;

  c.globalCompositeOperation = 'multiply';
  // Places that the GM skipped come up softly; everything travelled before is simply there
  const strengthOf = (n: number) => (n > reached ? ease(ms / 600) : 1);
  ROADS.slice(0, stop).forEach((points, i) => drawLine(c, points, strengthOf(i + 1)));
  STOPS.forEach((at, n) => {
    if (n <= stop || cleared.includes(n)) drawCross(c, at, 1, strengthOf(n));
  });
  if (road && journey) {
    if (share > 0) drawLine(c, [...road.slice(0, tip + 1), pointOn(road, share)]);
    drawCross(c, STOPS[journey.to], crossShare(ms));
  } else if (target !== stop) {
    // A ring around the next X, drawn over and over
    const turn = (now / 2600) % 1;
    c.strokeStyle = RED;
    c.lineWidth = 8;
    c.globalAlpha = 0.85 * Math.min(1, (1 - turn) * 4);
    c.beginPath();
    c.ellipse(...STOPS[target], 62, 46, -0.12, -2.2, -2.2 + Math.PI * 2.08 * Math.min(1, turn * 2.2));
    c.stroke();
    c.globalAlpha = 1;
  }
  c.globalCompositeOperation = 'source-over';

  NAMES.forEach((name, n) => {
    drawWords(c, name, [PLACE_AT[n][0], PLACE_AT[n][1] - PLACE_H / 2 - 32], 62, true);
  });
  if (scene.hasTitle && (!journey || ms < 600)) {
    c.globalAlpha = journey ? 1 - ease(ms / 600) : 1;
    drawWords(c, TITLE, [150, 190], 112);
    TITLE_LINES.forEach((line, i) => drawWords(c, line, [156, 306 + i * 74], 50));
    c.globalAlpha = 1;
  }

  const paint = journey ? paintingShare(ms) : 0;
  if (journey && paint > 0) {
    const [x, y] = PLACE_AT[journey.to];
    const src = PAINTINGS[journey.to];
    const soft = getSoftPainting(src);
    if (soft) {
      c.globalAlpha = paint;
      c.drawImage(soft, x - PLACE_W / 2, y - PLACE_H / 2, PLACE_W, PLACE_H);
      // The corners follow once the frame is about to be filled
      c.globalAlpha = Math.max(0, paint * 3 - 2);
      c.drawImage(loadImage(src), x - PLACE_W / 2, y - PLACE_H / 2, PLACE_W, PLACE_H);
      c.globalAlpha = 1;
    }
  }

  // Candlelight: a warm pool that breathes, and a dark room around it
  c.setTransform(1, 0, 0, 1, 0, 0);
  const flicker =
    0.5 + 0.25 * Math.sin(now / 410) + 0.15 * Math.sin(now / 173 + 1) + 0.1 * Math.sin(now / 97);
  const r = Math.hypot(width, height) / 2;
  const light = c.createRadialGradient(
    width * 0.47, height * 0.45, r * 0.25,
    width / 2, height / 2, r * (1.05 + 0.03 * flicker)
  );
  light.addColorStop(0, `rgba(255, 178, 84, ${0.05 + 0.035 * flicker})`);
  light.addColorStop(0.55, 'rgba(90, 40, 12, 0.1)');
  light.addColorStop(1, `rgba(14, 6, 4, ${0.72 - 0.05 * flicker})`);
  c.fillStyle = light;
  c.fillRect(0, 0, width, height);
}

interface JourneyMapProps {
  clearedStages: GameStage[];
  mapStop?: number;
  journey?: Journey | null;
  hasTitle?: boolean;
}

/** Krampus's old map. On a ride a red line runs to the next X, as in old adventure films. */
export const JourneyMap: React.FC<JourneyMapProps> = ({
  clearedStages,
  mapStop,
  journey = null,
  hasTitle = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const next = getNextPlace(clearedStages);
  const reached = getCurrentStop(clearedStages, mapStop);
  const stop = journey?.from ?? reached;
  const target = journey?.to ?? (next ? stopOf(next) : stop);
  const cleared = clearedStages.map(stopOf).filter((n) => n > 0);
  const scene = useRef<Scene>({ stop, reached, target, cleared, journey, hasTitle });
  scene.current = { stop, reached, target, cleared, journey, hasTitle };

  useEffect(() => {
    loadImage(MAP_SRC);
    loadImage(PAINTINGS[target]);
    void document.fonts?.load('62px Itim', NAMES.join(''));
  }, [target]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !c) return;
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2, 1920 / Math.max(1, canvas.clientWidth));
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const ms = Math.min(JOURNEY_MS, Math.max(0, now - start));
      drawFrame(c, scene.current, ms, now);
      if (scene.current.journey) canvas.style.opacity = String(curtainShare(ms));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [journey]);

  return <canvas ref={canvasRef} className="jm-map" aria-hidden="true" />;
};
