import { STAIRS_LABEL, getStairsQuestionLabel } from '../logic/stageNames';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LastManPart2Question,
  LastManStandingState,
  RoundConfig,
  Team,
  TeamId,
  TeamSubmission,
} from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  cleanPart2ClueText,
  getDefaultPart2KrampusSpeed,
  getPart2Statements,
} from '../logic/game4';
import { computeSecondsLeft } from '../logic/syncLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import { Game4CastleBackdrop } from './Game4CastleBackdrop';
import '../styles/manorElements.css';

interface Game4Part2StaircaseDisplayProps {
  round: RoundConfig;
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  question: LastManPart2Question;
  submissions?: Partial<Record<TeamId, TeamSubmission>>;
  getAuthoritativeNow: () => number;
}

const SHADOW = '0 4px 16px rgba(0,0,0,0.92)';
const LETTERS = ['A', 'B', 'C'] as const;

const TEAM_TEXT_COLORS: Record<TeamId, string> = {
  team1: 'text-rose-300',
  team2: 'text-emerald-300',
  team3: 'text-amber-300',
  team4: 'text-sky-300',
};

const TEAM_GLOW: Record<TeamId, string> = {
  team1: 'rgba(244,63,94,0.85)',
  team2: 'rgba(16,185,129,0.85)',
  team3: 'rgba(245,158,11,0.85)',
  team4: 'rgba(56,189,248,0.85)',
};

const TEAM_DOT_BG: Record<TeamId, string> = {
  team1: 'bg-rose-400',
  team2: 'bg-emerald-400',
  team3: 'bg-amber-400',
  team4: 'bg-sky-400',
};

const PART2_RULES: ReadonlyArray<{ num: number; primary: string; secondary: string }> = [
  {
    num: 1,
    primary: 'เงินทุก 500 ฿ = เริ่มสูงขึ้น 1 ขั้น',
    secondary: 'ได้สูงสุด 5 ขั้น · วิญญาณเริ่มที่พื้น ขั้น 0',
  },
  {
    num: 2,
    primary: 'แต่ละข้อมี 3 ข้อความ เลือกเฉพาะข้อที่ใช่',
    secondary: 'ทีมรอดเลือกได้สูงสุด 2 ข้อ · วิญญาณเลือกได้สูงสุด 3 ข้อ',
  },
  {
    num: 3,
    primary: 'ตัดสินใจถูกข้อละ +1 ขั้น',
    secondary: 'ไม่เลือกเลยก็กดยืนยันได้ · ไม่กดยืนยัน = ถอยลง 1 ขั้น',
  },
  {
    num: 4,
    primary: 'ครามปุสไล่ตามขึ้นมาทุกรอบ (+1.5 ถึง +2 ขั้น)',
    secondary: 'ทำลายบันไดข้างหลังทิ้ง · โดนตามทัน = กลายเป็นวิญญาณ',
  },
  {
    num: 5,
    primary: 'วิญญาณยังตอบต่อได้ (ได้สิทธิ์ครบ 3 ข้อ)',
    secondary: 'ปีนแซงทีมที่ยังรอด = สิงร่างกลับมามีชีวิต',
  },
  {
    num: 6,
    primary: 'ถึงขั้น 25 ก่อน (หรือรอดเป็นทีมสุดท้าย) = ชนะ!',
    secondary: 'ขึ้นสู่ประตูบัลลังก์ขั้นที่ 25 เพื่อคว้าชัยชนะแห่งค่ำคืนนี้',
  },
];

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

/**
 * Boxless Dark Gothic Castle Part 2 Display (1920x1080 locked):
 * - PART2_CLUE: Dedicated Game 4.2 Rules Interstitial + Head-Start Steps
 * - PART2_QUESTION: Jingle Bells Reference Typography (A / B / C) + Bouncing Ready Mascots
 * - PART2_REVEAL / CHAMPION: One-by-One Sequential `เดินดุ๊กดิ๊ก` Waddle-Hop Staircase + Bottom-Right 4-Row Ledger
 */
