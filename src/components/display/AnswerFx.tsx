import React, { useEffect, useRef } from 'react';
import type { AnswerShow } from '../../logic/gallowsShow';

/*
 * Wind, fire, sparks, dust and grains over the choices. Every particle's place follows from its age
 * alone, so a slow computer skips frames but never plays the show late.
 */

type Look = 'smoke' | 'flame' | 'spark' | 'streak' | 'chip' | 'grain' | 'glint';
interface Particle {
  look: Look;
  /** ms after the burst */
  born: number;
  life: number;
  /** In u (1% of the stage's width), u per second and u per second squared */
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  grow: number;
  alpha: number;
  sway: number;
  spin: number;
  color: string;
}
interface Burst {
  t0: number;
  particles: Particle[];
}
/** The choice it happens to, in u. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Krampus stands on its left (1) or right (-1). */
  dir: 1 | -1;
}

const rand = (from: number, to: number) => from + Math.random() * (to - from);
const many = (count: number, make: (i: number) => Partial<Particle> & Pick<Particle, 'look'>) =>
  Array.from({ length: count }, (_, i): Particle => ({
    born: 0, life: 900, x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 0, size: 1, grow: 0, alpha: 1,
    sway: 0, spin: 0, color: '#fff', ...make(i),
  }));
const inside = (box: Box) => ({ x: box.x + Math.random() * box.w, y: box.y + Math.random() * box.h });

function gust(box: Box): Particle[] {
  const mouth = box.dir === 1 ? box.x : box.x + box.w;
  const middle = box.y + box.h / 2;
  return [
    ...many(70, () => ({
      look: 'streak', born: rand(0, 700), life: rand(350, 700), x: mouth, y: middle + rand(-1.5, 1.5),
      vx: box.dir * rand(80, 150), vy: rand(-16, 13), size: rand(0.08, 0.22), sway: rand(0, 1.4), alpha: rand(0.2, 0.6),
      color: '#e9f3fa',
    })),
    ...many(26, () => ({
      look: 'smoke', born: rand(0, 600), life: rand(700, 1300), x: mouth, y: middle + rand(-1, 1),
      vx: box.dir * rand(35, 95), vy: rand(-12, 8), drag: 1.2, size: rand(1.5, 3), grow: rand(5, 9), alpha: 0.22, color: '#dfe9f2',
    })),
    ...many(34, () => ({
      look: 'chip', born: rand(80, 500), life: rand(900, 1500), ...inside(box), vx: box.dir * rand(35, 80),
      vy: rand(-22, 4), gravity: 34, drag: 0.5, size: rand(0.2, 0.55), spin: rand(-14, 14), color: '#574b46',
    })),
  ];
}

const cough = (box: Box): Particle[] =>
  many(14, () => ({
    look: 'smoke', born: rand(0, 260), life: rand(700, 1200), x: box.dir === 1 ? box.x + 7 : box.x + box.w - 7,
    y: box.y + box.h / 2 + rand(-0.5, 1), vx: box.dir * rand(3, 15), vy: rand(-7, 1), drag: 2.5, size: rand(0.8, 1.6), grow: 3,
    alpha: 0.55, color: '#b9b3ad',
  }));

const sparks = (x: number, y: number, count: number, speed: number): Particle[] =>
  many(count, () => {
    const angle = rand(0, Math.PI * 2);
    const v = speed * rand(0.25, 1);
    return {
      look: 'spark', life: rand(250, 800), x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * 0.25,
      gravity: 60, drag: 1, size: rand(0.12, 0.26), color: Math.random() < 0.4 ? '#fff6cf' : '#ffb338',
    };
  });

const hook = (box: Box): Particle[] =>
  [0.1, 0.9].flatMap((at) => sparks(box.x + box.w * at, box.y + 0.5, 22, 26));

