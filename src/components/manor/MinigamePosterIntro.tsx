import React from 'react';
import { LastManMinigameId } from '../../types/game';
import { MANOR_ASSETS } from '../../config/manorAssets';
import { KRAMPUS_SPRITES, KrampusPose } from '../../utils/krampusSprites';
import {
  Stage1920,
  TALL_FONT,
  TEAM_STAGE_COLORS,
  teamColorSlot,
  TEXT_ON_ART,
  VOICE_FONT,
} from './Stage1920';
import { MINIGAME_POSTER_ART } from './minigamePosterArt';

export interface MinigamePosterSpec {
  title: string;
  subtitle: string;
  krampusQuote: string;
  krampusPose: KrampusPose;
  accentGlow: string;
}

export const MINIGAME_POSTER_SPECS: Record<LastManMinigameId, MinigamePosterSpec> = {
  POISONED_WINE: {
    title: 'ถ้วยยาพิษ',
    subtitle: 'ถ้วยไหนมียาพิษ? ดื่มผิดเสียหัวใจ',
    krampusQuote: 'ดื่มให้ดีล่ะ~',
    krampusPose: 'poison',
    accentGlow: 'rgba(132,204,22,0.22)',
  },
  SPLIT_OR_STEAL: {
    title: 'แบ่ง หรือ แย่ง',
    subtitle: 'ไว้ใจกัน หรือหักหลังเอาไปคนเดียว?',
    krampusQuote: 'ใจใครดำกว่ากัน~',
    krampusPose: 'gold',
    accentGlow: 'rgba(245,158,11,0.24)',
  },
  DARE_VOTE: {
    title: 'โหวตประหาร',
    subtitle: 'ทีมที่รอดเป็นคนตัดสินชะตา',
    krampusQuote: 'ไว้ชีวิต หรือประหาร?',
    krampusPose: 'gavel',
    accentGlow: 'rgba(220,38,38,0.26)',
  },
  DEATH_DICE: {
    title: 'ลูกเต๋ามรณะ',
    subtitle: 'ทอยเต๋าสู้ครามปุส แต้มน้อยกว่าเจ็บตัว',
    krampusQuote: 'แพ้ก็เจ็บนะ~',
    krampusPose: 'dice',
    accentGlow: 'rgba(225,29,72,0.26)',
  },
  AMIDAKUJI: {
    title: 'บันไดผี 6 เส้น',
    subtitle: 'เลือกเส้น 1–6 · หมอกบังสะพานไว้หมด',
    krampusQuote: 'หมอกหนาจัง~',
    krampusPose: 'lantern',
    accentGlow: 'rgba(56,189,248,0.24)',
  },
};

const INTRO_CSS = `@keyframes i-black{0%,20.83%{opacity:1}24.17%,100%{opacity:0;pointer-events:none}}
@keyframes i-bulb{0%{transform:rotate(14deg);opacity:0}2.50%{opacity:1}4.17%{opacity:0.25}5.00%{opacity:1}7.50%{transform:rotate(-10deg)}12.50%{transform:rotate(8deg);opacity:1}13.33%{opacity:0.15}14.17%{opacity:1}18.33%{transform:rotate(-5deg)}100%{transform:rotate(-5deg)}}
@keyframes i-stamp{0%,8.33%{opacity:0;transform:scale(2.6)}10.83%{opacity:1;transform:scale(1)}17.50%{opacity:1;transform:scale(1.03)}18.75%{opacity:1;transform:translateX(-24px) skewX(-14deg)}20.00%{opacity:0.6;transform:translateX(32px) skewX(16deg)}21.67%,100%{opacity:0;transform:scale(1.08);pointer-events:none}}
@keyframes i-flash{0%,10.42%{opacity:0}11.00%{opacity:0.55}15.00%,100%{opacity:0;pointer-events:none}}
@keyframes i-static{0%,18.33%{opacity:0}20.00%{opacity:0.95}22.92%{opacity:0.85}24.58%,100%{opacity:0;pointer-events:none}}
@keyframes i-poster{0%,23.33%{opacity:0;transform:translateY(-1100px) rotate(-14deg)}28.33%{opacity:1;transform:translateY(22px) rotate(2deg)}30.00%{transform:translateY(-6px) rotate(-1deg)}31.67%,100%{opacity:1;transform:none}}
@keyframes i-tape{0%,29.50%{opacity:0;transform:scale(1.35)}32.50%,100%{opacity:1;transform:scale(1)}}
@keyframes i-title{0%,30.00%{opacity:0;transform:translateX(72px) scale(1.12)}32.92%{opacity:1;transform:scale(0.98)}34.17%,100%{opacity:1;transform:none}}
@keyframes i-players{0%,35.00%{opacity:0;transform:translateY(48px)}38.33%,100%{opacity:1;transform:none}}
@keyframes i-kr{0%,40.00%{opacity:0;transform:translateX(260px)}42.50%{opacity:1;transform:translateX(-12px)}44.17%,100%{opacity:1;transform:none}}
.i-black,.i-bulb,.i-stamp,.i-flash,.i-static,.i-poster,.i-tape,.i-title,.i-players,.i-kr{animation-duration:10s;animation-timing-function:ease-out;animation-fill-mode:both;animation-iteration-count:1}
.i-black{animation-name:i-black}.i-bulb{animation-name:i-bulb;animation-timing-function:ease-in-out}.i-stamp{animation-name:i-stamp}.i-flash{animation-name:i-flash}.i-static{animation-name:i-static;animation-timing-function:steps(4)}.i-poster{animation-name:i-poster}.i-tape{animation-name:i-tape}.i-title{animation-name:i-title}.i-players{animation-name:i-players}.i-kr{animation-name:i-kr}
.mg-still .i-black,.mg-still .i-stamp,.mg-still .i-flash,.mg-still .i-static{display:none !important}
.mg-still .i-poster,.mg-still .i-tape,.mg-still .i-title,.mg-still .i-players,.mg-still .i-kr{animation:none}
@media (prefers-reduced-motion: reduce){.i-black,.i-stamp,.i-flash,.i-static{display:none !important}.i-poster,.i-tape,.i-title,.i-players,.i-kr,.i-bulb{animation:none}}`;

