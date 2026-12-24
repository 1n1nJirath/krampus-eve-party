import React, { useEffect, useRef, useState } from 'react';
import { TeamId } from '../types/game';
import { DICE_ROLL_MS } from '../logic/gallowsShow';
import { LockIcon, SkullIcon } from './display/gallowsIcons';
import '../styles/dice.css';

export type Dice3DVariant = 'default' | 'krampus' | 'blood' | 'illusion' | TeamId;

/** A die thrown under its cover, as long as the throw in `dice-toss.mp3`. */
const TOSS_MS = 1150;

interface Dice3DCubeProps {
  value: number | null | undefined;
  size?: number;
  label?: string;
  isKrampus?: boolean;
  variant?: Dice3DVariant;
  locked?: boolean;
  arcaneMist?: boolean;
  morphing?: boolean;
  shattering?: boolean;
  cracked?: boolean;
  victoryGlow?: boolean;
  rollKey?: number | string;
  rollMs?: number;
}

const FACE_TRANSFORMS: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  2: { rx: 90, ry: 0 },
  3: { rx: 0, ry: -90 },
  4: { rx: 0, ry: 90 },
  5: { rx: -90, ry: 0 },
  6: { rx: 180, ry: 0 },
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface PaletteSpec {
  faceBg: string;
  pipColor: string;
  acePipColor: string;
  borderColor: string;
  glowShadow: string;
}

const VARIANT_PALETTES: Record<Dice3DVariant, PaletteSpec> = {
  default: {
    faceBg: 'linear-gradient(145deg, #F3E8D2 0%, #D9C49E 100%)',
    pipColor: '#4A0E17',
    acePipColor: '#C89D54',
    borderColor: '#3A2318',
    glowShadow: '0 10px 26px rgba(0,0,0,0.65)',
  },
  krampus: {
    faceBg: 'linear-gradient(145deg, #4A0E17 0%, #1E090D 100%)',
    pipColor: '#F6C76A',
    acePipColor: '#F6C76A',
    borderColor: '#C89D54',
    glowShadow: '0 0 32px rgba(225,29,72,0.55)',
  },
  blood: {
    faceBg: 'radial-gradient(circle at 30% 25%, #991B1B 0%, #4A0E17 58%, #1C0508 100%)',
    pipColor: '#FDE68A',
    acePipColor: '#F6C76A',
    borderColor: '#D4A554',
    glowShadow: '0 0 36px rgba(220,38,38,0.65)',
  },
  illusion: {
    faceBg: 'radial-gradient(circle at 30% 25%, #4C1D95 0%, #240747 58%, #0E041C 100%)',
    pipColor: '#E9D5FF',
    acePipColor: '#C084FC',
    borderColor: '#A855F7',
    glowShadow: '0 0 38px rgba(168,85,247,0.72)',
  },
  team1: {
    faceBg: 'radial-gradient(circle at 28% 24%, #EF4444 0%, #DC2626 48%, #7F1D1D 100%)',
    pipColor: '#FEF3C7',
    acePipColor: '#FDE047',
    borderColor: '#FCA5A5',
    glowShadow: '0 0 28px rgba(220,38,38,0.65)',
  },
  team2: {
    faceBg: 'radial-gradient(circle at 28% 24%, #10B981 0%, #059669 48%, #064E3B 100%)',
    pipColor: '#FEF08A',
    acePipColor: '#FDE047',
    borderColor: '#6EE7B7',
    glowShadow: '0 0 28px rgba(16,185,129,0.62)',
  },
  team3: {
    faceBg: 'radial-gradient(circle at 28% 24%, #F59E0B 0%, #D97706 48%, #78350F 100%)',
    pipColor: '#18100C',
    acePipColor: '#450A0A',
    borderColor: '#FDE68A',
    glowShadow: '0 0 28px rgba(245,158,11,0.65)',
  },
  team4: {
    faceBg: 'radial-gradient(circle at 28% 24%, #38BDF8 0%, #0284C7 48%, #0C4A6E 100%)',
    pipColor: '#F8FAFC',
    acePipColor: '#E0F2FE',
    borderColor: '#BAE6FD',
    glowShadow: '0 0 28px rgba(2,132,199,0.65)',
  },
};

/**
 * True 3D CSS 6-sided tumbling die supporting:
 * - Distinct signature Team 1-4 palettes
 * - Krampus Blood Die (1-3) & Illusion Die (0 hollow rune, 1-3 rune pips, 💀4 skull face)
 * - Chained lock state, swirling violet arcane mist, morphing fire spin, crystal shatter, and defeated cracks
 */
