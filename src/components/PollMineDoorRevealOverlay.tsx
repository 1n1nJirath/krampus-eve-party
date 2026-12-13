import React, { useEffect, useRef, useState } from 'react';
import { PollMineTurnOutcome, RoundConfig, Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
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
 * Single Unified Reveal Overlay for Game 1 (1.1, 1.2, and 1.3),
 * driven PURELY by `round.pollMineTurnPhase === 'AWAITING_NEXT_TURN'` and `round.pollMineLastTurnOutcome`.
 * - NEVER auto-closes before Admin clicks `▶ คิวทีมถัดไป`
 * - NEVER reveals `#rank` during Q1.1 or Q1.2 active turns
 * - Displays the picking team's full-body mascot beside the door with single-line `whitespace-nowrap` badges
 */
export const PollMineDoorRevealOverlay: React.FC<PollMineDoorRevealOverlayProps> = ({
  round,
  teams,
}) => {
  const outcome: PollMineTurnOutcome | null | undefined = round.pollMineLastTurnOutcome;
  const isAwaiting = round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' && Boolean(outcome);
  const [doorOpen, setDoorOpen] = useState(false);
  const playedKeyRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isAwaiting || !outcome) {
      setDoorOpen(false);
      return;
    }
    if (playedKeyRef.current !== outcome.timestamp) {
      playedKeyRef.current = outcome.timestamp;
      setDoorOpen(false);
      soundFX.playCountdownTick(3);
      const t = window.setTimeout(() => {
        setDoorOpen(true);
        soundFX.playDoorOpen(outcome.isCorrect);
      }, 380);
      return () => window.clearTimeout(t);
    } else {
      setDoorOpen(true);
    }
  }, [isAwaiting, outcome]);

  if (!isAwaiting || !outcome) return null;

  const isQ3 = round.eightDoorsSubRound === 'SUB3_POLARITY';
  const team = teams[outcome.teamId];
  const teamLabel = getDisplayTeamLabel(team, outcome.teamId);
  const teamColor = TEAM_COLORS[outcome.teamId] || '#F6C76A';
  const doorObj = outcome.doorIndex >= 0 ? round.choices[outcome.doorIndex] : undefined;
  const doorLabel = doorObj?.label || '';
  const doorTitle = outcome.doorKey ? `เปิดประตู ${outcome.doorKey}` : 'หมดเวลา!';
  const isCorrect = outcome.isCorrect;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm select-none pointer-events-none px-8"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <div className="relative flex flex-col items-center gap-5 max-w-4xl w-full">
        {/* Top Picking Team Banner */}
        <div
          className="px-6 py-2 rounded-full bg-[#1C1216] border-2 text-[#FFF6EA] font-black text-xl md:text-2xl shadow-2xl whitespace-nowrap"
          style={{ borderColor: teamColor, boxShadow: `0 0 24px ${teamColor}80` }}
        >
          {teamLabel} {doorTitle}
        </div>

        {/* Center Stage: Picking Team Full-Body Mascot + 3D Arched Door */}
        <div className="flex items-end justify-center gap-8 md:gap-12">
          {/* Picking Team Full-Body Mascot Standing Right Beside the Door */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <img
              src={getGame1TeamCharSrc(team, outcome.teamId)}
              alt={teamLabel}
              className={`h-44 md:h-60 w-auto object-contain transition-all ${
                doorOpen && isCorrect ? 'animate-bounce' : ''
              }`}
              style={{
                filter: `drop-shadow(0 0 26px ${teamColor}) drop-shadow(0 10px 20px rgba(0,0,0,0.95))`,
              }}
            />
            <span
              className="px-4 py-1 rounded-full font-black text-base md:text-lg text-white whitespace-nowrap shadow-lg"
              style={{ backgroundColor: teamColor }}
            >
              {teamLabel}
            </span>
          </div>

          {/* 3D Arched Door Frame */}
          <div
            className={`relative w-[240px] h-[330px] md:w-[290px] md:h-[395px] transition-transform duration-300 ${
              !doorOpen ? 'scale-105 animate-pulse' : 'scale-100'
            }`}
            style={{ perspective: '1200px' }}
          >
            {/* Interior Doorway */}
            <div
              className={`absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 overflow-hidden border-4 ${
                isCorrect
                  ? 'border-emerald-400 bg-gradient-to-b from-emerald-500/35 via-emerald-900/80 to-[#081A10] shadow-[0_0_60px_rgba(52,211,153,0.75)]'
                  : 'border-rose-500 bg-gradient-to-b from-rose-700/45 via-[#4A0E17]/90 to-[#120407] shadow-[0_0_60px_rgba(225,29,72,0.75)]'
              }`}
              style={{ borderRadius: '150px 150px 14px 14px' }}
            >
              {doorOpen && (
                <>
                  {isQ3 && isCorrect && typeof outcome.revealedRank === 'number' && (
                    <div className="px-5 py-1 rounded-full bg-[#F6C76A] text-[#120D0D] font-mono font-black text-4xl md:text-5xl shadow-xl whitespace-nowrap">
                      {outcome.revealedRank === 1 ? '👑 #1' : `#${outcome.revealedRank}`}
                    </div>
                  )}
                  {isCorrect && doorObj?.logoUrl && (
                    <div className="w-20 h-20 rounded-2xl bg-[#FFF6EA] p-2 ring-2 ring-[#F6C76A] shadow-lg flex items-center justify-center">
                      <img src={doorObj.logoUrl} alt={doorLabel} className="w-full h-full object-contain" />
                    </div>
                  )}
                  {!isCorrect && (
                    <img
                      src={MANOR_ASSETS.characters.krampusAngryCutout}
                      onError={(e) => {
                        e.currentTarget.src = MANOR_ASSETS.characters.krampusHost;
                      }}
                      alt="Krampus"
                      className="h-44 md:h-52 w-auto object-contain animate-pulse"
                      style={{ filter: 'drop-shadow(0 0 24px rgba(225,29,72,0.9))' }}
                    />
                  )}
                  {doorLabel && (
                    <div className="text-center font-black text-lg md:text-xl text-[#FFF6EA] leading-snug line-clamp-2">
                      {doorLabel}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Swinging Wooden Door Leaf */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center border-4 border-[#3A2218]"
              style={{
                borderRadius: '150px 150px 14px 14px',
                transformOrigin: 'left center',
                transform: doorOpen ? 'rotateY(-108deg)' : 'rotateY(0deg)',
                transition: 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
                backfaceVisibility: 'hidden',
                background: 'repeating-linear-gradient(90deg, #6E3A22 0 36px, #582D1A 36px 40px)',
                boxShadow: 'inset 0 0 30px rgba(0,0,0,0.7)',
              }}
            >
              <div className="font-mono font-black text-4xl md:text-5xl text-[#F6C76A] drop-shadow-lg">
                {outcome.doorKey || '⏱️'}
              </div>
            </div>
          </div>
        </div>

        {/* Single-Line Outcome Pill (STRICTLY whitespace-nowrap, ZERO #rank leak in Q1.1/Q1.2) */}
        {doorOpen && (
          <div className="flex flex-col items-center gap-2 text-center">
            <div
              className={`px-7 py-2.5 rounded-full font-black text-2xl md:text-3xl whitespace-nowrap shadow-2xl border-2 ${
                isCorrect
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                  : 'bg-rose-950/95 border-rose-400 text-rose-200'
              }`}
            >
              {isQ3
                ? isCorrect
                  ? `✅ ถูกลำดับ! · #${outcome.revealedRank ?? ''}`
                  : '❌ ผิดลำดับ! · -1 🔥 (ประตูปิดกลับ)'
                : isCorrect
                ? '✅ ถูกเป้าหมาย · +200 ฿ · +1 🔥'
                : '❌ กับดัก · -1 🔥'}
            </div>

            {outcome.eliminated && (
              <div className="px-5 py-1.5 rounded-full bg-rose-700 text-white font-black text-lg md:text-xl whitespace-nowrap shadow-lg animate-pulse">
                💀 คบเพลิงหมดตอนเปิดได้ &lt; 3 บาน — {teamLabel} ตกรอบทันที!
              </div>
            )}
            {outcome.revived && (
              <div className="px-5 py-1.5 rounded-full bg-amber-500 text-[#120D0D] font-black text-lg md:text-xl whitespace-nowrap shadow-lg">
                🔥 คบเพลิงหมด! บังคับกู้ชีพ -500 ฿ ➔ +2 🔥
              </div>
            )}
            {outcome.allTrapsTriggered && (
              <div className="px-5 py-1.5 rounded-full bg-rose-600 text-white font-black text-lg md:text-xl whitespace-nowrap shadow-lg">
                💥 หลบกับดักหมดทั้ง 7 บาน! หัก -200 ฿ ทุกทีม!
              </div>
            )}

            <div className="text-sm md:text-base font-bold text-[#F6C76A]/90 pt-1">
              ⏳ รอ Admin กด ▶ คิวทีมถัดไป...
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
