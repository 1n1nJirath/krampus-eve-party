import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { getRoomFlavour, type RoomFlavour } from '../logic/screenSounds';
import { didClockRunOut, getAlarmDeadline } from '../logic/timeAlarm';
import { computeSecondsLeft, URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { playPhoneCue } from '../utils/phoneCues';
import { soundFX } from '../utils/sound';
import '../styles/timeAlarm.css';

const TIME_UP_LINES: Record<RoomFlavour, string> = {
  doors: 'ปิดประตูแล้ว ใครช้าก็อยู่ข้างนอกไปนะ~',
  cinema: 'หนังจบแล้ว ห้ามลุกหนีล่ะ~',
  toys: 'หม้อน้ำระเบิดแล้ว เลิกงาน!',
  gallows: 'ใบมีดของข้ารอไม่ไหวแล้ว~',
  stairs: 'หมดเวลาหนีแล้ว ข้ามาแล้ว~',
};
/** The phone starts to nag this many seconds before the end. */
const PHONE_TICKS = 5;

const TIME_UP_MS = { screen: 3200, phone: 1700 };

/** Corners of the wedges that the 0 breaks into, in % of its box, clockwise from the top left. */
const RIM = [
  [0, 0], [38, 0], [72, 0], [100, 0], [100, 42], [100, 100], [64, 100], [30, 100], [0, 100], [0, 55],
];
const SHARDS = RIM.map(([x, y], i) => {
  const [nx, ny] = RIM[(i + 1) % RIM.length];
  const angle = Math.atan2((y + ny) / 2 - 50, (x + nx) / 2 - 50);
  return {
    clipPath: `polygon(50% 50%, ${x}% ${y}%, ${nx}% ${ny}%)`,
    '--dx': Math.cos(angle).toFixed(2),
    '--dy': Math.sin(angle).toFixed(2),
    '--spin': `${i % 2 ? 70 : -55}deg`,
  } as React.CSSProperties;
});

/** Cracks running from the middle of a 200 x 200 box to beyond its edges. */
const CRACKS = Array.from({ length: 11 }, (_, i) => {
  const angle = (i / 11) * Math.PI * 2 + (i % 3) * 0.13;
  const at = (r: number, bend: number) =>
    `${(100 + Math.cos(angle + bend) * r).toFixed(1)} ${(100 + Math.sin(angle + bend) * r).toFixed(1)}`;
  const side = i % 2 ? 1 : -1;
  return `M100 100L${at(18, side * 0.16)}L${at(40, side * -0.1)}L${at(66, side * 0.09)}L${at(145, side * -0.03)}M${at(40, side * -0.1)}L${at(62, side * -0.34)}`;
});

/**
 * The end of every clock, on the projector and on the phones: the edge of the screen flashes red
 * once a second for the last 10 seconds, and at 0 Krampus smashes the clock. The projector also
 * plays the music of the room; a phone only ticks and buzzes, while its gang still has to answer.
 */
export const TimeAlarm: React.FC<{
  on: 'screen' | 'phone';
  /** On a phone: this gang has nothing left to do before the end. */
  isDone?: boolean;
}> = ({ on, isDone = false }) => {
  const { state, getAuthoritativeNow } = useGame();
  const deadline = getAlarmDeadline(state);
  const { gameStage } = state.round;
  const { autoPick } = state.round;
  const pickAt = autoPick && !autoPick.reveals ? autoPick.showAt : null;
  const room =
    gameStage === 'WORLD_MAP' || gameStage === 'LOBBY' ? null : getRoomFlavour(state.round);
  const isRevealed = state.round.status === 'REVEALED';
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [timeUpKey, setTimeUpKey] = useState<number | null>(null);
  const countingRef = useRef<number | null>(null);

  useEffect(() => {
    const finish = (endedAt: number) => {
      countingRef.current = null;
      setTimeUpKey(endedAt);
      if (on === 'screen') soundFX.playTimeUp();
      else playPhoneCue('time-up');
    };

    if (deadline === null) {
      setSecondsLeft(null);
      const counted = countingRef.current;
      // The GM may end the clock early; if Krampus chooses for a gang then, it still starts with this
      const isCutOff = pickAt !== null && pickAt > getAuthoritativeNow();
      if (counted !== null && (isCutOff || didClockRunOut(counted, getAuthoritativeNow()))) finish(counted);
      countingRef.current = null;
      return;
    }

    const tick = () => {
      const left = computeSecondsLeft(deadline, getAuthoritativeNow());
      setSecondsLeft(left);
      if (left > 0) {
        countingRef.current = deadline;
        setTimeUpKey(null);
      } else if (countingRef.current === deadline) {
        finish(deadline);
      }
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [deadline, pickAt, getAuthoritativeNow, on]);

  useEffect(() => {
    if (on === 'screen') soundFX.preload();
  }, [on]);
  useEffect(() => {
    if (on === 'screen') soundFX.setRoom(room);
  }, [on, room]);

  const shouldTick =
    on === 'phone' && !isDone && secondsLeft !== null && secondsLeft > 0 && secondsLeft <= PHONE_TICKS;
  useEffect(() => {
    if (shouldTick) playPhoneCue('hurry');
  }, [shouldTick, secondsLeft]);

  const isCounting =
    secondsLeft !== null && secondsLeft > 0 && secondsLeft <= URGENT_THRESHOLD_SEC;
  useEffect(() => {
    if (on !== 'screen' || deadline === null || !isCounting) return;
    const msLeft = deadline - getAuthoritativeNow();
    // Right after the GM adds time, `secondsLeft` is still the old count
    if (msLeft <= URGENT_THRESHOLD_SEC * 1000) soundFX.playCountdown(msLeft);
  }, [on, deadline, isCounting, secondsLeft, getAuthoritativeNow]);
  useEffect(() => {
    if (on !== 'screen' || !isCounting) return;
    return () => soundFX.stopCountdown();
  }, [on, isCounting]);

  useEffect(() => {
    if (timeUpKey === null) return;
    const done = window.setTimeout(() => setTimeUpKey(null), TIME_UP_MS[on]);
    return () => window.clearTimeout(done);
  }, [timeUpKey, on]);

  if (timeUpKey !== null && !isRevealed) {
    return (
      <div
        key={timeUpKey}
        role="status"
        className={`ta ta-up is-${on}`}
        style={{ '--ta-life': `${TIME_UP_MS[on]}ms` } as React.CSSProperties}
      >
        <div className="ta-stage">
          <svg className="ta-cracks" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {CRACKS.map((d) => (
              <path key={d} d={d} pathLength={1} />
            ))}
          </svg>
          <div className="ta-zero" aria-hidden="true">
            {SHARDS.map((style, i) => (
              <span key={i} style={style}>
                0
              </span>
            ))}
          </div>
          <img className="ta-krampus" src={KRAMPUS_SPRITES.gavel} alt="" />
          <div className="ta-words">
            <strong>หมดเวลา!</strong>
            <span>{room ? TIME_UP_LINES[room] : 'พอได้แล้ว ข้าเห็นนะ~'}</span>
          </div>
        </div>
        <div className="ta-flash" />
      </div>
    );
  }

  if (!isCounting) return null;
  return (
    <div
      // A new element every second restarts the flash exactly on the count
      key={secondsLeft}
      aria-hidden="true"
      className={`ta ta-edge is-${on}`}
      style={{ '--heat': (URGENT_THRESHOLD_SEC - secondsLeft) / (URGENT_THRESHOLD_SEC - 1) } as React.CSSProperties}
    />
  );
};
