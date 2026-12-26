import { DARE_GIFT_RULE } from '../logic/dareGifts';
import { ROOM4_MINIGAME } from '../logic/stageNames';
import React from 'react';
import { LastManMinigameId } from '../types/game';
import { GallowsRules, type GallowsRulesText } from './display/GallowsRules';

const MINIGAME_RULE_SPECS: Record<LastManMinigameId, Omit<GallowsRulesText, 'breadcrumb'>> = {
  DEATH_DICE: {
    title: 'ลูกเต๋ามรณะ',
    subtitle: 'ทอยแข่งกับข้า แต้มน้อยกว่าก็เจ็บ~',
    krampusQuote: 'เต๋าลวงตาของข้า เปลี่ยนแต้มได้นะ~',
    bullets: [
      'แก๊งบนลานทอยก่อน แก๊งละลูก\nแก๊งอื่นโหวตได้ว่าจะเข้าข้างข้า หรือช่วยเพื่อน',
      'แล้วข้าทอยทีหลัง 2 ลูก ลูกแรกออก 1 ถึง 3\nลูกที่สองออก 0 ถึง 4 และหน้าเต๋าเปลี่ยนได้ อย่าเพิ่งดีใจ~',
      'แต้มเท่าข้าหรือมากกว่า ก็รอด\nแต่ข้าได้ถึง 8 แต้มเลยนะ ทอยได้ 6 ก็ยังไม่ปลอดภัยหรอก',
    ],
    bottomStrip: [
      { label: 'แต้มเท่าหรือมากกว่า', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'แต้มน้อยกว่า', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หมดเวลาแล้วยังไม่ทอย', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
  POISONED_WINE: {
    title: 'ถ้วยยาพิษ',
    subtitle: 'ไวน์ 4 แก้ว มีบางแก้วที่ไม่ควรดื่ม~',
    krampusQuote: 'ดื่มให้ดีล่ะ~',
    bullets: [
      'แก๊งที่รอดกับวิญญาณ แอบวางยาได้แก๊งละแก้ว\nจะไปซ้ำกับใครไหม ข้าไม่บอกหรอก~',
      'แก๊งบนลานเลือกดื่มแก๊งละแก้ว จะดื่มแก้วเดียวกันก็ได้',
      'โดนยาพิษ เสียหัวใจ 1 ดวง ไม่โดนก็รอดไป',
    ],
    bottomStrip: [
      { label: 'ไม่โดนยาพิษ', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนยาพิษ', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หมดเวลาแล้วยังไม่เลือก', value: 'ข้ารินแก้วยาพิษให้เอง~', tone: 'crimson' },
    ],
  },
  AMIDAKUJI: {
    title: 'บันไดผี 8 เส้น',
    subtitle: 'เลือกเส้นไว้ แล้วไปลุ้นว่าจะไปโผล่ตรงไหน~',
    krampusQuote: 'ข้าจะวิ่งกวนให้ตาลายเลย~',
    bullets: [
      'แก๊งบนลานเลือกเส้นเริ่ม เส้นละแก๊งเดียว\nเปลี่ยนใจได้จนกว่าจะเหลือ 5 วินาที',
      'เจอสะพานต้องข้าม เจอโซ่ไปให้สุดโซ่\nเส้นไขว้ก็ตามไป เจอหลุมโผล่หลุมสีเดียวกัน\nบางหลุมพาย้อนกลับ ต้องวิ่งใหม่~',
      'ข้าลากหลุมย้าย สลับเส้น หรือทุบให้เส้นกับมงกุฎย้ายที่ก็ได้\n20 วินาทีสุดท้าย ข้าจะสลับปลายทางด้วย~',
    ],
    bottomStrip: [
      { label: 'มงกุฎ', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: 'เทียน', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'กะโหลก', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'หมดเวลาแล้วยังไม่เลือก', value: 'ข้าส่งไปหากะโหลก~', tone: 'crimson' },
    ],
  },
  DARE_VOTE: {
    title: 'โหวตประหาร',
    subtitle: 'จะรอดหรือไม่ ให้เพื่อนตัดสิน~',
    krampusQuote: 'เพื่อนรักกันแค่ไหน เดี๋ยวก็รู้~',
    bullets: [
      'แก๊งที่รอดกับวิญญาณ แอบโหวตในมือถือ\nจะ ไว้ชีวิต หรือ ประหาร',
      'ฝั่งไหนเสียงมากกว่า ก็เอาตามนั้น เสียงเท่ากัน ข้าหมุนวงล้อเอง~',
      DARE_GIFT_RULE,
    ],
    bottomStrip: [
      { label: 'ได้ไว้ชีวิต', value: 'ได้ 150 ฿', tone: 'emerald' },
      { label: 'โดนประหาร', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
      { label: 'เสียงเท่ากัน', value: 'หมุนวงล้อ', tone: 'gold' },
    ],
  },
  SPLIT_OR_STEAL: {
    title: 'แบ่ง หรือ แย่ง',
    subtitle: 'มีเงินกองกลาง 300 ฿ จะแบ่งกันดี ๆ หรือจะแย่ง~',
    krampusQuote: 'ใจใครดำกว่ากัน~',
    bullets: [
      'แก๊งบนลานแอบเลือกว่าจะ แบ่ง หรือ แย่ง\nแบ่งกันทุกแก๊ง ก็ได้เงินทุกแก๊ง',
      'แย่งอยู่แก๊งเดียว เอาไปเลย 300 ฿ คนที่แบ่งเสียหัวใจ\nแย่งพร้อมกัน 2 แก๊งขึ้นไป เสียหัวใจกันทุกแก๊งบนลาน',
      'แก๊งที่รอดกับวิญญาณ ทายว่าจะออกมาแบบไหน\nทายถูก ข้าให้ 100 ฿',
    ],
    bottomStrip: [
      { label: 'แบ่งกันหมด', value: '2 แก๊งได้ 150 ฿ มากกว่านั้นได้ 100 ฿', tone: 'emerald' },
      { label: 'แย่งอยู่แก๊งเดียว', value: 'ได้ 300 ฿', tone: 'gold' },
      { label: 'หมดเวลาแล้วยังไม่เลือก', value: 'เสียหัวใจ 1 ดวง', tone: 'crimson' },
    ],
  },
};

export const Game4MinigameRulesSlide: React.FC<{ minigameId: LastManMinigameId }> = ({
  minigameId,
}) => (
  <GallowsRules
    topic={minigameId}
    rules={{
      breadcrumb: ROOM4_MINIGAME,
      ...(MINIGAME_RULE_SPECS[minigameId] || MINIGAME_RULE_SPECS.DEATH_DICE),
    }}
  />
);
