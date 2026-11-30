import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  CHRONO_WHEEL_WEDGES,
  getGachaSpinDurationMs,
} from '../logic/chronoLogic';
import {
  ChronoSpinResult,
  ChronoSpinStatus,
  DisplayMode,
  Team,
  TeamId,
} from '../types/game';
import { soundFX } from '../utils/sound';

interface ChronoWheel12Props {
  lastSpin?: ChronoSpinResult | null;
  spinStatus?: ChronoSpinStatus;
  teams: Record<TeamId, Team>;
  currentTurnTeamId?: TeamId | null;
  spunWedges?: Partial<Record<TeamId, number>>;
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

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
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
  onTriggerSpin,
  onSettleSpin,
  displayMode = 'projector',
  compact = false,
  isDemoOpen = false,
}) => {
  const wheelGroupRef = useRef<SVGGElement | null>(null);
  const arrowGroupRef = useRef<SVGGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [expandedWedgeSpanDeg, setExpandedWedgeSpanDeg] = useState<number>(30);
  const [settledSpin, setSettledSpin] = useState<ChronoSpinResult | null>(null);
  const [showOverlayModal, setShowOverlayModal] = useState<boolean>(false);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);

  const animFrameRef = useRef<number | null>(null);
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAnimatedSpinIdRef = useRef<string | null>(null);
  const lastTickStepRef = useRef<number | null>(null);
  const lastExpandTickStepRef = useRef<number>(0);
  const currentRotRef = useRef<number>(0);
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

  useEffect(() => {
    return () => {
      if (overlayTimerRef.current) {
        clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!lastSpin) {
      setSettledSpin(null);
      setShowOverlayModal(false);
      setIsAnimating(false);
      setExpandedWedgeSpanDeg(30);
      if (wheelGroupRef.current) {
        wheelGroupRef.current.setAttribute('transform', 'rotate(0 200 200)');
      }
      if (arrowGroupRef.current) {
        arrowGroupRef.current.setAttribute('transform', 'rotate(0 200 200)');
      }
      if (containerRef.current) {
        containerRef.current.style.transform = 'translate(0px, 0px)';
        containerRef.current.style.filter = '';
      }
      return;
    }

    if (lastAnimatedSpinIdRef.current === lastSpin.spinId) {
      return;
    }
    lastAnimatedSpinIdRef.current = lastSpin.spinId;

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }

    const { targetWedgeIndex, gachaEffect } = lastSpin;
    setSettledSpin(null);
    setShowOverlayModal(false);
    setIsAnimating(true);
    setExpandedWedgeSpanDeg(30);
    lastTickStepRef.current = null;
    lastExpandTickStepRef.current = 0;

    if (arrowGroupRef.current) {
      arrowGroupRef.current.setAttribute('transform', 'rotate(0 200 200)');
    }
    if (containerRef.current) {
      containerRef.current.style.transform = 'translate(0px, 0px)';
      containerRef.current.style.filter = '';
    }

    const startTime = performance.now();
    const baseTargetRot = getTargetRotationForWedge(targetWedgeIndex, 6);
    const totalDuration = lastSpin.durationMs || getGachaSpinDurationMs(gachaEffect);

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.max(0, Math.min(1, elapsed / totalDuration));

      let currentRot = baseTargetRot * easeOutCubic(t);
      let currentArrow = 0;
      let currentExpandSpan = 30;
      let gx = 0;
      let gy = 0;
      let ghue = 0;

      if (gachaEffect === 'NORMAL') {
        currentRot = baseTargetRot * easeOutCubic(t);
      } else if (gachaEffect === 'SPEEDSTER') {
        const fastT = Math.min(1, t * 1.16);
        currentRot = (baseTargetRot + 720) * (1 - Math.pow(1 - fastT, 2.35));
      } else if (gachaEffect === 'BOUNCE') {
        const overshootRot = baseTargetRot + 60; // overshoot by 2 wedges (60 deg)
        if (t < 0.72) {
          const p = t / 0.72;
          currentRot = overshootRot * easeOutCubic(p);
        } else {
          const p = (t - 0.72) / 0.28;
          const spring = Math.cos(p * Math.PI * 2.5) * Math.pow(1 - p, 1.65) * 60;
          currentRot = baseTargetRot + spring;
        }
      } else if (gachaEffect === 'SLIDE') {
        const earlyStopRot = baseTargetRot - 90; // stop 3 wedges early (90 deg)
        if (t < 0.64) {
          currentRot = earlyStopRot * easeOutCubic(t / 0.64);
        } else if (t < 0.76) {
          currentRot = earlyStopRot;
        } else {
          const p = (t - 0.76) / 0.24;
          currentRot = earlyStopRot + 90 * easeInOutCubic(p);
        }
      } else if (gachaEffect === 'TEASE') {
        const borderRot = baseTargetRot - 14.3;
        if (t < 0.68) {
          currentRot = borderRot * easeOutCubic(t / 0.68);
        } else if (t < 0.85) {
          const wobble = Math.sin(((t - 0.68) / 0.17) * Math.PI * 6) * 1.3;
          currentRot = borderRot + wobble;
        } else {
          const p = (t - 0.85) / 0.15;
          currentRot = borderRot + 14.3 * easeOutCubic(p);
        }
      } else if (gachaEffect === 'SNAIL') {
        currentRot = baseTargetRot * easeOutQuint(t);
      } else if (gachaEffect === 'GLITCH') {
        if (t < 0.65) {
          currentRot = (baseTargetRot - 60) * easeOutCubic(t / 0.65);
        } else if (t < 0.9) {
          const stepIdx = Math.floor(((t - 0.65) / 0.25) * 9);
          const glitchWedges = [-60, 30, -30, 60, -45, 15, -30, 30, 0];
          currentRot = baseTargetRot + (glitchWedges[stepIdx] ?? 0);
          gx = (stepIdx % 2 === 0 ? 1 : -1) * 5;
          gy = (stepIdx % 3 === 0 ? -1 : 1) * 3;
          ghue = (stepIdx * 55) % 360;
        } else {
          currentRot = baseTargetRot;
        }
      } else if (gachaEffect === 'FAKE_OUT') {
        const fakeRot = baseTargetRot - 30;
        if (t < 0.56) {
          currentRot = fakeRot * easeOutCubic(t / 0.56);
        } else if (t < 0.8) {
          currentRot = fakeRot;
        } else {
          const p = (t - 0.8) / 0.2;
          currentRot = fakeRot + 30 * easeOutCubic(p);
        }
      } else if (gachaEffect === 'ARROW_TROLL') {
        const wrongRot = baseTargetRot - 60;
        if (t < 0.58) {
          currentRot = wrongRot * easeOutCubic(t / 0.58);
          currentArrow = 0;
        } else if (t < 0.78) {
          const p = (t - 0.58) / 0.2;
          currentRot = wrongRot;
          currentArrow = 60 * easeInOutCubic(p);
        } else {
          const p = (t - 0.78) / 0.22;
          const eased = easeInOutCubic(p);
          currentArrow = 60 * (1 - eased);
          currentRot = wrongRot + 60 * eased;
        }
      } else if (gachaEffect === 'ARROW_CHASE') {
        if (t < 0.52) {
          currentRot = baseTargetRot * easeOutCubic(t / 0.52);
          currentArrow = 0;
        } else if (t < 0.74) {
          const p = (t - 0.52) / 0.22;
          currentRot = baseTargetRot;
          currentArrow = 120 * easeInOutCubic(p);
        } else {
          const p = (t - 0.74) / 0.26;
          const eased = easeOutCubic(p);
          currentArrow = 120 * (1 - eased);
          currentRot = baseTargetRot + 360 * eased;
        }
      } else if (gachaEffect === 'WEDGE_EXPAND') {
        // Far-Away Squeeze: wheel initially stops on a decoy wedge 5 wedges (150°) away from targetWedgeIndex
        const farDecoyOffsetDeg = 150;
        const farStopRot = baseTargetRot - farDecoyOffsetDeg;
        if (t < 0.55) {
          currentRot = farStopRot * easeOutCubic(t / 0.55);
          currentExpandSpan = 30;
        } else if (t < 0.64) {
          currentRot = farStopRot;
          currentExpandSpan = 30;
        } else {
          const p = (t - 0.64) / 0.36;
          const eased = easeInOutCubic(p);
          currentRot = farStopRot + 45 * eased;
          currentExpandSpan = 30 + 288 * eased; // 30° -> 318°
        }
      }

      // Direct 60fps SVG DOM transform mutation
      currentRotRef.current = currentRot;
      if (wheelGroupRef.current) {
        wheelGroupRef.current.setAttribute(
          'transform',
          `rotate(${currentRot.toFixed(2)} 200 200)`
        );
      }
      if (arrowGroupRef.current) {
        arrowGroupRef.current.setAttribute(
          'transform',
          `rotate(${currentArrow.toFixed(2)} 200 200)`
        );
      }
      if (containerRef.current) {
        containerRef.current.style.transform =
          gx !== 0 || gy !== 0 ? `translate(${gx}px, ${gy}px)` : 'translate(0px, 0px)';
        containerRef.current.style.filter = ghue !== 0 ? `hue-rotate(${ghue}deg)` : '';
      }

      if (gachaEffect === 'WEDGE_EXPAND' && t >= 0.64) {
        setExpandedWedgeSpanDeg(currentExpandSpan);
        const expandStep = Math.floor((currentExpandSpan - 30) / 22);
        if (expandStep > lastExpandTickStepRef.current) {
          lastExpandTickStepRef.current = expandStep;
          soundFX.playWheelClack(0.35);
        }
      }

      // Mechanical peg clack ("แตกๆๆๆ") every time a 30° wedge boundary crosses the pointer
      const continuousBoundaryStep = Math.floor((currentRot - currentArrow) / 30);
      if (lastTickStepRef.current === null) {
        lastTickStepRef.current = continuousBoundaryStep;
      } else if (continuousBoundaryStep !== lastTickStepRef.current && t < 0.99) {
        lastTickStepRef.current = continuousBoundaryStep;
        const speedFactor = Math.max(0.15, 1 - t);
        soundFX.playWheelClack(speedFactor);
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        animFrameRef.current = null;
        if (containerRef.current) {
          containerRef.current.style.transform = 'translate(0px, 0px)';
          containerRef.current.style.filter = '';
        }
        setIsAnimating(false);
        setSettledSpin(lastSpin);
        setShowOverlayModal(true);
        soundFX.playFanfare();
        if (onSettleSpinRef.current) {
          onSettleSpinRef.current();
        }
        // Auto-hide the temporary floating overlay modal after 3.8s so the wheel stays unobstructed
        overlayTimerRef.current = setTimeout(() => {
          setShowOverlayModal(false);
          overlayTimerRef.current = null;
        }, 3800);
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [lastSpin]);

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

  const settledWedge =
    settledSpin !== null ? CHRONO_WHEEL_WEDGES[settledSpin.targetWedgeIndex] : null;
  const settledTeam = settledSpin ? teams[settledSpin.teamId] : null;
  const turnTeam = currentTurnTeamId ? teams[currentTurnTeamId] : null;
  const isWheelBusy = isAnimating || spinStatus === 'SPINNING' || isDemoOpen;

  // Strict Fit-to-Viewport sizing: centered inside 100vh with zero vertical clipping
  const wheelViewportClass = compact
    ? 'w-[250px] h-[250px] sm:w-[290px] sm:h-[290px]'
    : isTvMode
    ? 'w-[min(74vh,74vw)] h-[min(74vh,74vw)]'
    : 'w-[min(78vh,78vw)] h-[min(78vh,78vw)]';

  // Boost radial font size by +15% in TV Mode for 10-foot readability
  const radialLabelFontSize = isTvMode ? '16.8' : '14.6';

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden select-none">
      {/* Minimal Corner Active-Team Indicator & Spin Trigger Button (Top-Left, Zero Vertical Push) */}
      <div className="absolute top-2 left-2 z-30 flex flex-wrap items-center gap-2.5">
        {turnTeam ? (
          <div
            className={`px-4 py-2 rounded-2xl border-2 flex items-center gap-2 ${
              isProjectorMode
                ? 'bg-black border-amber-400 text-amber-300'
                : 'bg-slate-950/90 border-amber-400 text-amber-300 shadow-lg'
            } ${isTvMode ? 'text-base md:text-xl' : 'text-sm md:text-base'} font-black`}
          >
            <span>🎡 คิวหมุน:</span>
            <span className="text-white">
              {turnTeam.icon} T{turnTeam.number} {turnTeam.name}
            </span>
          </div>
        ) : (
          <div
            className={`px-4 py-2 rounded-2xl border-2 bg-emerald-950 border-emerald-400 text-emerald-300 ${
              isTvMode ? 'text-base md:text-xl' : 'text-sm md:text-base'
            } font-black`}
          >
            ✅ หมุนครบทุกทีมแล้ว
          </div>
        )}

        {turnTeam && onTriggerSpin && (
          <button
            type="button"
            disabled={isWheelBusy}
            onClick={() => {
              setShowOverlayModal(false);
              onTriggerSpin(turnTeam.id);
            }}
            className={`px-5 py-2 rounded-2xl border-2 font-black transition active:scale-95 cursor-pointer disabled:opacity-40 ${
              isProjectorMode
                ? 'bg-amber-400 hover:bg-amber-300 text-black border-white'
                : 'bg-gradient-to-r from-red-600 via-amber-500 to-red-600 hover:from-red-500 hover:to-amber-400 text-white border-yellow-200 shadow-lg'
            } ${isTvMode ? 'text-base md:text-xl' : 'text-sm md:text-base'}`}
          >
            {isDemoOpen
              ? '📖 รอปิดหน้าต่างกติกา/Demo...'
              : isWheelBusy
              ? '🎡 กำลังหมุน...'
              : '🎡 หมุนวงล้อ (Space)'}
          </button>
        )}
      </div>

      {/* Centered Responsive SVG Radial Pie Wheel */}
      <div
        ref={containerRef}
        className={`relative ${wheelViewportClass} shrink-0 flex items-center justify-center`}
      >
        {/* Outer Rim Accent (Projector Mode disables soft glows so lines stay razor-sharp in bright rooms) */}
        {!isProjectorMode && (
          <div className="pointer-events-none absolute inset-0 rounded-full border-4 border-amber-500/35 shadow-[0_0_50px_rgba(245,158,11,0.28)]" />
        )}

        <svg
          viewBox="0 0 400 400"
          className={`w-full h-full overflow-visible ${
            isProjectorMode ? '' : 'drop-shadow-2xl'
          }`}
        >
          {/* Outer Metallic Bezel */}
          <circle
            cx="200"
            cy="200"
            r="192"
            fill="#05070c"
            stroke="#facc15"
            strokeWidth={isProjectorMode ? '7' : '6'}
          />

          {/* Rotating 12-Slice Pie Group (Driven directly by 60fps rAF ref) */}
          <g
            ref={wheelGroupRef}
            transform={`rotate(${currentRotRef.current.toFixed(2)} 200 200)`}
          >
            {sliceAngles.map(({ wedge, startDeg, endDeg, midDeg }) => {
              const isSettledWinner =
                settledSpin && settledSpin.targetWedgeIndex === wedge.index;
              const sliceSpan = endDeg - startDeg;
              const labelPos = polarToCartesian(200, 200, 126, midDeg);
              const pathD = buildPieSlicePath(200, 200, 38, 184, startDeg, endDeg);

              return (
                <g key={wedge.index}>
                  <path
                    d={pathD}
                    fill={wedge.color}
                    stroke={
                      isSettledWinner
                        ? '#fde047'
                        : isProjectorMode
                        ? '#ffffff'
                        : '#e2e8f0'
                    }
                    strokeWidth={
                      isSettledWinner ? '5' : isProjectorMode ? '3' : '2.2'
                    }
                  />
                  {/* High-Contrast Radial Icon Label (💣X 🛡️Y) */}
                  {sliceSpan >= 8 && (
                    <g
                      transform={`translate(${labelPos.x.toFixed(2)}, ${labelPos.y.toFixed(
                        2
                      )}) rotate(${(midDeg - 90).toFixed(2)})`}
                    >
                      <text
                        x="0"
                        y="0"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={isSettledWinner ? '#fde047' : '#ffffff'}
                        fontSize={radialLabelFontSize}
                        fontWeight="900"
                        style={{
                          fontFamily: "'Fredoka', 'Prompt', monospace",
                          textShadow: isProjectorMode
                            ? '0 2px 0 #000000'
                            : '0 2px 4px rgba(0,0,0,0.95)',
                        }}
                      >
                        {wedge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Decorative Rim Pegs / Rivets */}
            {sliceAngles.map(({ startDeg }, i) => {
              const pt = polarToCartesian(200, 200, 188, startDeg);
              return (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={isProjectorMode ? '4' : '3.5'}
                  fill="#fde047"
                  stroke="#000000"
                  strokeWidth="1.5"
                />
              );
            })}
          </g>

          {/* Center Hub Emblem */}
          <circle
            cx="200"
            cy="200"
            r="40"
            fill="#110e20"
            stroke="#facc15"
            strokeWidth="5"
          />
          <text
            x="200"
            y="202"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="26"
          >
            👹
          </text>

          {/* Top Pointer Arrow (Driven directly by 60fps rAF ref) */}
          <g ref={arrowGroupRef} transform="rotate(0 200 200)">
            <polygon
              points="200,34 182,4 218,4"
              fill="#ef4444"
              stroke="#fef08a"
              strokeWidth="4"
            />
            <circle cx="200" cy="10" r="4.5" fill="#fef08a" />
          </g>
        </svg>
      </div>

      {/* Temporary Centered Floating Result Overlay Modal (Appears on SETTLED, never pushes wheel) */}
      {showOverlayModal && settledWedge && settledTeam && (
        <div
          onClick={() => setShowOverlayModal(false)}
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 px-4 cursor-pointer"
          title="คลิกเพื่อปิดหน้าต่างผลลัพธ์"
        >
          <div
            className={`relative max-w-xl w-full rounded-3xl px-8 py-6 text-center ${
              isProjectorMode
                ? 'bg-black border-4 border-amber-400'
                : 'bg-slate-950/95 border-4 border-amber-400 shadow-[0_0_60px_rgba(245,158,11,0.55)]'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowOverlayModal(false)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div
              className={`inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-amber-400 text-black font-mono font-black uppercase mb-3 ${
                isTvMode ? 'text-sm md:text-base' : 'text-xs md:text-sm'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {settledTeam.icon} T{settledTeam.number} {settledTeam.name}
              </span>
            </div>

            <div
              className={`font-black text-white tracking-tight whitespace-nowrap ${
                isTvMode ? 'text-3xl md:text-5xl' : 'text-2xl md:text-4xl'
              }`}
            >
              “{settledWedge.name}”
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <span
                className={`inline-flex items-center gap-2 font-mono font-black text-amber-300 bg-black rounded-2xl py-2.5 px-5 border-2 border-amber-400 whitespace-nowrap ${
                  isTvMode ? 'text-xl md:text-3xl' : 'text-lg md:text-2xl'
                }`}
              >
                💣 กับดัก: {settledWedge.traps} อัน
              </span>
              <span
                className={`inline-flex items-center gap-2 font-mono font-black text-sky-300 bg-black rounded-2xl py-2.5 px-5 border-2 border-sky-400 whitespace-nowrap ${
                  isTvMode ? 'text-xl md:text-3xl' : 'text-lg md:text-2xl'
                }`}
              >
                🛡️ โล่: {settledWedge.shields} อัน
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
