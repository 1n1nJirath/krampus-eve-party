import React, { useState } from 'react';
import { X } from 'lucide-react';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { CHRONO_BRUTAL_EVENTS, isTeamRichestRank1 } from '../logic/chronoLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import type { ChronoBrutalEventId, RoundConfig, Team, TeamId } from '../types/game';
import { Bomb, CinemaHost, CinemaHouse, CinemaSeat, FilmScreen, Marquee, Shield } from './display/cinemaArt';

interface Game22EventExplainStageProps {
  eventId?: ChronoBrutalEventId | null;
  /** Before the draw: lets the admin step through all the events. */
  interactiveSelector?: boolean;
  /** With both of these, the teams the event hits are named. */
  round?: RoundConfig;
  teams?: Record<TeamId, Team>;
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
    timingLabel: 'ข้าจับได้ใบนี้ ใช้ตอนปากับดัก',
    cleanTitle: 'คำสาปสะท้อนกลับ',
    leadText: 'ปาใส่แก๊งเดียวกันตั้งแต่ 3 ลูก ',
    penaltyHighlight: 'เด้งกลับมาหาคนปา 1 ลูก โล่ก็กันไม่อยู่!',
    krampusSpeech: 'แค้นมากระวังเข้าตัวนะ~',
  },
  MANDATORY_MAYHEM: {
    timingLabel: 'ข้าจับได้ใบนี้ ใช้ตอนปากับดัก',
    cleanTitle: 'กฎบังคับสาด',
    leadText: 'มีกับดัก 3 ลูกขึ้นไปแล้วไม่ยอมปาเลย ',
    penaltyHighlight: 'ข้าริบ 300 ฿!',
    krampusSpeech: 'จะเก็บไว้ทำไม ปาสิ~',
  },
  HOARDER_TAX: {
    timingLabel: 'ข้าจับได้ใบนี้ โดนเดี๋ยวนี้เลย!',
    cleanTitle: 'ภาษีคนตุนของ',
    leadText: 'แก๊งไหนมีกับดักกับโล่รวมกันเกิน 8 ชิ้น ',
    penaltyHighlight: 'ข้าริบ 2 ชิ้น!',
    krampusSpeech: 'หวงของนักใช่ไหม~',
  },
  SHIELD_SHATTER: {
    timingLabel: 'ข้าจับได้ใบนี้ ใช้ตอนปากับดัก',
    cleanTitle: 'โล่เปราะบาง',
    leadText: 'ข้อนี้ยกโล่ได้ใบเดียว ถ้ายกเกิน ',
    penaltyHighlight: 'โล่แตกหมดทุกใบ!',
    krampusSpeech: 'โลภเมื่อไหร่ แตกเมื่อนั้น~',
  },
  RICHEST_TARGET: {
    timingLabel: 'ข้าจับได้ใบนี้ ใช้ตอนปากับดัก',
    cleanTitle: 'หมายหัวคนรวย',
    leadText: 'แก๊งที่รวยที่สุด ถ้ารวยเท่ากันก็โดนหมด ',
    penaltyHighlight: 'ข้อนี้ห้ามยกโล่!',
    krampusSpeech: 'รวยแล้วต้องใจกล้าสิ~',
  },
  KRAMPUS_REDISTRIBUTION: {
    timingLabel: 'ข้าจับได้ใบนี้ โดนเดี๋ยวนี้เลย!',
    cleanTitle: 'ปล้นคนรวยแจกคนจน',
    leadText: 'ถ้าแก๊งของเยอะสุดมีมากกว่าแก๊งของน้อยสุดตั้งแต่ 5 ชิ้น ',
    penaltyHighlight: 'ต้องแบ่งให้ 2 ชิ้น!',
    krampusSpeech: 'ข้าใจดี แบ่งให้คนจนบ้าง~',
  },
  DOUBLE_BLOOD: {
    timingLabel: 'ข้าจับได้ใบนี้ ใช้ตอนทาย',
    cleanTitle: 'คืนเลือดเดือด',
    leadText: 'โดนกับดักแล้วยังทายพลาดจนเสียเงิน ',
    penaltyHighlight: 'ข้าริบ 2 เท่า!',
    krampusSpeech: 'ข้อนี้พลาดแล้วเจ็บจริงนะ~',
  },
  TRAP_SWAP: {
    timingLabel: 'ข้าจับได้ใบนี้ โดนเดี๋ยวนี้เลย!',
    cleanTitle: 'สลับกระเป๋ากับดัก',
    leadText: 'แก๊งที่มีกับดักเยอะสุดกับน้อยสุด ',
    penaltyHighlight: 'ต้องสลับกับดักกันเดี๋ยวนี้!',
    krampusSpeech: 'อุตส่าห์เก็บมาตั้งนาน~',
  },
};

