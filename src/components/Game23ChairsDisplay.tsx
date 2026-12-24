import { getRoom2Label } from '../logic/stageNames';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId } from '../types/game';
import {
  getDisplayTeamLabel,
  getNormalizedChairAssignments,
} from '../logic/adminFlowLogic';
import {
  calculateSingleChronoChairDelta,
  formatChronoRevealAnswer,
  getChronoShortUnit,
} from '../logic/chronoLogic';
import { computeSecondsLeft, URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { resolveKrampusWithUrgency } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import '../styles/manorElements.css';

interface Game23ChairsDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  getAuthoritativeNow: () => number;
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

export const Game23ChairsDisplay: React.FC<Game23ChairsDisplayProps> = ({
  round,
  teams,
  getAuthoritativeNow,
}) => {
  const [customBgFailed, setCustomBgFailed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const prevSecRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string>(round.status);
  const timeUpKeyRef = useRef<string | null>(null);

  const isRevealed = round.status === 'REVEALED';
  const isActive = round.status === 'ACTIVE';
  const questionNumber = extractQuestionNumber(round);
  const unit = getChronoShortUnit(round);

  const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2533 : 1990);
  const maxY = round.yearMax ?? minY + 9;
  const years = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < 10; i++) {
      arr.push(minY + i);
    }
    return arr;
  }, [minY]);
  const lastSeatYear = years[years.length - 1] ?? maxY;
  const isAnchorsOnly = round.offlineChairMode === 'anchors_only';
  const isQuestionRevealed = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const isChoicesRevealed = round.status !== 'IDLE' || Boolean(round.game23ChoicesRevealed);
  const assignments = useMemo(() => getNormalizedChairAssignments(round), [round]);

  // Real-time authoritative countdown driven by timerEndAt (with simultaneous lock-transition buzzer)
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

  const questionText = round.questionText || round.title || 'เรื่องนี้เกิดปีไหนนะ?';
  const questionFontClass =
    questionText.length > 65
      ? 'text-[clamp(1.8rem,2.85vw,3.1rem)]'
      : questionText.length > 40
      ? 'text-[clamp(2.15rem,3.35vw,3.6rem)]'
      : 'text-[clamp(2.5rem,3.85vw,4.15rem)]';

  const krampusSpeech = isRevealed
    ? 'นั่งผิดตัว ข้าเก็บเงินนะ~'
    : isUrgent
    ? 'เร็วเข้า! ใกล้หมดเวลาแล้ว~'
    : isActive
    ? 'วิ่งสิ วิ่ง! ข้านับอยู่นะ~'
    : isChoicesRevealed
    ? 'เล็งตัวไหนไว้ล่ะ~'
    : isQuestionRevealed
    ? 'อย่าเพิ่งวิ่งนะ~'
    : 'ยืดขาไว้เลย~';

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#F3E8D2]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Pulsing Red Urgency Border (Synchronized with <= URGENT_THRESHOLD_SEC ticks) */}
      {isUrgent && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] border-[10px] border-rose-500 animate-pulse shadow-[inset_0_0_60px_rgba(225,29,72,0.75)]"
        />
      )}
      {/* =====================================================================
          1. FULL-BLEED VINTAGE CINEMA AUDITORIUM BACKDROP (UNIFIED WITH 2.1)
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
            'radial-gradient(ellipse 72% 58% at 50% 42%, rgba(18,13,13,0.18) 0%, rgba(16,10,12,0.68) 70%, rgba(10,6,8,0.92) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-40 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(14,9,10,0.88) 0%, rgba(14,9,10,0.34) 60%, transparent 100%)',
        }}
      />

      {/* Volumetric Projector Light Cone + Draped Crimson Curtains & Golden Bells */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <linearGradient id="g23-beam" x1="0%" y1="50%" x2="100%" y2="45%">
            <stop offset="0%" stopColor="#FFE8BA" stopOpacity="0.46" />
            <stop offset="50%" stopColor="#F6C76A" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#F6C76A" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="g23-drape" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#5D121E" stopOpacity="0.92" />
            <stop offset="72%" stopColor="#3B0B13" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#1B0609" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          className="mn-beam"
          points="300,590 300,636 600,670 620,210"
          fill="url(#g23-beam)"
          style={{ mixBlendMode: 'screen' }}
        />
        <path
          d="M 480 0 Q 720 120 960 58 Q 1200 120 1440 0 Z"
          fill="url(#g23-drape)"
          opacity="0.72"
        />
        <path
          d="M 520 16 Q 740 98 960 48 Q 1180 98 1400 16"
          fill="none"
          stroke="#1E4229"
          strokeWidth="16"
          strokeLinecap="round"
          opacity="0.82"
        />
        <path
          d="M 520 16 Q 740 98 960 48 Q 1180 98 1400 16"
          fill="none"
          stroke="#C89D54"
          strokeWidth="3"
          strokeDasharray="6 14"
          strokeLinecap="round"
        />
      </svg>

      {/* =====================================================================
          2. MINIMAL TOP-LEFT HEADER & GIANT TOP-RIGHT COUNTDOWN RING
      ===================================================================== */}
      <header className="absolute inset-x-0 top-0 z-30 flex items-start justify-between px-[3.2vw] pt-[2vh] pointer-events-none">
        <div
          className="flex flex-col gap-1 max-w-[74vw]"
          style={{ textShadow: '0 2px 4px rgba(0,0,0,0.92), 0 6px 20px rgba(0,0,0,0.95)' }}
        >
          <div
            className="font-bold tracking-wide text-[#F6C76A]"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(1.15rem, 1.95vw, 2.55rem)',
              lineHeight: 1.25,
            }}
          >
            {getRoom2Label('CHRONO_SUB3_FAST_FINGER', questionNumber)}
          </div>
          <div
            className="font-semibold text-[#F3E8D2]"
            style={{ fontSize: 'clamp(0.9rem, 1.25vw, 1.65rem)', lineHeight: 1.35 }}
          >
            ตรงเป๊ะ <span className="text-[#F6C76A] font-extrabold">ได้ 1,000 ฿</span> · พลาดไม่เกิน 2 {unit}{' '}
            <span className="text-[#F6C76A] font-extrabold">ได้ 400 ฿</span> · ยิ่งมั่วยิ่งเสียเยอะ
          </div>
        </div>

        {/* Giant Top-Right Ringless Pure-Seconds Countdown */}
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
              fontSize: 'clamp(3.2rem, 5.4vw, 6.2rem)',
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
          3. UNIFIED FULL-WIDTH BLACK CINEMA SCREEN FRAME (FLUSH ABOVE CHAIRS)
      ===================================================================== */}
      <section
        aria-label="จอภาพยนตร์คำถาม"
        className="absolute z-20 flex flex-col overflow-hidden rounded-2xl border-2 border-[#C89D54]/60 shadow-[0_24px_64px_rgba(0,0,0,0.92)]"
        style={{
          left: '2.5vw',
          right: '2.5vw',
          top: '12.5vh',
          bottom: '39.5vh',
          background: '#09080c',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: isRevealed
              ? 'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(72,46,32,0.88) 0%, rgba(20,14,14,0.96) 62%, #09080c 100%)'
              : 'radial-gradient(ellipse 76% 72% at 50% 45%, rgba(42,28,24,0.88) 0%, rgba(16,11,11,0.96) 65%, #09080c 100%)',
            boxShadow: 'inset 0 0 64px rgba(0,0,0,0.9)',
          }}
        />
        <img
          src={MANOR_ASSETS.elements.filmGrainOverlay}
          alt=""
          aria-hidden="true"
          className="mn-grain pointer-events-none absolute inset-0 w-full h-full object-cover opacity-30 mix-blend-screen"
        />

        {/* Crimson Velvet Theater Curtains Framing Outer Edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[3.8vw] max-w-[70px] z-20"
          style={{
            background:
              'repeating-linear-gradient(90deg, #4B0C16 0px, #7A1625 14px, #3A0810 26px, #681220 38px)',
            boxShadow: 'inset -12px 0 24px rgba(0,0,0,0.75), 10px 0 28px rgba(0,0,0,0.8)',
            borderRight: '2px solid rgba(200,157,84,0.45)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-[3.8vw] max-w-[70px] z-20"
          style={{
            background:
              'repeating-linear-gradient(270deg, #4B0C16 0px, #7A1625 14px, #3A0810 26px, #681220 38px)',
            boxShadow: 'inset 12px 0 24px rgba(0,0,0,0.75), -10px 0 28px rgba(0,0,0,0.8)',
            borderLeft: '2px solid rgba(200,157,84,0.45)',
          }}
        />

        {/* Center Question & Answer Spotlight */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center gap-3 px-[8vw] py-[2vh] text-center">
          {isQuestionRevealed && (
            <>
              <h1
                className={`font-bold text-[#F8F1E3] leading-[1.3] max-w-[92%] ${questionFontClass}`}
                style={{
                  fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                  textShadow: '0 0 22px rgba(255,230,190,0.32), 0 3px 10px rgba(0,0,0,0.9)',
                }}
              >
                {questionText}
              </h1>

              {isRevealed && (
                <div
                  className="font-black tabular-nums tracking-[0.04em] text-[#FFE28A] px-7 py-1.5 rounded-full border-2 border-[#F6C453] bg-[#1D1112]/95 shadow-[0_0_32px_rgba(246,196,83,0.55)]"
                  style={{
                    fontSize: 'clamp(1.6rem, 3.1vw, 3.6rem)',
                    lineHeight: 1.1,
                    textShadow: '0 0 24px rgba(246,196,83,0.8), 0 4px 12px rgba(0,0,0,0.95)',
                  }}
                >
                  ★ เฉลย: {formatChronoRevealAnswer(round.targetYear, round)} ★
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Edge Bar Inside Black Cinema Screen: ⬅ ซ้ายสุด & ขวาสุด ➡ (Never Collides With Chair 1/10 Badges!) */}
        {isChoicesRevealed && (
          <div className="relative z-30 shrink-0 flex items-center justify-between px-[5vw] py-2 bg-black/55 border-t border-[#C89D54]/30 pointer-events-none">
            <div
              className="inline-flex items-center px-4 py-1 rounded-r-full rounded-l-md font-black text-sm md:text-base text-[#FFE28A] shadow-lg"
              style={{
                background: 'linear-gradient(90deg, #6E1725 0%, #4A0E17 75%, rgba(74,14,23,0.2) 100%)',
                borderLeft: '4px solid #F6C76A',
              }}
            >
              ⬅ ซ้ายสุด {minY}
            </div>
            <div
              className="inline-flex items-center px-4 py-1 rounded-l-full rounded-r-md font-black text-sm md:text-base text-[#FFE28A] shadow-lg"
              style={{
                background: 'linear-gradient(270deg, #6E1725 0%, #4A0E17 75%, rgba(74,14,23,0.2) 100%)',
                borderRight: '4px solid #F6C76A',
              }}
            >
              ขวาสุด {lastSeatYear} ➡
            </div>
          </div>
        )}
      </section>

      {/* FREE-STANDING KRAMPUS MASCOT BESIDE RIGHT FRAME CORNER (NEVER BLOCKS TEXT OR ขวาสุด) */}
      <div
        className="absolute z-30 flex flex-col items-center pointer-events-none"
        style={{ right: '4.5%', top: '16%', width: 'clamp(6rem, 8.8vw, 11rem)' }}
      >
        <div
          className="mb-1 font-bold text-[#F6C76A] text-center -rotate-2 whitespace-nowrap"
          style={{
            fontFamily: "'Mali', 'IBM Plex Sans Thai Looped', cursive",
            fontSize: 'clamp(0.85rem, 1.25vw, 1.65rem)',
            textShadow: '0 2px 8px rgba(0,0,0,0.95)',
          }}
        >
          {krampusSpeech}
        </div>
        <img
          src={resolveKrampusWithUrgency(
            round.status === 'ACTIVE' && isChoicesRevealed ? 'chase' : 'cinema',
            { isUrgentOrTimeout: isUrgent }
          )}
          alt="ครามปุส"
          className="mn-float w-full h-auto object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.88)]"
        />
      </div>

      {/* =====================================================================
          4. 10 EQUAL-SIZE PLUSH VELVET CINEMA SEATS (FULL STAGE WIDTH)
      ===================================================================== */}
      <footer
        aria-label="เก้าอี้โรงหนังย้อนเวลา 1 ถึง 10"
        className="absolute inset-x-0 bottom-0 z-30 h-[38.5vh] flex flex-col justify-end px-[2.4vw] pb-[2vh] gap-2"
      >

        {/* 10 IDENTICAL-WIDTH PLUSH CRIMSON VELVET SEATS (`grid-cols-10`) */}
        <div className="grid grid-cols-10 gap-1.5 md:gap-2 xl:gap-2.5 w-full h-[29vh] items-end">
          {years.map((yr, idx) => {
            const seatNum = idx + 1;
            const isEdge = idx === 0 || idx === years.length - 1;
            const showYear = isChoicesRevealed && (isRevealed || !isAnchorsOnly || isEdge);
            const diff = Math.abs(yr - round.targetYear);
            const isExact = isRevealed && diff === 0;
            const isClose = isRevealed && diff > 0 && diff <= 2;
            const isWinningSeat = isExact || isClose;
            const seatedTeamIds = assignments[idx] || [];
            const { delta } = calculateSingleChronoChairDelta(yr, round.targetYear);

            return (
              <div
                key={yr}
                className="relative h-full min-w-0 flex flex-col items-center justify-end"
              >
                {/* Radiant Golden Overhead Spotlight Beam on Exact Winner / Soft Amber on ±2 */}
                {isExact && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -inset-x-3 bottom-0 z-0"
                    style={{
                      background:
                        'radial-gradient(ellipse 80% 90% at 50% 35%, rgba(255,214,102,0.52) 0%, rgba(200,157,84,0.18) 55%, transparent 82%)',
                    }}
                  />
                )}
                {isClose && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-12 -inset-x-1 bottom-0 z-0"
                    style={{
                      background:
                        'radial-gradient(ellipse 75% 80% at 50% 45%, rgba(246,199,106,0.24) 0%, transparent 78%)',
                    }}
                  />
                )}

                {/* REVEAL PHASE ONLY: Full-Body Team Character Sprite(s) Popping Onto Assigned Seat */}
                {isRevealed && seatedTeamIds.length > 0 && (
                  <div className="relative z-20 flex items-end justify-center gap-0.5 -mb-5 pointer-events-none">
                    {seatedTeamIds.map((tid) => {
                      const team = teams[tid];
                      const teamDelta =
                        delta < 0 && tid === round.elfHalfLossTeamId ? delta / 2 : delta;
                      const deltaText =
                        `${teamDelta > 0 ? 'ได้' : 'เสีย'} ${Math.abs(teamDelta).toLocaleString()} ฿`;
                      return (
                        <div
                          key={tid}
                          className="flex flex-col items-center"
                          style={{
                            transition: 'transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                            transform: isWinningSeat
                              ? 'translateY(-10px) scale(1.06)'
                              : 'translateY(2px) scale(0.92)',
                          }}
                        >
                          <div
                            className={`mb-1 px-3 py-1 rounded-full font-extrabold tabular-nums whitespace-nowrap text-sm xl:text-lg shadow-xl ${
                              isExact
                                ? 'bg-amber-400 text-slate-950'
                                : isClose
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-rose-600 text-white border border-rose-300'
                            }`}
                          >
                            {getDisplayTeamLabel(team, tid)} {deltaText}
                          </div>
                          <img
                            src={getTeamCharSrc(team, tid)}
                            alt={getDisplayTeamLabel(team, tid)}
                            className={`${isWinningSeat ? 'mn-bob' : ''} h-20 xl:h-24 w-auto object-contain`}
                            style={{
                              filter: isWinningSeat
                                ? 'brightness(1.1) saturate(1.15) drop-shadow(0 0 20px rgba(255, 210, 95, 0.9))'
                                : 'brightness(0.6) saturate(0.4) contrast(1.05) drop-shadow(0 6px 10px rgba(0,0,0,0.9))',
                              transform: isWinningSeat ? undefined : 'rotate(-4deg)',
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Uniform Plush Crimson Velvet Cinema Seat Backrest */}
                <div
                  className={`relative z-10 w-full h-[64%] flex flex-col items-center justify-between py-2.5 px-1 transition-all duration-500 ${
                    isExact ? 'scale-[1.04]' : isRevealed && !isWinningSeat ? 'opacity-70' : ''
                  }`}
                  style={{
                    borderRadius: '44% 44% 12px 12px / 32% 32% 12px 12px',
                    background: isExact
                      ? 'linear-gradient(180deg, #7E1B2B 0%, #4A0E17 58%, #26060C 100%)'
                      : isClose
                      ? 'linear-gradient(180deg, #621522 0%, #3A0C14 60%, #1F060A 100%)'
                      : 'linear-gradient(180deg, #4B111B 0%, #2D0910 60%, #180408 100%)',
                    boxShadow: isExact
                      ? 'inset 0 2px 0 rgba(255,224,130,0.9), 0 0 28px rgba(246,199,106,0.6), 0 10px 22px rgba(0,0,0,0.88)'
                      : isClose
                      ? 'inset 0 2px 0 rgba(246,199,106,0.55), 0 0 16px rgba(246,199,106,0.28), 0 10px 22px rgba(0,0,0,0.85)'
                      : 'inset 0 2px 0 rgba(200,157,84,0.35), 0 10px 22px rgba(0,0,0,0.85)',
                    border: isExact
                      ? '2px solid #F6C76A'
                      : isClose
                      ? '1.5px solid rgba(246,199,106,0.65)'
                      : '1.5px solid rgba(200,157,84,0.32)',
                  }}
                >
                  {/* Top Antique Brass Circular Seat Number (1–10) */}
                  <div
                    className="w-7 h-7 xl:w-8 xl:h-8 rounded-full flex items-center justify-center font-black tabular-nums text-xs xl:text-sm shadow"
                    style={{
                      background: isExact
                        ? 'linear-gradient(180deg, #FFE28A 0%, #C89D54 100%)'
                        : 'linear-gradient(180deg, #3A2218 0%, #1E110C 100%)',
                      color: isExact ? '#1A0F0A' : '#F6C76A',
                      border: '1.5px solid rgba(246,199,106,0.8)',
                    }}
                  >
                    {seatNum}
                  </div>

                  {/* Bold High-Contrast Year Plaque Centered on Backrest */}
                  <div
                    className={`tabular-nums tracking-tight leading-none transition-all duration-300 ${
                      isExact || isClose
                        ? 'text-3xl xl:text-4xl font-black text-white'
                        : 'text-2xl xl:text-3xl font-bold text-slate-200'
                    }`}
                    style={{
                      textShadow: '0 2px 10px rgba(0,0,0,0.95)',
                      transitionDelay: isChoicesRevealed && !isRevealed ? `${idx * 45}ms` : '0ms',
                    }}
                  >
                    {showYear ? yr : '?'}
                  </div>

                  {/* Enlarged Reveal Offset Marker */}
                  <div className="min-h-[22px] text-sm xl:text-base font-bold">
                    {isExact ? (
                      <span className="text-[#FFE28A]">★ ตรงเป๊ะ</span>
                    ) : isClose ? (
                      <span className="text-[#FDE68A]">พลาด {diff} {unit}</span>
                    ) : (
                      <span className="text-[#C89D54]/50">·</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
