import { getRoom1Label } from '../logic/stageNames';
import React, { useEffect, useRef, useState } from 'react';
import { Game1TurnOrderStrip } from './Game1TurnOrderStrip';
import { DoorChoice, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { Game1BottomMascotHud, Game1SummaryStage } from './Game1TeamStageHud';
import { soundFX } from '../utils/sound';
import '../styles/manorElements.css';

interface Game13AmphitheaterDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  getAuthoritativeNow: () => number;
}

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function formatPureSeconds(sec: number): string {
  return String(Math.max(0, Math.floor(sec)));
}

/**
 * Enlarged 1:1 square App Logo or Bespoke Styled Monogram Crest
 * so all 12 doors look bold and balanced both when closed and when revealed.
 */
const ChoiceEmblem: React.FC<{ choice: DoorChoice; compact?: boolean }> = ({
  choice,
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const squareSizeStyle: React.CSSProperties = compact
    ? {
        width: 'clamp(40px, 3vw, 56px)',
        height: 'clamp(40px, 3vw, 56px)',
      }
    : {
        width: 'clamp(60px, 4.4vw, 96px)',
        height: 'clamp(60px, 4.4vw, 96px)',
      };

  if (choice.logoUrl && !imgFailed) {
    return (
      <div
        className={`aspect-square ${
          compact ? 'rounded-xl p-1' : 'rounded-2xl p-2'
        } bg-[#FFF6EA]/95 shadow-[0_8px_20px_rgba(0,0,0,0.7)] ring-2 ring-[#C89D54] flex items-center justify-center shrink-0`}
        style={squareSizeStyle}
      >
        <img
          src={choice.logoUrl}
          alt={choice.label}
          onError={() => setImgFailed(true)}
          className="w-full h-full aspect-square object-contain"
        />
      </div>
    );
  }

  const lower = choice.label.toLowerCase();
  let mono = choice.label.trim().slice(0, 2).toUpperCase();
  let bgGrad = 'linear-gradient(135deg, #4A0E17 0%, #2B0810 100%)';
  let textColor = '#F6C76A';

  if (lower.includes('mycourseville') || lower.includes('courseville')) {
    mono = 'mCV';
    bgGrad = 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 55%, #0F172A 100%)';
    textColor = '#93C5FD';
  } else if (lower.includes('cunex') || lower.includes('cu nex')) {
    mono = 'CU';
    bgGrad = 'linear-gradient(135deg, #DB2777 0%, #9D174D 55%, #500724 100%)';
    textColor = '#FBCFE8';
  } else if (lower.includes('line')) {
    mono = 'LINE';
    bgGrad = 'linear-gradient(135deg, #16A34A 0%, #14532D 100%)';
    textColor = '#DCFCE7';
  } else if (lower.includes('youtube')) {
    mono = 'YT';
    bgGrad = 'linear-gradient(135deg, #DC2626 0%, #7F1D1D 100%)';
    textColor = '#FEE2E2';
  } else if (lower.includes('tiktok')) {
    mono = 'TT';
    bgGrad = 'linear-gradient(135deg, #18181B 0%, #3F3F46 100%)';
    textColor = '#67E8F9';
  } else if (lower.includes('ig') || lower.includes('instagram')) {
    mono = 'IG';
    bgGrad = 'linear-gradient(135deg, #C026D3 0%, #EA580C 100%)';
    textColor = '#FFF7ED';
  } else if (lower.includes('facebook')) {
    mono = 'FB';
    bgGrad = 'linear-gradient(135deg, #2563EB 0%, #1E3A8A 100%)';
    textColor = '#DBEAFE';
  } else if (lower.includes('chatgpt') || lower.includes('gpt')) {
    mono = 'GPT';
    bgGrad = 'linear-gradient(135deg, #0D9488 0%, #134E4A 100%)';
    textColor = '#CCFBF1';
  } else if (lower.includes('ธนาคาร') || lower.includes('bank') || lower.includes('สแกนจ่าย')) {
    mono = '🏦';
    bgGrad = 'linear-gradient(135deg, #059669 0%, #065F46 55%, #022C22 100%)';
    textColor = '#FEF3C7';
  }

  return (
    <div
      className={`aspect-square ${
        compact ? 'rounded-xl' : 'rounded-2xl'
      } ring-2 ring-[#C89D54] shadow-[0_8px_20px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.25)] flex items-center justify-center shrink-0`}
      style={{ ...squareSizeStyle, background: bgGrad }}
    >
      <span
        className="font-black tracking-tight leading-none"
        style={{
          color: textColor,
          fontSize: compact
            ? mono === '🏦'
              ? '1.5rem'
              : mono.length >= 4
              ? '0.7rem'
              : '0.9rem'
            : mono === '🏦'
            ? 'clamp(1.8rem, 2.8vw, 3rem)'
            : mono.length >= 4
            ? '1rem'
            : mono.length === 3
            ? '1.25rem'
            : '1.5rem',
          fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
          textShadow: '0 2px 6px rgba(0,0,0,0.65)',
        }}
      >
        {mono}
      </span>
    </div>
  );
};

export const Game13AmphitheaterDisplay: React.FC<Game13AmphitheaterDisplayProps> = ({
  round,
  teams,
  getAuthoritativeNow,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const timeUpKeyRef = useRef<string | null>(null);

  const isRevealed = round.status === 'REVEALED';
  const isActive = round.status === 'ACTIVE';
  const isQuestionRevealed = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const count = Math.max(2, round.choiceCount || 12);
  const activeChoices = round.choices.slice(0, count);
  const half = Math.ceil(activeChoices.length / 2);
  const row1 = activeChoices.slice(0, half);
  const row2 = activeChoices.slice(half);

  // Real-time authoritative countdown driven by timerEndAt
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

  // Dedicated End-of-Game 1 4-Mascot Summary Stage
  if (round.pollMineTurnPhase === 'GAME1_SUMMARY') {
    return <Game1SummaryStage round={round} teams={teams} />;
  }

  const isUrgent = isActive && secondsLeft > 0 && secondsLeft <= 10;
  const expectedRank = round.pollMineExpectedRank ?? 12;
  const q3Order = round.snakeDraftOrder || TEAM_ORDER;
  const q3Idx = round.snakeDraftIndex ?? 0;
  const activeQ3TeamId = isActive && q3Order.length > 0 ? q3Order[q3Idx % q3Order.length] : null;
  const lastFeedback = round.pollMineLastFeedback;

  const renderDoor = (choice: DoorChoice, idx: number) => {
    const rank = choice.rank ?? 0;
    const doorRevealed = isRevealed || Boolean(choice.isOpened);
    const isRank1 = doorRevealed && rank === 1;
    const isExactOpened = Boolean(choice.isOpened);
    const openerId = choice.openedByTeamId;
    const swingAngleDeg = !doorRevealed ? 0 : -105;

    return (
      <div
        key={choice.key}
        className="relative w-full h-full min-w-0 flex flex-col items-center justify-end"
        style={{ perspective: '1100px' }}
      >
        {/* Outer Arched Stone/Wood Doorway Frame */}
        <div
          className="relative w-full h-full flex flex-col p-[5px] pb-0 transition-shadow duration-500"
          style={{
            borderRadius: '44% 44% 8px 8px / 26% 26% 8px 8px',
            background: isRank1
              ? 'linear-gradient(180deg, #9A6B1E 0%, #4A2E10 100%)'
              : isExactOpened
              ? 'linear-gradient(180deg, #1E6E4E 0%, #103828 100%)'
              : 'linear-gradient(180deg, #43281A 0%, #25150E 100%)',
            boxShadow: isRank1
              ? '0 0 36px rgba(246,199,106,0.85), 0 12px 24px rgba(0,0,0,0.9)'
              : isExactOpened
              ? '0 0 24px rgba(110,231,183,0.45), 0 12px 24px rgba(0,0,0,0.85)'
              : '0 10px 20px rgba(0,0,0,0.85)',
            border: isRank1
              ? '2px solid #FFE28A'
              : isExactOpened
              ? '2px solid #6EE7B7'
              : '1.5px solid rgba(200,157,84,0.45)',
          }}
        >
          {/* INTERIOR DOORWAY RECESS — Mounted ONLY when doorRevealed */}
          <div
            className="relative w-full h-full overflow-hidden flex flex-col items-center justify-between pt-2.5 pb-2 px-2"
            style={{
              borderRadius: '42% 42% 4px 4px / 24% 24% 4px 4px',
              background: isRank1
                ? 'radial-gradient(ellipse 85% 80% at 50% 42%, rgba(255,224,130,0.42) 0%, rgba(168,118,36,0.24) 50%, #18100A 100%)'
                : isExactOpened
                ? 'radial-gradient(ellipse 85% 80% at 50% 45%, rgba(16,185,129,0.26) 0%, rgba(6,78,59,0.18) 52%, #0F1412 100%)'
                : 'radial-gradient(ellipse 80% 70% at 50% 50%, rgba(36,24,30,0.92) 0%, #10090C 100%)',
            }}
          >
            {doorRevealed && (
              <>
                {/* MASSIVE #rank Numeral */}
                <div
                  className={`relative z-10 font-mono font-black leading-none tracking-tight whitespace-nowrap ${
                    isRank1
                      ? 'text-3xl xl:text-5xl text-[#FFE28A]'
                      : isExactOpened
                      ? 'text-3xl xl:text-4xl text-[#6EE7B7]'
                      : 'text-2xl xl:text-4xl text-[#F6C76A]'
                  }`}
                  style={{ textShadow: '0 4px 14px rgba(0,0,0,0.9)' }}
                >
                  {`${isRank1 ? '👑 ' : ''}ที่ ${rank || '-'}`}
                </div>

                {/* KEEP App Logo & Label Visible on Opened Door! */}
                <div className="relative z-10 flex flex-col items-center gap-1 min-h-0">
                  <ChoiceEmblem choice={choice} compact />
                  <div className="text-[11px] xl:text-xs font-extrabold text-[#FFF6EA] text-center leading-tight line-clamp-1 px-1">
                    {choice.label}
                  </div>
                </div>

                {/* Full-Body Standing Team Mascot Inside Opened Doorway */}
                {openerId ? (
                  <div className="relative z-10 mt-auto flex flex-col items-center justify-end gap-0.5 shrink-0">
                    <img
                      src={getTeamCharSrc(teams[openerId], openerId)}
                      alt={getDisplayTeamLabel(teams[openerId], openerId)}
                      className="h-12 xl:h-16 w-auto object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                    />
                    <span
                      className="px-2 py-0.5 rounded-full font-black text-[10px] xl:text-[11px] text-[#FFF6EA] whitespace-nowrap shadow"
                      style={{
                        backgroundColor:
                          teams[openerId]?.color ||
                          (['#EF4444', '#10B981', '#EAB308', '#38BDF8'][
                            (Number(openerId.replace('team', '')) - 1) % 4
                          ] ?? '#3B2430'),
                      }}
                    >
                      Team {teams[openerId]?.number ?? openerId.replace('team', '')}
                    </span>
                  </div>
                ) : (
                  <span className="relative z-10 mt-auto text-[10px] font-bold text-[#CDBFB0]/60 whitespace-nowrap">
                    ไม่มีใครกล้าเปิด
                  </span>
                )}
              </>
            )}

            {/* FRONT 3D GOTHIC ARCHED OAK DOOR LEAF — Full 100% Width & Height Coverage When Closed */}
            <div
              className="absolute inset-0 w-full h-full z-20 flex flex-col items-center justify-between px-2.5 pt-3 pb-2.5"
              style={{
                borderRadius: '42% 42% 4px 4px / 24% 24% 4px 4px',
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                transform: `rotateY(${swingAngleDeg}deg)`,
                opacity: doorRevealed ? 0 : 1,
                pointerEvents: doorRevealed ? 'none' : 'auto',
                transition:
                  'transform 850ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease 260ms',
                backfaceVisibility: 'hidden',
                background:
                  'repeating-linear-gradient(90deg, #6B3A22 0px, #6B3A22 28px, #582E1A 28px, #582E1A 31px)',
                boxShadow:
                  'inset 0 0 0 3px rgba(24,12,8,0.45), inset 0 12px 24px rgba(0,0,0,0.35), 4px 0 16px rgba(0,0,0,0.6)',
              }}
            >
              {/* Wrought-Iron Horizontal Door Straps */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-[24%] h-1.5 bg-[#1E1310]/85 shadow"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-[18%] h-1.5 bg-[#1E1310]/85 shadow"
              />
              {/* Antique Brass Door Handle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-[52%] w-3 h-3 rounded-full bg-gradient-to-br from-[#F6C76A] to-[#8C5E1F] ring-1 ring-[#2A180D] shadow"
              />

              {/* Pixel-Locked Uniform Logo + 2-Line App Name (NO door numbers/letters) */}
              {isQuestionRevealed ? (
                <div className="relative z-10 pt-8 xl:pt-10 flex flex-col items-center justify-start text-center w-full px-1 flex-1">
                  <div className="h-[72px] xl:h-[88px] flex items-center justify-center shrink-0">
                    <ChoiceEmblem choice={choice} />
                  </div>
                  <div
                    className="h-[48px] flex flex-col items-center justify-start pt-2 font-extrabold text-[#F3E8D2] leading-tight px-1 shrink-0"
                    style={{
                      fontSize: 'clamp(0.85rem, 1.08vw, 1.25rem)',
                      textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 14px rgba(24,12,8,0.9)',
                    }}
                  >
                    {choice.label.includes('แอปธนาคาร') && choice.label.includes('(') ? (
                      <>
                        <span className="block whitespace-nowrap">
                          {choice.label.slice(0, choice.label.indexOf('(')).trim()}
                        </span>
                        <span className="block text-[12px] xl:text-[13px] font-semibold text-[#E6D8C6]/85 whitespace-nowrap">
                          {choice.label.slice(choice.label.indexOf('(')).trim()}
                        </span>
                      </>
                    ) : (
                      <span className="line-clamp-2">{choice.label}</span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative z-10 flex-1" />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-20 w-screen h-screen overflow-hidden select-none bg-[#120D0D] text-[#F3E8D2]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Full-Bleed Candlelit Dark Gothic Hall Backdrop */}
      <img
        src={MANOR_ASSETS.backgrounds.game1Doors}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 78% 68% at 50% 48%, rgba(22,12,18,0.52) 0%, rgba(16,9,13,0.82) 72%, rgba(10,6,9,0.94) 100%)',
        }}
      />

      {/* MAIN 16:9 VIEWPORT-LOCKED STACK */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between px-[3vw] pt-[1.8vh] pb-[1.4vh] gap-2">
        {/* TOP BOXLESS HEADER + GIANT RINGLESS PURE-SECONDS TIMER */}
        <header className="flex items-start justify-between gap-4 shrink-0">
          <div
            className="flex flex-col gap-1 max-w-[82vw]"
            style={{ textShadow: '0 3px 10px rgba(0,0,0,0.95), 0 6px 24px rgba(0,0,0,0.95)' }}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="font-bold tracking-wide text-[#F6C76A]"
                style={{ fontSize: 'clamp(0.95rem, 1.4vw, 1.7rem)' }}
              >
                {getRoom1Label(3)}
              </span>
              {activeQ3TeamId && (
                <span className="px-3 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400 text-emerald-200 text-xs xl:text-sm font-black whitespace-nowrap">
                  🎯 ตาของ {getDisplayTeamLabel(teams[activeQ3TeamId], activeQ3TeamId)} · หาอันดับ {expectedRank}
                </span>
              )}
              {round.status === 'IDLE' && round.questionPreviewOpen && (
                <span className="text-xs xl:text-sm font-extrabold text-[#F6C76A]/90 whitespace-nowrap">
                  👁️ อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~
                </span>
              )}
              {isRevealed && Boolean(round.pollMineWinnerTeamIds?.length) && (
                <span className="px-3 py-0.5 rounded-full bg-[#F6C76A] text-[#120D0D] text-xs xl:text-sm font-black shadow whitespace-nowrap">
                  👑 {round.pollMineWinnerTeamIds!.length > 1 ? 'รอดจากโถงนี้ไปได้ด้วยกัน' : 'รอดจากโถงนี้ไปได้'}:{' '}
                      {round.pollMineWinnerTeamIds!
                        .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                        .join(' และ ')}
                </span>
              )}
            </div>

            {isQuestionRevealed && (
              <h1
                className="font-bold text-[#F3E8D2] leading-tight line-clamp-1"
                style={{
                  fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                  fontSize: 'clamp(1.3rem, 2.3vw, 2.8rem)',
                }}
              >
                {round.questionText || round.title}
              </h1>
            )}

            <Game1TurnOrderStrip round={round} teams={teams} size="lg" />

            <div className="flex flex-wrap items-center gap-3 text-xs xl:text-sm font-bold text-[#F6C76A]/95">
              <span>เปิดเรียงจากอันดับ 12 ห้ามข้าม · เปิดถูกได้ 100 ฿ เปิดผิดเสียไฟ 1 ดวง</span>
              {lastFeedback && (
                <span
                  className={`px-3 py-0.5 rounded-full text-xs font-black whitespace-nowrap ${
                    lastFeedback.isSafe
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400'
                      : 'bg-rose-950/90 text-rose-200 border border-rose-400'
                  }`}
                >
                  {getDisplayTeamLabel(teams[lastFeedback.teamId], lastFeedback.teamId)}: {lastFeedback.message}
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
              aria-label={`เหลือเวลา ${formatPureSeconds(secondsLeft)} วินาที`}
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
              {formatPureSeconds(secondsLeft)}
            </span>
          </div>
        </header>

        {/* 2-TIER 12-DOOR GALLERY (6 TOP + 6 BOTTOM) */}
        <section
          aria-label="ประตูวัดใจ 12 บาน"
          className="flex-1 min-h-0 w-full max-w-[96vw] mx-auto flex flex-col justify-center gap-2.5 xl:gap-3.5 py-0.5"
        >
          <div
            className="flex-1 min-h-0 grid gap-2.5 xl:gap-3.5"
            style={{ gridTemplateColumns: `repeat(${row1.length}, minmax(0, 1fr))` }}
          >
            {row1.map((choice, i) => renderDoor(choice, i))}
          </div>

          {row2.length > 0 && (
            <div
              className="flex-1 min-h-0 grid gap-2.5 xl:gap-3.5"
              style={{ gridTemplateColumns: `repeat(${row2.length}, minmax(0, 1fr))` }}
            >
              {row2.map((choice, i) => renderDoor(choice, half + i))}
            </div>
          )}
        </section>

        {/* PERSISTENT 4-TEAM FULL-BODY MASCOT FOREGROUND HUD */}
        <Game1BottomMascotHud
          teams={teams}
          activeTeamId={activeQ3TeamId}
          eliminatedTeams={round.pollMineEliminatedTeams}
          compact
        />
      </div>
    </div>
  );
};
