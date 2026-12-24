import { ROOM4_MINIGAME, STAIRS_LABEL } from '../logic/stageNames';
import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { RoundConfig } from '../types/game';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { Game4CastleBackdrop } from './Game4CastleBackdrop';

export type Game4RuleSlideId =
  | 'PART1_TRIVIA'
  | 'MINIGAME_1_DICE'
  | 'MINIGAME_2_WINE'
  | 'MINIGAME_3_AMIDAKUJI'
  | 'MINIGAME_5_SPLIT_STEAL'
  | 'MINIGAME_4_DARE'
  | 'PART2_STAIRCASE';

interface Game4RuleSlideSpec {
  id: Game4RuleSlideId;
  tabLabel: string;
  breadcrumb: string;
  title: string;
  subtitle: string;
  krampusQuote: string;
  bullets: [string, string, string];
  bottomStrip: Array<{ label: string; value: string; tone?: 'gold' | 'crimson' | 'emerald' }>;
}

const SLIDES: Game4RuleSlideSpec[] = [
  {
    id: 'PART1_TRIVIA',
    tabLabel: '1. ลานประหาร',
    breadcrumb: 'ห้องสุดท้ายแล้วนะ~',
    title: 'ลานประหาร',
    subtitle: 'เอาชีวิตให้รอด 5 รอบ แค่นั้นเอง~',
    krampusQuote: 'ตอบผิดเมื่อไหร่ ลงมาเล่นกับข้านะ~',
    bullets: [
      'ข้าแจกหัวใจทีมละ 3 ดวง เล่นกัน 5 รอบ\nใครติดคำสาปมาจากโรงงานของเล่น เหลือแค่ 2 ดวงนะ~',
      'ตอบคำถามในมือถือ ข้อละ 60 วินาที ตอบถูกได้ 250 ฿\nถ้าถูกอยู่ทีมเดียว ข้าให้ 500 ฿',
      'ตอบผิด ต้องลงลานประหารไปเล่นมินิเกม แพ้ก็เสียหัวใจ 1 ดวง\nหัวใจหมดเมื่อไหร่ กลายเป็นวิญญาณ~',
    ],
    bottomStrip: [
      { label: 'ตอบถูก', value: 'ได้ 250 ฿', tone: 'gold' },
      { label: 'ถูกทีมเดียว', value: 'ได้ 500 ฿', tone: 'emerald' },
      { label: 'ถูกทุกทีม', value: 'แถมอีกทีมละ 100 ฿', tone: 'gold' },
      { label: 'ตอบผิด', value: 'ลงลานประหาร', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_1_DICE',
    tabLabel: '2. ลูกเต๋ามรณะ',
    breadcrumb: ROOM4_MINIGAME,
    title: 'ลูกเต๋ามรณะ',
    subtitle: 'ทอยแข่งกับข้า กล้าไหมล่ะ~',
    krampusQuote: 'แพ้ก็เจ็บนะ~',
    bullets: [
      'ทีมบนลานกดทอยเต๋าในมือถือ ทีมละลูก',
      'ข้าทอยทีหลัง 2 ลูก ทีมที่ไม่ได้ลงลานเลือกได้ว่าจะเข้าข้างข้า หรือช่วยเพื่อน',
      'แต้มเท่าข้าหรือมากกว่า ก็รอด น้อยกว่าข้า เสียหัวใจ 1 ดวง',
    ],
    bottomStrip: [
      { label: 'ชนะหรือเสมอ', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'แต้มน้อยกว่า', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หัวใจหมด', value: 'เป็นวิญญาณ', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_2_WINE',
    tabLabel: '3. ถ้วยยาพิษ',
    breadcrumb: ROOM4_MINIGAME,
    title: 'ถ้วยยาพิษ',
    subtitle: 'ไวน์ 4 แก้ว มีบางแก้วที่ไม่ควรดื่ม~',
    krampusQuote: 'ถ้วยไหนมียาพิษน้า~ ดื่มให้ดีล่ะ',
    bullets: [
      'ทีมที่รอดกับวิญญาณ แอบใส่ยาพิษกันได้ รวมทั้งโต๊ะไม่เกิน 2 แก้ว',
      'ทีมบนลานเลือกดื่มทีมละแก้ว จะดื่มแก้วเดียวกันก็ได้',
      'โดนยาพิษ เสียหัวใจ 1 ดวง ไม่โดนก็ได้ 150 ฿',
    ],
    bottomStrip: [
      { label: 'รอด', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนยาพิษ', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หัวใจหมด', value: 'เป็นวิญญาณ', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_3_AMIDAKUJI',
    tabLabel: '4. บันไดผี 6 เส้น',
    breadcrumb: ROOM4_MINIGAME,
    title: 'บันไดผี 6 เส้น',
    subtitle: 'เลือกเส้นไว้ แล้วไปลุ้นว่าจะไปโผล่ตรงไหน~',
    krampusQuote: 'ระวังเพื่อนแกล้งล่ะ~',
    bullets: [
      'ทีมบนลานเลือกเส้นที่จะเริ่มในมือถือ มีให้เลือก 6 เส้น',
      'ทีมที่รอดกับวิญญาณ วางสะพานได้ทีมละอัน จะช่วยหรือแกล้งก็แล้วแต่',
      'เจอสะพานเมื่อไหร่ ต้องข้าม ใครไปโผล่ที่กะโหลก เสียหัวใจ 1 ดวง',
    ],
    bottomStrip: [
      { label: '👑 มงกุฎ', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: '🕯️ เทียน', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: '💀 กะโหลก', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_5_SPLIT_STEAL',
    tabLabel: '5. แบ่ง หรือ แย่ง',
    breadcrumb: ROOM4_MINIGAME,
    title: 'แบ่ง หรือ แย่ง',
    subtitle: 'มีเงินกองกลาง 300 ฿ จะแบ่งกันดี ๆ หรือจะแย่ง~',
    krampusQuote: 'ใจใครดำกว่ากัน~',
    bullets: [
      'ทีมบนลานแอบเลือกในมือถือว่าจะแบ่งหรือแย่ง ไม่มีใครเห็นจนกว่าข้าจะเฉลย',
      'แบ่งกันทุกทีม ได้เงินทุกทีม แต่ถ้ามีทีมเดียวที่แย่ง ทีมนั้นเอาไปคนเดียว 300 ฿',
      'แย่งพร้อมกัน 2 ทีมขึ้นไป ไม่มีใครได้เงิน แถมเสียหัวใจทุกทีมบนลาน~',
    ],
    bottomStrip: [
      { label: 'แบ่งกันหมด', value: '2 ทีมได้ 150 ฿ มากกว่านั้นได้ 100 ฿', tone: 'emerald' },
      { label: 'แย่งอยู่ทีมเดียว', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: 'โดนแย่ง', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'แย่งชนกัน', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_4_DARE',
    tabLabel: '6. โหวตประหาร',
    breadcrumb: ROOM4_MINIGAME,
    title: 'โหวตประหาร',
    subtitle: 'เพื่อนรักกันแค่ไหน เดี๋ยวก็รู้~',
    krampusQuote: 'จะไว้ชีวิต หรือจะประหารดี~',
    bullets: [
      'ทีมที่รอดกับวิญญาณ โหวตในมือถือว่าจะไว้ชีวิต หรือจะประหาร',
      'ฝั่งไหนเสียงมากกว่า ก็เอาตามนั้น',
      'ถ้าเสียงเท่ากัน ข้าหมุนวงล้อตัดสินให้เอง~',
    ],
    bottomStrip: [
      { label: 'ได้ไว้ชีวิต', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนประหาร', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  {
    id: 'PART2_STAIRCASE',
    tabLabel: '7. บันไดสู่บัลลังก์',
    breadcrumb: STAIRS_LABEL,
    title: 'บันไดสู่บัลลังก์ 25 ขั้น',
    subtitle: 'แปลงเงินสะสมทุก 500 ฿ = +1 ขั้น (สูงสุด +5 ขั้น)',
    krampusQuote: 'ปีนให้ถึงขั้น 25 ก่อนบันไดพังตามหลังล่ะ~',
    bullets: [
      'แตะเลือกเฉพาะข้อที่ใช่ · ปล่อยว่างข้อที่ไม่ใช่ (ไม่เลือกเลยก็กดยืนยันได้!)',
      'ตัดสินใจถูกข้อละ +1 ขั้น (ร่างมีชีวิตสูงสุด +2 ขั้น · วิญญาณสูงสุด +3 ขั้น)',
      'ไม่กดยืนยันก่อนหมดเวลา หัก -1 ขั้น · วิญญาณแซงคนเป็นสิงร่างคืนชีพทันที!',
    ],
    bottomStrip: [
      { label: 'ตัดสินใจถูก', value: '+1 ขั้น/ข้อ', tone: 'emerald' },
      { label: 'ไม่กดยืนยัน', value: '-1 ขั้น', tone: 'crimson' },
      { label: 'ครามปุสพังบันได', value: '+1.5 ถึง +2 ขั้น/ข้อ', tone: 'crimson' },
      { label: 'ถึงขั้น 25', value: 'ชนะ!', tone: 'gold' },
    ],
  },
];

export function resolveInitialGame4RuleSlide(round?: RoundConfig): number {
  const lms = round?.lastMan;
  if (!lms) return 0;
  if (lms.phase.startsWith('PART2_') || lms.phase === 'CHAMPION') return 6;
  if (lms.phase === 'PART1_MINIGAME' || lms.phase === 'PART1_MINIGAME_REVEAL') {
    if (lms.activeMinigame === 'DEATH_DICE') return 1;
    if (lms.activeMinigame === 'POISONED_WINE') return 2;
    if (lms.activeMinigame === 'AMIDAKUJI') return 3;
    if (lms.activeMinigame === 'SPLIT_OR_STEAL') return 4;
    if (lms.activeMinigame === 'DARE_VOTE') return 5;
  }
  return 0;
}

const SHADOW = '0 4px 16px rgba(0,0,0,0.85)';

const DiceFaceSVG: React.FC<{ value: number; glowColor: string }> = ({ value, glowColor }) => {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
  };
  return (
    <svg
      viewBox="0 0 100 100"
      className="w-24 h-24 md:w-28 md:h-28"
      style={{ filter: `drop-shadow(0 0 22px ${glowColor})` }}
    >
      <rect
        x="8"
        y="8"
        width="84"
        height="84"
        rx="18"
        fill="#1E1418"
        stroke={glowColor}
        strokeWidth="4"
      />
      {(pips[value] || pips[1]).map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="8" fill="#FFF6EA" />
      ))}
    </svg>
  );
};

const WineGobletSVG: React.FC<{ num: number; poisoned: boolean }> = ({ num, poisoned }) => {
  const glow = poisoned ? 'rgba(52,211,153,0.9)' : 'rgba(200,157,84,0.45)';
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="h-7 flex items-center justify-center">
        {poisoned && (
          <span
            className="text-sm md:text-base font-black text-emerald-300 tracking-wide animate-pulse"
            style={{ textShadow: '0 0 14px rgba(52,211,153,0.95), 0 3px 10px rgba(0,0,0,0.9)' }}
          >
            ยาพิษ
          </span>
        )}
      </div>
      <svg
        viewBox="0 0 90 120"
        className="w-20 h-28 md:w-24 md:h-32"
        style={{ filter: `drop-shadow(0 0 18px ${glow})` }}
      >
        {/* Cup Bowl */}
        <path
          d="M16 14 H74 L68 52 C65 68 55 76 45 76 C35 76 25 68 22 52 Z"
          fill={poisoned ? '#064E3B' : '#3B0D16'}
          stroke={poisoned ? '#34D399' : '#C89D54'}
          strokeWidth="3.5"
        />
        {/* Liquid Surface */}
        <path
          d="M21 36 H69 L66 52 C63 65 54 72 45 72 C36 72 27 65 24 52 Z"
          fill={poisoned ? '#10B981' : '#991B1B'}
          opacity="0.85"
        />
        {/* Stem & Base */}
        <line x1="45" y1="76" x2="45" y2="104" stroke="#C89D54" strokeWidth="5" />
        <ellipse cx="45" cy="107" rx="22" ry="6" fill="#2B1B24" stroke="#C89D54" strokeWidth="3" />
        <text
          x="45"
          y="53"
          textAnchor="middle"
          fill="#FFF6EA"
          fontSize="22"
          fontWeight="900"
          fontFamily="IBM Plex Sans Thai Looped, sans-serif"
        >
          {num}
        </text>
      </svg>
    </div>
  );
};

const VisualDiagram: React.FC<{ slideId: Game4RuleSlideId }> = ({ slideId }) => {
  switch (slideId) {
    case 'PART1_TRIVIA':
      return (
        <div className="flex flex-col items-center gap-5">
          <div className="flex items-center gap-4 md:gap-6">
            {(['A', 'B', 'C', 'D'] as const).map((letter) => {
              const isWrong = letter === 'C';
              return (
                <div key={letter} className="flex flex-col items-center gap-2">
                  <div
                    className={`w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center font-black text-2xl md:text-3xl transition ${
                      isWrong
                        ? 'bg-[#7A1624] text-[#FFF6EA] ring-4 ring-rose-400 shadow-[0_0_28px_rgba(244,63,94,0.85)]'
                        : 'bg-[#1E1418]/80 text-[#F6C76A] ring-2 ring-[#C89D54]/60'
                    }`}
                  >
                    {letter}
                  </div>
                  {isWrong && (
                    <span className="text-sm font-black text-rose-300" style={{ textShadow: SHADOW }}>
                      ตอบผิด
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-3xl text-rose-400 leading-none" style={{ textShadow: SHADOW }}>
              ↓
            </span>
            <img
              src={MANOR_ASSETS.characters.krampusAngryCutout}
              alt="ลานประหาร"
              className="h-24 md:h-28 w-auto object-contain"
              style={{ filter: 'drop-shadow(0 0 18px rgba(244,63,94,0.6))' }}
            />
            <span className="text-base md:text-lg font-black text-rose-200" style={{ textShadow: SHADOW }}>
              ลงมาเล่นกับข้า~
            </span>
          </div>
        </div>
      );

    case 'MINIGAME_3_AMIDAKUJI':
      return (
        <div className="flex flex-col items-center gap-2">
          <svg viewBox="0 0 460 220" className="w-[360px] md:w-[480px] h-auto" style={{ filter: `drop-shadow(${SHADOW})` }}>
            {/* Horizontal 6-Track Amidakuji Left-to-Right */}
            {[1, 2, 3, 4, 5, 6].map((n, i) => {
              const y = 24 + i * 34;
              return (
                <g key={n}>
                  <text x="18" y={y + 5} textAnchor="middle" fill="#F6C76A" fontSize="15" fontWeight="900">
                    {n}
                  </text>
                  <line x1="36" y1={y} x2="352" y2={y} stroke="#C89D54" strokeWidth="3" strokeOpacity="0.65" />
                </g>
              );
            })}
            {/* Vertical Connecting Bridges */}
            <line x1="88" y1="24" x2="88" y2="58" stroke="#C89D54" strokeWidth="4" />
            <line x1="148" y1="92" x2="148" y2="126" stroke="#C89D54" strokeWidth="4" />
            <line x1="208" y1="58" x2="208" y2="92" stroke="#C89D54" strokeWidth="4" />
            <line x1="268" y1="126" x2="268" y2="160" stroke="#C89D54" strokeWidth="4" />
            <line x1="312" y1="92" x2="312" y2="126" stroke="#C89D54" strokeWidth="4" />
            {/* Highlighted Team Path Left-to-Right (1 -> 2 -> 3 -> 4) */}
            <path
              d="M36 24 H88 V58 H208 V92 H312 V126 H352"
              fill="none"
              stroke="#6EE7B7"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Right-Side Outcomes */}
            {[
              { txt: '💀 เสียหัวใจ', fill: '#FDA4AF' },
              { txt: '🕯️ 150 ฿', fill: '#6EE7B7' },
              { txt: '💀 เสียหัวใจ', fill: '#FDA4AF' },
              { txt: '👑 300 ฿', fill: '#F6C76A' },
              { txt: '💀 เสียหัวใจ', fill: '#FDA4AF' },
              { txt: '🕯️ 150 ฿', fill: '#6EE7B7' },
            ].map((o, i) => (
              <text key={i} x="366" y={29 + i * 34} textAnchor="start" fill={o.fill} fontSize="14" fontWeight="900">
                {o.txt}
              </text>
            ))}
          </svg>
        </div>
      );

    case 'MINIGAME_4_DARE':
      return (
        <div className="flex flex-col gap-6 text-xl md:text-3xl font-black" style={{ textShadow: SHADOW }}>
          <div className="flex items-center gap-4">
            <span className="text-emerald-300">โหวตไว้ชีวิตมากกว่า</span>
            <span className="text-[#F6C76A]">=</span>
            <span className="text-[#FFF6EA]">รอด ได้ 150 ฿</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-rose-400">โหวตประหารมากกว่า</span>
            <span className="text-[#F6C76A]">=</span>
            <span className="text-rose-200">ทีมบนลานเสียหัวใจ 1 ดวง</span>
          </div>
        </div>
      );

    case 'MINIGAME_5_SPLIT_STEAL':
      return (
        <div className="flex flex-col gap-5 text-lg md:text-2xl font-black" style={{ textShadow: SHADOW }}>
          <div className="flex items-center gap-4">
            <span className="text-emerald-300">แบ่งกันทุกทีม</span>
            <span className="text-[#F6C76A]">=</span>
            <span className="text-[#FFF6EA]">ได้เงินทุกทีม</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[#F6C76A]">แย่งอยู่ทีมเดียว</span>
            <span className="text-[#F6C76A]">=</span>
            <span className="text-amber-200">คนแย่งได้ 300 ฿ คนแบ่งเสียหัวใจ</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-rose-400">แย่งกัน 2 ทีมขึ้นไป</span>
            <span className="text-[#F6C76A]">=</span>
            <span className="text-rose-200">เสียหัวใจทุกทีม</span>
          </div>
        </div>
      );

    case 'PART2_STAIRCASE':
      return (
        <div className="relative w-[380px] md:w-[500px] h-56 flex items-end justify-between px-2 gap-2">
          {[
            {
              label: 'ครามปุส',
              sub: '+1.5 ถึง +2 ขั้น/ข้อ · ทุบบันไดพัง',
              img: MANOR_ASSETS.characters.krampusAngryCutout,
              h: 'h-12',
              color: 'text-rose-300',
              abyss: true,
            },
            {
              label: 'คนเป็น',
              sub: 'เห็น 2 ชอยส์ · สูงสุด +2',
              img: MANOR_ASSETS.characters.krampusHost,
              h: 'h-24',
              color: 'text-[#FFF6EA]',
            },
            {
              label: 'วิญญาณ',
              sub: 'เห็น 3 ชอยส์ · แซงสิงร่าง!',
              img: MANOR_ASSETS.characters.krampusAngryCutout,
              h: 'h-36',
              color: 'text-cyan-300',
              ghost: true,
            },
          ].map((item) => (
            <div key={item.label} className="flex flex-col items-center flex-1 text-center">
              <span className={`text-xs md:text-sm font-black leading-tight ${item.color}`} style={{ textShadow: SHADOW }}>
                {item.label}
              </span>
              <span className="text-[10px] md:text-xs font-bold text-[#F6C76A] leading-tight mb-1" style={{ textShadow: SHADOW }}>
                {item.sub}
              </span>
              <img
                src={item.img}
                alt={item.label}
                className={`h-16 md:h-20 w-auto object-contain my-1 ${item.ghost ? 'opacity-80' : ''}`}
                style={{
                  filter: item.ghost
                    ? 'drop-shadow(0 0 18px rgba(34,211,238,0.85)) brightness(1.1)'
                    : 'drop-shadow(0 4px 12px rgba(0,0,0,0.9))',
                }}
              />
              <div
                className={`w-full ${item.h} border-t-2 ${
                  item.abyss
                    ? 'bg-gradient-to-b from-[#2A0810] to-[#080306] border-rose-500/70 opacity-75'
                    : 'bg-gradient-to-b from-[#8E2A31] via-[#2A1C26] to-[#120D0D] border-[#C89D54]'
                }`}
              />
            </div>
          ))}
        </div>
      );
  }
};

interface Game4RulesOverlayProps {
  round?: RoundConfig;
  onClose: () => void;
}

export const Game4RulesOverlay: React.FC<Game4RulesOverlayProps> = ({ round, onClose }) => {
  const [slideIdx, setSlideIdx] = useState<number>(() => resolveInitialGame4RuleSlide(round));

  useEffect(() => {
    setSlideIdx(resolveInitialGame4RuleSlide(round));
  }, [round?.lastMan?.phase, round?.lastMan?.part1Round]);

  const slide = SLIDES[slideIdx] || SLIDES[0];

  return (
    <div
      className="fixed inset-0 z-50 w-full h-screen overflow-hidden flex flex-col justify-between px-[4vw] py-[3.2vh] text-[#FFF6EA] select-none"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <Game4CastleBackdrop intensity="deep" />

      {/* ZONE 1 & 2: TOP ROW (Top-Left Title Stack + Top-Right Free-Standing Krampus & Tilted Dialogue) */}
      <header className="relative z-20 flex items-start justify-between gap-6">
        <div className="max-w-[60vw] space-y-1.5" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-lg font-black text-[#F6C76A] tracking-wide">
            {slide.breadcrumb}
          </div>
          <h1
            className="font-black text-[#FFF6EA] leading-tight"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(2.2rem, 4.3vw, 4.75rem)',
            }}
          >
            {slide.title}
          </h1>
          <div className="text-lg md:text-2xl font-black text-[#FCA5A5]">
            {slide.subtitle}
          </div>
        </div>

        {/* Top-Right Free-Standing Krampus + Tilted (-3deg) Gold Speech */}
        <div className="relative flex items-center gap-4 shrink-0 pr-2">
          <div
            className="max-w-[18vw] text-right font-black text-base md:text-xl text-[#F6C76A] leading-snug"
            style={{ transform: 'rotate(-3deg)', textShadow: SHADOW }}
          >
            &ldquo;{slide.krampusQuote}&rdquo;
          </div>
          <img
            src={
              slide.id === 'DEATH_DICE'
                ? KRAMPUS_SPRITES.dice
                : slide.id === 'POISONED_WINE'
                ? KRAMPUS_SPRITES.poison
                : slide.id === 'AMIDAKUJI'
                ? KRAMPUS_SPRITES.lantern
                : slide.id === 'SPLIT_OR_STEAL'
                ? KRAMPUS_SPRITES.gold
                : slide.id === 'PART2_STAIRCASE'
                ? KRAMPUS_SPRITES.chase
                : KRAMPUS_SPRITES.gavel
            }
            alt="Krampus"
            className="h-28 md:h-40 w-auto object-contain"
            style={{ filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.9))' }}
          />
        </div>
      </header>

      {/* ZONE 3 & 4: CENTER STAGE (Left Visual Diagram + Right 3-Bullet Summary with Gold Diamonds) */}
      <main className="relative z-20 flex-1 w-full max-w-[1720px] mx-auto grid grid-cols-1 lg:grid-cols-[43%_57%] items-center gap-8 xl:gap-12 my-2">
        <div className="w-full flex items-center justify-center lg:scale-110 xl:scale-[1.18] origin-center">
          <VisualDiagram slideId={slide.id} />
        </div>

        <div
          className="w-full max-w-[880px] space-y-5"
          style={{ textShadow: SHADOW, textWrap: 'balance' }}
        >
          {slide.bullets.map((b, i) => (
            <div key={i} className="flex items-start gap-3.5 text-xl md:text-2xl xl:text-[1.68rem] font-bold text-[#FFF6EA] leading-snug whitespace-pre-line">
              <span className="text-[#F6C76A] text-2xl shrink-0 mt-0.5">◆</span>
              <span>{b}</span>
            </div>
          ))}
        </div>
      </main>

      {/* ZONE 5: BOTTOM HORIZONTAL SCORING STRIP + SLIDE NAV CONTROLS */}
      <footer className="relative z-20 flex flex-wrap items-center justify-between gap-4 pt-2">
        {/* Bottom Horizontal Scoring/Penalty Strip (No Box) */}
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2" style={{ textShadow: SHADOW }}>
          {slide.bottomStrip.map((item) => (
            <div key={item.label} className="flex items-baseline gap-2">
              <span className="text-sm md:text-base font-bold text-[#E6D8C6]">{item.label}</span>
              <span
                className={`text-lg md:text-2xl font-black ${
                  item.tone === 'crimson'
                    ? 'text-[#FCA5A5]'
                    : item.tone === 'emerald'
                    ? 'text-[#6EE7B7]'
                    : 'text-[#F6C76A]'
                }`}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {/* Minimalist Slide Stepper & Start Button */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSlideIdx((i) => (i - 1 + SLIDES.length) % SLIDES.length)}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-[#F6C76A] flex items-center justify-center cursor-pointer transition"
            title="หน้าก่อนหน้า"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-black text-[#E6D8C6] tabular-nums px-1" style={{ textShadow: SHADOW }}>
            {slideIdx + 1} / {SLIDES.length}
          </span>
          <button
            type="button"
            onClick={() => setSlideIdx((i) => (i + 1) % SLIDES.length)}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-[#F6C76A] flex items-center justify-center cursor-pointer transition"
            title="หน้าถัดไป"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-2 px-5 py-2.5 rounded-full bg-[#C89D54] hover:bg-[#F6C76A] text-[#120D0D] font-black text-sm md:text-base flex items-center gap-2 shadow-lg cursor-pointer transition"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>เริ่มเล่น / ปิดกติกา</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
