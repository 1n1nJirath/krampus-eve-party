import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  CHRONO_GACHA_EFFECTS,
  CHRONO_WHEEL_WEDGES,
} from '../logic/chronoLogic';
import { ChronoGachaEffectId, ChronoSpinResult, Team, TeamId } from '../types/game';
import { soundFX } from '../utils/sound';

interface ChronoWheel12Props {
  lastSpin?: ChronoSpinResult | null;
  teams: Record<TeamId, Team>;
  currentTurnTeamId?: TeamId | null;
  spunWedges?: Partial<Record<TeamId, number>>;
  compact?: boolean;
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

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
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
  teams,
  currentTurnTeamId,
  spunWedges = {},
  compact = false,
}) => {
  const [wheelRotationDeg, setWheelRotationDeg] = useState<number>(0);
  const [arrowAngleDeg, setArrowAngleDeg] = useState<number>(0);
  const [expandedWedgeSpanDeg, setExpandedWedgeSpanDeg] = useState<number>(30);
  const [glitchOffset, setGlitchOffset] = useState<{ x: number; y: number; hue: number }>({
    x: 0,
    y: 0,
    hue: 0,
  });
  const [statusCaption, setStatusCaption] = useState<string | null>(null);
  const [settledSpin, setSettledSpin] = useState<ChronoSpinResult | null>(null);

  const animFrameRef = useRef<number | null>(null);
  const lastAnimatedSpinIdRef = useRef<string | null>(null);
  const lastTickSliceRef = useRef<number>(-1);

  useEffect(() => {
    if (!lastSpin) {
      setSettledSpin(null);
      setStatusCaption(null);
      setArrowAngleDeg(0);
      setExpandedWedgeSpanDeg(30);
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

    const { targetWedgeIndex, gachaEffect } = lastSpin;
    const effectMeta = CHRONO_GACHA_EFFECTS.find((e) => e.id === gachaEffect);
    setSettledSpin(null);
    setArrowAngleDeg(0);
    setExpandedWedgeSpanDeg(30);
    setGlitchOffset({ x: 0, y: 0, hue: 0 });
    setStatusCaption(`🎰 GACHA ENGINE: ${effectMeta?.title || gachaEffect}`);

    const startTime = performance.now();
    const baseTargetRot = getTargetRotationForWedge(targetWedgeIndex, 5);

    const durationByEffect: Record<ChronoGachaEffectId, number> = {
      NORMAL: 3400,
      SPEEDSTER: 1850,
      BOUNCE: 3900,
      SLIDE: 4100,
      TEASE: 4300,
      SNAIL: 5400,
      GLITCH: 3700,
      FAKE_OUT: 4600,
      ARROW_TROLL: 4700,
      ARROW_CHASE: 4900,
      WEDGE_EXPAND: 4600,
    };
    const totalDuration = durationByEffect[gachaEffect] || 3600;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.max(0, Math.min(1, elapsed / totalDuration));

      let currentRot = baseTargetRot * easeOutCubic(t);
      let currentArrow = 0;
      let currentExpandSpan = 30;

      if (gachaEffect === 'NORMAL') {
        currentRot = baseTargetRot * easeOutCubic(t);
      } else if (gachaEffect === 'SPEEDSTER') {
        const fastT = Math.min(1, t * 1.18);
        currentRot = (baseTargetRot + 720) * (1 - Math.pow(1 - fastT, 2.2));
      } else if (gachaEffect === 'BOUNCE') {
        const overshootRot = baseTargetRot + 60; // overshoot by 2 wedges (60 deg)
        if (t < 0.72) {
          const p = t / 0.72;
          currentRot = overshootRot * easeOutCubic(p);
        } else {
          const p = (t - 0.72) / 0.28;
          const dampedBounce = Math.cos(p * Math.PI * 2.5) * (1 - p) * 60;
          currentRot = baseTargetRot + dampedBounce;
          if (p < 0.15) setStatusCaption('🏀 BOUNCE! เลยเป้า 2 ช่อง เด้งถอยกลับ!');
        }
      } else if (gachaEffect === 'SLIDE') {
        const earlyStopRot = baseTargetRot - 90; // stop 3 wedges early
        if (t < 0.65) {
          currentRot = earlyStopRot * easeOutCubic(t / 0.65);
        } else if (t < 0.76) {
          currentRot = earlyStopRot;
          setStatusCaption('🛷 SLIDE... ค้างก่อน 3 ช่อง เตรียมไหล!');
        } else {
          const p = (t - 0.76) / 0.24;
          currentRot = earlyStopRot + 90 * easeInOutQuad(p);
        }
      } else if (gachaEffect === 'TEASE') {
        const borderRot = baseTargetRot - 14.2; // right on the slice divider line
        if (t < 0.68) {
          currentRot = borderRot * easeOutCubic(t / 0.68);
        } else if (t < 0.84) {
          const wobble = Math.sin(((t - 0.68) / 0.16) * Math.PI * 6) * 1.4;
          currentRot = borderRot + wobble;
          setStatusCaption('😰 TEASE... หมิ่นเหม่ตรงเส้นแบ่งช่อง!');
        } else {
          const p = (t - 0.84) / 0.16;
          currentRot = borderRot + 14.2 * easeOutCubic(p);
        }
      } else if (gachaEffect === 'SNAIL') {
        currentRot = baseTargetRot * easeOutQuint(t);
        if (t > 0.45 && t < 0.95) {
          setStatusCaption('🐌 SNAIL... คลานช้าบีบหัวใจสุดขีด!');
        }
      } else if (gachaEffect === 'GLITCH') {
        if (t < 0.65) {
          currentRot = (baseTargetRot - 60) * easeOutCubic(t / 0.65);
        } else if (t < 0.9) {
          const stepIdx = Math.floor(((t - 0.65) / 0.25) * 9);
          const glitchWedges = [-60, 30, -30, 60, -45, 15, -30, 30, 0];
          currentRot = baseTargetRot + (glitchWedges[stepIdx] ?? 0);
          setGlitchOffset({
            x: (stepIdx % 2 === 0 ? 1 : -1) * 5,
            y: (stepIdx % 3 === 0 ? -1 : 1) * 3,
            hue: (stepIdx * 55) % 360,
          });
          setStatusCaption('⚡ SYSTEM GLITCH! วงล้อรวนวาร์ปข้ามช่อง!');
        } else {
          currentRot = baseTargetRot;
          setGlitchOffset({ x: 0, y: 0, hue: 0 });
        }
      } else if (gachaEffect === 'FAKE_OUT') {
        const fakeRot = baseTargetRot - 30; // stop at adjacent wrong wedge
        if (t < 0.58) {
          currentRot = fakeRot * easeOutCubic(t / 0.58);
        } else if (t < 0.82) {
          currentRot = fakeRot;
          setStatusCaption('👹 FAKE OUT! นึกว่าหยุดแล้ว... แต่ครามปุสเตะซ้ำ!');
        } else {
          const p = (t - 0.82) / 0.18;
          currentRot = fakeRot + 30 * easeOutCubic(p);
        }
      } else if (gachaEffect === 'ARROW_TROLL') {
        const wrongRot = baseTargetRot - 60; // wheel stops 2 wedges short (+60 deg away)
        if (t < 0.58) {
          currentRot = wrongRot * easeOutCubic(t / 0.58);
          currentArrow = 0;
        } else if (t < 0.78) {
          const p = (t - 0.58) / 0.2;
          currentRot = wrongRot;
          currentArrow = 60 * easeInOutQuad(p);
          setStatusCaption('🏹 ARROW TROLL! เข็มชี้เดินไปเกี่ยวช่องเป้าหมายเอง!');
        } else {
          const p = (t - 0.78) / 0.22;
          const eased = easeInOutQuad(p);
          currentArrow = 60 * (1 - eased);
          currentRot = wrongRot + 60 * eased;
          setStatusCaption('🏹 เข็มชี้ลากวงล้อกลับมาตรงกลาง!');
        }
      } else if (gachaEffect === 'ARROW_CHASE') {
        if (t < 0.52) {
          currentRot = baseTargetRot * easeOutCubic(t / 0.52);
          currentArrow = 0;
        } else if (t < 0.74) {
          const p = (t - 0.52) / 0.22;
          currentRot = baseTargetRot;
          currentArrow = 120 * easeInOutQuad(p);
          setStatusCaption('🏃‍♂️ ARROW CHASE! เข็มชี้วิ่งหนีรอบวงล้อ!');
        } else {
          const p = (t - 0.74) / 0.26;
          const eased = easeOutCubic(p);
          currentArrow = 120 * (1 - eased);
          currentRot = baseTargetRot + 360 * eased;
          setStatusCaption('🎡 วงล้อหมุนไล่กวดจับเข็มกลับมา!');
        }
      } else if (gachaEffect === 'WEDGE_EXPAND') {
        const offsetRot = baseTargetRot - 42; // wheel stops 42 deg away from target center
        if (t < 0.58) {
          currentRot = offsetRot * easeOutCubic(t / 0.58);
          currentExpandSpan = 30;
        } else {
          const p = (t - 0.58) / 0.42;
          const eased = easeOutCubic(p);
          currentRot = offsetRot;
          currentExpandSpan = 30 + 96 * eased; // expands from 30° to 126° so it swallows top pointer!
          setStatusCaption('🎈 WEDGE EXPAND! ช่องเป้าหมายพองตัวเบียดช่องอื่นจนเข้าใต้เข็ม!');
        }
      }

      // Play subtle tick sound whenever the top pointer crosses a 30-degree slice boundary
      const activeSliceTick = Math.floor(((currentRot - currentArrow + 36000) % 360) / 30);
      if (activeSliceTick !== lastTickSliceRef.current && t < 0.96) {
        lastTickSliceRef.current = activeSliceTick;
        soundFX.playTick(false);
      }

      setWheelRotationDeg(currentRot);
      setArrowAngleDeg(currentArrow);
      setExpandedWedgeSpanDeg(currentExpandSpan);

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        animFrameRef.current = null;
        setGlitchOffset({ x: 0, y: 0, hue: 0 });
        setSettledSpin(lastSpin);
        const landedWedge = CHRONO_WHEEL_WEDGES[targetWedgeIndex];
        setStatusCaption(
          `🎉 ได้รับ "${landedWedge.name}" (${landedWedge.label})!`
        );
        soundFX.playFanfare();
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

  const sizeClass = compact
    ? 'w-[280px] h-[280px] sm:w-[320px] sm:h-[320px]'
    : 'w-[340px] h-[340px] md:w-[440px] md:h-[440px]';

  return (
    <div className="flex flex-col items-center justify-center gap-4 select-none">
      {/* Top Turn / Status Pill */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-center">
        {turnTeam ? (
          <span className="px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-sm md:text-base border-2 border-black shadow-[0_4px_0_#000] animate-pulse">
            🎡 ตาหมุนกงล้อของ: {turnTeam.icon} {turnTeam.name}
          </span>
        ) : (
          <span className="px-4 py-1.5 rounded-full bg-emerald-400 text-slate-950 font-black text-sm md:text-base border-2 border-black shadow-[0_4px_0_#000]">
            ✅ หมุนกงล้อครบทุกทีมแล้ว! พร้อมเข้าสู่รอบที่ 1
          </span>
        )}
        {statusCaption && (
          <span className="px-3.5 py-1 rounded-full bg-slate-900 border-2 border-amber-400/80 text-amber-300 font-mono font-black text-xs md:text-sm shadow">
            {statusCaption}
          </span>
        )}
      </div>

      {/* Circular Radial 12-Wedge SVG Wheel */}
      <div
        className={`relative ${sizeClass} flex items-center justify-center`}
        style={{
          transform: `translate(${glitchOffset.x}px, ${glitchOffset.y}px)`,
          filter: glitchOffset.hue ? `hue-rotate(${glitchOffset.hue}deg)` : undefined,
        }}
      >
        {/* Outer Golden Rim Glow */}
        <div className="pointer-events-none absolute inset-0 rounded-full border-8 border-amber-500/40 shadow-[0_0_65px_rgba(245,158,11,0.35)]" />

        <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible drop-shadow-2xl">
          {/* Outer Metallic Bezel */}
          <circle
            cx="200"
            cy="200"
            r="192"
            fill="#090d16"
            stroke="#f59e0b"
            strokeWidth="6"
          />

          {/* Rotating 12-Slice Pie Group */}
          <g transform={`rotate(${wheelRotationDeg.toFixed(2)} 200 200)`}>
            {sliceAngles.map(({ wedge, startDeg, endDeg, midDeg }) => {
              const isSettledWinner =
                settledSpin && settledSpin.targetWedgeIndex === wedge.index;
              const labelPos = polarToCartesian(200, 200, 128, midDeg);
              const pathD = buildPieSlicePath(200, 200, 38, 184, startDeg, endDeg);

              return (
                <g key={wedge.index}>
                  <path
                    d={pathD}
                    fill={wedge.color}
                    stroke={isSettledWinner ? '#fde047' : '#e2e8f0'}
                    strokeWidth={isSettledWinner ? '4.5' : '2'}
                  />
                  {/* Compact 10-Foot Icon Label Aligned Radially */}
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
                      fill={isSettledWinner ? '#fef08a' : '#ffffff'}
                      fontSize="14.5"
                      fontWeight="900"
                      style={{
                        fontFamily: "'Fredoka', 'Prompt', monospace",
                        textShadow: '0 2px 4px rgba(0,0,0,0.95)',
                      }}
                    >
                      {wedge.label}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Decorative Rim Rivets */}
            {Array.from({ length: 12 }).map((_, i) => {
              const pt = polarToCartesian(200, 200, 188, i * 30);
              return (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r="3.5"
                  fill="#fde047"
                  stroke="#000"
                  strokeWidth="1.2"
                />
              );
            })}
          </g>

          {/* Center Hub Emblem */}
          <circle
            cx="200"
            cy="200"
            r="40"
            fill="#1e1b4b"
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

          {/* Top Pointer Arrow (Supports ARROW_TROLL & ARROW_CHASE rotation around rim) */}
          <g transform={`rotate(${arrowAngleDeg.toFixed(2)} 200 200)`}>
            <polygon
              points="200,32 184,4 216,4"
              fill="#ef4444"
              stroke="#fef08a"
              strokeWidth="3.5"
            />
            <circle cx="200" cy="10" r="4" fill="#fef08a" />
          </g>
        </svg>
      </div>

      {/* Settled Result Popup Banner (Full Hilarious Wedge Name + Inventory Payload) */}
      {settledWedge && settledTeam && (
        <div className="w-full max-w-2xl rounded-3xl bg-gradient-to-r from-amber-950 via-slate-950 to-amber-950 border-4 border-amber-400 px-6 py-4 text-center shadow-[0_0_45px_rgba(245,158,11,0.5)] animate-bounce">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400 text-black font-mono font-black text-xs uppercase mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {settledTeam.icon} {settledTeam.name} • GACHA: {settledSpin?.gachaEffect}
            </span>
          </div>
          <div className="text-2xl md:text-4xl font-black text-white tracking-tight">
            “{settledWedge.name}”
          </div>
          <div className="text-lg md:text-2xl font-mono font-black text-amber-300 mt-1">
            รับเสบียงตลอด 3 ข้อ: 💣 กับดัก {settledWedge.traps} ลูก • 🛡️ โล่ {settledWedge.shields} ใบ
          </div>
        </div>
      )}

      {/* 4-Team Spun Results Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-4xl">
        {(['team1', 'team2', 'team3', 'team4'] as TeamId[]).map((tid) => {
          const t = teams[tid];
          const wIdx = spunWedges[tid];
          const wedge = typeof wIdx === 'number' ? CHRONO_WHEEL_WEDGES[wIdx] : null;
          const isTurn = currentTurnTeamId === tid;
          return (
            <div
              key={tid}
              className={`rounded-2xl p-2.5 border-2 text-center transition-all ${
                isTurn
                  ? 'bg-amber-950/70 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.4)]'
                  : wedge
                  ? 'bg-slate-900/95 border-emerald-400/70'
                  : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <div className="text-xs font-extrabold text-white truncate">
                {t.icon} T{t.number} {t.name}
              </div>
              {wedge ? (
                <div className="mt-1">
                  <div className="text-[11px] font-black text-amber-300 truncate">
                    {wedge.name}
                  </div>
                  <div className="text-sm font-mono font-black text-emerald-300">
                    {wedge.label}
                  </div>
                </div>
              ) : (
                <div className="text-xs font-bold text-slate-400 mt-1.5">
                  {isTurn ? '🎯 กำลังหมุน...' : '⏳ รอคิวหมุน'}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