export const Dice3DCube: React.FC<Dice3DCubeProps> = ({
  value,
  size = 84,
  label,
  isKrampus = false,
  variant,
  locked = false,
  arcaneMist = false,
  morphing = false,
  shattering = false,
  cracked = false,
  victoryGlow = false,
  rollKey,
  rollMs = DICE_ROLL_MS,
}) => {
  const resolvedVariant: Dice3DVariant = variant ?? (isKrampus ? 'krampus' : 'default');
  const palette = VARIANT_PALETTES[resolvedVariant] || VARIANT_PALETTES.default;
  const isIllusion = resolvedVariant === 'illusion';

  const [rot, setRot] = useState<{ rx: number; ry: number; rz: number }>({
    rx: -20,
    ry: 26,
    rz: 0,
  });
  const [motion, setMotion] = useState<'hop' | 'toss' | null>(null);
  const isMountedRef = useRef(false);

  useEffect(() => {
    if (typeof value === 'number' && ((value >= 1 && value <= 6) || (isIllusion && value === 0))) {
      // On the Illusion die, value 0 is rendered on face 6 (back face)
      const faceSlot = value === 0 ? 6 : value;
      const target = FACE_TRANSFORMS[faceSlot] || FACE_TRANSFORMS[1];
      setMotion('hop');
      setRot((prev) => ({
        rx: prev.rx + 720 + ((target.rx - (prev.rx % 360) + 360) % 360),
        ry: prev.ry + 1080 + ((target.ry - (prev.ry % 360) + 360) % 360),
        rz: 360,
      }));
      const timer = window.setTimeout(() => setMotion(null), rollMs);
      return () => window.clearTimeout(timer);
    }
    setRot({ rx: -22, ry: 28, rz: 0 });
    if (!locked || !isMountedRef.current) return;
    setMotion('toss');
    const timer = window.setTimeout(() => setMotion(null), TOSS_MS);
    return () => window.clearTimeout(timer);
  }, [value, isIllusion, rollKey]);

  useEffect(() => {
    isMountedRef.current = true;
  }, []);

  const half = size / 2;
  const pipSize = Math.max(8, size * 0.165);

  const renderFaceContent = (faceNum: number) => {
    // Illusion Die Special Face 4: Flaming Crimson 💀4 Skull Emblem
    if (isIllusion && faceNum === 4) {
      return (
        <div
          className="w-full h-full flex flex-col items-center justify-center rounded-xl"
          style={{
            background:
              'radial-gradient(circle at center, rgba(225,29,72,0.55) 0%, rgba(76,29,149,0.2) 65%, transparent 100%)',
          }}
        >
          <span
            className="leading-none drop-shadow-[0_0_12px_rgba(251,113,133,0.95)]"
            style={{ fontSize: size * 0.34 }}
          >
            <SkullIcon />
          </span>
          <span
            className="font-black leading-none text-[#FDE047] drop-shadow-[0_2px_10px_rgba(225,29,72,0.95)] tabular-nums"
            style={{ fontSize: size * 0.34, marginTop: -size * 0.04 }}
          >
            4
          </span>
        </div>
      );
    }

    // Illusion Die Special Face 0 (mapped to slot 6): Cracked Hollow Zero Rune
    if (isIllusion && faceNum === 6) {
      return (
        <div
          className="w-full h-full flex items-center justify-center rounded-xl relative"
          style={{
            background:
              'radial-gradient(circle at center, rgba(56,189,248,0.28) 0%, rgba(15,23,42,0.75) 75%)',
          }}
        >
          <span
            className="font-black tabular-nums leading-none text-[#7DD3FC] drop-shadow-[0_0_14px_rgba(56,189,248,0.9)]"
            style={{
              fontSize: size * 0.56,
              WebkitTextStroke: '2px rgba(224,242,254,0.85)',
            }}
          >
            0
          </span>
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-75"
          >
            <path
              d="M15 20 L38 45 L30 62 L52 84 M82 18 L60 44 L74 66"
              stroke="#BAE6FD"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    }

    const pips = PIP_LAYOUTS[faceNum] || [];
    return (
      <div className="w-full h-full grid grid-cols-3 grid-rows-3 p-2.5">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-center">
            {pips.includes(idx) && (
              <span
                className="rounded-full block"
                style={{
                  width: pipSize,
                  height: pipSize,
                  background: faceNum === 1 ? palette.acePipColor : palette.pipColor,
                  boxShadow:
                    resolvedVariant === 'team3'
                      ? 'inset 0 2px 3px rgba(0,0,0,0.6), 0 1px 1px rgba(255,255,255,0.25)'
                      : '0 0 8px rgba(255,255,255,0.4), inset 0 -2px 3px rgba(0,0,0,0.35)',
                }}
              />
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderFace = (faceNum: number, transform: string) => (
    <div
      key={faceNum}
      className="absolute inset-0 rounded-2xl overflow-hidden"
      style={{
        transform,
        backfaceVisibility: 'hidden',
        background: palette.faceBg,
        border: `3px solid ${palette.borderColor}`,
        boxShadow:
          'inset 0 2px 8px rgba(255,255,255,0.22), inset 0 -6px 14px rgba(0,0,0,0.55)',
      }}
    >
      {renderFaceContent(faceNum)}
    </div>
  );

  return (
    <div className="inline-flex flex-col items-center gap-2 select-none relative">
      <div
        style={{
          width: size,
          height: size,
          perspective: size * 5.2,
          ['--dice-ms' as string]: `${motion === 'toss' ? TOSS_MS : rollMs}ms`,
          filter: victoryGlow
            ? 'drop-shadow(0 0 26px rgba(52,211,153,0.95))'
            : cracked
            ? 'drop-shadow(0 0 22px rgba(225,29,72,0.85)) saturate(0.75)'
            : `drop-shadow(${palette.glowShadow})`,
        }}
        className={`relative transition-transform duration-300 ${
          morphing
            ? 'scale-110 -translate-y-4 animate-pulse'
            : motion
            ? `dice-${motion}`
            : ''
        }`}
      >
        <div
          className="relative w-full h-full"
          style={{
            transformStyle: 'preserve-3d',
            transition: morphing
              ? 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)'
              : `transform ${rollMs}ms cubic-bezier(0.25, 0.5, 0.45, 1)`,
            transform: `rotateX(${rot.rx}deg) rotateY(${rot.ry}deg) rotateZ(${rot.rz}deg)`,
          }}
        >
          {renderFace(1, `translateZ(${half}px)`)}
          {renderFace(6, `rotateX(180deg) translateZ(${half}px)`)}
          {renderFace(3, `rotateY(90deg) translateZ(${half}px)`)}
          {renderFace(4, `rotateY(-90deg) translateZ(${half}px)`)}
          {renderFace(5, `rotateX(90deg) translateZ(${half}px)`)}
          {renderFace(2, `rotateX(-90deg) translateZ(${half}px)`)}
        </div>

        {/* Chained Lock Overlay (Before Krampus Rolls) */}
        {locked && (
          <div className="absolute -inset-3 pointer-events-none flex items-center justify-center z-20">
            <div
              className="absolute inset-0 rounded-3xl animate-pulse"
              style={{
                background:
                  'radial-gradient(circle, rgba(126,34,206,0.42) 0%, rgba(153,27,27,0.34) 55%, transparent 80%)',
              }}
            />
            <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]">
              <line
                x1="10"
                y1="14"
                x2="110"
                y2="106"
                stroke="#94A3B8"
                strokeWidth="7"
                strokeDasharray="10 5"
                strokeLinecap="round"
              />
              <line
                x1="110"
                y1="14"
                x2="10"
                y2="106"
                stroke="#64748B"
                strokeWidth="7"
                strokeDasharray="10 5"
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute w-12 h-12 rounded-full bg-[#1E1014]/95 border-2 border-[#F6C76A] flex items-center justify-center text-2xl shadow-[0_0_20px_rgba(246,199,106,0.85)]">
              <LockIcon />
            </div>
          </div>
        )}

        {/* Swirling Violet Arcane Mist Overlay (Beat 2 Tease) */}
        {arcaneMist && !locked && (
          <div
            className="absolute -inset-5 rounded-full pointer-events-none z-20 animate-spin"
            style={{
              animationDuration: '2.2s',
              background:
                'conic-gradient(from 0deg, rgba(168,85,247,0.0), rgba(192,132,252,0.75), rgba(225,29,72,0.55), rgba(168,85,247,0.0))',
              filter: 'blur(8px)',
            }}
          />
        )}

        {/* Crystal Shatter Flash (Beat 2 Miracle 0) */}
        {shattering && (
          <div
            className="absolute -inset-4 rounded-full pointer-events-none z-30 animate-ping"
            style={{
              background:
                'radial-gradient(circle, rgba(186,230,253,0.95) 0%, rgba(56,189,248,0.45) 55%, transparent 80%)',
            }}
          />
        )}

        {/* Crimson Spiderweb Cracks (Beat 4 Defeated Player Die) */}
        {cracked && (
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none z-20 drop-shadow-[0_0_8px_rgba(225,29,72,0.95)]"
          >
            <path
              d="M50 50 L18 12 M50 50 L85 16 M50 50 L12 72 M50 50 L88 84 M50 50 L50 8 M34 31 L20 44 M68 33 L82 48 M32 62 L46 86"
              stroke="#FB7185"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      {label && (
        <span className="text-xs font-mono font-black text-[#F6C76A]">{label}</span>
      )}
    </div>
  );
};
