import { DOOR_BET_RULE, DOOR_CURSE_RULE, DOOR_DOUBLE_RULE } from '../logic/doorPranks';
import { EXTRA_TIME_RULE } from '../logic/extraTime';
import { NO_ANSWER_RULE } from '../logic/noAnswer';
import { ROOM1_ROUNDS, ROOM2_PART_NAMES, ROOM_NAMES } from '../logic/stageNames';
import React from 'react';
import { RoundConfig } from '../types/game';
import { getPollMineRuleText } from '../logic/pollMine';
import { CinemaRulesSlide } from './display/CinemaRulesSlide';
import { ToyFactoryRulesSlide } from './display/ToyFactoryRulesSlide';
import { DoorsRulesSlide } from './display/DoorsRulesSlide';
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
  breadcrumb?: string;
  title: string;
  subtitle?: string;
  krampusQuote: string;
  bullets: string[];
  bottomStrip: Array<{ label: string; value: string; tone?: 'gold' | 'crimson' | 'emerald' }>;
}

export const SLIDE_SPECS: Record<
  Exclude<PhaseBriefingKey, 'TRIVIA_MURDER:PART1' | 'TRIVIA_MURDER:PART2'>,
  BoxlessRuleSlideSpec
> = {
  'POLL_MINE:SUB1_SURVIVAL': {
    breadcrumb: ROOM1_ROUNDS[0],
    title: ROOM_NAMES[1],
    subtitle: 'คนส่วนใหญ่ตอบอะไร? หา 5 อันดับแรกสิ~',
    krampusQuote: 'หลังประตูบางบานมีเงิน บางบานมี... ลองเปิดดูสิ~',
    bullets: [
      'ใช้เงินที่มีติดตัวมาได้เลย ข้าแถมคบเพลิงให้อีกแก๊งละ 3 ดวง',
      'แก๊ง 1 เปิดก่อน แล้วไล่ไปถึงแก๊ง 4 วนสองรอบ\nเจอครบ 5 บานก็จบเลย',
      'เจอ 5 อันดับแรก บานละ 200 ฿ แถมไฟอีก 1 ดวง\nเปิดปุ๊บรู้ปั๊บว่าอยู่อันดับไหน~',
      DOOR_DOUBLE_RULE,
      `${DOOR_BET_RULE}\n${DOOR_CURSE_RULE}`,
    ],
    bottomStrip: [
      { label: 'เจอ 5 อันดับแรก', value: 'ได้ 200 ฿ กับไฟ 1 ดวง', tone: 'gold' },
      { label: 'เจอกับดัก', value: 'เสียไฟ 1 ดวง', tone: 'crimson' },
      { label: 'กับดักครบ 7 บาน', value: 'เสียแก๊งละ 200 ฿', tone: 'crimson' },
      { label: 'ไฟหมด', value: 'จ่าย 500 ฿ แลกไฟ 2 ดวง', tone: 'crimson' },
      { label: 'ไม่ยอมเลือก', value: 'เสีย 300, 600, 1,000 ฿', tone: 'crimson' },
    ],
  },
  'POLL_MINE:SUB2_SNAKE_DRAFT': {
    breadcrumb: ROOM1_ROUNDS[1],
    title: ROOM_NAMES[1],
    subtitle: 'คราวนี้หาอันดับ 3 ถึง 7 นะ~',
    krampusQuote: 'ที่หนึ่งก็เป็นกับดักได้นะ~',
    bullets: [
      'อันดับ 1 กับ 2 ข้าวางกับดักไว้แล้ว\nตั้งแต่อันดับ 8 ลงไปก็ด้วย',
      'แก๊ง 4 ได้เปิดก่อน แล้วไล่ลงมาถึงแก๊ง 1 วนสองรอบ\nเจอครบ 5 บานก็จบเลย',
      'เจออันดับ 3 ถึง 7 บานละ 200 ฿ แถมไฟอีก 1 ดวง\nเปิดปุ๊บรู้ปั๊บว่าอยู่อันดับไหน~',
      DOOR_DOUBLE_RULE,
      `${DOOR_BET_RULE}\n${DOOR_CURSE_RULE}`,
    ],
    bottomStrip: [
      { label: 'เจออันดับ 3 ถึง 7', value: 'ได้ 200 ฿ กับไฟ 1 ดวง', tone: 'gold' },
      { label: 'เจอกับดัก', value: 'เสียไฟ 1 ดวง', tone: 'crimson' },
      { label: 'กับดักครบ 7 บาน', value: 'เสียแก๊งละ 200 ฿', tone: 'crimson' },
      { label: 'ไฟหมด', value: 'จ่าย 500 ฿ แลกไฟ 2 ดวง', tone: 'crimson' },
      { label: 'ไม่ยอมเลือก', value: 'เสีย 300, 600, 1,000 ฿', tone: 'crimson' },
    ],
  },
  'POLL_MINE:SUB3_POLARITY': {
    breadcrumb: ROOM1_ROUNDS[2],
    title: ROOM_NAMES[1],
    subtitle: 'รอบนี้ต้องเปิดเรียงจากอันดับ 12 ห้ามข้าม!',
    krampusQuote: 'ไฟหมดรอบนี้ ข้าไม่รับเงินแล้วนะ~',
    bullets: [
      'เปิดอันดับ 12 ให้เจอก่อน\nแล้วค่อยหา 11, 10, 9 ต่อไปเรื่อย ๆ',
      'ทุกรอบข้าสลับคิวใหม่\nครบ 2 รอบก็จบ',
      'เปิดผิด ข้าดับไฟ 1 ดวงแล้วปิดประตูคืน\nบานนั้นอันดับไหน ข้าไม่บอก~',
      'ไฟหมดเมื่อไหร่ ตายทันที มีเงินก็ช่วยไม่ได้',
      `${DOOR_BET_RULE}\n${DOOR_CURSE_RULE}`,
    ],
    bottomStrip: [
      { label: 'เปิดถูก', value: 'ได้ 100 ฿', tone: 'emerald' },
      { label: 'เปิดผิด', value: 'เสียไฟ 1 ดวง', tone: 'crimson' },
      { label: 'จบเมื่อ', value: 'ครบ 2 รอบ', tone: 'gold' },
      { label: 'ไฟหมด', value: 'ตายทันที!', tone: 'crimson' },
      { label: 'ไม่ยอมเลือก', value: 'เสีย 300, 600, 1,000 ฿', tone: 'crimson' },
    ],
  },
  'TIMEJINX:CHRONO_SUB1_CLASSIC': {
    title: ROOM_NAMES[2],
    krampusQuote: 'จำได้ไหมว่าเรื่องนี้เกิดปีไหน~',
    bullets: [
      'อ่านโจทย์บนจอหนัง แล้วเลือกคำตอบในมือถือ',
      EXTRA_TIME_RULE,
      'สมมติคำตอบคือ 2012 พลาดไม่เกิน 5 ปี ได้ 300 ฿\nแต่ละข้อระยะไม่เท่ากัน ดูบนจอก่อนตอบล่ะ',
      `เกินระยะไปแล้ว ยิ่งไกล ข้ายิ่งริบเพิ่มทีละ 100 ฿\n${NO_ANSWER_RULE}`,
    ],
    bottomStrip: [
      { label: 'ตรงเป๊ะ', value: 'ได้ 600 ฿', tone: 'gold' },
      { label: 'พลาดไม่เกินระยะ', value: 'ได้ 300 ฿', tone: 'emerald' },
      { label: 'เกินระยะ', value: 'เสียเพิ่มทีละ 100 ฿', tone: 'crimson' },
      { label: 'เสียมากสุด', value: 'ข้อละ 400 ฿', tone: 'crimson' },
    ],
  },
  'TIMEJINX:CHRONO_SUB2_TRAP': {
    breadcrumb: ROOM_NAMES[2],
    title: ROOM2_PART_NAMES.CHRONO_SUB2_TRAP,
    subtitle: 'รอบนี้ปาใส่กันได้ ข้าไม่ห้าม~',
    krampusQuote: 'ใครเคยแค้นใคร เชิญเลย~',
    bullets: [
      'หมุนวงล้อแก๊งละครั้ง ได้กับดักกับโล่เท่าไหร่\nใช้ให้พอทั้ง 3 ข้อนะ',
      'สองข้อแรก ข้าจับฉลากกติกาพิเศษก่อน แล้วค่อยปา\nข้อสุดท้ายสลับกัน ปาก่อนแล้วข้าค่อยจับ',
      'โดนกับดักแล้วยังทายตรงเป๊ะ หรือพลาดแค่ 1\nข้าจ่ายให้ 2 เท่าเลย',
      EXTRA_TIME_RULE,
    ],
    bottomStrip: [
      { label: 'ตรงเป๊ะ', value: 'ได้ 600 ฿', tone: 'gold' },
      { label: 'พลาดไม่เกินระยะ', value: 'ได้ 300 ฿', tone: 'emerald' },
      { label: 'โดนกับดักแล้วยังแม่น', value: 'ได้ 2 เท่า', tone: 'gold' },
      { label: 'เกินระยะ', value: 'เสีย 100 ถึง 500 ฿', tone: 'crimson' },
    ],
  },
  'TIMEJINX:CHRONO_SUB3_FAST_FINGER': {
    breadcrumb: ROOM_NAMES[2],
    title: ROOM2_PART_NAMES.CHRONO_SUB3_FAST_FINGER,
    subtitle: 'วางมือถือซะ รอบนี้ข้าจะให้วิ่ง~',
    krampusQuote: 'ใครขาสั้น ข้าขอโทษล่วงหน้านะ~',
    bullets: [
      'อ่านคำถามบนจอก่อน เดี๋ยวข้าเปิดเลขบนเก้าอี้ทั้ง 10 ตัวให้',
      'คิดว่าคำตอบคือเลขไหน ส่งคนไปนั่งตัวนั้น แก๊งละ 1 ตัว\nเก้าอี้หน้าห้องเรียงจากซ้ายไปขวาเหมือนบนจอ',
      'พลาดไม่เกิน 2 ข้ายังจ่ายให้\nพลาดตั้งแต่ 3 ขึ้นไป ข้าริบหน่วยละ 100 ฿ แต่ไม่เกิน 600 ฿',
      `ไม่ส่งใครมานั่ง ก็นับว่าไม่ตอบ\n${NO_ANSWER_RULE}`,
    ],
    bottomStrip: [
      { label: 'ตรงเป๊ะ', value: 'ได้ 1,000 ฿', tone: 'gold' },
      { label: 'พลาดไม่เกิน 2', value: 'ได้ 400 ฿', tone: 'emerald' },
      { label: 'พลาด 3 ขึ้นไป', value: 'เสียหน่วยละ 100 ฿', tone: 'crimson' },
      { label: 'เสียมากสุด', value: 'ข้อละ 600 ฿', tone: 'crimson' },
    ],
  },
  'QUIXORT:MAIN': {
    title: ROOM_NAMES[3],
    subtitle: 'ของเล่นข้าปนกันหมดแล้ว เรียงให้ข้าทีสิ~',
    krampusQuote: 'พลาดเยอะ ระวังโดนสาปนะ~',
    bullets: [
      'แก๊งถือคำตอบ มีเวลาจำแค่ 60 วิ\nใบไหนเป็นตัวป่วน ข้าให้เห็นแค่ตัวเลข ชื่อเดาเอาเอง~',
      'แก๊งเรียง ถามเพื่อนแล้วไปเรียง 12 ช่องหน้าเวที\nข้ามีให้ 600 ฿ ผิดช่องหนึ่งข้าหัก 50 ฿',
      'แก๊งแกล้ง ดับไฟนาฬิกาได้แก๊งละครั้ง ถ้าไม่มีใครดับ ข้าดับเอง~\nแอบเรียงในมือถือแล้วส่งให้ข้าด้วย ถูกครบข้าให้ 400 ฿',
      'ผิดไม่เกิน 2 ช่อง ข้าให้แก๊งถือคำตอบ 300 ฿\nแต่ผิดเกิน 3 ช่อง โดนข้าสาป ห้องสุดท้ายเหลือหัวใจ 2 ดวง!',
      EXTRA_TIME_RULE,
    ],
    bottomStrip: [
      { label: 'แก๊งเรียง', value: 'ไม่ผิดเลย แถม 200 เป็น 800 ฿', tone: 'emerald' },
      { label: 'แก๊งถือคำตอบ', value: 'ผิดไม่เกิน 2 ช่อง ได้ 300 ฿', tone: 'gold' },
      { label: 'แก๊งแกล้ง', value: 'ถูกครบได้ 400 ฿', tone: 'gold' },
      { label: 'ผิดเกิน 3 ช่อง', value: 'แก๊งถือคำตอบโดนสาป', tone: 'crimson' },
      { label: 'แก๊งแกล้งไม่ส่งลำดับ', value: 'เสีย 300, 600, 1,000 ฿', tone: 'crimson' },
    ],
  },
};

