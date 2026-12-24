import React, { useEffect, useState, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { computeSecondsLeft } from '../logic/syncLogic';
import { soundFX } from '../utils/sound';
import { triggerHaptic } from '../utils/haptics';

interface CountdownTimerProps {
  size?: 'sm' | 'md' | 'lg';
  autoLockOnZero?: boolean;
  showFullScreenWarning?: boolean;
  /** `room` draws the clock in the current room's look on /play, `gallows` in game 4's on /display */
  skin?: 'default' | 'room' | 'gallows';
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  size = 'md',
  autoLockOnZero = false,
  showFullScreenWarning = false,
  skin = 'default',
}) => {
  const { state, isHost, getAuthoritativeNow, lockRound } = useGame();
  const { round } = state;
  const [displaySeconds, setDisplaySeconds] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef<number>(-1);
  const autoLockedRoundKeyRef = useRef<string | null>(null);
  const timeUpFiredKeyRef = useRef<string | null>(null);

  useEffect(() => {
    lastSecRef.current = -1;
    soundFX.cancelScheduledCountdown();
  }, [round.id, round.status, round.timerEndAt, round.timerStartedAt]);

  const isTimerRunning =
    typeof round.isTimerRunning === 'boolean'
      ? round.isTimerRunning
      : round.status === 'ACTIVE' &&
        (round.timerEndAt !== null || round.timerStartedAt !== null);

  useEffect(() => {
    if (!isTimerRunning || (round.timerEndAt === null && round.timerStartedAt === null)) {
      soundFX.cancelScheduledCountdown();
      if (round.timerRemainingMs !== null) {
        setDisplaySeconds(Math.max(0, Math.ceil(round.timerRemainingMs / 1000)));
      } else {
        setDisplaySeconds(round.durationSeconds);
      }
      return;
    }

    const effectiveEndAt =
      typeof round.timerEndAt === 'number'
        ? round.timerEndAt
        : (round.timerStartedAt as number) + round.durationSeconds * 1000;

    const tick = () => {
      const now = getAuthoritativeNow();
      const secsLeft = computeSecondsLeft(effectiveEndAt, now);
      setDisplaySeconds(secsLeft);

      if (secsLeft !== lastSecRef.current) {
        lastSecRef.current = secsLeft;
        if (secsLeft > 0 && secsLeft <= 10) {
          if (round.gameStage === 'TRIVIA_MURDER') {
            soundFX.playGame3CountdownCue(secsLeft);
          } else {
            soundFX.playCountdownTick(secsLeft);
          }
          // Mobile haptic pulse on final 5 seconds
          if (secsLeft <= 5) {
            triggerHaptic('TIMER_URGENT');
          }
        }
      }

      if (secsLeft === 0 && round.status === 'ACTIVE') {
        const lockKey = `${round.id}:${effectiveEndAt}`;
        if (timeUpFiredKeyRef.current !== lockKey) {
          timeUpFiredKeyRef.current = lockKey;
          soundFX.playTimeUp();
          triggerHaptic('ERROR');
        }
        if (autoLockOnZero && isHost && autoLockedRoundKeyRef.current !== lockKey) {
          autoLockedRoundKeyRef.current = lockKey;
          lockRound();
        }
      }
    };

    tick();
    const interval = setInterval(tick, 100);
    return () => {
      clearInterval(interval);
    };
  }, [
    round.id,
    round.status,
    isTimerRunning,
    round.timerEndAt,
    round.timerStartedAt,
    round.timerRemainingMs,
    round.durationSeconds,
    round.gameStage,
    autoLockOnZero,
    isHost,
    getAuthoritativeNow,
    lockRound,
  ]);

  // Pure total seconds across all games (no MM:SS minutes format)
  const formatted = String(displaySeconds);

  const isUrgent = round.status === 'ACTIVE' && displaySeconds <= 10 && displaySeconds > 0;
  const isCriticalFinal5 = round.status === 'ACTIVE' && displaySeconds <= 5 && displaySeconds > 0;
  const isEnded = displaySeconds === 0 && (round.status === 'LOCKED' || round.status === 'ACTIVE');

  const sizeClasses = {
    sm: 'text-xl px-3 py-1 rounded-lg',
    md: 'text-3xl px-4 py-2 rounded-xl',
    lg: 'text-5xl md:text-6xl px-6 py-3 rounded-2xl',
  }[size];

  if (skin === 'gallows') {
    const isShown = round.status === 'ACTIVE' || (round.status === 'LOCKED' && displaySeconds > 0);
    return isShown ? (
      <div
        aria-label={`เหลือเวลา ${displaySeconds} วินาที`}
        className={`gl-clock ${isUrgent ? 'is-urgent' : ''}`}
      >
        <b>{formatted}</b>
      </div>
    ) : null;
  }

  if (showFullScreenWarning) {
    return (
      <>
        {isUrgent && (
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 z-40 ${
              isCriticalFinal5 ? 'animate-final-5s-vignette' : 'animate-red-alert-10s'
            }`}
          />
        )}
        <div
          aria-label={`เหลือเวลา ${displaySeconds} วินาที`}
          className={`select-none flex items-center gap-2 font-black tabular-nums leading-none transition-all duration-300 ${
            isEnded
              ? 'text-[#E11D48]'
              : isCriticalFinal5
              ? 'text-[#E11D48] animate-pulse scale-110'
              : isUrgent
              ? 'text-[#E11D48] animate-pulse'
              : round.status === 'ACTIVE'
              ? 'text-[#F6C76A]'
              : 'text-[#F3E8D2]/75'
          }`}
          style={{
            fontSize: 'clamp(3.5rem, 6vw, 7rem)',
            textShadow: isUrgent
              ? '0 0 28px rgba(225,29,72,0.9), 0 4px 12px rgba(0,0,0,0.95)'
              : '0 0 24px rgba(246,199,106,0.55), 0 4px 12px rgba(0,0,0,0.95)',
          }}
        >
          <span>{displaySeconds}</span>
          {round.status === 'LOCKED' && (
            <span className="text-xs font-sans uppercase tracking-widest px-2 py-0.5 bg-red-600 text-white rounded-full">
              LOCKED
            </span>
          )}
        </div>
      </>
    );
  }

  if (skin === 'room') {
    return (
      <div
        aria-label={`เหลือเวลา ${displaySeconds} วินาที`}
        className={`kp-clock shrink-0 ${isUrgent ? 'is-urgent' : ''} ${isEnded ? 'is-ended' : ''}`}
      >
        {formatted}
      </div>
    );
  }

  return (
    <>
      {/* Full-Screen Pulsing Crimson Alert on /display during final 10 seconds */}
      {(size === 'lg' || showFullScreenWarning) && isUrgent && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-40 ${
            isCriticalFinal5 ? 'animate-final-5s-vignette' : 'animate-red-alert-10s'
          }`}
        />
      )}
      <div
        className={`font-mono font-black tracking-wider border-2 transition-all duration-300 select-none flex items-center justify-center gap-2 ${sizeClasses} ${
          isEnded
            ? 'bg-red-950/90 border-red-500 text-red-300 shadow-[0_0_30px_rgba(239,68,68,0.65)]'
            : isCriticalFinal5
            ? 'bg-red-700/95 border-yellow-300 text-white animate-pulse shadow-[0_0_45px_rgba(239,68,68,0.95)] scale-105'
            : isUrgent
            ? 'bg-red-900/85 border-amber-400 text-amber-200 animate-pulse shadow-[0_0_35px_rgba(220,38,38,0.8)]'
            : round.status === 'ACTIVE'
            ? 'bg-slate-900/90 border-amber-500/70 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.3)]'
            : 'bg-slate-900/70 border-slate-700 text-slate-300'
        }`}
      >
        <span>{formatted}</span>
        {round.status === 'LOCKED' && (
          <span className="text-xs font-sans uppercase tracking-widest px-2 py-0.5 bg-red-600 text-white rounded-full">
            LOCKED
          </span>
        )}
      </div>
    </>
  );
};
