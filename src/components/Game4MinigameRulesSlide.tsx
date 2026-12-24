import { ROOM4_MINIGAME } from '../logic/stageNames';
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
    subtitle: 'ทอยแข่งกับข้า แต้มน้อยกว่าก็เจ็บ~',
    krampusQuote: 'เต๋าลวงตาของข้า เปลี่ยนแต้มได้นะ~',
    bullets: [
      'ทีมบนลานทอยก่อน ทีมละลูก\nทีมอื่นโหวตได้ว่าจะเข้าข้างข้า หรือช่วยเพื่อน',
      'แล้วข้าทอยทีหลัง 2 ลูก ลูกแรกออก 1 ถึง 3\nลูกที่สองออก 0 ถึง 4 และหน้าเต๋าเปลี่ยนได้ อย่าเพิ่งดีใจ~',
      'แต้มเท่าข้าหรือมากกว่า ก็รอด\nแต่ข้าได้ถึง 8 แต้มเลยนะ ทอยได้ 6 ก็ยังไม่ปลอดภัยหรอก',
    ],
    strip: [
      { label: 'แต้มเท่าหรือมากกว่า', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'แต้มน้อยกว่า', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หมดเวลาแล้วยังไม่ทอย', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  POISONED_WINE: {
    title: '🍷 ถ้วยยาพิษ',
    subtitle: 'ไวน์ 4 แก้ว มีบางแก้วที่ไม่ควรดื่ม~',
    krampusQuote: 'ดื่มให้ดีล่ะ~',
    bullets: [
      'ทีมที่รอดกับวิญญาณ แอบวางยาได้ทีมละแก้ว\nจะไปซ้ำกับใครไหม ข้าไม่บอกหรอก~',
      'ทีมบนลานเลือกดื่มทีมละแก้ว จะดื่มแก้วเดียวกันก็ได้',
      'โดนยาพิษ เสียหัวใจ 1 ดวง ไม่โดนก็รอดไป',
    ],
    strip: [
      { label: 'ไม่โดนยาพิษ', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนยาพิษ', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หมดเวลาแล้วยังไม่เลือก', value: 'ข้ารินแก้วยาพิษให้เอง~', tone: 'crimson' },
    ],
  },
  AMIDAKUJI: {
    title: '🪜 บันไดผี 6 เส้น',
    subtitle: 'เลือกเส้นไว้ แล้วไปลุ้นว่าจะไปโผล่ตรงไหน~',
    krampusQuote: 'หมอกหนาจัง มองไม่เห็นสะพานเลยเนอะ~',
    bullets: [
      'ทีมบนลานเลือกเส้นที่จะเริ่ม มี 6 เส้น\nเปลี่ยนใจได้จนกว่าจะเหลือ 15 วินาที',
      'ทีมที่รอดกับวิญญาณ วางสะพานได้ทีมละอัน\nจะช่วยหรือแกล้งก็แล้วแต่',
      'เดินลงมาเจอสะพานเมื่อไหร่ ต้องข้าม\nแล้วไปดูกันว่าสุดทางเจออะไร',
    ],
    strip: [
      { label: '👑 มงกุฎ', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: '🕯️ เทียน', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: '💀 กะโหลก', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หมดเวลาแล้วยังไม่เลือก', value: 'ข้าส่งไปหากะโหลก~', tone: 'crimson' },
    ],
  },
  DARE_VOTE: {
    title: '⚖️ โหวตประหาร',
    subtitle: 'จะรอดหรือไม่ ให้เพื่อนตัดสิน~',
    krampusQuote: 'เพื่อนรักกันแค่ไหน เดี๋ยวก็รู้~',
    bullets: [
      'ทีมที่รอดกับวิญญาณ แอบโหวตในมือถือ\nจะ 💚 ไว้ชีวิต หรือ 💀 ประหาร',
      'ฝั่งไหนเสียงมากกว่า ก็เอาตามนั้น',
      'ถ้าเสียงเท่ากัน ข้าหมุนวงล้อตัดสินให้เอง~',
    ],
    strip: [
      { label: 'ได้ไว้ชีวิต', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนประหาร', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'เสียงเท่ากัน', value: 'หมุนวงล้อ', tone: 'gold' },
    ],
  },
  SPLIT_OR_STEAL: {
    title: '🤝 แบ่ง หรือ แย่ง',
    subtitle: 'มีเงินกองกลาง 300 ฿ จะแบ่งกันดี ๆ หรือจะแย่ง~',
    krampusQuote: 'ใจใครดำกว่ากัน~',
    bullets: [
      'ทีมบนลานแอบเลือกว่าจะ 🤝 แบ่ง หรือ 🗡️ แย่ง\nแบ่งกันทุกทีม ก็ได้เงินทุกทีม',
      'แย่งอยู่ทีมเดียว เอาไปเลย 300 ฿ คนที่แบ่งเสียหัวใจ\nแย่งพร้อมกัน 2 ทีมขึ้นไป เสียหัวใจกันทุกทีมบนลาน',
      'ทีมที่รอดกับวิญญาณ ทายว่าจะออกมาแบบไหน\nทายถูก ข้าให้ 100 ฿',
    ],
    strip: [
      { label: 'แบ่งกันหมด', value: '2 ทีมได้ 150 ฿ มากกว่านั้นได้ 100 ฿', tone: 'emerald' },
      { label: 'แย่งอยู่ทีมเดียว', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: 'หมดเวลาแล้วยังไม่เลือก', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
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
            {ROOM4_MINIGAME}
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
        <div className="flex flex-col items-center justify-center text-center w-full gap-4">
          {minigameId === 'DEATH_DICE' ? (
            <div className="flex flex-col items-center gap-5 lg:scale-110 xl:scale-[1.18] origin-center">
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col items-center gap-1.5">
                  <Dice3DCube value={5} size={82} variant="team1" />
                  <span className="text-xs font-black text-[#FCA5A5]">เต๋าของพวกเจ้า</span>
                </div>
                <span className="text-2xl font-black text-[#F6C76A]">VS</span>
                <div className="flex flex-col items-center gap-1.5">
                  <Dice3DCube value={3} size={82} variant="blood" />
                  <span className="text-xs font-black text-[#FCA5A5]">🩸 เต๋าเลือดของข้า</span>
                </div>
                <span className="text-xl font-black text-[#F6C76A]">+</span>
                <div className="flex flex-col items-center gap-1.5">
                  <Dice3DCube value={4} size={82} variant="illusion" arcaneMist />
                  <span className="text-xs font-black text-[#D8B4FE]">🔮 เต๋าลวงตา</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="px-3 py-1 rounded-full bg-purple-950/90 border border-purple-400/70 text-xs md:text-sm font-black text-[#E9D5FF]">
                  🔮 เปลี่ยนเป็น 4 หรือเหลือ 0 ก็ได้
                </span>
                <span className="px-3 py-1 rounded-full bg-[#2B1218]/90 border border-[#F6C76A]/65 text-xs md:text-sm font-black text-[#F6C76A]">
                  🔥 เข้าข้างข้า เพิ่ม 1 · ❄️ ช่วยเพื่อน ลด 1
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
                ทีมที่ไม่ได้ลงลานก็มีอะไรให้ทำนะ~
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
