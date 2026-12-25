import React, { useEffect, useLayoutEffect, useRef } from 'react';
import type { AnswerShow, AnswerTrick, AnswerTurn } from '../../logic/gallowsShow';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX, type SfxName } from '../../utils/sound';
import { AnswerFx } from './AnswerFx';
import '../../styles/answerTricks.css';

type Css = React.CSSProperties & Record<`--${string}`, string | number>;

const SOUNDS: Record<AnswerTrick, { windUp: SfxName; hit: SfxName }> = {
  blow: { windUp: 'trick-inhale', hit: 'choice-scatter' },
  chains: { windUp: 'chains', hit: 'chain-yank' },
  axe: { windUp: 'axe-air', hit: 'axe-swing' },
  fire: { windUp: 'trick-inhale', hit: 'fire-burst' },
  snap: { windUp: 'snap-ready', hit: 'finger-snap' },
};
const JOKE_SOUNDS: Record<Exclude<AnswerTurn['kind'], 'hit'>, { windUp: SfxName; hit: SfxName }> = {
  cough: { windUp: 'trick-inhale', hit: 'trick-pant' },
  return: { windUp: 'trick-slide', hit: 'chain-yank' },
  undo: { windUp: 'snap-rewind', hit: 'snap-return' },
};

/** Krampus does it himself, next to the choice, or leaves it to his tools and enjoys the show. */
const KRAMPUS: Record<AnswerTrick, { src: string; isWatching: boolean }> = {
  blow: { src: KRAMPUS_SPRITES.lantern, isWatching: false },
  chains: { src: KRAMPUS_SPRITES.key, isWatching: true },
  axe: { src: KRAMPUS_SPRITES.cinema, isWatching: true },
  fire: { src: KRAMPUS_SPRITES.chase, isWatching: false },
  snap: { src: KRAMPUS_SPRITES.hourglass, isWatching: true },
};

/** Every moment of the show, for `useBeats`. */
export const getAnswerBeats = (show: AnswerShow): number[] => [
  ...show.turns.flatMap((turn) => [turn.atMs, turn.hitMs]),
  show.duelMs,
  ...show.swapsMs,
  ...show.lights.map((light) => light.atMs),
  ...(show.fake ? [show.fake.atMs, show.fake.endMs] : []),
  show.darkMs,
  ...(show.fetchMs === null ? [] : [show.fetchMs]),
  show.rightMs,
  show.dropMs,
  show.resultMs,
];

/** Where the show stands. */
export interface AnswerMoment {
  gone: string[];
  /** These have just come back, all at once. */
  restored: string[];
  target: (AnswerTurn & { turn: number; isHit: boolean }) | null;
  /** The room has closed in on the last two. */
  isDuel: boolean;
  swaps: number;
  litKey: string | null;
  /** The wrong one has won, or has just lost again. */
  fake: 'on' | 'off' | null;
  isDark: boolean;
  /** The right choice was taken as well, and stands between the last two now. */
  isFetched: boolean;
  isRightShown: boolean;
  isDropped: boolean;
}

/** `ms` is the time of the last beat that has passed: below 0 before the first, Infinity afterwards. */
export function getAnswerMoment(show: AnswerShow, ms: number): AnswerMoment {
  const isDuel = ms >= show.duelMs && ms < show.resultMs;
  const turn = show.turns.filter((t) => t.atMs <= ms).length - 1;
  const current = turn >= 0 && ms < show.duelMs ? show.turns[turn] : null;
  const isHit = current !== null && ms >= current.hitMs;
  const isBack = current?.kind === 'return' && !isHit;
  const isDark = ms >= show.darkMs && ms < show.rightMs;
  const isFetched = show.fetchMs !== null && ms >= show.fetchMs;
  const undoMs = show.turns.find((t) => t.kind === 'undo' && t.hitMs <= ms)?.hitMs ?? -1;
  const keysOf = (turns: AnswerTurn[]) => turns.flatMap((t) => (t.alsoKey ? [t.key, t.alsoKey] : [t.key]));
  return {
    gone: keysOf(show.turns.filter((t) => t.kind === 'hit' && t.hitMs <= ms && t.hitMs > undoMs))
      .filter((key) => !(isBack && key === current?.key))
      .filter((key) => !(isFetched && key === show.rightKey)),
    restored: current?.kind === 'undo' && isHit ? keysOf([current]) : [],
    target: current && { ...current, turn, isHit },
    isDuel,
    swaps: show.swapsMs.filter((at) => at <= ms).length,
    litKey:
      isDuel && ms < show.darkMs ? (show.lights.filter((l) => l.atMs <= ms).pop()?.key ?? null) : null,
    fake:
      show.fake && ms >= show.fake.atMs && ms < show.darkMs ? (ms < show.fake.endMs ? 'on' : 'off') : null,
    isDark,
    isFetched,
    isRightShown: ms >= show.rightMs,
    isDropped: ms >= show.dropMs,
  };
}

