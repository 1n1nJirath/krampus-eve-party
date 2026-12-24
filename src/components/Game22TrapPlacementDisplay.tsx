import { ROOM2_PART_NAMES } from '../logic/stageNames';
import React, { useEffect, useRef, useState } from 'react';
import { TEAM_ORDER, getActiveTeamIds } from '../data/initialData';
import { RoundConfig, Team, TeamId, TeamSubmission } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getChronoBrutalEventMeta } from '../logic/chronoLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { soundFX } from '../utils/sound';

interface Game22TrapPlacementDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  submissions: Partial<Record<TeamId, TeamSubmission>>;
  getAuthoritativeNow: () => number;
}

const HOUSE_ACCENT: Record<TeamId, string> = {
  team1: '#FCA5A5',
  team2: '#6EE7B7',
  team3: '#FDE68A',
  team4: '#7DD3FC',
};

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

export const Game22TrapPlacementDisplay: React.FC<Game22TrapPlacementDisplayProps> = ({
  round,
  teams,
  submissions,
  getAuthoritativeNow,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds || 25);
  const lastSecRef = useRef(-1);
  const timeUpKeyRef = useRef<string | null>(null);
  const allSubmittedPlayedRef = useRef<string | null>(null);

  const activeTids = getActiveTeamIds(teams);
  const allSubmitted =
    activeTids.length > 0 && activeTids.every((tid) => Boolean(submissions[tid]));

  useEffect(() => {
    if (!allSubmitted) return;
    const key = `${round.id}:traps-all-done`;
    if (allSubmittedPlayedRef.current !== key) {
      allSubmittedPlayedRef.current = key;
      soundFX.playAllTeamsLocked();
    }
  }, [allSubmitted, round.id]);

  useEffect(() => {
    lastSecRef.current = -1;
    soundFX.cancelScheduledCountdown();
    if (
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      allSubmitted ||
      (!round.timerEndAt && !round.timerStartedAt)
    ) {
      setSecondsLeft(
        allSubmitted
          ? 0
          : round.timerRemainingMs !== null
          ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
          : round.durationSeconds || 25
      );
      return;
    }
    const endAt =
      typeof round.timerEndAt === 'number'
        ? round.timerEndAt
        : (round.timerStartedAt as number) + (round.durationSeconds || 25) * 1000;
    const tick = () => {
      const left = computeSecondsLeft(endAt, getAuthoritativeNow());
      setSecondsLeft(left);
      if (left !== lastSecRef.current) {
        lastSecRef.current = left;
        if (left > 0 && left <= 10) soundFX.playCountdownTick(left);
      }
      if (left === 0) {
        const key = `${round.id}:${endAt}`;
        if (timeUpKeyRef.current !== key) {
          timeUpKeyRef.current = key;
          soundFX.playTimeUp();
        }
      }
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
    allSubmitted,
    getAuthoritativeNow,
  ]);

  const activeEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);
  const isUrgent =
    round.status === 'ACTIVE' &&
    round.isTimerRunning !== false &&
    !allSubmitted &&
    secondsLeft > 0 &&
    secondsLeft <= 10;

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA] flex flex-col justify-between px-[4vw] py-[3.5vh]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {isUrgent && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] border-[10px] border-rose-500 animate-pulse shadow-[inset_0_0_60px_rgba(225,29,72,0.75)]"
        />
      )}
      {/* Full-Bleed Dimmed Gothic Cinema Backdrop */}
      <img
        src={MANOR_ASSETS.backgrounds.game2Cinema}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none opacity-45"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 45%, rgba(28,12,18,0.55) 0%, rgba(12,8,10,0.92) 78%, #090608 100%)',
        }}
      />

      {/* TOP HEADER: Floating Gold Title + Active Event + Tier Legend + Ringless Pure-Seconds Timer */}
      <header className="relative z-10 flex items-start justify-between gap-6">
        <div
          className="space-y-2 max-w-[76vw]"
          style={{ textShadow: '0 3px 14px rgba(0,0,0,0.95)' }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm md:text-lg font-extrabold tracking-wide text-[#F6C76A]">
              {ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}
            </span>
            {activeEvent && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#4A0E17]/90 border border-[#C89D54] text-xs md:text-sm font-black text-[#FFE28A]">
                <span>{activeEvent.icon}</span>
                <span>{activeEvent.title}</span>
              </span>
            )}
          </div>

          <h1
            className="font-black text-[#F6C76A] leading-tight"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(1.8rem, 3.4vw, 3.9rem)',
            }}
          >
            ปาใส่ใครดี? อย่าลืมยกโล่ล่ะ~
          </h1>

          <p className="text-sm md:text-xl font-extrabold text-[#F3E8D2]/90">
            โดน 1 ลูกทายได้แค่เลขคู่หรือเลขคี่ 2 ลูกทายได้ทีละ 5 โดน 3 ลูกขึ้นไปทายได้ทีละ 10
          </p>
          {allSubmitted && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/25 border-2 border-emerald-400 text-emerald-200 font-black text-base md:text-lg shadow-[0_0_24px_rgba(16,185,129,0.55)]">
              ครบทุกทีมแล้ว มาดูกันว่าใครโดน~
            </div>
          )}
        </div>

        {/* Top-Right Ringless Pure-Seconds Countdown */}
        <div
          className={`shrink-0 font-black tabular-nums leading-none ${
            isUrgent ? 'text-[#FF4D6D] animate-pulse' : 'text-[#F6C76A]'
          }`}
          style={{
            fontSize: 'clamp(3.6rem, 6.2vw, 7.2rem)',
            textShadow: isUrgent
              ? '0 0 28px rgba(225,29,72,0.85), 0 4px 16px rgba(0,0,0,0.95)'
              : '0 0 24px rgba(246,199,106,0.45), 0 4px 16px rgba(0,0,0,0.95)',
          }}
        >
          {secondsLeft}
        </div>
      </header>

      {/* CENTER/BOTTOM STAGE: 4 Full-Body Team Mascots (Zero Boxes) */}
      <main className="relative z-10 flex-1 flex items-end justify-around gap-4 pb-[4vh] pt-4">
        {TEAM_ORDER.map((tid) => {
          const team = teams[tid];
          const label = getDisplayTeamLabel(team);
          const isLocked = Boolean(submissions[tid]);
          const accent = HOUSE_ACCENT[tid];

          return (
            <div
              key={tid}
              className="flex-1 max-w-[260px] flex flex-col items-center justify-end gap-3 transition-all duration-500"
              style={{
                transform: isLocked ? 'translateY(-14px) scale(1.06)' : 'translateY(8px) scale(0.96)',
              }}
            >
              {/* Floating Status Badge */}
              <div
                className={`px-4 py-1.5 rounded-full font-black text-sm md:text-base tracking-wide whitespace-nowrap transition-all duration-300 ${
                  isLocked
                    ? 'bg-[#F6C76A] text-[#120D0D] shadow-[0_0_24px_rgba(246,199,106,0.85)]'
                    : 'bg-[#1A1214]/75 text-[#CDBFB0]/80 border border-[#C89D54]/30'
                }`}
              >
                {isLocked ? '✓ เลือกแล้ว' : 'แอบวางแผนอยู่...'}
              </div>

              {/* Full-Body Mascot Cutout (No Circular Crop, No Box) */}
              <img
                src={getTeamCharSrc(team, tid)}
                alt={label}
                className="h-[26vh] md:h-[32vh] w-auto object-contain transition-all duration-500"
                style={{
                  filter: isLocked
                    ? `brightness(1.1) saturate(1.15) drop-shadow(0 0 24px rgba(246,196,83,0.9))`
                    : 'brightness(0.42) saturate(0.35) drop-shadow(0 10px 18px rgba(0,0,0,0.85))',
                }}
              />

              {/* Floating Team Label */}
              <div
                className="font-black tracking-wide text-xl md:text-2xl"
                style={{
                  color: isLocked ? accent : 'rgba(205,191,176,0.6)',
                  textShadow: '0 3px 12px rgba(0,0,0,0.95)',
                }}
              >
                {label}
              </div>
            </div>
          );
        })}
      </main>
    </div>
  );
};
