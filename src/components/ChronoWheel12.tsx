import { ROOM2_PART_NAMES } from '../logic/stageNames';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHRONO_WHEEL_WEDGES,
  getGachaSpinDurationMs,
} from '../logic/chronoLogic';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  ChronoSpinResult,
  ChronoSpinStatus,
  DisplayMode,
  Team,
  TeamId,
} from '../types/game';
import { getWheelPose, sampleMotion } from '../logic/spinMotion';
import { soundFX } from '../utils/sound';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';

const WHEEL_SLICE_PALETTE = [
  { bg: '#F5ECD8', text: '#1E1610' }, // Aged Parchment Cream
  { bg: '#7A1D28', text: '#FFF6EA' }, // Crimson Burgundy
  { bg: '#3B2D4B', text: '#FFF6EA' }, // Deep Plum-Indigo
] as const;

const TEAM_MASCOT_MAP: Record<TeamId, { img: string; color: string; bg: string; emoji: string }> = {
  team1: { img: '/art/char-1.png', color: '#FF7B7B', bg: '#5B1F26', emoji: '🔴' },
  team2: { img: '/art/char-2.png', color: '#6EE7B7', bg: '#1D4739', emoji: '🟢' },
  team3: { img: '/art/char-3.png', color: '#F6C76A', bg: '#4E3B1F', emoji: '🦉' },
  team4: { img: '/art/char-4.png', color: '#7DD3FC', bg: '#1E3A52', emoji: '🐺' },
};

const BombSvgIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
    <path d="M15 5.5 C16.5 3.5, 19 3.5, 20 4.5" stroke="#F6C76A" strokeWidth="2" fill="none" strokeLinecap="round" />
    <circle cx="20.5" cy="4.5" r="1.7" fill="#FDE047" />
    <rect x="12.5" y="4.8" width="3.2" height="2.6" rx="0.8" transform="rotate(28 14 6)" fill="#94A3B8" />
    <circle cx="11" cy="14" r="7.5" fill="#E53E3E" stroke="#7F1D1D" strokeWidth="1.4" />
    <circle cx="8.6" cy="11.5" r="2.1" fill="#FCA5A5" opacity="0.8" />
  </svg>
);

const ShieldSvgIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
    <path
      d="M12 2.5 L20 6 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V6 L12 2.5 Z"
      fill="#4A90D9"
      stroke="#BAE6FD"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M12 4.5 L17.5 7 V11.8 C17.5 15.4 15.1 18.2 12 19.5 Z"
      fill="#2563EB"
      opacity="0.45"
    />
  </svg>
);

