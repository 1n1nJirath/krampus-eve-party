import React, { useState } from 'react';
import { X } from 'lucide-react';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  CHRONO_BRUTAL_EVENTS,
  getChronoBrutalEventMeta,
  isTeamRichestRank1,
} from '../logic/chronoLogic';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { ChronoBrutalEventId, RoundConfig, Team, TeamId } from '../types/game';
import '../styles/manorElements.css';

interface Game22EventExplainStageProps {
  /** Initial or locked event ID to display. */
  eventId?: ChronoBrutalEventId | null;
  /** When true (pre-spin demo mode), allows switching through all 8 events. */
  interactiveSelector?: boolean;
  /** Live round & teams to render actual affected team mascots on Event Reveal. */
  round?: RoundConfig;
  teams?: Record<TeamId, Team>;
  /** Optional close callback (e.g., closing settled slot machine explanation overlay). */
  onClose?: () => void;
}

interface EventVisualSpec {
  timingLabel: string;
  cleanTitle: string;
  leadText: string;
  penaltyHighlight: string;
  krampusSpeech: string;
}

const EVENT_VISUAL_SPECS: Record<ChronoBrutalEventId, EventVisualSpec> = {
  MIRROR_CURSE: {
    timingLabel: 'ครามปุสจับได้ · มีผลตอนปากับดัก',
    cleanTitle: 'คำสาปสะท้อนกลับ',
    leadText: 'ปาใส่บ้านเดียวกันเกิน 2 ลูก ➔ ',
    penaltyHighlight: 'เด้งกลับมาโดนตัวเอง 1 ลูก ทะลุโล่!',
    krampusSpeech: 'ปาเยอะ ระวังโดนเองนะ~',
  },
  MANDATORY_MAYHEM: {
    timingLabel: 'ครามปุสจับได้ · มีผลตอนปากับดัก',
    cleanTitle: 'กฎบังคับสาด',
    leadText: 'มีระเบิด 3 ลูกขึ้นไปแต่ไม่ยอมปาเลย ➔ ',
    penaltyHighlight: 'โดนหักทันที -300 ฿!',
    krampusSpeech: 'มีของแล้วไม่ปา โดนปรับนะ~',
  },
  HOARDER_TAX: {
    timingLabel: 'ครามปุสจับได้ · มีผลทันที!',
    cleanTitle: 'ภาษีคนตุนของ',
    leadText: 'ทีมที่ถือไอเทมรวมเกิน 8 ชิ้น ➔ ',
    penaltyHighlight: 'ถูกครามปุสริบของทันที 2 ชิ้น!',
    krampusSpeech: 'ตุนของเยอะเกินไปแล้วนะ~',
  },
  SHIELD_SHATTER: {
    timingLabel: 'ครามปุสจับได้ · มีผลตอนปากับดัก',
    cleanTitle: 'โล่เปราะบาง',
    leadText: 'รอบนี้ยกโล่ได้สูงสุด 1 ใบ ถ้าโลภยกเกิน ➔ ',
    penaltyHighlight: 'โล่ที่ยกแตกสลายทั้งหมด!',
    krampusSpeech: 'ยกเกินใบเดียว โล่แตกหมดนะ~',
  },
  RICHEST_TARGET: {
    timingLabel: 'ครามปุสจับได้ · มีผลตอนปากับดัก',
    cleanTitle: 'หมายหัวคนรวย',
    leadText: 'ทีมที่รวยอันดับ 1 (รวมอันดับ 1 ร่วม) ➔ ',
    penaltyHighlight: 'ห้ามยกโล่ป้องกันตัวรอบนี้เด็ดขาด!',
    krampusSpeech: 'คนรวยห้ามหลบหลังโล่นะ~',
  },
  KRAMPUS_REDISTRIBUTION: {
    timingLabel: 'ครามปุสจับได้ · มีผลทันที!',
    cleanTitle: 'ปล้นคนรวยแจกคนจน',
    leadText: 'ถ้าทีมของเยอะสุดห่างจากน้อยสุด ≥ 5 ชิ้น ➔ ',
    penaltyHighlight: 'โอนของ 2 ชิ้นให้ทีมน้อยสุดทันที!',
    krampusSpeech: 'แบ่งๆ กันใช้หน่อยสิ~',
  },
  DOUBLE_BLOOD: {
    timingLabel: 'ครามปุสจับได้ · มีผลตอนทายปี',
    cleanTitle: 'คืนเลือดเดือด',
    leadText: 'ทีมที่โดนระเบิดทะลุโล่แล้วทายพลาด ➔ ',
    penaltyHighlight: 'โดนหักเหรียญเป็น 2 เท่า!',
    krampusSpeech: 'พลาดข้อนี้เจ็บสองเท่านะ~',
  },
  TRAP_SWAP: {
    timingLabel: 'ครามปุสจับได้ · มีผลทันที!',
    cleanTitle: 'สลับกระเป๋ากับดัก',
    leadText: 'ทีมที่ถือระเบิดเยอะสุด กับ น้อยสุด ➔ ',
    penaltyHighlight: 'สลับจำนวนระเบิดกันเดี๋ยวนี้!',
    krampusSpeech: 'สลับกระเป๋ากันเลย~!',
  },
};