const cut = (box: Box): Particle[] => [
  ...Array.from({ length: 6 }, (_, i) => sparks(box.x + box.w / 2, box.y + (box.h * (i + 0.5)) / 6, 13, 44)).flat(),
  ...many(20, () => ({
    look: 'chip', life: rand(700, 1200), x: box.x + box.w / 2, y: box.y + Math.random() * box.h, vx: rand(-24, 24), vy: rand(-26, 2),
    gravity: 75, size: rand(0.2, 0.6), spin: rand(-16, 16), color: '#6b5d57',
  })),
];

function burn(box: Box): Particle[] {
  /** The front crosses the board while it burns away. */
  const front = (at: number) => (box.dir === 1 ? box.x + box.w * at : box.x + box.w * (1 - at));
  return [
    ...many(300, (i) => {
      const at = i / 300;
      return {
        look: 'flame', born: at * 1150 + rand(-60, 60), life: rand(380, 760), x: front(at) + rand(-3.2, 3.2),
        y: box.y + rand(0.15, 1.05) * box.h, vx: rand(-3, 3) + box.dir * 2.5, vy: rand(-21, -8), size: rand(1.5, 3.4), grow: -2,
        sway: rand(0.2, 0.9), alpha: rand(0.45, 0.85),
      };
    }),
    ...many(60, () => {
      const at = Math.random();
      return {
        look: 'spark', born: at * 1150, life: rand(700, 1500), x: front(at), y: box.y + Math.random() * box.h, vx: rand(-6, 6),
        vy: rand(-28, -9), gravity: -3, drag: 0.6, sway: 1.2, size: rand(0.1, 0.22), color: '#ffb04a',
      };
    }),
    ...many(26, () => {
      const at = Math.random();
      return {
        look: 'smoke', born: at * 1150 + 200, life: rand(900, 1500), x: front(at), y: box.y, vx: rand(-3, 3), vy: rand(-15, -7),
        size: rand(2, 3.5), grow: 4.5, alpha: 0.3, color: '#4a423e',
      };
    }),
  ];
}

/** The board loses its grains from the right end on, and a wind that nobody feels takes them along. */
const crumble = (box: Box): Particle[] =>
  many(520, (i) => {
    const at = i / 520;
    return {
      look: 'grain', born: at * 1150 + rand(-90, 90), life: rand(700, 1700), x: box.x + box.w * (1 - at) + rand(-1.5, 1.5),
      y: box.y + Math.random() * box.h, vx: rand(4, 26), vy: rand(-15, 1), gravity: -5, sway: rand(0.1, 0.9), size: rand(0.1, 0.34),
      color: ['#5b4d47', '#3a3330', '#8b7a70', '#8d101b', '#d8c9b4'][i % 5],
    };
  });

/** The same grains find their way back, all at once. */
const gather = (box: Box): Particle[] => [
  ...many(340, () => {
    const life = rand(420, 900);
    const [vx, vy] = [rand(-46, -12), rand(4, 30)];
    const to = inside(box);
    return {
      look: 'grain', life, x: to.x - (vx * life) / 1000, y: to.y - (vy * life) / 1000, vx, vy, size: rand(0.12, 0.34), sway: 0.3,
      color: Math.random() < 0.5 ? '#ffe08a' : '#8fe08a',
    };
  }),
  ...many(30, () => ({
    look: 'glint', born: rand(500, 900), life: rand(500, 1000), ...inside(box), vy: rand(-8, -1), size: rand(0.3, 0.8),
    spin: rand(-5, 5), color: '#d9ffb0',
  })),
];

const shine = (box: Box, isReal: boolean): Particle[] => [
  ...(isReal ? sparks(box.x + box.w / 2, box.y + box.h / 2, 90, 80) : []),
  ...many(isReal ? 90 : 40, () => ({
    look: 'glint', born: rand(0, 700), life: rand(900, 2000), x: box.x + rand(-0.05, 1.05) * box.w, y: box.y + rand(-0.4, 0.9) * box.h,
    vx: rand(-5, 5), vy: rand(-14, -2), gravity: 9, sway: 0.8, size: rand(0.35, 0.9), spin: rand(-5, 5), color: '#ffe08a',
  })),
];

