import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId, TeamSubmission } from '../types/game';
import { TEAM_ORDER, getActiveTeamIds, scoreChronoTeam } from '../data/initialData';
import { getChronoBrutalEventMeta } from '../logic/chronoLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { soundFX } from '../utils/sound';
import '../styles/manorElements.css';

interface Game2CinemaDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  submissions: Partial<Record<TeamId, TeamSubmission>>;
  getAuthoritativeNow: () => number;
}

const HOUSE_ACCENT: Record<TeamId, string> = {
  team1: '#FCA5A5',
  team2: '#6EE7B7',
  team3: '#FDE68A',
  team4: '#7DD3FC',
};

const HOUSE_FALLBACK: Record<TeamId, string> = {
  team1: 'Crimson',
  team2: 'Emerald',
  team3: 'Aurum',
  team4: 'Frostbite',
};

function shortHouseLabel(team: Team | undefined, tid: TeamId): string {
  if (team) return getDisplayTeamLabel(team);
  const num = Number(tid.replace('team', '')) || 1;
  return `Team ${num}`;
}

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function extractQuestionNumber(round: RoundConfig): number {
  const m = String(round.presetId || round.id || '').match(/(\d+)/);
  const num = m ? parseInt(m[1], 10) : 1;
  return ((Math.max(1, num) - 1) % 3) + 1;
}

interface TimelinePin {
  tid: TeamId;
  year: number;
  pct: number;
  delta: number;
  label: string;
  charSrc: string;
  accent: string;
  tier: number;
}

