import React from 'react';
import { Play } from 'lucide-react';
import { RoundConfig } from '../types/game';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { Game4RulesOverlay } from './Game4RulesOverlay';

export type PhaseBriefingKey =
  | 'POLL_MINE:SUB1_SURVIVAL'
  | 'POLL_MINE:SUB2_SNAKE_DRAFT'
  | 'POLL_MINE:SUB3_POLARITY'
  | 'TIMEJINX:CHRONO_SUB1_CLASSIC'
  | 'TIMEJINX:CHRONO_SUB2_TRAP'
  | 'TIMEJINX:CHRONO_SUB3_FAST_FINGER'
  | 'QUIXORT:MAIN'
  | 'TRIVIA_MURDER:PART1'
  | 'TRIVIA_MURDER:PART2';

interface BoxlessRuleSlideSpec {
  breadcrumb: string;
  title: string;
  subtitle?: string;
  krampusQuote: string;
  bgArt: string;
  bullets: string[];
  bottomStrip: Array<{ label: string; value: string; tone?: 'gold' | 'crimson' | 'emerald' }>;
}

const SLIDE_SPECS: Record<
  Exclude<PhaseBriefingKey, 'TRIVIA_MURDER:PART1' | 'TRIVIA_MURDER:PART2'>,
  BoxlessRuleSlideSpec