const thud = (box: Box): Particle[] => [
  ...sparks(box.x + box.w * 0.96, box.y + 1, 18, 26),
  ...many(10, () => ({
    look: 'smoke', life: 900, x: box.x + box.w * 0.96, y: box.y + 1, vx: rand(-9, 9), vy: rand(-5, 6), drag: 2, size: 1, grow: 3,
    alpha: 0.35, color: '#8b8078',
  })),
];

/** What bursts at this moment of the show, and on which choices. */
function getBurst(show: AnswerShow, ms: number): { keys: string[]; make: (box: Box) => Particle[] } | null {
  const hit = show.turns.find((turn) => turn.hitMs === ms);
  if (hit) {
    const keys = hit.alsoKey ? [hit.key, hit.alsoKey] : [hit.key];
    if (hit.kind === 'cough') return { keys, make: cough };
    if (hit.kind === 'undo') return { keys, make: gather };
    const make = { blow: gust, chains: hook, axe: cut, fire: burn, snap: crumble }[show.trick];
    return { keys, make };
  }
  const wrongKey = show.finalists.find((key) => key !== show.rightKey)!;
  if (ms === show.fake?.atMs) return { keys: [wrongKey], make: (box) => shine(box, false) };
  if (ms === show.rightMs) return { keys: [show.rightKey], make: (box) => shine(box, true) };
  if (ms === show.dropMs) return { keys: [wrongKey], make: thud };
  return null;
}

/** Soft round pictures, drawn once and stamped for every particle. */
const softCache = new Map<string, HTMLCanvasElement>();
function getSoft(name: string, stops: Array<[number, string]>): HTMLCanvasElement {
  const known = softCache.get(name);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  if (pen) {
    const fill = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 64, 64);
  }
  softCache.set(name, canvas);
  return canvas;
}
const getSmoke = (color: string) => getSoft(color, [[0, `${color}ff`], [0.45, `${color}88`], [1, `${color}00`]]);
/** Fire cools from white to red as it rises. */
const FLAMES: Array<[string, Array<[number, string]>]> = [
  ['flame-0', [[0, '#fffbe0ff'], [0.3, '#ffd75acc'], [0.65, '#ff8a1e66'], [1, '#ff5a0000']]],
  ['flame-1', [[0, '#ffe28aff'], [0.35, '#ff9a26cc'], [0.7, '#f2480f55'], [1, '#d4200000']]],
  ['flame-2', [[0, '#ff9430dd'], [0.45, '#dd3a0d88'], [1, '#8a100000']]],
];