export const Game2CinemaDisplay: React.FC<Game2CinemaDisplayProps> = ({
  round,
  teams,
  submissions,
  getAuthoritativeNow,
}) => {
  const [customBgFailed, setCustomBgFailed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const timeUpKeyRef = useRef<string | null>(null);

  const chronoSub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const partNum = chronoSub === 'CHRONO_SUB1_CLASSIC' ? 1 : chronoSub === 'CHRONO_SUB2_TRAP' ? 2 : 3;
  const questionNumber = extractQuestionNumber(round);
  const isRevealed = round.status === 'REVEALED';
  const isActive = round.status === 'ACTIVE';
  const isQuestionRevealed = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const unitText = round.yearUnit === 'BE' ? 'พ.ศ.' : 'ค.ศ.';
  const activeBrutalEvent =
    chronoSub === 'CHRONO_SUB2_TRAP' ? getChronoBrutalEventMeta(round.chronoActiveEvent) : null;

  const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2520 : 1980);
  const maxY = round.yearMax ?? (round.yearUnit === 'BE' ? 2569 : 2026);
  const midY = Math.round((minY + maxY) / 2);
  const span = Math.max(1, maxY - minY);
  const targetPct = Math.min(96, Math.max(4, ((round.targetYear - minY) / span) * 100));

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

  // Compute maxDiff + staggered collision-free character pins for REVEAL timeline
  const timelinePins: TimelinePin[] = useMemo(() => {
    if (!isRevealed) return [];
    const activeTids = getActiveTeamIds(teams);
    let maxDiff = 0;
    for (const tid of activeTids) {
      const s = submissions[tid];
      if (!s) continue;
      const d = Math.abs(Number(s.value) - round.targetYear);
      if (d > maxDiff) maxDiff = d;
    }

    const raw = activeTids
      .map((tid) => {
        const sub = submissions[tid];
        if (!sub) return null;
        const year = Number(sub.value);
        if (!Number.isFinite(year)) return null;
        const pct = Math.min(93, Math.max(7, ((year - minY) / span) * 100));
        const res = scoreChronoTeam(round, tid, year, maxDiff);
        return {
          tid,
          year,
          pct,
          delta: res.delta,
          label: shortHouseLabel(teams[tid], tid),
          charSrc: getTeamCharSrc(teams[tid], tid),
          accent: HOUSE_ACCENT[tid],
          tier: 0,
        };
      })
      .filter((x): x is TimelinePin => x !== null)
      .sort((a, b) => a.pct - b.pct);

    // Greedy vertical tier assignment when pins sit within 11% horizontal distance
    const tierLastPct: number[] = [];
    for (const pin of raw) {
      let assigned = -1;
      for (let t = 0; t < tierLastPct.length; t++) {
        if (pin.pct - tierLastPct[t] >= 11) {
          assigned = t;
          tierLastPct[t] = pin.pct;
          break;
        }
      }
      if (assigned === -1) {
        assigned = tierLastPct.length;
        tierLastPct.push(pin.pct);
      }
      pin.tier = assigned;
    }
    return raw;
  }, [isRevealed, teams, submissions, round, minY, span]);

  const questionText = round.questionText || round.title || 'ทายปีเหตุการณ์ประวัติศาสตร์';
  const questionFontClass =
    questionText.length > 65
      ? 'text-[clamp(1.25rem,2.1vw,2.6rem)]'
      : questionText.length > 40
      ? 'text-[clamp(1.5rem,2.55vw,3.1rem)]'
      : 'text-[clamp(1.8rem,3.1vw,3.8rem)]';

  const krampusSpeech = isRevealed
    ? 'เฉลยแล้วน้า~'
    : isActive
    ? isUrgent
      ? 'จะหมดเวลาแล้ว~!'
      : 'รีบๆ หน่อย~'
    : 'พร้อมทายปีหรือยัง~';

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#F8F1E3]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* =====================================================================
          1. FULL-BLEED ILLUSTRATED CINEMA ENVIRONMENT (BACKGROUND LAYER)
      ===================================================================== */}
      {/* Base illustrated theater art (supports drop-in /assets/game2/cinema-stage-bg.png) */}
      <img
        src={customBgFailed ? MANOR_ASSETS.backgrounds.game2Cinema : '/assets/game2/cinema-stage-bg.png'}
        onError={() => {
          if (!customBgFailed) setCustomBgFailed(true);
        }}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />

      {/* Deep mahogany cinema atmosphere & top readability vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 52% 46%, rgba(18,13,13,0.12) 0%, rgba(18,13,13,0.58) 72%, rgba(12,8,8,0.88) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-44 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(14,9,10,0.86) 0%, rgba(14,9,10,0.32) 60%, rgba(14,9,10,0) 100%)',
        }}
      />

      {/* Bespoke SVG Architectural Overlays: Draped Crimson Curtains + Pine Garlands + Golden Bells + Projector Beam */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <linearGradient id="g2-beam" x1="0%" y1="50%" x2="100%" y2="45%">
            <stop offset="0%" stopColor="#FFE8BA" stopOpacity="0.46" />
            <stop offset="48%" stopColor="#F6C76A" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#F6C76A" stopOpacity="0.02" />
          </linearGradient>
          <radialGradient id="g2-lantern-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFCA6A" stopOpacity="0.52" />
            <stop offset="55%" stopColor="#C89D54" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#C89D54" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="g2-velvet-drape" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#5D121E" stopOpacity="0.92" />
            <stop offset="70%" stopColor="#3B0B13" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#1B0609" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Volumetric Projector Light Cone from left reel projector onto center screen */}
        <polygon
          className="mn-beam"
          points="330,635 330,682 620,745 645,235"
          fill="url(#g2-beam)"
          style={{ mixBlendMode: 'screen' }}
        />

        {/* Top Draped Crimson Velvet Valance + Festive Pine Garland + Golden Bells */}
        <path
          d="M 480 0 Q 720 128 960 64 Q 1200 128 1440 0 L 1440 0 L 480 0 Z"
          fill="url(#g2-velvet-drape)"
          opacity="0.72"
        />
        <path
          d="M 520 18 Q 740 104 960 54 Q 1180 104 1400 18"
          fill="none"
          stroke="#1E4229"
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.82"
        />
        <path
          d="M 520 18 Q 740 104 960 54 Q 1180 104 1400 18"
          fill="none"
          stroke="#C89D54"
          strokeWidth="3"
          strokeDasharray="6 14"
          strokeLinecap="round"
          opacity="0.9"
        />
        {/* Golden Bells along garland */}
        {[650, 810, 960, 1110, 1270].map((cx, i) => {
          const cy = i === 2 ? 62 : i === 1 || i === 3 ? 74 : 58;
          return (
            <g key={cx} transform={`translate(${cx}, ${cy})`}>
              <path d="M -8 0 Q -10 14 -14 18 L 14 18 Q 10 14 8 0 Z" fill="#E4B861" stroke="#6B4414" strokeWidth="1.5" />
              <circle cx="0" cy="20" r="3.5" fill="#F8E1A6" />
            </g>
          );
        })}

        {/* Warm Right Lantern Ambient Glow */}
        <circle cx="1775" cy="640" r="190" fill="url(#g2-lantern-glow)" className="mn-lamp" />
      </svg>

      {/* =====================================================================
          2. BOXLESS PERIMETER HUD (TOP OVERLAY LAYER — ZERO BORDER BOXES)
      ===================================================================== */}
      <header className="absolute inset-x-0 top-0 z-30 flex items-start justify-between px-[3.5vw] pt-[2.2vh] pointer-events-none">
        {/* Top-Left Floating Typography */}
        <div
          className="flex flex-col gap-1 max-w-[68vw]"
          style={{ textShadow: '0 2px 4px rgba(0,0,0,0.9), 0 6px 20px rgba(0,0,0,0.95)' }}
        >
          <div
            className="font-bold tracking-wide text-[#F6C76A]"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(1.25rem, 2.15vw, 2.8rem)',
              lineHeight: 1.25,
            }}
          >
            เกมที่ 2 · พาร์ทที่ {partNum} · ข้อที่ {questionNumber}
          </div>
          <div
            className="font-semibold text-[#F3E8D2]"
            style={{ fontSize: 'clamp(0.95rem, 1.35vw, 1.8rem)', lineHeight: 1.35 }}
          >
            ตรงเป๊ะ <span className="text-[#F6C76A] font-extrabold">+600</span> · ห่าง 1 ปี{' '}
            <span className="text-[#F6C76A] font-extrabold">+300</span> · ยิ่งห่างยิ่งโดนหัก
            {activeBrutalEvent && (
              <span className="ml-3 text-[#FCA5A5] font-bold">
                · {activeBrutalEvent.icon} {activeBrutalEvent.title}
              </span>
            )}
          </div>
        </div>

        {/* Top-Right Large Circular Countdown Gauge (6.5rem scaling proportionally) */}
        <div
          className="relative shrink-0 flex items-center justify-center transition-opacity duration-500"
          style={{
            width: 'clamp(5.2rem, 6.5rem, 9.5rem)',
            height: 'clamp(5.2rem, 6.5rem, 9.5rem)',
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
              fill="rgba(18,13,13,0.48)"
              stroke="rgba(243,232,210,0.28)"
              strokeWidth="4"
            />
            <circle
              cx="56"
              cy="56"
              r={ringRadius - 9}
              fill="none"
              stroke="rgba(243,232,210,0.16)"
              strokeWidth="1.5"
            />
            <path
              d="M56 12 V100 M12 56 H100"
              stroke="rgba(243,232,210,0.14)"
              strokeWidth="1.2"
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
            aria-label={`เหลือเวลา ${secondsLeft} วินาที`}
            className={`relative font-extrabold tabular-nums leading-none ${
              isUrgent ? 'text-[#FF9A9A] animate-pulse' : 'text-[#F8F1E3]'
            }`}
            style={{
              fontSize: 'clamp(2.2rem, 3.1vw, 4.2rem)',
              textShadow: '0 3px 14px rgba(0,0,0,0.9)',
            }}
          >
            {secondsLeft}
          </span>
        </div>
      </header>

      {/* =====================================================================
          3. CENTER CINEMA SCREEN (QUESTIONING) vs 3-BAND REVEAL STAGE (REVEAL)
      ===================================================================== */}
      {!isRevealed ? (
        <section
          aria-label="จอภาพยนตร์ย้อนเวลา"
          className="absolute z-20 flex flex-col items-center justify-center"
          style={{
            left: '26%',
            right: '21%',
            top: '18.5%',
            bottom: '28.5%',
          }}
        >
          {/* Dark Matte Trapezoidal Screen Surface + Film Grain + Flicker */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              clipPath: 'polygon(4% 4%, 97% 0%, 100% 100%, 0% 98%)',
              background:
                'radial-gradient(ellipse 72% 68% at 50% 48%, rgba(46,30,28,0.92) 0%, rgba(22,14,16,0.96) 62%, rgba(11,7,9,0.98) 100%)',
              boxShadow: 'inset 0 0 60px rgba(0,0,0,0.85)',
            }}
          >
            <img
              src={MANOR_ASSETS.elements.filmGrainOverlay}
              alt=""
              className="mn-grain absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-screen"
            />
            <div
              className="mn-flicker absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 64% 58% at 50% 46%, rgba(255,236,204,0.11) 0%, rgba(255,236,204,0) 100%)',
              }}
            />
          </div>

          {/* Projected Screen Content (Clean & open until Admin reveals question) */}
          {isQuestionRevealed && (
            <div className="relative z-10 w-full h-full flex flex-col items-center justify-between px-[6%] py-[5%] text-center">
              <div
                className="flex items-center justify-center gap-3 font-bold tracking-widest text-[#F6C76A]"
                style={{
                  fontSize: 'clamp(0.95rem, 1.35vw, 1.85rem)',
                  textShadow: '0 0 16px rgba(246,199,106,0.45)',
                }}
              >
                <span className="h-[2px] w-10 bg-gradient-to-r from-transparent to-[#C89D54]" />
                <span>{`ทายปี ${unitText}`}</span>
                <span className="h-[2px] w-10 bg-gradient-to-l from-transparent to-[#C89D54]" />
              </div>

              <h1
                className={`font-bold text-[#F8F1E3] leading-[1.35] max-w-[94%] ${questionFontClass}`}
                style={{
                  fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                  textShadow: '0 0 24px rgba(255,230,190,0.34), 0 3px 10px rgba(0,0,0,0.85)',
                }}
              >
                {questionText}
              </h1>

              <div className="flex flex-col items-center justify-center pb-2">
                <div
                  className="font-extrabold tracking-[0.18em] pl-[0.18em] text-[#F6C453] tabular-nums"
                  style={{
                    fontSize: 'clamp(2.8rem, 5.2vw, 6.5rem)',
                    lineHeight: 1.05,
                    textShadow: '0 0 32px rgba(246,196,83,0.55), 0 4px 12px rgba(0,0,0,0.9)',
                  }}
                >
                  ????
                </div>
              </div>
            </div>
          )}
        </section>
      ) : (
        /* REVEAL STAGE: 3 STRICT NON-OVERLAPPING VERTICAL BANDS (Top Band 20% + Middle Band 46% + Bottom Seats 34%) */
        <section
          aria-label="เฉลยโรงหนังย้อนเวลา"
          className="absolute inset-x-0 top-[9vh] bottom-[31vh] z-20 flex flex-col justify-between px-[5vw] py-2 pointer-events-none"
        >
          {/* BAND 1 (~20%): Full Untruncated Question + Golden Answer Plaque */}
          <div className="min-h-[18%] shrink-0 flex flex-wrap items-center justify-between gap-4 px-2">
            <h1
              className="flex-1 min-w-0 font-bold text-[#F8F1E3] leading-snug"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(1.05rem, 1.85vw, 2.3rem)',
                textShadow: '0 3px 12px rgba(0,0,0,0.95)',
              }}
            >
              {questionText}
            </h1>
            <div className="shrink-0 inline-flex items-center gap-2.5 px-5 py-2 rounded-full border-2 border-[#F6C453] bg-[#1D1112]/90 shadow-[0_0_28px_rgba(246,196,83,0.45)]">
              <span
                className="font-black tracking-wide text-[#FFE28A] tabular-nums"
                style={{
                  fontSize: 'clamp(1.35rem, 2.5vw, 3.1rem)',
                  textShadow: '0 0 20px rgba(246,196,83,0.75)',
                }}
              >
                ★ เฉลย: {unitText} {round.targetYear} ★
              </span>
            </div>
          </div>

          {/* BAND 2 (~46%): Dedicated Open Spotlight Timeline (Min 56px vertical step, 4%-96% clamp) */}
          <div className="flex-1 min-h-0 flex flex-col justify-end pb-4 px-[3vw]">
            <div className="relative w-full h-full flex flex-col justify-end pb-7">
              {/* Radiant Golden Answer Beacon / Vertical Light Pillar */}
              <div
                className="absolute top-2 bottom-7 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                style={{ left: `${Math.min(96, Math.max(4, targetPct))}%` }}
              >
                <div
                  className="w-[3px] flex-1"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(246,196,83,0) 0%, rgba(246,196,83,0.95) 45%, #FFF4CE 100%)',
                    boxShadow: '0 0 18px 4px rgba(246,196,83,0.85)',
                  }}
                />
                <div
                  className="w-4 h-4 rounded-full bg-[#FFF4CE] -mb-2"
                  style={{ boxShadow: '0 0 20px 6px rgba(246,196,83,0.95)' }}
                />
              </div>

              {/* Staggered Diegetic Team Character Pins (46px vertical step per colliding tier) */}
              {timelinePins.map((pin) => {
                const liftPx = 12 + pin.tier * 46;
                const deltaText =
                  pin.delta > 0 ? `+${pin.delta}` : pin.delta < 0 ? `${pin.delta}` : '0';
                const deltaColor =
                  pin.delta > 0 ? '#6EE7B7' : pin.delta < 0 ? '#FF8A92' : '#F3E8D2';
                return (
                  <div
                    key={pin.tid}
                    className="absolute bottom-7 -translate-x-1/2 flex flex-col items-center transition-all duration-700 ease-out"
                    style={{ left: `${pin.pct}%`, zIndex: 20 + pin.tier }}
                  >
                    <div
                      className="flex items-center gap-1.5 whitespace-nowrap"
                      style={{
                        marginBottom: `${liftPx}px`,
                        textShadow: '0 2px 8px rgba(0,0,0,0.98)',
                      }}
                    >
                      <img
                        src={pin.charSrc}
                        alt={pin.label}
                        className="w-10 h-11 object-contain object-top shrink-0"
                        style={{ filter: `drop-shadow(0 0 10px ${pin.accent})` }}
                      />
                      <div className="flex flex-col items-start leading-tight">
                        <span
                          className="font-black tabular-nums text-[clamp(0.8rem,1.15vw,1.35rem)]"
                          style={{ color: pin.accent }}
                        >
                          {pin.label} · {pin.year}
                        </span>
                        <span
                          className="font-black tabular-nums text-[clamp(0.75rem,1vw,1.15rem)]"
                          style={{ color: deltaColor }}
                        >
                          {deltaText} ฿
                        </span>
                      </div>
                    </div>

                    <div
                      className="absolute bottom-0 w-[2px]"
                      style={{
                        height: `${liftPx + 8}px`,
                        background: `linear-gradient(180deg, ${pin.accent} 0%, #F6C453 100%)`,
                        boxShadow: `0 0 8px ${pin.accent}`,
                      }}
                    />
                    <div
                      className="w-2.5 h-2.5 rounded-full -mb-1"
                      style={{
                        background: pin.accent,
                        boxShadow: `0 0 10px ${pin.accent}`,
                      }}
                    />
                  </div>
                );
              })}

              {/* Illuminated Golden Light Timeline Bar */}
              <div
                className="relative h-[5px] w-full rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(200,157,84,0.45) 0%, #C89D54 20%, #F6C453 50%, #C89D54 80%, rgba(200,157,84,0.45) 100%)',
                  boxShadow: '0 0 18px rgba(246,196,83,0.75), 0 0 6px rgba(255,244,206,0.6)',
                }}
              />

              {/* Timeline Range Labels: Start — Midpoint — End */}
              <div
                className="absolute inset-x-0 bottom-0 flex items-center justify-between font-bold tabular-nums text-[#F3E8D2]/90"
                style={{
                  fontSize: 'clamp(0.85rem, 1.15vw, 1.4rem)',
                  textShadow: '0 2px 6px rgba(0,0,0,0.95)',
                }}
              >
                <span>{minY}</span>
                <span className="text-[#F6C76A]/85">{midY}</span>
                <span>{maxY}</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          RIGHT FREE-STANDING KRAMPUS CUTOUT (NO CIRCULAR FRAME) + SPEECH BUBBLE
      ===================================================================== */}
      <div
        className="absolute z-20 flex flex-col items-center pointer-events-none"
        style={{ right: '6.5%', top: '44%', width: 'clamp(7.5rem, 12vw, 15rem)' }}
      >
        <div
          className="mb-1 font-bold text-[#F6C76A] whitespace-nowrap -rotate-3"
          style={{
            fontFamily: "'Mali', 'IBM Plex Sans Thai Looped', cursive",
            fontSize: 'clamp(1rem, 1.65vw, 2.2rem)',
            textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 14px rgba(246,199,106,0.45)',
          }}
        >
          {krampusSpeech}
        </div>
        <img
          src={MANOR_ASSETS.characters.krampusHost}
          alt="ครามปุส"
          className="mn-float w-full h-auto object-contain"
          style={{
            filter: 'drop-shadow(0 12px 20px rgba(0,0,0,0.85))',
          }}
        />
      </div>

      {/* =====================================================================
          4. FOREGROUND VELVET CINEMA SEATS & REACTIVE TEAM CHARACTERS (BOTTOM)
      ===================================================================== */}
      <footer
        aria-label="ที่นั่งผู้เข้าแข่งขันในโรงหนัง"
        className="absolute inset-x-0 bottom-0 z-30 h-[29vh] flex items-end justify-center gap-[3.2vw] px-[6vw] pb-0 pointer-events-none"
      >
        {TEAM_ORDER.map((tid, idx) => {
          const team = teams[tid];
          const hasAnswered = Boolean(submissions[tid]);
          const charSrc = getTeamCharSrc(team, tid);
          const seatLabel = shortHouseLabel(team, tid);
          const accent = HOUSE_ACCENT[tid];

          return (
            <div
              key={tid}
              className="relative flex-1 max-w-[260px] h-full flex flex-col items-center justify-end"
            >
              {/* Full-Body Character Sprite Seated Behind Velvet Chair Back (NO rounded-full crop) */}
              <img
                src={charSrc}
                alt={seatLabel}
                className="relative z-10 h-[76%] w-auto object-contain object-bottom will-change-transform"
                style={{
                  marginBottom: '-22%',
                  transform: hasAnswered
                    ? 'translateY(-14px) scale(1.08)'
                    : 'translateY(10px) scale(0.95)',
                  filter: hasAnswered
                    ? 'brightness(1.08) saturate(1.15) drop-shadow(0 0 18px rgba(246, 196, 83, 0.9))'
                    : 'brightness(0.32) saturate(0.2) contrast(0.95)',
                  transition:
                    'transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1), filter 380ms ease-out',
                }}
              />

              {/* Plush Crimson Velvet Cinema Seat Silhouette (Foreground) */}
              <div
                className="relative z-20 w-full h-[38%] flex items-center justify-center pt-2"
                style={{
                  borderRadius: '44% 44% 0 0 / 56% 56% 0 0',
                  background: hasAnswered
                    ? 'linear-gradient(180deg, #6B1624 0%, #4A0E17 55%, #2B070D 100%)'
                    : 'linear-gradient(180deg, #3D0D15 0%, #27080D 60%, #160407 100%)',
                  boxShadow: hasAnswered
                    ? 'inset 0 3px 0 rgba(246,196,83,0.45), 0 -6px 24px rgba(246,196,83,0.28), 0 -10px 26px rgba(0,0,0,0.85)'
                    : 'inset 0 2px 0 rgba(255,220,200,0.12), 0 -10px 24px rgba(0,0,0,0.88)',
                  transition: 'background 360ms ease, box-shadow 360ms ease',
                }}
              >
                {/* Velvet seat inner stitching highlight */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-[10%] top-[14%] bottom-0 pointer-events-none"
                  style={{
                    borderRadius: '42% 42% 0 0 / 52% 52% 0 0',
                    borderTop: hasAnswered
                      ? '1.5px solid rgba(246,196,83,0.38)'
                      : '1px solid rgba(255,255,255,0.08)',
                  }}
                />

                {/* Reactive Seat Label: Guessed Year + Cash Delta on Reveal, else Team N */}
                {(() => {
                  const pin = isRevealed ? timelinePins.find((p) => p.tid === tid) : undefined;
                  if (isRevealed && pin) {
                    const deltaStr =
                      pin.delta > 0 ? `+${pin.delta}` : pin.delta < 0 ? `${pin.delta}` : '0';
                    const deltaClr =
                      pin.delta > 0 ? '#6EE7B7' : pin.delta < 0 ? '#FF8A92' : '#F6C453';
                    return (
                      <div
                        className="relative z-10 flex flex-col items-center leading-tight font-black tabular-nums"
                        style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}
                      >
                        <span
                          className="text-[clamp(1rem,1.45vw,1.85rem)]"
                          style={{ color: accent }}
                        >
                          {pin.year}
                        </span>
                        <span
                          className="text-[clamp(0.95rem,1.35vw,1.7rem)]"
                          style={{ color: deltaClr }}
                        >
                          {deltaStr} ฿
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div
                      className="relative z-10 flex items-center gap-1.5 font-extrabold tracking-wide transition-all duration-300"
                      style={{
                        fontSize: 'clamp(0.95rem, 1.35vw, 1.75rem)',
                        color: hasAnswered ? '#F6C453' : 'rgba(205,191,176,0.45)',
                        textShadow: hasAnswered
                          ? `0 0 14px rgba(246,196,83,0.75), 0 2px 6px rgba(0,0,0,0.95)`
                          : '0 2px 4px rgba(0,0,0,0.9)',
                      }}
                    >
                      {hasAnswered && <span aria-hidden="true">✓</span>}
                      <span style={{ color: hasAnswered ? accent : undefined }}>
                        {seatLabel || `Team ${idx + 1}`}
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })}
      </footer>
    </div>
  );
};
