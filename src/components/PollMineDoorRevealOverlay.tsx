import React, { useEffect, useRef, useState } from 'react';
import { PollMineTurnOutcome, RoundConfig, Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { soundFX } from '../utils/sound';

interface PollMineDoorRevealOverlayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

/**
 * Dramatic 3.4s Zoom-In & 3D Door Swing Reveal Sequence for Game 1 (1.1, 1.2, and 1.3).
 * Uses `round.pollMineLastTurnOutcome` as the single source of truth for `isCorrect`,
 * preventing any green-vs-red visual mismatch.
 */
export const PollMineDoorRevealOverlay: React.FC<PollMineDoorRevealOverlayProps> = ({
  round,
  teams,
}) => {
  const outcome: PollMineTurnOutcome | null | undefined = round.pollMineLastTurnOutcome;
  const [stage, setStage] = useState<'HIDDEN' | 'ZOOMING' | 'OPEN'>('HIDDEN');
  const lastTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    if (!outcome || !outcome.timestamp) {
      setStage('HIDDEN');
      return;
    }
    if (lastTimestampRef.current === outcome.timestamp) return;
    lastTimestampRef.current = outcome.timestamp;

    setStage('ZOOMING');
    soundFX.playCountdownTick(3);

    const openTimer = setTimeout(() => {
      setStage('OPEN');
      soundFX.playDoorOpen(outcome.isCorrect);
    }, 420);

    const closeTimer = setTimeout(() => {
      setStage('HIDDEN');
    }, 3400);

    return () => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
    };
  }, [outcome]);

  if (!outcome || stage === 'HIDDEN') return null;

  const isQ3 = round.eightDoorsSubRound === 'SUB3_POLARITY';
  const team = teams[outcome.teamId];
  const teamLabel = getDisplayTeamLabel(team);
  const doorNumber = outcome.doorIndex >= 0 ? outcome.doorIndex + 1 : null;
  const doorTitle = outcome.doorKey
    ? doorNumber
      ? `ประตู ${doorNumber} (${outcome.doorKey})`
      : `ประตู ${outcome.doorKey}`
    : 'หมดเวลา!';
  const isOpen = stage === 'OPEN';
  const isCorrect = outcome.isCorrect;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm select-none pointer-events-none px-6"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <div className="relative flex flex-col items-center gap-5 max-w-2xl w-full">
        {/* Top Picking Team Pill */}
        <div className="px-5 py-1.5 rounded-full bg-[#1C1216] border-2 border-[#C89D54] text-[#F6C76A] font-black text-base md:text-xl shadow-xl">
          {teamLabel} • {doorTitle}
        </div>

        {/* 3D Arched Door Frame */}
        <div
          className={`relative w-[240px] h-[330px] md:w-[300px] md:h-[410px] transition-transform duration-300 ${
            stage === 'ZOOMING' ? 'scale-105 animate-pulse' : 'scale-100'
          }`}
          style={{ perspective: '1200px' }}
        >
          {/* Interior Doorway (Emerald Green on Correct, Dark Crimson on Wrong) */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-end pb-4 px-4 overflow-hidden border-4 ${
              isCorrect
                ? 'border-emerald-400 bg-gradient-to-b from-emerald-500/35 via-emerald-900/80 to-[#081A10] shadow-[0_0_60px_rgba(52,211,153,0.75)]'
                : 'border-rose-500 bg-gradient-to-b from-rose-700/40 via-[#4A0E17]/90 to-[#120407] shadow-[0_0_60px_rgba(225,29,72,0.75)]'
            }`}
            style={{ borderRadius: '150px 150px 14px 14px' }}
          >
            {isOpen && (
              <>
                {isCorrect ? (
                  <img
                    src={getTeamCharSrc(team, outcome.teamId)}
                    alt={teamLabel}
                    className="h-[78%] w-auto object-contain animate-bounce"
                    style={{
                      filter: 'drop-shadow(0 0 24px rgba(52,211,153,0.9))',
                    }}
                  />
                ) : (
                  <img
                    src={MANOR_ASSETS.characters.krampusHost}
                    alt="Krampus"
                    className="h-[78%] w-auto object-contain animate-pulse"
                    style={{
                      filter: 'drop-shadow(0 0 24px rgba(225,29,72,0.9))',
                    }}
                  />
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
              transform: isOpen ? 'rotateY(-108deg)' : 'rotateY(0deg)',
              transition: 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
              backfaceVisibility: 'hidden',
              background:
                'repeating-linear-gradient(90deg, #6E3A22 0 36px, #582D1A 36px 40px)',
              boxShadow: 'inset 0 0 30px rgba(0,0,0,0.7)',
            }}
          >
            <div className="font-mono font-black text-4xl md:text-5xl text-[#F6C76A] drop-shadow-lg">
              {outcome.doorKey || '⏱️'}
            </div>
          </div>
        </div>

        {/* Outcome Callout */}
        {isOpen && (
          <div className="flex flex-col items-center gap-2 text-center">
            {isCorrect ? (
              <>
                <div
                  className="font-black text-3xl md:text-5xl text-emerald-300"
                  style={{ textShadow: '0 4px 18px rgba(0,0,0,0.95)' }}
                >
                  {isQ3 ? '✓ ถูกลำดับ!' : '✓ ถูกเป้าหมาย!'}
                </div>
                {isQ3 ? (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {typeof outcome.revealedRank === 'number' && (
                      <span className="px-5 py-1.5 rounded-full bg-amber-400 text-[#120D0D] font-black text-2xl md:text-3xl shadow-lg">
                        #{outcome.revealedRank}
                      </span>
                    )}
                    <span className="text-lg md:text-2xl font-extrabold text-emerald-200">
                      ปลดล็อกลำดับถัดไป!
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <span className="px-4 py-1 rounded-full bg-emerald-500/25 border-2 border-emerald-400 text-emerald-200 font-black text-xl md:text-2xl">
                      +{outcome.coinDelta} ฿
                    </span>
                    <span className="px-4 py-1 rounded-full bg-amber-500/25 border-2 border-amber-400 text-amber-200 font-black text-xl md:text-2xl">
                      +{outcome.torchDelta} 🔥
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div
                  className="font-black text-3xl md:text-5xl text-rose-400"
                  style={{ textShadow: '0 4px 18px rgba(0,0,0,0.95)' }}
                >
                  {isQ3 ? '✗ ผิดลำดับ!' : '✗ พลาด! เจอกับดัก'}
                </div>
                <div className="px-4 py-1 rounded-full bg-rose-600/30 border-2 border-rose-400 text-rose-200 font-black text-xl md:text-2xl">
                  {outcome.torchDelta} 🔥
                </div>
              </>
            )}

            {/* Chained Special Alerts */}
            {outcome.revived && (
              <div className="mt-1 px-5 py-2 rounded-2xl bg-amber-950/95 border-2 border-amber-400 text-amber-200 font-black text-base md:text-xl shadow-xl animate-pulse">
                🔥 ไฟหมด! กู้ชีพฉุกเฉิน -500 ฿ ➔ +2 🔥
              </div>
            )}
            {outcome.eliminated && (
              <div className="mt-1 px-5 py-2 rounded-2xl bg-rose-950/95 border-2 border-rose-400 text-rose-200 font-black text-base md:text-xl shadow-xl animate-pulse">
                💀 ไฟหมดช่วง 2 ประตูสุดท้าย — ตกรอบ!
              </div>
            )}
            {outcome.allTrapsTriggered && (
              <div className="mt-1 px-5 py-2 rounded-2xl bg-red-950/95 border-2 border-red-400 text-red-200 font-black text-base md:text-xl shadow-xl animate-pulse">
                💀 หลบคำตอบหมด! ทุกทีมโดน -200 ฿
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