function draw(pen: CanvasRenderingContext2D, p: Particle, age: number, u: number) {
  const t = age / 1000;
  const left = 1 - age / p.life;
  const glide = p.drag > 0 ? (1 - Math.exp(-p.drag * t)) / p.drag : t;
  const x = (p.x + p.vx * glide + Math.sin(t * 7 + p.born) * p.sway) * u;
  const y = (p.y + p.vy * glide + (p.gravity * t * t) / 2) * u;
  const size = Math.max(0.05, p.size + p.grow * t) * u;
  switch (p.look) {
    case 'smoke':
      pen.globalAlpha = p.alpha * left * Math.min(1, age / 90);
      pen.drawImage(getSmoke(p.color), x - size, y - size, size * 2, size * 2);
      return;
    case 'flame': {
      const [name, stops] = FLAMES[left > 0.62 ? 0 : left > 0.32 ? 1 : 2];
      pen.globalAlpha = p.alpha * Math.min(1, left * 1.8) * Math.min(1, age / 70);
      pen.drawImage(getSoft(name, stops), x - size * 0.8, y - size * 1.25, size * 1.6, size * 2.5);
      return;
    }
    case 'spark':
    case 'streak': {
      const stretch = p.look === 'spark' ? 0.022 : 0.055;
      const slow = Math.exp(-p.drag * t);
      pen.globalAlpha = p.alpha * Math.min(1, left * 2) * (p.look === 'streak' ? Math.min(1, age / 80) : 1);
      pen.strokeStyle = p.color;
      pen.lineWidth = p.size * u;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x - p.vx * slow * stretch * u, y - (p.vy * slow + p.gravity * t) * stretch * u);
      pen.stroke();
      return;
    }
    case 'grain':
      pen.globalAlpha = p.alpha * Math.min(1, left * 2.5);
      pen.fillStyle = p.color;
      pen.fillRect(x, y, size, size);
      return;
    default: {
      pen.globalAlpha = p.alpha * Math.min(1, left * 3);
      pen.fillStyle = p.color;
      pen.save();
      pen.translate(x, y);
      pen.rotate(p.spin * t);
      // Seen from the side while it tumbles
      pen.scale(1, Math.abs(Math.cos(p.spin * t * 1.7)) * 0.85 + 0.15);
      pen.beginPath();
      if (p.look === 'chip') {
        pen.moveTo(-size, -size * 0.6);
        pen.lineTo(size * 0.8, -size * 0.8);
        pen.lineTo(size, size * 0.5);
        pen.lineTo(-size * 0.4, size * 0.9);
      } else {
        for (let i = 0; i < 8; i++) {
          const reach = i % 2 ? size * 0.22 : size;
          pen.lineTo(Math.cos((i * Math.PI) / 4) * reach, Math.sin((i * Math.PI) / 4) * reach);
        }
      }
      pen.fill();
      pen.restore();
    }
  }
}

const isGlowing = (p: Particle) => p.look === 'flame' || p.look === 'spark' || p.look === 'glint';

export const AnswerFx: React.FC<{ show: AnswerShow; ms: number }> = ({ show, ms }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bursts = useRef<Burst[]>([]);
  const frame = useRef(0);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const pen = canvas?.getContext('2d');
    const burst = getBurst(show, ms);
    const boards = (burst?.keys ?? []).flatMap(
      (key) => canvas?.parentElement?.querySelector(`[data-choice="${key}"]`) ?? []
    );
    if (!canvas || !pen || !burst || boards.length === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const stage = canvas.getBoundingClientRect();
    const toU = 100 / stage.width;
    const t0 = performance.now();
    for (const board of boards) {
      const rect = board.getBoundingClientRect();
      const particles = burst.make({
        x: (rect.left - stage.left) * toU,
        y: (rect.top - stage.top) * toU,
        w: rect.width * toU,
        h: rect.height * toU,
        dir: board.classList.contains('is-mirrored') ? -1 : 1,
      });
      bursts.current.push({ t0, particles });
    }
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;

    const paint = () => {
      const now = performance.now();
      const u = canvas.width / 100;
      pen.globalCompositeOperation = 'source-over';
      pen.globalAlpha = 1;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      pen.lineCap = 'round';
      bursts.current = bursts.current.filter(({ t0, particles }) =>
        particles.some((p) => now - t0 < p.born + p.life)
      );
      for (const glowing of [false, true]) {
        pen.globalCompositeOperation = glowing ? 'lighter' : 'source-over';
        for (const { t0, particles } of bursts.current) {
          for (const p of particles) {
            const age = now - t0 - p.born;
            if (isGlowing(p) === glowing && age >= 0 && age < p.life) draw(pen, p, age, u);
          }
        }
      }
      if (bursts.current.length > 0) frame.current = window.requestAnimationFrame(paint);
    };
    window.cancelAnimationFrame(frame.current);
    paint();
  }, [show.key, ms]);

  return <canvas ref={canvasRef} className="as-fx" aria-hidden="true" />;
};