function getSoundsAt(show: AnswerShow, ms: number, hasSurvivor: boolean): SfxName[] {
  const turn = show.turns.find((t) => t.atMs === ms || t.hitMs === ms);
  if (turn) {
    const { windUp, hit } = turn.kind === 'hit' ? SOUNDS[show.trick] : JOKE_SOUNDS[turn.kind];
    return [ms === turn.atMs ? windUp : hit];
  }
  if (ms === show.duelMs) return ['trick-heartbeat'];
  if (show.swapsMs.includes(ms)) return ['axe-air'];
  if (show.lights.some((light) => light.atMs === ms)) return ['wheel-peg'];
  if (ms === show.fake?.atMs) return ['choice-right'];
  if (ms === show.fake?.endMs) return ['trick-scratch', 'elf-giggle'];
  if (ms === show.darkMs) return ['blackout-hit'];
  if (ms === show.fetchMs) return ['trick-slide', 'elf-giggle'];
  if (ms === show.rightMs) return ['choice-right'];
  if (ms === show.dropMs) return ['slam-light'];
  if (ms === show.resultMs) return [hasSurvivor ? 'win-gallows' : 'lose-gallows'];
  return [];
}

export function useAnswerSounds(show: AnswerShow | null, ms: number, hasSurvivor: boolean) {
  useEffect(() => {
    if (show) getSoundsAt(show, ms, hasSurvivor).forEach((name) => soundFX.play(name));
  }, [show?.key, ms]);
}

/** What Krampus says about it. */
function getSpeech(show: AnswerShow, moment: AnswerMoment): string | null {
  const { target } = moment;
  if (target) {
    const before = show.turns[target.turn - 1];
    if (target.kind === 'cough') return target.isHit ? 'แค่ก ๆ ๆ~' : null;
    if (target.kind === 'return') return target.isHit ? 'ไม่คืนให้หรอก~' : 'อ้าว กลับมาทำไมเนี่ย~';
    if (target.kind === 'undo') return target.isHit ? 'กลับมาให้หมด!' : 'อ๊ะ เหมือนข้าจำผิด~';
    if (show.trick === 'snap') {
      if (target.alsoKey) return target.isHit ? 'หายไปสองเลย~' : 'เอาจริงละนะ~';
      if (before) return target.isHit ? null : 'อีกสักทีสิ~';
      return target.isHit ? 'อันนี้ไม่ใช่แน่นอน เชื่อข้าสิ~' : 'แค่ข้าดีดนิ้ว...';
    }
    return before?.kind === 'cough' && !target.isHit ? 'ขออีกที!' : null;
  }
  if (!moment.isDuel) return null;
  if (moment.fake) return moment.fake === 'on' ? 'ข้อนี้แหละ ถูกต้อง!' : 'ข้าล้อเล่น~';
  if (moment.isDark) return moment.isFetched ? 'อุ๊ย เป่าผิดอัน~' : null;
  if (moment.isRightShown) return show.fake || moment.isFetched ? 'อันนี้ต่างหาก!' : 'อันนี้แหละ ถูก!';
  if (moment.litKey) return 'อันไหนดีน้า~';
  return moment.swaps > 0 ? 'ตามทันไหมล่ะ~' : 'เหลือแค่สองอันแล้วนะ~';
}

