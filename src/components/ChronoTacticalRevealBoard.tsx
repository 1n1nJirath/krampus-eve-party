import { getRoom2Label } from '../logic/stageNames';
import React, { useMemo } from 'react';
import { DisplayMode, RoundConfig, Team, TeamId } from '../types/game';
import {
  buildChronoKillFeedData,
  CHRONO_BRUTAL_EVENTS,
  getChronoShortUnit,
} from '../logic/chronoLogic';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import {
  Stage1920,
  TALL_FONT,
  TEAM_STAGE_COLORS,
  teamColorSlot,
  TEXT_ON_ART,
  VOICE_FONT,
} from './manor/Stage1920';

interface ChronoTacticalRevealBoardProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  displayMode?: DisplayMode;
}

const charSrc = (team: Team | undefined, tid: TeamId): string => {
  const n = team?.number ?? Number(tid.replace('team', ''));
  return `/art/char-${teamColorSlot(n) + 1}.png`;
};

const BombIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <circle cx="10" cy="14" r="7.5" fill="#B8333D" stroke="#FFF6EA" strokeWidth="1.2" />
    <path
      d="M14.5 8.5l3-3M18 4l1.5-1M19.5 6.5H22"
      stroke="#F6C76A"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

const ShieldIcon: React.FC<{ size: number; broken?: boolean }> = ({ size, broken }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <path
      d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"
      fill={broken ? '#3A4652' : '#4C86B0'}
      stroke={broken ? '#FF9A9A' : '#FFF6EA'}
      strokeWidth="1.2"
    />
    {broken && (
      <path
        d="M12 4l-2 5 3 2-2 4 2 4"
        stroke="#FF9A9A"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
    )}
  </svg>
);

const CoinIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <circle cx="12" cy="12" r="9" fill="#F6C76A" stroke="#8E5A22" strokeWidth="1.4" />
    <circle cx="12" cy="12" r="5.5" fill="none" stroke="#8E5A22" strokeWidth="1.2" />
  </svg>
);

function resolveQuestionNumber(round: RoundConfig): number {
  const m = String(round.presetId || round.title || '').match(/(\d+)\s*$/);
  if (m) {
    const parsed = Number(m[1]);
    // Preset ids run tj-1..tj-9, three questions per part
    if (parsed >= 1) return ((parsed - 1) % 3) + 1;
  }
  return 1;
}

/**
 * Room 2.2 Boxless 2-Column Kill Feed & Net Impact Stage (strict 1920x1080):
 * - Left (~52%): Staggered live Kill Feed ("ไล่ดูทีละจังหวะ") with dynamic density for > 6 rows.
 * - Right (~44%): Final Net Impact sorted descending ("หักโล่แล้ว โดนจริงกี่ลูก") with unit-aware handicaps.
 */
