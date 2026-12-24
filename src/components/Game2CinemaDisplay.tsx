import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId, TeamSubmission } from '../types/game';
import {
  TEAM_ORDER,
  getActiveTeamIds,
  getChronoNetTraps,
  scoreChronoTeam,
} from '../data/initialData';
import {
  formatChronoRevealAnswer,
  formatChronoValue,
  getChronoBrutalEventMeta,
  getChronoShortUnit,
} from '../logic/chronoLogic';
import { computeSecondsLeft, URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { resolveKrampusWithUrgency } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import '../styles/manorElements.css';

interface Game2CinemaDisplayProps {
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

function shortHouseLabel(team: Team | undefined, tid: TeamId): string {
  if (team) return getDisplayTeamLabel(team);
  const num = Number(tid.replace('team', '')) || 1;
  return `Team ${num}`;
}

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function extractQuestionNumber(round: RoundConfig): number {
  const m = String(round.presetId || round.id || '').match(/(\d+)/);
  const num = m ? parseInt(m[1], 10) : 1;
  return ((Math.max(1, num) - 1) % 3) + 1;
}

interface TeamRevealVerdict {
  tid: TeamId;
  hasGuess: boolean;
  guess: number;
  diff: number;
  delta: number;
  isAutoTimeout: boolean;
  isTrapBreaker: boolean;
  closenessPct: number;
  label: string;
  accent: string;
}

export const Game2CinemaDisplay: React.FC<Game2CinemaDisplayProps> = ({
  round,
  teams,
  submissions,
  getAuthoritativeNow,
}) => {
  const [customBgFailed, setCustomBgFailed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const prevSecRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string>(round.status);
  const timeUpKeyRef = useRef<string | null>(null);

  const chronoSub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const partNum = chronoSub === 'CHRONO_SUB1_CLASSIC' ? 1 : chronoSub === 'CHRONO_SUB2_TRAP' ? 2 : 3;
  const questionNumber = extractQuestionNumber(round);
  const isRevealed = round.status === 'REVEALED';
  const isActive = round.status === 'ACTIVE';
  const isQuestionRevealed = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const shortUnit = getChronoShortUnit(round);
  const activeBrutalEvent =
    chronoSub === 'CHRONO_SUB2_TRAP' ? getChronoBrutalEventMeta(round.chronoActiveEvent) : null;

  const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2500 : 1960);
  const maxY = round.yearMax ?? (round.yearUnit === 'BE' ? 2569 : 2026);
  const span = Math.max(1, maxY - minY);

  // Real-time authoritative countdown driven by timerEndAt
  useEffect(() => {
    lastSecRef.current = -1;
    soundFX.cancelScheduledCountdown();
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = round.status;

    if (
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      (round.timerEndAt === null && round.timerStartedAt === null)
    ) {
      const nextRem =
        round.timerRemainingMs !== null
          ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
          : round.durationSeconds;
      if (
        prevStatus === 'ACTIVE' &&
        round.status === 'LOCKED' &&
        prevSecRef.current !== null &&
        prevSecRef.current > 0
      ) {
        const key = `${round.id}:locked:${round.timerStartedAt ?? 'x'}`;
        if (timeUpKeyRef.current !== key) {
          timeUpKeyRef.current = key;
          soundFX.playTimeUp();
        }
      }
      prevSecRef.current = nextRem;
      setSecondsLeft(nextRem);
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
      if (left === 0 && (prevSec === null || prevSec > 0)) {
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
    getAuthoritativeNow,
  ]);

  const isUrgent =
    isActive &&
    round.isTimerRunning !== false &&
    secondsLeft > 0 &&
    secondsLeft <= URGENT_THRESHOLD_SEC;

  // Compute zero-overlap per-team reveal verdicts aligned directly above the 4 seated mascots
  const teamVerdicts: Record<TeamId, TeamRevealVerdict> = useMemo(() => {
    const activeTids = getActiveTeamIds(teams);
    let maxDiff = 0;
    for (const tid of activeTids) {
      const s = submissions[tid];
      if (!s) continue;
      const d = Math.abs(Number(s.value) - round.targetYear);
      if (Number.isFinite(d) && d > maxDiff) maxDiff = d;
    }

    const out = {} as Record<TeamId, TeamRevealVerdict>;
    for (const tid of TEAM_ORDER) {
      const sub = submissions[tid];
      const guess = sub ? Number(sub.value) : NaN;
      const hasGuess = Boolean(sub) && Number.isFinite(guess);
      const diff = hasGuess ? Math.abs(guess - round.targetYear) : span;
      const scored = hasGuess ? scoreChronoTeam(round, tid, guess, maxDiff) : { delta: 0, label: '' };
      const netTraps = chronoSub === 'CHRONO_SUB2_TRAP' ? getChronoNetTraps(round, tid) : 0;
      const isTrapBreaker = hasGuess && chronoSub === 'CHRONO_SUB2_TRAP' && netTraps >= 1 && diff === 0;
      const closenessPct = !hasGuess
        ? 6
        : diff === 0
        ? 100
        : diff === 1
        ? 82
        : diff === 2
        ? 64
        : Math.max(10, Math.round(100 * Math.max(0, 1 - diff / Math.max(12, span * 0.45))));

      out[tid] = {
        tid,
        hasGuess,
        guess: hasGuess ? guess : 0,
        diff,
        delta: scored.delta,
        isAutoTimeout: Boolean(sub?.isAutoTimeout),
        isTrapBreaker,
        closenessPct,
        label: shortHouseLabel(teams[tid], tid),
        accent: HOUSE_ACCENT[tid],
      };
    }
    return out;
  }, [teams, submissions, round, chronoSub, span]);

  const questionText = round.questionText || round.title || 'เดาให้ใกล้ที่สุดล่ะ~';
  const questionFontClass =
    questionText.length > 72
      ? 'text-[clamp(1.85rem,2.9vw,3.15rem)]'
      : questionText.length > 44
      ? 'text-[clamp(2.2rem,3.4vw,3.65rem)]'
      : 'text-[clamp(2.55rem,3.9vw,4.25rem)]';

  const krampusSpeech = isRevealed
    ? 'เฉลยแล้ว! ใครมั่วบ้าง~'
    : isActive
    ? isUrgent
      ? 'หมดเวลาแล้วนะ~!'
      : 'เร็วเข้า ข้ารออยู่~'
    : 'พร้อมเดาหรือยัง~';

  return (
    <div
      className="fixed inset-0 z-20 w-screen h-screen overflow-hidden select-none bg-[#120D0D] text-[#F8F1E3]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Pulsing Red Urgency Border (<= 10s) */}
      {isUrgent && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] border-[10px] border-rose-500 animate-pulse shadow-[inset_0_0_60px_rgba(225,29,72,0.75)]"
        />
      )}

      {/* =====================================================================
          1. FULL-BLEED ILLUSTRATED CINEMA ENVIRONMENT (BACKGROUND LAYER)
      ===================================================================== */}
      <img
        src={customBgFailed ? MANOR_ASSETS.backgrounds.game2Cinema : '/assets/game2/cinema-stage-bg.png'}
        onError={() => {
          if (!customBgFailed) setCustomBgFailed(true);
        }}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 72% 60% at 50% 45%, rgba(18,13,13,0.18) 0%, rgba(18,13,13,0.62) 72%, rgba(10,6,8,0.92) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-40 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(14,9,10,0.88) 0%, rgba(14,9,10,0.34) 60%, rgba(14,9,10,0) 100%)',
        }}
      />

      {/* =====================================================================
          2. BOXLESS PERIMETER HUD (TOP-LEFT HEADER + GIANT RINGLESS TIMER)
      ===================================================================== */}
      <header className="absolute inset-x-0 top-0 z-30 flex items-start justify-between px-[3.2vw] pt-[1.8vh] pointer-events-none">
        <div
          className="flex flex-col gap-0.5 max-w-[74vw]"
          style={{ textShadow: '0 2px 4px rgba(0,0,0,0.9), 0 6px 20px rgba(0,0,0,0.95)' }}
        >
          <div
            className="font-bold tracking-wide text-[#F6C76A]"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(1.15rem, 1.95vw, 2.45rem)',
              lineHeight: 1.2,
            }}
          >
            ห้อง 2 · โรงหนังย้อนเวลา · {partNum === 1 ? 'รอบแรก' : partNum === 2 ? 'รอบกับดัก' : 'รอบเก้าอี้'} ข้อ {questionNumber}
          </div>
          <div
            className="font-semibold text-[#F3E8D2]"
            style={{ fontSize: 'clamp(0.9rem, 1.25vw, 1.6rem)', lineHeight: 1.3 }}
          >
            ตรงเป๊ะ <span className="text-[#F6C76A] font-extrabold">ได้ 600 ฿</span> · พลาด 1 {shortUnit}{' '}
            <span className="text-[#F6C76A] font-extrabold">ได้ 300 ฿</span> · ยิ่งมั่วยิ่งเสียเยอะ
            {activeBrutalEvent && (
              <span className="ml-3 text-[#FCA5A5] font-bold">
                · {activeBrutalEvent.icon} {activeBrutalEvent.title}
              </span>
            )}
          </div>
        </div>

        {/* Top-Right Giant Ringless Pure-Seconds Countdown Numeral */}
        <div
          className="shrink-0 flex items-center justify-end transition-opacity duration-300"
          style={{ opacity: isRevealed ? 0 : 1 }}
        >
          <span
            aria-label={`เหลือเวลา ${secondsLeft} วินาที`}
            className={`font-black tabular-nums leading-none ${
              isUrgent ? 'text-[#E11D48] animate-pulse' : 'text-[#F6C76A]'
            }`}
            style={{
              fontSize: 'clamp(3.2rem, 5.4vw, 6.4rem)',
              textShadow: isUrgent
                ? '0 0 28px rgba(225,29,72,0.85), 0 4px 16px rgba(0,0,0,0.95)'
                : '0 0 24px rgba(246,199,106,0.45), 0 4px 16px rgba(0,0,0,0.95)',
            }}
          >
            {secondsLeft}
          </span>
        </div>
      </header>

      {/* =====================================================================
          3. PERSISTENT WIDE DARK FILM-GRAIN CINEMA SCREEN WITH VELVET CURTAINS
             (NEVER VANISHES ACROSS BLANK, QUESTION, AND REVEAL!)
      ===================================================================== */}
      <section
        aria-label={isRevealed ? 'เฉลยโรงหนังย้อนเวลา' : 'จอภาพยนตร์ย้อนเวลา'}
        className="absolute z-20 flex flex-col overflow-hidden rounded-2xl border-2 border-[#C89D54]/60 shadow-[0_24px_64px_rgba(0,0,0,0.92)]"
        style={{
          left: '2.5vw',
          right: '2.5vw',
          top: '12.5vh',
          bottom: '30.5vh',
          background: '#09080c',
        }}
      >
        {/* Subtle Animated Film-Noise Grain & Projector Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 76% 72% at 50% 45%, rgba(42,28,24,0.88) 0%, rgba(16,11,11,0.96) 65%, #090606 100%)',
            boxShadow: 'inset 0 0 72px rgba(0,0,0,0.92)',
          }}
        />
        <img
          src={MANOR_ASSETS.elements.filmGrainOverlay}
          alt=""
          aria-hidden="true"
          className="mn-grain pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-screen"
        />
        <div
          aria-hidden="true"
          className="mn-flicker pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 62% 56% at 50% 44%, rgba(255,236,204,0.12) 0%, rgba(255,236,204,0) 100%)',
          }}
        />

        {/* Rich Crimson Velvet Theater Curtains Draping Left & Right Borders */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[4.2vw] max-w-[78px] z-20"
          style={{
            background:
              'repeating-linear-gradient(90deg, #4B0C16 0px, #7A1625 14px, #3A0810 26px, #681220 38px)',
            boxShadow: 'inset -12px 0 24px rgba(0,0,0,0.75), 10px 0 28px rgba(0,0,0,0.8)',
            borderRight: '2px solid rgba(200,157,84,0.45)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-[4.2vw] max-w-[78px] z-20"
          style={{
            background:
              'repeating-linear-gradient(270deg, #4B0C16 0px, #7A1625 14px, #3A0810 26px, #681220 38px)',
            boxShadow: 'inset 12px 0 24px rgba(0,0,0,0.75), -10px 0 28px rgba(0,0,0,0.8)',
            borderLeft: '2px solid rgba(200,157,84,0.45)',
          }}
        />

        {/* SCREEN CONTENT INSIDE CURTAINS */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between px-[6vw] py-[2.8vh]">
          {!isRevealed ? (
            /* BLANK (projector warming up) OR QUESTION + ???? (ZERO eyebrow tabs!) */
            isQuestionRevealed ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-4">
                <h1
                  className={`font-bold text-[#F8F1E3] leading-[1.35] max-w-[92%] ${questionFontClass}`}
                  style={{
                    fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                    textShadow: '0 0 24px rgba(255,230,190,0.34), 0 4px 14px rgba(0,0,0,0.9)',
                  }}
                >
                  {questionText}
                </h1>

                <div
                  className="font-extrabold tracking-[0.18em] pl-[0.18em] text-[#F6C453] tabular-nums"
                  style={{
                    fontSize: 'clamp(3rem, 5.6vw, 6.8rem)',
                    lineHeight: 1.05,
                    textShadow: '0 0 36px rgba(246,196,83,0.58), 0 4px 14px rgba(0,0,0,0.95)',
                  }}
                >
                  ????
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div
                  className="w-36 h-36 rounded-full opacity-25 animate-pulse"
                  style={{
                    background: 'radial-gradient(circle, rgba(255,236,190,0.75) 0%, transparent 70%)',
                  }}
                />
              </div>
            )
          ) : (
            /* CLEAN CINEMATIC SPOTLIGHT REVEAL: Top Question -> True Center Gold Answer -> Bottom 4-Team Strip */
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
              {/* TOP ZONE: Enlarged Question Recap Cleanly Padded Below Top Rim */}
              <div className="shrink-0 flex flex-col items-center text-center pt-2 px-4">
                <h1
                  className="font-extrabold text-[#F8F1E3] leading-snug line-clamp-2 max-w-[94%]"
                  style={{
                    fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                    fontSize: 'clamp(1.45rem, 2.35vw, 2.75rem)',
                    textShadow: '0 3px 12px rgba(0,0,0,0.95)',
                  }}
                >
                  {questionText}
                </h1>
              </div>

              {/* TRUE CENTER FOCAL ZONE: Unobstructed Glowing Gold Answer Spotlight */}
              <div className="flex-1 min-h-0 flex items-center justify-center py-2">
                <div className="inline-flex items-center gap-3 px-9 py-3 rounded-full border-[3px] border-[#F6C453] bg-gradient-to-b from-[#2E1912]/95 to-[#160B0A]/95 shadow-[0_0_52px_rgba(246,196,83,0.65)]">
                  <span
                    className="font-black tracking-wide text-[#FFE28A] tabular-nums whitespace-nowrap"
                    style={{
                      fontSize: 'clamp(2rem, 3.6vw, 4.2rem)',
                      textShadow: '0 0 28px rgba(246,196,83,0.85), 0 4px 12px rgba(0,0,0,0.95)',
                    }}
                  >
                    ★ เฉลย: {formatChronoRevealAnswer(round.targetYear, round)} ★
                  </span>
                </div>
              </div>

              {/* BOTTOM STRIP: Unboxed 4-Column Layout Anchored Flush Above Seated Mascots */}
              <div className="shrink-0 grid grid-cols-4 gap-[2.2vw] items-end pb-1 px-[4vw]">
                {TEAM_ORDER.map((tid) => {
                  const v = teamVerdicts[tid];
                  const isExact = v.hasGuess && v.diff === 0;
                  const isClose = v.hasGuess && v.diff === 1;

                  return (
                    <div
                      key={tid}
                      className="h-full flex flex-col justify-end items-center text-center gap-2.5 px-2 py-2"
                    >
                      {/* 1. LARGE Submitted Guess */}
                      <div
                        className="font-extrabold tabular-nums leading-tight whitespace-nowrap text-white"
                        style={{
                          fontSize: 'clamp(1.35rem, 2.05vw, 2.5rem)',
                          textShadow: '0 3px 12px rgba(0,0,0,0.95)',
                        }}
                      >
                        {v.hasGuess ? (
                          formatChronoValue(v.guess, round)
                        ) : (
                          <span className="text-rose-300">ไม่ทัน</span>
                        )}
                      </div>

                      {/* 2. Clear Distance Pill */}
                      {v.isAutoTimeout ? (
                        <span className="px-3.5 py-1 rounded-full bg-rose-950/90 border border-rose-400/70 text-rose-200 font-bold text-sm xl:text-base whitespace-nowrap">
                          ⏱️ ไม่ทัน ข้าเดาให้เอง~
                        </span>
                      ) : !v.hasGuess ? (
                        <span className="px-3.5 py-1 rounded-full bg-slate-900/90 border border-slate-600 text-slate-300 font-bold text-sm xl:text-base whitespace-nowrap">
                          ไม่ยอมตอบ
                        </span>
                      ) : isExact ? (
                        <span className="px-4 py-1 rounded-full bg-[#F6C453] text-[#1A0F0A] font-black text-sm xl:text-lg shadow-[0_0_20px_rgba(246,196,83,0.75)] whitespace-nowrap">
                          ★ ตรงเป๊ะ
                        </span>
                      ) : isClose ? (
                        <span className="px-3.5 py-1 rounded-full bg-amber-500/25 border border-amber-300 text-amber-200 font-bold text-sm xl:text-base whitespace-nowrap">
                          พลาด 1 {shortUnit}
                        </span>
                      ) : (
                        <span className="px-3.5 py-1 rounded-full bg-rose-950/85 border border-rose-400/60 text-rose-200 font-bold text-sm xl:text-base whitespace-nowrap">
                          พลาด {v.diff} {shortUnit}
                        </span>
                      )}

                      {/* 3. HUGE High-Contrast Money Delta Badge */}
                      <div
                        className={`px-5 py-1.5 rounded-2xl border-2 font-black tabular-nums whitespace-nowrap shadow-xl ${
                          v.delta > 0
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.45)]'
                            : v.delta < 0
                            ? 'bg-rose-600/35 border-rose-400 text-rose-100 shadow-[0_0_20px_rgba(225,29,72,0.4)]'
                            : 'bg-slate-800/75 border-slate-500/60 text-slate-300'
                        }`}
                        style={{ fontSize: 'clamp(1.35rem, 2.05vw, 2.45rem)' }}
                      >
                        {v.delta > 0
                          ? `+${v.delta.toLocaleString()} ฿${v.isTrapBreaker ? ' ⚡x2' : ''}`
                          : `${v.delta.toLocaleString()} ฿`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          RIGHT FREE-STANDING KRAMPUS CUTOUT (SUBTLE CORNER — NEVER BLOCKS SCREEN)
      ===================================================================== */}
      {!isRevealed && (
        <div
          className="fixed z-30 flex flex-col items-center pointer-events-none"
          style={{ right: '1.2vw', bottom: '28vh', width: 'clamp(6rem, 8.8vw, 11.5rem)' }}
        >
          <div
            className="mb-1 font-bold text-[#F6C76A] whitespace-nowrap -rotate-3"
            style={{
              fontFamily: "'Mali', 'IBM Plex Sans Thai Looped', cursive",
              fontSize: 'clamp(0.85rem, 1.3vw, 1.7rem)',
              textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 14px rgba(246,199,106,0.45)',
            }}
          >
            {krampusSpeech}
          </div>
          <img
            src={resolveKrampusWithUrgency('cinema', {
              isUrgentOrTimeout: isActive && secondsLeft <= 10,
            })}
            alt="ครามปุส"
            className="mn-float w-full h-auto object-contain"
            style={{ filter: 'drop-shadow(0 12px 20px rgba(0,0,0,0.85))' }}
          />
        </div>
      )}

      {/* =====================================================================
          4. FOREGROUND VELVET CINEMA SEATS & REACTIVE TEAM CHARACTERS (BOTTOM)
      ===================================================================== */}
      <footer
        aria-label="ที่นั่งผู้เข้าแข่งขันในโรงหนัง"
        className="absolute inset-x-0 bottom-0 z-30 h-[29vh] grid grid-cols-4 gap-[2.4vw] px-[10.5vw] pb-0 items-end pointer-events-none"
      >
        {TEAM_ORDER.map((tid, idx) => {
          const team = teams[tid];
          const hasAnswered = Boolean(submissions[tid]);
          const charSrc = getTeamCharSrc(team, tid);
          const seatLabel = shortHouseLabel(team, tid);
          const accent = HOUSE_ACCENT[tid];
          const verdict = teamVerdicts[tid];

          return (
            <div
              key={tid}
              className="relative w-full h-full flex flex-col items-center justify-end"
            >
              {/* Full-Body Character Sprite Seated Behind Velvet Chair Back */}
              <img
                src={charSrc}
                alt={seatLabel}
                className="relative z-10 h-[76%] w-auto object-contain object-bottom will-change-transform"
                style={{
                  marginBottom: '-18%',
                  transform: hasAnswered
                    ? 'translateY(-14px) scale(1.08)'
                    : 'translateY(10px) scale(0.95)',
                  filter: hasAnswered
                    ? 'brightness(1.08) saturate(1.15) drop-shadow(0 0 18px rgba(246, 196, 83, 0.9))'
                    : 'brightness(0.32) saturate(0.2) contrast(0.95)',
                  transition:
                    'transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1), filter 380ms ease-out',
                }}
              />

              {/* Plush Crimson Velvet Cinema Seat Silhouette (Foreground) */}
              <div
                className="relative z-20 w-full h-[40%] flex items-center justify-center pt-2 px-2"
                style={{
                  borderRadius: '42% 42% 0 0 / 54% 54% 0 0',
                  background: hasAnswered
                    ? 'linear-gradient(180deg, #6B1624 0%, #4A0E17 55%, #2B070D 100%)'
                    : 'linear-gradient(180deg, #3D0D15 0%, #27080D 60%, #160407 100%)',
                  boxShadow: hasAnswered
                    ? 'inset 0 3px 0 rgba(246,196,83,0.45), 0 -6px 24px rgba(246,196,83,0.28), 0 -10px 26px rgba(0,0,0,0.85)'
                    : 'inset 0 2px 0 rgba(255,220,200,0.12), 0 -10px 24px rgba(0,0,0,0.88)',
                  transition: 'background 360ms ease, box-shadow 360ms ease',
                }}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-x-[10%] top-[14%] bottom-0 pointer-events-none"
                  style={{
                    borderRadius: '40% 40% 0 0 / 50% 50% 0 0',
                    borderTop: hasAnswered
                      ? '1.5px solid rgba(246,196,83,0.38)'
                      : '1px solid rgba(255,255,255,0.08)',
                  }}
                />

                {/* Seat Front Readout: Clean Team Label */}
                <div
                  className="relative z-10 flex items-center gap-1.5 font-extrabold tracking-wide transition-all duration-300"
                  style={{
                    fontSize: 'clamp(0.95rem, 1.35vw, 1.75rem)',
                    color: isRevealed || hasAnswered ? '#F6C453' : 'rgba(205,191,176,0.45)',
                    textShadow:
                      isRevealed || hasAnswered
                        ? '0 0 14px rgba(246,196,83,0.75), 0 2px 6px rgba(0,0,0,0.95)'
                        : '0 2px 4px rgba(0,0,0,0.9)',
                  }}
                >
                  {!isRevealed && hasAnswered && <span aria-hidden="true">✓</span>}
                  <span style={{ color: isRevealed || hasAnswered ? accent : undefined }}>
                    {seatLabel || `Team ${idx + 1}`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </footer>
    </div>
  );
};