/** Always the same mess for the same piece. */
const scatter = (i: number, salt: number) => ((Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1 + 1) % 1;

const COLS = 8;
const ROWS = 2;
/** Where the cracks meet, in % of the board. The edge stays straight. */
const getCorner = (col: number, row: number): [number, number] => [
  ((col + (col % COLS ? (scatter(col * 9 + row, 7) - 0.5) * 0.8 : 0)) / COLS) * 100,
  ((row + (row % ROWS ? (scatter(col * 9 + row, 8) - 0.5) * 0.8 : 0)) / ROWS) * 100,
];
const SHARDS = Array.from({ length: COLS * ROWS * 2 }, (_, i) => {
  const cell = i >> 1;
  const col = cell % COLS;
  const row = Math.floor(cell / COLS);
  const [a, b, c, d] = [getCorner(col, row), getCorner(col + 1, row), getCorner(col + 1, row + 1), getCorner(col, row + 1)];
  // The crack through a cell runs either way
  const isFalling = scatter(cell, 9) < 0.5;
  const corners = isFalling ? (i % 2 ? [a, b, c] : [a, c, d]) : i % 2 ? [a, b, d] : [b, c, d];
  const [x, y] = [0, 1].map((axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / 3);
  return { clip: `polygon(${corners.map((p) => `${p[0]}% ${p[1]}%`).join(',')})`, x, y };
});

/** The board in pieces, each showing its own part of the text. */
const Pieces: React.FC<{ trick: AnswerTrick; isFromRight: boolean; children: React.ReactNode }> = ({
  trick,
  isFromRight,
  children,
}) => {
  if (trick === 'axe') {
    return (
      <>
        <div className="as-piece is-left">{children}</div>
        <div className="as-piece is-right-half">{children}</div>
      </>
    );
  }
  if (trick === 'chains' || trick === 'fire' || trick === 'snap') return <div className="as-piece">{children}</div>;
  const dir = isFromRight ? -1 : 1;
  const hitX = isFromRight ? 64 : 36;
  return (
    <div className="as-pieces">
      {SHARDS.map(({ clip, x, y }, i) => {
        const away = (x - hitX) / 50;
        const isBlown = trick === 'blow';
        const style: Css = {
          clipPath: clip,
          transformOrigin: `${x}% ${y}%`,
          // How far it gets in one flight, in u; `--fall` is what gravity adds
          '--vx': isBlown ? dir * (60 + scatter(i, 1) * 60) : away * 34 + (scatter(i, 1) - 0.5) * 16,
          '--vy': isBlown ? -(scatter(i, 2) * 38) + 6 : -(12 + scatter(i, 2) * 26) - (1 - Math.min(1, Math.abs(away))) * 8,
          '--fall': isBlown ? 26 : 74,
          '--axis': `${(scatter(i, 4) - 0.5).toFixed(2)} ${(scatter(i, 5) - 0.5).toFixed(2)} ${(0.3 + scatter(i, 6)).toFixed(2)}`,
          '--turn': `${Math.round((scatter(i, 3) - 0.5) * 1500)}deg`,
          animationDelay: `${Math.round(isBlown ? (isFromRight ? 100 - x : x) * 4.4 : Math.abs(away) * 60)}ms`,
        };
        return (
          <div key={i} className="as-piece" style={style}>
            {children}
          </div>
        );
      })}
    </div>
  );
};

const Steel: React.FC = () => (
  <defs>
    <linearGradient id="as-steel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#dfe6e8" />
      <stop offset="0.35" stopColor="#8d979b" />
      <stop offset="0.55" stopColor="#c6d0d3" />
      <stop offset="1" stopColor="#525b5f" />
    </linearGradient>
    <linearGradient id="as-wood" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#3d2312" />
      <stop offset="0.4" stopColor="#a06b3e" />
      <stop offset="1" stopColor="#4a2b16" />
    </linearGradient>
    <linearGradient id="as-brass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffe6a0" />
      <stop offset="0.4" stopColor="#c98f27" />
      <stop offset="1" stopColor="#6f4710" />
    </linearGradient>
  </defs>
);

const Chain: React.FC = () => (
  <svg viewBox="0 0 24 440" className="as-chain">
    <Steel />
    {Array.from({ length: 20 }, (_, i) =>
      i % 2 ? (
        <rect key={i} x="9.5" y={i * 20 - 4} width="5" height="26" rx="2.5" fill="url(#as-steel)" stroke="#17191a" strokeWidth="1.5" />
      ) : (
        <rect key={i} x="5" y={i * 20 - 4} width="14" height="27" rx="7" fill="none" stroke="#17191a" strokeWidth="7.5" />
      )
    )}
    {Array.from({ length: 10 }, (_, i) => (
      <g key={i} fill="none" strokeWidth="4.5">
        <rect x="5" y={i * 40 - 4} width="14" height="27" rx="7" stroke="#868f93" />
        <path d={`M5 ${i * 40 + 14}v-11a7 7 0 0 1 9-6.6`} stroke="#eef3f4" strokeWidth="1.8" />
      </g>
    ))}
    <path d="M12 396v14c0 6-9 6-9 0 0 18 20 22 20 4" fill="none" stroke="#17191a" strokeWidth="10" strokeLinecap="round" />
    <path d="M12 396v14c0 6-9 6-9 0 0 18 20 22 20 4" fill="none" stroke="#a9b2b6" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M11 398v10M5 416c3 6 10 8 14 2" fill="none" stroke="#f4f8f8" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const Axe: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 200 420" className={`as-axe ${className}`}>
    <Steel />
    <path d="M94 0h12v350H94z" fill="url(#as-wood)" stroke="#170c06" strokeWidth="4" />
    <path d="M100 318c30 0 62-12 84-30 14 38 14 84 0 124-22-18-54-32-84-32s-62 14-84 32c-14-40-14-86 0-124 22 18 54 30 84 30z" fill="url(#as-steel)" stroke="#14171a" strokeWidth="5" strokeLinejoin="round" />
    <path d="M184 288c14 38 14 84 0 124-6-5-10-9-16-13 10-32 10-66 0-98 6-4 10-8 16-13zM16 288c-14 38-14 84 0 124 6-5 10-9 16-13-10-32-10-66 0-98-6-4-10-8-16-13z" fill="#f6fbfb" />
    <path d="M88 330h24v40H88z" fill="#3a4246" stroke="#14171a" strokeWidth="4" />
    <path d="M44 322c14 6 30 9 44 9M44 384c14-6 30-8 44-8" stroke="#fff" strokeWidth="2" opacity="0.5" fill="none" />
    <path d="M172 330c4 20 4 40 0 58M150 402c4 8 2 14-2 18" stroke="#a3141f" strokeWidth="6" strokeLinecap="round" fill="none" />
  </svg>
);

/** Grains that get fewer from left to right, three boards wide: sliding it over a board turns that to dust. */
let dustMask: string | null = null;
function getDustMask(): string {
  if (dustMask !== null) return dustMask;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1320, 66];
  const pen = canvas.getContext('2d');
  if (!pen) return (dustMask = '');
  const picture = pen.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < canvas.width * canvas.height; i++) {
    const x = i % canvas.width;
    const y = Math.floor(i / canvas.width);
    // Waves in the edge, so it eats its way in instead of moving like a curtain
    const wave = 60 * Math.sin(y / 9) + 35 * Math.sin(y / 3.7 + 2) + 25 * Math.sin(x / 23 + y / 5);
    const left = 1 - (x + wave - 480) / 340;
    picture.data[i * 4 + 3] = Math.random() < left ? 255 : 0;
  }
  pen.putImageData(picture, 0, 0);
  dustMask = `url(${canvas.toDataURL()})`;
  return dustMask;
}