/** Image with seamless drop-in override from `/assets/game2/*` falling back to built-in art. */
const DropInImg: React.FC<{
  primarySrc: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ primarySrc, fallbackSrc, alt, className, style }) => {
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={failed ? fallbackSrc : primarySrc}
      onError={() => {
        if (!failed) setFailed(true);
      }}
      alt={alt}
      className={className}
      style={style}
    />
  );
};

const BombToken: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]" aria-hidden="true">
    <path d="M14.5 8.5l3-3M18 4l1.5-1M19.5 6.5H22" stroke="#F6C76A" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="10" cy="14" r="8" fill="#D2383F" stroke="#FFF6EA" strokeWidth="1.6" />
  </svg>
);

const ShieldToken: React.FC<{ size?: number; broken?: boolean }> = ({ size = 34, broken = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]" aria-hidden="true">
    <path
      d="M12 2l8 3.5v6c0 5-3.5 9-8 10.5-4.5-1.5-8-5.5-8-10.5v-6z"
      fill={broken ? '#64748B' : '#3A86C2'}
      stroke="#FFF6EA"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {broken && (
      <path d="M13 4l-3 6 4 3-3 7" stroke="#FF6B6B" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    )}
  </svg>
);

export const Game22EventExplainStage: React.FC<Game22EventExplainStageProps> = ({
  eventId,
  interactiveSelector = false,
  round,
  teams,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<ChronoBrutalEventId>(
    eventId || 'MIRROR_CURSE'
  );
  const activeId: ChronoBrutalEventId = interactiveSelector
    ? selectedId
    : eventId || 'MIRROR_CURSE';

  const meta = getChronoBrutalEventMeta(activeId) || CHRONO_BRUTAL_EVENTS[2];
  const spec = EVENT_VISUAL_SPECS[activeId];

  const renderTrajectoryDiagram = () => {
    switch (activeId) {
      case 'MIRROR_CURSE':
        return (
          <div className="relative w-full max-w-5xl flex items-end justify-between gap-4 px-4 md:px-10">
            {/* Left Team 1 */}
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 text-lg md:text-2xl font-black text-[#FCA5A5] drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
                <span>Team 1 ปา 3 ลูก</span>
              </div>
              <div className="flex items-center gap-1.5">
                <BombToken size={30} />
                <BombToken size={30} />
                <BombToken size={30} />
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team1.png"
                fallbackSrc={MANOR_ASSETS.characters.crimson}
                alt="Team 1"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            {/* Center Dual-Trajectory SVG Arrows */}
            <div className="flex-1 flex flex-col items-center justify-center pb-10 min-w-0">
              <svg viewBox="0 0 460 220" className="w-full max-w-[460px] h-auto overflow-visible">
                <defs>
                  <marker id="arrow-gold" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#F6C76A" />
                  </marker>
                  <marker id="arrow-crimson" markerWidth="11" markerHeight="11" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#FF6B7B" />
                  </marker>
                </defs>
                {/* Top Arc Right: 2 bombs land on Team 2 */}
                <path
                  d="M 24 72 Q 230 14 428 72"
                  fill="none"
                  stroke="#F6C76A"
                  strokeWidth="5"
                  strokeDasharray="10 8"
                  markerEnd="url(#arrow-gold)"
                />
                <text
                  x="230"
                  y="32"
                  textAnchor="middle"
                  fill="#F6C76A"
                  fontSize="22"
                  fontWeight="900"
                  style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
                >
                  Team 2 โดน 2 ลูก
                </text>

                {/* Bottom Crimson Bounce-Back Arc Left: 3rd bomb reflects piercing shield */}
                <path
                  d="M 426 146 Q 230 206 32 146"
                  fill="none"
                  stroke="#FF6B7B"
                  strokeWidth="6"
                  markerEnd="url(#arrow-crimson)"
                  style={{ filter: 'drop-shadow(0 0 10px rgba(255,107,123,0.75))' }}
                />
                <text
                  x="230"
                  y="196"
                  textAnchor="middle"
                  fill="#FF8A95"
                  fontSize="23"
                  fontWeight="900"
                  style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
                >
                  ลูกที่ 3 เด้งกลับ ทะลุโล่!
                </text>
              </svg>
            </div>

            {/* Right Team 2 */}
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 text-lg md:text-2xl font-black text-[#6EE7B7] drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
                <span>Team 2</span>
              </div>
              <div className="flex items-center gap-1.5">
                <BombToken size={30} />
                <BombToken size={30} />
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team2.png"
                fallbackSrc={MANOR_ASSETS.characters.emerald}
                alt="Team 2"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>
          </div>
        );

      case 'MANDATORY_MAYHEM':
        return (
          <div className="relative w-full max-w-4xl flex items-end justify-center gap-8 md:gap-14 px-4">
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2 text-xl md:text-2xl font-black text-[#F6C76A]">
                <BombToken size={32} />
                <span>ถืออยู่ 3+ ลูก</span>
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team1.png"
                fallbackSrc={MANOR_ASSETS.characters.crimson}
                alt="Team 1"
                className="h-48 md:h-60 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            <div className="flex flex-col items-center gap-3 pb-16">
              <div className="relative flex items-center justify-center w-24 h-24 rounded-full border-4 border-[#FF6B7B] bg-[#4A0E17]/70 shadow-[0_0_24px_rgba(255,107,123,0.45)]">
                <span className="text-3xl font-black text-[#FFF6EA]">0 ปา</span>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-24 h-1.5 bg-[#FF6B7B] rotate-45 rounded-full" />
                </div>
              </div>
              <svg viewBox="0 0 180 40" className="w-40 h-9">
                <defs>
                  <marker id="mm-arr" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#FF6B7B" />
                  </marker>
                </defs>
                <line x1="12" y1="20" x2="162" y2="20" stroke="#FF6B7B" strokeWidth="6" markerEnd="url(#mm-arr)" />
              </svg>
            </div>

            <div className="flex flex-col items-center gap-2 pb-16">
              <div
                className="text-5xl md:text-7xl font-black tabular-nums text-[#FF7B89]"
                style={{ textShadow: '0 0 28px rgba(255,107,123,0.75), 0 4px 12px rgba(0,0,0,0.95)' }}
              >
                -300 ฿
              </div>
              <div className="text-lg md:text-2xl font-black text-[#F3E8D2]">
                โดนหักเหรียญทันที!
              </div>
            </div>
          </div>
        );

      case 'HOARDER_TAX':
        return (
          <div className="relative w-full max-w-4xl flex items-end justify-center gap-8 md:gap-12 px-4">
            <div className="flex flex-col items-center gap-2">
              <div className="text-xl md:text-2xl font-black text-[#F6C76A]">
                ไอเทมรวม &gt; 8 ชิ้น
              </div>
              <div className="flex items-center gap-1">
                <BombToken size={28} />
                <BombToken size={28} />
                <ShieldToken size={28} />
                <span className="text-xl font-black text-[#FFF6EA] ml-1">…</span>
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team3.png"
                fallbackSrc={MANOR_ASSETS.characters.aurum}
                alt="Team 3"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            <div className="flex flex-col items-center gap-2 pb-16">
              <span className="text-xl md:text-2xl font-black text-[#FF8A95]">ริบทันที -2 ชิ้น!</span>
              <svg viewBox="0 0 220 44" className="w-48 h-10">
                <defs>
                  <marker id="ht-arr" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#FF6B7B" />
                  </marker>
                </defs>
                <line x1="12" y1="22" x2="202" y2="22" stroke="#FF6B7B" strokeWidth="6" strokeDasharray="10 7" markerEnd="url(#ht-arr)" />
              </svg>
              <span className="text-sm md:text-base font-bold text-[#F3E8D2]/90">
                (ริบระเบิดก่อน ถ้าไม่พอจึงริบโล่)
              </span>
            </div>

            <div className="flex flex-col items-center gap-2 pb-4">
              <div className="flex items-center gap-2">
                <BombToken size={34} />
                <BombToken size={34} />
              </div>
              <div className="text-3xl md:text-4xl font-black text-[#FF7B89]">💸 ครามปุสยึด!</div>
            </div>
          </div>
        );

      case 'SHIELD_SHATTER':
        return (
          <div className="relative w-full max-w-4xl flex items-end justify-center gap-8 md:gap-14 px-4">
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2 text-xl md:text-2xl font-black text-[#7DD3FC]">
                <ShieldToken size={32} />
                <ShieldToken size={32} />
                <span>ยกเกิน 1 ใบ!</span>
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team4.png"
                fallbackSrc={MANOR_ASSETS.characters.frostbite}
                alt="Team 4"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            <div className="flex flex-col items-center gap-2 pb-16">
              <svg viewBox="0 0 180 40" className="w-40 h-9">
                <defs>
                  <marker id="ss-arr" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#FF6B7B" />
                  </marker>
                </defs>
                <line x1="12" y1="20" x2="162" y2="20" stroke="#FF6B7B" strokeWidth="6" markerEnd="url(#ss-arr)" />
              </svg>
              <span className="text-base md:text-lg font-bold text-emerald-300">
                (ยกแค่ 1 ใบ = ปลอดภัย ✓)
              </span>
            </div>

            <div className="flex flex-col items-center gap-2 pb-14">
              <div className="flex items-center gap-2">
                <ShieldToken size={46} broken />
                <ShieldToken size={46} broken />
              </div>
              <div className="text-2xl md:text-4xl font-black text-[#FF7B89]">
                💥 โล่แตกทั้งหมด!
              </div>
            </div>
          </div>
        );

      case 'RICHEST_TARGET':
        return (
          <div className="relative w-full max-w-5xl flex items-end justify-between gap-4 px-4 md:px-10">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="text-2xl md:text-3xl font-black text-[#F6C76A]">👑 อันดับ 1 (Team 1)</div>
              <div className="relative flex items-center justify-center">
                <ShieldToken size={44} />
                <div className="absolute w-14 h-1.5 bg-[#FF6B7B] rotate-45 rounded-full" />
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team1.png"
                fallbackSrc={MANOR_ASSETS.characters.crimson}
                alt="Team 1"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            <div className="flex-1 flex flex-col items-center gap-2 pb-16">
              <div className="text-2xl md:text-4xl font-black text-[#FF8A95]">
                ห้ามยกโล่ป้องกันตัว!
              </div>
              <svg viewBox="0 0 320 46" className="w-64 md:w-80 h-11">
                <defs>
                  <marker id="rt-arr" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#F6C76A" />
                  </marker>
                </defs>
                <line x1="304" y1="23" x2="18" y2="23" stroke="#F6C76A" strokeWidth="6" strokeDasharray="10 7" markerEnd="url(#rt-arr)" />
              </svg>
              <div className="text-base md:text-xl font-bold text-[#F3E8D2]">
                บ้านอื่นเล็งปาใส่ได้เต็มที่!
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <BombToken size={34} />
                <BombToken size={34} />
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team2.png"
                fallbackSrc={MANOR_ASSETS.characters.emerald}
                alt="Team 2"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>
          </div>
        );

      case 'KRAMPUS_REDISTRIBUTION':
        return (
          <div className="relative w-full max-w-5xl flex items-end justify-between gap-4 px-4 md:px-10">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="text-xl md:text-2xl font-black text-[#F6C76A]">ทีมของเยอะสุด</div>
              <DropInImg
                primarySrc="/assets/game2/char-team1.png"
                fallbackSrc={MANOR_ASSETS.characters.crimson}
                alt="Team 1"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            <div className="flex-1 flex flex-col items-center gap-2 pb-16">
              <div className="text-xl md:text-3xl font-black text-[#F6C76A]">
                ห่างกัน ≥ 5 ชิ้น ➔ โอน 2 ชิ้นทันที!
              </div>
              <svg viewBox="0 0 360 54" className="w-full max-w-[360px] h-12">
                <defs>
                  <marker id="kr-arr" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#F6C76A" />
                  </marker>
                </defs>
                <path d="M 16 36 Q 180 4 340 36" fill="none" stroke="#F6C76A" strokeWidth="6" markerEnd="url(#kr-arr)" />
              </svg>
              <div className="flex items-center gap-2">
                <BombToken size={32} />
                <ShieldToken size={32} />
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="text-xl md:text-2xl font-black text-[#6EE7B7]">ทีมของน้อยสุด</div>
              <DropInImg
                primarySrc="/assets/game2/char-team2.png"
                fallbackSrc={MANOR_ASSETS.characters.emerald}
                alt="Team 2"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>
          </div>
        );

      case 'DOUBLE_BLOOD':
        return (
          <div className="relative w-full max-w-4xl flex items-end justify-center gap-8 md:gap-14 px-4">
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2 text-xl md:text-2xl font-black text-[#FF8A95]">
                <BombToken size={32} />
                <span>โดนทะลุโล่ + ทายพลาด ✗</span>
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team1.png"
                fallbackSrc={MANOR_ASSETS.characters.crimson}
                alt="Team 1"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            <div className="flex flex-col items-center pb-16">
              <svg viewBox="0 0 180 40" className="w-40 h-9">
                <defs>
                  <marker id="db-arr" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#FF6B7B" />
                  </marker>
                </defs>
                <line x1="12" y1="20" x2="162" y2="20" stroke="#FF6B7B" strokeWidth="6" markerEnd="url(#db-arr)" />
              </svg>
            </div>

            <div className="flex flex-col items-center gap-2 pb-14">
              <div
                className="text-5xl md:text-7xl font-black text-[#FF6B7B]"
                style={{ textShadow: '0 0 32px rgba(255,80,100,0.85), 0 4px 12px rgba(0,0,0,0.95)' }}
              >
                หัก ×2!
              </div>
              <div className="text-lg md:text-2xl font-black text-[#F3E8D2]">
                เสียเหรียญเพิ่มเป็นสองเท่า
              </div>
            </div>
          </div>
        );

      case 'TRAP_SWAP':
      default:
        return (
          <div className="relative w-full max-w-5xl flex items-end justify-between gap-4 px-4 md:px-10">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="text-xl md:text-2xl font-black text-[#FCA5A5]">ระเบิดเยอะสุด</div>
              <div className="flex items-center gap-1">
                <BombToken size={30} />
                <BombToken size={30} />
                <BombToken size={30} />
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team1.png"
                fallbackSrc={MANOR_ASSETS.characters.crimson}
                alt="Team 1"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>

            <div className="flex-1 flex flex-col items-center gap-2 pb-16">
              <svg viewBox="0 0 380 120" className="w-full max-w-[380px] h-auto">
                <defs>
                  <marker id="ts-arr-r" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#F6C76A" />
                  </marker>
                  <marker id="ts-arr-l" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
                    <path d="M0,1 L9,5 L0,9 Z" fill="#7DD3FC" />
                  </marker>
                </defs>
                <path d="M 24 38 Q 190 4 352 38" fill="none" stroke="#F6C76A" strokeWidth="6" markerEnd="url(#ts-arr-r)" />
                <path d="M 356 82 Q 190 116 28 82" fill="none" stroke="#7DD3FC" strokeWidth="6" markerEnd="url(#ts-arr-l)" />
                <text
                  x="190"
                  y="66"
                  textAnchor="middle"
                  fill="#FFF6EA"
                  fontSize="24"
                  fontWeight="900"
                  style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
                >
                  สลับระเบิดทั้งหมด!
                </text>
              </svg>
            </div>

            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="text-xl md:text-2xl font-black text-[#7DD3FC]">ระเบิดน้อยสุด</div>
              <div className="flex items-center gap-1">
                <BombToken size={30} />
              </div>
              <DropInImg
                primarySrc="/assets/game2/char-team4.png"
                fallbackSrc={MANOR_ASSETS.characters.frostbite}
                alt="Team 4"
                className="h-44 md:h-56 w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)]"
              />
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF8EE]"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      {/* Full-Bleed Snowy Gothic Mansion Backdrop (Supports drop-in /assets/game2/mansion-bg.png) */}
      <DropInImg
        primarySrc="/assets/game2/mansion-bg.png"
        fallbackSrc={MANOR_ASSETS.backgrounds.lobby}
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(14,9,14,0.88) 0%, rgba(18,12,18,0.62) 45%, rgba(12,8,12,0.82) 100%)',
        }}
      />

      {/* Optional Close Button (when opened as Slot Machine settled reveal) */}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="fixed top-4 right-5 z-50 px-4 py-2 rounded-full bg-[#1E1415]/85 hover:bg-[#4A0E17] text-[#F3E8D2] border border-[#C89D54] font-bold text-sm flex items-center gap-1.5 cursor-pointer shadow-lg"
        >
          <X className="w-4 h-4" />
          <span>ปิดหน้าอธิบาย</span>
        </button>
      )}

      {/* TOP-LEFT FLOATING HEADER + TOP-RIGHT FREE-STANDING KRAMPUS */}
      <div className="relative z-20 w-full h-full flex flex-col justify-between px-[4vw] pt-[3.2vh] pb-[3vh]">
        <div className="flex items-start justify-between gap-6">
          {/* Top-Left Floating Header (Zero Boxy Cards) */}
          <div
            className="max-w-[70vw] space-y-2"
            style={{ textShadow: '0 3px 8px rgba(0,0,0,0.95), 0 8px 24px rgba(0,0,0,0.95)' }}
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-gradient-to-br from-[#F6C76A] to-[#9E7027] text-2xl shadow-[0_4px_16px_rgba(200,157,84,0.6)]">
                {meta.icon}
              </span>
              <span className="text-base md:text-xl font-bold tracking-wide text-[#F6C76A]">
                {spec.timingLabel}
              </span>
            </div>

            <h1
              className="font-black text-[#FFF8EE] leading-tight"
              style={{
                fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                fontSize: 'clamp(2.2rem, 4.4vw, 5.2rem)',
              }}
            >
              {spec.cleanTitle}
            </h1>

            <p
              className="font-bold text-[#F3E8D2] leading-snug"
              style={{ fontSize: 'clamp(1.1rem, 1.85vw, 2.35rem)' }}
            >
              <span>{spec.leadText}</span>
              <span className="text-[#FF7B89] font-black">{spec.penaltyHighlight}</span>
            </p>
          </div>

          {/* Top-Right Free-Standing Krampus Cutout (NO Circular Border) + Comic Speech Bubble */}
          <div className="hidden md:flex flex-col items-center shrink-0 pr-2">
            <div
              className="mb-1 font-bold text-[#F6C76A] -rotate-2 whitespace-nowrap"
              style={{
                fontFamily: "'Mali', 'IBM Plex Sans Thai Looped', cursive",
                fontSize: 'clamp(1.05rem, 1.7vw, 2.15rem)',
                textShadow: '0 2px 8px rgba(0,0,0,0.95)',
              }}
            >
              {spec.krampusSpeech}
            </div>
            <DropInImg
              primarySrc={KRAMPUS_SPRITES.dice}
              fallbackSrc={KRAMPUS_SPRITES.cinema}
              alt="ครามปุส"
              className="mn-float w-32 lg:w-40 h-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.88)]"
            />
          </div>
        </div>

        {/* CENTER CHARACTER & TRAJECTORY DIAGRAM */}
        <div className="flex-1 flex flex-col items-center justify-center gap-3 min-h-0">
          {renderTrajectoryDiagram()}

          {/* Live Affected Team Mascots Strip (Shown on Event Reveal when round & teams are available) */}
          {!interactiveSelector && round && teams && (() => {
            const quotas = round.chronoQuotas || {};
            const shields = round.chronoShieldInventory || {};
            const getChar = (tid: TeamId) => {
              const n = teams[tid]?.number ?? Number(tid.replace('team', ''));
              return `/art/char-${((Math.max(1, n) - 1) % 4) + 1}.png`;
            };

            if (activeId === 'TRAP_SWAP') {
              const sorted = [...TEAM_ORDER].sort((a, b) => (quotas[b] ?? 0) - (quotas[a] ?? 0));
              const maxTid = sorted[0];
              const minTid = sorted[sorted.length - 1];
              return (
                <div className="flex items-center justify-center gap-6 pt-1">
                  <div className="flex items-center gap-2">
                    <img src={getChar(maxTid)} alt="" className="h-14 w-auto object-contain" />
                    <span className="text-sm md:text-base font-black text-[#FCA5A5]">
                      {getDisplayTeamLabel(teams[maxTid])} (💣{quotas[maxTid] ?? 0})
                    </span>
                  </div>
                  <span className="text-2xl font-black text-[#F6C76A]">⇄</span>
                  <div className="flex items-center gap-2">
                    <img src={getChar(minTid)} alt="" className="h-14 w-auto object-contain" />
                    <span className="text-sm md:text-base font-black text-[#6EE7B7]">
                      {getDisplayTeamLabel(teams[minTid])} (💣{quotas[minTid] ?? 0})
                    </span>
                  </div>
                </div>
              );
            }

            if (activeId === 'KRAMPUS_REDISTRIBUTION') {
              const totals = TEAM_ORDER.map((tid) => ({
                tid,
                total: (quotas[tid] ?? 0) + (shields[tid] ?? 0),
              })).sort((a, b) => b.total - a.total);
              const rich = totals[0];
              const poor = totals[totals.length - 1];
              return (
                <div className="flex items-center justify-center gap-6 pt-1">
                  <div className="flex items-center gap-2">
                    <img src={getChar(rich.tid)} alt="" className="h-14 w-auto object-contain" />
                    <span className="text-sm md:text-base font-black text-[#FDE68A]">
                      {getDisplayTeamLabel(teams[rich.tid])} ({rich.total} ชิ้น)
                    </span>
                  </div>
                  <span className="text-2xl font-black text-[#F6C76A]">➔ (+2 ชิ้น) ➔</span>
                  <div className="flex items-center gap-2">
                    <img src={getChar(poor.tid)} alt="" className="h-14 w-auto object-contain" />
                    <span className="text-sm md:text-base font-black text-[#6EE7B7]">
                      {getDisplayTeamLabel(teams[poor.tid])} ({poor.total} ชิ้น)
                    </span>
                  </div>
                </div>
              );
            }

            if (activeId === 'RICHEST_TARGET') {
              const richest = TEAM_ORDER.filter((tid) => isTeamRichestRank1(teams, tid));
              return (
                <div className="flex flex-wrap items-center justify-center gap-5 pt-1">
                  {richest.map((tid) => (
                    <div key={tid} className="flex items-center gap-2">
                      <img src={getChar(tid)} alt="" className="h-14 w-auto object-contain" />
                      <span className="text-sm md:text-base font-black text-[#FB7185]">
                        🎯 {getDisplayTeamLabel(teams[tid])} (ห้ามยกโล่!)
                      </span>
                    </div>
                  ))}
                </div>
              );
            }

            return (
              <div className="flex flex-wrap items-center justify-center gap-5 pt-1">
                {TEAM_ORDER.map((tid) => {
                  const badge =
                    activeId === 'BOMB_SALE'
                      ? `💣 ${quotas[tid] ?? 0}`
                      : activeId === 'SHIELD_SHATTER'
                      ? `🛡️ ${shields[tid] ?? 0}`
                      : `${getDisplayTeamLabel(teams[tid])}`;
                  return (
                    <div key={tid} className="flex items-center gap-2">
                      <img src={getChar(tid)} alt="" className="h-12 w-auto object-contain" />
                      <span className="text-xs md:text-sm font-black text-[#F3E8D2]">
                        {getDisplayTeamLabel(teams[tid])} · {badge}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* BOTTOM FOOTER: Event Switcher in Pre-Spin Demo Mode OR Subtle Status Line */}
        {interactiveSelector ? (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {CHRONO_BRUTAL_EVENTS.map((ev) => {
              const isSelected = ev.id === activeId;
              const shortTitle = ev.title.replace(/\s*\([^)]*\)\s*$/, '');
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedId(ev.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs md:text-sm font-black transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#F6C76A] text-[#1A1112] shadow-[0_0_16px_rgba(246,199,106,0.7)] scale-105'
                      : 'bg-[#1A1112]/70 text-[#F3E8D2]/80 hover:text-[#FFF8EE] hover:bg-[#4A0E17]/80'
                  }`}
                >
                  {ev.icon} {shortTitle}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-center text-sm md:text-base font-bold text-[#F6C76A]/85 drop-shadow">
            ห้อง 2.2 · กติกาพิเศษจากสล็อตครามปุส
          </div>
        )}
      </div>
    </div>
  );
};
