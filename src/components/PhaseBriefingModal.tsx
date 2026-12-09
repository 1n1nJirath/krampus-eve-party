import React, { useState } from 'react';
import { BookOpen, Play, Eye, EyeOff, Sparkles, Coins, AlertTriangle } from 'lucide-react';
import { RoundConfig } from '../types/game';
import { SafeActionButton } from './SafeActionButton';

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

interface PhaseBriefingSpec {
  gameBadge: string;
  title: string;
  subtitle: string;
  artImage: string;
  rules: string[];
  rewards: string;
  penalties: string;
  demoTitle: string;
  demoPrompt: string;
  demoChoices: string[];
  demoAnswer: string;
}

const BRIEFING_DATA: Record<PhaseBriefingKey, PhaseBriefingSpec> = {
  'POLL_MINE:SUB1_SURVIVAL': {
    gameBadge: 'เกมที่ 1 • ด่านย่อยที่ 1/3',
    title: 'ห้อง 1 · โถงประตู 12 บาน (Snake Draft 1)',
    subtitle: 'ทายผลโพลมหาชน 12 ประตู (A–L) — ตามล่าอันดับยอดนิยม #1 – #4',
    artImage: '/assets/art/bg-game1-doors.webp',
    rules: [
      'Host จะเปิดโจทย์ให้ทุกคนอ่านก่อน แล้วจึงกดเริ่มจับเวลา (คิดได้กลุ่มละ 90 วินาที)',
      'ผลัดกันเปิดประตูกลุ่มละ 2 บาน ตามคิว 1 ➔ 2 ➔ 3 ➔ 4 ➔ 4 ➔ 3 ➔ 2 ➔ 1',
      'เมื่อกดเลือกคำตอบแล้ว ระบบจะเด้งถามยืนยัน จากนั้นจอใหญ่จะซูมเปิดประตูเฉลยและหยุดรอ Host กดกลุ่มถัดไป',
    ],
    rewards: 'เป้าหมาย: เปิดประตูให้ตรงกับอันดับยอดนิยม #1–#4 รับทันที +300 ฿ (ต่อบาน)',
    penalties: 'บทลงโทษ: เปิดพลาดโดนหัก -1 ลูกไฟ 🔥 • หากลูกไฟเหลือ 0 ต้องแลก 500 ฿ เพื่อจุดไฟคืนชีพ +2 🔥 • เปิดครบ 2 บานไม่เจอเลยโดนหัก -200 ฿',
    demoTitle: 'ตัวอย่างข้อ Demo: "ของขวัญวันคริสต์มาสที่คนไม่อยากได้ที่สุด?"',
    demoPrompt: 'มีประตู A–L (12 บาน) ให้เลือก — ลองทายดูว่า 4 อันดับแรกที่คนตอบเยอะสุดคือข้อไหน?',
    demoChoices: ['A. คุกกี้กล่องแดง', 'B. แก้วน้ำ/มัก', 'C. ผ้าขนหนู', 'D. ปฏิทินตั้งโต๊ะ'],
    demoAnswer: 'เฉลย Demo: อันดับ #1–#4 คือประตูปลอดภัย เปิดถูกปุ๊บรับ +300 ฿!',
  },
  'POLL_MINE:SUB2_SNAKE_DRAFT': {
    gameBadge: 'เกมที่ 1 • ด่านย่อยที่ 2/3',
    title: 'ห้อง 1 · โถงประตู 12 บาน (Snake Draft 2)',
    subtitle: 'พลิกลำดับงูเลื้อย (4-3-2-1-1-2-3-4) — ตามล่าอันดับกลาง #3 – #6',
    artImage: '/assets/art/bg-game1-doors.webp',
    rules: [
      'รอบนี้ลำดับกลับด้าน! ทีม 4 เริ่มก่อน: 4 ➔ 3 ➔ 2 ➔ 1 ➔ 1 ➔ 2 ➔ 3 ➔ 4 (คิดได้กลุ่มละ 90 วินาที)',
      'ระวัง! อันดับ #1 และ #2 ไม่ใช่คำตอบที่ปลอดภัยในรอบนี้ — เป้าหมายคืออันดับ #3 ถึง #6 เท่านั้น',
      'เมื่อยืนยันคำตอบ จอใหญ่จะซูมเปิดประตูเฉลยทันทีและรอ Host กด "กลุ่มถัดไป" เพื่อเปิดให้ทีมถัดไปตอบ',
    ],
    rewards: 'เป้าหมาย: เปิดถูกประตูอันดับ #3, #4, #5 หรือ #6 รับทันที +300 ฿ (ต่อบาน)',
    penalties: 'บทลงโทษ: เปิดพลาด (รวมถึงเผลอเปิดโดน #1–#2!) โดนหัก -1 🔥 • ลูกไฟหมด 0 ต้องจุดไฟคืนชีพ -500 ฿ ได้ +2 🔥 • ไม่เจอเลย -200 ฿',
    demoTitle: 'ตัวอย่างข้อ Demo: "เมนูยอดฮิตในงานปาร์ตี้คริสต์มาส?"',
    demoPrompt: 'ถ้า #1 คือ "ไก่ย่าง" และ #2 คือ "หมูกระทะ" รอบนี้เปิดเจอ #1–#2 ถือว่าผิด! ต้องเล็ง #3–#6:',
    demoChoices: ['#1 ไก่ย่าง (❌ กับดัก!)', '#3 พิซซ่า (✅ +300 ฿)', '#4 เค้กขอนไม้ (✅ +300 ฿)', '#5 เฟรนช์ฟรายส์ (✅ +300 ฿)'],
    demoAnswer: 'เฉลย Demo: ต้องกะจังหวะเลือก "ยอดนิยมรองลงมา" (#3–#6) อย่าเผลอจิ้มอันดับ #1–#2!',
  },
  'POLL_MINE:SUB3_POLARITY': {
    gameBadge: 'เกมที่ 1 • ด่านย่อยที่ 3/3 (OFFLINE CHAIRS)',
    title: 'Polarity (#1 & #12) • เก้าอี้ดนตรีวัดใจหน้าห้อง',
    subtitle: 'วางมือถือแล้ววิ่งไปนั่งเก้าอี้ 1 (A) ถึง 12 (L) ตามหาอันดับ #1 (มากสุด) หรือ #สุดท้าย (น้อยสุด)!',
    artImage: '/assets/art/bg-game1-doors.webp',
    rules: [
      'รอบออฟไลน์! ไม่ต้องกดบนมือถือ — บนจอใหญ่จะแสดงตัวเลือกเรียงซ้ายไปขวาตรงกับเก้าอี้จริงหน้าห้อง',
      'ตัวแทนแต่ละกลุ่มวิ่งไปนั่งเก้าอี้ที่คิดว่าเป็น "อันดับ #1 (มากที่สุด)" หรือ "อันดับสุดท้าย (น้อยที่สุด)" (1 ทีม ต่อ 1 เก้าอี้)',
      'หมดเวลา Admin จะกดบันทึกเก้าอี้ที่แต่ละกลุ่มนั่ง และเปิดเฉลยเพื่อแจกเหรียญทันที!',
    ],
    rewards: 'เป้าหมาย: นั่งถูกขั้ว 1 อันดับ (#1 หรือ #สุดท้าย) รับ +300 ฿ • เหมาถูกทั้ง 2 ขั้ว รับ +700 ฿!',
    penalties: 'บทลงโทษ: ไม่มีหักลูกไฟ 🔥 ในรอบเก้าอี้ดนตรี — แต่ถ้านั่งผิดเก้าอี้จะได้ 0 ฿',
    demoTitle: 'ตัวอย่างข้อ Demo: "สิ่งที่คนมักทำเป็นอันดับแรกเมื่อตื่นเช้าวันคริสต์มาส?"',
    demoPrompt: 'เก้าอี้ 1 (A) ถึง เก้าอี้ 8 (H) เรียงหน้าห้อง — เล็งเก้าอี้ที่เป็น #1 หรือ #8 แล้ววิ่งไปนั่งเลย!',
    demoChoices: ['เก้าอี้ #1 เปิดดูของขวัญใต้ต้นสน (🌟 มากสุด)', 'เก้าอี้ #8 ออกไปวิ่งมาราธอน 5 โล (💀 น้อยสุด)'],
    demoAnswer: 'เฉลย Demo: ทีมที่นั่งเก้าอี้ตรงกับ #1 หรือ #8 รับรางวัลทันที!',
  },
  'TIMEJINX:CHRONO_SUB1_CLASSIC': {
    gameBadge: 'เกมที่ 2 • ด่านย่อยที่ 1/3',
    title: 'Classic Chrono (กงล้อกาลเวลา • 60 วินาที)',
    subtitle: 'เลื่อน Slider ทายปี ค.ศ. / พ.ศ. อย่างอิสระ (ทีละ 1 ปี) — แสดงผลถูก/ผิดหลังจบข้อ',
    artImage: '/art/winter-forest.png',
    rules: [
      'Host จะเปิดคำถามให้ดูก่อนเริ่มจับเวลา 60 วินาที — เมื่อทุกทีมส่งครบ เวลาจะหยุดอัตโนมัติ!',
      'ทุกทีมเลื่อน Slider บนมือถือเพื่อทายปีของเหตุการณ์ให้ใกล้เคียงที่สุด (Step ทีละ 1 ปี)',
      'คำนวณคะแนนจากความคลาดเคลื่อนเทียบกับปีเฉลย (แสดงเฉพาะถูก/ผิดและเหรียญที่ได้-เสีย ยังไม่โชว์อันดับรวม)',
    ],
    rewards: 'ตรงเป๊ะ +600 ฿ • ห่าง ±1 ปี +300 ฿ • ห่าง ±2 ปี 0 ฿ (รอดตัว)',
    penalties: 'ห่างตั้งแต่ 3 ปีขึ้นไป: โดนหัก -100 ฿ ต่อปีที่ห่าง (หักสูงสุด -1,000 ฿)',
    demoTitle: 'ตัวอย่างข้อ Demo: "ภาพยนตร์ Home Alone ภาคแรกเข้าฉายในปี ค.ศ. ใด?"',
    demoPrompt: 'ลองเล็งปีในช่วง 1985 – 1995 ดูครับ:',
    demoChoices: ['ถ้าตอบ 1990 ➔ ตรงเป๊ะ (+600 ฿)', 'ถ้าตอบ 1989 / 1991 ➔ ±1 ปี (+300 ฿)', 'ถ้าตอบ 1988 / 1992 ➔ ±2 ปี (0 ฿)', 'ถ้าตอบ 1985 ➔ ห่าง 5 ปี (-500 ฿)'],
    demoAnswer: 'เฉลย Demo: ปี ค.ศ. 1990! ยิ่งห่างยิ่งโดนหักหนัก สูงสุด -1,000 ฿ ต่อข้อ!',
  },
  'TIMEJINX:CHRONO_SUB2_TRAP': {
    gameBadge: 'เกมที่ 2 • ด่านย่อยที่ 2/3',
    title: 'Trap Placement (วางกับดักกาลเวลา)',
    subtitle: 'หมุนกงล้อลุ้นกับดัก/โล่ (เห็นเฉพาะทีมตัวเอง) → ปาป่วนคู่แข่ง → ทายปี!',
    artImage: '/art/winter-forest.png',
    rules: [
      'Host หมุนกงล้อ 12 ช่องให้ทีละทีม (ดูความน่าจะเป็นก่อนหมุนได้) — ผลกับดัก/โล่จะส่งตรงเข้ามือถือทีมละ 1 ครั้งแบบส่วนตัว!',
      'ข้อที่ 1–2 สุ่ม Event ก่อนวางกับดัก | ข้อสุดท้ายสุ่ม Event หลังวางกับดัก!',
      'ผลของกับดักสุทธิ: โดน 1 อัน = ปุ่มขยับทีละ ±2 ปี • โดน 2 อัน = ล็อกเลขคู่/คี่ (ขยับทีละ 2) • โดน 3+ อัน = บีบทีละ 10 ปี!',
    ],
    rewards: 'ปกติตรงเป๊ะ +600 ฿ / ±1 ปี +300 ฿ • ติดกับดักแล้วฝ่าได้ (Trap Breaker): x2 (+1,200 ฿ / +600 ฿)!',
    penalties: '±2 ปี 0 ฿ • ห่าง ≥3 ปี หัก -100 ฿/ปี (สูงสุด -1,000 ฿) — การบีบสเต็ป 10 ปีอาจทำคู่แข่งหลุดเป้าได้ง่ายๆ!',
    demoTitle: 'ตัวอย่างข้อ Demo: ผลของกับดัก 3 ระดับ',
    demoPrompt: 'สมมติปีเฉลยคือ ค.ศ. 2004 และทีม A โดนคู่แข่งรุมวางกับดักใส่ 3 อัน:',
    demoChoices: ['สเต็ปของทีม A จะถูกบังคับเลื่อนทีละ 10 ปี (เช่น 1990, 2000, 2010)', 'ถ้าโดน 1 อัน จะขยับได้เฉพาะปุ่ม +/-2 ปี จากจุดเริ่มต้น', 'ถ้าโดน ≥1 อันแล้วยังตอบถูก (±1 ปี) เข้าเงื่อนไข Trap Breaker x2!'],
    demoAnswer: 'เฉลย Demo: จากปกติ +600 ฿ ทีม A ได้เบิ้ลเป็น +1,200 ฿ ทันที! (ถ้าโดนแกล้งแล้วยังแม่น = รวยเละ)',
  },
  'TIMEJINX:CHRONO_SUB3_FAST_FINGER': {
    gameBadge: 'เกมที่ 2 • ด่านย่อยที่ 3/3 (OFFLINE CHAIRS)',
    title: 'Fast Finger Year • เก้าอี้ดนตรีกาลเวลา 10 ตัว',
    subtitle: 'วางมือถือแล้ววิ่งไปแย่งนั่งเก้าอี้ปีหน้าห้อง (เรียงซ้ายไปขวา 10 ตัว)!',
    artImage: '/art/winter-forest.png',
    rules: [
      'รอบออฟไลน์! ไม่ต้องกดเลือกปีบนมือถือ — บนจอใหญ่จะแสดงเก้าอี้ 10 ตัวเรียงจากซ้ายไปขวาตามช่วงปี (หรือแสดงแค่ปีหัว-ท้าย)',
      'เมื่อเปิดโจทย์ ตัวแทนแต่ละทีมต้องรีบวิ่งไปนั่งเก้าอี้ตัวที่ตรงกับปีคำตอบหน้าห้อง (1 เก้าอี้ ต่อ 1 ทีม!)',
      'เมื่อเฉลย เก้าอี้ปีที่ถูกต้องจะสว่างขึ้นบนจอใหญ่ และ Host จะกดแจก/หักเหรียญทันที!',
    ],
    rewards: 'นั่งเก้าอี้ตรงเป๊ะ +1,000 ฿ • นั่งเก้าอี้ห่างไม่เกิน ≤2 ปี รับ +400 ฿!',
    penalties: 'ถ้านั่งเก้าอี้ห่างเกิน 2 ปี อาจโดนหักเหรียญตามระยะห่าง!',
    demoTitle: 'ตัวอย่างข้อ Demo: "เกม Among Us ระเบิดความนิยมทั่วโลกปี ค.ศ. ใด?"',
    demoPrompt: 'เก้าอี้ 10 ตัวหน้าห้อง: [2015] [2016] [2017] [2018] [2019] [2020] [2021] [2022] [2023] [2024]',
    demoChoices: ['ทีม 1 วิ่งไปนั่งเก้าอี้ [2020] ทันก่อนใคร ➔ ตรงเป๊ะ (+1,000 ฿)!', 'ทีม 2 วิ่งไปนั่งเก้าอี้ข้างๆ [2019] หรือ [2021] ➔ ห่าง ≤2 ปี (+400 ฿)'],
    demoAnswer: 'เฉลย Demo: เก้าอี้ปี 2020 (+1,000 ฿) — ถ้าเพื่อนแย่งเก้าอี้ตรงไปแล้ว ให้รีบนั่งเก้าอี้ข้างๆ (±1, ±2)!',
  },
  'QUIXORT:MAIN': {
    gameBadge: 'เกมที่ 3 • ด่านสายพานของเล่นผีสิง',
    title: 'THE TOY FACTORY CHAOS',
    subtitle: '4 บทบาท: 🎯 เลือกหมวด | 🃏 ถือคำตอบ (60 วิ) | 🔀 เรียงลำดับ | 😈 ปั่นป่วน Shuffle!',
    artImage: '/assets/art/bg-game3-toy.webp',
    rules: [
      'แบ่ง 4 บทบาทชัดเจน: 🎯 ทีมเลือกหมวด (กดเลือกหัวข้อ) • 🃏 ทีมถือคำตอบ (จำข้อมูลจริง 60 วินาที) • 🔀 ทีมเรียงลำดับ (วิ่งเรียงหน้าเวที) • 😈 ทีมปั่นป่วน (อีก 2 ทีมที่เหลือ)',
      'มีตัวปริศนา 1 ชิ้น (❓) ที่เห็นเฉพาะชื่อกับ "... หน่วย" (เช่น ... คน) พร้อมคำใบ้ขอบเขต — ต้องกะตำแหน่งให้ถูก!',
      '⚡ กติกา Shuffle: ทีมปั่นป่วนกดปุ่ม "SHUFFLE!" ได้ 1 ครั้งตลอดทั้งเกม (ก่อน 15 วินาทีสุดท้าย) เพื่อหยุดเวลา 30 วิ หรือ 1 นาที (ตามที่ Host ตั้ง) และสุ่มสลับการ์ดในมือทีมถือคำตอบ!',
    ],
    rewards: 'เรียงถูกครบทุกตำแหน่ง (0 ผิดพลาด): ทีมเรียงรับ +800 ฿ (Perfect!) และทีมถือคำตอบรับ +300 ฿!',
    penalties: 'ผิด ≥1 ตำแหน่ง: หักทีมเรียง -100 ฿ ต่อจุดที่ผิด และทีมถือคำตอบติดคำสาป Toy Factory Curse (เริ่มเกม 4 ด้วย 3 ❤️ แทน 4 ❤️)!',
    demoTitle: 'ตัวอย่างข้อ Demo: "เรียงความสูงแลนด์มาร์กไทยจาก เตี้ยสุด ➔ สูงสุด"',
    demoPrompt: 'สมาชิก 4 คนถือป้าย: [อนุสาวรีย์ฯ 49 ม.] [ใบหยก 2 (... ม.)] [เสาชิงช้า 21 ม.] [วัดอรุณ 81 ม.]',
    demoChoices: ['1. เสาชิงช้า (21 ม.)', '2. อนุสาวรีย์ชัยฯ (49 ม.)', '3. พระปรางค์วัดอรุณฯ (81 ม.)', '4. ตึกใบหยก 2 (❓ ... ม. | คำใบ้: 250–310 ม.)'],
    demoAnswer: 'เฉลย Demo: เรียง 1-2-3-4 ถูกครบ 0 ผิดพลาด = ทีมเรียง +800 ฿, ทีมถือ +300 ฿ และรอดคำสาป! (ถ้าโดน Shuffle ทีมถือต้องรีบจำการ์ดที่สลับใหม่)',
  },
  'TRIVIA_MURDER:PART1': {
    gameBadge: 'เกมที่ 4 • ช่วงที่ 1/2',
    title: 'THE LAST MAN STANDING • Black Market & Killing Floor',
    subtitle: 'ตอบคำถามเอาชีวิตรอด — ตอบผิดตกสู่ลานประหาร และช็อปปิ้งตลาดมืด!',
    artImage: '/art/manor-exterior.png',
    rules: [
      'ตอบคำถาม Trivia เอาชีวิตรอด: ตอบผิดถูกส่งลง "ลานประหาร (Killing Floor)" เพื่อเล่นมินิเกมเสี่ยงเสียหัวใจ!',
      'Misery Loves Company: ถ้ามีทีมเดียวที่ตอบผิด สามารถเลือก "ลากเพื่อน" ตกนรกไปด้วยกัน 1 ทีม!',
      'ตลาดมืด (Black Market): ซื้อไอเทมป่วน/ป้องกันแบบ First-Come-First-Served หรือทำ Soul Sacrifice (-1 ❤️ แลก +500 ฿)',
      'คำเตือน: ก่อนเข้าช่วงที่ 2 Krampus จะเก็บ "ภาษีคนงก (Greed Tax)" หัก 50% จากทีมที่ถือเงินเกิน 1,000 ฿!',
    ],
    rewards: 'ตอบถูก +250 ฿ (ถ้ารอดคนเดียว Sole Survivor รับ x2 = +500 ฿!) • เงินที่เหลือแปลงเป็นแต้มต่อบันได (400 ฿ = +1 ขั้น, สูงสุด +3 ขั้น)',
    penalties: 'เสียหัวใจครบ 4 ดวง (หรือ 3 ดวงถ้าติดคำสาปเกม 3) = กลายเป็นวิญญาณ (Ghost) ห้ามซื้อของในตลาดมืด!',
    demoTitle: 'ตัวอย่างข้อ Demo: กลยุทธ์ช่วง Black Market & Greed Tax',
    demoPrompt: 'สมมติก่อนจบช่วงที่ 1 ทีมคุณมีเงิน 1,600 ฿ — ควรทำอย่างไรดี?',
    demoChoices: ['ถ้าเก็บไว้ 1,600 ฿ ➔ โดน Greed Tax หักครึ่ง เหลือ 800 ฿ (ได้แค่ +2 ขั้น)', 'ถ้ารีบซื้อ Jetpack (200 ฿) + Mirror Shield (150 ฿) + Sniper (150 ฿) ➔ เหลือ 1,100 ฿ ➔ โดนภาษีเหลือ 550 ฿ แต่ได้ไอเทมครบมือ!'],
    demoAnswer: 'เฉลย Demo: อย่ากอดเงินสดไว้เกิน 1,000 ฿! รีบใช้ซื้อ Jetpack/ไอเทมในตลาดมืดก่อนโดน Krampus ยึดครึ่งหนึ่ง!',
  },
  'TRIVIA_MURDER:PART2': {
    gameBadge: 'เกมที่ 4 • ช่วงที่ 2/2 (FINAL)',
    title: 'THE 25-STEP ESCAPE (บันไดหนีตาย 25 ขั้น)',
    subtitle: 'วิ่งหนี Krampus ขึ้นสู่ประตูทางออก 25 ขั้น — แม้เป็นผีก็สิงร่างพลิกเกมได้!',
    artImage: '/art/manor-exterior.png',
    rules: [
      'ตั้งต้นตาม Head-start จากเงินที่เหลือ (0 ถึง +3 ขั้น) ส่วนวิญญาณเริ่มที่ขั้น 0',
      'ตอบคำถาม 3 ตัวเลือกบนหน้าจอ: ยิ่งตอบถูกและเร็ว ยิ่งก้าวไกล (+3 / +2 / +1 ขั้น) ถ้าไม่ตอบถอย -1 ขั้น!',
      'Ghost Possession: ถ้าวิญญาณวิ่งตามทันหรือแซงคนเป็นได้ จะสิงร่างสลับสถานะคืนชีพเป็นคนเป็นทันที!',
      'Krampus Pursuit: Krampus ไล่ตาม +1.5 ขั้นทุกข้อ! ถ้าตามคนเป็นทัน = กลายเป็นวิญญาณทันที! (ใช้ Jetpack พุ่ง +3 ขั้นได้)',
    ],
    rewards: 'ทีมที่เป็น "มนุษย์" และไปถึงเส้นชัยขั้นที่ 25 ได้สำเร็จ = ผู้ชนะเลิศแห่ง THE KRAMPUS EVE!',
    penalties: 'วิญญาณไม่สามารถเข้าเส้นชัยที่ขั้น 25 ได้ (ตันที่ 24.5) — ต้องสิงร่างคนเป็นให้ได้ก่อนถึงเส้นชัย!',
    demoTitle: 'ตัวอย่างจังหวะพลิกเกม Demo: Ghost Possession',
    demoPrompt: 'ทีม A (คนเป็น) อยู่ขั้นที่ 12, ทีม B (ผี) อยู่ขั้นที่ 10',
    demoChoices: ['ทีม B ตอบถูกเร็วที่สุด (+3 ขั้น ➔ ขั้น 13) แซงทีม A (ขั้น 12)', 'เกิด Ghost Possession! ทีม B คืนชีพเป็นมนุษย์ทันที ➔ ทีม A กลายเป็นผีแทน!'],
    demoAnswer: 'เฉลย Demo: อย่ายอมแพ้แม้หัวใจหมด! วิญญาณยังพลิกกลับมาชนะได้จนถึงวินาทีสุดท้าย!',
  },
};

