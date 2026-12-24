import { getToyFactoryElfHelp } from '../logic/elfPowers';
import { getRoom3Label } from '../logic/stageNames';
import React, { useEffect, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId, ToyFactoryDataset } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  formatToyFactoryDirection,
  GAME3_PENALTY_PER_WRONG_SLOT,
  getToyFactoryPrepSeconds,
  getToyFactoryRoundScore,
  isToyFactoryBlackoutActive,
  isToyFactoryWildcard,
  TOY_FACTORY_PREP_SECONDS,
} from '../logic/toyFactoryLogic';
import { computeSecondsLeft, URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import '../styles/manorElements.css';

interface Game3ToyFactoryDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  datasets: ToyFactoryDataset[];
  toyNowMs: number;
  getAuthoritativeNow: () => number;
}

const GIFT_PALETTES = [
  ['#B8434A', '#F6C76A'], // Crimson + Gold ribbon
  ['#3F7A52', '#E9D6B8'], // Forest green + Cream ribbon
  ['#C9973F', '#8E2A31'], // Antique gold + Crimson ribbon
] as const;

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function getExplicitUnit(ds: ToyFactoryDataset | null): string {
  if (ds?.unitLabel && ds.unitLabel.trim()) return ds.unitLabel.trim();
  const dir = ds?.direction || '';
  const m = dir.match(/\(([^)]+)\)/);
  if (m && m[1]) return m[1].trim();
  return 'หน่วย';
}