export interface MinigamePosterPlayer {
  id: string;
  label: string;
  number: number;
}

/**
 * Full-screen 1920x1080 Killing Floor Minigame Intro Poster Stage:
 * Dark room + flickering bulb -> "MINIGAME / มินิเกม!" slam -> static cut ->
 * tilted taped poster drops in + glowing Thai title + staggered Killing Floor mascots + Krampus pose.
 * Stays cleanly settled until Admin advances to `MINIGAME_RULES`.
 */
export const MinigamePosterIntro: React.FC<{
  minigameId: LastManMinigameId;
  currentMinigameNumber: number;
  totalMinigames?: number;
  players: MinigamePosterPlayer[];
  still?: boolean;
}> = ({ minigameId, currentMinigameNumber, totalMinigames = 5, players, still = false }) => {
  const spec = MINIGAME_POSTER_SPECS[minigameId] || MINIGAME_POSTER_SPECS.DEATH_DICE;
  const art = MINIGAME_POSTER_ART[minigameId] || MINIGAME_POSTER_ART.DEATH_DICE;
  const poseSrc = KRAMPUS_SPRITES[spec.krampusPose];
  const displayNo = Math.max(1, Math.min(totalMinigames, currentMinigameNumber));
  const titleSize = spec.title.length > 11 ? 136 : spec.title.length > 8 ? 156 : 182;

  return (
    <Stage1920 zIndex={60} background="#0B0708">
      <style>{INTRO_CSS}</style>
      <div className={still ? 'mg-still' : ''} style={{ position: 'absolute', inset: 0 }}>
        {/* Dark Gothic Grand Staircase Backdrop + Trial Accent Ambient Glow */}
        <img
          src={MANOR_ASSETS.backgrounds.game4Stairs}
          alt=""
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'saturate(0.6) brightness(0.52)',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse 62% 72% at 26% 50%, ${spec.accentGlow} 0%, rgba(11,7,8,0.58) 58%, rgba(11,7,8,0.92) 100%)`,
          }}
        />

        {/* LEFT FOCAL ZONE: Tilted Taped Illustrated Screen-Print Poster */}
        <div className="i-poster" style={{ position: 'absolute', left: 170, top: 96, width: 620, height: 880 }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: 'rotate(-3deg)',
              boxShadow: '0 30px 70px rgba(0,0,0,0.88)',
            }}
          >
            <div
              role="img"
              aria-label={`โปสเตอร์มินิเกม ${spec.title}`}
              style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}
              dangerouslySetInnerHTML={{ __html: art }}
            />
            {/* Masking-tape strips at corners */}
            <span
              className="i-tape"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: -20,
                top: -14,
                width: 120,
                height: 38,
                background: 'rgba(232,222,196,0.78)',
                transform: 'rotate(-24deg)',
              }}
            />
            <span
              className="i-tape"
              aria-hidden="true"
              style={{
                position: 'absolute',
                right: -24,
                top: -10,
                width: 120,
                height: 38,
                background: 'rgba(232,222,196,0.72)',
                transform: 'rotate(28deg)',
              }}
            />
            <span
              className="i-tape"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: -18,
                bottom: -8,
                width: 110,
                height: 36,
                background: 'rgba(232,222,196,0.72)',
                transform: 'rotate(26deg)',
              }}
            />
          </div>
        </div>

        {/* RIGHT FOCAL ZONE: Dynamic Eyebrow, Glowing Thai Display Title & Tagline */}
        <div
          style={{
            position: 'absolute',
            left: 900,
            top: 116,
            width: 930,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            textShadow: TEXT_ON_ART,
          }}
        >
          <span
            className="i-title"
            style={{ fontSize: 36, fontWeight: 800, lineHeight: 1.3, color: '#F6C76A' }}
          >
            ลานประหาร · มินิเกม {displayNo}/{totalMinigames}
          </span>
          <div className="i-title" style={{ minHeight: titleSize * 1.15, transformOrigin: '0 50%' }}>
            <div
              style={{
                fontFamily: TALL_FONT,
                fontWeight: 900,
                fontSize: titleSize,
                lineHeight: 1.1,
                color: '#FFF6EA',
                whiteSpace: 'nowrap',
                textShadow: '0 8px 0 #6E1520, 0 0 48px rgba(220,40,50,0.58)',
              }}
            >
              {spec.title}
            </div>
          </div>
          <span
            className="i-title"
            style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.35, color: '#FFE3A8' }}
          >
            {spec.subtitle}
          </span>
        </div>

        {/* DYNAMIC KILLING FLOOR ROSTER (Actual inKillingFloor Teams, Team 1-4 Labels) */}
        {players.length > 0 && (
          <div
            className="i-players"
            style={{
              position: 'absolute',
              left: 900,
              top: 625,
              maxWidth: 740,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              textShadow: TEXT_ON_ART,
            }}
          >
            <span style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.3, color: '#E6D8C6' }}>
              ผู้ที่ต้องลงเล่น ({players.length} ทีม)
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: players.length >= 4 ? 24 : players.length === 3 ? 32 : 48,
              }}
            >
              {players.map((p) => {
                const slot = teamColorSlot(p.number);
                const charSrc = `/art/char-${slot + 1}.png`;
                const charHeight = players.length >= 4 ? 132 : players.length === 3 ? 150 : 185;
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <img
                      src={charSrc}
                      alt={p.label}
                      style={{
                        height: charHeight,
                        width: 'auto',
                        objectFit: 'contain',
                        filter: 'drop-shadow(0 0 18px rgba(220,40,50,0.6))',
                      }}
                    />
                    <span
                      style={{
                        fontSize: players.length >= 4 ? 28 : 34,
                        fontWeight: 900,
                        lineHeight: 1.25,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                        color: TEAM_STAGE_COLORS[slot],
                      }}
                    >
                      {p.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* BOTTOM-RIGHT CORNER: Matching Krampus Pose Sprite + Tilted Golden Speech */}
        <div
          className="i-kr"
          style={{
            position: 'absolute',
            right: 64,
            bottom: 44,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 8,
          }}
        >
          <span
            style={{
              display: 'inline-block',
              maxWidth: 460,
              fontFamily: VOICE_FONT,
              fontWeight: 900,
              fontSize: 36,
              lineHeight: 1.25,
              color: '#F6C76A',
              textShadow: TEXT_ON_ART,
              transform: 'rotate(-3deg)',
              textAlign: 'right',
            }}
          >
            &ldquo;{spec.krampusQuote}&rdquo;
          </span>
          <img
            src={poseSrc}
            alt="ครามปุส"
            style={{
              width: 230,
              height: 265,
              objectFit: 'contain',
              filter: 'drop-shadow(0 14px 28px rgba(0,0,0,0.92))',
            }}
          />
        </div>

        {/* PRE-SPLASH: Hanging Bulb in Dark Room -> "MINIGAME / มินิเกม!" Slam -> Static Cut */}
        <div
          className="i-black"
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, background: '#070405' }}
        >
          <div
            className="i-bulb"
            style={{
              position: 'absolute',
              left: 960,
              top: 0,
              width: 4,
              height: 300,
              marginLeft: -2,
              background: '#2A2024',
              transformOrigin: '50% 0',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: -26,
                bottom: -50,
                width: 56,
                height: 64,
                borderRadius: '50% 50% 46% 46%',
                background: '#FFE3A8',
                boxShadow:
                  '0 0 60px 30px rgba(255,214,150,0.55), 0 0 240px 120px rgba(255,190,120,0.18)',
              }}
            />
          </div>
        </div>
        <div
          className="i-flash"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: '#B8261F',
            mixBlendMode: 'screen',
          }}
        />
        <div
          className="i-stamp"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 320,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <span
            style={{
              fontFamily: "'Anton', 'IBM Plex Sans Thai Looped', sans-serif",
              fontSize: 64,
              lineHeight: 1,
              color: '#F6C76A',
              letterSpacing: '0.3em',
              paddingLeft: '0.3em',
            }}
          >
            MINIGAME
          </span>
          <div
            style={{
              fontFamily: TALL_FONT,
              fontWeight: 900,
              fontSize: 260,
              lineHeight: 1.1,
              color: '#FFF6EA',
              whiteSpace: 'nowrap',
              textShadow: '10px 10px 0 #B8261F, 0 0 60px rgba(220,40,50,0.7)',
            }}
          >
            มินิเกม!
          </div>
        </div>
        <svg
          className="i-static"
          aria-hidden="true"
          width={1920}
          height={1080}
          style={{ position: 'absolute', inset: 0 }}
        >
          <filter id="mg-static" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves={1} seed={2} />
            <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.4 -0.9" />
          </filter>
          <rect width="1920" height="1080" fill="#0B0708" />
          <rect width="1920" height="1080" filter="url(#mg-static)" opacity={0.8} />
          <g fill="rgba(255,255,255,0.25)">
            <rect y="210" width="1920" height="14" />
            <rect y="520" width="1920" height="30" />
            <rect y="790" width="1920" height="10" />
          </g>
        </svg>
      </div>
    </Stage1920>
  );
};