const CINEMA_PARTS: Partial<Record<PhaseBriefingKey, 1 | 2 | 3>> = {
  'TIMEJINX:CHRONO_SUB1_CLASSIC': 1,
  'TIMEJINX:CHRONO_SUB2_TRAP': 2,
  'TIMEJINX:CHRONO_SUB3_FAST_FINGER': 3,
};

const DOORS_QUESTION_NUMBERS: Partial<Record<PhaseBriefingKey, 1 | 2 | 3>> = {
  'POLL_MINE:SUB1_SURVIVAL': 1,
  'POLL_MINE:SUB2_SNAKE_DRAFT': 2,
  'POLL_MINE:SUB3_POLARITY': 3,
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

  const doorsQuestion = DOORS_QUESTION_NUMBERS[phaseKey];
  if (doorsQuestion) {
    return (
      <DoorsRulesSlide
        questionNumber={doorsQuestion}
        rules={{ ...spec, bullets: spec.bullets.map((b) => getPollMineRuleText(b, round)) }}
        onStartGame={onStartGame}
      />
    );
  }

  const cinemaPart = CINEMA_PARTS[phaseKey];
  if (cinemaPart) {
    return <CinemaRulesSlide part={cinemaPart} rules={spec} onStartGame={onStartGame} />;
  }

  return <ToyFactoryRulesSlide rules={spec} onStartGame={onStartGame} />;
};
