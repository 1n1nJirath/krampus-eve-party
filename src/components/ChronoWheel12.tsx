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
import {
  getHackFrame,
  getWheelFit,
  getWheelPose,
  sampleMotion,
  PUMP_STROKES,
  WHEEL_CUES,
  getTrickFrame,
  type TrickFrame,
  type HackFrame,
} from '../logic/spinMotion';
import { soundFX } from '../utils/sound';
import { PointerFace, PointerHunter, WheelTrick } from './WheelTrick';
import { FilmRim, KrampusHead } from './FilmReel';
import { getJunk, WheelHack } from './WheelHack';
import '../styles/cinemaDraw.css';

/** Degrees per ms at which the hum of the wheel is at its loudest. */
const FULL_SPEED = 0.5;

const LIGHT_SLICE = '#E9DFC9';
const WHEEL_SLICE_PALETTE = [
  { bg: LIGHT_SLICE, text: '#1E1610' }, // Blank frame
  { bg: '#8E1620', text: '#FFF6EA' }, // Red-tinted frame
  { bg: '#26201D', text: '#FFF6EA' }, // Night frame
] as const;

/** Ticket stubs are light, so team names need darker inks there than on the dark screen. */
const TEAM_TICKET_INK: Record<TeamId, string> = {
  team1: '#8E1620',
  team2: '#14543B',
  team3: '#6B4208',
  team4: '#124A6E',
};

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

