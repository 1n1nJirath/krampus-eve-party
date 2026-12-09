import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { RoundConfig } from '../types/game';
import { MANOR_ASSETS } from '../config/manorAssets';
import { Game4CastleBackdrop } from './Game4CastleBackdrop';

export type Game4RuleSlideId =
  | 'PART1_TRIVIA'
  | 'BLACK_MARKET'
  | 'MINIGAME_1_DICE'
  | 'MINIGAME_2_WINE'
  | 'MINIGAME_3_AMIDAKUJI'
  | 'MINIGAME_4_DARE'
  | 'MINIGAME_5_SPLIT_STEAL'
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
    breadcrumb: 'กติกา · ห้อง 4 · ช่วงแรก',
    title: 'ลานประหาร',
    subtitle: 'ช่วง 1 · 5 รอบเอาชีวิตรอด (ข้อละ 60 วินาที)',
    krampusQuote: 'ตอบผิดล่ะก็... ลงลานประหาร!',
    bullets: [
      'ทุกบ้านเริ่มที่ 4 ❤️ (บ้านที่ถือคำตอบพลาดในเกม 3 เริ่มด้วย 3 ❤️)',
      'ตอบคำถาม 4 ตัวเลือกให้ถูกต้อง — ตอบผิดหรือหมดเวลาถูกส่งลงลานประหารทันที',
      'หากมีบ้านเดียวที่ตอบผิดในรอบนั้น สามารถลากเพื่อน 1 บ้านลงลานประหารด้วยได้ (10 วิ)',
    ],
    bottomStrip: [
      { label: 'ตอบถูก', value: '+250 ฿', tone: 'gold' },
      { label: 'รอดบ้านเดียว', value: '+500 ฿', tone: 'emerald' },
      { label: 'ขายวิญญาณ 1 หัวใจ', value: '+500 ฿', tone: 'gold' },
      { label: 'ตอบผิด', value: 'ลงมินิเกม', tone: 'crimson' },
    ],
  },
  {
    id: 'BLACK_MARKET',
    tabLabel: '2. ตลาดมืด',
    breadcrumb: 'กติกา · ห้อง 4 · ช่วงแรก',
    title: 'ตลาดมืด',
    subtitle: 'พักซื้อของ 25 วินาที ก่อนเข้ามินิเกม',
    krampusQuote: 'มีเงินก็รีบใช้ ก่อนข้าจะยึด!',
    bullets: [
      'บ้านที่ยังมีชีวิตซื้อไอเทมได้แบบมาก่อนได้ก่อน (วิญญาณห้ามซื้อของในตลาดมืด)',
      'สามารถทำ Soul Sacrifice สละ -1 ❤️ แลก +500 ฿ ได้รอบละ 1 ครั้ง (ต้องเหลือ > 1 ❤️)',
      'ก่อนเข้าช่วงที่ 2 บ้านที่ถือเงินสดเกิน 1,000 ฿ จะโดน Krampus ยึดภาษี 50%!',
    ],
    bottomStrip: [
      { label: 'กล่องคำสาป', value: '100 ฿', tone: 'gold' },
      { label: 'มือปืน', value: '150 ฿', tone: 'crimson' },
      { label: 'โล่กระจก', value: '150 ฿', tone: 'emerald' },
      { label: 'โซ่ตรวน (2 ครั้ง/เกม)', value: '200 ฿', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_1_DICE',
    tabLabel: '3. ลูกเต๋ามรณะ',
    breadcrumb: 'กติกา · ห้อง 4 · ช่วงแรก',
    title: 'ลูกเต๋ามรณะ',
    subtitle: 'มินิเกม 1 บนลานประหาร',
    krampusQuote: 'ทอยให้น้อยกว่าข้า... โดนตัดหัวใจ!',
    bullets: [
      'ครามปุสจะทอยลูกเต๋า 6 หน้า (1–6) เป็นเกณฑ์กลางบนหน้าจอ',
      'บ้านที่อยู่บนลานประหารกดทอยลูกเต๋า 3 มิติของตัวเองแข่งกับแต้มของครามปุส',
      'ทอยได้มากกว่าหรือเท่ากับครามปุส รอดและรับเงิน — ถ้าน้อยกว่าเสียทันที -1 ❤️',
    ],
    bottomStrip: [
      { label: 'แต้ม ≥ ครามปุส', value: 'รอด +150 ฿', tone: 'emerald' },
      { label: 'แต้ม < ครามปุส', value: 'เสีย -1 ❤️', tone: 'crimson' },
      { label: 'หัวใจหมด 0', value: 'กลายเป็นวิญญาณ', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_2_WINE',
    tabLabel: '4. ถ้วยยาพิษ',
    breadcrumb: 'กติกา · ห้อง 4 · ช่วงแรก',
    title: 'ถ้วยยาพิษ',
    subtitle: 'มินิเกม 2 บนลานประหาร',
    krampusQuote: 'แก้วไหนมียาพิษ... ลองชิมดูสิ~',
    bullets: [
      'บ้านที่รอดปลอดภัยและวิญญาณ ช่วยกันแอบวางยาพิษใส่แก้วไวน์ได้สูงสุด 2 แก้วจาก 4 แก้ว',
      'บ้านบนลานประหารเลือกหยิบแก้วไวน์ 1 แก้วเพื่อดื่มเอาชีวิตรอด (กดยืนยันก่อนส่ง)',
      'ถ้าดื่มโดนแก้วที่มียาพิษ เสีย -1 ❤️ — ถ้าหยิบถูกแก้วสะอาด รอดและรับโบนัส!',
    ],
    bottomStrip: [
      { label: 'แก้วสะอาด', value: 'รอด +150 ฿', tone: 'emerald' },
      { label: 'แก้วมียาพิษ', value: 'เสีย -1 ❤️', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_3_AMIDAKUJI',
    tabLabel: '5. บันไดผี Amidakuji',
    breadcrumb: 'กติกา · ห้อง 4 · ช่วงแรก',
    title: 'บันไดผี 6 เส้น Amidakuji',
    subtitle: 'มินิเกม 3 บนลานประหาร',
    krampusQuote: 'เส้นไหนพาไปหาความตายกันนะ?',
    bullets: [
      'บ้านบนลานประหารเลือกช่องเริ่มต้น 1–6 ด้านบน (เส้นทางด้านล่างมี 3x 💀, 2x 🕯️, 1x 👑)',
      'บ้านที่รอดและวิญญาณวางสะพานขวางเพิ่มได้บ้านละ 1 อัน เพื่อเบี่ยงเส้นทางช่วยหรือแกล้งเพื่อน!',
      'เปิดเฉลยวิ่งตามเส้นทางจากบนลงล่างแบบ LINE — ไปตกช่องไหนรับผลช่องนั้นทันที',
    ],
    bottomStrip: [
      { label: 'ช่อง 💀', value: '-1 ❤️', tone: 'crimson' },
      { label: 'ช่อง 🕯️', value: 'รอด +150 ฿', tone: 'emerald' },
      { label: 'ช่อง 👑', value: 'แจ็กพอต +300 ฿', tone: 'gold' },
    ],
  },
  {
    id: 'MINIGAME_4_DARE',
    tabLabel: '6. โหวตประหาร',
    breadcrumb: 'กติกา · ห้อง 4 · ช่วงแรก',
    title: 'โหวตประหาร',
    subtitle: 'มินิเกม 4 บนลานประหาร',
    krampusQuote: 'เพื่อนจะไว้ชีวิต หรือแทงข้างหลัง?',
    bullets: [
      'ทุกบ้านร่วมโหวตชี้ชะตาว่าจะ ไว้ชีวิต (SPARE) หรือ ประหาร (EXECUTE) บ้านบนลานประหาร',
      'หากเสียง ไว้ชีวิต ชนะหรือเสมอ? — ถ้าเสมอจะเข้าสู่วงล้อหมุนชี้ชะตารายบ้าน (รอด / ไม่รอด)!',
      'จบมินิเกม 4 จะเข้าสู่ Greed Tax (ถือเกิน 1,000 ฿ โดนหัก 50%) ก่อนขึ้นบันไดช่วงที่ 2',
    ],
    bottomStrip: [
      { label: 'ไว้ชีวิตชนะ', value: 'รอด +150 ฿', tone: 'emerald' },
      { label: 'โหวตเสมอ', value: 'หมุนวงล้อตัดสิน!', tone: 'gold' },
      { label: 'ประหารชนะ', value: '-1 ❤️', tone: 'crimson' },
    ],
  },
  {
    id: 'MINIGAME_5_SPLIT_STEAL',
    tabLabel: '7. Split or Steal',
    breadcrumb: 'กติกา · ห้อง 4 · ช่วงแรก',
    title: 'หักหลังแบ่งสมบัติ (Split or Steal)',
    subtitle: 'มินิเกม 5 บนลานประหาร',
    krampusQuote: 'จับมือกันรอด หรือจะแทงข้างหลังเพื่อนดีล่ะ?',
    bullets: [
      'ทีมบนลานประหารเลือกลูกแก้วลับ: 🤝 จับมือ (SPLIT) หรือ 🗡️ แทงข้างหลัง (STEAL)',
      'หากจับมือกันหมดทุกคน รอดและรับ +150 ฿ — แต่ถ้ามีคนแทงข้างหลัง คนแทงรอด +300 ฿ คนจับมือเสีย -1 ❤️!',
      'หากโลภมากกด STEAL แทงข้างหลังกันเองทุกคน เสีย -1 ❤️ กันทั้งลาน!',
    ],
    bottomStrip: [
      { label: 'SPLIT ทุกคน', value: 'รอด +150 ฿', tone: 'emerald' },
      { label: 'STEAL vs SPLIT', value: 'คนแทง +300 ฿ / คนโดน -1 ❤️', tone: 'gold' },
      { label: 'STEAL ทุกคน', value: 'พังหมด -1 ❤️', tone: 'crimson' },
    ],
  },
  {
    id: 'PART2_STAIRCASE',
    tabLabel: '8. บันไดสู่บัลลังก์',
    breadcrumb: 'กติกา · ห้อง 4',
    title: 'บันไดสู่บัลลังก์',
    subtitle: 'ช่วง 2 · 25 ขั้นสุดท้าย (ข้อละ 60 วินาที)',
    krampusQuote: 'รีบปีนให้ถึงขั้น 25 ก่อนข้าจับได้!',
    bullets: [
      'เงินจากช่วง 1 แปลงเป็นแต้มต่อบันได (400 ฿ = +1 ขั้น, สูงสุด +3 ขั้น) ส่วนวิญญาณเริ่มขั้น 0',
      'วิญญาณเข้าเส้นชัยที่ขั้น 25 ไม่ได้ (ตันที่ 24.5) — แต่ถ้าแซงคนเป็นได้จะสิงร่างคืนชีพทันที!',
      'หลังเฉลยทุกข้อ ครามปุสจะก้าวขึ้น +1.5 ขั้น — บ้านคนเป็นทีมแรกที่ถึงขั้น 25 ชนะเลิศ!',
    ],
    bottomStrip: [
      { label: 'ที่ 1', value: '+3 ขั้น', tone: 'emerald' },
      { label: 'ที่ 2', value: '+2 ขั้น', tone: 'gold' },
      { label: 'ที่ 3–4', value: '+1 ขั้น', tone: 'gold' },
      { label: 'ผิด', value: '0 ขั้น', tone: 'gold' },
      { label: 'ไม่ตอบ', value: '-1 ขั้น', tone: 'crimson' },
      { label: 'ครามปุส', value: '+1.5 ขั้น/ข้อ', tone: 'crimson' },
    ],
  },
];

export function resolveInitialGame4RuleSlide(round?: RoundConfig): number {
  const lms = round?.lastMan;
  if (!lms) return 0;
  if (lms.phase.startsWith('PART2_') || lms.phase === 'CHAMPION') return 7;
  if (lms.phase === 'PART1_BLACK_MARKET') return 1;
  if (lms.phase === 'PART1_MINIGAME' || lms.phase === 'PART1_MINIGAME_REVEAL') {
    return Math.min(6, Math.max(2, lms.part1Round + 1));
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
              src="/art/char-1.png"
              alt="Team 1"
              className="h-24 md:h-28 w-auto object-contain"
              style={{ filter: 'drop-shadow(0 0 18px rgba(244,63,94,0.6))' }}
            />
            <span className="text-base md:text-lg font-black text-rose-200" style={{ textShadow: SHADOW }}>
              ลานประหาร / ต้องเล่นมินิเกม
            </span>
          </div>
        </div>
      );

    case 'BLACK_MARKET': {
      const items = [
        {
          title: 'มือปืน -1 ❤️',
          sub: 'ยิงบ้านอื่น 150 ฿\nตัดหัวใจทันที',
          svg: (
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#F6C76A]">
              <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="3" />
              <circle cx="32" cy="32" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <path d="M32 4V16 M32 48V60 M4 32H16 M48 32H60" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ),
        },
        {
          title: 'โล่กระจก สะท้อนกลับ',
          sub: 'กันปืน/คำสาป 150 ฿\nเด้งคืนคนส่ง',
          svg: (
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#F6C76A]">
              <path
                d="M32 8 L52 16 V32 C52 45 42 54 32 58 C22 54 12 45 12 32 V16 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path d="M24 24 L40 40 M28 20 L42 34" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          ),
        },
        {
          title: 'กล่องคำสาป สุ่มป่วน',
          sub: 'สาปบ้านบนลาน 100 ฿\nสุ่ม 1 ใน 5 คำสาป',
          svg: (
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#F6C76A]">
              <rect x="12" y="24" width="40" height="30" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
              <rect x="9" y="16" width="46" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="3" />
              <line x1="32" y1="16" x2="32" y2="54" stroke="currentColor" strokeWidth="3" />
              <path d="M32 16 C25 6 18 11 24 16 M32 16 C39 6 46 11 40 16" fill="none" stroke="currentColor" strokeWidth="2.5" />
            </svg>
          ),
        },
        {
          title: 'โซ่ตรวน ลากยกแก๊ง',
          sub: 'ลากโซนปลอดภัย 200 ฿\nลงลานพร้อมกัน',
          svg: (
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#F6C76A]">
              <rect x="10" y="24" width="22" height="14" rx="7" fill="none" stroke="currentColor" strokeWidth="3" transform="rotate(-25 21 31)" />
              <rect x="32" y="26" width="22" height="14" rx="7" fill="none" stroke="currentColor" strokeWidth="3" transform="rotate(-25 43 33)" />
            </svg>
          ),
        },
      ];
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 md:gap-7 items-start text-center">
          {items.map((it) => (
            <div key={it.title} className="flex flex-col items-center gap-2">
              <div style={{ filter: 'drop-shadow(0 0 16px rgba(246,199,106,0.55))' }}>{it.svg}</div>
              <div className="font-black text-base md:text-lg text-[#FFF6EA]" style={{ textShadow: SHADOW }}>
                {it.title}
              </div>
              <div className="text-xs md:text-sm font-bold text-[#E6D8C6] whitespace-pre-line leading-snug" style={{ textShadow: SHADOW }}>
                {it.sub}
              </div>
            </div>
          ))}
        </div>
      );
    }

    case 'MINIGAME_1_DICE':
      return (
        <div className="flex flex-wrap items-center justify-center gap-8">
          <div className="flex flex-col items-center gap-2">
            <DiceFaceSVG value={4} glowColor="#EF4444" />
            <span className="font-black text-lg text-rose-300" style={{ textShadow: SHADOW }}>
              ครามปุส ได้ 4
            </span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <DiceFaceSVG value={5} glowColor="#34D399" />
            <span className="font-black text-lg text-emerald-300" style={{ textShadow: SHADOW }}>
              Team 3 รอด +150
            </span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <DiceFaceSVG value={2} glowColor="#60A5FA" />
            <span className="font-black text-lg text-rose-300" style={{ textShadow: SHADOW }}>
              Team 4 -1 หัวใจ
            </span>
          </div>
        </div>
      );

    case 'MINIGAME_2_WINE':
      return (
        <div className="flex items-end justify-center gap-5 md:gap-8">
          {[1, 2, 3, 4].map((num) => (
            <WineGobletSVG key={num} num={num} poisoned={num === 2 || num === 4} />
          ))}
        </div>
      );

    case 'MINIGAME_3_AMIDAKUJI':
      return (
        <div className="flex flex-col items-center gap-2">
          <svg viewBox="0 0 360 190" className="w-[340px] md:w-[440px] h-auto" style={{ filter: `drop-shadow(${SHADOW})` }}>
            {/* Top Numbers 1-6 */}
            {[1, 2, 3, 4, 5, 6].map((n, i) => {
              const x = 35 + i * 58;
              return (
                <g key={n}>
                  <text x={x} y="18" textAnchor="middle" fill="#F6C76A" fontSize="16" fontWeight="900">
                    {n}
                  </text>
                  <line x1={x} y1="28" x2={x} y2="152" stroke="#C89D54" strokeWidth="3" strokeOpacity="0.6" />
                </g>
              );
            })}
            {/* Horizontal Rungs */}
            <line x1="35" y1="54" x2="93" y2="54" stroke="#C89D54" strokeWidth="4" />
            <line x1="209" y1="68" x2="267" y2="68" stroke="#C89D54" strokeWidth="4" />
            <line x1="93" y1="92" x2="151" y2="92" stroke="#C89D54" strokeWidth="4" />
            <line x1="267" y1="108" x2="325" y2="108" stroke="#C89D54" strokeWidth="4" />
            <line x1="151" y1="128" x2="209" y2="128" stroke="#C89D54" strokeWidth="4" />
            {/* Highlighted Team Path from Lane 1 -> 2 -> 3 -> 4 */}
            <path
              d="M35 28 V54 H93 V92 H151 V128 H209 V152"
              fill="none"
              stroke="#6EE7B7"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Bottom Outcomes */}
            {[
              { txt: '💀 -1 ❤️', fill: '#FDA4AF' },
              { txt: '🕯️ +150', fill: '#6EE7B7' },
              { txt: '💀 -1 ❤️', fill: '#FDA4AF' },
              { txt: '👑 +300', fill: '#F6C76A' },
              { txt: '💀 -1 ❤️', fill: '#FDA4AF' },
              { txt: '🕯️ +150', fill: '#6EE7B7' },
            ].map((o, i) => (
              <text key={i} x={35 + i * 58} y="176" textAnchor="middle" fill={o.fill} fontSize="13" fontWeight="900">
                {o.txt}
              </text>
            ))}
          </svg>
        </div>
      );

    case 'MINIGAME_4_DARE':
      return (
        <div className="flex flex-col gap-5 text-lg md:text-2xl font-black" style={{ textShadow: SHADOW }}>
          <div className="flex items-center gap-4">
            <span className="text-emerald-300">ไว้ชีวิต ชนะ</span>
            <span className="text-[#F6C76A]">➔</span>
            <span className="text-[#FFF6EA]">รอดกันหมด +150 ฿</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[#F6C76A]">โหวตเสมอ</span>
            <span className="text-[#F6C76A]">➔</span>
            <span className="text-amber-200">หมุนวงล้อตัดสินชะตา!</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-rose-400">ประหาร ชนะ</span>
            <span className="text-[#F6C76A]">➔</span>
            <span className="text-rose-200">บ้านบนลาน -1 หัวใจ</span>
          </div>
        </div>
      );

    case 'MINIGAME_5_SPLIT_STEAL':
      return (
        <div className="flex flex-col gap-5 text-lg md:text-2xl font-black" style={{ textShadow: SHADOW }}>
          <div className="flex items-center gap-4">
            <span className="text-emerald-300">🤝 SPLIT + SPLIT</span>
            <span className="text-[#F6C76A]">➔</span>
            <span className="text-[#FFF6EA]">รอดทั้งคู่ +150 ฿</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[#F6C76A]">🗡️ STEAL vs 🤝 SPLIT</span>
            <span className="text-[#F6C76A]">➔</span>
            <span className="text-amber-200">คนแทง +300 ฿ / คนจับมือ -1 ❤️</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-rose-400">🗡️ STEAL + STEAL</span>
            <span className="text-[#F6C76A]">➔</span>
            <span className="text-rose-200">หักหลังกันเอง เสีย -1 ❤️ ทุกคน</span>
          </div>
        </div>
      );

    case 'PART2_STAIRCASE':
      return (
        <div className="relative w-[360px] md:w-[460px] h-52 flex items-end justify-between px-2">
          {[
            { label: 'ครามปุส', sub: '+1.5 ทุกข้อ', img: MANOR_ASSETS.characters.krampusAngryCutout, h: 'h-12', color: 'text-rose-300' },
            { label: 'Team 4', sub: '+1', img: '/art/char-4.png', h: 'h-20', color: 'text-sky-300' },
            { label: 'Team 2', sub: '+2', img: '/art/char-2.png', h: 'h-28', color: 'text-emerald-300' },
            { label: 'Team 1', sub: '+3', img: '/art/char-1.png', h: 'h-36', color: 'text-rose-200' },
          ].map((item) => (
            <div key={item.label} className="flex flex-col items-center w-20">
              <span className={`text-xs md:text-sm font-black ${item.color}`} style={{ textShadow: SHADOW }}>
                {item.label} {item.sub}
              </span>
              <img
                src={item.img}
                alt={item.label}
                className="h-16 md:h-20 w-auto object-contain my-1"
                style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.9))' }}
              />
              <div className={`w-full ${item.h} bg-gradient-to-b from-[#8E2A31] via-[#2A1C26] to-[#120D0D] border-t-2 border-[#C89D54]`} />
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
            src={MANOR_ASSETS.characters.krampusHost}
            onError={(e) => {
              e.currentTarget.src = '/art/krampus.png';
            }}
            alt="Krampus"
            className="h-28 md:h-40 w-auto object-contain"
            style={{ filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.9))' }}
          />
        </div>
      </header>

      {/* ZONE 3 & 4: CENTER STAGE (Left Visual Diagram + Right 3-Bullet Summary with Gold Diamonds) */}
      <main className="relative z-20 flex-1 flex flex-col lg:flex-row items-center justify-between gap-8 my-2">
        <div className="w-full lg:w-[54%] flex items-center justify-center">
          <VisualDiagram slideId={slide.id} />
        </div>

        <div className="w-full lg:w-[44%] space-y-5" style={{ textShadow: SHADOW }}>
          {slide.bullets.map((b, i) => (
            <div key={i} className="flex items-start gap-3.5 text-lg md:text-2xl font-bold text-[#FFF6EA] leading-relaxed">
              <span className="text-[#F6C76A] text-xl md:text-2xl shrink-0 mt-0.5">◆</span>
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
