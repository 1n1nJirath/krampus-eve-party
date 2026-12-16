import React from 'react';
import { LastManMinigameId } from '../types/game';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { Dice3DCube } from './Dice3DCube';

interface Game4MinigameRulesSlideProps {
  minigameId: LastManMinigameId;
}

const SHADOW = '0 4px 16px rgba(0,0,0,0.95), 0 1px 4px rgba(0,0,0,0.9)';

const MINIGAME_RULE_SPECS: Record<
  LastManMinigameId,
  {
    title: string;
    subtitle: string;
    krampusQuote: string;
    bullets: [string, string, string];
    strip: Array<{ label: string; value: string; tone: 'gold' | 'emerald' | 'crimson' }>;
  }
> = {
  DEATH_DICE: {
    title: '🎲 ลูกเต๋ามรณะ',
    subtitle: 'ทอยเต๋าประจำทีมก่อน · ครามปุสปลดโซ่ทอย 2 เต๋าต้องสาปปิดท้าย!',
    krampusQuote: 'เต๋ามายาของข้า... อาจพลิกเป็น 💀4 หรือแตกเป็น 0 ก็ได้นะ~',
    bullets: [
      'ทีมบนลานทอยเต๋าประจำสีทีมก่อน\nทีมนอกลานแอบโหวต 🔥 เสริมมนต์ (+1) หรือ ❄️ คลายมนต์ (-1)',
      'ทุกคนเสร็จแล้ว ครามปุสจะทอยเต๋า 2 ลูกปิดท้าย\n(ลูก 1 ออก 1–3 · ลูก 2 เต๋ามายาออก 0–💀4!)',
      'แต้มเท่ากับหรือมากกว่าครามปุสรอด\n(ระวัง! ครามปุสสามารถทะลุ 7 แต้ม ฆ่าคนทอย 6 ได้!)',
    ],
    strip: [
      { label: 'ชนะหรือเสมอ', value: '+150 ฿', tone: 'emerald' },
      { label: 'แพ้เต๋า', value: '-1 ❤️', tone: 'crimson' },
      { label: 'เต๋ามายาอาจพลิกเป็น', value: '💀4 หรือ 0', tone: 'gold' },
      { label: 'หัวใจหมด', value: 'เป็นวิญญาณ', tone: 'crimson' },
    ],
  },
  POISONED_WINE: {
    title: '🍷 โต๊ะไวน์อาบยาพิษ',
    subtitle: 'เลือกแก้ว 1–4 ให้ถูก · ระวังแก้วที่ทีมปลอดภัยแอบวางยา!',
    krampusQuote: 'แก้วไหนมียาพิษ... ลองชิมดูสิ!',
    bullets: [
      'ทีมปลอดภัย & วิญญาณ ร่วมกันวางยาพิษได้สูงสุด 2 จาก 4 แก้ว',
      'ทีมบนลานประหารเลือกดื่มแก้ว 1–4 คนละ 1 แก้ว (เลือกซ้ำกันได้)',
      'ดื่มแก้วสะอาด รอด +150 ฿ · ดื่มโดนยาพิษ -1 ❤️ ทันที!',
    ],
    strip: [
      { label: 'แก้วสะอาด', value: 'รอด +150 ฿', tone: 'emerald' },
      { label: 'แก้วยาพิษ', value: '-1 ❤️', tone: 'crimson' },
      { label: 'ทีมปลอดภัย & วิญญาณ', value: 'วางยาสูงสุด 2 แก้ว', tone: 'gold' },
    ],
  },
  AMIDAKUJI: {
    title: '🪜 บันไดผี 6 เส้น',
    subtitle: 'เลือกเสาด้านบน #1–#6 · ทีมนอกลานวางสะพานขวางกลางหมอก!',
    krampusQuote: 'หมอกบังอยู่... ข้ามผิดเส้นเจอหัวกะโหลกแน่!',
    bullets: [
      'ทีมบนลานประหารเลือกเสาเริ่มต้นด้านบน (#1–#6 ซ้ายไปขวา)',
      'ทีมปลอดภัย & วิญญาณ วางสะพานขวางเชื่อมเสาได้ทีมละ 1 เส้น',
      'เส้นทางจะไหลลงล่างข้ามสะพานไปยังปลายทาง\n(👑 +300 ฿ / 🕯️ +150 ฿ / 💀 -1 ♥)',
    ],
    strip: [
      { label: '👑 มงกุฎ', value: '+300 ฿', tone: 'gold' },
      { label: '🕯️ เทียนไข', value: '+150 ฿', tone: 'emerald' },
      { label: '💀 หัวกะโหลก', value: '-1 ❤️', tone: 'crimson' },
    ],
  },
  DARE_VOTE: {
    title: '⚖️ โหวตประหาร vs ปล่อยรอด',
    subtitle: 'ชะตากรรมอยู่ในมือทีมที่เหลือ... จะไว้ชีวิตหรือสั่งประหาร!',
    krampusQuote: 'เพื่อนรักกันจริง หรืออยากกำจัดทิ้งกันแน่~',
    bullets: [
      'ทีมปลอดภัย & วิญญาณ โหวตลับว่าจะ 💚 ปล่อยรอด หรือ 💀 ประหาร',
      'ถ้าเสียงประหารมากกว่า ทีมบนลานประหารเสีย -1 ❤️',
      'ถ้าเสียงโหวตเท่ากัน ตัดสินด้วยกงล้อเสี่ยงทาย!',
    ],
    strip: [
      { label: 'ปล่อยรอดชนะ', value: '+150 ฿', tone: 'emerald' },
      { label: 'ประหารชนะ', value: '-1 ❤️', tone: 'crimson' },
      { label: 'ผลโหวตเสมอ', value: 'หมุนกงล้อตัดสิน', tone: 'gold' },
    ],
  },
  SPLIT_OR_STEAL: {
    title: '🤝 แบ่งหรือแย่ง (Split or Steal)',
    subtitle: 'ร่วมมือกันรอด หรือแทงข้างหลัง · ทีมนอกลานทายผลลัพธ์ +100 ฿!',
    krampusQuote: 'ไว้ใจกันได้จริงเหรอ? ระวังโดนหักหลังนะ~',
    bullets: [
      'ทีมบนลานประหารเลือก 🤝 SPLIT (แบ่ง) หรือ 🗡️ STEAL (แย่ง)',
      'แบ่งหมดรับคนละ +150 ฿ (3–4 ทีมรับ +100 ฿)\nแย่งคนเดียวคว้า +300 ฿ (คนแบ่ง -1 ♥)\nหากแย่งพร้อมกัน 2 ทีมขึ้นไป กองกลางแตกโดนหัก -1 ♥ ทุกคน!',
      'ทีมปลอดภัย & วิญญาณ ทายผลลัพธ์รวมของลานประหาร\nทายถูกได้ +150 ฿!',
    ],
    strip: [
      { label: 'แบ่งกันหมด', value: '+150 ฿ ทุกคน', tone: 'emerald' },
      { label: 'หักหลังสำเร็จ', value: 'คนแย่ง +300 ฿', tone: 'gold' },
      { label: 'แย่งชนกันยับ', value: '-1 ❤️ ทุกคน', tone: 'crimson' },
    ],
  },
};