type Token = 'bomb' | 'shield' | 'broken' | 'banned';

interface SceneSide {
  /** Character shown, 1 to 4 */
  character?: 1 | 2 | 3 | 4;
  caption: string;
  tokens?: Token[];
  /** Large outcome in place of a character */
  isOutcome?: boolean;
  note?: string;
}

interface EventScene {
  from: SceneSide;
  arrows: Array<{ text?: string; isBack?: boolean; isBad?: boolean }>;
  to: SceneSide;
}

const EVENT_SCENES: Record<ChronoBrutalEventId, EventScene> = {
  MIRROR_CURSE: {
    from: { character: 1, caption: 'แก๊ง 1 ปา 3 ลูก', tokens: ['bomb', 'bomb', 'bomb'] },
    arrows: [{ text: 'แก๊ง 2 โดน 2 ลูก' }, { text: 'ลูกที่ 3 เด้งกลับ!', isBack: true, isBad: true }],
    to: { character: 2, caption: 'แก๊ง 2', tokens: ['bomb', 'bomb'] },
  },
  MANDATORY_MAYHEM: {
    from: { character: 1, caption: 'มีตั้ง 3 ลูก', tokens: ['bomb', 'bomb', 'bomb'] },
    arrows: [{ text: 'ไม่ยอมปา', isBad: true }],
    to: { caption: 'เสีย 300 ฿', isOutcome: true, note: 'ไม่ปาเอง ช่วยไม่ได้~' },
  },
  HOARDER_TAX: {
    from: { character: 3, caption: 'มีเกิน 8 ชิ้น', tokens: ['bomb', 'bomb', 'bomb', 'shield', 'shield'] },
    arrows: [{ text: 'ริบ 2 ชิ้น!', isBad: true }],
    to: {
      caption: 'ของข้าแล้ว~',
      tokens: ['bomb', 'bomb'],
      isOutcome: true,
      note: 'กับดักก่อน ไม่พอค่อยเอาโล่',
    },
  },
  SHIELD_SHATTER: {
    from: { character: 4, caption: 'ยก 2 ใบ!', tokens: ['shield', 'shield'] },
    arrows: [{ isBad: true }],
    to: {
      caption: 'แตกหมดเลย!',
      tokens: ['broken', 'broken'],
      isOutcome: true,
      note: 'ยกใบเดียวไม่เป็นไร',
    },
  },
  RICHEST_TARGET: {
    from: { character: 1, caption: 'รวยที่สุด ห้ามยกโล่!', tokens: ['banned'] },
    arrows: [{ text: 'ปาใส่ได้เต็มที่เลย!', isBack: true, isBad: true }],
    to: { character: 2, caption: 'แก๊งอื่น', tokens: ['bomb', 'bomb'] },
  },
  KRAMPUS_REDISTRIBUTION: {
    from: { character: 1, caption: 'แก๊งของเยอะสุด', tokens: ['bomb', 'bomb', 'bomb', 'shield', 'shield'] },
    arrows: [{ text: 'ต้องแบ่ง 2 ชิ้น!' }],
    to: { character: 2, caption: 'แก๊งของน้อยสุด' },
  },
  DOUBLE_BLOOD: {
    from: { character: 1, caption: 'โดนแล้วทายพลาด', tokens: ['bomb'] },
    arrows: [{ isBad: true }],
    to: { caption: 'เสีย 2 เท่า!', isOutcome: true, note: 'ข้อนี้ข้าไม่ปรานีแล้ว~' },
  },
  TRAP_SWAP: {
    from: { character: 1, caption: 'กับดักเยอะสุด', tokens: ['bomb', 'bomb', 'bomb'] },
    arrows: [{ text: 'สลับกันหมดเลย!' }, { isBack: true }],
    to: { character: 4, caption: 'กับดักน้อยสุด', tokens: ['bomb'] },
  },
};

const TokenRow: React.FC<{ tokens?: Token[] }> = ({ tokens }) =>
  tokens ? (
    <div className="cn-tokens">
      {tokens.map((token, i) =>
        token === 'bomb' ? (
          <Bomb key={i} />
        ) : (
          <Shield key={i} isBroken={token === 'broken'} isBanned={token === 'banned'} />
        )
      )}
    </div>
  ) : null;

const Side: React.FC<{ side: SceneSide }> = ({ side }) => (
  <div className={`cn-side ${side.isOutcome ? 'is-outcome' : ''}`}>
    <TokenRow tokens={side.tokens} />
    <strong>{side.caption}</strong>
    {side.note && <span>{side.note}</span>}
    {side.character && <img src={`/art/char-${side.character}.png`} alt="" />}
  </div>
);