export const Game4Part2StaircaseDisplay: React.FC<Game4Part2StaircaseDisplayProps> = ({
  round,
  lms,
  teams,
  question,
  submissions = {},
  getAuthoritativeNow,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const timeUpKeyRef = useRef<string | null>(null);

  const active = getActiveTeamIds(teams);
  const isRulesInterstitial = lms.phase === 'PART2_INTRO' || lms.phase === 'PART2_CLUE';
  const isStaircasePreview = lms.phase === 'PART2_STAIRCASE_PREVIEW';
  const isQuestionPhase = lms.phase === 'PART2_QUESTION';
  const isReveal = lms.phase === 'PART2_REVEAL';
  const isChampion = lms.phase === 'CHAMPION';
  const questionNumber = (lms.part2QuestionIndex ?? 0) + 1;
  const statements = useMemo(() => getPart2Statements(question), [question]);

  // Sequential One-by-One Waddle-Hop Choreography:
  // stage: -1 (initial truth flash), 0..3 (team[stage] hopping one step at a time), 4 (Krampus stomp & collapse), 5 (settled)
  const [actorStage, setActorStage] = useState<number>(-1);
  const [actorHopCount, setActorHopCount] = useState<number>(0);

  useEffect(() => {
    if (!isReveal && !isChampion) {
      setActorStage(-1);
      setActorHopCount(0);
      return;
    }
    if (isChampion) {
      setActorStage(5);
      setActorHopCount(4);
      return;
    }

    setActorStage(-1);
    setActorHopCount(0);
    const timers: number[] = [];
    const schedule = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    // 0.0s - 0.9s: Truth flash; then each of the 4 teams hops slowly & deliberately one-by-one (~1.65s per team), then Krampus last
    let cursor = 900;
    for (let tIdx = 0; tIdx < 4; tIdx++) {
      const idxCopy = tIdx;
      schedule(cursor, () => {
        setActorStage(idxCopy);
        setActorHopCount(1);
      });
      schedule(cursor + 480, () => setActorHopCount(2));
      schedule(cursor + 960, () => setActorHopCount(3));
      cursor += 1650;
    }
    // Stage 4: Krampus climbs & collapses stairs behind him
    schedule(cursor + 250, () => {
      setActorStage(4);
      setActorHopCount(0);
    });
    // Stage 5: Settled
    schedule(cursor + 1500, () => {
      setActorStage(5);
    });

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [isReveal, isChampion, round.id, lms.part2QuestionIndex]);

  // Authoritative pure-seconds countdown
  useEffect(() => {
    lastSecRef.current = -1;
    soundFX.cancelScheduledCountdown();
    if (round.status !== 'ACTIVE' || (round.timerEndAt === null && round.timerStartedAt === null)) {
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
        if (left > 0 && left <= 10) {
          soundFX.playGame3CountdownCue(left);
        }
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
    round.timerEndAt,
    round.timerStartedAt,
    round.timerRemainingMs,
    round.durationSeconds,
    getAuthoritativeNow,
  ]);

  const isUrgent = isQuestionPhase && round.status === 'ACTIVE' && secondsLeft > 0 && secondsLeft <= 10;

  // =========================================================================
  // 0. STAGE 1 — BOXLESS 2-COLUMN PRE-RUN RULES & STARTING STEPS (`PART2_INTRO`)
  // =========================================================================
  if (isRulesInterstitial) {
    return (
      <div
        className="fixed inset-0 z-20 w-full h-screen max-w-[1920px] max-h-[1080px] mx-auto overflow-hidden flex flex-col justify-between px-[4.5vw] py-[3.2vh] select-none text-[#FFF6EA]"
        style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
      >
        <Game4CastleBackdrop intensity="deep" />

        {/* TOP ROW: Left Title (room name / `ก่อนออกวิ่ง`) + Right Krampus Speech Bubble */}
        <header className="relative z-20 flex items-start justify-between gap-6 shrink-0" style={{ textShadow: SHADOW }}>
          <div className="space-y-1">
            <div className="text-base md:text-xl font-black text-[#F6C76A] tracking-[0.14em]">
              {STAIRS_LABEL}
            </div>
            <h1
              className="font-black text-[#FFF6EA] leading-none"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(2.8rem, 4.8vw, 5rem)',
              }}
            >
              ก่อนออกวิ่ง
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0 pt-3 pr-4">
            <div className="relative px-5 py-2.5 rounded-2xl bg-[#1A0E16]/85 border border-[#F6C76A]/55 text-base md:text-xl font-black text-[#FFF6EA] shadow-xl">
              &ldquo;ข้าจะไล่ตามไปทุกขั้นเลย~&rdquo;
            </div>
            <img
              src={KRAMPUS_SPRITES.chase}
              alt="Krampus"
              className="h-24 md:h-28 w-auto object-contain mn-lurk"
              style={{ filter: 'drop-shadow(0 8px 24px rgba(220,38,38,0.65))' }}
            />
          </div>
        </header>

        {/* MAIN 2-COLUMN BOXLESS STAGE */}
        <main className="relative z-20 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] gap-10 xl:gap-14 items-center py-2">
          {/* LEFT COLUMN: จุดเริ่มของแต่ละทีม (Team 1–4 + ครามปุส) */}
          <section aria-label="จุดเริ่มของแต่ละทีม" className="space-y-4" style={{ textShadow: SHADOW }}>
            <h2 className="text-xl md:text-2xl font-black text-[#F6C76A] tracking-wide border-b border-[#F6C76A]/25 pb-2">
              จุดเริ่มของแต่ละทีม
            </h2>

            <div className="space-y-3.5">
              {active.map((tid) => {
                const ts = lms.teamStates?.[tid];
                const isGhost = Boolean(ts?.isGhost);
                const breakdown = lms.startingStepBreakdown?.[tid];
                const bonusSteps = breakdown?.bonusSteps ?? lms.part2StartSteps?.[tid] ?? ts?.step ?? 0;
                const moneyBefore = breakdown?.moneyBefore ?? 0;
                const conversionSubtitle = isGhost
                  ? '👻 วิญญาณ · เริ่มที่พื้น'
                  : moneyBefore > 0
                  ? `เหรียญ ${moneyBefore.toLocaleString()} ฿ = +${bonusSteps}`
                  : '0 ฿ · เริ่มที่พื้น';
                const trackPct = Math.max(0, Math.min(100, (bonusSteps / 25) * 100));

                return (
                  <div key={tid} className="grid grid-cols-[56px_1fr_auto] items-center gap-4">
                    <img
                      src={getTeamCharSrc(teams[tid], tid)}
                      alt={getDisplayTeamLabel(teams[tid], tid)}
                      className={`h-14 w-14 object-contain ${isGhost ? 'opacity-70 grayscale-[35%]' : 'mn-bob'}`}
                      style={{ filter: `drop-shadow(0 0 14px ${TEAM_GLOW[tid]})` }}
                    />

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`text-xl md:text-2xl font-black ${TEAM_TEXT_COLORS[tid]} truncate`}>
                          {getDisplayTeamLabel(teams[tid], tid)}
                        </span>
                        <span className="text-xs md:text-sm font-bold text-[#E6D8C6]/80 whitespace-nowrap">
                          {conversionSubtitle}
                        </span>
                      </div>

                      {/* 25-Tick Mini Progress Track */}
                      <div className="relative h-3 flex items-center">
                        <div className="w-full h-[3px] rounded-full bg-white/15 relative">
                          <div
                            className={`absolute left-0 top-0 h-full rounded-full ${TEAM_DOT_BG[tid]} opacity-70`}
                            style={{ width: `${trackPct}%` }}
                          />
                          {[0, 5, 10, 15, 20, 25].map((tick) => (
                            <span
                              key={tick}
                              className="absolute top-1/2 -translate-y-1/2 w-[2px] h-2 bg-white/30"
                              style={{ left: `${(tick / 25) * 100}%` }}
                            />
                          ))}
                        </div>
                        <span
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full ${TEAM_DOT_BG[tid]} ring-2 ring-white/80`}
                          style={{
                            left: `${trackPct}%`,
                            boxShadow: `0 0 14px ${TEAM_GLOW[tid]}`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="text-right min-w-[96px]">
                      <span className="text-2xl md:text-3xl font-black tabular-nums text-[#FFF6EA]">
                        ขั้น {bonusSteps}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Krampus Bottom Row */}
              <div className="grid grid-cols-[56px_1fr_auto] items-center gap-4 pt-2 border-t border-rose-500/25">
                <img
                  src={KRAMPUS_SPRITES.chase}
                  alt="ครามปุส"
                  className="h-14 w-14 object-contain"
                  style={{ filter: 'drop-shadow(0 0 16px rgba(244,63,94,0.85))' }}
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl md:text-2xl font-black text-rose-400">ครามปุส</span>
                    <span className="text-xs md:text-sm font-bold text-rose-200/80 whitespace-nowrap">
                      ไล่ขึ้นมาทุกรอบ (+1.5 ➔ +2 ขั้น)
                    </span>
                  </div>
                  <div className="relative h-3 flex items-center">
                    <div className="w-full h-[3px] rounded-full bg-rose-500/20 relative">
                      {[0, 5, 10, 15, 20, 25].map((tick) => (
                        <span
                          key={tick}
                          className="absolute top-1/2 -translate-y-1/2 w-[2px] h-2 bg-rose-300/30"
                          style={{ left: `${(tick / 25) * 100}%` }}
                        />
                      ))}
                    </div>
                    <span
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-rose-500 ring-2 ring-rose-200"
                      style={{ left: '0%', boxShadow: '0 0 16px rgba(244,63,94,0.95)' }}
                    />
                  </div>
                </div>
                <div className="text-right min-w-[96px]">
                  <span className="text-2xl md:text-3xl font-black tabular-nums text-rose-400">
                    ขั้น 0
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT COLUMN: กติกา (Unboxed Numbered List 1–6 with Gold Numerals) */}
          <section aria-label="กติกา" className="space-y-4" style={{ textShadow: SHADOW }}>
            <h2 className="text-xl md:text-2xl font-black text-[#F6C76A] tracking-wide border-b border-[#F6C76A]/25 pb-2">
              กติกา
            </h2>

            <ol className="space-y-3.5">
              {PART2_RULES.map((rule) => (
                <li key={rule.num} className="grid grid-cols-[36px_1fr] items-start gap-3">
                  <span className="text-2xl md:text-3xl font-black tabular-nums text-amber-400 leading-none pt-0.5">
                    {rule.num}
                  </span>
                  <div className="space-y-0.5">
                    <div className="text-lg md:text-xl font-black text-[#FFF6EA] leading-snug">
                      {rule.primary}
                    </div>
                    <div className="text-base md:text-lg font-bold text-[#E6D8C6]/85 leading-snug" style={{ textWrap: 'balance' }}>
                      {rule.secondary}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </main>

        <footer className="relative z-20 flex items-center justify-end pt-1" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-base font-black text-[#E6D8C6]/85">
            ⏳ รอ Admin พาไปดูตำแหน่งเริ่มต้นบนบันไดจริง...
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // 1. PART 2 QUESTION SCREEN (Jingle Bells Reference + Bouncing Ready Mascots)
  // =========================================================================
  if (isQuestionPhase) {
    return (
      <div
        className="fixed inset-0 z-20 w-full h-screen max-w-[1920px] max-h-[1080px] mx-auto overflow-hidden flex flex-col justify-between px-[4vw] py-[2.8vh] select-none text-[#FFF6EA]"
        style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
      >
        <Game4CastleBackdrop intensity="deep" />

        {/* Top-Left Label + Corner Clue Whisper & Top-Right Giant Pure-Seconds Countdown */}
        <header className="relative z-20 flex items-start justify-between gap-6 shrink-0">
          <div className="space-y-1 max-w-[70vw]" style={{ textShadow: SHADOW }}>
            <div className="text-base md:text-xl font-black text-[#F6C76A] tracking-wide">
              {getStairsQuestionLabel(questionNumber)}
            </div>
            {cleanPart2ClueText(question.clueText) && (
              <div className="text-sm md:text-lg font-bold text-[#F3E8D2]/90 italic">
                💡 คำใบ้: {cleanPart2ClueText(question.clueText)}
              </div>
            )}
          </div>

          <div
            aria-label={`เหลือเวลา ${secondsLeft} วินาที`}
            className={`shrink-0 font-black tabular-nums leading-none text-right ${
              isUrgent ? 'text-[#E11D48] animate-pulse' : 'text-[#F6C76A]'
            }`}
            style={{
              fontSize: 'clamp(3.6rem, 6.2vw, 7rem)',
              textShadow: isUrgent
                ? '0 0 28px rgba(225,29,72,0.9), 0 4px 16px rgba(0,0,0,0.95)'
                : '0 0 26px rgba(246,199,106,0.55), 0 4px 16px rgba(0,0,0,0.95)',
            }}
          >
            {secondsLeft}
          </div>
        </header>

        {/* Center Stage: Bold Jingle Bells Headline + 3 Spacious A / B / C Columns */}
        <main className="relative z-20 flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-6 max-w-6xl mx-auto w-full">
          <div className="space-y-2.5">
            <h1
              className="font-extrabold text-[#FFF6EA] leading-tight"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(2.3rem, 4.2vw, 4.3rem)',
                textShadow: SHADOW,
              }}
            >
              {question.questionText}
            </h1>
            <div
              className="text-base md:text-xl font-black text-amber-300 tracking-wide"
              style={{ textShadow: SHADOW }}
            >
              ตัดสินทีละข้อว่า จริง หรือ ไม่จริง · อาจจริงทุกข้อ ไม่จริงทุกข้อ หรือจริงแค่บางข้อ
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full pt-1">
            {statements.map((st, idx) => (
              <div
                key={st.index}
                className="flex flex-col items-center text-center gap-2.5 px-3 py-1"
                style={{ textShadow: SHADOW }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-black leading-none ${
                      idx === 2 ? 'text-sky-300' : 'text-amber-400'
                    }`}
                    style={{
                      fontFamily: "'Noto Serif Thai', serif",
                      fontSize: 'clamp(2.8rem, 4.2vw, 4.6rem)',
                    }}
                  >
                    {LETTERS[idx] ?? idx + 1}
                  </span>
                  {idx === 2 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-950/85 border border-sky-400/60 text-sky-200 text-xs font-black">
                      👻 เฉพาะวิญญาณ
                    </span>
                  )}
                </div>
                <span className="text-2xl md:text-3xl font-bold text-[#FFF6EA] leading-snug">
                  {st.text}
                </span>
              </div>
            ))}
          </div>

          {/* Bouncing 4-Team Mascot Ready Stage Row */}
          <div className="flex items-end justify-center gap-8 md:gap-12 pt-2">
            {active.map((tid) => {
              const sub = submissions[tid];
              const confirmed = Boolean(sub && !sub.isAutoTimeout);
              const ts = lms.teamStates?.[tid];
              return (
                <div
                  key={tid}
                  className={`flex flex-col items-center gap-1 transition-all duration-300 ${
                    confirmed ? '-translate-y-2 scale-105' : 'opacity-50 grayscale-[45%]'
                  }`}
                >
                  {confirmed && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-400 text-emerald-200 text-xs font-black shadow-lg">
                      ✓ พร้อมแล้ว!
                    </span>
                  )}
                  <img
                    src={getTeamCharSrc(teams[tid], tid)}
                    alt={getDisplayTeamLabel(teams[tid], tid)}
                    className={`h-20 md:h-24 w-auto object-contain ${
                      confirmed ? 'animate-bounce' : ''
                    }`}
                    style={{
                      filter: confirmed
                        ? `drop-shadow(0 0 22px ${TEAM_GLOW[tid]})`
                        : 'drop-shadow(0 4px 10px rgba(0,0,0,0.85))',
                    }}
                  />
                  <span
                    className={`text-sm md:text-base font-black ${
                      confirmed ? TEAM_TEXT_COLORS[tid] : 'text-stone-400'
                    }`}
                    style={{ textShadow: SHADOW }}
                  >
                    {ts?.isGhost ? '👻 ' : ''}
                    {getDisplayTeamLabel(teams[tid], tid)}
                  </span>
                </div>
              );
            })}
          </div>
        </main>

        {/* Bottom Corners: Playful Krampus Left + Speed/Penalty Legend Right */}
        <footer className="relative z-20 flex items-end justify-between gap-6 shrink-0">
          <div className="flex items-end gap-3">
            <img
              src={KRAMPUS_SPRITES.chase}
              alt="Krampus"
              className="h-24 md:h-28 w-auto object-contain"
              style={{ filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.9))' }}
            />
            <span
              className="mb-6 px-4 py-1.5 rounded-2xl bg-black/65 border border-[#F6C76A]/60 text-base md:text-xl font-black text-[#F6C76A]"
              style={{ transform: 'rotate(-2deg)', textShadow: SHADOW }}
            >
              &ldquo;ตอบผิด ข้าไล่ทันนะ~&rdquo;
            </span>
          </div>

          <div
            className="text-right text-sm md:text-base font-bold text-[#E6D8C6]"
            style={{ textShadow: SHADOW }}
          >
            ตัดสินใจถูกข้อละ <span className="text-[#6EE7B7] font-black">+1 ขั้น</span> · ไม่กดยืนยัน{' '}
            <span className="text-[#FCA5A5] font-black">-1 ขั้น</span> · บันไดพังไล่ขึ้น{' '}
            <span className="text-[#FCA5A5] font-black">
              +{getDefaultPart2KrampusSpeed(lms.part2QuestionIndex ?? 0, lms.teamStates, active)} ขั้น/ข้อ
            </span>
          </div>
        </footer>

        {isUrgent && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-50 border-[6px] border-rose-600/95 animate-pulse"
            style={{ boxShadow: 'inset 0 0 68px 16px rgba(225, 29, 72, 0.78)' }}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. PART 2 SEQUENTIAL ONE-BY-ONE `เดินดุ๊กดิ๊ก` STAIRCASE REVEAL & CHAMPION
  // =========================================================================
  const stepLeftPct = (step: number) => {
    const s = Math.max(0, Math.min(25, step));
    return 6 + (s / 25) * 78;
  };
  const stepBottomPct = (step: number) => {
    const s = Math.max(0, Math.min(25, step));
    return 7 + (s / 25) * 53;
  };

  const breakdownByTeam: Record<
    string,
    (typeof lms.part2RevealBreakdown extends Array<infer T> | undefined ? T : never)
  > = {};
  (lms.part2RevealBreakdown || []).forEach((b) => {
    breakdownByTeam[b.teamId] = b;
  });

  const krampusSpeedThisRound = getDefaultPart2KrampusSpeed(
    lms.part2QuestionIndex ?? 0,
    lms.teamStates,
    active
  );
  const displayedKrampusStep =
    isReveal && actorStage < 4
      ? Math.max(0, Math.round((lms.krampusStep - krampusSpeedThisRound) * 10) / 10)
      : lms.krampusStep;

  // Closest living team to Krampus for tension callout
  const closestLiving = active
    .map((tid) => ({ tid, ts: lms.teamStates?.[tid] }))
    .filter((item) => item.ts && !item.ts.isGhost)
    .sort((a, b) => (a.ts!.step - lms.krampusStep) - (b.ts!.step - lms.krampusStep))[0];
  const closestGap = closestLiving
    ? Math.max(0, Math.round((closestLiving.ts!.step - lms.krampusStep) * 10) / 10)
    : null;

  const getDisplayedTeamVisual = (tid: TeamId, teamIdx: number) => {
    const ts = lms.teamStates?.[tid] ?? {
      hearts: 3,
      isGhost: false,
      inKillingFloor: false,
      mirrorShield: false,
      activeCurse: null,
      jetpacks: 0,
      step: 0,
      isDarkFogged: false,
    };
    const b = breakdownByTeam[tid];
    if (!b || !isReveal) {
      return {
        step: ts.step,
        isGhost: ts.isGhost,
        isDarkFogged: Boolean(ts.isDarkFogged),
        isActiveHopper: false,
        showBadge: false,
      };
    }

    const prev = b.prevStep ?? ts.step;
    const rawAfterClimb = Math.max(0, Math.min(b.wasGhostBefore ? 24.5 : 25, prev + b.stepsClimbed));

    // Before this team's turn in sequence
    if (actorStage < teamIdx) {
      return {
        step: prev,
        isGhost: Boolean(b.wasGhostBefore),
        isDarkFogged: false,
        isActiveHopper: false,
        showBadge: false,
      };
    }

    // Currently hopping one step at a time (`เดินดุ๊กดิ๊ก`)
    if (actorStage === teamIdx) {
      const diff = rawAfterClimb - prev;
      const stepDelta =
        diff === 0
          ? 0
          : diff > 0
          ? Math.min(diff, actorHopCount)
          : Math.max(diff, -actorHopCount);
      return {
        step: prev + stepDelta,
        isGhost: Boolean(b.wasGhostBefore),
        isDarkFogged: false,
        isActiveHopper: true,
        showBadge: true,
      };
    }

    // Finished hopping, waiting for Krampus (stage < 4) vs settled after Krampus (stage >= 4)
    if (actorStage < 4) {
      return {
        step: rawAfterClimb,
        isGhost: Boolean(b.wasGhostBefore),
        isDarkFogged: false,
        isActiveHopper: false,
        showBadge: false,
      };
    }

    return {
      step: ts.step,
      isGhost: ts.isGhost,
      isDarkFogged: Boolean(ts.isDarkFogged),
      isActiveHopper: false,
      showBadge: false,
    };
  };

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen max-w-[1920px] max-h-[1080px] mx-auto overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <style>{`
        @keyframes mn-waddle-hop {
          0%   { transform: translateY(0px) rotate(-7deg) scale(1.04); }
          25%  { transform: translateY(-16px) rotate(0deg) scale(1.08); }
          50%  { transform: translateY(0px) rotate(7deg) scale(1.04); }
          75%  { transform: translateY(-16px) rotate(0deg) scale(1.08); }
          100% { transform: translateY(0px) rotate(-7deg) scale(1.04); }
        }
        .mn-waddle-hop {
          animation: mn-waddle-hop 0.52s ease-in-out infinite;
        }
      `}</style>

      <Game4CastleBackdrop />

      {/* TOP-LEFT HEADER: Starting Position Preview OR Reveal Truth Readout */}
      <header className="relative z-30 flex items-start justify-between gap-6 px-[3.5vw] pt-[2.2vh]">
        {isStaircasePreview ? (
          <div className="max-w-[66vw] space-y-1.5" style={{ textShadow: SHADOW }}>
            <div className="text-sm md:text-lg font-black text-[#F6C76A]">
              {STAIRS_LABEL}
            </div>
            <h1
              className="font-black text-[#FFF6EA] leading-tight"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(2.1rem, 3.8vw, 4rem)',
              }}
            >
              ตำแหน่งเริ่มต้นบนบันไดจริง
            </h1>
            <div className="text-base md:text-2xl font-black text-amber-400">
              🔥 เตรียมตัว! ข้อที่ 1 กำลังจะเริ่ม...
            </div>
          </div>
        ) : (
        <div className="max-w-[66vw] space-y-1.5" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-lg font-black text-[#F6C76A]">
            {getStairsQuestionLabel(questionNumber)}
          </div>

          {/* Original Color-Coded Truth Readout: A จริง · B จริง · C ไม่จริง */}
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-1 font-black leading-tight"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(1.8rem, 3.2vw, 3.4rem)',
            }}
          >
            {statements.map((st, idx) => {
              const matched = Boolean(st.isMatch ?? st.isTrue);
              return (
                <React.Fragment key={st.index}>
                  {idx > 0 && <span className="text-[#F6C76A]/65">·</span>}
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="text-[#FFF6EA]">{LETTERS[idx] ?? idx + 1}</span>
                    <span className={matched ? 'text-emerald-400' : 'text-rose-400'}>
                      {matched ? 'จริง' : 'ไม่จริง'}
                    </span>
                  </span>
                </React.Fragment>
              );
            })}
          </div>

          {/* Bold Orange Tension Callout */}
          <div className="text-base md:text-2xl font-black text-amber-400">
            {lms.part2CollapsedCaughtTeams && lms.part2CollapsedCaughtTeams.length > 0
              ? `👹 ครามปุสไล่ทัน ${lms.part2CollapsedCaughtTeams
                  .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                  .join(', ')}! กลายเป็นวิญญาณ!`
              : closestLiving && closestGap !== null
              ? `🔥 ครามปุสห่าง ${getDisplayTeamLabel(teams[closestLiving.tid], closestLiving.tid)} แค่ ${closestGap} ขั้น!`
              : `👹 ครามปุสทำลายบันไดถึงขั้น ${displayedKrampusStep}!`}
          </div>
        </div>
        )}

        {/* Active Choreography Phase Indicator */}
        <div className="text-right pt-1 shrink-0" style={{ textShadow: SHADOW }}>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/60 border border-[#F6C76A]/50 text-sm md:text-base font-black text-[#F6C76A]">
            {isStaircasePreview
              ? '🏁 ประจำจุดสตาร์ตพร้อมออกวิ่ง!'
              : actorStage >= 0 && actorStage < 4 && active[actorStage]
              ? `🏃‍♂️ ${getDisplayTeamLabel(teams[active[actorStage]], active[actorStage])} กำลังก้าวขึ้นบันได...`
              : actorStage === 4
              ? `👹 ครามปุสพังบันไดถึงขั้น ${displayedKrampusStep}!`
              : actorStage >= 5
              ? '✨ จบรอบนี้ — พร้อมลุยข้อถัดไป!'
              : '✨ เปิดเฉลย จริง / ไม่จริง...'}
          </div>
        </div>
      </header>

      {/* SIDE-VIEW 25-STEP GOTHIC STAIRCASE */}
      <section
        aria-label="บันไดสู่บัลลังก์ 25 ขั้น"
        className="absolute inset-x-0 bottom-0 top-[21vh] z-20 pointer-events-none"
      >
        {/* Glowing Golden Arched Throne Portal at Step 25 */}
        <div
          className="mn-glow absolute flex flex-col items-center"
          style={{ left: '84%', bottom: '60%', transform: 'translateX(-50%)' }}
        >
          <span className="text-3xl mb-1 drop-shadow">👑</span>
          <div
            className="w-20 h-32 rounded-t-full"
            style={{
              background: 'radial-gradient(ellipse at 50% 80%, #FFF0C8 0%, #F6C76A 42%, #8E2A31 100%)',
              boxShadow: '0 0 60px 18px rgba(246,199,106,0.5)',
            }}
          />
          <span className="mt-1 font-black text-xs md:text-sm text-[#F6C76A]" style={{ textShadow: SHADOW }}>
            25
          </span>
        </div>

        {/* 25 Diagonal Stone Steps with Crystal-Clear Step Numbers (5, 10, 15, 20, 25) */}
        {Array.from({ length: 25 }, (_, i) => {
          const stepNum = i + 1;
          const left = stepLeftPct(stepNum);
          const heightPct = stepBottomPct(stepNum);
          const isCollapsed = stepNum <= Math.floor(displayedKrampusStep);
          return (
            <div
              key={stepNum}
              className="absolute bottom-0 transition-all duration-700"
              style={{
                left: `${left - 1.5}%`,
                width: '3.25%',
                height: isCollapsed ? `${Math.max(4, heightPct * 0.32)}%` : `${heightPct}%`,
                opacity: isCollapsed ? 0.3 : 1,
                background: isCollapsed
                  ? 'linear-gradient(180deg, #4A0E17 0%, #090507 100%)'
                  : 'linear-gradient(180deg, #2A1C26 0px, #1A1118 45px, #120B10 100%)',
              }}
            >
              {!isCollapsed && (
                <>
                  <div className="absolute inset-x-0 top-0 h-2 bg-[#8E2A31]" />
                  <div className="absolute inset-x-0 top-2 h-[2px] bg-[#C89D54]" />
                </>
              )}
              {stepNum % 5 === 0 ? (
                <span
                  className={`absolute inset-x-0 top-4 text-center font-black tabular-nums text-sm md:text-base ${
                    isCollapsed ? 'text-rose-500/60 line-through' : 'text-[#F6C76A]'
                  }`}
                  style={{ textShadow: SHADOW }}
                >
                  {stepNum}
                </span>
              ) : (
                <span className="absolute inset-x-0 top-4 text-center font-bold tabular-nums text-[10px] text-[#E6D8C6]/35">
                  {stepNum}
                </span>
              )}
            </div>
          );
        })}

        {/* KRAMPUS PURSUER SPRITE */}
        <div
          className="absolute flex flex-col items-center transition-all duration-700 ease-out"
          style={{
            left: `${stepLeftPct(displayedKrampusStep)}%`,
            bottom: `${stepBottomPct(displayedKrampusStep)}%`,
            transform: 'translateX(-50%)',
            zIndex: 25,
          }}
        >
          <img
            src={KRAMPUS_SPRITES.chase}
            alt="Krampus"
            className={`${actorStage === 4 ? 'mn-waddle-hop scale-110' : 'mn-lurk'} h-24 md:h-28 w-auto object-contain`}
            style={{ filter: 'drop-shadow(0 0 24px rgba(220,40,50,0.95))' }}
          />
        </div>

        {/* TEAM CHARACTER SPRITES (One-by-One `เดินดุ๊กดิ๊ก` + Non-Overlapping Co-Step Offsets) */}
        {active.map((tid, idx) => {
          const team = teams[tid];
          const vis = getDisplayedTeamVisual(tid, idx);
          const sameStepPeers = active.filter((other, oIdx) => {
            const oVis = getDisplayedTeamVisual(other, oIdx);
            return Math.abs(oVis.step - vis.step) < 0.45;
          });
          const peerOffset =
            sameStepPeers.length > 1
              ? (sameStepPeers.indexOf(tid) - (sameStepPeers.length - 1) / 2) * 3.1
              : 0;

          const b = breakdownByTeam[tid];
          return (
            <div
              key={tid}
              className="absolute flex flex-col items-center transition-all duration-500 ease-out"
              style={{
                left: `${stepLeftPct(vis.step) + peerOffset}%`,
                bottom: `${stepBottomPct(vis.step) + (vis.isGhost ? 3.5 : 0)}%`,
                transform: 'translateX(-50%)',
                zIndex: vis.isActiveHopper ? 45 : 30 + idx,
              }}
            >
              {/* Floating Starting-Step Badge during PART2_STAIRCASE_PREVIEW */}
              {isStaircasePreview && (
                <span
                  className="mb-1.5 px-3 py-1 rounded-full text-sm md:text-base font-black whitespace-nowrap bg-black/85 border-2 border-[#F6C76A]/80 text-[#F6C76A] shadow-xl tabular-nums"
                  style={{ textShadow: SHADOW }}
                >
                  ขั้น {vis.step}
                </span>
              )}
              {/* Oversized High-Contrast Step Delta Callout ONLY on the Currently Hopping Team */}
              {!isStaircasePreview && vis.showBadge && b && (
                <span
                  className={`mb-2 px-5 py-1.5 rounded-2xl text-4xl xl:text-5xl font-black tabular-nums whitespace-nowrap border-[3px] shadow-2xl ${
                    b.stepsClimbed > 0
                      ? 'bg-emerald-950/95 border-emerald-400 text-[#6EE7B7]'
                      : b.stepsClimbed < 0
                      ? 'bg-rose-950/95 border-rose-400 text-[#FCA5A5]'
                      : 'bg-slate-900/95 border-amber-400 text-[#F6C76A]'
                  }`}
                  style={{ textShadow: SHADOW }}
                >
                  {b.stepsClimbed > 0
                    ? `+${b.stepsClimbed} ขั้น!`
                    : b.stepsClimbed < 0
                    ? `${b.stepsClimbed} ขั้น`
                    : '±0 ขั้น'}
                </span>
              )}
              {vis.isGhost && vis.isDarkFogged && (
                <div
                  aria-hidden="true"
                  className="absolute -inset-3 rounded-full bg-purple-700/45 blur-xl animate-pulse pointer-events-none"
                />
              )}
              <img
                src={getTeamCharSrc(team, tid)}
                alt={getDisplayTeamLabel(team, tid)}
                className={`${
                  vis.isActiveHopper ? 'mn-waddle-hop' : vis.isGhost ? 'mn-float' : 'mn-bob'
                } h-20 md:h-24 w-auto object-contain relative z-10`}
                style={{
                  opacity: vis.isGhost ? 0.72 : 1,
                  filter: vis.isActiveHopper
                    ? `drop-shadow(0 0 26px ${TEAM_GLOW[tid]})`
                    : vis.isGhost
                    ? vis.isDarkFogged
                      ? 'hue-rotate(230deg) saturate(1.4) drop-shadow(0 0 18px rgba(168,85,247,0.95))'
                      : 'hue-rotate(175deg) brightness(1.15) drop-shadow(0 0 18px rgba(56,189,248,0.92))'
                    : 'drop-shadow(0 6px 10px rgba(0,0,0,0.95))',
                }}
              />
              {!vis.isGhost && (
                <div
                  aria-hidden="true"
                  className="w-14 h-2.5 -mt-1 rounded-full bg-black/75 blur-[2px]"
                />
              )}
            </div>
          );
        })}
      </section>

      {/* OVERSIZED BACK-OF-HALL 4-ROW BOTTOM-RIGHT SUMMARY LEDGER (Starting Preview OR Round Reveal) */}
      {(isReveal || isStaircasePreview) && (
        <aside
          aria-label={isStaircasePreview ? 'จุดเริ่มต้นของแต่ละทีม' : 'สรุปผลรอบนี้'}
          className="fixed bottom-[2.2vh] right-[2.4vw] z-40 rounded-3xl bg-[#120A10]/92 backdrop-blur-md border-2 border-[#C89D54]/70 px-6 py-4 xl:px-7 xl:py-5 shadow-2xl min-w-[460px] xl:min-w-[640px]"
          style={{ textShadow: SHADOW }}
        >
          <div className="space-y-2.5 xl:space-y-3">
            {active.map((tid, rowIdx) => {
              const b = breakdownByTeam[tid];
              const ts = lms.teamStates?.[tid];
              const maxChoices = b?.wasGhostBefore ? 3 : 2;
              const delta = b?.stepsClimbed ?? 0;
              const isRowActive = isReveal && actorStage === rowIdx;
              const statusIcon = isStaircasePreview
                ? ts?.isGhost
                  ? '👻'
                  : '🏁'
                : delta > 0
                ? '✓'
                : delta < 0
                ? '✗'
                : '–';
              const iconColor = isStaircasePreview
                ? ts?.isGhost
                  ? 'text-sky-300'
                  : 'text-amber-300'
                : delta > 0
                ? 'text-emerald-400'
                : delta < 0
                ? 'text-rose-400'
                : 'text-amber-300';
              const detailText = isStaircasePreview
                ? ts?.isGhost
                  ? 'วิญญาณ'
                  : 'พร้อมออกวิ่ง'
                : delta < 0
                ? 'ไม่ตอบ'
                : `ถูก ${delta}/${maxChoices}`;
              const deltaBadgeText =
                delta > 0 ? `+${delta} ขั้น` : delta < 0 ? `${delta} ขั้น` : '±0 ขั้น';
              return (
                <div
                  key={tid}
                  className={`grid ${
                    isStaircasePreview
                      ? 'grid-cols-[34px_1fr_auto_auto]'
                      : 'grid-cols-[34px_1fr_auto_auto_auto]'
                  } items-center gap-3.5 xl:gap-4 text-xl xl:text-2xl font-extrabold rounded-2xl px-2.5 py-1 transition-colors ${
                    isRowActive ? 'bg-amber-500/15 ring-2 ring-[#F6C76A]/65' : ''
                  }`}
                >
                  <span className={`text-center text-2xl xl:text-3xl ${iconColor}`}>{statusIcon}</span>
                  <span className={`${TEAM_TEXT_COLORS[tid]} truncate`}>
                    {!isStaircasePreview && ts?.isGhost ? '👻 ' : ''}
                    {getDisplayTeamLabel(teams[tid], tid)}
                  </span>
                  <span className="text-[#E6D8C6]/95 text-lg xl:text-xl font-bold whitespace-nowrap">
                    {detailText}
                  </span>
                  {!isStaircasePreview && (
                    <span
                      className={`px-3 py-0.5 rounded-xl text-lg xl:text-2xl font-black tabular-nums whitespace-nowrap border ${
                        delta > 0
                          ? 'bg-emerald-950/90 border-emerald-400/75 text-[#6EE7B7]'
                          : delta < 0
                          ? 'bg-rose-950/90 border-rose-400/75 text-[#FCA5A5]'
                          : 'bg-slate-900/90 border-amber-400/60 text-[#F6C76A]'
                      }`}
                    >
                      {deltaBadgeText}
                    </span>
                  )}
                  <span className="text-[#F6C76A] text-2xl xl:text-3xl font-black tabular-nums whitespace-nowrap text-right min-w-[96px]">
                    ขั้น {ts?.step ?? 0}
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* GRAND CELEBRATORY CHAMPION REVEAL OVERLAY */}
      {isChampion && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm p-6 text-center gap-4">
          <div className="text-7xl md:text-8xl drop-shadow-[0_0_28px_rgba(246,199,106,0.9)]">👑</div>
          <div className="text-sm md:text-lg font-black uppercase tracking-widest text-[#F6C76A]">
            THE KRAMPUS EVE CHAMPION!
          </div>
          {lms.winnerTeamId && (
            <>
              <img
                src={getTeamCharSrc(teams[lms.winnerTeamId], lms.winnerTeamId)}
                alt={getDisplayTeamLabel(teams[lms.winnerTeamId], lms.winnerTeamId)}
                className="mn-bob h-44 md:h-56 w-auto object-contain"
                style={{ filter: 'drop-shadow(0 0 32px rgba(246,199,106,0.9))' }}
              />
              <h2
                className="text-4xl md:text-6xl font-black text-[#FFF6EA]"
                style={{ fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif", textShadow: SHADOW }}
              >
                {getDisplayTeamLabel(teams[lms.winnerTeamId], lms.winnerTeamId)}
              </h2>
            </>
          )}
          <div className="text-xl md:text-3xl font-black text-[#6EE7B7]" style={{ textShadow: SHADOW }}>
            พิชิตบันไดขั้นที่ 25 สำเร็จเป็นทีมแรก!
          </div>
        </div>
      )}
    </div>
  );
};
