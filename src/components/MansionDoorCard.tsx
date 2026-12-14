import React, { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { soundFX } from '../utils/sound';
import { Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';

function getDoorTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

export interface MansionDoorDisplayProps {
  doorKey: string;
  label: string;
  logoUrl?: string;
  isOpened: boolean;
  rank?: number;
  votes?: number;
  isFullReveal?: boolean;
  isSafe: boolean;
  isRank1?: boolean;
  isRankLast?: boolean;
  choiceCount?: number;
  subRound: string;
  isJustOpened?: boolean;
  openedByTeamId?: TeamId;
  teams?: Record<TeamId, Team>;
  pickedByBadges?: Array<{ id: string; icon: string; name: string; color?: string; tag?: string }>;
  playDoorSoundOnOpen?: boolean;
  isProjectorMode?: boolean;
  hideChoiceContent?: boolean;
}

/**
 * Design Draft 1 — Room 1 Arched Oak & Brass Door Card (6x2 Hall of Doors).
 * Clean, calm, high-contrast typography without visual clutter.
 */
export const MansionDoorDisplayCard: React.FC<MansionDoorDisplayProps> = ({
  doorKey,
  label,
  logoUrl,
  isOpened,
  rank,
  votes,
  isFullReveal = true,
  isSafe,
  isRank1 = false,
  isRankLast = false,
  choiceCount = 12,
  subRound,
  isJustOpened = false,
  openedByTeamId,
  teams,
  pickedByBadges = [],
  playDoorSoundOnOpen = true,
  isProjectorMode = false,
  hideChoiceContent = false,
}) => {
  const prevOpenedRef = useRef<boolean>(isOpened);
  const [justSwungDanger, setJustSwungDanger] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  useEffect(() => {
    if (!prevOpenedRef.current && isOpened) {
      if (playDoorSoundOnOpen) {
        soundFX.playDoorOpen(isSafe);
      }
      if (!isSafe) {
        setJustSwungDanger(true);
        const timer = setTimeout(() => setJustSwungDanger(false), 750);
        prevOpenedRef.current = isOpened;
        return () => clearTimeout(timer);
      }
    }
    prevOpenedRef.current = isOpened;
  }, [isOpened, isSafe, playDoorSoundOnOpen]);

  const isPickedWhileClosed = !isOpened && pickedByBadges.length > 0;
  const primaryTeamColor = pickedByBadges[0]?.color || (isSafe ? '#6EE7B7' : '#FCA5A5');
  const rankColor = isSafe ? '#6EE7B7' : '#FF8A92';
  const doorGlow = isSafe ? 'rgba(110,231,183,0.30)' : 'rgba(239,68,68,0.34)';

  return (
    <div
      className={`relative flex flex-col items-center min-h-0 h-full select-none transition-all duration-500 ${
        justSwungDanger ? 'animate-door-danger-shake' : ''
      } ${
        isJustOpened
          ? 'scale-[1.09] z-30 drop-shadow-[0_0_32px_rgba(246,199,106,0.75)]'
          : ''
      }`}
    >
      {/* Arched Wooden Frame */}
      <div
        className={`relative flex-1 w-full min-h-0 flex flex-col overflow-hidden transition-all duration-300 ${
          isJustOpened ? 'ring-4 ring-[#F6C76A]' : ''
        }`}
        style={{
          borderRadius: '140px 140px 6px 6px',
          padding: '10px 10px 0',
          background: '#3A2318',
          boxShadow: isProjectorMode
            ? '0 10px 22px rgba(0,0,0,0.75)'
            : '0 18px 30px rgba(0,0,0,0.55)',
        }}
      >
        {/* Closed Arched Wood Leaf */}
        {!isOpened ? (
          <div
            className="relative flex-1 w-full min-h-0 overflow-hidden flex flex-col items-center justify-center px-2"
            style={{
              borderRadius: '128px 128px 2px 2px',
              background: isPickedWhileClosed
                ? 'repeating-linear-gradient(90deg, #5c321e 0 36px, #4d2918 36px 39px)'
                : 'repeating-linear-gradient(90deg, #7A4429 0 36px, #6A3A22 36px 39px)',
              boxShadow: 'inset 0 0 0 3px rgba(0,0,0,0.28)',
            }}
          >
            {/* Horizontal Wooden Beams */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0"
              style={{ top: '34%', height: '10px', background: '#2A1A14' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0"
              style={{ top: '78%', height: '10px', background: '#2A1A14' }}
            />
            {/* Brass Doorknob */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-3.5"
              style={{
                top: '56%',
                width: '14px',
                height: '14px',
                borderRadius: '999px',
                background: '#C9973F',
                boxShadow: 'inset -2px -2px 0 rgba(0,0,0,0.35)',
              }}
            />
            {/* Soft Dark Vignette for High-Contrast Readability */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-2"
              style={{
                top: '16%',
                height: '62%',
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(20,10,8,0.76) 0%, rgba(20,10,8,0.48) 48%, rgba(20,10,8,0) 76%)',
              }}
            />

            {isPickedWhileClosed && (
              <div className="relative z-10 mb-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6C76A] text-[#2B2238] text-[10px] font-black shadow">
                <Lock className="w-3 h-3 shrink-0" />
                <span>เลือกแล้ว</span>
              </div>
            )}

            <div
              className="relative z-10 text-center flex flex-col items-center justify-center gap-1"
              style={{ textShadow: '0 2px 0 rgba(0,0,0,0.65), 0 3px 12px rgba(0,0,0,0.9)' }}
            >
              <div className="font-mono font-black text-2xl xl:text-4xl leading-none text-[#F6C76A]">
                {doorKey}
              </div>
              {!hideChoiceContent && (
                <>
                  {logoUrl && !logoError && (
                    <img
                      src={logoUrl}
                      alt=""
                      onError={() => setLogoError(true)}
                      className="w-8 h-8 xl:w-10 xl:h-10 rounded-xl object-contain bg-[#FFF6EA] p-1 border border-[#F6C76A]/70 shadow mt-0.5"
                    />
                  )}
                  <div className="font-manor-display font-semibold text-xs sm:text-sm xl:text-base leading-snug text-[#FFF6EA] break-words px-1">
                    {label}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Opened Doorway Interior (Design Draft 1 #140B10 + Glow + Team Bar) */
          <div
            className="relative flex-1 w-full min-h-0 overflow-hidden flex flex-col items-center justify-center gap-1.5 px-2 pb-3"
            style={{
              borderRadius: '128px 128px 2px 2px',
              background: '#140B10',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(ellipse at 50% 72%, ${doorGlow} 0%, rgba(0,0,0,0) 72%)`,
              }}
            />

            {(isOpened || isFullReveal) && typeof rank === 'number' && rank > 0 ? (
              <div className="relative z-10 flex flex-col items-center">
                <span
                  className="font-mono font-black text-3xl xl:text-5xl leading-none"
                  style={{
                    color: rankColor,
                    textShadow: '0 3px 12px rgba(0,0,0,0.75)',
                  }}
                >
                  #{rank}
                </span>
              </div>
            ) : (
              <span className="relative z-10 font-mono font-black text-xl text-[#F6C76A]">
                {doorKey}
              </span>
            )}

            {logoUrl && !logoError && (
              <img
                src={logoUrl}
                alt=""
                onError={() => setLogoError(true)}
                className="relative z-10 w-7 h-7 xl:w-9 xl:h-9 rounded-lg object-contain bg-[#FFF6EA] p-1"
              />
            )}

            <span className="relative z-10 font-manor-display font-medium text-xs xl:text-sm leading-snug text-[#E6D8C6] text-center break-words">
              {label}
            </span>

            <span
              className="relative z-10 text-[10px] xl:text-xs font-black px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{
                background: isSafe ? 'rgba(110,231,183,0.18)' : 'rgba(255,138,146,0.18)',
                color: rankColor,
              }}
            >
              {subRound === 'SUB3_POLARITY'
                ? isRank1
                  ? '👑 #1'
                  : isRankLast
                  ? `💀 #${choiceCount}`
                  : `#${rank || '-'}`
                : isSafe
                ? '✅ +200 ฿ · +1 🔥'
                : '❌ กับดัก · -1 🔥'}
            </span>

            {openedByTeamId ? (
              <div className="relative z-10 mt-auto flex flex-col items-center justify-end gap-0.5 shrink-0">
                <img
                  src={getDoorTeamCharSrc(teams?.[openedByTeamId], openedByTeamId)}
                  alt={getDisplayTeamLabel(teams?.[openedByTeamId], openedByTeamId)}
                  className="h-12 xl:h-16 w-auto object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                />
                <span
                  className="px-2 py-0.5 rounded-full font-black text-[10px] xl:text-[11px] text-[#FFF6EA] whitespace-nowrap shadow"
                  style={{
                    backgroundColor:
                      teams?.[openedByTeamId]?.color ||
                      (['#EF4444', '#10B981', '#EAB308', '#38BDF8'][
                        (Number(openedByTeamId.replace('team', '')) - 1) % 4
                      ] ?? '#3B2430'),
                  }}
                >
                  Team {teams?.[openedByTeamId]?.number ?? openedByTeamId.replace('team', '')}
                </span>
              </div>
            ) : isFullReveal ? (
              <span className="relative z-10 mt-auto text-[10px] font-bold text-[#CDBFB0]/60 whitespace-nowrap">
                ไม่มีทีมเปิด
              </span>
            ) : null}

            {pickedByBadges.length > 0 && !openedByTeamId && (
              <div
                aria-hidden="true"
                className="absolute inset-x-3 bottom-0 h-2.5 rounded-t-md"
                style={{ background: primaryTeamColor }}
              />
            )}
          </div>
        )}
      </div>

      {/* Snow Drift Base */}
      <div
        aria-hidden="true"
        className="w-[106%] h-2.5 -mt-0.5 rounded-full bg-[#EDE3E8]/85 shadow-[0_4px_8px_rgba(0,0,0,0.35)] shrink-0"
      />
    </div>
  );
};

export interface MobileMansionDoorButtonProps {
  doorKey: string;
  label: string;
  logoUrl?: string;
  isOpened: boolean;
  rank?: number;
  isSafe?: boolean;
  isSelected?: boolean;
  isPickedLocked?: boolean;
  pickedByLabel?: string;
  selectedBadgeText?: string;
  selectedVariant?: 'GOLD' | 'EMERALD' | 'CRIMSON';
  hideDoorKey?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function renderSplitAppLabel(label: string) {
  if (label.includes('แอปธนาคาร') && label.includes('(')) {
    const idx = label.indexOf('(');
    const line1 = label.slice(0, idx).trim();
    const line2 = label.slice(idx).trim();
    return (
      <>
        <span className="block">{line1}</span>
        <span className="block text-[13px] font-medium text-[#E6D8C6]/85 whitespace-nowrap">
          {line2}
        </span>
      </>
    );
  }
  return label;
}

/**
 * Mobile /play Full-Width Row Choice Button (Design Draft 1 #3B2430 + #F6C76A).
 */
export const MobileMansionDoorButton: React.FC<MobileMansionDoorButtonProps> = ({
  doorKey,
  label,
  logoUrl,
  isOpened,
  rank,
  isSafe = false,
  isSelected = false,
  isPickedLocked = false,
  pickedByLabel,
  selectedBadgeText,
  hideDoorKey = false,
  disabled = false,
  onClick,
}) => {
  const prevOpenedRef = useRef<boolean>(isOpened);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  useEffect(() => {
    if (!prevOpenedRef.current && isOpened) {
      soundFX.playDoorOpen(isSafe);
    }
    prevOpenedRef.current = isOpened;
  }, [isOpened, isSafe]);

  return (
    <button
      type="button"
      disabled={disabled || isOpened || isPickedLocked}
      onClick={onClick}
      className={`w-full min-h-[64px] rounded-2xl px-4 py-3 text-left transition-all active:scale-[0.98] flex items-center gap-3 touch-manipulation ${
        isOpened
          ? isSafe
            ? 'bg-emerald-950/75 ring-2 ring-emerald-400/70 opacity-80 cursor-not-allowed'
            : 'bg-red-950/75 ring-2 ring-red-400/70 opacity-80 cursor-not-allowed'
          : isPickedLocked
          ? 'bg-[#2B2238] ring-2 ring-[#F6C76A]/60 opacity-75 cursor-not-allowed'
          : isSelected
          ? 'bg-[#4A2535] ring-2 ring-[#F6C76A] shadow-[0_0_20px_rgba(246,199,106,0.35)]'
          : 'bg-[#3B2430] ring-2 ring-[#4A3D5E] hover:ring-[#F6C76A]/80'
      }`}
    >
      {!hideDoorKey && (
        <span
          className={`w-10 h-10 rounded-xl font-mono font-black text-xl flex items-center justify-center shrink-0 ${
            isOpened
              ? isSafe
                ? 'bg-emerald-400 text-[#2B2238]'
                : 'bg-red-500 text-white'
              : 'bg-[#2B2238] text-[#F6C76A] ring-1 ring-[#F6C76A]/50'
          }`}
        >
          {doorKey}
        </span>
      )}

      {logoUrl && !logoError && (
        <img
          src={logoUrl}
          alt=""
          onError={() => setLogoError(true)}
          className="w-9 h-9 rounded-xl object-contain bg-[#FFF6EA] p-1 shrink-0"
        />
      )}

      <div className="flex-1 min-w-0 font-manor-display font-medium text-base text-[#FFF6EA] leading-snug break-words">
        {renderSplitAppLabel(label)}
      </div>

      {isOpened ? (
        <span
          className={`px-2.5 py-1 rounded-lg font-mono font-black text-xs shrink-0 ${
            isSafe
              ? 'bg-emerald-500/25 text-[#6EE7B7]'
              : 'bg-red-500/25 text-[#FF8A92]'
          }`}
        >
          {typeof rank === 'number' ? `#${rank}` : 'เปิดแล้ว'}
        </span>
      ) : isPickedLocked ? (
        <span className="px-2.5 py-1 rounded-lg bg-[#F6C76A] text-[#2B2238] font-black text-[11px] flex items-center gap-1 shrink-0">
          <Lock className="w-3 h-3 shrink-0" />
          <span>{pickedByLabel || 'เลือกแล้ว'}</span>
        </span>
      ) : selectedBadgeText ? (
        <span className="px-2.5 py-1 rounded-lg bg-[#F6C76A] text-[#2B2238] font-black text-[11px] shrink-0">
          {selectedBadgeText}
        </span>
      ) : null}
    </button>
  );
};
