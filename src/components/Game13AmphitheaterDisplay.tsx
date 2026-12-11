import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DoorChoice, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import {
  getDisplayTeamLabel,
  getNormalizedChairAssignments,
  scoreGame13ChairAssignment,
} from '../logic/adminFlowLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { PollMineDoorRevealOverlay } from './PollMineDoorRevealOverlay';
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
 * (for text-only items like myCourseVille and CUNEX) so all 12 doors look bold and balanced.
 */
const ChoiceEmblem: React.FC<{ choice: DoorChoice }> = ({ choice }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const squareSizeStyle: React.CSSProperties = {
    width: 'clamp(64px, 4.8vw, 106px)',
    height: 'clamp(64px, 4.8vw, 106px)',
  };

  if (choice.logoUrl && !imgFailed) {
    return (
      <div
        className="aspect-square rounded-2xl bg-[#FFF6EA]/95 p-2 shadow-[0_8px_20px_rgba(0,0,0,0.7)] ring-2 ring-[#C89D54] flex items-center justify-center shrink-0"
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
      className="aspect-square rounded-2xl ring-2 ring-[#C89D54] shadow-[0_8px_20px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.25)] flex items-center justify-center shrink-0"
      style={{ ...squareSizeStyle, background: bgGrad }}
    >
      <span
        className="font-black tracking-tight leading-none"
        style={{
          color: textColor,
          fontSize:
            mono === '🏦'
              ? 'clamp(2rem, 3vw, 3.25rem)'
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

  const assignments = useMemo(() => getNormalizedChairAssignments(round), [round]);

  // Precompute per-team Game 1.3 score & double-hit status for REVEAL delta badges
  const teamScores = useMemo(() => {
    const map: Partial<Record<TeamId, ReturnType<typeof scoreGame13ChairAssignment>>> = {};
    for (const tid of TEAM_ORDER) {
      map[tid] = scoreGame13ChairAssignment(round, tid);
    }
    return map;
  }, [round]);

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

  const totalSec = Math.max(1, round.durationSeconds);
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDash = (ringCircumference * Math.min(secondsLeft, totalSec)) / totalSec;
  const isUrgent = isActive && secondsLeft > 0 && secondsLeft <= 10;

  const expectedRank = round.pollMineExpectedRank ?? 12;
  const eliminatedSet = new Set<TeamId>(round.pollMineEliminatedTeams || []);
  const q3Order = round.snakeDraftOrder || TEAM_ORDER;
  const q3Idx = round.snakeDraftIndex ?? 0;
  const activeQ3TeamId = isActive && q3Order.length > 0 ? q3Order[q3Idx % q3Order.length] : null;
  const lastFeedback = round.pollMineLastFeedback;

  const renderDoor = (choice: DoorChoice, idx: number) => {
    const rank = choice.rank ?? 0;
    const doorRevealed = isRevealed || Boolean(choice.isOpened);
    const isRank1 = doorRevealed && rank === 1;
    const isRankLast = doorRevealed && rank > 0 && rank === count;
    const isExactOpened = Boolean(choice.isOpened);
    const isWinner = isRank1 || isExactOpened;
    const assignedTeams = assignments[idx] || [];
    const hasAssignedTeam = assignedTeams.length > 0;
    const isWrongPicked = doorRevealed && !isWinner && hasAssignedTeam;
    const isUnselectedMiddle = doorRevealed && !isWinner && !hasAssignedTeam;

    const swingAngleDeg = !doorRevealed ? 0 : -105;

    return (
      <div
        key={choice.key}
        className="relative w-full h-full min-w-0 flex flex-col items-center justify-end"
        style={{ perspective: '1100px' }}
      >
        {/* Outer Arched Stone/Wood Doorway Frame */}
        <div
          className="relative w-full h-full flex flex-col p-[6px] pb-0 transition-shadow duration-500"
          style={{
            borderRadius: '46% 46% 8px 8px / 28% 28% 8px 8px',
            background: isWinner
              ? 'linear-gradient(180deg, #6E4A1B 0%, #3C2412 100%)'
              : isWrongPicked
              ? 'linear-gradient(180deg, #5A141E 0%, #260A0F 100%)'
              : 'linear-gradient(180deg, #43281A 0%, #25150E 100%)',
            boxShadow: isWinner
              ? '0 0 36px rgba(246,199,106,0.65), 0 14px 28px rgba(0,0,0,0.9)'
              : isWrongPicked
              ? '0 0 28px rgba(220,38,38,0.5), 0 14px 28px rgba(0,0,0,0.9)'
              : '0 12px 24px rgba(0,0,0,0.85)',
            border: isWinner
              ? '2px solid #F6C76A'
              : isWrongPicked
              ? '2px solid rgba(255,107,123,0.75)'
              : '1.5px solid rgba(200,157,84,0.45)',
          }}
        >
          {/* INTERIOR DOORWAY RECESS — Interior reveal content mounted ONLY when doorRevealed */}
          <div
            className="relative w-full h-full overflow-hidden flex flex-col items-center justify-between pt-3 pb-2 px-2"
            style={{
              borderRadius: '44% 44% 4px 4px / 26% 26% 4px 4px',
              background: isWinner
                ? 'radial-gradient(ellipse 85% 80% at 50% 45%, rgba(255,224,130,0.45) 0%, rgba(168,118,36,0.28) 48%, #1C100A 100%)'
                : isWrongPicked
                ? 'radial-gradient(ellipse 85% 80% at 50% 55%, rgba(168,24,42,0.65) 0%, rgba(74,14,23,0.45) 55%, #12060A 100%)'
                : 'radial-gradient(ellipse 80% 70% at 50% 50%, rgba(36,24,30,0.9) 0%, #10090C 100%)',
            }}
          >
            {/* 1. WINNING DOOR INTERIOR (#1 or #12 — Clean Rank Plaque, NO มากสุด/น้อยสุด) */}
            {doorRevealed && isWinner && (
              <>
                <div
                  aria-hidden="true"
                  className="mn-glow pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 70% 75% at 50% 30%, rgba(255,226,138,0.48) 0%, transparent 72%)',
                  }}
                />
                <div className="relative z-10 px-3 py-0.5 rounded-full bg-[#F6C76A] text-[#1A0F0A] font-black text-base xl:text-lg shadow">
                  ★ #{rank}
                </div>

                {hasAssignedTeam ? (
                  <div className="relative z-10 flex-1 flex flex-col items-center justify-end w-full min-h-0">
                    <div className="flex items-end justify-center gap-1 w-full">
                      {assignedTeams.map((tid) => {
                        const team = teams[tid];
                        const score = teamScores[tid];
                        const isDouble = Boolean(score && score.delta >= 700);
                        return (
                          <div key={tid} className="flex flex-col items-center">
                            <span className="px-2 py-0.5 rounded-full bg-[#1A0F0A]/90 border border-[#F6C76A] text-[#FFE28A] font-black text-[10px] xl:text-xs whitespace-nowrap shadow">
                              {getDisplayTeamLabel(team, tid)} · {isDouble ? '+700 ฿ โบนัสคู่!' : '+300 ฿'}
                            </span>
                            <img
                              src={getTeamCharSrc(team, tid)}
                              alt={getDisplayTeamLabel(team, tid)}
                              className="mn-bob h-20 xl:h-24 w-auto object-contain mt-1"
                              style={{
                                filter: 'drop-shadow(0 0 18px rgba(255, 210, 95, 0.95))',
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="relative z-10 my-auto text-center px-2 space-y-1">
                    <div className="text-sm xl:text-base font-black text-[#FFE28A] leading-snug">
                      {choice.label}
                    </div>
                    <div className="text-[11px] font-bold text-[#F3E8D2]/80">
                      ไม่มีทีมเลือก
                    </div>
                  </div>
                )}
              </>
            )}

            {/* 2. WRONG DOOR PICKED BY A TEAM (#2–#11 with team assigned -> KRAMPUS AMBUSH!) */}
            {doorRevealed && isWrongPicked && (
              <>
                <div className="relative z-10 px-3 py-0.5 rounded-full bg-[#4A0E17] border border-[#FF7B89] text-[#FFE4E6] font-black text-base xl:text-lg shadow">
                  #{rank || '-'}
                </div>

                <div className="relative z-10 flex-1 flex flex-col items-center justify-end w-full min-h-0">
                  <img
                    src={MANOR_ASSETS.characters.krampusAngryCutout}
                    onError={(e) => {
                      e.currentTarget.src = MANOR_ASSETS.characters.krampusHost;
                    }}
                    alt="ครามปุสดักรอ!"
                    className="mn-float h-20 xl:h-24 w-auto object-contain"
                    style={{
                      filter: 'drop-shadow(0 0 18px rgba(239, 68, 68, 0.85))',
                    }}
                  />
                  <div className="flex flex-wrap items-center justify-center gap-1 mt-1">
                    {assignedTeams.map((tid) => {
                      const team = teams[tid];
                      const delta = teamScores[tid]?.delta ?? -150;
                      const deltaText = delta < 0 ? `${delta} ฿` : '0 ฿';
                      return (
                        <span
                          key={tid}
                          className="px-2 py-0.5 rounded-full bg-[#1A080C]/90 border border-[#FF6B7B]/75 text-[#FF9AA2] font-black tabular-nums text-[10px] xl:text-xs whitespace-nowrap"
                        >
                          {getDisplayTeamLabel(team, tid)} · {deltaText}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* 3. UNSELECTED MIDDLE DOOR (#2–#11 no team assigned -> Clean Vertical Stack) */}
            {doorRevealed && isUnselectedMiddle && (
              <div className="relative z-10 w-full h-full flex flex-col items-center justify-center text-center gap-2 px-2">
                <span className="text-2xl xl:text-3xl font-black tabular-nums text-[#F6C76A]">
                  #{rank || '-'}
                </span>
                <span className="text-xs xl:text-sm font-bold text-[#F3E8D2]/85 line-clamp-2 leading-snug">
                  {choice.label}
                </span>
                <span className="text-[11px] font-semibold text-[#CDBFB0]/70">
                  ไม่มีทีมเลือก
                </span>
              </div>
            )}

            {/* FRONT 3D GOTHIC ARCHED OAK DOOR LEAF — Full 100% Width & Height Coverage When Closed */}
            <div
              className="absolute inset-0 w-full h-full z-20 flex flex-col items-center justify-between px-3 pt-3.5 pb-3"
              style={{
                borderRadius: '44% 44% 4px 4px / 26% 26% 4px 4px',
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
                className="pointer-events-none absolute inset-x-0 top-[24%] h-2 bg-[#1E1310]/85 shadow"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-[18%] h-2 bg-[#1E1310]/85 shadow"
              />
              {/* Antique Brass Door Handle / Ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-[52%] w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#F6C76A] to-[#8C5E1F] ring-1 ring-[#2A180D] shadow"
              />

              {/* Top Antique Brass Number Crest */}
              <div
                className="relative z-10 px-3 py-0.5 rounded-full font-extrabold tabular-nums tracking-wide text-xs xl:text-sm shadow"
                style={{
                  background: 'linear-gradient(180deg, #3A2218 0%, #20120C 100%)',
                  color: '#F6C76A',
                  border: '1.5px solid rgba(246,199,106,0.8)',
                }}
              >
                {idx + 1} ({choice.key})
              </div>

              {/* Center Enlarged 1:1 Icon + Generous Vertical Gap + Bold Cream Label (hidden until Admin reveals question) */}
              {isQuestionRevealed ? (
                <div className="relative z-10 my-auto flex flex-col items-center justify-center gap-4 text-center w-full px-2">
                  <ChoiceEmblem choice={choice} />
                  <div
                    className="font-extrabold text-[#F3E8D2] leading-snug line-clamp-2 px-1"
                    style={{
                      fontSize: 'clamp(0.9rem, 1.22vw, 1.48rem)',
                      textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 14px rgba(24,12,8,0.9)',
                    }}
                  >
                    {choice.label}
                  </div>
                </div>
              ) : (
                <div className="relative z-10 my-auto" />
              )}

              {/* Subtle Bottom Door Number */}
              <div className="relative z-10 text-[11px] font-bold text-[#F3E8D2]/75 drop-shadow">
                ประตู {idx + 1}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#F3E8D2]"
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

      {/* MAIN CONTENT STACK */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between px-[3.2vw] pt-[2vh] pb-[2.4vh] gap-2">
        {/* TOP BOXLESS HEADER + LARGE CIRCULAR COUNTDOWN TIMER */}
        <header className="flex items-start justify-between gap-4 shrink-0">
          <div
            className="flex flex-col gap-1 max-w-[76vw]"
            style={{ textShadow: '0 3px 10px rgba(0,0,0,0.95), 0 6px 24px rgba(0,0,0,0.95)' }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="font-bold tracking-wide text-[#F6C76A]"
                style={{ fontSize: 'clamp(1rem, 1.55vw, 2rem)' }}
              >
                ห้อง 1 · ประตูวัดใจ {count} บาน (รอบตัดสิน #12 ➔ #1)
              </span>
              {activeQ3TeamId && (
                <span className="px-3 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400 text-emerald-200 text-xs md:text-sm font-black">
                  🎯 ตาของ {getDisplayTeamLabel(teams[activeQ3TeamId], activeQ3TeamId)} • กำลังหา #{expectedRank}
                </span>
              )}
              {round.status === 'IDLE' && round.questionPreviewOpen && (
                <span className="text-xs md:text-sm font-extrabold text-[#F6C76A]/90">
                  · 👁️ เปิดโจทย์แล้ว (รอเริ่มจับเวลา)
                </span>
              )}
            </div>

            {isQuestionRevealed && (
              <h1
                className="font-bold text-[#F3E8D2] leading-tight"
                style={{
                  fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                  fontSize: 'clamp(1.45rem, 2.7vw, 3.5rem)',
                }}
              >
                {round.questionText || round.title}
              </h1>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs md:text-sm font-bold text-[#F6C76A]/95">
              <span>เปิดเรียงจาก #12 ➔ #1 บนมือถือ (ผิด -1 🔥 และปิดประตูกลับ)</span>
              <span className="text-[#E6D8C6]">
                {TEAM_ORDER.map((tid) => {
                  const t = teams[tid];
                  const isElim = eliminatedSet.has(tid);
                  return `${getDisplayTeamLabel(t, tid)}: ${isElim ? '💀 ตกรอบ' : `🔥 x${t.shields}`}`;
                }).join('  ·  ')}
              </span>
            </div>
            {lastFeedback && (
              <div
                className={`inline-block px-4 py-1 rounded-full text-xs md:text-sm font-black ${
                  lastFeedback.isSafe
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400'
                    : 'bg-rose-950/90 text-rose-200 border border-rose-400'
                }`}
              >
                {getDisplayTeamLabel(teams[lastFeedback.teamId], lastFeedback.teamId)}: {lastFeedback.message}
              </div>
            )}
            {isRevealed && round.pollMineWinnerTeamId && (
              <div className="inline-block ml-2 px-4 py-1 rounded-full bg-[#F6C76A] text-[#120D0D] text-xs md:text-sm font-black shadow">
                👑 ผู้ชนะเกม 1: {getDisplayTeamLabel(teams[round.pollMineWinnerTeamId], round.pollMineWinnerTeamId)}
              </div>
            )}
          </div>

          {/* Top-Right Large Circular Gold Countdown Timer (MM:SS) */}
          <div
            className="relative shrink-0 flex items-center justify-center transition-opacity duration-500"
            style={{
              width: 'clamp(5.2rem, 6.5rem, 9rem)',
              height: 'clamp(5.2rem, 6.5rem, 9rem)',
              opacity: isRevealed ? 0 : 1,
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 112 112"
              className="absolute inset-0 w-full h-full drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
            >
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="rgba(18,13,13,0.52)"
                stroke="rgba(243,232,210,0.25)"
                strokeWidth="4"
              />
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke={isUrgent ? '#FF7B7B' : '#C89D54'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={`${ringDash.toFixed(1)} ${ringCircumference.toFixed(1)}`}
                transform="rotate(-90 56 56)"
                style={{
                  transition: 'stroke-dasharray 140ms linear',
                  filter: isUrgent
                    ? 'drop-shadow(0 0 10px rgba(255,123,123,0.85))'
                    : 'drop-shadow(0 0 10px rgba(200,157,84,0.8))',
                }}
              />
            </svg>
            <span
              aria-label={`เหลือเวลา ${formatPureSeconds(secondsLeft)} วินาที`}
              className={`relative font-black tabular-nums leading-none ${
                isUrgent ? 'text-[#E11D48] animate-pulse' : 'text-[#F8F1E3]'
              }`}
              style={{
                fontSize: 'clamp(1.75rem, 2.5vw, 3.2rem)',
                textShadow: '0 3px 12px rgba(0,0,0,0.9)',
              }}
            >
              {formatPureSeconds(secondsLeft)}
            </span>
          </div>
        </header>

        {/* 2-TIER STAGGERED 12-DOOR GALLERY (6 TOP + 6 BOTTOM — NO DIRECTIONAL HINTS) */}
        <section
          aria-label="ประตูวัดใจ 12 บาน"
          className="flex-1 min-h-0 w-full max-w-[95vw] mx-auto flex flex-col justify-center gap-3.5 xl:gap-5 py-1"
        >
          {/* ROW 1: Doors 1 (A) – 6 (F) */}
          <div
            className="flex-1 min-h-0 grid gap-3 xl:gap-4 pr-[4vw]"
            style={{ gridTemplateColumns: `repeat(${row1.length}, minmax(0, 1fr))` }}
          >
            {row1.map((choice, i) => renderDoor(choice, i))}
          </div>

          {/* ROW 2 (Staggered Right): Doors 7 (G) – 12 (L) with clear right margin for Krampus */}
          {row2.length > 0 && (
            <div
              className="flex-1 min-h-0 grid gap-3 xl:gap-4 pl-[2vw] pr-[11.5vw]"
              style={{ gridTemplateColumns: `repeat(${row2.length}, minmax(0, 1fr))` }}
            >
              {row2.map((choice, i) => renderDoor(choice, half + i))}
            </div>
          )}
        </section>
      </div>

      {/* FREE-STANDING KRAMPUS MASCOT IN BOTTOM-RIGHT CORNER (CLEANLY SEPARATED FROM DOOR 12) */}
      <div
        className="fixed bottom-2 right-3 z-30 flex flex-col items-end pointer-events-none"
        style={{ width: 'clamp(6.5rem, 9.5vw, 12.5rem)' }}
      >
        <div
          className="mb-1 px-1 font-bold text-[#F6C76A] text-right -rotate-2 whitespace-nowrap"
          style={{
            fontFamily: "'Mali', 'IBM Plex Sans Thai Looped', cursive",
            fontSize: 'clamp(0.8rem, 1.15vw, 1.5rem)',
            textShadow: '0 2px 8px rgba(0,0,0,0.95)',
          }}
        >
          {isRevealed ? 'เปิดผิดบาน เจอข้าแน่~!' : 'เลือกบานให้ดีล่ะ~'}
        </div>
        <img
          src={MANOR_ASSETS.characters.krampusHost}
          alt="ครามปุส"
          className="mn-float w-20 md:w-24 xl:w-32 h-auto object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.9)]"
        />
      </div>

      {/* Dramatic Zoom-In Door Reveal Overlay for Q3 */}
      <PollMineDoorRevealOverlay round={round} teams={teams} />
    </div>
  );
};
