import { ELF_DOOR_TEXT } from '../logic/pollMine';
import React, { useEffect, useRef, useState } from 'react';
import { ElfId, PollMineTurnOutcome, RoundConfig, Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getGame1TeamCharSrc } from './Game1TeamStageHud';
import { soundFX } from '../utils/sound';

interface PollMineDoorRevealOverlayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}

const TEAM_COLORS: Record<TeamId, string> = {
  team1: '#ef4444',
  team2: '#10b981',
  team3: '#f59e0b',
  team4: '#38bdf8',
};

/**
 * Single Unified Cinematic Zoom-In Door Reveal for Game 1 (1.1, 1.2, and 1.3),
 * driven PURELY by `round.pollMineTurnPhase === 'AWAITING_NEXT_TURN'` and `round.pollMineLastTurnOutcome`.
 * - Solid dark-manor zoom stage (no blurry duplicate doors behind a translucent popup)
 * - Door swings open to reveal `#Rank` + Team's Own Mascot inside the doorway (HIT) or `#Rank` + Krampus inside the doorway (MISS)
 * - NEVER displays vote counts
 */
export const PollMineDoorRevealOverlay: React.FC<PollMineDoorRevealOverlayProps> = ({
  round,
  teams,
}) => {
  const outcome: PollMineTurnOutcome | null | undefined = round.pollMineLastTurnOutcome;
  const isAwaiting = round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' && Boolean(outcome);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const playedKeyRef = useRef<number | null>(null);
  // Every state sync rebuilds `outcome`, so the reveal is keyed on its timestamp, not the object
  const revealKey = isAwaiting && outcome ? outcome.timestamp : null;
  const isCorrectReveal = Boolean(outcome?.isCorrect);

  useEffect(() => {
    if (revealKey === null) {
      setZoomedIn(false);
      setDoorOpen(false);
      return;
    }
    if (playedKeyRef.current !== revealKey) {
      playedKeyRef.current = revealKey;
      setZoomedIn(false);
      setDoorOpen(false);
      soundFX.playCountdownTick(3);
      const tZoom = window.setTimeout(() => setZoomedIn(true), 30);
      const tOpen = window.setTimeout(() => {
        setDoorOpen(true);
        // The countdown tick has a delayed second beat that would land on top of the door
        soundFX.cancelScheduledCountdown();
        soundFX.playDoorOpen(isCorrectReveal);
      }, 380);
      return () => {
        window.clearTimeout(tZoom);
        window.clearTimeout(tOpen);
      };
    } else {
      setZoomedIn(true);
      setDoorOpen(true);
    }
  }, [revealKey, isCorrectReveal]);

  if (!isAwaiting || !outcome) return null;

  const isQ3 = round.eightDoorsSubRound === 'SUB3_POLARITY';
  const team = teams[outcome.teamId];
  const teamLabel = getDisplayTeamLabel(team, outcome.teamId);
  const teamColor = TEAM_COLORS[outcome.teamId] || '#F6C76A';
  const doorObj = outcome.doorIndex >= 0 ? round.choices[outcome.doorIndex] : undefined;
  const doorLabel = doorObj?.label || '';
  const displayRank =
    typeof outcome.revealedRank === 'number' && outcome.revealedRank > 0
      ? outcome.revealedRank
      : typeof doorObj?.rank === 'number' && doorObj.rank > 0
      ? doorObj.rank
      : null;
  const doorTitle = outcome.doorKey ? `เปิดประตู ${outcome.doorKey}` : 'ช้าไปแล้ว!';
  const isCorrect = outcome.isCorrect;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0910] select-none pointer-events-none px-8 overflow-hidden"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Subtle Dark Manor Spotlight Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isCorrect
            ? 'radial-gradient(circle at 50% 48%, rgba(16,185,129,0.22) 0%, rgba(246,199,106,0.08) 38%, rgba(14,9,16,0.98) 76%)'
            : 'radial-gradient(circle at 50% 48%, rgba(225,29,72,0.24) 0%, rgba(74,14,23,0.14) 38%, rgba(14,9,16,0.98) 76%)',
        }}
      />

      {/* Zoom-In Door Stage */}
      <div
        className="relative z-10 flex flex-col items-center gap-4 max-w-3xl w-full transition-transform duration-500 ease-out"
        style={{
          transform: zoomedIn ? 'scale(1)' : 'scale(0.84)',
        }}
      >
        {/* Top Picking Team Pill */}
        <div
          className="px-6 py-1.5 rounded-full bg-[#1C1216] border-2 text-[#FFF6EA] font-black text-xl md:text-2xl shadow-2xl whitespace-nowrap"
          style={{ borderColor: teamColor, boxShadow: `0 0 24px ${teamColor}75` }}
        >
          {teamLabel} {doorTitle}
        </div>
        {outcome.isTimeout && (
          <div className="px-4 py-1 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-200 font-bold text-sm whitespace-nowrap">
            ⏰ มัวแต่คิด ข้าเปิดให้เองเลยละกัน~
          </div>
        )}

        {/* Single Centered 3D Arched Doorway (Mascot/Krampus + #Rank INSIDE the doorway) */}
        <div
          className="relative w-[310px] h-[420px] md:w-[360px] md:h-[470px]"
          style={{ perspective: '1400px' }}
        >
          {/* Outer Wooden Arch Frame */}
          <div
            className="absolute -inset-3 bg-[#3A2318] border-4 border-[#C9973F]/55 shadow-[0_28px_70px_rgba(0,0,0,0.9)]"
            style={{ borderRadius: '180px 180px 16px 16px' }}
          />

          {/* Interior Doorway */}
          <div
            className={`relative w-full h-full flex flex-col items-center justify-between pt-6 pb-4 px-5 overflow-hidden border-4 ${
              isCorrect
                ? 'border-emerald-400 bg-gradient-to-b from-emerald-500/35 via-emerald-950/92 to-[#081A10] shadow-[0_0_70px_rgba(52,211,153,0.7)]'
                : 'border-rose-500 bg-gradient-to-b from-rose-700/45 via-[#4A0E17]/95 to-[#120407] shadow-[0_0_70px_rgba(225,29,72,0.7)]'
            }`}
            style={{ borderRadius: '170px 170px 12px 12px' }}
          >
            {doorOpen && (
              <>
                {/* Huge Crisp Rank Numeral (#1, #2, #8...) — NEVER vote counts */}
                <div className="flex flex-col items-center gap-1 z-10">
                  {displayRank !== null && (
                    <div
                      className={`px-6 py-1 rounded-full font-mono font-black text-5xl md:text-6xl leading-none shadow-2xl whitespace-nowrap ${
                        isCorrect
                          ? 'bg-[#F6C76A] text-[#120D0D]'
                          : 'bg-rose-950/90 text-rose-200 border-2 border-rose-400/70'
                      }`}
                    >
                      {`${displayRank === 1 ? '👑 ' : ''}ที่ ${displayRank}`}
                    </div>
                  )}
                </div>

                {/* Centerpiece Inside Doorway: Team's Own Mascot (HIT) OR Krampus (MISS) */}
                <div className="flex-1 min-h-0 flex items-center justify-center relative z-10 w-full">
                  {isCorrect ? (
                    <img
                      src={getGame1TeamCharSrc(team, outcome.teamId)}
                      alt={teamLabel}
                      className="h-44 md:h-52 w-auto object-contain"
                      style={{
                        filter: `drop-shadow(0 0 26px ${teamColor}) drop-shadow(0 12px 24px rgba(0,0,0,0.95))`,
                      }}
                    />
                  ) : (
                    <img
                      src={outcome.eliminated ? KRAMPUS_SPRITES.gavel : KRAMPUS_SPRITES.chase}
                      alt="Krampus"
                      className="h-44 md:h-52 w-auto object-contain"
                      style={{
                        filter: 'drop-shadow(0 0 28px rgba(225,29,72,0.9)) drop-shadow(0 12px 24px rgba(0,0,0,0.95))',
                      }}
                    />
                  )}
                </div>

                {/* Optional Logo + Team Name Tag inside threshold */}
                <div className="flex items-center justify-center gap-2 z-10">
                  {doorObj?.logoUrl && (
                    <img
                      src={doorObj.logoUrl}
                      alt={doorLabel}
                      className="w-8 h-8 rounded-lg object-contain bg-[#FFF6EA] p-0.5 ring-1 ring-[#F6C76A]"
                    />
                  )}
                  <span
                    className="px-3.5 py-0.5 rounded-full font-black text-sm text-white whitespace-nowrap shadow"
                    style={{ backgroundColor: isCorrect ? teamColor : '#9F1239' }}
                  >
                    {isCorrect ? teamLabel : 'KRAMPUS!'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Swinging Wooden Door Leaf */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center border-4 border-[#3A2218]"
            style={{
              borderRadius: '170px 170px 12px 12px',
              transformOrigin: 'left center',
              transform: doorOpen ? 'rotateY(-112deg)' : 'rotateY(0deg)',
              transition: 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
              backfaceVisibility: 'hidden',
              background: 'repeating-linear-gradient(90deg, #6E3A22 0 36px, #582D1A 36px 40px)',
              boxShadow: 'inset 0 0 30px rgba(0,0,0,0.7)',
            }}
          >
            <div className="font-mono font-black text-5xl md:text-6xl text-[#F6C76A] drop-shadow-lg">
              {outcome.doorKey || '⏱️'}
            </div>
          </div>
        </div>

        {/* Clean Answer Text & Concise Reward/Penalty Readout Anchored Below Threshold */}
        {doorOpen && (
          <div className="flex flex-col items-center gap-3 text-center mt-6 pt-4">
            {doorLabel && (
              <div className="font-manor-display font-bold text-2xl md:text-3xl text-[#FFF6EA] leading-snug max-w-2xl">
                {doorLabel}
              </div>
            )}

            <div
              className={`px-7 py-2 rounded-full font-black text-xl md:text-2xl whitespace-nowrap shadow-2xl border-2 ${
                isCorrect
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                  : 'bg-rose-950/95 border-rose-400 text-rose-200'
              }`}
            >
              {isQ3
                ? isCorrect
                  ? `✅ ถูกบาน! เอาไป ${outcome.coinDelta} ฿`
                  : '❌ ผิดบาน! ข้าดับไฟ 1 ดวง แล้วปิดคืน~'
                : isCorrect
                ? `✅ ชิ เจอจนได้! เอาไป ${outcome.coinDelta} ฿ กับไฟ 1 ดวง`
                : '❌ ติดกับข้าแล้ว~ เสียไฟ 1 ดวง'}
            </div>

            {outcome.eliminated && (
              <div className="px-5 py-1.5 rounded-full bg-rose-700 text-white font-black text-base md:text-lg whitespace-nowrap shadow-lg">
                💀 ไฟหมดแล้ว... {teamLabel} ตายทันที!
              </div>
            )}
            {outcome.elfHelp && (
              <div className="px-5 py-1.5 rounded-full bg-[#F6C76A] text-[#120D0D] font-black text-base md:text-xl whitespace-nowrap shadow-lg">
                {ELF_DOOR_TEXT[outcome.elfHelp as ElfId]}
              </div>
            )}
            {outcome.revived && (
              <div className="px-5 py-1.5 rounded-full bg-amber-500 text-[#120D0D] font-black text-base md:text-lg whitespace-nowrap shadow-lg">
                🔥 ไฟหมดแล้ว! จ่ายข้า 500 ฿ แลกไฟ 2 ดวง
              </div>
            )}
            {outcome.allTrapsTriggered && (
              <div className="px-5 py-1.5 rounded-full bg-rose-600 text-white font-black text-base md:text-lg whitespace-nowrap shadow-lg">
                💥 โดนกับดักครบ 7 บาน! ข้าริบทีมละ 200 ฿
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
