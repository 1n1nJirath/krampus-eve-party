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
    subtitle: 'เปิดประตู หาคำตอบยอดนิยม',
    bgArt: MANOR_ASSETS.backgrounds.game1Doors,
    posClass: 'top-[62%] left-[5%]',
  },
  {
    num: 2,
    stage: 'TIMEJINX',
    title: 'โรงหนังย้อนเวลา',
    subtitle: 'ทายว่าเรื่องนี้เกิดปีไหน',
    bgArt: MANOR_ASSETS.backgrounds.game2Cinema,
    posClass: 'top-[40%] left-[31%]',
  },
  {
    num: 3,
    stage: 'QUIXORT',
    title: 'โรงงานของเล่น',
    subtitle: 'เรียงของให้ถูกลำดับ',
    bgArt: MANOR_ASSETS.backgrounds.game3ToyFactory,
    posClass: 'top-[54%] left-[56%]',
  },
  {
    num: 4,
    stage: 'TRIVIA_MURDER',
    title: 'บันไดสู่บัลลังก์',
    subtitle: 'ตอบคำถาม ปีนหนีข้าให้ทัน',
    bgArt: MANOR_ASSETS.backgrounds.game4Stairs,
    posClass: 'top-[14%] right-[4%]',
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
              เด็ก 4 ทีม หลงมาเจอคฤหาสน์กลางหิมะ
            </h1>
            <p className="mt-3 text-xl xl:text-3xl italic font-semibold text-[#F3E8D2]/95">
              ไฟในบ้านยังเปิดอยู่... ใครกันนะ ที่รออยู่ข้างใน?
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

      <div className="relative z-10 w-full h-full flex px-10 py-8 xl:px-14 xl:py-10 gap-8">
        {/* LEFT COLUMN: Welcome Copy + Bottom-Left Free-Standing Krampus */}
        <div className="w-[38%] flex flex-col justify-between shrink-0">
          <div style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}>
            <div className="text-base xl:text-xl font-extrabold tracking-wide text-[#C89D54]">
              บทนำ · ห้องโถงใหญ่
            </div>
            <h1
              className="mt-2 font-black text-[#F6C76A] leading-tight"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(2rem, 3.3vw, 3.8rem)',
              }}
            >
              ยินดีต้อนรับสู่คฤหาสน์ของข้า~
            </h1>

            <ul className="mt-6 space-y-3 text-lg xl:text-2xl font-bold text-[#FFF6EA]">
              <li className="flex items-center gap-3">
                <span className="text-[#C89D54]">◆</span>
                <span>คืนนี้ต้องผ่าน 4 ห้อง</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-[#C89D54]">◆</span>
                <span>เก็บเงินจาก 3 ห้องแรก</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-[#C89D54]">◆</span>
                <span>ไว้แปลงเป็นก้าวต่อในห้องสุดท้าย</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-[#F6C76A]">◆</span>
                <span className="text-[#F6C76A]">ใครถึงบัลลังก์ก่อน ชนะ!</span>
              </li>
            </ul>
          </div>

          {/* Bottom-Left Free-Standing Krampus (4-Room Map Hub = lantern) */}
          <div className="flex items-end">
            <img
              src={KRAMPUS_SPRITES.lantern}
              alt="ครามปุส"
              className="mn-float h-44 md:h-52 xl:h-64 w-auto object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.92)]"
            />
          </div>
        </div>

        {/* RIGHT/CENTER COLUMN: Winding Golden Dotted Trail + 4 Circular Room Portals */}
        <div className="flex-1 relative min-w-0 h-full">
          {/* Winding Golden Dotted Trail SVG */}
          <svg
            viewBox="0 0 800 600"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path
              d="M 120 420 C 210 420, 230 270, 320 270 C 420 270, 440 360, 530 350 C 630 340, 620 140, 690 130"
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
                className={`absolute ${room.posClass} flex flex-col items-center text-center w-44 xl:w-56`}
                style={{ textShadow: '0 3px 12px rgba(0,0,0,0.98)' }}
              >
                {/* Golden Crown Above Room 4 */}
                {room.hasCrown && (
                  <div className="mb-1 text-[#F6C76A] drop-shadow-[0_0_14px_rgba(246,199,106,0.95)] animate-bounce">
                    <Crown className="w-9 h-9 xl:w-11 xl:h-11 fill-[#F6C76A]" />
                  </div>
                )}

                {/* Circular Illustrated Room Portal */}
                <div
                  className={`relative w-28 h-28 xl:w-36 xl:h-36 rounded-full overflow-hidden border-4 transition-all ${
                    isNext
                      ? 'border-[#F6C76A] scale-110 animate-pulse'
                      : isCleared
                      ? 'border-emerald-400 opacity-90'
                      : 'border-[#C89D54]/75'
                  }`}
                  style={{
                    boxShadow: isNext
                      ? '0 0 36px rgba(246,199,106,0.9), 0 12px 24px rgba(0,0,0,0.85)'
                      : '0 10px 24px rgba(0,0,0,0.85)',
                  }}
                >
                  <img
                    src={room.bgArt}
                    alt={room.title}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-[#120D0D]/30" />

                  {/* Room Number or Cleared ✓ Badge */}
                  <div
                    className={`absolute top-1.5 right-1.5 w-8 h-8 xl:w-9 xl:h-9 rounded-full flex items-center justify-center font-black text-sm xl:text-base shadow-lg ${
                      isCleared
                        ? 'bg-emerald-500 text-black'
                        : 'bg-[#F6C76A] text-[#1A0F0A]'
                    }`}
                  >
                    {isCleared ? <Check className="w-5 h-5 stroke-[3]" /> : room.num}
                  </div>
                </div>

                {/* Floating Room Label */}
                <div className="mt-2.5">
                  <div className="text-lg xl:text-2xl font-black text-[#FFF6EA] leading-tight">
                    {room.num} · {room.title}
                  </div>
                  <div className="mt-0.5 text-xs xl:text-sm font-bold text-[#F3E8D2]/90">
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