const FUR = '#5a4034';
const FUR_LIGHT = '#7d5b48';
const HAND_OUTLINE = '#170d09';
/** A finger drawn along its bones, with a claw at the end. */
const Finger: React.FC<{ d: string; claw: string; width?: number }> = ({ d, claw, width = 34 }) => (
  <g strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d={claw} fill="#e8d8b4" stroke={HAND_OUTLINE} strokeWidth="5" />
    <path d={d} stroke={HAND_OUTLINE} strokeWidth={width + 10} />
    <path d={d} stroke={FUR} strokeWidth={width} />
    <path d={d} stroke={FUR_LIGHT} strokeWidth={width * 0.34} transform="translate(-6 -2)" opacity="0.8" />
  </g>
);

/** Krampus's own hand: the middle finger waits against the thumb, and then it snaps down. */
const SnapHand: React.FC<{ isSnapped: boolean; isUndo: boolean }> = ({ isSnapped, isUndo }) => (
  <div className={`as-hand ${isSnapped ? 'is-snapped' : ''} ${isUndo ? 'is-undo' : ''}`} aria-hidden="true">
    {isUndo && (
      <svg className="as-dial" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="90" />
        <circle cx="100" cy="100" r="66" strokeDasharray="10 9" />
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M100 14v14" transform={`rotate(${i * 30} 100 100)`} />
        ))}
        <path d="M100 100V46M100 100l34 20" strokeWidth="7" />
      </svg>
    )}
    <svg viewBox="0 0 240 330">
      <Finger d="M172 176Q204 142 212 98" claw="M202 88L222 60L226 94z" width={27} />
      <Finger d={isSnapped ? 'M148 160Q176 118 178 78' : 'M148 160Q182 120 158 96'} claw={isSnapped ? 'M168 68L184 38L192 72z' : 'M150 88L138 62L170 82z'} width={31} />
      <Finger d={isSnapped ? 'M104 160Q76 118 50 96' : 'M104 160Q82 104 106 58'} claw={isSnapped ? 'M36 94L18 68L56 80z' : 'M94 48L112 18L120 52z'} />
      <path
        d="M72 214C60 150 100 134 130 138C176 134 196 158 190 206C188 240 176 262 172 292L176 330H90L92 292C82 268 76 244 72 214z"
        fill={FUR}
        stroke={HAND_OUTLINE}
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path d="M96 196C96 168 120 156 142 160C168 158 174 180 168 206C162 232 104 232 96 196z" fill="#a8745c" stroke={HAND_OUTLINE} strokeWidth="3" />
      <path d="M108 206C122 192 142 192 158 202M118 180C130 174 146 174 156 180" fill="none" stroke="#7a4d3b" strokeWidth="4" strokeLinecap="round" />
      {isSnapped ? (
        <>
          <Finger d="M126 156Q112 126 124 190" claw="M116 200L126 222L138 198z" />
          <Finger d="M90 222Q48 206 24 176" claw="M10 174L-6 146L30 158z" width={36} />
        </>
      ) : (
        <>
          <Finger d="M126 156Q128 96 84 104" claw="M84 88L54 96L82 116z" />
          <Finger d="M90 222Q48 184 74 132" claw="M62 126L82 100L92 134z" width={36} />
        </>
      )}
      <path d="M80 282l12 12 12-14 13 15 13-15 14 15 13-15 13 14 14-12v28H80z" fill="#efe4cf" stroke={HAND_OUTLINE} strokeWidth="5" strokeLinejoin="round" />
      <path d="M78 306h110v24H78z" fill="#a3141f" stroke={HAND_OUTLINE} strokeWidth="6" />
      <circle cx="133" cy="314" r="13" fill="#ffcb57" stroke={HAND_OUTLINE} strokeWidth="5" />
      <path d="M133 312v14" stroke={HAND_OUTLINE} strokeWidth="4" />
    </svg>
    {isSnapped && <i />}
  </div>
);