/** Teams an event hits right now, with what they are holding. */
function getHitTeams(
  eventId: ChronoBrutalEventId,
  round: RoundConfig,
  teams: Record<TeamId, Team>
): Array<{ tid: TeamId; text: string }> {
  const traps = (tid: TeamId) => round.chronoQuotas?.[tid] ?? 0;
  const shields = (tid: TeamId) => round.chronoShieldInventory?.[tid] ?? 0;
  const ends = (count: (tid: TeamId) => number) => {
    const sorted = [...TEAM_ORDER].sort((a, b) => count(b) - count(a));
    return [sorted[0], sorted[sorted.length - 1]];
  };

  switch (eventId) {
    case 'TRAP_SWAP':
      return ends(traps).map((tid) => ({ tid, text: `มีกับดัก ${traps(tid)} ลูก` }));
    case 'KRAMPUS_REDISTRIBUTION': {
      const total = (tid: TeamId) => traps(tid) + shields(tid);
      return ends(total).map((tid) => ({ tid, text: `มีของ ${total(tid)} ชิ้น` }));
    }
    case 'RICHEST_TARGET':
      return TEAM_ORDER.filter((tid) => isTeamRichestRank1(teams, tid)).map((tid) => ({
        tid,
        text: 'ห้ามยกโล่!',
      }));
    case 'SHIELD_SHATTER':
      return TEAM_ORDER.map((tid) => ({ tid, text: `มีโล่ ${shields(tid)} ใบ` }));
    default:
      return [];
  }
}

/** Explains one special rule of 2.2, as a scene from a silent film. */
export const Game22EventExplainStage: React.FC<Game22EventExplainStageProps> = ({
  eventId,
  interactiveSelector = false,
  round,
  teams,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<ChronoBrutalEventId>(eventId || 'MIRROR_CURSE');
  const activeId = interactiveSelector ? selectedId : eventId || 'MIRROR_CURSE';
  const spec = EVENT_VISUAL_SPECS[activeId];
  const scene = EVENT_SCENES[activeId];
  const hitTeams =
    !interactiveSelector && round && teams ? getHitTeams(activeId, round, teams) : [];

  return (
    <CinemaHouse
      isOver
      className={`cn-event ${hitTeams.length > 0 ? 'has-hits' : interactiveSelector ? '' : 'is-tall'}`}
    >
      <Marquee label={spec.timingLabel}>
        <h1>{spec.cleanTitle}</h1>
      </Marquee>
      {onClose && (
        <button type="button" className="cn-close" onClick={onClose}>
          <X aria-hidden="true" />
          ปิด
        </button>
      )}
      <FilmScreen>
        <p className="cn-lead">
          {spec.leadText}
          <strong>{spec.penaltyHighlight}</strong>
        </p>
        <div className="cn-scene">
          <Side side={scene.from} />
          <div className="cn-arrows">
            {scene.arrows.map((arrow, i) => (
              <div key={i} className={arrow.isBad ? 'is-bad' : undefined}>
                {arrow.text && <span>{arrow.text}</span>}
                <svg viewBox="0 0 200 26" aria-hidden="true">
                  <path
                    d="M4 13h180M170 3l18 10-18 10"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    transform={arrow.isBack ? 'matrix(-1 0 0 1 200 0)' : undefined}
                  />
                </svg>
              </div>
            ))}
          </div>
          <Side side={scene.to} />
        </div>
      </FilmScreen>
      <CinemaHost src={KRAMPUS_SPRITES.dice} speech={spec.krampusSpeech} />

      {interactiveSelector ? (
        <nav className="cn-picker">
          {CHRONO_BRUTAL_EVENTS.map((event) => (
            <button
              key={event.id}
              type="button"
              className={event.id === activeId ? 'is-on' : undefined}
              onClick={() => setSelectedId(event.id)}
            >
              {EVENT_VISUAL_SPECS[event.id].cleanTitle}
            </button>
          ))}
        </nav>
      ) : (
        <div className="cn-hit-teams" data-count={hitTeams.length}>
          {teams &&
            hitTeams.map(({ tid, text }) => (
              <div key={tid}>
                <CinemaSeat plate={`แก๊ง ${teams[tid].number}`}>
                  <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                </CinemaSeat>
                <div className="cn-ticket">
                  <b data-team={teams[tid].number}>{getDisplayTeamLabel(teams[tid])}</b>
                  <strong>{text}</strong>
                </div>
              </div>
            ))}
        </div>
      )}
    </CinemaHouse>
  );
};
