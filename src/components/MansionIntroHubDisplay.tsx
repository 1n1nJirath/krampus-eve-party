import React from 'react';
import { Crown, Check } from 'lucide-react';
import { GameStage, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';

interface MansionIntroHubDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  clearedStages: GameStage[];
}

function getTeamCharSrc(team: Team | undefined, tid: TeamId): string {
  const n = team?.number ?? Number(tid.replace('team', ''));
  const slot = ((Math.max(1, n) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

const HUB_ROOMS: Array<{
  num: number;
  stage: GameStage;
  title: string;
  subtitle: string;
  bgArt: string;
  posClass: string;
  hasCrown?: boolean;
}> = [
  {
    num: 1,
    stage: 'POLL_MINE',
    title: 'โถงประตู',
    subtitle: 'หลังประตูมีอะไร ลองเปิดดูสิ~',
    bgArt: MANOR_ASSETS.backgrounds.game1Doors,
    posClass: 'top-[57%] left-[1%]',
  },
  {
    num: 2,
    stage: 'TIMEJINX',
    title: 'โรงหนังย้อนเวลา',
    subtitle: 'จำได้ไหมว่าเรื่องนี้เกิดปีไหน?',
    bgArt: MANOR_ASSETS.backgrounds.game2Cinema,
    posClass: 'top-[28%] left-[27%]',
  },
  {
    num: 3,
    stage: 'QUIXORT',
    title: 'โรงงานของเล่น',
    subtitle: 'เรียงของเล่นให้ถูกล่ะ~',
    bgArt: MANOR_ASSETS.backgrounds.game3ToyFactory,
    posClass: 'top-[54%] left-[53%]',
  },
  {
    num: 4,
    stage: 'TRIVIA_MURDER',
    title: 'บันไดสู่บัลลังก์',
    subtitle: 'ปีนให้ไว ข้าตามมาติดๆ~',
    bgArt: MANOR_ASSETS.backgrounds.game4Stairs,
    posClass: 'top-[7%] right-[1%]',
    hasCrown: true,
  },
];

export const MansionIntroHubDisplay: React.FC<MansionIntroHubDisplayProps> = ({
  round,
  teams,
  clearedStages,
}) => {
  const isMansionSlide1 = round.introStep === 'MANSION';

  if (isMansionSlide1) {
    /* =========================================================================
       INTRO SLIDE 1: Exterior Dark Gothic Mansion + 4 Teams Standing in Snow
    ========================================================================= */
    return (
      <div
        className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
        style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
      >
        {/* Full-bleed snowy Dark Gothic Mansion exterior */}
        <img
          src="/art/manor-exterior.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(12,10,20,0.68) 0%, rgba(16,12,24,0.32) 48%, rgba(10,8,14,0.86) 100%)',
          }}
        />

        <div className="relative z-10 w-full h-full flex flex-col justify-between px-10 py-8 xl:px-16 xl:py-12">
          {/* Top-Left Floating Story Text (NO Box) */}
          <div
            className="max-w-3xl"
            style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
          >
            <div className="text-base xl:text-xl font-extrabold tracking-wide text-[#C89D54]">
              บทนำ · คืนคริสต์มาสอีฟ
            </div>
            <h1
              className="mt-2 font-black text-[#FFF6EA] leading-tight"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(2.2rem, 3.8vw, 4.4rem)',
              }}
            >
              เด็กดื้อ 4 ทีม หลงมาถึงหน้าบ้านข้า
            </h1>
            <p className="mt-3 text-xl xl:text-3xl italic font-semibold text-[#F3E8D2]/95">
              ไฟเปิดอยู่ ประตูก็ไม่ได้ล็อก... เข้ามาสิ~
            </p>
          </div>

          {/* Foreground: 4 Full-Body Team Character Sprites + Bottom-Right Callout */}
          <div className="flex items-end justify-between gap-6 pb-2">
            <div className="flex items-end gap-6 xl:gap-10">
              {TEAM_ORDER.map((tid) => {
                const t = teams[tid];
                const label = t ? getDisplayTeamLabel(t) : `Team ${tid.replace('team', '')}`;
                return (
                  <div
                    key={tid}
                    className="flex flex-col items-center gap-2"
                    style={{ textShadow: '0 3px 12px rgba(0,0,0,0.95)' }}
                  >
                    <img
                      src={getTeamCharSrc(t, tid)}
                      alt={label}
                      className="h-36 md:h-44 xl:h-56 w-auto object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.9)]"
                    />
                    <span className="text-lg xl:text-2xl font-black text-[#F6C76A] tracking-wide">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom-Right Glowing Gold Arch Callout */}
            <div
              className="flex flex-col items-center gap-2 shrink-0"
              style={{ textShadow: '0 3px 14px rgba(0,0,0,0.95)' }}
            >
              <div
                className="w-20 h-24 xl:w-24 xl:h-28 rounded-t-full border-4 border-[#F6C76A] bg-[#4A0E17]/75 flex items-center justify-center animate-pulse"
                style={{
                  boxShadow:
                    '0 0 30px rgba(246,199,106,0.65), inset 0 0 20px rgba(246,199,106,0.35)',
                }}
              >
                <span className="text-3xl xl:text-4xl">🚪</span>
              </div>
              <span className="text-lg xl:text-2xl font-black text-[#F6C76A]">
                เปิดประตูคฤหาสน์
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================================
     INTRO SLIDE 2 = THE ONLY GAME HUB (Mansion Grand Hall + 4-Room Map Path)
  ========================================================================= */
  const stageOrder: GameStage[] = ['POLL_MINE', 'TIMEJINX', 'QUIXORT', 'TRIVIA_MURDER'];
  const nextActiveStage =
    stageOrder.find((s) => !clearedStages.includes(s)) || 'TRIVIA_MURDER';

  return (
    <div
      className="fixed inset-0 z-20 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Background: Dim Dark Gothic Mansion Grand Hallway */}
      <img
        src="/art/manor-interior.png"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 55% 45%, rgba(45,16,22,0.52) 0%, rgba(16,10,14,0.84) 72%, rgba(10,6,10,0.94) 100%)',
        }}
      />

      <div className="relative z-10 w-full h-full max-w-[1920px] max-h-[1080px] mx-auto flex px-10 py-8 xl:px-14 xl:py-9 gap-6 overflow-hidden">
        {/* LEFT COLUMN: Single-Line Oversized Headline + Large Bullets + 1.35x Krampus */}
        <div className="w-[41%] flex flex-col justify-between shrink-0 relative z-20">
          <div style={{ textShadow: '0 4px 18px rgba(0,0,0,0.96)' }}>
            <div className="text-lg xl:text-2xl font-extrabold tracking-wide text-[#C89D54]">
              บทนำ · ห้องโถงใหญ่
            </div>
            <h1
              className="mt-2 font-extrabold text-[#F6C76A] leading-tight whitespace-nowrap"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(2.6rem, 3.3vw, 3.9rem)',
              }}
            >
              ยินดีต้อนรับสู่คฤหาสน์ของข้า~
            </h1>

            <ul className="mt-7 space-y-4 xl:space-y-5 text-2xl lg:text-3xl xl:text-[2.15rem] font-bold text-[#FFF6EA] leading-snug">
              <li className="flex items-center gap-4">
                <span className="text-[#C89D54] shrink-0">◆</span>
                <span>คืนนี้พวกเจ้าต้องผ่าน 4 ห้อง</span>
              </li>
              <li className="flex items-center gap-4">
                <span className="text-[#C89D54] shrink-0">◆</span>
                <span>3 ห้องแรก กอบโกยเงินไปให้เต็มที่</span>
              </li>
              <li className="flex items-center gap-4">
                <span className="text-[#C89D54] shrink-0">◆</span>
                <span>ห้องสุดท้าย เอาเงินมาแลกขั้นบันได</span>
              </li>
              <li className="flex items-center gap-4">
                <span className="text-[#F6C76A] shrink-0">◆</span>
                <span className="text-[#F6C76A]">ใครถึงบัลลังก์ข้าก่อน ชนะ!</span>
              </li>
            </ul>
          </div>

          {/* Bottom-Left Free-Standing Krampus (4-Room Map Hub = lantern, ~1.35x scale) */}
          <div className="flex items-end -mb-2">
            <img
              src={KRAMPUS_SPRITES.lantern}
              alt="ครามปุส"
              className="mn-float h-56 md:h-64 xl:h-[345px] w-auto object-contain drop-shadow-[0_16px_32px_rgba(0,0,0,0.94)]"
            />
          </div>
        </div>

        {/* RIGHT/CENTER COLUMN: Winding Golden Dotted Trail + 4 Oversized Circular Room Portals */}
        <div className="flex-1 relative min-w-0 h-full">
          {/* Winding Golden Dotted Trail SVG */}
          <svg
            viewBox="0 0 800 600"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path
              d="M 110 420 C 200 420, 220 230, 325 230 C 430 230, 440 390, 545 390 C 655 390, 660 155, 705 145"
              fill="none"
              stroke="#C89D54"
              strokeWidth="6"
              strokeDasharray="12 14"
              strokeLinecap="round"
              opacity="0.85"
              style={{ filter: 'drop-shadow(0 0 12px rgba(246,199,106,0.55))' }}
            />
          </svg>

          {HUB_ROOMS.map((room) => {
            const isCleared = clearedStages.includes(room.stage);
            const isNext = !isCleared && room.stage === nextActiveStage;

            return (
              <div
                key={room.stage}
                className={`absolute ${room.posClass} flex flex-col items-center text-center w-56 xl:w-72`}
                style={{ textShadow: '0 4px 14px rgba(0,0,0,0.98)' }}
              >
                {/* Golden Crown Above Room 4 */}
                {room.hasCrown && (
                  <div className="mb-1.5 text-[#F6C76A] drop-shadow-[0_0_16px_rgba(246,199,106,0.95)] animate-bounce">
                    <Crown className="w-10 h-10 xl:w-12 xl:h-12 fill-[#F6C76A]" />
                  </div>
                )}

                {/* Oversized Circular Illustrated Room Portal (~196px diameter) */}
                <div
                  className={`relative w-36 h-36 lg:w-44 lg:h-44 xl:w-[196px] xl:h-[196px] rounded-full overflow-hidden border-[5px] transition-all ${
                    isNext
                      ? 'border-[#F6C76A] scale-105 animate-pulse'
                      : isCleared
                      ? 'border-emerald-400 opacity-90'
                      : 'border-[#C89D54]/80'
                  }`}
                  style={{
                    boxShadow: isNext
                      ? '0 0 42px rgba(246,199,106,0.9), 0 14px 28px rgba(0,0,0,0.88)'
                      : '0 12px 28px rgba(0,0,0,0.88)',
                  }}
                >
                  <img
                    src={room.bgArt}
                    alt={room.title}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-[#120D0D]/25" />

                  {/* Show ONLY Cleared ✓ Badge when cleared (zero redundant number badges) */}
                  {isCleared && (
                    <div className="absolute top-2.5 right-2.5 w-9 h-9 xl:w-10 xl:h-10 rounded-full flex items-center justify-center bg-emerald-500 text-black shadow-lg">
                      <Check className="w-6 h-6 stroke-[3]" />
                    </div>
                  )}
                </div>

                {/* Floating Room Label (No "1 · " prefix) */}
                <div className="mt-3">
                  <div className="text-2xl xl:text-[1.85rem] font-extrabold text-[#FFF6EA] leading-tight whitespace-nowrap">
                    {room.title}
                  </div>
                  <div className="mt-1 text-base lg:text-lg xl:text-xl font-medium text-[#F3E8D2]/95 leading-snug">
                    {room.subtitle}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