export const Game4MinigameRulesSlide: React.FC<Game4MinigameRulesSlideProps> = ({
  minigameId,
}) => {
  const spec = MINIGAME_RULE_SPECS[minigameId] || MINIGAME_RULE_SPECS.DEATH_DICE;

  return (
    <div
      className="relative z-10 flex-1 min-h-0 w-full flex flex-col justify-between px-[3vw] py-[1.5vh] text-[#FFF6EA] overflow-hidden"
      style={{ textShadow: SHADOW }}
    >
      {/* ZONE 1 & 2: Top-Left Title + Top-Right Krampus */}
      <header className="flex items-start justify-between gap-6 shrink-0">
        <div className="max-w-[65vw] space-y-1">
          <div className="text-sm md:text-lg font-black text-[#F6C76A] tracking-wide">
            กติกา · มินิเกมลานประหาร
          </div>
          <h2
            className="font-black text-[#FFF6EA] leading-tight whitespace-nowrap"
            style={{
              fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
              fontSize: 'clamp(2.2rem, 3.6vw, 3.4rem)',
            }}
          >
            {spec.title}
          </h2>
          <div className="text-lg md:text-2xl font-bold text-[#FCA5A5]">{spec.subtitle}</div>
        </div>

        <div className="flex items-start gap-3 shrink-0">
          <div
            className="hidden md:block text-xl xl:text-2xl font-black text-[#F6C76A] max-w-[16rem] text-right leading-snug pt-2"
            style={{ transform: 'rotate(-3deg)' }}
          >
            “{spec.krampusQuote}”
          </div>
          <img
            src={
              minigameId === 'DEATH_DICE'
                ? KRAMPUS_SPRITES.dice
                : minigameId === 'POISONED_WINE'
                ? KRAMPUS_SPRITES.poison
                : minigameId === 'AMIDAKUJI'
                ? KRAMPUS_SPRITES.lantern
                : minigameId === 'SPLIT_OR_STEAL'
                ? KRAMPUS_SPRITES.gold
                : KRAMPUS_SPRITES.gavel
            }
            alt="ครามปุส"
            className="h-28 md:h-36 w-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.95)]"
          />
        </div>
      </header>

      {/* ZONE 3 & 4: Center-Left Visual + Center-Right 3 Bullets */}
      <main className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto grid grid-cols-1 lg:grid-cols-[43%_57%] gap-12 px-10 items-center py-2">
        <div className="flex flex-col items-center justify-center text-center w-full overflow-hidden gap-4">
          {minigameId === 'DEATH_DICE' ? (
            <div className="flex flex-col items-center gap-5 lg:scale-110 xl:scale-[1.18] origin-center">
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col items-center gap-1.5">
                  <Dice3DCube value={5} size={82} variant="team1" />
                  <span className="text-xs font-black text-[#FCA5A5]">เต๋าทีม (1–6)</span>
                </div>
                <span className="text-2xl font-black text-[#F6C76A]">VS</span>
                <div className="flex flex-col items-center gap-1.5">
                  <Dice3DCube value={3} size={82} variant="blood" />
                  <span className="text-xs font-black text-[#FCA5A5]">🩸 โลหิต (1–3)</span>
                </div>
                <span className="text-xl font-black text-[#F6C76A]">+</span>
                <div className="flex flex-col items-center gap-1.5">
                  <Dice3DCube value={4} size={82} variant="illusion" arcaneMist />
                  <span className="text-xs font-black text-[#D8B4FE]">🔮 มายา (0–💀4)</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="px-3 py-1 rounded-full bg-purple-950/90 border border-purple-400/70 text-xs md:text-sm font-black text-[#E9D5FF]">
                  🔮 อาจแปลงร่างเป็น 💀4 หรือแตกเป็น 0!
                </span>
                <span className="px-3 py-1 rounded-full bg-[#2B1218]/90 border border-[#F6C76A]/65 text-xs md:text-sm font-black text-[#F6C76A]">
                  🔥 +1 / ❄️ -1 จากทีมนอกลาน
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-end justify-center gap-6">
                <img
                  src={KRAMPUS_SPRITES.lantern}
                  alt="ครามปุส"
                  className="h-40 md:h-52 xl:h-56 w-auto object-contain"
                />
                <span className="text-4xl font-black text-[#F6C76A] pb-14">⚡</span>
                <img
                  src={KRAMPUS_SPRITES.gavel}
                  alt="ครามปุสเงา"
                  className="h-40 md:h-52 xl:h-56 w-auto object-contain"
                  style={{ filter: 'drop-shadow(0 0 16px rgba(225,29,72,0.65))' }}
                />
              </div>
              <div className="text-xl md:text-2xl font-black text-[#F6C76A] text-center">
                ทุกทีมมีบทบาท! ทั้งทีมบนลานประหารและทีมนอกลาน
              </div>
            </>
          )}
        </div>

        <ul
          className="w-full max-w-[900px] space-y-5"
          style={{ textWrap: 'balance' }}
        >
          {spec.bullets.map((line, i) => (
            <li
              key={i}
              className="flex items-start gap-3.5 text-xl md:text-2xl xl:text-[1.68rem] font-bold text-[#FFF6EA] leading-snug whitespace-pre-line"
            >
              <span className="text-[#F6C76A] text-2xl mt-0.5 shrink-0">◆</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </main>

      {/* ZONE 5: Bottom Horizontal Scoring Strip */}
      <footer className="shrink-0 flex flex-wrap items-center justify-center gap-x-10 gap-y-2 pt-2">
        {spec.strip.map((item, idx) => (
          <div key={idx} className="flex items-baseline gap-2.5">
            <span className="text-base md:text-xl font-bold text-[#F3E8D2]">{item.label}</span>
            <span
              className={`text-xl md:text-2xl font-black tabular-nums ${
                item.tone === 'gold'
                  ? 'text-[#F6C76A]'
                  : item.tone === 'emerald'
                  ? 'text-[#6EE7B7]'
                  : 'text-[#FCA5A5]'
              }`}
            >
              {item.value}
            </span>
          </div>
        ))}
      </footer>
    </div>
  );
};
