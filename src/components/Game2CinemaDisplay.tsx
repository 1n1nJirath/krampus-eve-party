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
import { computeSecondsLeft } from '../logic/syncLogic';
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
    if (
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      (round.timerEndAt === null && round.timerStartedAt === null)
    ) {
      setSecondsLeft(
        round.timerRemainingMs !== null
          ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
          : round.durationSeconds
      );
      return;
    }
    const endAt =
      typeof round.timerEndAt === 'number'
        ? round.timerEndAt
        : (round.timerStartedAt as number) + round.durationSeconds * 1000;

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
    getAuthoritativeNow,
  ]);

  const isUrgent = isActive && round.isTimerRunning !== false && secondsLeft > 0 && secondsLeft <= 10;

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

  const questionText = round.questionText || round.title || 'ทายคำตอบให้ใกล้เคียงที่สุด';
  const questionFontClass =
    questionText.length > 72
      ? 'text-[clamp(1.2rem,2.05vw,2.45rem)]'
      : questionText.length > 44
      ? 'text-[clamp(1.45rem,2.5vw,3rem)]'
      : 'text-[clamp(1.75rem,3vw,3.6rem)]';

  const krampusSpeech = isRevealed
    ? 'เฉลยแล้วน้า~'
    : isActive
    ? isUrgent
      ? 'จะหมดเวลาแล้ว~!'
      : 'รีบๆ หน่อย~'
    : 'พร้อมทายหรือยัง~';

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
            ห้อง 2 · โรงหนังย้อนเวลา · พาร์ทที่ {partNum} · ข้อที่ {questionNumber}
          </div>
          <div
            className="font-semibold text-[#F3E8D2]"
            style={{ fontSize: 'clamp(0.9rem, 1.25vw, 1.6rem)', lineHeight: 1.3 }}
          >
            ตรงเป๊ะ <span className="text-[#F6C76A] font-extrabold">+600 ฿</span> · ห่าง 1 {shortUnit}{' '}
            <span className="text-[#F6C76A] font-extrabold">+300 ฿</span> · ยิ่งห่างยิ่งโดนหัก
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
        className="absolute z-20 flex flex-col overflow-hidden rounded-2xl border-2 border-[#C89D54]/55 shadow-[0_24px_64px_rgba(0,0,0,0.92)]"
        style={{
          left: '4.5vw',
          right: '4.5vw',
          top: '12.5vh',
          bottom: '30.5vh',
          background: '#0d0a09',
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
            /* CLEAN CINEMATIC SPOTLIGHT REVEAL (2 LAYERS — ZERO OVERLAPPING PINS) */
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
              {/* UPPER CINEMA FOCAL ZONE: Question Recap + MASSIVE Gold Answer Plaque */}
              <div className="shrink-0 flex flex-col items-center text-center gap-2 pt-1">
                <h1
                  className="font-bold text-[#F3E8D2]/95 leading-snug line-clamp-2 max-w-[92%]"
                  style={{
                    fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                    fontSize: 'clamp(1.05rem, 1.7vw, 2.05rem)',
                    textShadow: '0 3px 10px rgba(0,0,0,0.95)',
                  }}
                >
                  {questionText}
                </h1>

                <div className="inline-flex items-center gap-3 px-7 py-2 rounded-full border-2 border-[#F6C453] bg-gradient-to-b from-[#2A1712]/95 to-[#160B0A]/95 shadow-[0_0_40px_rgba(246,196,83,0.55)]">
                  <span
                    className="font-black tracking-wide text-[#FFE28A] tabular-nums whitespace-nowrap"
                    style={{
                      fontSize: 'clamp(1.5rem, 2.9vw, 3.4rem)',
                      textShadow: '0 0 24px rgba(246,196,83,0.8)',
                    }}
                  >
                    ★ เฉลย: {formatChronoRevealAnswer(round.targetYear, round)} ★
                  </span>
                </div>
              </div>

              {/* LOWER CINEMA COMPARISON STAGE: 4 Zero-Overlap Spotlight Columns Directly Above Seated Mascots */}
              <div className="flex-1 min-h-0 grid grid-cols-4 gap-[2.4vw] items-end pb-1">
                {TEAM_ORDER.map((tid) => {
                  const v = teamVerdicts[tid];
                  const isExact = v.hasGuess && v.diff === 0;
                  const isClose = v.hasGuess && v.diff === 1;
                  const barColor = isExact
                    ? 'linear-gradient(90deg, #F59E0B, #FDE68A)'
                    : isClose
                    ? 'linear-gradient(90deg, #059669, #6EE7B7)'
                    : v.diff === 2
                    ? 'linear-gradient(90deg, #64748B, #CBD5E1)'
                    : 'linear-gradient(90deg, #991B1B, #FB7185)';

                  return (
                    <div
                      key={tid}
                      className="h-full flex flex-col justify-end items-center text-center gap-2 px-3 py-3 rounded-2xl"
                      style={{
                        background: isExact
                          ? 'linear-gradient(180deg, rgba(246,196,83,0.18) 0%, rgba(246,196,83,0.05) 100%)'
                          : 'linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(0,0,0,0.22) 100%)',
                        border: isExact
                          ? '1.5px solid rgba(246,196,83,0.75)'
                          : '1px solid rgba(255,255,255,0.12)',
                      }}
                    >
                      {/* 1. Accuracy / Distance Pill (or Auto-Timeout Warning) */}
                      {v.isAutoTimeout ? (
                        <span className="px-3 py-1 rounded-full bg-rose-950/95 border border-rose-400 text-rose-200 font-black text-xs xl:text-sm whitespace-nowrap">
                          ⏱️ หมดเวลา · ระบบสุ่มให้
                        </span>
                      ) : !v.hasGuess ? (
                        <span className="px-3 py-1 rounded-full bg-slate-900/90 border border-slate-600 text-slate-300 font-black text-xs xl:text-sm whitespace-nowrap">
                          ไม่ได้ส่งคำตอบ
                        </span>
                      ) : isExact ? (
                        <span className="px-3.5 py-1 rounded-full bg-[#F6C453] text-[#1A0F0A] font-black text-xs xl:text-base shadow-[0_0_20px_rgba(246,196,83,0.8)] whitespace-nowrap">
                          🎯 ตรงเป๊ะ!
                        </span>
                      ) : isClose ? (
                        <span className="px-3 py-1 rounded-full bg-emerald-500/25 border border-emerald-400 text-emerald-200 font-black text-xs xl:text-sm whitespace-nowrap">
                          ✨ ห่าง 1 {shortUnit}
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-rose-950/85 border border-rose-500/70 text-rose-200 font-black text-xs xl:text-sm whitespace-nowrap">
                          ห่าง {v.diff} {shortUnit}
                        </span>
                      )}

                      {v.isTrapBreaker && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/25 border border-amber-300 text-amber-200 font-black text-[11px] xl:text-xs whitespace-nowrap">
                          🔥 ฝ่ากับดัก x2!
                        </span>
                      )}

                      {/* 2. Clean Horizontal Closeness Bar */}
                      <div className="w-full space-y-1">
                        <div className="w-full h-3 rounded-full bg-black/75 border border-white/15 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${v.closenessPct}%`,
                              background: barColor,
                              boxShadow: isExact ? '0 0 14px rgba(246,196,83,0.85)' : undefined,
                            }}
                          />
                        </div>
                      </div>

                      {/* 3. Guessed Answer Preview inside Beam */}
                      <div
                        className="font-black tabular-nums leading-tight whitespace-nowrap"
                        style={{
                          fontSize: 'clamp(1rem, 1.45vw, 1.85rem)',
                          color: v.accent,
                          textShadow: '0 2px 8px rgba(0,0,0,0.95)',
                        }}
                      >
                        {v.hasGuess ? formatChronoValue(v.guess, round) : '—'}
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

                {/* Seat Front Readout: Guessed Answer + Huge Cash Delta on Reveal, else Team N */}
                {isRevealed ? (
                  <div
                    className="relative z-10 flex flex-col items-center leading-tight font-black tabular-nums"
                    style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}
                  >
                    <span
                      className="text-[clamp(0.85rem,1.2vw,1.5rem)] whitespace-nowrap"
                      style={{ color: accent }}
                    >
                      {seatLabel}
                    </span>
                    <span
                      className="text-[clamp(1.1rem,1.65vw,2.15rem)] whitespace-nowrap"
                      style={{
                        color:
                          verdict.delta > 0
                            ? '#6EE7B7'
                            : verdict.delta < 0
                            ? '#FF8A92'
                            : '#F6C453',
                      }}
                    >
                      {verdict.delta > 0
                        ? `+${verdict.delta.toLocaleString()} ฿`
                        : `${verdict.delta.toLocaleString()} ฿`}
                    </span>
                  </div>
                ) : (
                  <div
                    className="relative z-10 flex items-center gap-1.5 font-extrabold tracking-wide transition-all duration-300"
                    style={{
                      fontSize: 'clamp(0.95rem, 1.35vw, 1.75rem)',
                      color: hasAnswered ? '#F6C453' : 'rgba(205,191,176,0.45)',
                      textShadow: hasAnswered
                        ? '0 0 14px rgba(246,196,83,0.75), 0 2px 6px rgba(0,0,0,0.95)'
                        : '0 2px 4px rgba(0,0,0,0.9)',
                    }}
                  >
                    {hasAnswered && <span aria-hidden="true">✓</span>}
                    <span style={{ color: hasAnswered ? accent : undefined }}>
                      {seatLabel || `Team ${idx + 1}`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </footer>
    </div>
  );
};