export const ChronoTacticalRevealBoard: React.FC<ChronoTacticalRevealBoardProps> = ({
  round,
  teams,
}) => {
  const activeEventDef = round.chronoActiveEvent
    ? CHRONO_BRUTAL_EVENTS.find((e) => e.id === round.chronoActiveEvent)
    : null;

  const { feedRows, netImpacts } = useMemo(
    () => buildChronoKillFeedData(round, teams),
    [round, teams]
  );

  const shortUnit = getChronoShortUnit(round);
  const questionNumber = resolveQuestionNumber(round);

  const teamLabel = (tid: TeamId) => getDisplayTeamLabel(teams[tid], tid);
  const teamColor = (tid: TeamId) =>
    TEAM_STAGE_COLORS[teamColorSlot(teams[tid]?.number ?? Number(tid.replace('team', '')))];

  // Dynamic density scaling so > 6 rows (up to 14+) ALWAYS fit inside 1920x1080 with zero clipping
  const isDense = feedRows.length > 6;
  const availableFeedHeight = 590;
  const rowH = isDense
    ? Math.max(44, Math.min(72, Math.floor(availableFeedHeight / Math.max(1, feedRows.length))))
    : Math.min(92, Math.floor(availableFeedHeight / Math.max(1, Math.min(6, feedRows.length || 1))));
  const fs = isDense
    ? Math.max(24, Math.min(32, Math.round(rowH * 0.48)))
    : Math.max(30, Math.min(38, Math.round(rowH * 0.44)));
  const imgH = isDense ? Math.max(36, Math.round(rowH * 0.82)) : Math.round(rowH * 0.84);
  const iconSize = Math.round(fs * 1.15);

  // Staggered right-column reveal synced to begin cleanly as the left feed finishes
  const rightBaseDelaySec = Math.min(2.6, feedRows.length * 0.34 + 0.18);

  return (
    <Stage1920 zIndex={20} background="#160D18">
      <style>{`
        @keyframes kf-in{from{opacity:0;transform:translateX(-28px) scale(0.98)}to{opacity:1;transform:none}}
        @keyframes kf-right-in{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
        @keyframes kf-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        .kf-in{animation:kf-in 0.46s cubic-bezier(0.22,1,0.36,1) both}
        .kf-right-in{animation:kf-right-in 0.48s cubic-bezier(0.22,1,0.36,1) both}
        .kf-float{animation:kf-float 3.4s ease-in-out infinite}
        @media (prefers-reduced-motion: reduce){.kf-in,.kf-right-in,.kf-float{animation:none !important}}
      `}</style>

      {/* Moody Dimmed Dark Gothic Cinema Backdrop */}
      <img
        src={MANOR_ASSETS.backgrounds.game2Cinema}
        alt=""
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 85% 75% at 50% 45%, rgba(28,14,24,0.72) 0%, rgba(16,9,16,0.88) 72%, rgba(11,6,11,0.95) 100%)',
        }}
      />

      {/* TOP HEADER ZONE */}
      <div
        style={{
          position: 'absolute',
          left: 80,
          top: 48,
          maxWidth: 1220,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          textShadow: TEXT_ON_ART,
        }}
      >
        <span style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.25, color: '#F6C76A' }}>
          {getRoom2Label('CHRONO_SUB2_TRAP', questionNumber)}
        </span>
        <span
          style={{
            fontFamily: TALL_FONT,
            fontWeight: 900,
            fontSize: 92,
            lineHeight: 1.12,
            color: '#FFF6EA',
          }}
        >
          ใครโดนบ้างน้า~
        </span>
        {activeEventDef && (
          <span style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.3, color: '#E6D8C6' }}>
            ข้อนี้ข้าจับได้{' '}
            <b style={{ fontWeight: 900, color: '#FFE3A8' }}>
              {activeEventDef.icon} {activeEventDef.title}
            </b>
          </span>
        )}
      </div>

      {/* TOP-RIGHT PLAYFUL KRAMPUS + TILTED WARM-GOLD SPEECH */}
      <div
        style={{
          position: 'absolute',
          right: 76,
          top: 32,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 10,
        }}
      >
        <span
          style={{
            display: 'inline-block',
            fontFamily: VOICE_FONT,
            fontWeight: 900,
            fontSize: 38,
            lineHeight: 1.25,
            color: '#F6C76A',
            textShadow: TEXT_ON_ART,
            transform: 'rotate(-3deg)',
            marginBottom: 88,
          }}
        >
          &ldquo;แค้นกันมานานสินะ~&rdquo;
        </span>
        <img
          className="kf-float"
          src={KRAMPUS_SPRITES.gavel}
          alt="ครามปุส"
          style={{
            width: 172,
            height: 202,
            objectFit: 'contain',
            filter: 'drop-shadow(0 12px 24px rgba(0,0,0,0.9))',
          }}
        />
      </div>

      {/* LEFT COLUMN (~52%): ไล่ดูทีละจังหวะ (Staggered Live Kill Feed) */}
      <span
        style={{
          position: 'absolute',
          left: 80,
          top: 318,
          fontWeight: 900,
          fontSize: 34,
          lineHeight: 1.3,
          color: '#F6C76A',
          textShadow: TEXT_ON_ART,
        }}
      >
        ใครปาใส่ใคร
      </span>
      <div
        style={{
          position: 'absolute',
          left: 80,
          top: 374,
          width: 1000,
          height: availableFeedHeight,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          gap: isDense ? 4 : 8,
        }}
      >
        {feedRows.length === 0 && (
          <span style={{ fontSize: 38, fontWeight: 700, lineHeight: 1.35, color: '#CDBFB0', textShadow: TEXT_ON_ART }}>
            ไม่มีใครปาเลย? รักกันดีจัง น่าเบื่อ~
          </span>
        )}
        {feedRows.map((r, i) => (
          <div
            key={`${r.kind}-${r.from}-${i}`}
            className="kf-in"
            style={{
              height: rowH,
              display: 'flex',
              alignItems: 'center',
              gap: isDense ? 12 : 16,
              animationDelay: `${(i * 0.34).toFixed(2)}s`,
              textShadow: TEXT_ON_ART,
              whiteSpace: 'nowrap',
            }}
          >
            <img
              src={charSrc(teams[r.from], r.from)}
              alt=""
              aria-hidden="true"
              style={{ height: imgH, width: Math.round(imgH * 0.85), objectFit: 'contain', flexShrink: 0 }}
            />
            <span style={{ fontWeight: 900, fontSize: fs, lineHeight: 1.25, color: teamColor(r.from) }}>
              {teamLabel(r.from)}
            </span>
            {r.kind === 'attack' ? (
              <>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <BombIcon size={iconSize} />
                  <span
                    className="tabular-nums"
                    style={{ fontWeight: 900, fontSize: fs, color: '#FF8A92' }}
                  >
                    ×{r.count}
                  </span>
                </span>
                <svg
                  aria-hidden="true"
                  width={Math.round(fs * 1.6)}
                  height={Math.round(fs * 0.78)}
                  viewBox="0 0 74 34"
                  className="shrink-0"
                >
                  <path
                    d="M4 17 H62 M50 5 L66 17 L50 29"
                    fill="none"
                    stroke="#FF8A92"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <img
                  src={charSrc(teams[r.to], r.to)}
                  alt=""
                  aria-hidden="true"
                  style={{ height: imgH, width: Math.round(imgH * 0.85), objectFit: 'contain', flexShrink: 0 }}
                />
                <span style={{ fontWeight: 900, fontSize: fs, lineHeight: 1.25, color: teamColor(r.to) }}>
                  {teamLabel(r.to)}
                </span>
              </>
            ) : (
              <>
                {r.kind === 'defense' && <ShieldIcon size={iconSize} />}
                {r.kind === 'shatter' && <ShieldIcon size={iconSize} broken />}
                {r.kind === 'penalty' && <CoinIcon size={iconSize} />}
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: fs,
                    lineHeight: 1.25,
                    color:
                      r.kind === 'defense'
                        ? '#8CC8F0'
                        : r.kind === 'penalty'
                        ? '#FDE68A'
                        : '#FF9A9A',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {r.text}
                </span>
              </>
            )}
          </div>
        ))}
      </div>

      {/* RIGHT COLUMN (~44%): หักโล่แล้ว โดนจริงกี่ลูก (Final Net Impact Sorted Descending) */}
      <span
        style={{
          position: 'absolute',
          left: 1140,
          top: 318,
          fontWeight: 900,
          fontSize: 34,
          lineHeight: 1.3,
          color: '#F6C76A',
          textShadow: TEXT_ON_ART,
        }}
      >
        หักโล่แล้ว โดนจริงกี่ลูก
      </span>
      <div
        style={{
          position: 'absolute',
          left: 1140,
          top: 374,
          width: 700,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {netImpacts.map(({ teamId, netTraps, handicapText }, idx) => (
          <div
            key={teamId}
            className="kf-right-in"
            style={{
              height: 134,
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              opacity: netTraps === 0 ? 0.68 : 1,
              animationDelay: `${(rightBaseDelaySec + idx * 0.14).toFixed(2)}s`,
              textShadow: TEXT_ON_ART,
            }}
          >
            <img
              src={charSrc(teams[teamId], teamId)}
              alt={teamLabel(teamId)}
              style={{
                height: 114,
                width: 92,
                objectFit: 'contain',
                flexShrink: 0,
                filter:
                  netTraps === 0
                    ? 'saturate(0.55)'
                    : 'drop-shadow(0 0 14px rgba(220,40,50,0.58))',
              }}
            />
            <div style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span
                style={{
                  fontWeight: 900,
                  fontSize: 38,
                  lineHeight: 1.2,
                  color: teamColor(teamId),
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {teamLabel(teamId)}
              </span>
              <span
                style={{
                  fontWeight: 700,
                  fontSize: 29,
                  lineHeight: 1.25,
                  color: netTraps === 0 ? '#CDBFB0' : '#FFE3A8',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {handicapText}
              </span>
            </div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <BombIcon size={54} />
              <span
                className="tabular-nums"
                style={{
                  fontWeight: 900,
                  fontSize: 64,
                  lineHeight: 1,
                  minWidth: 44,
                  textAlign: 'right',
                  color: netTraps === 0 ? '#9E9086' : netTraps >= 3 ? '#FF8A92' : '#FFF6EA',
                }}
              >
                {netTraps}
              </span>
            </span>
          </div>
        ))}
      </div>

      {/* BOTTOM CENTERED FOOTER CALLOUT (Unboxed, Unit-Aware) */}
      <span
        style={{
          position: 'absolute',
          left: 80,
          right: 80,
          bottom: 40,
          textAlign: 'center',
          fontWeight: 800,
          fontSize: 36,
          lineHeight: 1.3,
          color: '#FFE3A8',
          textShadow: TEXT_ON_ART,
        }}
      >
        โดนแล้วยังทายตรงเป๊ะ หรือพลาดแค่ 1 {shortUnit} ข้าจ่าย 2 เท่า!
      </span>
    </Stage1920>
  );
};