export function getPhaseBriefingKey(round: RoundConfig): PhaseBriefingKey | null {
  if (round.gameStage === 'POLL_MINE') {
    if (round.eightDoorsSubRound === 'SUB2_SNAKE_DRAFT') return 'POLL_MINE:SUB2_SNAKE_DRAFT';
    if (round.eightDoorsSubRound === 'SUB3_POLARITY') return 'POLL_MINE:SUB3_POLARITY';
    return 'POLL_MINE:SUB1_SURVIVAL';
  }
  if (round.gameStage === 'TIMEJINX') {
    if (round.chronoSubRound === 'CHRONO_SUB2_TRAP') return 'TIMEJINX:CHRONO_SUB2_TRAP';
    if (round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') return 'TIMEJINX:CHRONO_SUB3_FAST_FINGER';
    return 'TIMEJINX:CHRONO_SUB1_CLASSIC';
  }
  if (round.gameStage === 'QUIXORT') {
    return 'QUIXORT:MAIN';
  }
  if (round.gameStage === 'TRIVIA_MURDER') {
    const p = round.lastMan?.phase;
    if (p === 'PART2_CLUE' || p === 'PART2_QUESTION' || p === 'PART2_REVEAL' || p === 'CHAMPION') {
      return 'TRIVIA_MURDER:PART2';
    }
    return 'TRIVIA_MURDER:PART1';
  }
  return null;
}

import { Game4RulesOverlay } from './Game4RulesOverlay';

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
  const [showDemoAnswer, setShowDemoAnswer] = useState(false);
  const spec = BRIEFING_DATA[phaseKey];

  return (
    <div className="fixed inset-0 z-50 bg-[#120D0D]/95 backdrop-blur-md flex items-center justify-center p-4 md:p-6 overflow-y-auto">
      <div className="max-w-5xl w-full rounded-3xl bg-[#1A1112] border-[3px] border-[#C89D54] shadow-[0_28px_70px_rgba(0,0,0,0.9)] overflow-hidden text-[#F3E8D2] animate-in fade-in zoom-in-95 duration-200">
        {/* Top Dark Gothic Storybook Banner */}
        <div className="relative h-32 md:h-40 overflow-hidden border-b-2 border-[#C89D54]/70">
          <img
            src={spec.artImage}
            alt={spec.title}
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(18,13,13,0.96) 0%, rgba(74,14,23,0.82) 55%, rgba(18,13,13,0.5) 100%)',
            }}
          />
          <div className="absolute inset-0 p-5 md:p-7 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1 rounded-full bg-[#C89D54] text-[#120D0D] font-manor-display text-xs md:text-sm font-black uppercase tracking-wider mb-2 shadow">
              <BookOpen className="w-4 h-4" />
              <span>{spec.gameBadge}</span>
            </div>
            <h2 className="font-manor-display text-2xl md:text-4xl font-black text-[#F3E8D2] leading-tight drop-shadow-[0_3px_0_#120D0D]">
              {spec.title}
            </h2>
            <p className="text-sm md:text-base font-bold text-[#E7BE6A] mt-1">
              {spec.subtitle}
            </p>
          </div>
          <div className="hidden md:flex absolute right-6 bottom-2 items-end gap-2">
            <img src="/assets/art/krampus-host.webp" alt="ครามปุส" className="h-28 object-contain drop-shadow" />
          </div>
        </div>

        {/* Body Content: 3 High-Contrast Aged Parchment Blocks + Interactive Demo */}
        <div className="p-5 md:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: 3 Crystal-Clear Visual Blocks on Solid Aged Parchment (#F3E8D2 / #1E1610) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Block 1: Goal */}
            <div className="rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#C89D54] p-4 shadow-md">
              <h3 className="font-manor-display text-base md:text-lg font-black text-[#4A0E17] flex items-center gap-2 mb-1.5">
                <Coins className="w-5 h-5 text-[#4A0E17] shrink-0" />
                <span>🎯 เป้าหมาย (Goal)</span>
              </h3>
              <p className="text-sm md:text-base font-bold text-[#1E1610] leading-[1.6]">
                {spec.rewards}
              </p>
            </div>

            {/* Block 2: How to Play */}
            <div className="rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#C89D54] p-4 shadow-md">
              <h3 className="font-manor-display text-base md:text-lg font-black text-[#4A0E17] flex items-center gap-2 mb-2.5">
                <Sparkles className="w-5 h-5 text-[#4A0E17] shrink-0" />
                <span>📜 กติกาการเล่น (How to Play)</span>
              </h3>
              <ul className="space-y-2.5 text-sm md:text-base font-bold text-[#1E1610] leading-[1.6]">
                {spec.rules.map((r, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-[#4A0E17] text-[#F3E8D2] border border-[#C89D54] font-manor-score font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Block 3: Penalty */}
            <div className="rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#4A0E17] p-4 shadow-md">
              <h3 className="font-manor-display text-base md:text-lg font-black text-[#7A1422] flex items-center gap-2 mb-1.5">
                <AlertTriangle className="w-5 h-5 text-[#7A1422] shrink-0" />
                <span>💀 บทลงโทษ (Penalty)</span>
              </h3>
              <p className="text-sm md:text-base font-bold text-[#1E1610] leading-[1.6]">
                {spec.penalties}
              </p>
            </div>
          </div>

          {/* Right: Interactive Demo Example on High-Contrast Parchment */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-[3px] border-[#C89D54] p-4 md:p-5 shadow-xl">
            <div>
              <div className="inline-block px-3 py-1 rounded-lg bg-[#4A0E17] text-[#F3E8D2] border border-[#C89D54] font-manor-display text-xs font-black uppercase tracking-wider mb-2.5">
                ตัวอย่างข้อ DEMO สำหรับซ้อมเข้าใจ
              </div>
              <h4 className="font-manor-display text-lg md:text-xl font-black text-[#4A0E17] leading-snug">
                {spec.demoTitle}
              </h4>
              <p className="text-sm md:text-base font-bold text-[#1E1610] mt-2 leading-[1.6]">
                {spec.demoPrompt}
              </p>

              <div className="mt-3.5 space-y-2">
                {spec.demoChoices.map((c, idx) => (
                  <div
                    key={idx}
                    className="px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#C89D54]/70 text-sm md:text-base font-bold text-[#1E1610] leading-[1.5]"
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t-2 border-[#C89D54]/50 space-y-3">
              <button
                onClick={() => setShowDemoAnswer((v) => !v)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#4A0E17] hover:bg-[#661420] border-2 border-[#C89D54] text-[#F3E8D2] font-manor-display font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {showDemoAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span>{showDemoAnswer ? 'ซ่อนเฉลย Demo' : 'กดดูเฉลยตัวอย่าง Demo'}</span>
              </button>

              {showDemoAnswer && (
                <div className="p-3 rounded-xl bg-[#E5B86C] text-[#352D45] font-bold text-xs md:text-sm border-2 border-white animate-in fade-in duration-150">
                  {spec.demoAnswer}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 md:px-7 py-4 bg-[#D8C6B5]/70 border-t-[3px] border-[#352D45] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs md:text-sm font-bold text-[#352D45]">
            💡 อธิบายกติกาและลองข้อ Demo ให้ครบทุกทีม (เวลายังไม่เดินจนกว่า Host จะกดเริ่มเกม)
          </span>
          <SafeActionButton
            type="button"
            onClick={onStartGame}
            loadingText="กำลังเข้าสู่หน้าเตรียมพร้อม..."
            className="px-6 py-3 rounded-2xl bg-[#536B59] hover:bg-[#435848] border-[3px] border-[#352D45] shadow-[0_5px_0_#352D45] active:translate-y-1 active:shadow-none text-[#EFE2D2] font-manor-display text-lg font-bold flex items-center gap-2.5 transition-all"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>ปิดหน้า Demo ➔ เข้าสู่หน้าเตรียมพร้อม</span>
          </SafeActionButton>
        </div>
      </div>
    </div>
  );
};
