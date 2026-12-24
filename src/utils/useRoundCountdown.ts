import { useEffect, useRef, useState } from 'react';
import type { RoundConfig } from '../types/game';
import { computeSecondsLeft, URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { soundFX } from './sound';

/**
 * Seconds left in a round, read from the shared clock. Plays the last ticks and the
 * time-up buzzer, also when the admin locks answers early.
 */
export function useRoundCountdown(
  round: RoundConfig,
  getAuthoritativeNow: () => number
): { secondsLeft: number; isUrgent: boolean } {
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const prevSecRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string>(round.status);
  const timeUpKeyRef = useRef<string | null>(null);

  useEffect(() => {
    lastSecRef.current = -1;
    soundFX.cancelScheduledCountdown();
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = round.status;

    const playTimeUpOnce = (key: string) => {
      if (timeUpKeyRef.current === key) return;
      timeUpKeyRef.current = key;
      soundFX.playTimeUp();
    };

    if (
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      (round.timerEndAt === null && round.timerStartedAt === null)
    ) {
      const remaining =
        round.timerRemainingMs !== null
          ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
          : round.durationSeconds;
      if (
        prevStatus === 'ACTIVE' &&
        round.status === 'LOCKED' &&
        prevSecRef.current !== null &&
        prevSecRef.current > 0
      ) {
        playTimeUpOnce(`${round.id}:locked:${round.timerStartedAt ?? 'x'}`);
      }
      prevSecRef.current = remaining;
      setSecondsLeft(remaining);
      return;
    }

    const endAt =
      typeof round.timerEndAt === 'number'
        ? round.timerEndAt
        : (round.timerStartedAt as number) + round.durationSeconds * 1000;

    const tick = () => {
      const left = computeSecondsLeft(endAt, getAuthoritativeNow());
      const prevSec = prevSecRef.current;
      prevSecRef.current = left;
      setSecondsLeft(left);
      if (left !== lastSecRef.current) {
        lastSecRef.current = left;
        if (left > 0 && left <= URGENT_THRESHOLD_SEC) soundFX.playCountdownTick(left);
      }
      if (left === 0 && (prevSec === null || prevSec > 0)) playTimeUpOnce(`${round.id}:${endAt}`);
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [
    round.id,
    round.status,
    round.isTimerRunning,
    round.timerEndAt,
    round.timerStartedAt,
    round.timerRemainingMs,
    round.durationSeconds,
    getAuthoritativeNow,
  ]);

  const isUrgent =
    round.status === 'ACTIVE' &&
    round.isTimerRunning !== false &&
    secondsLeft > 0 &&
    secondsLeft <= URGENT_THRESHOLD_SEC;

  return { secondsLeft, isUrgent };
}