export const Game3ToyFactoryDisplay: React.FC<Game3ToyFactoryDisplayProps> = ({
  round,
  teams,
  datasets,
  toyNowMs,
  getAuthoritativeNow,
}) => {
  const tf = round.toyFactory!;
  const activeDs = datasets.find((d) => d.id === tf.selectedDatasetId) || null;
  const activePairing = tf.pairings[tf.roundIndex - 1] || tf.pairings[0];
  const sortingTeamId: TeamId = activePairing?.sortingTeamId || 'team1';
  const holdingTeamId: TeamId = activePairing?.holdingTeamId || 'team2';
  const spectatorTeamIds = TEAM_ORDER.filter(
    (tid) => tid !== sortingTeamId && tid !== holdingTeamId
  );

  const sortingTeam = teams[sortingTeamId];
  const holdingTeam = teams[holdingTeamId];
  const unitLabel = getExplicitUnit(activeDs);

  const prepSec = getToyFactoryPrepSeconds(round, toyNowMs);

  // Main Action / Topic timer seconds
  const mainSec = (() => {
    const now = getAuthoritativeNow();
    if (round.status === 'ACTIVE' && typeof round.timerEndAt === 'number') {
      return computeSecondsLeft(round.timerEndAt, now);
    }
    if (round.status === 'ACTIVE' && typeof round.timerStartedAt === 'number') {
      return computeSecondsLeft(round.timerStartedAt + round.durationSeconds * 1000, now);
    }
    if (typeof round.timerRemainingMs === 'number') {
      return Math.max(0, Math.ceil(round.timerRemainingMs / 1000));
    }
    return round.durationSeconds;
  })();

  const isBlackout = isToyFactoryBlackoutActive(tf, toyNowMs);
  const prevBlackoutRef = useRef<boolean>(false);
  const [lightSnapFlash, setLightSnapFlash] = useState(false);

  useEffect(() => {
    if (prevBlackoutRef.current && !isBlackout) {
      setLightSnapFlash(true);
      const t = setTimeout(() => setLightSnapFlash(false), 650);
      prevBlackoutRef.current = isBlackout;
      return () => clearTimeout(t);
    }
    prevBlackoutRef.current = isBlackout;
  }, [isBlackout]);

  const activeTimerSec = tf.phase === 'PREP_10S' ? prepSec : mainSec;
  const isTimerCurrentlyRunning = round.status === 'ACTIVE' && round.isTimerRunning !== false;
  const phaseTotalSec =
    tf.phase === 'PREP_10S' ? TOY_FACTORY_PREP_SECONDS : round.durationSeconds || 30;
  const urgentLimit = phaseTotalSec <= 15 ? 5 : URGENT_THRESHOLD_SEC;
  const isUrgent =
    !isBlackout &&
    isTimerCurrentlyRunning &&
    activeTimerSec > 0 &&
    activeTimerSec <= urgentLimit &&
    tf.phase !== 'REVEAL_JUDGE' &&
    tf.phase !== 'ROUND_SUMMARY' &&
    tf.phase !== 'ROLE_ANNOUNCE';

  const lastUrgentTickRef = useRef<number>(-1);
  const prevTimerSecRef = useRef<number | null>(null);
  const lastTimeUpPhaseRef = useRef<string | null>(null);

  // Synchronized /display countdown warning ticks + 0s Time's Up Buzzer across TOPIC_SELECT, PREP_10S, and ACTION
  useEffect(() => {
    const isTimedPhase =
      tf.phase === 'TOPIC_SELECT' || tf.phase === 'PREP_10S' || tf.phase === 'ACTION';
    if (!isTimedPhase) {
      lastUrgentTickRef.current = -1;
      prevTimerSecRef.current = null;
      return;
    }
    const prevSec = prevTimerSecRef.current;
    prevTimerSecRef.current = activeTimerSec;

    if (isTimerCurrentlyRunning && activeTimerSec > 0 && activeTimerSec <= urgentLimit) {
      if (lastUrgentTickRef.current !== activeTimerSec) {
        lastUrgentTickRef.current = activeTimerSec;
        soundFX.playCountdownTick(activeTimerSec);
      }
    } else if (activeTimerSec > urgentLimit) {
      lastUrgentTickRef.current = -1;
    }

    if (prevSec !== null && prevSec > 0 && activeTimerSec === 0) {
      const key = `${tf.roundIndex}:${tf.phase}:${tf.prepEndsAt ?? round.timerEndAt ?? '0'}`;
      if (lastTimeUpPhaseRef.current !== key) {
        lastTimeUpPhaseRef.current = key;
        soundFX.playTimeUp();
      }
    }
  }, [
    tf.phase,
    tf.roundIndex,
    tf.prepEndsAt,
    round.timerEndAt,
    activeTimerSec,
    isTimerCurrentlyRunning,
    urgentLimit,
  ]);

  const isReveal = tf.phase === 'REVEAL_JUDGE';
  const isRoundSummary = tf.phase === 'ROUND_SUMMARY';
  const slotCount = (tf.revealSlots || []).length;
  const score = getToyFactoryRoundScore(
    tf.revealSlots || [],
    getToyFactoryElfHelp(teams, tf.pairings[tf.roundIndex - 1])
  );
  const allJudged = slotCount > 0 && score.unjudgedCount === 0;

  const isBlindTopicPhase = tf.phase === 'TOPIC_SELECT';
  const isRoleAnnounce = tf.phase === 'ROLE_ANNOUNCE';
  const categoryTitle = isRoleAnnounce
    ? 'รอบนี้ใครได้ทำอะไร?'
    : isBlindTopicPhase
    ? 'ของขวัญ 6 กล่อง เลือกมาหนึ่งสิ~'
    : activeDs?.title || 'โรงงานของเล่น';

  // Build 12 gift box slots for conveyor belts (1-6 top belt, 7-12 bottom belt)
  const slots = isReveal
    ? (tf.revealSlots || []).map((s) => {
        const isOpen = Boolean(s.revealed);
        const hasRealValue = Boolean(s.realValue && s.realValue.trim().length > 0);
        return {
          key: `${s.itemId}-${s.index}`,
          open: isOpen,
          label: isOpen ? s.label : '?',
          valueText: isOpen && hasRealValue ? s.realValue : `? ${unitLabel}`,
          mystery: isToyFactoryWildcard(s),
          verdict: s.verdict,
          spotlight: Boolean(isToyFactoryWildcard(s) && tf.mysterySpotlightActive),
        };
      })
    : (tf.assignments || []).map((a, i) => ({
        key: `${a.itemId}-${i}`,
        open: false,
        label: '?',
        valueText: `? ${unitLabel}`,
        mystery: isToyFactoryWildcard(a),
        verdict: undefined as 'CORRECT' | 'WRONG' | undefined,
        spotlight: false,
      }));

  const half = slots.length > 6 ? Math.ceil(slots.length / 2) : slots.length;
  const rows = slots.length > 6 ? [slots.slice(0, half), slots.slice(half)] : [slots];
  const cols = Math.max(4, half);

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Synchronized Pulsing Red Urgency Border (Box-Select, Memorize, & Sorting) */}
      {isUrgent && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] border-[10px] border-rose-500 animate-pulse shadow-[inset_0_0_60px_rgba(225,29,72,0.75)]"
        />
      )}
      <style>{`
        @keyframes g3-pop-out {
          0% { opacity: 0; transform: translateY(28px) scale(0.7); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes g3-box-shake {
          0%, 100% { transform: rotate(0deg) scale(1); }
          20% { transform: rotate(-4deg) scale(1.04); }
          40% { transform: rotate(4deg) scale(1.06); }
          60% { transform: rotate(-3deg) scale(1.08); }
          80% { transform: rotate(3deg) scale(1.06); }
        }
        @keyframes g3-gear-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes g3-gear-spin-rev {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes g3-timer-snap {
          0% { transform: scale(1.38); filter: brightness(1.6); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes g3-glitch-jitter {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-2px, 1px); }
          40% { transform: translate(2px, -1px); }
          60% { transform: translate(-1px, -2px); }
          80% { transform: translate(2px, 1px); }
        }
        @keyframes g3-crimson-shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
        .g3-pop-out {
          animation: g3-pop-out 480ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        .g3-box-shake {
          animation: g3-box-shake 850ms ease-in-out infinite;
        }
        .g3-timer-snap {
          animation: g3-timer-snap 520ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        .g3-glitch-jitter {
          animation: g3-glitch-jitter 360ms steps(2, end) infinite;
        }
        .g3-crimson-shake {
          animation: g3-crimson-shake 650ms ease-in-out 2;
        }
      `}</style>

      {/* Full-Bleed Dark Christmas Toy Factory Backdrop */}
      <img
        src={MANOR_ASSETS.backgrounds.game3ToyFactory}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-all duration-300"
        style={{
          background: isBlackout
            ? 'radial-gradient(ellipse 80% 70% at 50% 48%, rgba(88,16,96,0.82) 0%, rgba(56,8,28,0.94) 68%, rgba(8,4,10,0.98) 100%)'
            : 'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(28,16,32,0.52) 0%, rgba(16,10,18,0.82) 72%, rgba(10,6,12,0.94) 100%)',
        }}
      />
      {/* Flickering Violet-Crimson Scanline Wash during 12s Blackout */}
      {isBlackout && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 opacity-45 animate-pulse"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(225,29,72,0.16) 0px, rgba(225,29,72,0.16) 2px, transparent 2px, transparent 6px)',
          }}
        />
      )}

      {/* Crisp Light Snap-On Flash after 12s Blackout Ends */}
      {lightSnapFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 bg-[#FFF6EA]/35 transition-opacity duration-500"
        />
      )}

      {/* Warm Ceiling Factory Lamps (dimmed during Blackout) */}
      {!isBlackout && (
        <>
          <div
            className="mn-lamp pointer-events-none absolute left-[16%] -top-40 w-[440px] h-[440px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,214,140,0.34) 0%, rgba(255,214,140,0) 65%)',
            }}
          />
          <div
            className="mn-lamp pointer-events-none absolute right-[16%] -top-40 w-[440px] h-[440px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,214,140,0.30) 0%, rgba(255,214,140,0) 65%)',
              animationDelay: '1.6s',
            }}
          />
        </>
      )}

      {/* Main Content Stage */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between px-8 py-5 xl:px-12 xl:py-7 gap-3">
        {/* TOP ROW: Floating Left Header + Unobstructed Hero Timer Zone */}
        <header className="flex items-start justify-between gap-6 shrink-0">
          {/* Top-Left Floating Header + Compact Role Mascots (NO Box, never crowds Hero Timer) */}
          <div
            className="max-w-[66%] min-w-0"
            style={{ textShadow: '0 3px 12px rgba(0,0,0,0.95)' }}
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm xl:text-lg font-extrabold tracking-wide">
              <div>
                <span className="text-[#F6C76A]">{getRoom3Label(tf.roundIndex)}</span>
              </div>
              {/* Compact 4-Team Role Mascot Strip */}
              <div className="flex items-center gap-3 text-xs xl:text-sm">
                <span className="inline-flex items-center gap-1.5 text-sky-300 font-black">
                  <img
                    src={getTeamCharSrc(sortingTeam, sortingTeamId)}
                    alt={getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                    className="h-7 xl:h-8 w-auto object-contain"
                  />
                  🧩 เรียง: {getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-black">
                  <img
                    src={getTeamCharSrc(holdingTeam, holdingTeamId)}
                    alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                    className="h-7 xl:h-8 w-auto object-contain"
                  />
                  🃏 ถือคำตอบ: {getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                </span>
                <span className="text-rose-300 font-black">
                  😈 แกล้ง:{' '}
                  {spectatorTeamIds
                    .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                    .join(' · ')}
                </span>
              </div>
            </div>

            <h1
              className="mt-1 font-black text-[#FFF6EA] leading-tight"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(1.5rem, 2.5vw, 2.85rem)',
                textWrap: 'balance',
              }}
            >
              {categoryTitle.includes('(Gross Floor Area)') ? (
                <>
                  {categoryTitle.split('(Gross Floor Area)')[0]}
                  <span className="whitespace-nowrap">(Gross Floor Area)</span>
                  {categoryTitle.split('(Gross Floor Area)')[1]}
                </>
              ) : (
                categoryTitle
              )}
            </h1>
            {!isBlindTopicPhase && !isRoleAnnounce && activeDs && (
              <div className="mt-1 text-base xl:text-2xl font-black text-[#F6C76A]">
                {formatToyFactoryDirection(activeDs.direction, unitLabel)}
              </div>
            )}
          </div>

          {/* Dedicated Unobstructed Top-Right Hero Timer Zone + Free-Standing Krampus */}
          <div className="flex items-start gap-4 shrink-0">
            <img
              src={
                isBlackout
                  ? KRAMPUS_SPRITES.lantern
                  : isRoundSummary
                  ? KRAMPUS_SPRITES.gavel
                  : tf.phase === 'PREP_10S' || tf.phase === 'ACTION'
                  ? KRAMPUS_SPRITES.hourglass
                  : KRAMPUS_SPRITES.gift
              }
              alt="ครามปุส"
              className="mn-float hidden md:block h-16 xl:h-24 w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]"
            />

            {!isReveal && !isRoundSummary && !isRoleAnnounce && tf.phase !== 'TOPIC_REVEAL' && (
              <div className="relative flex flex-col items-end justify-start min-w-[9rem] xl:min-w-[12rem]">
                {isBlackout ? (
                  <div
                    aria-label="นาฬิกาถูกดับไฟ"
                    className="g3-glitch-jitter relative flex flex-col items-end justify-center"
                  >
                    <div className="relative flex items-center justify-center w-36 h-28 xl:w-48 xl:h-36">
                      {/* Giant Interlocking Rotating Gothic Gears */}
                      <svg
                        viewBox="0 0 100 100"
                        className="absolute -left-2 -top-2 w-24 h-24 xl:w-32 xl:h-32 text-[#6B1228] opacity-95 drop-shadow-[0_0_22px_rgba(225,29,72,0.7)]"
                        style={{ animation: 'g3-gear-spin 3.6s linear infinite' }}
                      >
                        <path
                          fill="currentColor"
                          d="M44 6h12l3 11a34 34 0 0 1 8 3l9-6 9 9-6 9a34 34 0 0 1 3 8l11 3v12l-11 3a34 34 0 0 1-3 8l6 9-9 9-9-6a34 34 0 0 1-8 3l-3 11H44l-3-11a34 34 0 0 1-8-3l-9 6-9-9 6-9a34 34 0 0 1-3-8L7 56V44l11-3a34 34 0 0 1 3-8l-6-9 9-9 9 6a34 34 0 0 1 8-3l3-11Zm6 26a18 18 0 1 0 0 36 18 18 0 0 0 0-36Z"
                        />
                      </svg>
                      <svg
                        viewBox="0 0 100 100"
                        className="absolute -right-2 bottom-0 w-20 h-20 xl:w-28 xl:h-28 text-[#4C1D95] opacity-95 drop-shadow-[0_0_20px_rgba(192,132,252,0.65)]"
                        style={{ animation: 'g3-gear-spin-rev 2.8s linear infinite' }}
                      >
                        <path
                          fill="currentColor"
                          d="M44 6h12l3 11a34 34 0 0 1 8 3l9-6 9 9-6 9a34 34 0 0 1 3 8l11 3v12l-11 3a34 34 0 0 1-3 8l6 9-9 9-9-6a34 34 0 0 1-8 3l-3 11H44l-3-11a34 34 0 0 1-8-3l-9 6-9-9 6-9a34 34 0 0 1-3-8L7 56V44l11-3a34 34 0 0 1 3-8l-6-9 9-9 9 6a34 34 0 0 1 8-3l3-11Zm6 26a18 18 0 1 0 0 36 18 18 0 0 0 0-36Z"
                        />
                      </svg>
                      <span
                        className="relative z-10 font-black tabular-nums leading-none text-[#FF4D6D] animate-pulse"
                        style={{
                          fontSize: 'clamp(5rem, 9.5vw, 10.5rem)',
                          textShadow:
                            '0 0 34px rgba(225,29,72,0.95), 0 0 18px rgba(192,132,252,0.85), 0 4px 14px rgba(0,0,0,0.98)',
                        }}
                      >
                        ??
                      </span>
                    </div>
                    <div
                      className="mt-1 text-xs xl:text-sm font-black tracking-wider text-[#F43F5E] uppercase whitespace-nowrap"
                      style={{ textShadow: '0 0 14px rgba(244,63,94,0.9), 0 2px 6px rgba(0,0,0,0.98)' }}
                    >
                      มืดแล้ว~
                    </div>
                  </div>
                ) : (
                  <div
                    aria-label={`เหลือเวลา ${activeTimerSec} วินาที`}
                    className={`font-black tabular-nums leading-none text-right ${
                      lightSnapFlash ? 'g3-timer-snap ' : ''
                    }${isUrgent ? 'text-[#FF4D6D] animate-pulse' : 'text-[#F6C76A]'}`}
                    style={{
                      fontSize: 'clamp(4.5rem, 8.5vw, 9.5rem)',
                      textShadow: isUrgent
                        ? '0 0 32px rgba(239,68,68,0.9), 0 4px 14px rgba(0,0,0,0.95)'
                        : '0 0 28px rgba(246,199,106,0.65), 0 4px 14px rgba(0,0,0,0.95)',
                    }}
                  >
                    {activeTimerSec}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Saboteur Enlarged Mascot Pop-up during 12s Clock Blackout */}
        {isBlackout && tf.lastBlackoutTeamId && (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center">
            <div className="g3-pop-out flex items-center gap-3 px-6 py-2">
              <img
                src={
                  tf.lastBlackoutTeamId === 'KRAMPUS'
                    ? KRAMPUS_SPRITES.lantern
                    : getTeamCharSrc(teams[tf.lastBlackoutTeamId], tf.lastBlackoutTeamId)
                }
                alt={
                  tf.lastBlackoutTeamId === 'KRAMPUS'
                    ? 'ครามปุส'
                    : getDisplayTeamLabel(teams[tf.lastBlackoutTeamId], tf.lastBlackoutTeamId)
                }
                className="h-24 xl:h-32 w-auto object-contain drop-shadow-[0_0_28px_rgba(244,63,94,0.9)]"
              />
              <div
                className="text-2xl xl:text-4xl font-black text-[#FDA4AF]"
                style={{ textShadow: '0 0 20px rgba(225,29,72,0.95), 0 4px 12px rgba(0,0,0,0.98)' }}
              >
                😈{' '}
                {tf.lastBlackoutTeamId === 'KRAMPUS'
                  ? 'ไม่มีใครดับไฟ งั้นข้าดับเอง~'
                  : `${getDisplayTeamLabel(teams[tf.lastBlackoutTeamId], tf.lastBlackoutTeamId)} ดับไฟนาฬิกา!`}
              </div>
            </div>
          </div>
        )}

        {/* CENTER STAGE CONTENT BY PHASE */}
        {isRoleAnnounce ? (
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-8 px-6 text-center">
            <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-3 gap-8 items-end justify-items-center">
              {/* Sorting Team */}
              <div className="flex flex-col items-center gap-3">
                <span className="px-4 py-1.5 rounded-full bg-sky-500/20 border border-sky-400/70 text-sky-200 font-black text-lg md:text-xl">
                  🧩 ทีมเรียง
                </span>
                <img
                  src={getTeamCharSrc(sortingTeam, sortingTeamId)}
                  alt={getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                  className="mn-bob h-44 md:h-56 w-auto object-contain drop-shadow-[0_0_28px_rgba(56,189,248,0.65)]"
                />
                <div className="text-3xl md:text-4xl font-black text-[#FFF6EA]">
                  {getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                </div>
                <div className="text-sm md:text-base font-bold text-[#E6D8C6]/85">
                  เลือกของขวัญ แล้วไปเรียงหน้าเวที
                </div>
              </div>

              {/* Holding Team */}
              <div className="flex flex-col items-center gap-3">
                <span className="px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/70 text-amber-200 font-black text-lg md:text-xl">
                  🃏 ทีมถือคำตอบ
                </span>
                <img
                  src={getTeamCharSrc(holdingTeam, holdingTeamId)}
                  alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                  className="mn-bob h-44 md:h-56 w-auto object-contain drop-shadow-[0_0_28px_rgba(246,199,106,0.7)]"
                />
                <div className="text-3xl md:text-4xl font-black text-[#F6C76A]">
                  {getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                </div>
                <div className="text-sm md:text-base font-bold text-[#E6D8C6]/85">
                  ข้าให้ดูคำตอบแค่ 60 วิ
                </div>
              </div>

              {/* Saboteur Teams */}
              <div className="flex flex-col items-center gap-3">
                <span className="px-4 py-1.5 rounded-full bg-rose-500/20 border border-rose-400/70 text-rose-200 font-black text-lg md:text-xl">
                  😈 ทีมแกล้ง
                </span>
                <div className="flex items-end justify-center gap-4">
                  {spectatorTeamIds.map((tid) => (
                    <div key={tid} className="flex flex-col items-center gap-1.5">
                      <img
                        src={getTeamCharSrc(teams[tid], tid)}
                        alt={getDisplayTeamLabel(teams[tid], tid)}
                        className="mn-bob h-36 md:h-48 w-auto object-contain drop-shadow-[0_0_24px_rgba(244,63,94,0.6)]"
                      />
                      <span className="text-xl md:text-2xl font-black text-rose-200">
                        {getDisplayTeamLabel(teams[tid], tid)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="text-sm md:text-base font-bold text-[#E6D8C6]/85">
                  ดับไฟแกล้ง แล้วแอบเรียงชิง 400 ฿
                </div>
              </div>
            </div>
          </section>
        ) : tf.phase === 'TOPIC_SELECT' ? (
          /* 2x3 BLIND MYSTERY GIFT BOXES (กล่องที่ 1 - กล่องที่ 6) */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 max-w-5xl w-full mx-auto">
            <div className="flex items-center gap-3">
              <img
                src={getTeamCharSrc(sortingTeam, sortingTeamId)}
                alt={getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                className="mn-bob h-16 w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
              />
              <div
                className="text-xl md:text-3xl font-black text-[#F6C76A]"
                style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}
              >
                🎁 {getDisplayTeamLabel(sortingTeam, sortingTeamId)} จะเลือกกล่องไหนนะ...
              </div>
            </div>

            <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {datasets.slice(0, 6).map((ds, dIdx) => {
                const used = tf.usedDatasetIds.includes(ds.id);
                const [bg, ribbon] = GIFT_PALETTES[dIdx % 3];
                return (
                  <div
                    key={ds.id}
                    className={`w-full px-6 py-3 rounded-2xl flex items-center justify-between gap-4 transition ${
                      used
                        ? 'bg-[#120D0D]/55 text-[#9485A8] opacity-40'
                        : 'bg-[#25161B]/82 text-[#FFF6EA] shadow-[0_8px_24px_rgba(0,0,0,0.65)]'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      {/* Mini Wrapped Gift Box Icon */}
                      <div
                        className="relative w-11 h-10 rounded-lg shrink-0 flex items-center justify-center shadow-md"
                        style={{ background: used ? '#33293A' : bg }}
                      >
                        <div
                          className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-2.5"
                          style={{ background: used ? '#52475C' : ribbon }}
                        />
                        <div
                          className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2"
                          style={{ background: used ? '#52475C' : ribbon }}
                        />
                        <span className="relative z-10 w-6 h-6 rounded-full bg-[#FFF6EA] text-[#1A0F0A] font-black text-xs flex items-center justify-center shadow">
                          {dIdx + 1}
                        </span>
                      </div>
                      <div>
                        <div className="text-lg md:text-2xl font-black">
                          กล่องที่ {dIdx + 1}
                        </div>
                        <div className="text-xs md:text-sm font-bold text-[#F6C76A]/85">
                          {used ? 'กล่องนี้ว่างแล้ว' : 'ข้างในมีอะไร ข้าไม่บอก~'}
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-black text-[#F6C76A] shrink-0">
                      {used ? 'เปิดแล้ว' : '❓'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : tf.phase === 'TOPIC_REVEAL' ? (
          /* CENTER-STAGE SHAKING & POPPING GIFT BOX CATEGORY REVEAL */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-5 text-center px-6">
            {(() => {
              const boxNum = tf.categoryBoxIndex || 1;
              const [bg, ribbon] = GIFT_PALETTES[(boxNum - 1) % 3];
              return (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-6">
                    <div className="g3-box-shake relative w-36 h-32 md:w-44 md:h-36 rounded-2xl shadow-[0_18px_40px_rgba(246,199,106,0.45)]" style={{ background: bg }}>
                      <div
                        className="absolute -left-2 -right-2 -top-4 h-7 rounded-xl shadow-md"
                        style={{
                          background: bg,
                          transform: 'translateY(-18px) rotate(-12deg)',
                        }}
                      />
                      <div
                        className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-5"
                        style={{ background: ribbon }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="w-14 h-14 rounded-full bg-[#FFF6EA] text-[#1A0F0A] font-black text-2xl flex items-center justify-center shadow-lg">
                          {boxNum}
                        </span>
                      </div>
                    </div>
                    {activeDs?.imageUrl && (
                      <img
                        src={activeDs.imageUrl}
                        alt={activeDs.title}
                        className="max-h-56 w-auto rounded-2xl object-contain border-2 border-[#F6C76A]/65 shadow-[0_18px_40px_rgba(0,0,0,0.85)]"
                      />
                    )}
                  </div>
                  <div className="g3-pop-out space-y-2 max-w-4xl">
                    {tf.topicTimeoutMessage && (
                      <div className="inline-block px-4 py-1 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-200 font-bold text-sm">
                        {tf.topicTimeoutMessage}
                      </div>
                    )}
                    <div className="text-sm md:text-lg font-black text-[#F6C76A] tracking-widest uppercase">
                      กล่องที่ {boxNum} มีอะไรอยู่นะ?
                    </div>
                    <div
                      className="text-3xl md:text-5xl font-black text-[#FFF6EA] leading-tight"
                      style={{
                        fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                        textShadow: '0 4px 16px rgba(0,0,0,0.95)',
                        textWrap: 'balance',
                      }}
                    >
                      {activeDs?.title}
                    </div>
                    <div className="text-xl md:text-3xl font-black text-[#F6C76A]">
                      {formatToyFactoryDirection(activeDs?.direction, unitLabel)}
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
        ) : tf.phase === 'PREP_10S' ? (
          /* 60s MEMORIZATION STAGE (HEADER CATEGORY & DIRECTION REMAIN 100% VISIBLE ABOVE) */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 text-center px-6">
            {activeDs?.imageUrl && (
              <img
                src={activeDs.imageUrl}
                alt={activeDs.title}
                className="max-h-40 w-auto rounded-2xl object-contain shadow-[0_14px_32px_rgba(0,0,0,0.85)]"
              />
            )}
            <img
              src={getTeamCharSrc(holdingTeam, holdingTeamId)}
              alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
              className="mn-bob h-36 md:h-44 w-auto object-contain drop-shadow-[0_0_24px_rgba(246,199,106,0.75)]"
            />
            <div
              className="text-3xl md:text-5xl font-black text-[#F6C76A]"
              style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
            >
              🃏 {getDisplayTeamLabel(holdingTeam, holdingTeamId)}{' '}
              {isTimerCurrentlyRunning ? 'กำลังจำอยู่ อย่ากวนนะ~' : 'เตรียมจำให้ดี~'}
            </div>
            <div className="text-lg md:text-2xl font-bold text-[#F3E8D2]">
              คำตอบอยู่ในมือถือ หมดเวลาเมื่อไหร่ ข้าเก็บคืนทันที!
            </div>
          </section>
        ) : isRoundSummary ? (
          /* DEDICATED BOXLESS ROUND-END SCORE SUMMARY SCREEN (NO CUMULATIVE WALLETS) */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-6 px-6 text-center">
            <div
              className="space-y-1.5"
              style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
            >
              <div className="text-sm xl:text-lg font-black text-[#F6C76A] tracking-widest uppercase">
                เลิกกะ ข้าขอตรวจของ
              </div>
              <div
                className={`text-3xl md:text-5xl font-black ${
                  score.isPerfect ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                }`}
                style={{ fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif" }}
              >
                {score.isPerfect
                  ? 'ถูกหมดเลยรึ... ชิ!'
                  : `ถูก ${score.correctCount} จาก ${slotCount} ช่อง`}
              </div>
            </div>

            {/* 2-Mascot Side-by-Side Spotlight (No SaaS Cards) */}
            <div
              className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-8 items-center justify-items-center"
              style={{ textShadow: '0 4px 14px rgba(0,0,0,0.98)' }}
            >
              {/* Left: Sorting Team */}
              <div className="flex flex-col items-center gap-2">
                <div className="text-sm xl:text-base font-black text-sky-300">
                  🧩 ทีมเรียง — {getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                </div>
                <img
                  src={getTeamCharSrc(sortingTeam, sortingTeamId)}
                  alt={getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                  className={`h-36 md:h-44 w-auto object-contain ${
                    score.sortingReward > 0
                      ? 'mn-bob drop-shadow-[0_0_26px_rgba(110,231,183,0.85)]'
                      : 'g3-crimson-shake drop-shadow-[0_0_24px_rgba(239,68,68,0.8)]'
                  }`}
                />
                <div
                  className={`text-4xl md:text-6xl font-black tabular-nums ${
                    score.sortingReward > 0 ? 'text-[#6EE7B7]' : 'text-[#FF6B7B]'
                  }`}
                >
                  {score.sortingReward > 0 ? '+' : ''}{score.sortingReward} ฿
                </div>
                {score.wrongCount > 0 && sortingTeam?.elf === 'OMSIN' && (
                  <div className="text-lg md:text-2xl font-black text-[#F6C76A]">
                    🧝 เอลฟ์ออมสินต่อราคาให้ ผิดช่องละ 25 ฿
                  </div>
                )}
              </div>

              {/* Right: Answer Holder Team */}
              <div className="relative flex flex-col items-center gap-2">
                <div className="text-sm xl:text-base font-black text-amber-300">
                  🃏 ทีมถือคำตอบ — {getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                </div>
                <div className="relative flex items-end justify-center">
                  <img
                    src={getTeamCharSrc(holdingTeam, holdingTeamId)}
                    alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                    className={`h-36 md:h-44 w-auto object-contain ${
                      score.holdingReward > 0
                        ? 'mn-bob drop-shadow-[0_0_26px_rgba(246,199,106,0.85)]'
                        : 'drop-shadow-[0_0_28px_rgba(168,85,247,0.85)]'
                    }`}
                  />
                  {score.isHoldingCursed && (
                    <img
                      src={KRAMPUS_SPRITES.gavel}
                      alt="ครามปุส"
                      className="h-24 md:h-28 w-auto object-contain -ml-4 drop-shadow-[0_8px_18px_rgba(0,0,0,0.95)]"
                    />
                  )}
                </div>
                <div
                  className={`text-2xl md:text-4xl font-black ${
                    score.isHoldingCursed ? 'text-[#E879F9]' : 'text-[#F6C76A]'
                  }`}
                >
                  {score.holdingReward > 0
                    ? `+${score.holdingReward} ฿`
                    : score.isHoldingCursed
                    ? '💀 โดนข้าสาป! ห้องสุดท้ายเหลือ 2 ❤️'
                    : score.isCurseBlocked
                    ? '🧝 เอลฟ์โต้รับคำสาปแทน!'
                    : 'รอดคำสาปไปได้นะ~'}
                </div>
              </div>
            </div>

            <div
              className="text-base md:text-xl font-black text-rose-300"
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}
            >
              😈 ทีมแกล้งแอบเรียง:{' '}
              {spectatorTeamIds
                .map((tid) => {
                  const label = getDisplayTeamLabel(teams[tid], tid);
                  const sub = tf.saboteurSubmissions?.[tid];
                  if (!sub) return `${label} ไม่ได้ส่ง`;
                  const reward = sub.rewardCoins ?? 0;
                  return `${label} ถูก ${sub.correctCount ?? 0} ช่อง ${reward > 0 ? `ได้ ${reward} ฿` : 'อดเงิน~'}`;
                })
                .join(' · ')}
            </div>
          </section>
        ) : (
          /* 2-TIER CONVEYOR BELT WITH 12 WRAPPED GIFT BOXES (1-6 TOP BELT, 7-12 BOTTOM BELT) */
          <section className="flex-1 min-h-0 flex items-center justify-center gap-5 w-full">
            {/* Optional Question Illustrative Image Alongside Conveyor Stage */}
            {activeDs?.imageUrl && (
              <div className="hidden xl:flex flex-col items-center justify-center shrink-0 max-w-[260px]">
                <img
                  src={activeDs.imageUrl}
                  alt={activeDs.title}
                  className="max-h-[420px] w-auto rounded-2xl object-contain border border-[#F6C76A]/50 shadow-[0_14px_32px_rgba(0,0,0,0.85)]"
                />
              </div>
            )}

            <div className="flex-1 min-w-0 flex flex-col justify-center gap-4 xl:gap-5">
              {rows.map((row, ri) => (
                <div key={ri} className="flex flex-col">
                  <div
                    className="grid gap-3 xl:gap-5 px-3 items-end"
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                  >
                    {row.map((b, bi) => {
                      const n = ri * half + bi + 1;
                      const [bg, ribbon] = GIFT_PALETTES[(n - 1) % 3];
                      const glow =
                        b.verdict === 'CORRECT'
                          ? 'drop-shadow(0 0 18px rgba(16,185,129,0.9))'
                          : b.verdict === 'WRONG'
                          ? 'drop-shadow(0 0 18px rgba(239,68,68,0.9))'
                          : b.spotlight
                          ? 'drop-shadow(0 0 22px rgba(246,199,106,0.95))'
                          : 'none';

                      return (
                        <div
                          key={b.key}
                          className={b.open ? '' : 'mn-gift'}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            animationDelay: `${-(n * 0.37).toFixed(2)}s`,
                          }}
                        >
                          {/* Full-Column Centered Label Zone Lifted Cleanly Above Gift Box Lid (Zero Truncation) */}
                          <div
                            key={`${b.key}-${b.open ? 'open' : 'closed'}`}
                            className={`relative z-20 w-full h-[126px] mb-3 pb-3 px-1 flex flex-col justify-end items-center text-center leading-snug ${
                              b.open ? 'g3-pop-out' : ''
                            }`}
                            style={{ textShadow: '0 3px 10px rgba(0,0,0,0.98)' }}
                          >
                            {/* Dedicated Top Badge Slot (Never collides with item title!) */}
                            <div className="h-[24px] mb-1 flex items-center justify-center shrink-0">
                              {b.open && b.mystery && (
                                <span className="px-2 py-0.5 rounded-full bg-[#581C87] border border-fuchsia-300/60 text-[#FDE68A] text-[11px] font-black whitespace-nowrap shadow">
                                  ตัวป่วน
                                </span>
                              )}
                            </div>

                            <span
                              className="font-extrabold text-[#FFFFFF] leading-snug w-full text-[19px] xl:text-[21px] break-words"
                              style={{ textWrap: 'balance' }}
                            >
                              {b.label}
                            </span>
                            <span
                              className={`text-[17px] xl:text-[18px] font-bold tabular-nums mt-0.5 ${
                                b.verdict === 'CORRECT'
                                  ? 'text-[#6EE7B7]'
                                  : b.verdict === 'WRONG'
                                  ? 'text-[#FCA5A5]'
                                  : b.open
                                  ? 'text-[#F6C76A]'
                                  : 'text-[#F6C76A]/85'
                              }`}
                            >
                              {b.valueText}
                            </span>
                          </div>

                          {/* Festive Wrapped Christmas Gift Box */}
                          <div
                            className="relative z-10"
                            style={{
                              width: 'clamp(96px, 8.8vw, 150px)',
                              height: 'clamp(74px, 7.0vw, 104px)',
                              borderRadius: 12,
                              background: bg,
                              boxShadow:
                                'inset 0 -10px 0 rgba(0,0,0,0.22), 0 10px 18px rgba(0,0,0,0.55)',
                              filter: glow,
                              opacity: b.verdict === 'WRONG' ? 0.9 : 1,
                            }}
                          >
                            {/* Gift Lid (Swings Behind Text at z-0, Never Touching Text Above) */}
                            <div
                              style={{
                                position: 'absolute',
                                zIndex: 0,
                                left: -6,
                                right: -6,
                                top: -10,
                                height: 20,
                                borderRadius: 8,
                                background: bg,
                                boxShadow: 'inset 0 -5px 0 rgba(0,0,0,0.2)',
                                transform: b.open ? 'translateY(-14px) rotate(-10deg)' : 'none',
                                transition: 'transform 500ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                              }}
                            />
                            {/* Vertical Ribbon */}
                            <div
                              style={{
                                position: 'absolute',
                                zIndex: 1,
                                top: -10,
                                bottom: 0,
                                left: '50%',
                                width: 18,
                                marginLeft: -9,
                                background: ribbon,
                              }}
                            />
                            {/* Center Medallion: ALWAYS Preserves #1–#12 Rank Numeral */}
                            <div
                              style={{
                                position: 'absolute',
                                zIndex: 2,
                                left: '50%',
                                top: '50%',
                                width: 46,
                                height: 46,
                                margin: '-23px 0 0 -23px',
                                borderRadius: 999,
                                background: '#FFF6EA',
                                color: '#1A0F0A',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
                              }}
                            >
                              <span className="text-lg xl:text-xl font-black tabular-nums">
                                #{n}
                              </span>
                            </div>

                            {/* Reveal Verdict Ribbon Along Bottom Edge (Never Replaces #N) */}
                            {b.verdict && (
                              <div
                                className={`absolute z-10 -bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[11px] font-black whitespace-nowrap shadow ${
                                  b.verdict === 'CORRECT'
                                    ? 'bg-emerald-500 text-black'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                {b.verdict === 'CORRECT' ? '✓ ถูก' : `✗ -${GAME3_PENALTY_PER_WRONG_SLOT} ฿`}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Wooden & Iron Conveyor Belt */}
                  <div
                    className="mn-belt mt-2 h-6 xl:h-7 w-full rounded-full"
                    style={{
                      background:
                        'repeating-linear-gradient(90deg, #4A3228 0 28px, #2E1E1A 28px 56px)',
                      boxShadow:
                        'inset 0 0 0 2px rgba(246,199,106,0.35), 0 10px 18px rgba(0,0,0,0.6)',
                      animationPlayState: isReveal || isBlackout ? 'paused' : 'running',
                    }}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* BOTTOM-LEFT FLOATING RULE SUMMARY + REVEAL OUTCOME LINE (NO -10s, NO SHUFFLE) */}
        <footer
          className="flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
        >
          {isReveal && allJudged ? (
            <div
              className={`text-lg md:text-2xl font-black ${
                score.isPerfect ? 'text-[#6EE7B7]' : 'text-[#FF9A9A]'
              }`}
            >
              {score.isPerfect
                ? `ถูกหมดเลยรึ... ${getDisplayTeamLabel(sortingTeam, sortingTeamId)} เอาไป ${score.sortingReward} ฿ · ${getDisplayTeamLabel(holdingTeam, holdingTeamId)} เอาไป ${score.holdingReward} ฿`
                : `ผิด ${score.wrongCount} ช่อง · ${getDisplayTeamLabel(sortingTeam, sortingTeamId)} เอาไป ${score.sortingReward} ฿${score.holdingReward > 0 ? ` · ${getDisplayTeamLabel(holdingTeam, holdingTeamId)} เอาไป ${score.holdingReward} ฿` : ''}${score.isHoldingCursed ? ` · ผิดเกิน 3 ช่อง ข้าสาป ${getDisplayTeamLabel(holdingTeam, holdingTeamId)}!` : ''}`}
            </div>
          ) : (
            <div className="text-sm md:text-lg font-bold text-[#F3E8D2]">
              ข้ามีให้ 600 ฿ ผิดช่องหนึ่งข้าหัก 50 ฿ · ไม่ผิดเลย ข้าแถมอีก 200 ฿ · ผิดเกิน 3 ช่อง ข้าสาปทีมถือคำตอบ!
            </div>
          )}
        </footer>
      </div>

      {/* Admin-Controlled Full-Screen Zoom Overlay for Optional Category Image */}
      {tf.imageZoomOpen && activeDs?.imageUrl && (
        <div
          aria-label="ภาพประกอบขนาดใหญ่"
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-6 gap-3"
        >
          <div className="text-xl md:text-2xl font-black text-[#F6C76A] text-center">
            {activeDs.title}
          </div>
          <img
            src={activeDs.imageUrl}
            alt={activeDs.title}
            className="max-h-[82vh] max-w-[90vw] w-auto object-contain rounded-2xl border-2 border-[#F6C76A]/70 shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