> = {
  'POLL_MINE:SUB1_SURVIVAL': {
    breadcrumb: 'กติกา · ห้อง 1 · ข้อ 1.1 (#1–#5)',
    title: 'โถงประตู 12 บาน',
    subtitle: 'ทุกทีมเริ่มด้วย 1,000 ฿ และ 3 🔥 · ข้อ 1.1 เป้าหมายอันดับ #1–#5',
    krampusQuote: 'หลังประตูมีคำตอบยอดนิยม หาเป้าหมายให้เจอ!',
    bgArt: MANOR_ASSETS.backgrounds.game1Doors,
    bullets: [
      'ทุกทีมเริ่มด้วย 1,000 ฿ และ 3 🔥',
      'เรียงคิว Team 1 ➔ 2 ➔ 3 ➔ 4 สองรอบ (เจอเป้าหมายครบ 5 บานจบทันที)',
      'เปิดถูกประตูเป้าหมาย (#1–#5): รับ +200 ฿ และ +1 🔥\n(ยังไม่เฉลยเลขอันดับ #rank จนกว่าจะจบข้อ)',
      'เปิดพลาดโดนกับดัก: -1 🔥 · หลบกับดักครบ 7 บาน หัก -200 ฿ ทุกทีม\nคบเพลิงหมด (0 🔥) บังคับจ่าย -500 ฿ แลก +2 🔥 ทันที',
    ],
    bottomStrip: [
      { label: 'ถูกเป้าหมาย #1–#5', value: '+200 ฿ · +1 🔥', tone: 'gold' },
      { label: 'เปิดพลาดโดนกับดัก', value: '-1 🔥', tone: 'crimson' },
      { label: 'หลบกับดักหมด 7 บาน', value: '-200 ฿ ทุกทีม', tone: 'crimson' },
      { label: 'คบเพลิงหมด (0 🔥)', value: '-500 ฿ ➔ +2 🔥', tone: 'crimson' },
    ],
  },
  'POLL_MINE:SUB2_SNAKE_DRAFT': {
    breadcrumb: 'กติกา · ห้อง 1 · ข้อ 1.2 (#3–#7)',
    title: 'โถงประตู 12 บาน',
    subtitle: 'ข้อ 1.2 เป้าหมายอันดับ #3–#7 (ระวัง #1–#2 และ #8–#12 คือกับดัก!)',
    krampusQuote: 'อันดับ 1 กับ 2 รอบนี้เป็นกับดักนะ อย่าเปิดผิดล่ะ!',
    bgArt: MANOR_ASSETS.backgrounds.game1Doors,
    bullets: [
      'เป้าหมายรอบนี้คืออันดับ #3–#7 (ระวัง #1–#2 และ #8–#12 คือกับดัก!)',
      'เรียงคิว Team 4 ➔ 3 ➔ 2 ➔ 1 สองรอบ (เจอเป้าหมายครบ 5 บานจบทันที)',
      'เปิดถูกประตูเป้าหมาย (#3–#7): รับ +200 ฿ และ +1 🔥\n(ยังไม่เฉลยเลขอันดับ #rank จนกว่าจะจบข้อ)',
      'เปิดพลาดโดนกับดัก (#1–#2 / #8–#12): -1 🔥 · หลบกับดักครบ 7 บาน หัก -200 ฿ ทุกทีม\nคบเพลิงหมด (0 🔥) บังคับจ่าย -500 ฿ แลก +2 🔥 ทันที',
    ],
    bottomStrip: [
      { label: 'ถูกเป้าหมาย #3–#7', value: '+200 ฿ · +1 🔥', tone: 'gold' },
      { label: 'เปิดพลาดโดนกับดัก', value: '-1 🔥', tone: 'crimson' },
      { label: 'หลบกับดักหมด 7 บาน', value: '-200 ฿ ทุกทีม', tone: 'crimson' },
      { label: 'คบเพลิงหมด (0 🔥)', value: '-500 ฿ ➔ +2 🔥', tone: 'crimson' },
    ],
  },
  'POLL_MINE:SUB3_POLARITY': {
    breadcrumb: 'กติกา · ห้อง 1 · ข้อ 1.3 (Final)',
    title: 'โถงประตู 12 บาน',
    subtitle: 'เริ่มที่ #12 แล้วไล่ลงไปทีละอันดับ · คบเพลิงหมด (0 🔥) = ตายทันที!',
    krampusQuote: 'เริ่มที่ #12 แล้วไล่ลงไป ไฟหมดรอบนี้ตายทันทีนะ~',
    bgArt: MANOR_ASSETS.backgrounds.game1Doors,
    bullets: [
      'เปิดประตูบนมือถือ เริ่มที่ #12\nแล้วไล่ลงไปทีละอันดับ (#12 ➔ #11 ➔ #10 ➔ ...)',
      'สุ่มลำดับทีมใหม่ทุกรอบ · เล่นครบ 3 รอบ หรือเหลือประตู 2 บาน',
      'เปิดผิดลำดับ: ประตูจะปิดกลับโดยไม่บอกเลขอันดับ และเสีย -1 🔥',
      'คบเพลิงหมด (0 🔥) = ตายทันที! (ไม่มีการจ่ายเงินกู้ชีพในรอบ 1.3)',
    ],
    bottomStrip: [
      { label: 'เปิดถูกลำดับ', value: '+100 ฿', tone: 'emerald' },
      { label: 'เปิดผิดลำดับ', value: '-1 🔥 (ปิดกลับ)', tone: 'crimson' },
      { label: 'เงื่อนไขจบรอบ', value: 'ครบ 3 รอบ / เหลือ 2 บาน', tone: 'gold' },
      { label: 'คบเพลิงหมด (0 🔥)', value: 'ตายทันที!', tone: 'crimson' },
    ],
  },
  'TIMEJINX:CHRONO_SUB1_CLASSIC': {
    breadcrumb: 'กติกา · ห้อง 2',
    title: 'โรงหนังย้อนเวลา',
    krampusQuote: 'ทายว่าเรื่องบนจอเกิดปีไหน ยิ่งใกล้ ยิ่งได้เยอะ~',
    bgArt: MANOR_ASSETS.backgrounds.game2Cinema,
    bullets: [
      'อ่านคำถามบนจอหนัง เลือกปีในมือถือ',
      'ตัวอย่าง: ปีจริง 2007 ยิ่งใกล้ยิ่งได้เยอะ',
      'ห่างตั้งแต่ 3 ปีขึ้นไป โดนหักปีละ 100 ฿',
    ],
    bottomStrip: [
      { label: 'ตรงเป๊ะ', value: '+600', tone: 'gold' },
      { label: 'ห่าง 1 ปี', value: '+300', tone: 'emerald' },
      { label: 'ห่าง 2 ปี', value: '0', tone: 'gold' },
      { label: 'ห่าง 3 ปีขึ้นไป', value: '-100/ปี', tone: 'crimson' },
    ],
  },
  'TIMEJINX:CHRONO_SUB2_TRAP': {
    breadcrumb: 'กติกา · ห้อง 2 · รอบกับดัก',
    title: 'โรงหนังย้อนเวลา',
    subtitle: 'รอบนี้: ปากับดักใส่กันได้!',
    krampusQuote: 'ปากับดักใส่ทีมอื่น ให้ทายยากขึ้น~',
    bgArt: MANOR_ASSETS.backgrounds.game2Cinema,
    bullets: [
      'หมุนวงล้อรับกับดักและโล่ · สุ่มอีเวนต์ ปาระเบิดใส่กัน รอดก็ดวงดี',
      'ปากับดักใส่ทีมอื่น โล่กันได้ลูกละใบ',
      'โดนกับดักแล้วยังทายแม่น ได้เงิน x2!',
    ],
    bottomStrip: [
      { label: 'ตรงเป๊ะ', value: '+600', tone: 'gold' },
      { label: 'ห่าง 1 ปี', value: '+300', tone: 'emerald' },
      { label: 'ฝ่ากับดักได้', value: 'x2', tone: 'gold' },
      { label: 'ห่าง 3 ปีขึ้นไป', value: '-100/ปี', tone: 'crimson' },
    ],
  },
  'TIMEJINX:CHRONO_SUB3_FAST_FINGER': {
    breadcrumb: 'กติกา · ห้อง 2 · รอบเก้าอี้',
    title: 'โรงหนังย้อนเวลา',
    subtitle: 'รอบนี้: ออฟไลน์ วิ่งไปนั่งเก้าอี้ปี!',
    krampusQuote: 'วิ่งไปนั่งเก้าอี้ปี ที่คิดว่าถูก!',
    bgArt: MANOR_ASSETS.backgrounds.game2Cinema,
    bullets: [
      'อ่านคำถามบนจอก่อน รอเลขปีบนเก้าอี้ทั้ง 10 ตัวปรากฏ',
      'วิ่งไปนั่งเก้าอี้หน้าห้อง ทีมละ 1 ตัว (ซ้าย ➔ ขวา)',
      'ห่างเกิน 2 ปี โดนหักปีละ 100 ฿',
    ],
    bottomStrip: [
      { label: 'ตรงเป๊ะ', value: '+1,000', tone: 'gold' },
      { label: 'ห่างไม่เกิน 2 ปี', value: '+400', tone: 'emerald' },
      { label: 'ห่าง 3 ปีขึ้นไป', value: '-100/ปี', tone: 'crimson' },
    ],
  },
  'QUIXORT:MAIN': {
    breadcrumb: 'ห้อง 3',
    title: 'โรงงานของเล่น',
    subtitle: 'ของเล่นข้าปนกันหมดแล้ว เรียงให้ข้าทีสิ~',
    krampusQuote: 'พลาดเยอะ ระวังโดนสาปนะ~',
    bgArt: MANOR_ASSETS.backgrounds.game3ToyFactory,
    bullets: [
      'ทีมถือคำตอบ มีเวลาจำแค่ 60 วิ\nใบไหนเป็นตัวป่วน ข้าให้เห็นแค่ตัวเลข ชื่อเดาเอาเอง~',
      'ทีมเรียง ถามเพื่อนแล้วไปเรียง 12 ช่องหน้าเวที\nข้ามีให้ 600 ฿ ผิดช่องหนึ่งข้าหัก 50 ฿',
      'ทีมแกล้ง ดับไฟนาฬิกาได้ทีมละครั้ง ถ้าไม่มีใครดับ ข้าดับเอง~\nแอบเรียงในมือถือไปด้วยก็ได้ ถูกครบข้าให้ 400 ฿',
      'ผิดไม่เกิน 2 ช่อง ข้าให้ทีมถือคำตอบ 300 ฿\nแต่ผิดเกิน 3 ช่อง โดนข้าสาป ห้องสุดท้ายเหลือหัวใจ 2 ดวง!',
    ],
    bottomStrip: [
      { label: 'ทีมเรียง', value: 'ไม่ผิดเลย แถม 200 เป็น 800 ฿', tone: 'emerald' },
      { label: 'ทีมถือคำตอบ', value: 'ผิดไม่เกิน 2 ช่อง ได้ 300 ฿', tone: 'gold' },
      { label: 'ทีมแกล้ง', value: 'ถูกครบได้ 400 ฿', tone: 'gold' },
      { label: 'ผิดเกิน 3 ช่อง', value: 'ทีมถือคำตอบโดนสาป', tone: 'crimson' },
    ],
  },
};

