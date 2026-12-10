import React, { useEffect, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId, ToyFactoryDataset } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { isToyFactoryBlackoutActive } from '../logic/toyFactoryLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import '../styles/manorElements.css';

interface Game3ToyFactoryDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  datasets: ToyFactoryDataset[];
  toyNowMs: number;
  getAuthoritativeNow: () => number;
}

const GIFT_PALETTES = [
  ['#B8434A', '#F6C76A'], // Crimson + Gold ribbon
  ['#3F7A52', '#E9D6B8'], // Forest green + Cream ribbon
  ['#C9973F', '#8E2A31'], // Antique gold + Crimson ribbon
] as const;

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

function getExplicitUnit(ds: ToyFactoryDataset | null): string {
  if (ds?.unitLabel && ds.unitLabel.trim()) return ds.unitLabel.trim();
  const dir = ds?.direction || '';
  const m = dir.match(/\(([^)]+)\)/);
  if (m && m[1]) return m[1].trim();
  return 'หน่วย';
}

export const Game3ToyFactoryDisplay: React.FC<Game3ToyFactoryDisplayProps> = ({
  round,
  teams,
  datasets,
  toyNowMs,
  getAuthoritativeNow,
}) => {
  const tf = round.toyFactory!;
  const activeDs = datasets.find((d) => d.id === tf.selectedDatasetId) || null;
  const activePairing = tf.pairings[tf.roundIndex - 1] || tf.pairings[0];
  const sortingTeamId: TeamId = activePairing?.sortingTeamId || 'team1';
  const holdingTeamId: TeamId = activePairing?.holdingTeamId || 'team2';
  const spectatorTeamIds = TEAM_ORDER.filter(
    (tid) => tid !== sortingTeamId && tid !== holdingTeamId
  );

  const sortingTeam = teams[sortingTeamId];
  const holdingTeam = teams[holdingTeamId];
  const unitLabel = getExplicitUnit(activeDs);

  const prepSec = tf.prepEndsAt
    ? Math.max(0, Math.ceil((tf.prepEndsAt - toyNowMs) / 1000))
    : 0;

  // Main Action / Topic timer seconds
  const mainSec = (() => {
    const now = getAuthoritativeNow();
    if (round.status === 'ACTIVE' && typeof round.timerEndAt === 'number') {
      return computeSecondsLeft(round.timerEndAt, now);
    }
    if (round.status === 'ACTIVE' && typeof round.timerStartedAt === 'number') {
      return computeSecondsLeft(round.timerStartedAt + round.durationSeconds * 1000, now);
    }
    if (typeof round.timerRemainingMs === 'number') {
      return Math.max(0, Math.ceil(round.timerRemainingMs / 1000));
    }
    return round.durationSeconds;
  })();

  const isBlackout = isToyFactoryBlackoutActive(tf, toyNowMs);
  const prevBlackoutRef = useRef<boolean>(false);
  const [lightSnapFlash, setLightSnapFlash] = useState(false);

  useEffect(() => {
    if (prevBlackoutRef.current && !isBlackout) {
      setLightSnapFlash(true);
      const t = setTimeout(() => setLightSnapFlash(false), 650);
      prevBlackoutRef.current = isBlackout;
      return () => clearTimeout(t);
    }
    prevBlackoutRef.current = isBlackout;
  }, [isBlackout]);

  const activeTimerSec = tf.phase === 'PREP_10S' ? prepSec : mainSec;
  const isUrgent =
    !isBlackout &&
    activeTimerSec > 0 &&
    activeTimerSec <= 10 &&
    tf.phase !== 'REVEAL_JUDGE';

  const isReveal = tf.phase === 'REVEAL_JUDGE';
  const errorsCount = (tf.revealSlots || []).filter((s) => s.verdict === 'WRONG').length;
  const allJudged =
    (tf.revealSlots || []).length > 0 &&
    (tf.revealSlots || []).every((s) => Boolean(s.verdict));

  const isBlindTopicPhase = tf.phase === 'TOPIC_SELECT';
  const categoryTitle = isBlindTopicPhase
    ? 'เลือกกล่องหมวดปริศนา (1–5)'
    : activeDs?.title || 'โรงงานของเล่น';

  // Build 12 gift box slots for conveyor belts (1-6 top belt, 7-12 bottom belt)
  const slots = isReveal
    ? (tf.revealSlots || []).map((s) => {
        const isOpen = Boolean(s.revealed);
        const hasRealValue = Boolean(s.realValue && s.realValue.trim().length > 0);
        return {
          key: `${s.itemId}-${s.index}`,
          open: isOpen,
          label: isOpen ? s.label : '?',
          valueText: isOpen && hasRealValue ? s.realValue : `? ${unitLabel}`,
          mystery: Boolean(s.isMystery),
          verdict: s.verdict,
          spotlight: Boolean(s.isMystery && tf.mysterySpotlightActive),
        };
      })
    : (tf.assignments || []).map((a, i) => ({
        key: `${a.itemId}-${i}`,
        open: false,
        label: '?',
        valueText: `? ${unitLabel}`,
        mystery: Boolean(a.isMystery),
        verdict: undefined as 'CORRECT' | 'WRONG' | undefined,
        spotlight: false,
      }));

  const half = slots.length > 6 ? Math.ceil(slots.length / 2) : slots.length;
  const rows = slots.length > 6 ? [slots.slice(0, half), slots.slice(half)] : [slots];
  const cols = Math.max(4, half);

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <style>{`
        @keyframes g3-pop-out {
          0% { opacity: 0; transform: translateY(28px) scale(0.7); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes g3-box-shake {
          0%, 100% { transform: rotate(0deg) scale(1); }
          20% { transform: rotate(-4deg) scale(1.04); }
          40% { transform: rotate(4deg) scale(1.06); }
          60% { transform: rotate(-3deg) scale(1.08); }
          80% { transform: rotate(3deg) scale(1.06); }
        }
        @keyframes g3-gear-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes g3-gear-spin-rev {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        .g3-pop-out {
          animation: g3-pop-out 480ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        .g3-box-shake {
          animation: g3-box-shake 850ms ease-in-out infinite;
        }
      `}</style>

      {/* Full-Bleed Dark Christmas Toy Factory Backdrop */}
      <img
        src={MANOR_ASSETS.backgrounds.game3ToyFactory}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-all duration-500"
        style={{
          background: isBlackout
            ? 'radial-gradient(ellipse 80% 70% at 50% 48%, rgba(42,10,48,0.88) 0%, rgba(28,6,20,0.95) 70%, rgba(8,4,10,0.98) 100%)'
            : 'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(28,16,32,0.52) 0%, rgba(16,10,18,0.82) 72%, rgba(10,6,12,0.94) 100%)',
        }}
      />

      {/* Crisp Light Snap-On Flash after 12s Blackout Ends */}
      {lightSnapFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 bg-[#FFF6EA]/35 transition-opacity duration-500"
        />
      )}

      {/* Warm Ceiling Factory Lamps (dimmed during Blackout) */}
      {!isBlackout && (
        <>
          <div
            className="mn-lamp pointer-events-none absolute left-[16%] -top-40 w-[440px] h-[440px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,214,140,0.34) 0%, rgba(255,214,140,0) 65%)',
            }}
          />
          <div
            className="mn-lamp pointer-events-none absolute right-[16%] -top-40 w-[440px] h-[440px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,214,140,0.30) 0%, rgba(255,214,140,0) 65%)',
              animationDelay: '1.6s',
            }}
          />
        </>
      )}

      {/* Main Content Stage */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between px-8 py-5 xl:px-12 xl:py-7 gap-3">
        {/* TOP ROW: Floating Left Header + Right Role Mascots & Ringless Giant Timer */}
        <header className="flex items-start justify-between gap-6 shrink-0">
          {/* Top-Left Floating Header (NO Box) */}
          <div
            className="max-w-[52%] min-w-0"
            style={{ textShadow: '0 3px 12px rgba(0,0,0,0.95)' }}
          >
            <div className="flex items-center gap-2.5 text-sm xl:text-lg font-extrabold tracking-wide">
              <span className="text-[#F6C76A]">ห้อง 3 โรงงานของเล่น</span>
              <span className="text-[#FFF6EA]/60">·</span>
              <span className="text-[#FFF6EA]">
                รอบ {tf.roundIndex}/{tf.pairings.length}
              </span>
            </div>
            <h1
              className="mt-1 font-black text-[#FFF6EA] leading-tight line-clamp-2"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(1.6rem, 2.75vw, 3.1rem)',
              }}
            >
              {categoryTitle}
            </h1>
            {!isBlindTopicPhase && activeDs && (
              <div className="mt-1 text-base xl:text-2xl font-black text-[#F6C76A]">
                เรียงจาก {activeDs.direction}{' '}
                <span className="text-[#F3E8D2]/90 text-sm xl:text-lg font-bold">
                  ({unitLabel})
                </span>
              </div>
            )}
          </div>

          {/* Top-Right Mascot Role Roster + Krampus + Ringless Giant Countdown / Blackout Gears */}
          <div className="flex items-start gap-5 shrink-0">
            <div
              className="flex items-center gap-4 pt-1"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}
            >
              <div className="flex items-center gap-2">
                <img
                  src={getTeamCharSrc(sortingTeam, sortingTeamId)}
                  alt={getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                  className="h-12 xl:h-14 w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
                />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold text-sky-300">🎯 เลือกหมวด & 🧩 เรียง</div>
                  <div className="text-sm xl:text-base font-black text-[#FFF6EA]">
                    {getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <img
                  src={getTeamCharSrc(holdingTeam, holdingTeamId)}
                  alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                  className="h-12 xl:h-14 w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
                />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold text-amber-300">🃏 ถือคำตอบ</div>
                  <div className="text-sm xl:text-base font-black text-[#FFF6EA]">
                    {getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                  </div>
                </div>
              </div>

              <div className="leading-tight">
                <div className="text-[11px] font-bold text-rose-300">😈 กลุ่มแกล้ง</div>
                <div className="text-sm xl:text-base font-black text-[#FFF6EA]">
                  {spectatorTeamIds
                    .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                    .join(' · ')}
                </div>
              </div>
            </div>

            {/* Free-Standing Krampus */}
            <img
              src={MANOR_ASSETS.characters.krampusHost}
              alt="ครามปุส"
              className="mn-float hidden md:block h-16 xl:h-20 w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]"
            />

            {/* Giant Ringless Pure-Seconds Countdown OR Blackout Grinding Gears */}
            {!isReveal && (
              <div className="relative flex items-center justify-end min-w-[6.5rem]">
                {isBlackout ? (
                  <div
                    aria-label="นาฬิกาถูกดับไฟ"
                    className="relative flex items-center justify-center w-28 h-24 xl:w-36 xl:h-28"
                  >
                    {/* Giant Rotating Dark Gothic Gears */}
                    <svg
                      viewBox="0 0 100 100"
                      className="absolute -left-2 -top-2 w-20 h-20 xl:w-24 xl:h-24 text-[#4A0E17] opacity-90 drop-shadow-[0_0_16px_rgba(225,29,72,0.55)]"
                      style={{ animation: 'g3-gear-spin 4s linear infinite' }}
                    >
                      <path
                        fill="currentColor"
                        d="M44 6h12l3 11a34 34 0 0 1 8 3l9-6 9 9-6 9a34 34 0 0 1 3 8l11 3v12l-11 3a34 34 0 0 1-3 8l6 9-9 9-9-6a34 34 0 0 1-8 3l-3 11H44l-3-11a34 34 0 0 1-8-3l-9 6-9-9 6-9a34 34 0 0 1-3-8L7 56V44l11-3a34 34 0 0 1 3-8l-6-9 9-9 9 6a34 34 0 0 1 8-3l3-11Zm6 26a18 18 0 1 0 0 36 18 18 0 0 0 0-36Z"
                      />
                    </svg>
                    <svg
                      viewBox="0 0 100 100"
                      className="absolute -right-2 bottom-0 w-16 h-16 xl:w-20 xl:h-20 text-[#2E1065] opacity-95 drop-shadow-[0_0_14px_rgba(192,132,252,0.45)]"
                      style={{ animation: 'g3-gear-spin-rev 3.2s linear infinite' }}
                    >
                      <path
                        fill="currentColor"
                        d="M44 6h12l3 11a34 34 0 0 1 8 3l9-6 9 9-6 9a34 34 0 0 1 3 8l11 3v12l-11 3a34 34 0 0 1-3 8l6 9-9 9-9-6a34 34 0 0 1-8 3l-3 11H44l-3-11a34 34 0 0 1-8-3l-9 6-9-9 6-9a34 34 0 0 1-3-8L7 56V44l11-3a34 34 0 0 1 3-8l-6-9 9-9 9 6a34 34 0 0 1 8-3l3-11Zm6 26a18 18 0 1 0 0 36 18 18 0 0 0 0-36Z"
                      />
                    </svg>
                    <span
                      className="relative z-10 font-black tabular-nums leading-none text-[#FF6B7B] animate-pulse"
                      style={{
                        fontSize: 'clamp(3.2rem, 5.4vw, 6.8rem)',
                        textShadow: '0 0 28px rgba(225,29,72,0.95), 0 4px 12px rgba(0,0,0,0.98)',
                      }}
                    >
                      ??
                    </span>
                  </div>
                ) : (
                  <div
                    aria-label={`เหลือเวลา ${activeTimerSec} วินาที`}
                    className={`font-black tabular-nums leading-none text-right ${
                      isUrgent ? 'text-[#FF6B7B] animate-pulse' : 'text-[#F6C76A]'
                    }`}
                    style={{
                      fontSize: 'clamp(3.2rem, 5.4vw, 6.8rem)',
                      textShadow: isUrgent
                        ? '0 0 28px rgba(239,68,68,0.85), 0 4px 12px rgba(0,0,0,0.95)'
                        : '0 0 26px rgba(246,199,106,0.6), 0 4px 12px rgba(0,0,0,0.95)',
                    }}
                  >
                    {activeTimerSec}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* CENTER STAGE CONTENT BY PHASE */}
        {tf.phase === 'TOPIC_SELECT' ? (
          /* VERTICAL TOP-TO-BOTTOM BLIND MYSTERY GIFT BOXES (กล่องที่ 1 - กล่องที่ 5) */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 max-w-3xl w-full mx-auto">
            <div className="flex items-center gap-3">
              <img
                src={getTeamCharSrc(sortingTeam, sortingTeamId)}
                alt={getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                className="mn-bob h-16 w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
              />
              <div
                className="text-xl md:text-3xl font-black text-[#F6C76A]"
                style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}
              >
                🎁 {getDisplayTeamLabel(sortingTeam, sortingTeamId)} กำลังเลือกกล่องหมวดปริศนา...
              </div>
            </div>

            <div className="w-full flex flex-col gap-2.5">
              {datasets.slice(0, 5).map((ds, dIdx) => {
                const used = tf.usedDatasetIds.includes(ds.id);
                const [bg, ribbon] = GIFT_PALETTES[dIdx % 3];
                return (
                  <div
                    key={ds.id}
                    className={`w-full px-6 py-3 rounded-2xl flex items-center justify-between gap-4 transition ${
                      used
                        ? 'bg-[#120D0D]/55 text-[#9485A8] opacity-40'
                        : 'bg-[#25161B]/82 text-[#FFF6EA] shadow-[0_8px_24px_rgba(0,0,0,0.65)]'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      {/* Mini Wrapped Gift Box Icon */}
                      <div
                        className="relative w-11 h-10 rounded-lg shrink-0 flex items-center justify-center shadow-md"
                        style={{ background: used ? '#33293A' : bg }}
                      >
                        <div
                          className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-2.5"
                          style={{ background: used ? '#52475C' : ribbon }}
                        />
                        <div
                          className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2"
                          style={{ background: used ? '#52475C' : ribbon }}
                        />
                        <span className="relative z-10 w-6 h-6 rounded-full bg-[#FFF6EA] text-[#1A0F0A] font-black text-xs flex items-center justify-center shadow">
                          {dIdx + 1}
                        </span>
                      </div>
                      <div>
                        <div className="text-lg md:text-2xl font-black">
                          กล่องปริศนาที่ {dIdx + 1}
                        </div>
                        <div className="text-xs md:text-sm font-bold text-[#F6C76A]/85">
                          {used ? 'เปิดเล่นในรอบก่อนหน้าแล้ว' : 'ซ่อนหมวดคำถามลับไว้ด้านใน...'}
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-black text-[#F6C76A] shrink-0">
                      {used ? 'เปิดแล้ว' : '❓ รอเปิด'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : tf.phase === 'TOPIC_REVEAL' ? (
          /* CENTER-STAGE SHAKING & POPPING GIFT BOX CATEGORY REVEAL */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-5 text-center px-6">
            {(() => {
              const boxNum = tf.categoryBoxIndex || 1;
              const [bg, ribbon] = GIFT_PALETTES[(boxNum - 1) % 3];
              return (
                <>
                  <div className="g3-box-shake relative w-36 h-32 md:w-44 md:h-36 rounded-2xl shadow-[0_18px_40px_rgba(246,199,106,0.45)]" style={{ background: bg }}>
                    <div
                      className="absolute -left-2 -right-2 -top-4 h-7 rounded-xl shadow-md"
                      style={{
                        background: bg,
                        transform: 'translateY(-18px) rotate(-12deg)',
                      }}
                    />
                    <div
                      className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-5"
                      style={{ background: ribbon }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="w-14 h-14 rounded-full bg-[#FFF6EA] text-[#1A0F0A] font-black text-2xl flex items-center justify-center shadow-lg">
                        {boxNum}
                      </span>
                    </div>
                  </div>
                  <div className="g3-pop-out space-y-2 max-w-4xl">
                    <div className="text-sm md:text-lg font-black text-[#F6C76A] tracking-widest uppercase">
                      ✨ เปิดกล่องปริศนาที่ {boxNum} ✨
                    </div>
                    <div
                      className="text-3xl md:text-5xl font-black text-[#FFF6EA] leading-tight"
                      style={{
                        fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                        textShadow: '0 4px 16px rgba(0,0,0,0.95)',
                      }}
                    >
                      {activeDs?.title}
                    </div>
                    <div className="text-xl md:text-3xl font-black text-[#F6C76A]">
                      เรียงจาก {activeDs?.direction} ({unitLabel})
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
        ) : tf.phase === 'PREP_10S' ? (
          /* 60s MEMORIZATION STAGE (HEADER CATEGORY & DIRECTION REMAIN 100% VISIBLE ABOVE) */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 text-center px-6">
            {activeDs?.imageUrl && (
              <img
                src={activeDs.imageUrl}
                alt={activeDs.title}
                className="max-h-40 w-auto rounded-2xl object-contain shadow-[0_14px_32px_rgba(0,0,0,0.85)]"
              />
            )}
            <img
              src={getTeamCharSrc(holdingTeam, holdingTeamId)}
              alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
              className="mn-bob h-36 md:h-44 w-auto object-contain drop-shadow-[0_0_24px_rgba(246,199,106,0.75)]"
            />
            <div
              className="text-3xl md:text-5xl font-black text-[#F6C76A]"
              style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
            >
              🃏 {getDisplayTeamLabel(holdingTeam, holdingTeamId)} กำลังจำข้อมูลลับ!
            </div>
            <div className="text-lg md:text-2xl font-bold text-[#F3E8D2]">
              เช็กการ์ดคำตอบในมือถือให้แม่นภายใน 60 วินาที ก่อนเริ่มเรียงหน้าเวที!
            </div>
          </section>
        ) : (
          /* 2-TIER CONVEYOR BELT WITH 12 WRAPPED GIFT BOXES (1-6 TOP BELT, 7-12 BOTTOM BELT) */
          <section className="flex-1 min-h-0 flex items-center justify-center gap-5 w-full">
            {/* Optional Question Illustrative Image Alongside Conveyor Stage */}
            {activeDs?.imageUrl && (
              <div className="hidden xl:flex flex-col items-center justify-center shrink-0 max-w-[220px]">
                <img
                  src={activeDs.imageUrl}
                  alt={activeDs.title}
                  className="max-h-64 w-auto rounded-2xl object-contain shadow-[0_14px_32px_rgba(0,0,0,0.85)]"
                />
              </div>
            )}

            <div className="flex-1 min-w-0 flex flex-col justify-center gap-4 xl:gap-5">
              {rows.map((row, ri) => (
                <div key={ri} className="flex flex-col">
                  <div
                    className="grid gap-3 xl:gap-5 px-3 items-end"
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                  >
                    {row.map((b, bi) => {
                      const n = ri * half + bi + 1;
                      const [bg, ribbon] = GIFT_PALETTES[(n - 1) % 3];
                      const glow =
                        b.verdict === 'CORRECT'
                          ? 'drop-shadow(0 0 18px rgba(16,185,129,0.9))'
                          : b.verdict === 'WRONG'
                          ? 'drop-shadow(0 0 18px rgba(239,68,68,0.9))'
                          : b.spotlight
                          ? 'drop-shadow(0 0 22px rgba(246,199,106,0.95))'
                          : 'none';

                      return (
                        <div
                          key={b.key}
                          className={b.open ? '' : 'mn-gift'}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            animationDelay: `${-(n * 0.37).toFixed(2)}s`,
                          }}
                        >
                          {/* Enlarged Flush-Left Text Block Positioned Cleanly ABOVE Max Lid Swing Height */}
                          <div
                            key={`${b.key}-${b.open ? 'open' : 'closed'}`}
                            className={`relative z-20 w-full max-w-[164px] min-h-[76px] pb-7 flex flex-col justify-end items-start text-left leading-snug ${
                              b.open ? 'g3-pop-out' : ''
                            }`}
                            style={{ textShadow: '0 3px 8px rgba(0,0,0,0.98)' }}
                          >
                            <span className="font-black text-sm md:text-base xl:text-lg text-[#FFFFFF] line-clamp-2 w-full">
                              {b.label}
                            </span>
                            <span
                              className={`text-xs md:text-sm xl:text-base font-extrabold tabular-nums mt-1 ${
                                b.verdict === 'CORRECT'
                                  ? 'text-[#6EE7B7]'
                                  : b.verdict === 'WRONG'
                                  ? 'text-[#FCA5A5]'
                                  : b.open
                                  ? 'text-[#F6C76A]'
                                  : 'text-[#F6C76A]/85'
                              }`}
                            >
                              {b.valueText}
                            </span>
                          </div>

                          {/* Festive Wrapped Christmas Gift Box */}
                          <div
                            className="relative z-10"
                            style={{
                              width: 'clamp(96px, 8.8vw, 150px)',
                              height: 'clamp(74px, 7.0vw, 104px)',
                              borderRadius: 12,
                              background: bg,
                              boxShadow:
                                'inset 0 -10px 0 rgba(0,0,0,0.22), 0 10px 18px rgba(0,0,0,0.55)',
                              filter: glow,
                              opacity: b.verdict === 'WRONG' ? 0.9 : 1,
                            }}
                          >
                            {/* Gift Lid (Swings Behind Text at z-0, Never Touching Text Above) */}
                            <div
                              style={{
                                position: 'absolute',
                                zIndex: 0,
                                left: -6,
                                right: -6,
                                top: -10,
                                height: 20,
                                borderRadius: 8,
                                background: bg,
                                boxShadow: 'inset 0 -5px 0 rgba(0,0,0,0.2)',
                                transform: b.open ? 'translateY(-14px) rotate(-10deg)' : 'none',
                                transition: 'transform 500ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                              }}
                            />
                            {/* Vertical Ribbon */}
                            <div
                              style={{
                                position: 'absolute',
                                zIndex: 1,
                                top: -10,
                                bottom: 0,
                                left: '50%',
                                width: 18,
                                marginLeft: -9,
                                background: ribbon,
                              }}
                            />
                            {/* Center Medallion: ALWAYS Preserves #1–#12 Rank Numeral */}
                            <div
                              style={{
                                position: 'absolute',
                                zIndex: 2,
                                left: '50%',
                                top: '50%',
                                width: 46,
                                height: 46,
                                margin: '-23px 0 0 -23px',
                                borderRadius: 999,
                                background: '#FFF6EA',
                                color: '#1A0F0A',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
                              }}
                            >
                              <span className="text-lg xl:text-xl font-black tabular-nums">
                                #{n}
                              </span>
                            </div>

                            {/* Reveal Verdict Ribbon Along Bottom Edge (Never Replaces #N) */}
                            {b.verdict && (
                              <div
                                className={`absolute z-10 -bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[11px] font-black whitespace-nowrap shadow ${
                                  b.verdict === 'CORRECT'
                                    ? 'bg-emerald-500 text-black'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                {b.verdict === 'CORRECT' ? '✓ ถูก' : '✗ ผิด -100 ฿'}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Wooden & Iron Conveyor Belt */}
                  <div
                    className="mn-belt mt-2 h-6 xl:h-7 w-full rounded-full"
                    style={{
                      background:
                        'repeating-linear-gradient(90deg, #4A3228 0 28px, #2E1E1A 28px 56px)',
                      boxShadow:
                        'inset 0 0 0 2px rgba(246,199,106,0.35), 0 10px 18px rgba(0,0,0,0.6)',
                      animationPlayState: isReveal || isBlackout ? 'paused' : 'running',
                    }}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* BOTTOM-LEFT FLOATING RULE SUMMARY + REVEAL OUTCOME LINE (NO -10s, NO SHUFFLE) */}
        <footer
          className="flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
        >
          {isReveal && allJudged ? (
            <div
              className={`text-lg md:text-2xl font-black ${
                errorsCount === 0 ? 'text-[#6EE7B7]' : 'text-[#FF9A9A]'
              }`}
            >
              {errorsCount === 0
                ? `🎉 เรียงถูกครบ! ${getDisplayTeamLabel(sortingTeam, sortingTeamId)} +800 ฿ · ${getDisplayTeamLabel(holdingTeam, holdingTeamId)} +300 ฿`
                : `💥 ผิด ${errorsCount} จุด · ${getDisplayTeamLabel(sortingTeam, sortingTeamId)} -${(errorsCount * 100).toLocaleString()} ฿ · ${getDisplayTeamLabel(holdingTeam, holdingTeamId)} ติดคำสาป (-1 ❤️ เกม 4)`}
            </div>
          ) : (
            <div className="text-sm md:text-lg font-bold text-[#F3E8D2]">
              <span className="text-[#F6C76A] font-black mr-2">กติกา</span>
              เรียงถูกหมด +800 ฿ · ทีมแกล้งกด ⚙️ ดับไฟนาฬิกาได้ทีมละ 1 ครั้ง (ดับไฟ 12 วิ ก่อนนาทีสุดท้าย)
            </div>
          )}
        </footer>
      </div>
    </div>
  );
};
