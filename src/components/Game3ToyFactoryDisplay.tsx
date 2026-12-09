import React from 'react';
import { RoundConfig, Team, TeamId, ToyFactoryDataset } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { GAME3_SHUFFLE_DURATION } from '../logic/toyFactoryLogic';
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

const TEAM_COLORS: Record<TeamId, string> = {
  team1: '#FCA5A5',
  team2: '#6EE7B7',
  team3: '#FDE68A',
  team4: '#7DD3FC',
};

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
  const bufferSec = tf.bufferEndsAt
    ? Math.max(0, Math.ceil((tf.bufferEndsAt - toyNowMs) / 1000))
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

  const activeTimerSec =
    tf.phase === 'PREP_10S'
      ? prepSec
      : tf.phase === 'SHUFFLE_BUFFER_10S'
      ? bufferSec
      : mainSec;
  const isUrgent =
    activeTimerSec > 0 && activeTimerSec <= 10 && tf.phase !== 'REVEAL_JUDGE';

  const isReveal = tf.phase === 'REVEAL_JUDGE';
  const errorsCount = tf.revealSlots.filter((s) => s.verdict === 'WRONG').length;
  const allJudged =
    tf.revealSlots.length > 0 && tf.revealSlots.every((s) => Boolean(s.verdict));

  // Build 12 gift box slots for conveyor belts (1-6 top belt, 7-12 bottom belt)
  const slots = isReveal
    ? tf.revealSlots.map((s) => {
        const hasRealValue = Boolean(s.realValue && s.realValue.trim().length > 0);
        return {
          key: `${s.itemId}-${s.index}`,
          open: Boolean(s.revealed || round.status === 'REVEALED'),
          label: s.isMystery && !s.revealed && round.status !== 'REVEALED' ? 'ตัวปริศนา' : s.label,
          valueText:
            (s.revealed || round.status === 'REVEALED') && hasRealValue
              ? s.realValue
              : `❓ ... ${unitLabel}`,
          mystery: Boolean(s.isMystery),
          verdict: s.verdict,
          spotlight: Boolean(s.isMystery && tf.mysterySpotlightActive),
        };
      })
    : tf.assignments.map((a, i) => ({
        key: `${a.itemId}-${i}`,
        open: false,
        label: a.isMystery ? '❓ ตัวปริศนา' : `ของขวัญ #${i + 1}`,
        valueText: a.isMystery ? `❓ ... ${unitLabel}` : `... ${unitLabel}`,
        mystery: Boolean(a.isMystery),
        verdict: undefined as 'CORRECT' | 'WRONG' | undefined,
        spotlight: false,
      }));

  const half = slots.length > 6 ? Math.ceil(slots.length / 2) : slots.length;
  const rows = slots.length > 6 ? [slots.slice(0, half), slots.slice(half)] : [slots];
  const cols = Math.max(4, half);
  const categoryTitle = activeDs?.title || 'เลือกหมวดของเล่นผีสิง';

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Full-Bleed Dark Christmas Toy Factory Backdrop */}
      <img
        src={MANOR_ASSETS.backgrounds.game3ToyFactory}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(28,16,32,0.52) 0%, rgba(16,10,18,0.8) 72%, rgba(10,6,12,0.92) 100%)',
        }}
      />

      {/* Warm Ceiling Factory Lamps */}
      <div
        className="mn-lamp pointer-events-none absolute left-[16%] -top-40 w-[440px] h-[440px] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(255,214,140,0.34) 0%, rgba(255,214,140,0) 65%)',
        }}
      />
      <div
        className="mn-lamp pointer-events-none absolute right-[18%] -top-44 w-[480px] h-[480px] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(255,214,140,0.3) 0%, rgba(255,214,140,0) 65%)',
          animationDelay: '-1.4s',
        }}
      />

      {/* MAIN BOXLESS STAGE */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between px-[3.2vw] pt-[2vh] pb-[2vh] gap-2">
        {/* TOP HEADER: Floating Left Title + Floating Right Roles, Mascots & Giant Gold Timer */}
        <header className="flex items-start justify-between gap-4 shrink-0">
          {/* Floating Top-Left Header (Zero Boxes) */}
          <div
            className="flex flex-col gap-0.5 max-w-[54vw]"
            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 6px 22px rgba(0,0,0,0.95)' }}
          >
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span
                className="font-black text-[#F6C76A]"
                style={{ fontSize: 'clamp(1.1rem, 1.7vw, 2.2rem)' }}
              >
                ห้อง 3
              </span>
              <span
                className="font-bold text-[#FFF6EA]"
                style={{
                  fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                  fontSize: 'clamp(1.2rem, 1.9vw, 2.5rem)',
                }}
              >
                โรงงานของเล่น
              </span>
              <span className="text-sm md:text-base font-bold text-[#E6D8C6]/85">
                · รอบ {tf.roundIndex}/{tf.pairings.length || 4}
              </span>
            </div>

            <h1
              className="font-black text-[#F8F1E3] leading-tight line-clamp-2"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize:
                  categoryTitle.length > 42
                    ? 'clamp(1.25rem, 2.05vw, 2.65rem)'
                    : 'clamp(1.5rem, 2.55vw, 3.3rem)',
              }}
            >
              {categoryTitle}
            </h1>

            {activeDs?.direction && (
              <div
                className="font-extrabold text-[#F6C76A]"
                style={{ fontSize: 'clamp(0.95rem, 1.35vw, 1.75rem)' }}
              >
                {activeDs.direction}
              </div>
            )}
          </div>

          {/* Floating Top-Right Roles + Team Mascots + Krampus + Giant Gold Countdown Timer */}
          <div className="flex items-center gap-4 shrink-0">
            {/* Compact Boxless Role Indicators with Full-Body Team Mascots */}
            <div
              className="hidden lg:flex items-center gap-4"
              style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
            >
              <div className="flex items-center gap-1.5">
                <img
                  src={getTeamCharSrc(sortingTeam, sortingTeamId)}
                  alt={getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                  className="h-14 w-auto object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold text-[#CDBFB0]">
                    🎯 เลือกหมวด &amp; 🧩 เรียง
                  </div>
                  <div
                    className="text-base font-black"
                    style={{ color: TEAM_COLORS[sortingTeamId] }}
                  >
                    {getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <img
                  src={getTeamCharSrc(holdingTeam, holdingTeamId)}
                  alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                  className="h-14 w-auto object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold text-[#CDBFB0]">🃏 ถือคำตอบ</div>
                  <div
                    className="text-base font-black"
                    style={{ color: TEAM_COLORS[holdingTeamId] }}
                  >
                    {getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                  </div>
                </div>
              </div>

              <div className="leading-tight">
                <div className="text-[11px] font-bold text-rose-300">😈 แกล้ง (SHUFFLE)</div>
                <div className="text-sm font-black text-[#FFF6EA]">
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

            {/* Giant Glowing Gold Tabular Countdown Display */}
            {!isReveal && (
              <div
                aria-label={`เหลือเวลา ${activeTimerSec} วินาที`}
                className={`font-black tabular-nums leading-none text-right min-w-[4.5rem] ${
                  isUrgent ? 'text-[#FF6B7B] animate-pulse' : 'text-[#F6C76A]'
                }`}
                style={{
                  fontSize: 'clamp(3rem, 5.2vw, 6.8rem)',
                  textShadow: isUrgent
                    ? '0 0 28px rgba(239,68,68,0.85), 0 4px 12px rgba(0,0,0,0.95)'
                    : '0 0 26px rgba(246,199,106,0.6), 0 4px 12px rgba(0,0,0,0.95)',
                }}
              >
                {activeTimerSec}
              </div>
            )}
          </div>
        </header>

        {/* CENTER STAGE CONTENT BY PHASE */}
        {tf.phase === 'TOPIC_SELECT' ? (
          /* VERTICAL TOP-TO-BOTTOM CATEGORY SELECTION LIST (แนวลงมา ไม่เอาแนวข้าง) */
          <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 max-w-4xl w-full mx-auto">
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
                🎯 {getDisplayTeamLabel(sortingTeam, sortingTeamId)} กำลังเลือกหมวดของเล่น...
              </div>
            </div>

            <div className="w-full flex flex-col gap-2">
              {datasets.map((ds, dIdx) => {
                const used = tf.usedDatasetIds.includes(ds.id);
                return (
                  <div
                    key={ds.id}
                    className={`w-full px-5 py-2.5 rounded-2xl flex items-center justify-between gap-3 transition ${
                      used
                        ? 'bg-[#120D0D]/55 text-[#9485A8] opacity-45 line-through'
                        : 'bg-[#25161B]/80 text-[#FFF6EA] shadow-[0_6px_20px_rgba(0,0,0,0.65)]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#F6C76A] text-[#1A0F0A] font-black tabular-nums text-sm flex items-center justify-center shrink-0">
                        {dIdx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-base md:text-xl font-black truncate">{ds.title}</div>
                        <div className="text-xs md:text-sm font-bold text-[#F6C76A]/90 truncate">
                          {ds.direction}
                        </div>
                      </div>
                    </div>
                    {used && (
                      <span className="text-xs font-black text-[#CDBFB0] shrink-0">ใช้แล้ว</span>
                    )}
                  </div>
                );
              })}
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
                    className="grid gap-2.5 xl:gap-4 px-3 items-end"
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
                            gap: 6,
                            animationDelay: `${-(n * 0.37).toFixed(2)}s`,
                          }}
                        >
                          {/* Clean Item Name + Value/Unit Placeholder Above Box (Zero Empty Parens) */}
                          <div
                            className="min-h-[62px] pb-3 flex flex-col justify-end items-center text-center leading-tight px-1"
                            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
                          >
                            <span className="font-black text-xs md:text-sm xl:text-base text-[#FFF6EA] line-clamp-2">
                              {b.label}
                            </span>
                            <span
                              className={`text-xs md:text-sm font-extrabold tabular-nums mt-0.5 ${
                                b.open ? 'text-[#F6C76A]' : 'text-[#F6C76A]/85'
                              }`}
                            >
                              {b.valueText}
                            </span>
                          </div>

                          {/* Festive Wrapped Christmas Gift Box */}
                          <div
                            style={{
                              position: 'relative',
                              width: 'clamp(92px, 8.6vw, 146px)',
                              height: 'clamp(74px, 7.2vw, 106px)',
                              borderRadius: 12,
                              background: bg,
                              boxShadow:
                                'inset 0 -10px 0 rgba(0,0,0,0.22), 0 10px 18px rgba(0,0,0,0.55)',
                              filter: glow,
                              opacity: b.verdict === 'WRONG' ? 0.88 : 1,
                            }}
                          >
                            {/* Gift Lid (Lifts & Tilts Open on Reveal) */}
                            <div
                              style={{
                                position: 'absolute',
                                left: -6,
                                right: -6,
                                top: -10,
                                height: 22,
                                borderRadius: 8,
                                background: bg,
                                boxShadow: 'inset 0 -5px 0 rgba(0,0,0,0.2)',
                                transform: b.open ? 'translateY(-14px) rotate(-8deg)' : 'none',
                                transition: 'transform 500ms cubic-bezier(0.3,1.5,0.5,1)',
                              }}
                            />
                            {/* Vertical Ribbon */}
                            <div
                              style={{
                                position: 'absolute',
                                top: -10,
                                bottom: 0,
                                left: '50%',
                                width: 18,
                                marginLeft: -9,
                                background: ribbon,
                              }}
                            />
                            {/* Center Medallion: Number / ✓ / ✗ */}
                            <div
                              style={{
                                position: 'absolute',
                                left: '50%',
                                top: '52%',
                                width: 44,
                                height: 44,
                                margin: '-22px 0 0 -22px',
                                borderRadius: 999,
                                background: '#FFF6EA',
                                color: '#2B2238',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 3px 8px rgba(0,0,0,0.4)',
                              }}
                            >
                              {b.verdict === 'CORRECT' ? (
                                <span className="text-xl font-black text-[#16A34A]">✓</span>
                              ) : b.verdict === 'WRONG' ? (
                                <span className="text-xl font-black text-[#DC2626]">✗</span>
                              ) : (
                                <span className="text-xl font-black tabular-nums">{n}</span>
                              )}
                            </div>

                            {/* Reveal Verdict Pill Floating at Bottom Edge */}
                            {b.verdict && (
                              <div
                                className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap shadow ${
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
                      animationPlayState: isReveal ? 'paused' : 'running',
                    }}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* BOTTOM-LEFT FLOATING RULE SUMMARY + REVEAL OUTCOME LINE */}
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
              เรียงถูกหมด +800 ฿ · ทีมแกล้งกด SHUFFLE ป่วนได้ 1 ครั้ง (
              {tf.shuffleDurationSeconds || GAME3_SHUFFLE_DURATION} วิ)
              {tf.lastShuffleTeamId && (
                <span className="ml-3 text-[#FCA5A5] font-black">
                  · 😈 {getDisplayTeamLabel(teams[tf.lastShuffleTeamId], tf.lastShuffleTeamId)}{' '}
                  กด SHUFFLE แล้ว!
                </span>
              )}
            </div>
          )}
        </footer>
      </div>

      {/* GIANT 60s MEMORIZATION OR SHUFFLE BUFFER OVERLAY (WITH TEAM MASCOTS) */}
      {(tf.phase === 'PREP_10S' || tf.phase === 'SHUFFLE_BUFFER_10S') && (
        <div
          role="status"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 px-6 text-center backdrop-blur-sm"
          style={{
            background:
              tf.phase === 'SHUFFLE_BUFFER_10S'
                ? 'rgba(60, 8, 16, 0.86)'
                : 'rgba(18, 10, 20, 0.84)',
            textShadow: '0 4px 16px rgba(0,0,0,0.95)',
          }}
        >
          {tf.phase === 'SHUFFLE_BUFFER_10S' && tf.lastShuffleTeamId ? (
            <div className="flex flex-col items-center gap-2">
              <img
                src={getTeamCharSrc(teams[tf.lastShuffleTeamId], tf.lastShuffleTeamId)}
                alt={getDisplayTeamLabel(teams[tf.lastShuffleTeamId], tf.lastShuffleTeamId)}
                className="h-36 md:h-44 w-auto object-contain drop-shadow-[0_0_24px_rgba(246,199,106,0.85)]"
              />
              <div className="text-2xl md:text-4xl font-black text-[#F6C76A]">
                😈 {getDisplayTeamLabel(teams[tf.lastShuffleTeamId], tf.lastShuffleTeamId)}{' '}
                กด SHUFFLE ป่วน!
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <img
                src={getTeamCharSrc(holdingTeam, holdingTeamId)}
                alt={getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                className="mn-bob h-32 md:h-40 w-auto object-contain drop-shadow-[0_0_20px_rgba(246,199,106,0.75)]"
              />
              <div className="text-3xl md:text-5xl font-black text-[#F6C76A]">
                เตรียมตัวจำคำตอบลับ (60 วินาที)
              </div>
            </div>
          )}

          <div className="text-7xl md:text-9xl font-black tabular-nums leading-none text-[#FFF6EA]">
            {tf.phase === 'SHUFFLE_BUFFER_10S' ? bufferSec : prepSec}
          </div>

          <div className="text-xl md:text-3xl font-bold text-[#F3E8D2]">
            {tf.phase === 'SHUFFLE_BUFFER_10S'
              ? `หยุดถาม! ${getDisplayTeamLabel(holdingTeam, holdingTeamId)} เช็กของใหม่ในมือถือ (${tf.shuffleDurationSeconds || GAME3_SHUFFLE_DURATION} วิ)`
              : `${getDisplayTeamLabel(holdingTeam, holdingTeamId)} รีบจำข้อมูลลับในมือถือ!`}
          </div>
        </div>
      )}
    </div>
  );
};
