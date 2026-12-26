import { DARE_GIFT_RULE } from '../logic/dareGifts';
import { EXTRA_TIME_PRICE, EXTRA_TIME_SECONDS } from '../logic/extraTime';
import { GREED_TAX_RULE } from '../logic/money';
import { ROOM4, ROOM4_MINIGAME, STAIRS, STAIRS_TAUNT } from '../logic/stageNames';
import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LastManMinigameId, RoundConfig } from '../types/game';
import { GallowsHouse } from './display/gallowsArt';
import { StairsHouse } from './display/stairsArt';
import { GallowsRules, type GallowsRulesText } from './display/GallowsRules';

export type Game4RuleSlideId = 'PART1_TRIVIA' | LastManMinigameId | 'PART2_STAIRCASE';

interface Game4RuleSlideSpec extends GallowsRulesText {
  id: Game4RuleSlideId;
}

export const GAME4_RULE_SLIDES: Game4RuleSlideSpec[] = [
  {
    id: 'PART1_TRIVIA',
    breadcrumb: 'ห้องสุดท้ายแล้วนะ~',
    title: ROOM4,
    subtitle: 'เอาชีวิตให้รอด 5 รอบ แค่นั้นเอง~',
    krampusQuote: 'ตอบผิดเมื่อไหร่ ลงมาเล่นกับข้านะ~',
    bullets: [
      'ข้าแจกหัวใจแก๊งละ 3 ดวง เล่นกัน 5 รอบ\nใครติดคำสาปมา เหลือแค่ 2 ดวงนะ~',
      `ตอบในมือถือ ข้อละ 60 วินาที\nหมดแล้วซื้อเพิ่มได้ ${EXTRA_TIME_SECONDS} วิ ${EXTRA_TIME_PRICE} ฿ แก๊งเดียว`,
      'ตอบผิดหรือไม่ตอบ ลงลานไปเล่นมินิเกม\nหัวใจหมดเมื่อไหร่ กลายเป็นวิญญาณ~',
      GREED_TAX_RULE.replace(' ฿ ', ' ฿\n'),
    ],
    bottomStrip: [
      { label: 'ตอบถูก', value: 'ได้ 250 ฿', tone: 'gold' },
      { label: 'ถูกแก๊งเดียว', value: 'ได้ 500 ฿', tone: 'emerald' },
      { label: 'ถูกทุกแก๊ง', value: 'แถมอีกแก๊งละ 100 ฿', tone: 'gold' },
      { label: 'ตอบผิด', value: 'ลงลานประหาร', tone: 'crimson' },
    ],
  },
  {
    id: 'DEATH_DICE',
    breadcrumb: ROOM4_MINIGAME,
    title: 'ลูกเต๋ามรณะ',
    subtitle: 'ทอยแข่งกับข้า กล้าไหมล่ะ~',
    krampusQuote: 'แพ้ก็เจ็บนะ~',
    bullets: [
      'แก๊งบนลานกดทอยเต๋าในมือถือ แก๊งละลูก',
      'ข้าทอยทีหลัง 2 ลูก แก๊งที่ไม่ได้ลงลานเลือกได้ว่าจะเข้าข้างข้า หรือช่วยเพื่อน',
      'แต้มเท่าข้าหรือมากกว่า ก็รอด น้อยกว่าข้า เสียหัวใจ 1 ดวง',
    ],
    bottomStrip: [
      { label: 'ชนะหรือเสมอ', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'แต้มน้อยกว่า', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หัวใจหมด', value: 'เป็นวิญญาณ', tone: 'crimson' },
    ],
  },
  {
    id: 'POISONED_WINE',
    breadcrumb: ROOM4_MINIGAME,
    title: 'ถ้วยยาพิษ',
    subtitle: 'ไวน์ 4 แก้ว มีบางแก้วที่ไม่ควรดื่ม~',
    krampusQuote: 'ถ้วยไหนมียาพิษน้า~ ดื่มให้ดีล่ะ',
    bullets: [
      'แก๊งที่รอดกับวิญญาณ แอบวางยาได้แก๊งละแก้ว จะไปซ้ำกับใครไหม ข้าไม่บอกหรอก~',
      'แก๊งบนลานเลือกดื่มแก๊งละแก้ว จะดื่มแก้วเดียวกันก็ได้',
      'โดนยาพิษ เสียหัวใจ 1 ดวง ไม่โดนก็ได้ 150 ฿',
    ],
    bottomStrip: [
      { label: 'รอด', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนยาพิษ', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หัวใจหมด', value: 'เป็นวิญญาณ', tone: 'crimson' },
    ],
  },
  {
    id: 'AMIDAKUJI',
    breadcrumb: ROOM4_MINIGAME,
    title: 'บันไดผี 8 เส้น',
    subtitle: 'เลือกเส้นไว้ แล้วไปลุ้นว่าจะไปโผล่ตรงไหน~',
    krampusQuote: 'ระวังเพื่อนแกล้งล่ะ~',
    bullets: [
      'แก๊งบนลานเลือกเส้นที่จะเริ่มในมือถือ มี 8 เส้น เส้นละแก๊งเดียว ใครกดก่อนได้ก่อน เปลี่ยนใจได้จนกว่าจะเหลือ 5 วินาที',
      'ข้าลากหลุมย้ายได้ สลับเส้นก็ได้ ทุบให้เส้นกับมงกุฎย้ายที่ก็ได้ 20 วินาทีสุดท้าย ข้าจะสลับปลายทางด้วย',
      'เจอสะพานต้องข้าม เจอโซ่ไปให้สุดโซ่ เส้นไขว้ก็ตามไป เจอหลุมไปโผล่หลุมสีเดียวกัน บางหลุมพาย้อนกลับ ใครไปถึงกะโหลก เสียหัวใจ 1 ดวง',
    ],
    bottomStrip: [
      { label: 'มงกุฎ', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: 'เทียน', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'กะโหลก', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  {
    id: 'SPLIT_OR_STEAL',
    breadcrumb: ROOM4_MINIGAME,
    title: 'แบ่ง หรือ แย่ง',
    subtitle: 'มีเงินกองกลาง 300 ฿ จะแบ่งกันดี ๆ หรือจะแย่ง~',
    krampusQuote: 'ใจใครดำกว่ากัน~',
    bullets: [
      'แก๊งบนลานแอบเลือกในมือถือว่าจะแบ่งหรือแย่ง ไม่มีใครเห็นจนกว่าข้าจะเฉลย',
      'แบ่งกันทุกแก๊ง ได้เงินทุกแก๊ง แต่ถ้ามีแก๊งเดียวที่แย่ง แก๊งนั้นเอาไปคนเดียว 300 ฿',
      'แย่งพร้อมกัน 2 แก๊งขึ้นไป ไม่มีใครได้เงิน แถมเสียหัวใจทุกแก๊งบนลาน~',
    ],
    bottomStrip: [
      { label: 'แบ่งกันหมด', value: '2 แก๊งได้ 150 ฿ มากกว่านั้นได้ 100 ฿', tone: 'emerald' },
      { label: 'แย่งอยู่แก๊งเดียว', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: 'โดนแย่ง', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'แย่งชนกัน', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  {
    id: 'DARE_VOTE',
    breadcrumb: ROOM4_MINIGAME,
    title: 'โหวตประหาร',
    subtitle: 'เพื่อนรักกันแค่ไหน เดี๋ยวก็รู้~',
    krampusQuote: 'จะไว้ชีวิต หรือจะประหารดี~',
    bullets: [
      'แก๊งที่รอดกับวิญญาณ โหวตในมือถือว่าจะไว้ชีวิต หรือจะประหาร',
      'ฝั่งไหนเสียงมากกว่า ก็เอาตามนั้น เสียงเท่ากัน ข้าหมุนวงล้อเอง~',
      DARE_GIFT_RULE,
    ],
    bottomStrip: [
      { label: 'ได้ไว้ชีวิต', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนประหาร', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  {
    id: 'PART2_STAIRCASE',
    breadcrumb: STAIRS_TAUNT,
    title: STAIRS,
    subtitle: 'เงินทุก 1,000 ฿ แลกได้ 1 ขั้น ไม่เกิน 5 ขั้น~',
    krampusQuote: 'ข้าจะไล่ตามไปทุกขั้นเลย~',
    bullets: [
      'ข้อไหนจริง แตะเลือก ข้อไหนไม่จริง ปล่อยไว้\nตัดสินถูกข้อละ 1 ขั้น',
      'ข้าไล่พังบันไดขึ้นไปทุกข้อ ใครโดนข้าไล่ทัน กลายเป็นวิญญาณ\nเจอแก๊งที่รอดบนขั้นเดียวกันเมื่อไหร่ ได้สิงร่างทันที',
      'จะเดินหรือวิ่ง ดึงขากัน หลอกกัน หรือยัดเงินข้า ก็ได้ทั้งนั้น~',
    ],
    bottomStrip: [
      { label: 'ถูกข้อละ', value: 'ขึ้น 1 ขั้น', tone: 'emerald' },
      { label: 'ไม่กดตอบ', value: 'ถอย 1 ขั้น', tone: 'crimson' },
      { label: 'ข้าไล่ขึ้นข้อละ', value: '1.5 ถึง 2 ขั้น', tone: 'crimson' },
      { label: 'ถึงขั้น 25', value: 'นั่งให้รอดอีก 1 ข้อ', tone: 'gold' },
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

interface Game4RulesOverlayProps {
  round?: RoundConfig;
  onClose: () => void;
}

export const Game4RulesOverlay: React.FC<Game4RulesOverlayProps> = ({ round, onClose }) => {
  const [slideIdx, setSlideIdx] = useState<number>(() => resolveInitialGame4RuleSlide(round));

  useEffect(() => {
    setSlideIdx(resolveInitialGame4RuleSlide(round));
  }, [round?.lastMan?.phase, round?.lastMan?.part1Round]);

  const slide = GAME4_RULE_SLIDES[slideIdx];
  const House = slide.id === 'PART2_STAIRCASE' ? StairsHouse : GallowsHouse;
  const turn = (step: number) =>
    setSlideIdx((i) => (i + step + GAME4_RULE_SLIDES.length) % GAME4_RULE_SLIDES.length);

  return (
    <House isOver className="gl-rules">
      <GallowsRules topic={slide.id} rules={slide} />
      <nav className="gl-nav">
        <button type="button" onClick={() => turn(-1)} aria-label="หน้าก่อนหน้า">
          <ChevronLeft />
        </button>
        <button type="button" onClick={() => turn(1)} aria-label="หน้าถัดไป">
          <ChevronRight />
        </button>
        <button type="button" onClick={onClose}>
          เริ่มเล่น / ปิดกติกา
        </button>
      </nav>
    </House>
  );
};