const SHADOW = '0 4px 16px rgba(0,0,0,0.88)';

const RoomVisualDiagram: React.FC<{
  phaseKey: Exclude<PhaseBriefingKey, 'TRIVIA_MURDER:PART1' | 'TRIVIA_MURDER:PART2'>;
}> = ({ phaseKey }) => {
  if (phaseKey === 'POLL_MINE:SUB1_SURVIVAL' || phaseKey === 'POLL_MINE:SUB2_SNAKE_DRAFT') {
    const targetRanks =
      phaseKey === 'POLL_MINE:SUB2_SNAKE_DRAFT' ? [3, 4, 5, 6, 7] : [1, 2, 3, 4, 5];
    return (
      <div className="flex flex-col items-center gap-5 w-full">
        <div className="flex items-end justify-center gap-2 xl:gap-3">
          {targetRanks.map((n) => (
            <div key={n} className="flex flex-col items-center gap-1.5">
              <div
                className="w-14 h-24 xl:w-[4.25rem] xl:h-32 rounded-t-full border-[3px] border-[#F6C76A] bg-gradient-to-b from-[#78350F] to-[#291708] flex flex-col items-center justify-center gap-1"
                style={{ boxShadow: '0 0 22px rgba(246,199,106,0.65)' }}
              >
                <span className="text-lg xl:text-2xl font-black text-[#F6C76A]">#{n}</span>
                <span className="text-xl xl:text-2xl">🔥</span>
              </div>
              <span className="text-xs xl:text-sm font-black text-[#F6C76A]">+200</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="w-14 h-24 xl:w-[4.25rem] xl:h-32 rounded-t-full border-[3px] border-[#EF4444] bg-gradient-to-b from-[#450A0A] to-[#1A0505] flex flex-col items-center justify-center gap-1"
              style={{ boxShadow: '0 0 20px rgba(239,68,68,0.6)' }}
            >
              <span className="text-sm xl:text-base font-black text-[#FCA5A5]">กับดัก</span>
              <span className="text-xs xl:text-sm font-black text-[#FCA5A5]">-1 🔥</span>
            </div>
            <span className="text-xs xl:text-sm font-black text-[#FCA5A5]">พลาด</span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-14 h-24 xl:w-[4.25rem] xl:h-32 rounded-t-full border-[3px] border-[#8B6B47] bg-gradient-to-b from-[#3E2723] to-[#1C110E] flex flex-col items-center justify-center opacity-90">
              <span className="text-2xl xl:text-3xl font-black text-[#F3E8D2]">?</span>
            </div>
            <span className="text-xs xl:text-sm font-bold text-[#E6D8C6]">ยังไม่เปิด</span>
          </div>
        </div>
        <div
          className="text-lg xl:text-2xl font-black text-[#F6C76A] text-center leading-snug"
          style={{ textShadow: SHADOW }}
        >
          🎯 เป้าหมาย 5 บาน (+200 • +1 🔥)
          <br />
          vs กับดัก 7 บาน (-1 🔥)
        </div>
      </div>
    );
  }

  if (phaseKey === 'POLL_MINE:SUB3_POLARITY') {
    return (
      <div className="flex flex-col items-center gap-5 w-full">
        <div className="flex items-center justify-center gap-2 xl:gap-3">
          {['#12', '#11', '#10', '#9', '...'].map((lbl, idx) =>
            lbl === '...' ? (
              <span key={idx} className="text-2xl xl:text-3xl font-black text-[#F6C76A]">
                ➔ ...
              </span>
            ) : (
              <div
                key={lbl}
                className="w-14 h-24 xl:w-[4.25rem] xl:h-32 rounded-t-full border-[3px] border-[#F6C76A] bg-gradient-to-b from-[#78350F] to-[#1E1410] flex flex-col items-center justify-center gap-1"
                style={{ boxShadow: '0 0 22px rgba(246,199,106,0.6)' }}
              >
                <span className="text-lg xl:text-xl font-black text-[#F6C76A]">{lbl}</span>
                <span className="text-[11px] xl:text-xs font-bold text-[#6EE7B7]">เปิดค้าง</span>
              </div>
            )
          )}
          <div className="ml-2 flex flex-col items-center gap-1.5">
            <div
              className="w-14 h-24 xl:w-[4.25rem] xl:h-32 rounded-t-full border-[3px] border-[#EF4444] bg-[#450A0A]/90 flex flex-col items-center justify-center gap-1"
              style={{ boxShadow: '0 0 20px rgba(239,68,68,0.6)' }}
            >
              <span className="text-xl xl:text-2xl">❌</span>
              <span className="text-[11px] xl:text-xs font-black text-[#FCA5A5]">ผิดลำดับ</span>
            </div>
            <span className="text-xs xl:text-sm font-bold text-[#FCA5A5]">ประตูปิดกลับ</span>
          </div>
        </div>
        <div
          className="text-lg xl:text-2xl font-black text-[#FCA5A5] text-center leading-snug"
          style={{ textShadow: SHADOW }}
        >
          💀 เล่นครบ 3 รอบ หรือเหลือประตู 2 บาน
          <br />
          คบเพลิงหมด (0 🔥) = ตายทันที!
        </div>
      </div>
    );
  }

  if (phaseKey === 'TIMEJINX:CHRONO_SUB1_CLASSIC') {
    const bars = [
      { yr: 2003, val: '-400', h: 52, tone: 'crimson' },
      { yr: 2004, val: '-300', h: 64, tone: 'crimson' },
      { yr: 2005, val: '0', h: 42, tone: 'neutral' },
      { yr: 2006, val: '+300', h: 86, tone: 'emerald' },
      { yr: 2007, val: '+600', h: 124, tone: 'gold' },
      { yr: 2008, val: '+300', h: 86, tone: 'emerald' },
      { yr: 2009, val: '0', h: 42, tone: 'neutral' },
      { yr: 2010, val: '-300', h: 64, tone: 'crimson' },
      { yr: 2011, val: '-400', h: 52, tone: 'crimson' },
    ];
    return (
      <div className="flex items-end gap-2.5 md:gap-3.5 pt-4">
        {bars.map((b) => (
          <div key={b.yr} className="flex flex-col items-center gap-1.5">
            <span
              className={`text-xs md:text-sm font-black tabular-nums ${
                b.tone === 'gold'
                  ? 'text-[#F6C76A]'
                  : b.tone === 'emerald'
                  ? 'text-[#6EE7B7]'
                  : b.tone === 'crimson'
                  ? 'text-[#FCA5A5]'
                  : 'text-[#E6D8C6]'
              }`}
              style={{ textShadow: SHADOW }}
            >
              {b.val}
            </span>
            <div
              className="w-8 md:w-10 rounded-t-lg transition-all"
              style={{
                height: b.h,
                background:
                  b.tone === 'gold'
                    ? 'linear-gradient(180deg, #F6C76A, #B45309)'
                    : b.tone === 'emerald'
                    ? 'linear-gradient(180deg, #34D399, #065F46)'
                    : b.tone === 'crimson'
                    ? 'linear-gradient(180deg, #F87171, #7F1D1D)'
                    : 'linear-gradient(180deg, #64748B, #334155)',
                boxShadow:
                  b.tone === 'gold' ? '0 0 22px rgba(246,199,106,0.75)' : '0 4px 12px rgba(0,0,0,0.6)',
              }}
            />
            <span className="text-xs md:text-sm font-black tabular-nums text-[#FFF6EA]">
              {b.yr}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (phaseKey === 'TIMEJINX:CHRONO_SUB2_TRAP') {
    return (
      <div className="flex items-center gap-6 md:gap-8">
        {/* Mini Spinning Wheel Graphic */}
        <div
          className="w-28 h-28 md:w-36 md:h-36 rounded-full border-4 border-[#F6C76A] flex flex-col items-center justify-center shrink-0"
          style={{
            background:
              'conic-gradient(#7F1D1D 0 60deg, #1E3A8A 60deg 120deg, #064E3B 120deg 180deg, #581C87 180deg 240deg, #78350F 240deg 300deg, #881337 300deg 360deg)',
            boxShadow: '0 0 30px rgba(246,199,106,0.45)',
          }}
        >
          <div className="w-12 h-12 rounded-full bg-[#120D0D] border-2 border-[#F6C76A] flex items-center justify-center text-xl">
            💣
          </div>
        </div>

        <div className="space-y-2.5 text-sm md:text-lg font-black" style={{ textShadow: SHADOW }}>
          <div className="text-[#F6C76A]">💣 1 ลูก ➔ เลือกได้แค่ปีคู่/คี่</div>
          <div className="text-[#FCA5A5]">💣💣 2 ลูก ➔ เลือกได้ทีละ 5 ปี</div>
          <div className="text-[#FF6B7B]">💣💣💣 3 ลูก ➔ เลือกได้ทีละ 10 ปี</div>
          <div className="pt-1 text-xs md:text-base font-bold text-[#7DD3FC]">
            🛡️ โล่ 1 ใบ กันกับดักได้ 1 ลูก
          </div>
        </div>
      </div>
    );
  }

  if (phaseKey === 'TIMEJINX:CHRONO_SUB3_FAST_FINGER') {
    const years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];
    return (
      <div className="flex flex-col items-center gap-3">
        <div className="flex items-end gap-1.5 md:gap-2">
          {years.map((yr) => {
            const isExact = yr === 2020;
            const isClose = yr === 2018 || yr === 2019 || yr === 2021 || yr === 2022;
            return (
              <div key={yr} className="flex flex-col items-center gap-1">
                <span
                  className={`text-[10px] md:text-xs font-black tabular-nums ${
                    isExact ? 'text-[#F6C76A]' : isClose ? 'text-[#6EE7B7]' : 'text-transparent'
                  }`}
                >
                  {isExact ? '+1,000' : isClose ? '+400' : '0'}
                </span>
                <div
                  className={`w-9 h-12 md:w-11 md:h-14 rounded-t-xl flex items-center justify-center font-black text-[11px] md:text-xs tabular-nums ${
                    isExact
                      ? 'bg-[#F6C76A] text-[#1A0F0A] scale-110'
                      : isClose
                      ? 'bg-[#991B1B] text-[#FFF6EA] ring-2 ring-[#6EE7B7]'
                      : 'bg-[#58111A] text-[#F3E8D2]/80'
                  }`}
                  style={{
                    boxShadow: isExact ? '0 0 24px rgba(246,199,106,0.9)' : '0 4px 10px rgba(0,0,0,0.6)',
                  }}
                >
                  {yr}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Game 3: The Toy Factory (Chaos Disruptor ? ตัวป่วน + Clock Blackout, NO -10s mention)
  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-2xl">
      <div className="flex items-end justify-center gap-3 md:gap-4">
        <div className="flex flex-col items-center gap-1 shrink-0">
          <img
            src={KRAMPUS_SPRITES.gift}
            alt="ตัวอย่างทีมเรียง"
            className="h-20 md:h-24 w-auto object-contain"
          />
          <span className="text-xs font-black text-[#6EE7B7]">ทีมเรียง</span>
        </div>
        <span className="text-2xl font-black text-[#F6C76A] pb-8">➔</span>
        <div className="flex items-end gap-2 pb-2">
          {[
            { top: 'เชียงใหม่', sub: 'เห็นแค่ชื่อ', wildcard: false },
            { top: '🎭 ตัวป่วน', sub: 'เห็นแค่ 6 คน', wildcard: true },
            { top: 'ชลบุรี', sub: 'เห็นแค่ชื่อ', wildcard: false },
            { top: '🎭 ตัวป่วน', sub: 'เห็นแค่ 10 คน', wildcard: true },
          ].map((slot, idx) => (
            <div
              key={idx}
              className={`px-3 py-2.5 rounded-xl flex flex-col items-start text-left shadow-lg min-w-[96px] ${
                slot.wildcard
                  ? 'bg-[#4C1D95]/90 text-[#FDE68A] ring-2 ring-[#F43F5E]'
                  : 'bg-[#3F161B]/90 text-[#FFF6EA] ring-1 ring-[#C89D54]/60'
              }`}
            >
              <span className="text-xs md:text-sm font-black leading-tight">{slot.top}</span>
              <span className="text-[11px] font-bold text-[#F6C76A] mt-0.5">{slot.sub}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center gap-1 shrink-0">
          <img
            src={KRAMPUS_SPRITES.gavel}
            alt="ตัวอย่างทีมถือคำตอบ"
            className="h-20 md:h-24 w-auto object-contain"
          />
          <span className="text-xs font-black text-[#F6C76A]">ทีมถือคำตอบ</span>
        </div>
      </div>

      {/* Saboteur Clock Blackout Row (12s blind ONLY, NO -10s mention) */}
      <div className="flex items-center gap-3.5" style={{ textShadow: SHADOW }}>
        <div className="flex items-center -space-x-2 shrink-0">
          <img
            src={KRAMPUS_SPRITES.chase}
            alt="ทีมแกล้ง 1"
            className="h-12 w-auto object-contain"
          />
          <img
            src={KRAMPUS_SPRITES.lantern}
            alt="ทีมแกล้ง 2"
            className="h-12 w-auto object-contain opacity-90"
          />
        </div>
        <div className="text-sm md:text-base font-black text-[#FCA5A5]">
          ทีมแกล้งดับไฟเมื่อไหร่ นาฬิกามืด 20 วิ เวลาเหลือเท่าไหร่ ข้าไม่บอก~
        </div>
      </div>
    </div>
  );
};

export function getPhaseBriefingKey(round: RoundConfig): PhaseBriefingKey | null {
  if (round.gameStage === 'POLL_MINE') {
    const g1Sub = round.game1SubRound || round.eightDoorsSubRound;
    if (g1Sub === 'SUB3_POLARITY') return 'POLL_MINE:SUB3_POLARITY';
    if (g1Sub === 'SUB2_SNAKE_DRAFT') return 'POLL_MINE:SUB2_SNAKE_DRAFT';
    return 'POLL_MINE:SUB1_SURVIVAL';
  }
  if (round.gameStage === 'TIMEJINX') {
    if (round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') return 'TIMEJINX:CHRONO_SUB3_FAST_FINGER';
    if (round.chronoSubRound === 'CHRONO_SUB2_TRAP') return 'TIMEJINX:CHRONO_SUB2_TRAP';
    return 'TIMEJINX:CHRONO_SUB1_CLASSIC';
  }
  if (round.gameStage === 'QUIXORT') {
    return 'QUIXORT:MAIN';
  }
  if (round.gameStage === 'TRIVIA_MURDER') {
    if (round.lastMan?.phase?.startsWith('PART2')) {
      return 'TRIVIA_MURDER:PART2';
    }
    return 'TRIVIA_MURDER:PART1';
  }
  return null;
}

interface PhaseBriefingModalProps {
  phaseKey: PhaseBriefingKey;
  round?: RoundConfig;
  onStartGame: () => void;
}

export const PhaseBriefingModal: React.FC<PhaseBriefingModalProps> = ({
  phaseKey,
  round,
  onStartGame,
}) => {
  if (phaseKey === 'TRIVIA_MURDER:PART1' || phaseKey === 'TRIVIA_MURDER:PART2') {
    return <Game4RulesOverlay round={round} onClose={onStartGame} />;
  }

  const spec = SLIDE_SPECS[phaseKey];

  return (
    <div
      className="fixed inset-0 z-50 w-full h-screen overflow-hidden flex flex-col justify-between px-[4vw] py-[3.2vh] text-[#FFF6EA] select-none bg-[#120D0D]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Full-Bleed Atmospheric Room Backdrop */}
      <img
        src={spec.bgArt}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(20,12,18,0.68) 0%, rgba(12,8,14,0.88) 72%, rgba(8,5,10,0.96) 100%)',
        }}
      />

      {/* ZONE 1 & 2: TOP ROW */}
      <header className="relative z-20 flex items-start justify-between gap-6">
        <div className="max-w-[60vw] space-y-1.5" style={{ textShadow: SHADOW }}>
          <div className="text-sm md:text-lg font-black text-[#F6C76A] tracking-wide">
            {spec.breadcrumb}
          </div>
          <h1
            className="font-black text-[#FFF6EA] leading-tight"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(2.2rem, 4.3vw, 4.75rem)',
            }}
          >
            {spec.title}
          </h1>
          {spec.subtitle && (
            <div className="text-lg md:text-2xl font-black text-[#FCA5A5]">
              {spec.subtitle}
            </div>
          )}
        </div>

        {/* Top-Right Free-Standing Krampus + Tilted (-3deg) Gold Speech */}
        <div className="relative flex items-center gap-4 shrink-0 pr-2">
          <div
            className="max-w-[18vw] text-right font-black text-base md:text-xl text-[#F6C76A] leading-snug"
            style={{ transform: 'rotate(-3deg)', textShadow: SHADOW }}
          >
            &ldquo;{spec.krampusQuote}&rdquo;
          </div>
          <img
            src={
              phaseKey === 'POLL_MINE:SUB3_POLARITY'
                ? KRAMPUS_SPRITES.lantern
                : phaseKey.startsWith('POLL_MINE:')
                ? KRAMPUS_SPRITES.key
                : phaseKey === 'TIMEJINX:CHRONO_SUB2_TRAP'
                ? KRAMPUS_SPRITES.dice
                : phaseKey.startsWith('TIMEJINX:')
                ? KRAMPUS_SPRITES.cinema
                : KRAMPUS_SPRITES.gift
            }
            alt="ครามปุส"
            className="h-28 md:h-40 w-auto object-contain"
            style={{ filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.9))' }}
          />
        </div>
      </header>

      {/* ZONE 3 & 4: CENTER STAGE */}
      <main className="relative z-20 flex-1 w-full max-w-[1680px] mx-auto grid grid-cols-1 lg:grid-cols-[43%_57%] items-center gap-12 px-10 my-2">
        <div className="flex flex-col items-center justify-center text-center w-full overflow-hidden">
          <RoomVisualDiagram phaseKey={phaseKey} />
        </div>

        <div
          className="w-full max-w-[900px] space-y-5"
          style={{ textShadow: SHADOW, textWrap: 'balance' }}
        >
          {spec.bullets.map((b, i) => (
            <div
              key={i}
              className="flex items-start gap-3.5 text-xl md:text-2xl xl:text-[1.68rem] font-bold text-[#FFF6EA] leading-snug whitespace-pre-line"
            >
              <span className="text-[#F6C76A] text-2xl xl:text-3xl shrink-0 mt-0.5">◆</span>
              <span>{b}</span>
            </div>
          ))}
        </div>
      </main>

      {/* ZONE 5: BOTTOM HORIZONTAL SCORING STRIP + START BUTTON */}
      <footer className="relative z-20 flex flex-wrap items-center justify-between gap-4 pt-2">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2" style={{ textShadow: SHADOW }}>
          {spec.bottomStrip.map((item) => (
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

        <button
          type="button"
          onClick={onStartGame}
          className="px-5 py-2.5 rounded-full bg-[#C89D54] hover:bg-[#F6C76A] text-[#120D0D] font-black text-sm md:text-base flex items-center gap-2 shadow-lg cursor-pointer transition"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>เริ่มเล่น / ปิดกติกา</span>
        </button>
      </footer>
    </div>
  );
};
