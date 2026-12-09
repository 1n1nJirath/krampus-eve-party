import React, { useEffect, useRef, useState } from 'react';
import {
  LastManPart2Question,
  LastManStandingState,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { soundFX } from '../utils/sound';
import { Game4CastleBackdrop } from './Game4CastleBackdrop';
import '../styles/manorElements.css';

interface Game4Part2StaircaseDisplayProps {
  round: RoundConfig;
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  question: LastManPart2Question;
  getAuthoritativeNow: () => number;
}

const TEAM_COLORS: Record<TeamId, string> = {
  team1: '#FCA5A5',
  team2: '#6EE7B7',
  team3: '#FDE68A',
  team4: '#7DD3FC',
};

const SHADOW = '0 4px 16px rgba(0,0,0,0.9)';

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function formatStep(step: number): string {
  return Number.isInteger(step) ? String(step) : step.toFixed(1);
}

/**
 * Boxless Dark Gothic Castle Part 2 Display:
 * - PART2_CLUE & PART2_QUESTION: Open center-stage question & 3 horizontal A/B/C choices
 * - PART2_REVEAL & CHAMPION: Full-width side-view 25-step diagonal staircase with full-body mascots & Krampus
 */
export const Game4Part2StaircaseDisplay: React.FC<Game4Part2StaircaseDisplayProps> = ({
  round,
  lms,
  teams,
  question,
  getAuthoritativeNow,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const timeUpKeyRef = useRef<string | null>(null);

  const active = getActiveTeamIds(teams);
  const isClue = lms.phase === 'PART2_CLUE';
  const isQuestion = lms.phase === 'PART2_QUESTION';
  const isReveal = lms.phase === 'PART2_REVEAL';
  const isChampion = lms.phase === 'CHAMPION';
  const questionNumber = lms.part2QuestionIndex + 1;

  // Authoritative 60s countdown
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
    round.timerEndAt,
    round.timerStartedAt,
    round.timerRemainingMs,
    round.durationSeconds,
    getAuthoritativeNow,
  ]);

  const isUrgent = isQuestion && round.status === 'ACTIVE' && secondsLeft > 0 && secondsLeft <= 10;

  // Compute dynamic proximity alert when Krampus is close (<= 3 steps) to a living team
  const livingCloseTeams = active
    .filter((tid) => !lms.teamStates[tid].isGhost)
    .map((tid) => ({
      tid,
      gap: Number((lms.teamStates[tid].step - lms.krampusStep).toFixed(1)),
    }))
    .filter((x) => x.gap >= 0 && x.gap <= 3)
    .sort((a, b) => a.gap - b.gap);
  const closestThreat = livingCloseTeams[0];

  // =========================================================================
  // 3A. PART 2 ACTIVE QUESTION / CLUE SCREEN (Boxless Center Stage)
  // =========================================================================
  if (isClue || isQuestion) {
    return (
      <div
        className="fixed inset-0 z-20 w-full h-screen overflow-hidden flex flex-col justify-between px-[4vw] py-[3.2vh] select-none text-[#FFF6EA]"
        style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
      >
        <Game4CastleBackdrop intensity="deep" />

        {/* Top-Left Subtle Label & Top-Right Giant Tabular Countdown */}
        <header className="relative z-20 flex items-start justify-between gap-6">
          <div className="space-y-1" style={{ textShadow: SHADOW }}>
            <div className="text-base md:text-xl font-black text-[#F6C76A] tracking-wide">
              ห้อง 4 · บันไดสู่บัลลังก์
            </div>
            <div className="text-xl md:text-3xl font-black text-[#FFF6EA]">
              ข้อ {questionNumber}
            </div>
          </div>

          <div
            aria-label={`เหลือเวลา ${secondsLeft} วินาที`}
            className={`shrink-0 font-black tabular-nums leading-none text-right ${
              isUrgent ? 'text-[#FF6B7B] animate-pulse' : 'text-[#F6C76A]'
            }`}
            style={{
              fontSize: 'clamp(3.6rem, 6.2vw, 7.5rem)',
              textShadow: isUrgent
                ? '0 0 28px rgba(239,68,68,0.9), 0 4px 16px rgba(0,0,0,0.95)'
                : '0 0 26px rgba(246,199,106,0.55), 0 4px 16px rgba(0,0,0,0.95)',
            }}
          >
            {isClue ? 'CLUE' : secondsLeft}
          </div>
        </header>

        {/* Center Stage: Huge Clue/Question + 3 Open Horizontal Choices (A, B, C) */}
        <main className="relative z-20 flex-1 flex flex-col items-center justify-center text-center gap-10 max-w-6xl mx-auto w-full">
          <h1
            className="font-bold text-[#FFF6EA] leading-snug"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(2rem, 4vw, 4.25rem)',
              textShadow: SHADOW,
            }}
          >
            {isClue ? `💡 เบาะแส: ${question.clueText}` : question.questionText}
          </h1>

          {isClue ? (
            <div
              className="text-xl md:text-2xl font-black text-[#F6C76A] tracking-wide"
              style={{ textShadow: SHADOW }}
            >
              เตรียมตัวอ่านเบาะแสก่อนเปิดคำถามและตัวเลือก...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 w-full pt-2">
              {question.choices.map((c) => (
                <div
                  key={c.key}
                  className="flex flex-col items-center text-center gap-2"
                  style={{ textShadow: SHADOW }}
                >
                  <span
                    className="font-black text-[#F6C76A] leading-none"
                    style={{
                      fontFamily: "'Noto Serif Thai', serif",
                      fontSize: 'clamp(2.8rem, 4.5vw, 5rem)',
                    }}
                  >
                    {c.key}
                  </span>
                  <span className="text-xl md:text-3xl font-bold text-[#FFF6EA] leading-snug">
                    {c.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </main>

        {/* Bottom Corners: Free-Standing Krampus Left + Compact Scoring Legend Right */}
        <footer className="relative z-20 flex items-end justify-between gap-6">
          <div className="flex items-end gap-3">
            <img
              src={MANOR_ASSETS.characters.krampusHost}
              onError={(e) => {
                e.currentTarget.src = '/art/krampus.png';
              }}
              alt="Krampus"
              className="h-24 md:h-32 w-auto object-contain"
              style={{ filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.9))' }}
            />
            <span
              className="mb-8 text-base md:text-xl font-black text-[#F6C76A]"
              style={{ transform: 'rotate(-3deg)', textShadow: SHADOW }}
            >
              &ldquo;ตอบผิด ข้าไล่ทันนะ~&rdquo;
            </span>
          </div>

          <div
            className="text-right text-sm md:text-lg font-bold text-[#E6D8C6]"
            style={{ textShadow: SHADOW }}
          >
            ถูกไวที่ 1 <span className="text-[#6EE7B7] font-black">+3 ขั้น</span> · ที่ 2{' '}
            <span className="text-[#F6C76A] font-black">+2</span> · ที่ 3–4{' '}
            <span className="text-[#F6C76A] font-black">+1</span> · ไม่ตอบ{' '}
            <span className="text-[#FCA5A5] font-black">-1</span>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // 3B. PART 2 SIDE-VIEW 25-STEP STAIRCASE REVEAL & CHAMPION
  // =========================================================================
  const stepLeftPct = (step: number) => {
    const s = Math.max(0, Math.min(25, step));
    return 5 + (s / 25) * 86; // 5% .. 91%
  };
  const stepBottomPct = (step: number) => {
    const s = Math.max(0, Math.min(25, step));
    return 5 + (s / 25) * 56; // 5% .. 61%
  };

  const revealByTeam: Record<string, { answeredInMs: number | null; stepsClimbed: number; isCorrect: boolean }> = {};
  (lms.part2RevealBreakdown || []).forEach((b) => {
    revealByTeam[b.teamId] = b;
  });

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <Game4CastleBackdrop />

      {/* TOP-LEFT HEADER STACK + PROXIMITY ALERT + TOP-RIGHT SPEED BREAKDOWN */}
      <header className="relative z-30 flex items-start justify-between gap-6 px-[3.5vw] pt-[2.5vh]">
        <div className="max-w-[56vw] space-y-1" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-lg font-black text-[#F6C76A]">
            ห้อง 4 · หลังเฉลยข้อ {questionNumber}
          </div>
          <h1
            className="font-black text-[#FFF6EA] leading-tight"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(2rem, 3.6vw, 4rem)',
            }}
          >
            บันไดสู่บัลลังก์
          </h1>
          {closestThreat && (
            <div className="text-base md:text-xl font-black text-[#FCA5A5] animate-pulse">
              ⚠️ ครามปุสห่าง {getDisplayTeamLabel(teams[closestThreat.tid], closestThreat.tid)} แค่{' '}
              {formatStep(closestThreat.gap)} ขั้น!
            </div>
          )}
          <div className="text-xs md:text-base font-bold text-[#E6D8C6]">
            ถึงขั้น 25 ก่อนชนะ · โดนครามปุสไล่ทันกลายเป็นวิญญาณ
          </div>
        </div>

        {/* Boxless Speed-Ranked Breakdown */}
        {isReveal && lms.part2RevealBreakdown && (
          <div className="flex flex-col items-end gap-1.5 pt-1" style={{ textShadow: SHADOW }}>
            <div className="text-xs md:text-sm font-black text-[#6EE7B7] mb-0.5">
              เฉลย: {question.correctKey}.{' '}
              {question.choices.find((c) => c.key === question.correctKey)?.label}
            </div>
            {lms.part2RevealBreakdown.map((entry, idx) => (
              <div
                key={entry.teamId}
                className="flex items-center gap-2.5 text-sm md:text-base font-black"
                style={{ color: TEAM_COLORS[entry.teamId] }}
              >
                <span>#{idx + 1}</span>
                <span>{getDisplayTeamLabel(teams[entry.teamId], entry.teamId)}</span>
                <span className="text-[#FFF6EA] tabular-nums">
                  {entry.answeredInMs !== null ? `${(entry.answeredInMs / 1000).toFixed(2)} วิ` : 'ไม่ตอบ'}
                </span>
                <span className={entry.stepsClimbed > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {entry.stepsClimbed > 0 ? `+${entry.stepsClimbed}` : entry.stepsClimbed} ขั้น
                </span>
              </div>
            ))}
          </div>
        )}
      </header>

      {/* SIDE-VIEW 25-STEP GOTHIC STAIRCASE (ขั้น 0 -> ขั้น 25 บัลลังก์) */}
      <section
        aria-label="บันไดสู่บัลลังก์ 25 ขั้น"
        className="absolute inset-x-0 bottom-0 top-[22vh] z-20 pointer-events-none"
      >
        {/* Glowing Golden Arched Throne Portal at Step 25 */}
        <div
          className="mn-glow absolute flex flex-col items-center"
          style={{ left: '91%', bottom: '61%', transform: 'translateX(-50%)' }}
        >
          <span className="text-3xl mb-1 drop-shadow">👑</span>
          <div
            className="w-24 h-36 rounded-t-full"
            style={{
              background: 'radial-gradient(ellipse at 50% 80%, #FFF0C8 0%, #F6C76A 42%, #8E2A31 100%)',
              boxShadow: '0 0 60px 18px rgba(246,199,106,0.5)',
            }}
          />
          <span className="mt-1 font-black text-xs md:text-sm text-[#F6C76A]" style={{ textShadow: SHADOW }}>
            ขั้น 25 บัลลังก์
          </span>
        </div>

        {/* 25 Diagonal Stone Steps with Crimson Carpet Treads */}
        {Array.from({ length: 25 }, (_, i) => {
          const stepNum = i + 1;
          const left = stepLeftPct(stepNum);
          const heightPct = stepBottomPct(stepNum);
          return (
            <div
              key={stepNum}
              className="absolute bottom-0"
              style={{
                left: `${left - 1.7}%`,
                width: '3.6%',
                height: `${heightPct}%`,
                background: 'linear-gradient(180deg, #2A1C26 0px, #1A1118 45px, #120B10 100%)',
              }}
            >
              <div className="absolute inset-x-0 top-0 h-2 bg-[#8E2A31]" />
              <div className="absolute inset-x-0 top-2 h-[2px] bg-[#C89D54]" />
              {stepNum % 5 === 0 && (
                <span
                  className="absolute inset-x-0 top-4 text-center font-black tabular-nums text-xs md:text-sm text-[#F6C76A]/85"
                  style={{ textShadow: SHADOW }}
                >
                  {stepNum}
                </span>
              )}
              {stepNum % 5 === 0 && stepNum < 25 && (
                <div className="absolute left-1/2 -translate-x-1/2 -top-10 flex flex-col items-center">
                  <div
                    className="mn-flicker w-3.5 h-4 rounded bg-[#FFD98A]"
                    style={{ boxShadow: '0 0 18px 8px rgba(255,200,110,0.55)' }}
                  />
                  <div className="w-1.5 h-6 bg-[#2A1E28]" />
                </div>
              )}
            </div>
          );
        })}

        {/* KRAMPUS PURSUER ON EXACT STEP (Boxless floating label) */}
        <div
          className="absolute flex flex-col items-center transition-all duration-1000 ease-out"
          style={{
            left: `${stepLeftPct(lms.krampusStep)}%`,
            bottom: `${stepBottomPct(lms.krampusStep)}%`,
            transform: 'translateX(-50%)',
            zIndex: 25,
          }}
        >
          <span
            className="font-black text-xs md:text-sm text-[#FCA5A5] whitespace-nowrap mb-0.5"
            style={{ textShadow: SHADOW }}
          >
            ครามปุส {formatStep(lms.krampusStep)}
          </span>
          <img
            src={MANOR_ASSETS.characters.krampusAngryCutout}
            onError={(e) => {
              e.currentTarget.src = MANOR_ASSETS.characters.krampusHost;
            }}
            alt={`Krampus ขั้น ${formatStep(lms.krampusStep)}`}
            className="mn-lurk h-24 md:h-28 w-auto object-contain"
            style={{ filter: 'drop-shadow(0 0 20px rgba(220,40,50,0.85))' }}
          />
        </div>

        {/* FULL-BODY TEAM CHARACTER MASCOTS ON THEIR EXACT STEPS (Boxless floating labels) */}
        {active.map((tid, idx) => {
          const ts = lms.teamStates[tid];
          const team = teams[tid];
          const label = getDisplayTeamLabel(team, tid);
          const sameStepPeers = active.filter(
            (other) => Math.abs((lms.teamStates[other]?.step ?? 0) - ts.step) < 0.4
          );
          const peerOffset =
            sameStepPeers.length > 1
              ? (sameStepPeers.indexOf(tid) - (sameStepPeers.length - 1) / 2) * 2.5
              : 0;
          const b = revealByTeam[tid];

          return (
            <div
              key={tid}
              className="absolute flex flex-col items-center transition-all duration-1000 ease-out"
              style={{
                left: `${stepLeftPct(ts.step) + peerOffset}%`,
                bottom: `${stepBottomPct(ts.step)}%`,
                transform: 'translateX(-50%)',
                zIndex: 30 + idx,
              }}
            >
              <span
                className="font-black text-xs md:text-sm whitespace-nowrap"
                style={{ color: ts.isGhost ? '#D8B4FE' : TEAM_COLORS[tid], textShadow: SHADOW }}
              >
                {ts.isGhost ? '👻 ' : ''}
                {label} {formatStep(ts.step)}
              </span>
              {isReveal && b && (
                <span
                  className={`text-[11px] font-black whitespace-nowrap ${
                    b.stepsClimbed > 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                  style={{ textShadow: SHADOW }}
                >
                  {b.stepsClimbed > 0 ? `+${b.stepsClimbed}` : b.stepsClimbed} ขั้น
                  {b.answeredInMs !== null ? ` · ${(b.answeredInMs / 1000).toFixed(2)} วิ` : ''}
                </span>
              )}
              <img
                src={getTeamCharSrc(team, tid)}
                alt={label}
                className="mn-bob h-20 md:h-24 w-auto object-contain mt-0.5"
                style={{
                  opacity: ts.isGhost ? 0.52 : 1,
                  filter: ts.isGhost
                    ? 'grayscale(0.6) hue-rotate(210deg) drop-shadow(0 0 14px rgba(168,85,247,0.85))'
                    : `drop-shadow(0 0 14px ${TEAM_COLORS[tid]})`,
                }}
              />
            </div>
          );
        })}
      </section>

      {/* GRAND CELEBRATORY CHAMPION REVEAL OVERLAY */}
      {isChampion && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm p-6 text-center gap-4">
          <div className="text-7xl md:text-8xl animate-bounce">👑</div>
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
