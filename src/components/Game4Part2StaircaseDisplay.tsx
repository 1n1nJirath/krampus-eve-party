import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LastManPart2Question,
  LastManStandingState,
  RoundConfig,
  Team,
  TeamId,
} from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getPart2Statements } from '../logic/game4';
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

const SHADOW = '0 4px 16px rgba(0,0,0,0.92)';

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

/**
 * Boxless Dark Gothic Castle Part 2 Display:
 * - PART2_QUESTION / PART2_CLUE: Question + 3 True/False statements + subtle corner Clue whisper
 * - PART2_REVEAL / CHAMPION: 4-Beat Staged Walking Animation on 25-Step Staircase (NO text above characters!)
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
  const isQuestionPhase = lms.phase === 'PART2_CLUE' || lms.phase === 'PART2_QUESTION';
  const isReveal = lms.phase === 'PART2_REVEAL';
  const isChampion = lms.phase === 'CHAMPION';
  const questionNumber = lms.part2QuestionIndex + 1;
  const statements = useMemo(() => getPart2Statements(question), [question]);

  // 4-Beat Staged Animation State on PART2_REVEAL
  const [beat, setBeat] = useState<1 | 2 | 3 | 4>(1);
  const [hopProgress, setHopProgress] = useState<number>(0); // 0..4 hops
  const [isHoppingPulse, setIsHoppingPulse] = useState<boolean>(false);

  useEffect(() => {
    if (!isReveal && !isChampion) {
      setBeat(1);
      setHopProgress(0);
      setIsHoppingPulse(false);
      return;
    }
    if (isChampion) {
      setBeat(4);
      setHopProgress(5);
      return;
    }

    // Beat 1 (0.0s - 1.0s): Hold at prevSteps & flash T/F truths
    setBeat(1);
    setHopProgress(0);
    setIsHoppingPulse(false);

    const t1 = window.setTimeout(() => {
      setBeat(2);
      setHopProgress(1);
      setIsHoppingPulse(true);
    }, 1000);
    const t2 = window.setTimeout(() => {
      setHopProgress(2);
      setIsHoppingPulse((p) => !p);
    }, 1450);
    const t3 = window.setTimeout(() => {
      setHopProgress(3);
      setIsHoppingPulse((p) => !p);
    }, 1900);
    const t4 = window.setTimeout(() => {
      setHopProgress(4);
      setIsHoppingPulse(false);
    }, 2350);
    const t5 = window.setTimeout(() => {
      setBeat(3); // Beat 3 (2.8s - 3.8s): Ghost Possession burst
    }, 2800);
    const t6 = window.setTimeout(() => {
      setBeat(4); // Beat 4 (3.8s - 5.0s): Krampus Stomp & Stair Collapse
    }, 3800);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
      window.clearTimeout(t6);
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
  // 1. PART 2 QUESTION SCREEN (Embedded Corner Clue + 3 True/False Statements)
  // =========================================================================
  if (isQuestionPhase) {
    return (
      <div
        className="fixed inset-0 z-20 w-full h-screen overflow-hidden flex flex-col justify-between px-[4vw] py-[3.2vh] select-none text-[#FFF6EA]"
        style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
      >
        <Game4CastleBackdrop intensity="deep" />

        {/* Top-Left Label + Corner Clue Whisper & Top-Right Giant Pure-Seconds Countdown */}
        <header className="relative z-20 flex items-start justify-between gap-6">
          <div className="space-y-1 max-w-[68vw]" style={{ textShadow: SHADOW }}>
            <div className="text-base md:text-xl font-black text-[#F6C76A] tracking-wide">
              ห้อง 4 · บันไดสู่บัลลังก์ · ข้อ {questionNumber}
            </div>
            {question.clueText && (
              <div className="text-sm md:text-base font-bold text-[#F3E8D2]/85 italic">
                💡 {question.clueText}
              </div>
            )}
          </div>

          <div
            aria-label={`เหลือเวลา ${secondsLeft} วินาที`}
            className={`shrink-0 font-black tabular-nums leading-none text-right ${
              isUrgent ? 'text-[#E11D48] animate-pulse' : 'text-[#F6C76A]'
            }`}
            style={{
              fontSize: 'clamp(3.5rem, 6vw, 7rem)',
              textShadow: isUrgent
                ? '0 0 28px rgba(225,29,72,0.9), 0 4px 16px rgba(0,0,0,0.95)'
                : '0 0 26px rgba(246,199,106,0.55), 0 4px 16px rgba(0,0,0,0.95)',
            }}
          >
            {secondsLeft}
          </div>
        </header>

        {/* Center Stage: Question + 3 Independent True/False Statements */}
        <main className="relative z-20 flex-1 flex flex-col items-center justify-center text-center gap-8 max-w-6xl mx-auto w-full">
          <h1
            className="font-bold text-[#FFF6EA] leading-snug"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(1.8rem, 3.6vw, 3.75rem)',
              textShadow: SHADOW,
            }}
          >
            {question.questionText}
          </h1>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full pt-2">
            {statements.map((st, idx) => (
              <div
                key={st.index}
                className="flex flex-col items-center text-center gap-2"
                style={{ textShadow: SHADOW }}
              >
                <span
                  className="font-black text-[#F6C76A] leading-none"
                  style={{
                    fontFamily: "'Noto Serif Thai', serif",
                    fontSize: 'clamp(2.2rem, 3.6vw, 4rem)',
                  }}
                >
                  ข้อ {idx + 1}
                </span>
                <span className="text-lg md:text-2xl font-bold text-[#FFF6EA] leading-snug">
                  {st.text}
                </span>
              </div>
            ))}
          </div>
        </main>

        {/* Bottom Corners: Free-Standing Krampus Left + Asymmetric Scoring Legend Right */}
        <footer className="relative z-20 flex items-end justify-between gap-6">
          <div className="flex items-end gap-3">
            <img
              src={MANOR_ASSETS.characters.krampusHost}
              onError={(e) => {
                e.currentTarget.src = '/art/krampus.png';
              }}
              alt="Krampus"
              className="h-24 md:h-28 w-auto object-contain"
              style={{ filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.9))' }}
            />
            <span
              className="mb-6 text-base md:text-xl font-black text-[#F6C76A]"
              style={{ transform: 'rotate(-3deg)', textShadow: SHADOW }}
            >
              &ldquo;คนเป็นเห็น 2 ข้อ · ผีเห็นครบ 3 ข้อ!&rdquo;
            </span>
          </div>

          <div
            className="text-right text-sm md:text-base font-bold text-[#E6D8C6]"
            style={{ textShadow: SHADOW }}
          >
            ข้อละ <span className="text-[#6EE7B7] font-black">+1 ขั้น</span> · ไม่ส่งคำตอบ{' '}
            <span className="text-[#FCA5A5] font-black">-1 ขั้น</span> · บันไดพังไล่ขึ้น{' '}
            <span className="text-[#FCA5A5] font-black">+1 ขั้น/ข้อ</span>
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
  // 2. PART 2 STAGED 4-BEAT STAIRCASE REVEAL & CHAMPION (NO TEXT ABOVE CHARACTERS!)
  // =========================================================================
  const stepLeftPct = (step: number) => {
    const s = Math.max(0, Math.min(25, step));
    return 5 + (s / 25) * 86;
  };
  const stepBottomPct = (step: number) => {
    const s = Math.max(0, Math.min(25, step));
    return 5 + (s / 25) * 56;
  };

  const breakdownByTeam: Record<string, (typeof lms.part2RevealBreakdown extends Array<infer T> | undefined ? T : never)> = {};
  (lms.part2RevealBreakdown || []).forEach((b) => {
    breakdownByTeam[b.teamId] = b;
  });

  // Compute displayed step & Ghost state per team according to current Beat (1..4)
  const displayedKrampusStep =
    isReveal && beat < 4 ? Math.max(0, lms.krampusStep - 1) : lms.krampusStep;

  const getDisplayedTeamVisual = (tid: TeamId) => {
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
        isHopping: false,
      };
    }

    const prev = b.prevStep ?? ts.step;
    const rawAfterClimb = Math.max(0, Math.min(b.wasGhostBefore ? 24.5 : 28, prev + b.stepsClimbed));

    if (beat === 1) {
      return {
        step: prev,
        isGhost: Boolean(b.wasGhostBefore),
        isDarkFogged: false,
        isHopping: false,
      };
    }
    if (beat === 2) {
      const diff = rawAfterClimb - prev;
      const stepDelta =
        diff === 0
          ? 0
          : diff > 0
          ? Math.min(diff, hopProgress)
          : Math.max(diff, -hopProgress);
      return {
        step: prev + stepDelta,
        isGhost: Boolean(b.wasGhostBefore),
        isDarkFogged: false,
        isHopping: Math.abs(stepDelta) < Math.abs(diff) && isHoppingPulse,
      };
    }
    if (beat === 3) {
      const swappedGhost = b.possessedWith ? !b.wasGhostBefore : Boolean(b.wasGhostBefore);
      return {
        step: rawAfterClimb,
        isGhost: swappedGhost,
        isDarkFogged: false,
        isHopping: false,
      };
    }
    // Beat 4: Final post-Krampus-collapse state
    return {
      step: ts.step,
      isGhost: ts.isGhost,
      isDarkFogged: Boolean(ts.isDarkFogged),
      isHopping: false,
    };
  };

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <Game4CastleBackdrop />

      {/* TOP-LEFT HEADER + BEAT STATUS & TOP-RIGHT TRUE/FALSE REVEAL FLASH */}
      <header className="relative z-30 flex items-start justify-between gap-6 px-[3.5vw] pt-[2.5vh]">
        <div className="max-w-[54vw] space-y-1" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-lg font-black text-[#F6C76A]">
            ห้อง 4 · หลังเฉลยข้อ {questionNumber}
          </div>
          <h1
            className="font-black text-[#FFF6EA] leading-tight"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(2rem, 3.4vw, 3.8rem)',
            }}
          >
            บันไดสู่บัลลังก์
          </h1>
          <div className="text-sm md:text-base font-black text-[#F6C76A]">
            {beat === 1 && '✨ ตรวจคำตอบจริง / เท็จ...'}
            {beat === 2 && '🏃‍♂️ กำลังก้าวขึ้นบันไดทีละขั้น...'}
            {beat === 3 &&
              (lms.part2PossessionPairs && lms.part2PossessionPairs.length > 0
                ? '⚡ วิญญาณสิงร่าง! สลับสถานะกลางบันได!'
                : '👻 ตรวจสอบระยะห่างวิญญาณ...')}
            {beat === 4 && `👹 ครามปุสทำลายบันไดถึงขั้น ${displayedKrampusStep}!`}
          </div>
        </div>

        {/* Top-Right Compact Truth Reveal & Elapsed Times (No Boxes) */}
        <div className="flex flex-col items-end gap-1.5 pt-1" style={{ textShadow: SHADOW }}>
          <div className="flex items-center gap-3 text-xs md:text-sm font-black">
            {statements.map((st, idx) => (
              <span key={st.index} className={st.isTrue ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}>
                ข้อ {idx + 1}: {st.isTrue ? '✓ จริง' : '✕ เท็จ'}
              </span>
            ))}
          </div>
          {(lms.part2RevealBreakdown || []).map((entry) => (
            <div key={entry.teamId} className="flex items-center gap-2 text-xs md:text-sm font-black text-[#FFF6EA]">
              <span>{getDisplayTeamLabel(teams[entry.teamId], entry.teamId)}</span>
              <span className={entry.stepsClimbed > 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}>
                {entry.stepsClimbed > 0 ? `+${entry.stepsClimbed}` : entry.stepsClimbed} ขั้น
              </span>
              {entry.answeredInMs !== null && (
                <span className="text-[#E6D8C6]/80 tabular-nums">
                  ({(entry.answeredInMs / 1000).toFixed(2)} วิ)
                </span>
              )}
            </div>
          ))}
        </div>
      </header>

      {/* SIDE-VIEW 25-STEP GOTHIC STAIRCASE (COLLAPSED ABYSS + NO TEXT ABOVE CHARACTERS!) */}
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
            25
          </span>
        </div>

        {/* 25 Diagonal Stone Steps (Steps <= displayedKrampusStep crumble into Dark Crimson Abyss) */}
        {Array.from({ length: 25 }, (_, i) => {
          const stepNum = i + 1;
          const left = stepLeftPct(stepNum);
          const heightPct = stepBottomPct(stepNum);
          const isCollapsed = stepNum <= displayedKrampusStep;
          return (
            <div
              key={stepNum}
              className="absolute bottom-0 transition-all duration-700"
              style={{
                left: `${left - 1.7}%`,
                width: '3.6%',
                height: isCollapsed ? `${Math.max(4, heightPct * 0.35)}%` : `${heightPct}%`,
                opacity: isCollapsed ? 0.32 : 1,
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
              {stepNum % 5 === 0 && (
                <span
                  className={`absolute inset-x-0 top-4 text-center font-black tabular-nums text-xs md:text-sm ${
                    isCollapsed ? 'text-rose-500/60 line-through' : 'text-[#F6C76A]/85'
                  }`}
                  style={{ textShadow: SHADOW }}
                >
                  {stepNum}
                </span>
              )}
              {!isCollapsed && stepNum % 5 === 0 && stepNum < 25 && (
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

        {/* KRAMPUS PURSUER SPRITE ONLY (NO TEXT ABOVE HEAD) */}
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
            src={MANOR_ASSETS.characters.krampusAngryCutout}
            onError={(e) => {
              e.currentTarget.src = MANOR_ASSETS.characters.krampusHost;
            }}
            alt="Krampus"
            className="mn-lurk h-24 md:h-28 w-auto object-contain"
            style={{ filter: 'drop-shadow(0 0 22px rgba(220,40,50,0.9))' }}
          />
        </div>

        {/* TEAM CHARACTER SPRITES ONLY (ZERO TEXT ABOVE HEADS; CLEAR LIVING VS ETHEREAL GHOST CONTRAST) */}
        {active.map((tid, idx) => {
          const team = teams[tid];
          const vis = getDisplayedTeamVisual(tid);
          const sameStepPeers = active.filter((other) => {
            const oVis = getDisplayedTeamVisual(other);
            return Math.abs(oVis.step - vis.step) < 0.4;
          });
          const peerOffset =
            sameStepPeers.length > 1
              ? (sameStepPeers.indexOf(tid) - (sameStepPeers.length - 1) / 2) * 2.5
              : 0;

          return (
            <div
              key={tid}
              className="absolute flex flex-col items-center transition-all duration-500 ease-out"
              style={{
                left: `${stepLeftPct(vis.step) + peerOffset}%`,
                bottom: `${stepBottomPct(vis.step) + (vis.isGhost ? 3.5 : 0) + (vis.isHopping ? 3 : 0)}%`,
                transform: 'translateX(-50%)',
                zIndex: 30 + idx,
              }}
            >
              {/* Dark Fog Curse Violet Smoke Particles when Ghost is at <= krampusStep */}
              {vis.isGhost && vis.isDarkFogged && (
                <div
                  aria-hidden="true"
                  className="absolute -inset-3 rounded-full bg-purple-700/45 blur-xl animate-pulse pointer-events-none"
                />
              )}
              <img
                src={getTeamCharSrc(team, tid)}
                alt={getDisplayTeamLabel(team, tid)}
                className={`${vis.isGhost ? 'mn-float' : 'mn-bob'} h-20 md:h-24 w-auto object-contain relative z-10`}
                style={{
                  opacity: vis.isGhost ? 0.72 : 1,
                  filter: vis.isGhost
                    ? vis.isDarkFogged
                      ? 'hue-rotate(230deg) saturate(1.4) drop-shadow(0 0 18px rgba(168,85,247,0.95))'
                      : 'hue-rotate(175deg) brightness(1.15) drop-shadow(0 0 18px rgba(56,189,248,0.92))'
                    : 'drop-shadow(0 6px 10px rgba(0,0,0,0.95))',
                }}
              />
              {/* Grounded Contact Shadow ONLY for Living Humans (Ghosts hover!) */}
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
