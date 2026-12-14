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
  const isRulesInterstitial = lms.phase === 'PART2_CLUE';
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

    // 0.0s - 0.7s: Truth flash; then each of the 4 teams hops sequentially (900ms per team), then Krampus at ~4.4s
    let cursor = 700;
    for (let tIdx = 0; tIdx < 4; tIdx++) {
      const idxCopy = tIdx;
      schedule(cursor, () => {
        setActorStage(idxCopy);
        setActorHopCount(1);
      });
      schedule(cursor + 260, () => setActorHopCount(2));
      schedule(cursor + 520, () => setActorHopCount(3));
      cursor += 880;
    }
    // Stage 4: Krampus climbs & collapses stairs behind him
    schedule(cursor + 120, () => {
      setActorStage(4);
      setActorHopCount(0);
    });
    // Stage 5: Settled
    schedule(cursor + 1000, () => {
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
  // 0. DEDICATED PART 2 RULES INTERSTITIAL (`PART2_CLUE`)
  // =========================================================================
  if (isRulesInterstitial) {
    return (
      <div
        className="fixed inset-0 z-20 w-full h-screen max-w-[1920px] max-h-[1080px] mx-auto overflow-hidden flex flex-col justify-between px-[4vw] py-[3.5vh] select-none text-[#FFF6EA]"
        style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
      >
        <Game4CastleBackdrop intensity="deep" />

        <header className="relative z-20 text-center space-y-2" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-lg font-mono font-black text-[#F6C76A] tracking-[0.22em] uppercase">
            กติกา · ห้อง 4 · ช่วงที่ 2 (THE FINAL ESCAPE)
          </div>
          <h1
            className="font-black text-[#FFF6EA] leading-tight"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(2.4rem, 4.4vw, 4.5rem)',
            }}
          >
            🪜 บันไดหนีตาย 25 ขั้น
          </h1>
          <p className="text-lg md:text-2xl font-bold text-[#F6C76A]">
            ไต่ให้ถึงประตูขั้นที่ 25 ก่อนครามปุสทำลายบันไดไล่ทัน!
          </p>
        </header>

        <main className="relative z-20 flex-1 min-h-0 flex flex-col items-center justify-center gap-6 max-w-6xl mx-auto w-full">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full" style={{ textShadow: SHADOW }}>
            <div className="space-y-2 text-center px-4">
              <div className="text-4xl">🕯️</div>
              <div className="text-xl md:text-2xl font-black text-amber-300">
                ร่างมีชีวิต (เลือกข้อ A · B)
              </div>
              <p className="text-base md:text-lg font-bold text-[#F3E8D2]/90 leading-relaxed">
                เห็น 2 ตัวเลือกแรก · แตะเลือกเฉพาะข้อที่ใช่ (ไม่เลือกเลยก็ได้) ตัดสินใจถูกข้อละ <span className="text-emerald-300">+1 ขั้น</span> (สูงสุด +2)
              </p>
            </div>
            <div className="space-y-2 text-center px-4">
              <div className="text-4xl">👻</div>
              <div className="text-xl md:text-2xl font-black text-sky-300">
                วิญญาณ (เห็นครบ A · B · C)
              </div>
              <p className="text-base md:text-lg font-bold text-[#F3E8D2]/90 leading-relaxed">
                เห็นครบ 3 ตัวเลือก (สูงสุด <span className="text-sky-300">+3 ขั้น</span>) · หากไต่แซงร่างมีชีวิตจะ <span className="text-amber-300">สิงร่างคืนชีพ</span> ทันที!
              </p>
            </div>
            <div className="space-y-2 text-center px-4">
              <div className="text-4xl">👹</div>
              <div className="text-xl md:text-2xl font-black text-rose-400">
                ครามปุสพังบันไดไล่หลัง!
              </div>
              <p className="text-base md:text-lg font-bold text-[#F3E8D2]/90 leading-relaxed">
                ไม่กดยืนยันถอย <span className="text-rose-300">-1 ขั้น</span> · ครามปุสพังบันได <span className="text-rose-300">+1.5 ขั้น</span> (ข้อ 1–3) และเร่งเป็น <span className="text-rose-300">+2.0 ขั้น</span> (ข้อ 4+)!
              </p>
            </div>
          </div>

          {/* Starting Head-Start Mascot Lineup */}
          <div className="flex flex-wrap items-end justify-center gap-8 pt-2">
            {active.map((tid) => {
              const ts = lms.teamStates?.[tid];
              const step = ts?.step ?? 0;
              return (
                <div key={tid} className="flex flex-col items-center gap-1.5">
                  <img
                    src={getTeamCharSrc(teams[tid], tid)}
                    alt={getDisplayTeamLabel(teams[tid], tid)}
                    className={`h-24 md:h-28 w-auto object-contain ${ts?.isGhost ? 'opacity-75 grayscale-[30%]' : 'mn-bob'}`}
                    style={{ filter: `drop-shadow(0 0 18px ${TEAM_GLOW[tid]})` }}
                  />
                  <div className={`text-lg font-black ${TEAM_TEXT_COLORS[tid]}`}>
                    {ts?.isGhost ? '👻 ' : '🕯️ '}
                    {getDisplayTeamLabel(teams[tid], tid)}
                  </div>
                  <div className="px-3 py-0.5 rounded-full bg-black/60 border border-[#F6C76A]/60 text-sm font-black text-[#F6C76A]">
                    สตาร์ตขั้นที่ {step}/25
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        <footer className="relative z-20 flex items-center justify-between gap-4" style={{ textShadow: SHADOW }}>
          <div className="flex items-end gap-3">
            <img
              src={KRAMPUS_SPRITES.chase}
              alt="Krampus"
              className="h-24 w-auto object-contain"
              style={{ filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.9))' }}
            />
            <span className="mb-5 text-lg md:text-xl font-black text-[#F6C76A]">
              &ldquo;แปลงเงิน 500 ฿ = +1 ขั้น (สูงสุด +5) แล้ว... เตรียมตัววิ่ง!&rdquo;
            </span>
          </div>
          <div className="text-base md:text-lg font-black text-[#E6D8C6]">
            ⏳ รอ Admin เปิดโจทย์ข้อที่ 1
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
              ห้อง 4 · บันไดหนีตาย · ข้อ {questionNumber}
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

      {/* TOP-LEFT ORIGINAL REFERENCE REVEAL HEADER (`A จริง · B จริง · C ไม่จริง` + Krampus Tension Callout) */}
      <header className="relative z-30 flex items-start justify-between gap-6 px-[3.5vw] pt-[2.2vh]">
        <div className="max-w-[66vw] space-y-1.5" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-lg font-black text-[#F6C76A]">
            ห้อง 4 · บันไดหนีตาย · เฉลยข้อ {questionNumber}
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

        {/* Active Choreography Phase Indicator */}
        <div className="text-right pt-1 shrink-0" style={{ textShadow: SHADOW }}>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/60 border border-[#F6C76A]/50 text-sm md:text-base font-black text-[#F6C76A]">
            {actorStage >= 0 && actorStage < 4 && active[actorStage]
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
              className="absolute flex flex-col items-center transition-all duration-300 ease-out"
              style={{
                left: `${stepLeftPct(vis.step) + peerOffset}%`,
                bottom: `${stepBottomPct(vis.step) + (vis.isGhost ? 3.5 : 0)}%`,
                transform: 'translateX(-50%)',
                zIndex: vis.isActiveHopper ? 45 : 30 + idx,
              }}
            >
              {/* Floating Delta Badge ONLY on the Currently Hopping Character (Zero Overlap!) */}
              {vis.showBadge && b && (
                <span
                  className={`mb-1 px-2.5 py-0.5 rounded-full text-sm md:text-base font-black whitespace-nowrap border-2 shadow-xl ${
                    b.stepsClimbed > 0
                      ? 'bg-emerald-950/95 border-emerald-400 text-[#6EE7B7]'
                      : b.stepsClimbed < 0
                      ? 'bg-rose-950/95 border-rose-400 text-[#FCA5A5]'
                      : 'bg-slate-900/95 border-amber-400 text-[#F6C76A]'
                  }`}
                  style={{ textShadow: SHADOW }}
                >
                  {b.stepsClimbed > 0
                    ? `+${b.stepsClimbed} ขั้น`
                    : b.stepsClimbed < 0
                    ? `${b.stepsClimbed} ขั้น ⏱️`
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

      {/* CLEAN 4-ROW BOTTOM-RIGHT SUMMARY LEDGER (`[✓/✗/–] [Team] [ถูก X/3] [ขั้น Y]`) */}
      {isReveal && (
        <aside
          aria-label="สรุปผลรอบนี้"
          className="fixed bottom-[2.4vh] right-[2.8vw] z-40 rounded-2xl bg-[#120A10]/88 backdrop-blur-md border border-[#C89D54]/55 px-4 py-3 shadow-2xl min-w-[320px] md:min-w-[390px]"
          style={{ textShadow: SHADOW }}
        >
          <div className="space-y-1.5">
            {active.map((tid) => {
              const b = breakdownByTeam[tid];
              const ts = lms.teamStates?.[tid];
              const maxChoices = b?.wasGhostBefore ? 3 : 2;
              const delta = b?.stepsClimbed ?? 0;
              const statusIcon = delta > 0 ? '✓' : delta < 0 ? '✗' : '–';
              const iconColor =
                delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-rose-400' : 'text-amber-300';
              const detailText =
                delta < 0 ? 'ไม่ได้ตอบ (-1)' : `ถูก ${delta}/${maxChoices}`;
              return (
                <div
                  key={tid}
                  className="grid grid-cols-[24px_1fr_auto_auto] items-center gap-3 text-sm md:text-base font-black"
                >
                  <span className={`text-center ${iconColor}`}>{statusIcon}</span>
                  <span className={`${TEAM_TEXT_COLORS[tid]} truncate`}>
                    {ts?.isGhost ? '👻 ' : ''}
                    {getDisplayTeamLabel(teams[tid], tid)}
                  </span>
                  <span className="text-[#E6D8C6]/90 text-xs md:text-sm font-bold whitespace-nowrap">
                    {detailText}
                  </span>
                  <span className="text-[#F6C76A] tabular-nums whitespace-nowrap text-right min-w-[64px]">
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