const strokeStyle = (trick: TrickFrame, spinMs: number) =>
  ({ '--stroke': `${Math.round((trick.length * spinMs) / PUMP_STROKES)}ms` }) as React.CSSProperties;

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
  const [hack, setHack] = useState<HackFrame | null>(null);
  const [trick, setTrick] = useState<TrickFrame | null>(null);
  const slideRef = useRef<HTMLDivElement>(null);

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
    setHack(null);
    setTrick(null);
    soundFX.stopHack();
    soundFX.stopWheel();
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

    // During a spin the wheel takes the middle of the stage, as large as it goes with its pointer still
    // in sight. The column it leaves never moves.
    const slide = slideRef.current;
    const column = slide?.parentElement?.getBoundingClientRect();
    const house = slide?.closest('.cd')?.getBoundingClientRect();
    if (slide && column && house && !compact) {
      const fit = getWheelFit(slide.offsetHeight, column, house);
      slide.style.setProperty('--to-centre', `${Math.round(fit.x)}px`);
      slide.style.setProperty('--to-middle', `${Math.round(fit.y)}px`);
      slide.style.setProperty('--fit', fit.scale.toFixed(3));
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
      // The chase leaves the pointer a few turns ahead
      arrow: currentArrowRef.current % 360,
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
    let lastHack: HackFrame | null = null;
    let lastBeat: TrickFrame['beat'] | null = null;
    const cues = [...WHEEL_CUES[gachaEffect]];
    let lastPose = { ...from, elapsed: 0 };
    soundFX.play('wheel-launch');
    const follow = (now: number) => {
      const elapsed = Number(wheelAnimation?.currentTime ?? now - startTime);
      const t = Math.max(0, Math.min(1, elapsed / totalDuration));
      const pose = poseAt(t);

      if (gachaEffect === 'WEDGE_EXPAND' && pose.span > 30) {
        setExpandedWedgeSpanDeg(pose.span);
        const expandStep = Math.floor((pose.span - 30) / 22);
        if (expandStep > lastExpandTickStepRef.current) {
          lastExpandTickStepRef.current = expandStep;
          soundFX.play('wheel-peg');
        }
      }

      const hackFrame = gachaEffect === 'GLITCH' ? getHackFrame(t, totalDuration) : null;
      if (hackFrame && hackFrame.beat !== lastHack?.beat) {
        if (hackFrame.stage !== lastHack?.stage) soundFX.playHack(hackFrame.stage);
        lastHack = hackFrame;
        setHack(hackFrame);
      }

      const trickFrame = getTrickFrame(gachaEffect, t);
      if (trickFrame && trickFrame.beat !== lastBeat) {
        lastBeat = trickFrame.beat;
        setTrick(trickFrame);
      }

      if (cues.length > 0 && t >= cues[0][0]) soundFX.play(cues.shift()![1]);
      if (hackFrame) {
        soundFX.stopWheel();
      } else if (elapsed > lastPose.elapsed) {
        const turned = Math.abs(pose.rot - pose.arrow - (lastPose.rot - lastPose.arrow));
        soundFX.setWheelSpeed(Math.min(1, turned / (elapsed - lastPose.elapsed) / FULL_SPEED));
        lastPose = { rot: pose.rot, arrow: pose.arrow, elapsed };
      }

      // Peg clack every time a wedge boundary crosses the pointer
      const boundaryStep = Math.floor((pose.rot - pose.arrow) / 30);
      if (lastTickStepRef.current === null) {
        lastTickStepRef.current = boundaryStep;
      } else if (boundaryStep !== lastTickStepRef.current && t < 0.99) {
        lastTickStepRef.current = boundaryStep;
        if (!hackFrame) soundFX.play('wheel-peg', { rate: 1.2 - t * 0.35 });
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
      soundFX.play('fanfare');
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
    : 'w-[min(100vh_-_260px,46vw)] h-[min(100vh_-_260px,46vw)] max-w-[760px] max-h-[760px]';

  const spinMs = lastSpin?.durationMs || (lastSpin ? getGachaSpinDurationMs(lastSpin.gachaEffect) : 0);
  const isPointerAwake =
    lastSpin?.gachaEffect === 'ARROW_TROLL' || lastSpin?.gachaEffect === 'ARROW_CHASE';

  const heroTeam = settledTeam || turnTeam || teams.team1;
  const heroMascot = TEAM_MASCOT_MAP[heroTeam.id];

  return (
    <div
      className={`cd relative w-full h-full flex flex-col items-center justify-center gap-3 px-4 md:px-8 py-2 overflow-hidden select-none ${
        hack ? `is-hacked is-${hack.stage}` : ''
      } ${isAnimating && !compact ? 'is-spinning' : ''} ${trick ? 'is-trick' : ''}`}
    >
      <div className="wt-dark" />
      {hack && <WheelHack frame={hack} />}
      {/* Prominent Active Spinner Banner (Issue #10: ตาใครเป็นคนจับ) */}
      {turnTeam && (
        <div className="cd-sign w-full max-w-5xl px-7 py-5 mb-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="cd-title text-2xl md:text-3xl lg:text-4xl">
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
              className="cd-cta px-6 py-2.5 font-black text-base md:text-lg cursor-pointer disabled:cursor-default"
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

      <div className="wt-row flex-1 min-h-0 w-full flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-12 overflow-hidden">
      {/* LEFT COLUMN: Title Header + 12-Slice Gothic Trap Wheel */}
      <div className="flex flex-col items-start justify-center gap-3 shrink-0">
        {/* Top-Left Storybook Header (Matching Reference Image 1) */}
        <div className="wt-aside flex flex-wrap items-end justify-between w-full gap-3 pl-1">
          <div>
            <div className="text-xs md:text-sm font-bold tracking-wide text-[#E7BE6A]">
              {ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}
            </div>
            <h2 className="cd-title text-4xl md:text-5xl text-[#FFF8EE]">
              วงล้อกับดัก
            </h2>
          </div>
        </div>

      {/* 12-frame film reel */}
        <div ref={slideRef} className="wt-slide relative flex items-end justify-center gap-2 max-w-full">
        <div
          className={`wt-stage relative ${wheelViewportClass} shrink-0 flex items-center justify-center ${
            trick && lastSpin ? `is-${lastSpin.gachaEffect} is-${trick.beat}` : ''
          }`}
          style={trick ? strokeStyle(trick, spinMs) : undefined}
        >
          {trick && lastSpin && (
            <WheelTrick
              layer="behind"
              effect={lastSpin.gachaEffect}
              frame={trick}
              spinMs={spinMs}
              targetWedgeIndex={lastSpin.targetWedgeIndex}
            />
          )}
          {/* Reel flange */}
          <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible drop-shadow-[0_18px_30px_rgba(0,0,0,0.65)]">
            <circle cx="200" cy="200" r="204" fill="#8D8576" stroke="#3B3632" strokeWidth="3" />
            <circle cx="200" cy="200" r="199" fill="#15110F" />
            <g className="wt-bulbs">
              {[0, 1].map((half) => (
                <g key={half}>
                  {Array.from({ length: 18 }, (_, i) => {
                    const { x, y } = polarToCartesian(200, 200, 201.5, (i * 2 + half) * 10);
                    return <circle key={i} cx={x} cy={y} r="3.4" />;
                  })}
                </g>
              ))}
            </g>
          </svg>

          {/* The wheel and the pointer each get their own layer, so a spin only moves finished pictures */}
          <div ref={wheelLayerRef} className="absolute inset-0 will-change-transform">
            <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible">
              {sliceAngles.map(({ wedge, startDeg, endDeg, midDeg }) => {
                const isJunk = hack?.stage === 'hacked';
                const palette = WHEEL_SLICE_PALETTE[wedge.index % 3];
                const isSettledWinner =
                  settledWedgeIndex !== null && settledWedgeIndex === wedge.index;
                const sliceSpan = endDeg - startDeg;
                const pathD = buildPieSlicePath(200, 200, 44, 184, startDeg, endDeg);

                // Tangential outer-rim alignment: rotate(midDeg) aligns upright along the outer perimeter
                // (since polarToCartesian measures midDeg clockwise from 12 o'clock, equivalent to standard midAngle + 90deg).
                // An inflated wedge has room for bigger pictures
                const grow = 1 + Math.max(0, Math.min(1, (sliceSpan - 30) / 150)) * 0.9;
                const bombPos = polarToCartesian(200, 200, 152 - (grow - 1) * 6, midDeg);
                const shieldPos = polarToCartesian(200, 200, 114 - (grow - 1) * 14, midDeg);
                const isLightSlice = palette.bg === LIGHT_SLICE;
                const textStroke = isLightSlice ? 'rgba(233,223,201,0.9)' : 'rgba(18,13,13,0.92)';

                return (
                  <g key={wedge.index}>
                    <path
                      d={pathD}
                      fill={palette.bg}
                      stroke={isSettledWinner ? '#F6C76A' : '#15110F'}
                      strokeWidth={isSettledWinner ? '6' : '4'}
                    />
                    {sliceSpan >= 14 && (
                      <>
                        {/* Outer Rim Row: Bomb Icon + Trap Count (Tangentially Aligned) */}
                        <g
                          transform={`translate(${bombPos.x.toFixed(2)}, ${bombPos.y.toFixed(2)}) rotate(${midDeg.toFixed(2)}) scale(${grow.toFixed(3)})`}
                        >
                          <g transform="translate(-23, -11) scale(0.86)">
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
                            x="8"
                            y="1"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={palette.text}
                            stroke={textStroke}
                            strokeWidth="3.2"
                            paintOrder="stroke"
                            fontSize={wedge.traps >= 10 ? '18' : '22'}
                            fontWeight="900"
                            style={{
                              fontFamily: "'IBM Plex Sans Thai Looped', sans-serif",
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {isJunk ? getJunk(hack.beat, wedge.index) : wedge.traps}
                          </text>
                        </g>

                        {/* Inner Rim Row: Shield Icon + Shield Count (Tangentially Aligned) */}
                        <g
                          transform={`translate(${shieldPos.x.toFixed(2)}, ${shieldPos.y.toFixed(2)}) rotate(${midDeg.toFixed(2)}) scale(${grow.toFixed(3)})`}
                        >
                          <g transform="translate(-20, -9.5) scale(0.78)">
                            <path
                              d="M12 2.5 L20 6 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V6 L12 2.5 Z"
                              fill="#4A90D9"
                              stroke="#FFFFFF"
                              strokeWidth="1.6"
                              strokeLinejoin="round"
                            />
                          </g>
                          <text
                            x="8"
                            y="1"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={palette.text}
                            stroke={textStroke}
                            strokeWidth="3"
                            paintOrder="stroke"
                            fontSize="20"
                            fontWeight="900"
                            style={{
                              fontFamily: "'IBM Plex Sans Thai Looped', sans-serif",
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {isJunk ? getJunk(hack.beat, wedge.index + 12) : wedge.shields}
                          </text>
                        </g>
                      </>
                    )}
                  </g>
                );
              })}

              <FilmRim />
            </svg>
          </div>

          <svg viewBox="0 0 400 400" className="absolute inset-0 w-full h-full overflow-visible">
            {/* Spindle: stays still while the reel turns */}
            <circle cx="200" cy="200" r="46" fill="#8D8576" stroke="#15110F" strokeWidth="4" />
            <circle cx="200" cy="200" r="38" fill="#15110F" />
            <g transform="translate(200 202) scale(0.82)">
              <KrampusHead fill="#C8202C" cut="#F6C76A" />
            </g>
          </svg>

          {/* Pointer: one of Krampus's horns */}
          <div ref={arrowLayerRef} className="absolute inset-0 will-change-transform">
            <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible">
              {trick && lastSpin?.gachaEffect === 'ARROW_CHASE' && <PointerHunter beat={trick.beat} />}
              <g className={`wt-pointer ${isPointerAwake && trick ? `is-alive is-${trick.beat}` : ''}`}>
              <path
                d="M181 -16C184 4 191 22 200 36 209 22 216 4 219 -16z"
                fill="#E8B64C"
                stroke="#2A1606"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M184 -5c10 5 22 5 32 0M188 8c8 4 16 4 24 0M193 20c5 3 9 3 14 0"
                fill="none"
                stroke="#7A4F16"
                strokeWidth="2.5"
              />
              {isPointerAwake && trick && <PointerFace beat={trick.beat} />}
              </g>
            </svg>
          </div>
          {trick && lastSpin && (
            <WheelTrick
              layer="front"
              effect={lastSpin.gachaEffect}
              frame={trick}
              spinMs={spinMs}
              targetWedgeIndex={lastSpin.targetWedgeIndex}
            />
          )}
        </div>

        </div>
      </div>

      {/* RIGHT COLUMN: Full-Body Character Hero + 4-Team Spin Status (NO Resource Counts on /display) */}
      {!compact && (
        <div className="w-full max-w-md lg:max-w-lg min-w-0 cd-card wt-aside flex flex-col justify-center gap-5 p-8 text-[#FFF8EE]">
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
                  <span className="text-emerald-300">หมุนครบทุกแก๊งแล้ว!</span>
                )}
              </div>

              <div className="cd-title text-3xl md:text-[42px] text-[#F6C76A]">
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

          <hr className="border-[#857C69]/60" />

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
                  className={`cd-ticket flex items-center gap-3 px-5 py-2.5 ${
                    hasSpun ? '' : isCurrentTurn ? 'is-turn' : 'is-waiting'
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
                        style={{ color: hasSpun || isCurrentTurn ? TEAM_TICKET_INK[tid] : '#1E1610' }}
                      >
                        {getDisplayTeamLabel(team)}
                      </span>
                      <span className="text-sm font-black shrink-0">
                        {hasSpun ? '✓' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 font-extrabold tabular-nums text-sm md:text-base">
                      <span className="inline-flex items-center gap-1">
                        <BombSvgIcon className="w-4 h-4" />
                        {bombs}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldSvgIcon className="w-4 h-4" />
                        {shields}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <hr className="border-[#857C69]/60" />

          {/* 3. Clean 2-Line Legend */}
          <div className="space-y-2.5 text-sm md:text-base">
            <div className="flex items-center gap-3">
              <BombSvgIcon className="w-6 h-6" />
              <div>
                <span className="font-black text-[#FF7B7B]">กับดัก</span>{' '}
                <span className="text-[#E5D5C5]">ไว้ปาใส่แก๊งอื่น</span>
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

      {/* Result: a title card on a strip of film */}
      {!compact && showOverlayModal && settledTeam && settledWedge && !isAnimating && (
        <div
          onClick={() => setShowOverlayModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 md:p-8 cursor-pointer"
          title="แตะเพื่อปิด"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cd-film w-full max-w-3xl cursor-default"
          >
            <div className="cd-card my-5 px-8 py-8 md:px-12 text-center space-y-5">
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
              <div className="flex items-center justify-center gap-6 text-4xl md:text-6xl font-black tabular-nums text-[#F6C76A] ">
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
                className="cd-title text-4xl md:text-6xl text-[#FFF8EE]"
              >
                {settledWedge.name.replace(/\s*\(.*?\)/g, '')}
              </h3>
            </div>

            {/* 3. What it means */}
            <div className="bg-[#E9DFC9] text-[#1E1610] px-6 py-4 text-lg md:text-2xl font-extrabold leading-relaxed">
              {settledWedge.traps === 0 && settledWedge.shields === 0
                ? 'มือเปล่า! กับดักก็ไม่มี โล่ก็ไม่ได้ น่าสงสารจัง~'
                : settledWedge.shields === 0
                ? `ได้กับดัก ${settledWedge.traps} ลูก แต่ไม่มีโล่สักใบ ระวังตัวด้วยล่ะ~`
                : `ได้กับดัก ${settledWedge.traps} ลูก กับโล่ ${settledWedge.shields} ใบ ใช้ให้พอทั้ง 3 ข้อนะ`}
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