/** What Krampus uses. Drawn inside the choice, so it always lands on it. */
const Tool: React.FC<{ trick: AnswerTrick; isHit: boolean; kind: AnswerTurn['kind'] }> = ({
  trick,
  isHit,
  kind,
}) => {
  switch (trick) {
    case 'chains': {
      const look = isHit ? 'is-up' : kind === 'return' ? 'is-attached' : '';
      return (
        <div className={`as-chains ${look}`}>
          <Chain />
          <Chain />
        </div>
      );
    }
    case 'axe':
      // Its own afterimages follow it
      return (
        <>
          <Axe className="is-trail is-far" />
          <Axe className="is-trail" />
          <Axe />
        </>
      );
    default:
      // Wind and fire are particles, and he snaps his fingers in front of everybody
      return null;
  }
};

/** Where the last two stand, one above the other: the middle of each board in u from the top. */
const SLOT_Y = [25.6, 35.4];
/** Slot 0.5 is between them, for the right choice when it had been taken; they make room for it. */
const BETWEEN = 0.5;
const ROOM = 0.29;
const getSlotY = (slot: number) => SLOT_Y[0] + (SLOT_Y[1] - SLOT_Y[0]) * slot;
/** Top of the choices, and the way from either column to the middle. Both follow `.gl-choices`. */
const CHOICES_TOP = 21.4;
const CHOICES_WIDTH = 94;
const TO_MIDDLE = 23.75;