interface ChronoWheel12Props {
  lastSpin?: ChronoSpinResult | null;
  spinStatus?: ChronoSpinStatus;
  teams: Record<TeamId, Team>;
  currentTurnTeamId?: TeamId | null;
  spunWedges?: Partial<Record<TeamId, number>>;
  chronoQuotas?: Partial<Record<TeamId, number>>;
  chronoShieldInventory?: Partial<Record<TeamId, number>>;
  onTriggerSpin?: (teamId: TeamId) => void;
  onSettleSpin?: () => void;
  displayMode?: DisplayMode;
  compact?: boolean;
  isDemoOpen?: boolean;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDegFromTop: number) {
  const rad = degToRad(angleDegFromTop - 90);
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildPieSlicePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const sweep = Math.max(0.5, endAngleDeg - startAngleDeg);
  const largeArc = sweep > 180 ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, rOuter, startAngleDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, startAngleDeg + sweep);
  const p3 = polarToCartesian(cx, cy, rInner, startAngleDeg + sweep);
  const p4 = polarToCartesian(cx, cy, rInner, startAngleDeg);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Computes the base rotation angle (in degrees) that places the center of `wedgeIndex`
 * directly under the top pointer (`0°` at 12 o'clock).
 * Since slice `i` spans `[i * 30, (i + 1) * 30]` with center `i * 30 + 15`,
 * rotating the wheel by `360 - (i * 30 + 15)` brings slice `i` to `0°`.
 */
export function getTargetRotationForWedge(wedgeIndex: number, extraSpins: number = 5): number {
  const centerDeg = wedgeIndex * 30 + 15;
  const alignDeg = (360 - centerDeg) % 360;
  return extraSpins * 360 + alignDeg;
}

export const ChronoWheel12: React.FC<ChronoWheel12Props> = ({
  lastSpin,
  spinStatus,
  teams,
  currentTurnTeamId,
  spunWedges = {},
  chronoQuotas = {},
  chronoShieldInventory = {},
  onTriggerSpin,
  onSettleSpin,
  displayMode = 'projector',
  compact = false,
  isDemoOpen = false,
}) => {
  const wheelLayerRef = useRef<HTMLDivElement | null>(null);
  const arrowLayerRef = useRef<HTMLDivElement | null>(null);

  const [expandedWedgeSpanDeg, setExpandedWedgeSpanDeg] = useState<number>(30);
  const [settledSpin, setSettledSpin] = useState<ChronoSpinResult | null>(null);
  const [showOverlayModal, setShowOverlayModal] = useState<boolean>(false);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);

  const animFrameRef = useRef<number | null>(null);
  const layerAnimationsRef = useRef<Animation[]>([]);
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAnimatedSpinIdRef = useRef<string | null>(null);
  const lastTickStepRef = useRef<number | null>(null);
  const lastExpandTickStepRef = useRef<number>(0);
  const currentRotRef = useRef<number>(0);
  const currentArrowRef = useRef<number>(0);
  const onSettleSpinRef = useRef(onSettleSpin);
  onSettleSpinRef.current = onSettleSpin;

  const isTvMode = displayMode === 'tv';
  const isProjectorMode = displayMode === 'projector';

  // Spacebar shortcut on /display to trigger wheel spin for the active turn team
  useEffect(() => {
    if (!onTriggerSpin || !currentTurnTeamId || isAnimating || spinStatus === 'SPINNING' || isDemoOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      setShowOverlayModal(false);
      onTriggerSpin(currentTurnTeamId);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTriggerSpin, currentTurnTeamId, isAnimating, spinStatus, isDemoOpen]);

  const stopSpinMotion = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    layerAnimationsRef.current.forEach((a) => a.cancel());
    layerAnimationsRef.current = [];
  };

  const placeLayers = (rot: number, arrow: number) => {
    currentRotRef.current = rot;
    currentArrowRef.current = arrow;
    if (wheelLayerRef.current) wheelLayerRef.current.style.transform = `rotate(${rot}deg)`;
    if (arrowLayerRef.current) arrowLayerRef.current.style.transform = `rotate(${arrow}deg)`;
  };

  useEffect(() => {
    return () => {
      stopSpinMotion();
      lastAnimatedSpinIdRef.current = null;
      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }
    };
  }, []);

  // Keyed on the spin id: every state sync brings a new `lastSpin` object, and restarting this
  // effect for the same spin would freeze the wheel halfway.
  const spinId = lastSpin?.spinId ?? null;
  useEffect(() => {
    if (!lastSpin) {
      stopSpinMotion();
      lastAnimatedSpinIdRef.current = null;
      setSettledSpin(null);
      setShowOverlayModal(false);
      setIsAnimating(false);
      setExpandedWedgeSpanDeg(30);
      placeLayers(0, 0);
      return;
    }

    if (lastAnimatedSpinIdRef.current === lastSpin.spinId) {
      return;
    }
    lastAnimatedSpinIdRef.current = lastSpin.spinId;

    stopSpinMotion();
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }

    const { targetWedgeIndex, gachaEffect, lockedArrowDeg } = lastSpin;
    setSettledSpin(null);
    setShowOverlayModal(false);
    setIsAnimating(true);
    setExpandedWedgeSpanDeg(30);
    lastTickStepRef.current = null;
    lastExpandTickStepRef.current = 0;

    const from = {
      rot: ((currentRotRef.current % 360) + 360) % 360,
      arrow: currentArrowRef.current,
    };
    const target = getTargetRotationForWedge(targetWedgeIndex);
    const totalDuration = lastSpin.durationMs || getGachaSpinDurationMs(gachaEffect);
    const poseAt = (t: number) => getWheelPose(gachaEffect, t, from, target, lockedArrowDeg);

    // The browser plays these keyframes off the main thread, so a state sync or a sound
    // cannot make the wheel stutter.
    const poses = sampleMotion(totalDuration, poseAt);
    const play = (el: HTMLDivElement | null, key: 'rot' | 'arrow') =>
      el?.animate(
        poses.map((pose) => ({ transform: `rotate(${pose[key].toFixed(3)}deg)` })),
        { duration: totalDuration, fill: 'forwards' }
      );
    const wheelAnimation = play(wheelLayerRef.current, 'rot');
    const arrowAnimation = play(arrowLayerRef.current, 'arrow');
    layerAnimationsRef.current = [wheelAnimation, arrowAnimation].filter(
      (a): a is Animation => Boolean(a)
    );

    const startTime = performance.now();
    const follow = (now: number) => {
      const elapsed = Number(wheelAnimation?.currentTime ?? now - startTime);
      const t = Math.max(0, Math.min(1, elapsed / totalDuration));
      const pose = poseAt(t);

      if (gachaEffect === 'WEDGE_EXPAND' && pose.span > 30) {
        setExpandedWedgeSpanDeg(pose.span);
        const expandStep = Math.floor((pose.span - 30) / 22);
        if (expandStep > lastExpandTickStepRef.current) {
          lastExpandTickStepRef.current = expandStep;
          soundFX.playWheelClack(0.35);
        }
      }

      // Peg clack every time a wedge boundary crosses the pointer
      const boundaryStep = Math.floor((pose.rot - pose.arrow) / 30);
      if (lastTickStepRef.current === null) {
        lastTickStepRef.current = boundaryStep;
      } else if (boundaryStep !== lastTickStepRef.current && t < 0.99) {
        lastTickStepRef.current = boundaryStep;
        soundFX.playWheelClack(Math.max(0.15, 1 - t));
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(follow);
        return;
      }

      animFrameRef.current = null;
      placeLayers(pose.rot, pose.arrow);
      stopSpinMotion();
      setIsAnimating(false);
      setSettledSpin(lastSpin);
      setShowOverlayModal(true);
      soundFX.playFanfare();
      onSettleSpinRef.current?.();
      // Auto-hide the temporary floating Result Pop-Up after 4.8s (also dismissible on click)
      overlayTimerRef.current = setTimeout(() => {
        setShowOverlayModal(false);
        overlayTimerRef.current = null;
      }, 4800);
    };

    animFrameRef.current = requestAnimationFrame(follow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinId]);

  // Compute dynamic start/end angles for all 12 wedges (supports WEDGE_EXPAND inflating targetWedgeIndex)
  const sliceAngles = useMemo(() => {
    const targetIdx = lastSpin?.targetWedgeIndex ?? -1;
    const isExpanding =
      lastSpin?.gachaEffect === 'WEDGE_EXPAND' &&
      targetIdx >= 0 &&
      expandedWedgeSpanDeg > 30.1;

    if (!isExpanding) {
      return CHRONO_WHEEL_WEDGES.map((w) => ({
        wedge: w,
        startDeg: w.index * 30,
        endDeg: (w.index + 1) * 30,
        midDeg: w.index * 30 + 15,
      }));
    }

    const targetOriginalCenter = targetIdx * 30 + 15;
    const otherSpan = (360 - expandedWedgeSpanDeg) / 11;
    const targetStart = targetOriginalCenter - expandedWedgeSpanDeg / 2;

    const result: Array<{
      wedge: (typeof CHRONO_WHEEL_WEDGES)[number];
      startDeg: number;
      endDeg: number;
      midDeg: number;
    }> = new Array(12);

    result[targetIdx] = {
      wedge: CHRONO_WHEEL_WEDGES[targetIdx],
      startDeg: targetStart,
      endDeg: targetStart + expandedWedgeSpanDeg,
      midDeg: targetOriginalCenter,
    };

    let cursor = targetStart + expandedWedgeSpanDeg;
    for (let step = 1; step < 12; step++) {
      const idx = (targetIdx + step) % 12;
      const s = cursor;
      const e = cursor + otherSpan;
      result[idx] = {
        wedge: CHRONO_WHEEL_WEDGES[idx],
        startDeg: s,
        endDeg: e,
        midDeg: (s + e) / 2,
      };
      cursor = e;
    }

    return result;
  }, [lastSpin?.targetWedgeIndex, lastSpin?.gachaEffect, expandedWedgeSpanDeg]);

  const settledWedgeIndex =
    settledSpin !== null
      ? settledSpin.targetWedgeIndex
      : lastSpin && spinStatus === 'SETTLED' && !isAnimating
      ? lastSpin.targetWedgeIndex
      : null;
  const settledWedge =
    settledWedgeIndex !== null ? CHRONO_WHEEL_WEDGES[settledWedgeIndex] : null;
  const activeResultSpin = settledSpin ?? (spinStatus === 'SETTLED' && !isAnimating ? lastSpin : null);
  const settledTeam = activeResultSpin ? teams[activeResultSpin.teamId] : null;
  const turnTeam = currentTurnTeamId ? teams[currentTurnTeamId] : null;
  const isWheelBusy = isAnimating || spinStatus === 'SPINNING' || isDemoOpen;

  const wheelViewportClass = compact
    ? 'w-[250px] h-[250px] sm:w-[290px] sm:h-[290px]'
    : 'w-[min(74vh,48vw)] h-[min(74vh,48vw)] max-w-[580px] max-h-[580px]';

  const heroTeam = settledTeam || turnTeam || teams.team1;
  const heroMascot = TEAM_MASCOT_MAP[heroTeam.id];

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center gap-3 px-4 md:px-8 py-2 overflow-hidden select-none">
      {/* Prominent Active Spinner Banner (Issue #10: ตาใครเป็นคนจับ) */}
      {turnTeam && (
        <div className="w-full max-w-5xl rounded-2xl bg-gradient-to-r from-[#4A0E17] via-[#6A1522] to-[#4A0E17] border-2 border-[#C89D54] px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_8px_28px_rgba(0,0,0,0.65)] shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-2xl md:text-3xl">🎡</span>
            <span className="font-manor-display font-black text-xl md:text-2xl lg:text-3xl text-[#F3E8D2] tracking-wide">
              ตาของ{' '}
              <span className="text-[#F6C76A]">
                {getDisplayTeamLabel(turnTeam)}
              </span>{' '}
              หมุนวงล้อ
            </span>
          </div>
          {onTriggerSpin && (
            <button
              type="button"
              disabled={isWheelBusy}
              onClick={() => {
                setShowOverlayModal(false);
                onTriggerSpin(turnTeam.id);
              }}
              className="px-5 py-2 rounded-xl border-2 bg-[#F2BC4D] hover:bg-[#F7CF73] text-[#1E1410] border-[#FFF3D6] font-black text-sm md:text-base transition active:scale-95 cursor-pointer disabled:opacity-40 shadow-lg"
            >
              {isDemoOpen
                ? '📖 ปิดหน้ากติกาก่อน'
                : isWheelBusy
                ? '🎡 หมุนอยู่...'
                : '🎡 หมุนวงล้อ (Space)'}
            </button>
          )}
        </div>
      )}

      <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-12 overflow-hidden">
      {/* LEFT COLUMN: Title Header + 12-Slice Gothic Trap Wheel */}
      <div className="flex flex-col items-start justify-center gap-3 shrink-0">
        {/* Top-Left Storybook Header (Matching Reference Image 1) */}
        <div className="flex flex-wrap items-end justify-between w-full gap-3 pl-1">
          <div>
            <div className="text-xs md:text-sm font-bold tracking-wide text-[#E7BE6A]">
              {ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}
            </div>
            <h2 className="text-3xl md:text-4xl lg:text-[42px] font-black text-[#FFF8EE] leading-tight tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
              วงล้อกับดัก
            </h2>
          </div>
        </div>

      {/* 12-Slice Dark Gothic Storybook Wheel SVG + Free-Standing Krampus Cutout Beside Wheel */}
        <div className="relative flex items-end justify-center gap-2 max-w-full">
        <div
          className={`relative ${wheelViewportClass} shrink-0 flex items-center justify-center`}
        >
          <svg
            viewBox="0 0 400 400"
            className="w-full h-full overflow-visible drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
          >
            <defs>
              <linearGradient id="brassRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E6C275" />
                <stop offset="50%" stopColor="#B48439" />
                <stop offset="100%" stopColor="#855D22" />
              </linearGradient>
            </defs>

            {/* Outer Dark Wood & Antique Brass Bezel */}
            <circle
              cx="200"
              cy="200"
              r="195"
              fill="#4A321F"
              stroke="url(#brassRimGrad)"
              strokeWidth="6"
            />
            <circle
              cx="200"
              cy="200"
              r="185"
              fill="#1A1216"
              stroke="#C89D54"
              strokeWidth="2"
            />
          </svg>

          {/* The wheel and the pointer each get their own layer, so a spin only moves finished pictures */}
          <div ref={wheelLayerRef} className="absolute inset-0 will-change-transform">
            <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible">
              {sliceAngles.map(({ wedge, startDeg, endDeg, midDeg }) => {
                const palette = WHEEL_SLICE_PALETTE[wedge.index % 3];
                const isSettledWinner =
                  settledWedgeIndex !== null && settledWedgeIndex === wedge.index;
                const sliceSpan = endDeg - startDeg;
                const pathD = buildPieSlicePath(200, 200, 44, 184, startDeg, endDeg);

                // Tangential outer-rim alignment: rotate(midDeg) aligns upright along the outer perimeter
                // (since polarToCartesian measures midDeg clockwise from 12 o'clock, equivalent to standard midAngle + 90deg).
                const bombPos = polarToCartesian(200, 200, 152, midDeg);
                const shieldPos = polarToCartesian(200, 200, 114, midDeg);
                const isLightSlice = palette.bg === '#F5ECD8';
                const textStroke = isLightSlice ? 'rgba(245,236,216,0.9)' : 'rgba(18,13,13,0.92)';

                return (
                  <g key={wedge.index}>
                    <path
                      d={pathD}
                      fill={palette.bg}
                      stroke={isSettledWinner ? '#FDE047' : '#C89D54'}
                      strokeWidth={isSettledWinner ? '4' : '1.8'}
                    />
                    {sliceSpan >= 14 && (
                      <>
                        {/* Outer Rim Row: Bomb Icon + Trap Count (Tangentially Aligned) */}
                        <g
                          transform={`translate(${bombPos.x.toFixed(2)}, ${bombPos.y.toFixed(2)}) rotate(${midDeg.toFixed(2)})`}
                        >
                          <g transform="translate(-17, -8) scale(0.62)">
                            <path
                              d="M15 5.5 C16.5 3.5, 19 3.5, 20 4.5"
                              stroke="#F6C76A"
                              strokeWidth="2.4"
                              fill="none"
                              strokeLinecap="round"
                            />
                            <circle cx="20.5" cy="4.5" r="2" fill="#FDE047" />
                            <circle cx="11" cy="14" r="7.5" fill="#E53E3E" stroke="#FFFFFF" strokeWidth="1.6" />
                            <circle cx="8.6" cy="11.5" r="2" fill="#FCA5A5" opacity="0.85" />
                          </g>
                          <text
                            x="7"
                            y="1"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={palette.text}
                            stroke={textStroke}
                            strokeWidth="3.2"
                            paintOrder="stroke"
                            fontSize={wedge.traps >= 10 ? '15.5' : '17.5'}
                            fontWeight="900"
                            style={{
                              fontFamily: "'IBM Plex Sans Thai Looped', sans-serif",
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {wedge.traps}
                          </text>
                        </g>

                        {/* Inner Rim Row: Shield Icon + Shield Count (Tangentially Aligned) */}
                        <g
                          transform={`translate(${shieldPos.x.toFixed(2)}, ${shieldPos.y.toFixed(2)}) rotate(${midDeg.toFixed(2)})`}
                        >
                          <g transform="translate(-15, -7.5) scale(0.58)">
                            <path
                              d="M12 2.5 L20 6 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V6 L12 2.5 Z"
                              fill="#4A90D9"
                              stroke="#FFFFFF"
                              strokeWidth="1.6"
                              strokeLinejoin="round"
                            />
                          </g>
                          <text
                            x="7"
                            y="1"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={palette.text}
                            stroke={textStroke}
                            strokeWidth="3"
                            paintOrder="stroke"
                            fontSize="16"
                            fontWeight="900"
                            style={{
                              fontFamily: "'IBM Plex Sans Thai Looped', sans-serif",
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {wedge.shields}
                          </text>
                        </g>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Decorative Brass Rim Rivets */}
              {sliceAngles.map(({ startDeg }, i) => {
                const pt = polarToCartesian(200, 200, 190, startDeg);
                return (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.2"
                    fill="#F4D37E"
                    stroke="#4A321F"
                    strokeWidth="1.2"
                  />
                );
              })}
            </svg>
          </div>

          <svg viewBox="0 0 400 400" className="absolute inset-0 w-full h-full overflow-visible">
            {/* Center Hub Emblem (Ornate Antique Brass Medallion — Krampus stands free outside wheel) */}
            <circle
              cx="200"
              cy="200"
              r="42"
              fill="#2A1417"
              stroke="#C89D54"
              strokeWidth="4.5"
            />
            <circle
              cx="200"
              cy="200"
              r="32"
              fill="#4A0E17"
              stroke="#F6C76A"
              strokeWidth="2"
            />
            <text
              x="200"
              y="202"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#F6C76A"
              fontSize="24"
              fontWeight="900"
            >
              ✦
            </text>
          </svg>

          {/* Top Golden Pointer Triangle */}
          <div ref={arrowLayerRef} className="absolute inset-0 will-change-transform">
            <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible">
              <polygon
                points="200,32 184,-2 216,-2"
                fill="#F4C353"
                stroke="#7A4F16"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Free-Standing Krampus Illustration Outside the Wheel (No Circular Border or Crop — Requirement #2) */}
        {!compact && (
          <img
            src={KRAMPUS_SPRITES.dice}
            alt="Krampus"
            className="hidden md:block w-28 lg:w-36 h-auto object-contain shrink-0 pointer-events-none select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.75)] -ml-6 mb-2"
          />
        )}
        </div>
      </div>

      {/* RIGHT COLUMN: Full-Body Character Hero + 4-Team Spin Status (NO Resource Counts on /display) */}
      {!compact && (
        <div className="w-full max-w-md lg:max-w-lg min-w-0 flex flex-col justify-center gap-5 text-[#FFF8EE]">
          {/* 1. Active / Last Spin Hero with Full-Body Character Art (object-contain, no crop) */}
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={heroMascot.img}
              alt={getDisplayTeamLabel(heroTeam)}
              className="h-36 md:h-44 w-auto max-w-[140px] object-contain shrink-0 drop-shadow-[0_10px_22px_rgba(0,0,0,0.8)]"
            />

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-sm md:text-base font-bold text-[#E5D5C5]">
                {isWheelBusy && turnTeam ? (
                  <>
                    <span style={{ color: TEAM_MASCOT_MAP[turnTeam.id].color }}>
                      {getDisplayTeamLabel(turnTeam)}
                    </span>{' '}
                    หมุนอยู่...
                  </>
                ) : settledTeam && settledWedge ? (
                  <>
                    <span style={{ color: TEAM_MASCOT_MAP[settledTeam.id].color }}>
                      {getDisplayTeamLabel(settledTeam)}
                    </span>{' '}
                    หมุนได้
                  </>
                ) : turnTeam ? (
                  <>
                    ตาของ{' '}
                    <span style={{ color: TEAM_MASCOT_MAP[turnTeam.id].color }}>
                      {getDisplayTeamLabel(turnTeam)}
                    </span>
                  </>
                ) : (
                  <span className="text-emerald-300">หมุนครบทุกทีมแล้ว!</span>
                )}
              </div>

              <div className="text-2xl md:text-4xl font-black text-[#F6C76A] leading-tight truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">
                {isWheelBusy
                  ? 'จะได้อะไรน้า~'
                  : settledWedge
                  ? settledWedge.name.replace(/\s*\(.*?\)/g, '')
                  : turnTeam
                  ? 'ดวงดีไหมนะ~'
                  : 'ได้ของครบแล้ว ใช้ให้คุ้มล่ะ'}
              </div>

              {settledWedge && !isWheelBusy ? (
                <div className="text-sm md:text-base font-bold text-[#E5D5C5]">
                  ของเข้ากระเป๋าแล้ว ใช้ได้ทั้ง 3 ข้อเลย
                </div>
              ) : (
                <div className="text-sm md:text-base text-[#CBB8A6]">
                  หมุนได้ครั้งเดียว ใช้ให้พอทั้ง 3 ข้อนะ
                </div>
              )}
            </div>
          </div>

          <hr className="border-[#C89D54]/25" />

          {/* 2. Wheel-Only Team Resource HUD (Team 1–4 Bombs & Shields shown EXCLUSIVELY on the Wheel Screen) */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {TEAM_ORDER.map((tid) => {
              const team = teams[tid];
              const mascot = TEAM_MASCOT_MAP[tid];
              const wedgeIdx = spunWedges[tid];
              const hasSpun = typeof wedgeIdx === 'number' && CHRONO_WHEEL_WEDGES[wedgeIdx];
              const isCurrentTurn = currentTurnTeamId === tid;
              const bombs = Math.max(0, chronoQuotas[tid] ?? 0);
              const shields = Math.max(0, chronoShieldInventory[tid] ?? 0);

              return (
                <div
                  key={tid}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 transition ${
                    hasSpun
                      ? 'opacity-100 bg-emerald-950/40 ring-1 ring-emerald-500/45'
                      : isCurrentTurn
                      ? 'opacity-100 bg-[#C89D54]/20 ring-2 ring-[#F6C76A]/80'
                      : 'opacity-70 bg-[#1A1112]/60 ring-1 ring-[#C89D54]/20'
                  }`}
                >
                  <img
                    src={mascot.img}
                    alt={getDisplayTeamLabel(team)}
                    className={`h-14 w-11 object-contain shrink-0 ${
                      hasSpun || isCurrentTurn ? '' : 'grayscale opacity-75'
                    }`}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-sm md:text-base font-black truncate"
                        style={{ color: mascot.color }}
                      >
                        {getDisplayTeamLabel(team)}
                      </span>
                      <span className="text-[11px] font-bold text-[#E5D5C5]/80 shrink-0">
                        {hasSpun ? '✓' : isCurrentTurn && isWheelBusy ? '🎡' : '⏳'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 font-extrabold tabular-nums text-sm md:text-base">
                      <span className="inline-flex items-center gap-1 text-[#FCA5A5]">
                        <BombSvgIcon className="w-4 h-4" />
                        {bombs}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#7DD3FC]">
                        <ShieldSvgIcon className="w-4 h-4" />
                        {shields}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <hr className="border-[#C89D54]/25" />

          {/* 3. Clean 2-Line Legend */}
          <div className="space-y-2.5 text-sm md:text-base">
            <div className="flex items-center gap-3">
              <BombSvgIcon className="w-6 h-6" />
              <div>
                <span className="font-black text-[#FF7B7B]">กับดัก</span>{' '}
                <span className="text-[#E5D5C5]">ไว้ปาใส่ทีมอื่น</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ShieldSvgIcon className="w-6 h-6" />
              <div>
                <span className="font-black text-[#60A5FA]">โล่</span>{' '}
                <span className="text-[#E5D5C5]">กันได้ใบละ 1 ลูก</span>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* PROMINENT CENTER-SCREEN RESULT POP-UP MODAL (Single Clean Cream Parchment Card, Zero Redundant Crimson Box) */}
      {!compact && showOverlayModal && settledTeam && settledWedge && !isAnimating && (
        <div
          onClick={() => setShowOverlayModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-sm p-4 md:p-8 cursor-pointer"
          title="แตะเพื่อปิด"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl rounded-[2.25rem] bg-[#1A1112] border-4 border-[#C89D54] px-7 py-8 md:px-10 md:py-9 text-center shadow-[0_28px_85px_rgba(0,0,0,0.9)] space-y-5 cursor-default"
          >
            {/* 1. Team + Full-Body Character Sprite */}
            <div className="flex flex-col items-center gap-2">
              <img
                src={TEAM_MASCOT_MAP[settledTeam.id].img}
                alt={getDisplayTeamLabel(settledTeam)}
                className="h-32 md:h-40 w-auto object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]"
              />
              <div
                className="text-xl md:text-2xl font-black tracking-wide"
                style={{ color: TEAM_MASCOT_MAP[settledTeam.id].color }}
              >
                {getDisplayTeamLabel(settledTeam)} หมุนได้
              </div>
            </div>

            {/* 2. Massive Bold Gold Reward + Title */}
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-6 text-4xl md:text-6xl font-black tabular-nums text-[#F6C76A] drop-shadow-[0_4px_14px_rgba(246,199,106,0.45)]">
                <span className="inline-flex items-center gap-2">
                  <BombSvgIcon className="w-10 h-10 md:w-12 md:h-12" />
                  +{settledWedge.traps}
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldSvgIcon className="w-10 h-10 md:w-12 md:h-12" />
                  +{settledWedge.shields}
                </span>
              </div>
              <h3
                className="text-3xl md:text-5xl font-black text-[#FFF8EE] leading-tight"
                style={{ fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif" }}
              >
                {settledWedge.name.replace(/\s*\(.*?\)/g, '')}
              </h3>
            </div>

            {/* 3. Single Clean Cream Parchment Description Card (#F3E8D2 / #1E1610) — Zero Duplicate Crimson Box */}
            <div className="rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#C89D54] px-6 py-4 text-lg md:text-2xl font-extrabold leading-relaxed shadow-inner">
              {settledWedge.traps === 0 && settledWedge.shields === 0
                ? 'มือเปล่า! กับดักก็ไม่มี โล่ก็ไม่ได้ น่าสงสารจัง~'
                : settledWedge.shields === 0
                ? `ได้กับดัก ${settledWedge.traps} ลูก แต่ไม่มีโล่สักใบ ระวังตัวด้วยล่ะ~`
                : `ได้กับดัก ${settledWedge.traps} ลูก กับโล่ ${settledWedge.shields} ใบ ใช้ให้พอทั้ง 3 ข้อนะ`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