const getSlot = (show: AnswerShow, moment: AnswerMoment, key: string) => {
  if (!moment.isDuel) return null;
  if (moment.isFetched && key === show.rightKey) return BETWEEN;
  const place = show.finalists.indexOf(key);
  if (place < 0) return null;
  const slot = (place + moment.swaps) % 2;
  return moment.isFetched ? (slot === 0 ? -ROOM : 1 + ROOM) : slot;
};

/** One choice, whatever happens to it. */
export const Choice: React.FC<{
  choiceKey: string;
  label: string;
  isInRightColumn: boolean;
  /** The answer is out, and this is it. Only needed when no show tells. */
  isRightWithoutShow: boolean;
  show: AnswerShow | null;
  moment: AnswerMoment | null;
}> = ({ choiceKey, label, isInRightColumn, isRightWithoutShow, show, moment }) => {
  const ref = useRef<HTMLLIElement>(null);
  const slot = show && moment ? getSlot(show, moment, choiceKey) : null;
  const swaps = moment?.swaps ?? 0;

  useLayoutEffect(() => {
    const li = ref.current;
    const list = li?.parentElement;
    if (!li || !list) return;
    if (slot === null) {
      li.style.translate = '';
      return;
    }
    const u = list.offsetWidth / CHOICES_WIDTH;
    const down = (getSlotY(slot) - CHOICES_TOP) * u - li.offsetTop - li.offsetHeight / 2;
    li.style.translate = `${(isInRightColumn ? -TO_MIDDLE : TO_MIDDLE) * u}px ${down}px`;
    if (swaps === 0) return;
    // One passes in front, the other behind
    const isInFront = (slot + swaps) % 2 === 0;
    const side = isInFront ? 11 : -11;
    const passing = `translateX(${side * u}px) scale(${isInFront ? 1.16 : 0.84}) rotate(${isInFront ? 3 : -3}deg)`;
    const zIndex = isInFront ? 6 : 4;
    li.animate(
      [{ transform: 'none', zIndex }, { transform: passing, zIndex }, { transform: 'none', zIndex }],
      { duration: 560, easing: 'ease-in-out' }
    );
  }, [slot, swaps, isInRightColumn]);

  const face = (
    <>
      <b>{choiceKey}</b>
      <span>{label}</span>
    </>
  );
  if (!show || !moment) return <li className={isRightWithoutShow ? 'is-right' : ''}>{face}</li>;

  const target =
    moment.target?.key === choiceKey || moment.target?.alsoKey === choiceKey ? moment.target : null;
  const isSnap = show.trick === 'snap';
  const isGone = moment.gone.includes(choiceKey);
  const isRight = choiceKey === show.rightKey;
  const isLastWrong = !isRight && show.finalists.includes(choiceKey);
  const isWaiting = slot !== null && !moment.isRightShown;
  const { src, isWatching } = KRAMPUS[show.trick];
  const className = [
    `as-${show.trick}`,
    isInRightColumn ? 'is-mirrored' : '',
    isGone ? 'is-gone' : '',
    target ? 'is-target' : '',
    // Nobody can tell whom the fingers are for
    target && !isSnap && !target.isHit && target.kind !== 'return' ? 'is-threatened' : '',
    isSnap && moment.target?.kind === 'hit' && !moment.target.isHit ? 'is-uneasy' : '',
    moment.restored.includes(choiceKey) ? 'is-restored' : '',
    target?.kind === 'return' && !target.isHit ? 'is-back' : '',
    slot !== null ? 'is-finalist' : '',
    slot === BETWEEN ? 'is-fetched' : '',
    slot !== null && slot !== BETWEEN && moment.isFetched ? 'is-aside' : '',
    isWaiting && swaps > 0 && moment.litKey === null ? 'is-swapping' : '',
    isWaiting && moment.litKey !== null && !moment.fake ? (moment.litKey === choiceKey ? 'is-lit' : 'is-dim') : '',
    isWaiting && moment.isDark ? 'is-dark' : '',
    isRight && moment.isRightShown ? 'is-right' : '',
    isLastWrong && moment.fake === 'on' ? 'is-right' : '',
    isLastWrong && moment.fake === 'off' ? 'is-lying' : '',
    isRight && moment.fake ? 'is-dim' : '',
    isLastWrong && moment.isRightShown ? 'is-wrong' : '',
    isLastWrong && moment.isDropped ? 'is-dropped' : '',
  ].join(' ');
  return (
    <li
      ref={ref}
      className={className}
      data-choice={choiceKey}
      aria-hidden={isGone || undefined}
      style={isSnap ? ({ '--dust': getDustMask() } as Css) : undefined}
    >
      {face}
      {isGone && target?.kind === 'hit' && (
        <Pieces trick={show.trick} isFromRight={isInRightColumn}>
          {face}
        </Pieces>
      )}
      {target && (
        <div key={target.turn} className="as-actor" aria-hidden="true">
          <Tool trick={show.trick} isHit={target.isHit} kind={target.kind} />
          {!isWatching && (
            <img
              className={[
                target.isHit ? (target.kind === 'cough' ? 'is-coughing' : 'is-blowing') : '',
                show.turns[target.turn - 1]?.kind === 'cough' ? 'is-here' : '',
              ].join(' ')}
              src={src}
              alt=""
            />
          )}
        </div>
      )}
    </li>
  );
};

/** The dark, the light on the last two, Krampus who enjoys it, and what he says. */
export const AnswerScenery: React.FC<{
  show: AnswerShow;
  moment: AnswerMoment;
  ms: number;
  choiceKeys: string[];
}> = ({ show, moment, ms, choiceKeys }) => {
  const { src, isWatching } = KRAMPUS[show.trick];
  const winner = moment.isRightShown ? show.rightKey : moment.fake === 'on' ? moment.litKey : null;
  const lightKey = winner ?? moment.litKey;
  const slot = lightKey ? getSlot(show, moment, lightKey) : null;
  const speech = getSpeech(show, moment);
  const { target } = moment;
  // He speaks from the choice he is at, or from his place next to the question
  const place = !isWatching && moment.target ? choiceKeys.indexOf(moment.target.key) : -1;
  const seat = moment.isDark ? 'is-in-the-dark' : place < 0 ? 'is-seated' : `is-row-${Math.floor(place / 2)} ${place % 2 ? 'is-from-right' : ''}`;
  const gloom = [
    'as-gloom',
    moment.isDuel ? 'is-on' : '',
    moment.isDark ? 'is-pitch' : '',
    moment.isRightShown ? 'is-lifting' : '',
  ].join(' ');
  return (
    <>
      <div className={gloom} aria-hidden="true" />
      {show.trick === 'snap' && target && (
        <SnapHand key={target.turn} isSnapped={target.isHit} isUndo={target.kind === 'undo'} />
      )}
      {show.trick === 'snap' && target?.isHit && (
        <div key={`flash${target.turn}`} className={`as-flash ${target.kind === 'undo' ? 'is-undo' : ''}`} aria-hidden="true" />
      )}
      {slot !== null && (
        <div
          className={`as-light ${winner ? 'is-winner' : ''}`}
          style={{ '--y': getSlotY(slot) } as Css}
          aria-hidden="true"
        >
          {winner && <i key={winner} />}
        </div>
      )}
      {moment.isDark && (
        <div className="as-eyes" aria-hidden="true">
          <i />
          <i />
        </div>
      )}
      {(isWatching || moment.isDuel) && !moment.isDark && (
        <img
          key={moment.isDuel ? 'duel' : moment.gone.length}
          className={`as-spectator ${moment.isDuel || moment.gone.length === 0 ? '' : 'is-amused'}`}
          src={src}
          alt=""
        />
      )}
      {speech && (
        <p key={speech} className={`as-speech ${seat}`}>
          {speech}
        </p>
      )}
      <AnswerFx show={show} ms={ms} />
    </>
  );
};
