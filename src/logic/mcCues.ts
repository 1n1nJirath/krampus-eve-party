import { getCardHolders, sayElfHelpers } from './cardHolders';
import { getUnconfirmedChairTeams } from './adminFlowLogic';
import {
  ElfGame,
  GameStage,
  KrampusGameState,
  LadderBargain,
  LastManMinigameId,
  RoundConfig,
  TeamId,
} from '../types/game';
import { getActiveTeamIds, TEAM_ORDER } from '../data/initialData';
import { computeFinaleSharedRanking, getDisplayTeamLabel } from './adminFlowLogic';
import {
  describeGuessPay,
  formatChronoRevealAnswer,
  getChronoBrutalEventMeta,
  getChronoShortUnit,
  TRAP_RULES,
} from './chronoLogic';
import {
  ELF_BUDGET,
  ELF_START_PRICE,
  ELVES,
  getElfLeftover,
  getLastElfPrice,
  getNextElfBid,
  getTeamsWithoutElf,
  getUnsoldElves,
  getShownMoney,
} from './elfAuction';
import { ELF_POWERS, getElfGame } from './elfPowers';
import { EXTRA_TIME_PRICE, getExtraTimeRunningTeam } from './extraTime';
import { getGame2SubRoundPhases, resolveCurrentGame2Phase } from './game2Phases';
import {
  getBargainDeciders,
  getDragged,
  getNextBargain,
  hasDecided,
  isBegMet,
} from './ladderBargain';
import { sumDareGifts } from './dareGifts';
import { GREED_TAX_AFTER_ROUND } from './lastManLogic';
import { describeAutoPick } from './autoPick';
import { getCinemaShow, type CinemaTrick } from './cinemaShow';
import { getAnswerShow } from './gallowsShow';
import { getKnocks } from './mansionDoor';
import { START_COINS } from './money';
import { getNoAnswerFine } from './noAnswer';
import { BARE_HEAD_FINE, BRIGHT_REWARD, getOpenCounts, LONE_REWARD } from './openingMoney';
import { DOOR_BET_REWARD, DOOR_CURSE_SECONDS, getCurseTargets } from './doorPranks';
import { isPollMineWaitMode } from './pollMine';
import {
  getStairsClimbers,
  getStairsPranks,
  STAIRS_HAUNT_RULE,
  STAIRS_MYSTERY_RULE,
  STAIRS_PULL_RULE,
  STAIRS_PULL_SECONDS,
  STAIRS_RUN_RULE,
  STAIRS_THRONE_RULE,
  THRONE_FALL_STEP,
  THRONE_KICKERS,
} from './stairsPranks';
import {
  ELF_AUCTION_LABEL,
  FINALE,
  getRoom1Label,
  getRoom4Label,
  ROOM2_PART_NAMES,
  ROOM3,
  ROOM_NAMES,
  STAIRS,
} from './stageNames';
import {
  formatToyFactoryDirection,
  getToyFactoryTimerStage,
  sayToyFactoryDirection,
} from './toyFactoryLogic';

/** The parts of the evening, in order. */
export const MC_STOPS = ['ประมูล', 'ด่าน 1', 'ด่าน 2', 'ด่าน 3', 'ด่าน 4', 'บันได', 'จบ'] as const;

export interface McCue {
  /** Index in MC_STOPS */
  stop: number;
  place: string;
  /** e.g. "ข้อ 2 จาก 3" */
  progress?: string;
  /** What the MC should say or do right now */
  now: string;
  stress: string[];
  /** What the GM's next press brings up */
  next: string;
  /** The gangs still to answer */
  waitingFor?: TeamId[];
  /** Shown only once it is up on the big screen */
  answer?: string;
}

type Step = Pick<McCue, 'now' | 'next'> & Partial<Pick<McCue, 'stress' | 'waitingFor' | 'answer'>>;

const ROOM_OF_STAGE: Array<[GameStage, ElfGame]> = [
  ['POLL_MINE', 1],
  ['TIMEJINX', 2],
  ['QUIXORT', 3],
  ['TRIVIA_MURDER', 4],
];

export const MC_MINIGAMES: Record<LastManMinigameId, { name: string; play: string }> = {
  DEATH_DICE: {
    name: 'ลูกเต๋ามรณะ',
    play: 'แก๊งบนลานทอยเต๋าในมือถือ แก๊งอื่นเลือกว่าจะช่วยเพื่อนหรือเข้าข้างครามปุส',
  },
  POISONED_WINE: {
    name: 'ถ้วยยาพิษ',
    play: 'แก๊งบนลานเลือกดื่มแก๊งละแก้ว แก๊งอื่นแอบวางยาแก๊งละแก้ว',
  },
  AMIDAKUJI: {
    name: 'บันไดผี 8 เส้น',
    play: 'แก๊งบนลานเลือกเส้น เส้นละแก๊งเดียว ใครกดก่อนได้ก่อน เปลี่ยนใจได้จนเหลือ 5 วินาที เจอสะพานต้องข้าม เจอโซ่ไปให้สุดโซ่ เส้นไขว้ก็ตามไป เจอหลุมไปโผล่หลุมสีเดียวกัน บางหลุมพาย้อนกลับ ระหว่างเล่นครามปุสลากหลุม สลับเส้น ทุบให้เส้นกับมงกุฎย้ายที่ และสลับปลายทางตอน 20 วินาทีสุดท้าย',
  },
  SPLIT_OR_STEAL: {
    name: 'แบ่ง หรือ แย่ง',
    play: 'แก๊งบนลานแอบเลือกในมือถือว่าจะแบ่งหรือแย่ง แก๊งอื่นทายผล ทายถูกได้ 100 ฿',
  },
  DARE_VOTE: {
    name: 'โหวตประหาร',
    play: 'แก๊งที่ไม่ได้ลงลานโหวตในมือถือ ว่าจะไว้ชีวิตหรือประหาร แก๊งที่โดนโอนเงินให้แก๊งอื่นได้ ให้เจรจากันเอง',
  },
};

const BUY_TIME = `หมดเวลาแล้วซื้อเพิ่มได้ ${EXTRA_TIME_PRICE} ฿ แก๊งที่กดก่อนได้ไปแก๊งเดียว`;

function gang(state: KrampusGameState, tid: TeamId): string {
  return getDisplayTeamLabel(state.teams[tid]);
}

function gangs(state: KrampusGameState, ids: TeamId[]): string {
  return ids.map((tid) => gang(state, tid)).join(', ');
}

function notAnswered(state: KrampusGameState, ids: TeamId[]): TeamId[] {
  return ids.filter((tid) => !state.submissions?.[tid]);
}

function isClockRunning(round: RoundConfig): boolean {
  return round.status === 'ACTIVE' && round.isTimerRunning !== false;
}

/** Krampus's three announcements on the money page after the auction. */
function getOpeningMoneyStep(state: KrampusGameState): Step {
  const opening = state.elfAuction!.opening!;
  const counts = getOpenCounts(opening);
  const counted = counts
    ? TEAM_ORDER.map((tid) => `${gang(state, tid)} นับได้ ${counts[tid]} คน`)
    : [];
  switch (opening.step) {
    case 'START':
      return {
        now: 'เล่าว่าแต่ละแก๊งมีเงินเท่าไหร่',
        stress: [
          'เงินที่เหลือจากประมูล เข้ากระเป๋าทุกบาท',
          `ข้าให้เงินเริ่มต้นอีกแก๊งละ ${START_COINS.toLocaleString()} ฿`,
        ],
        next: 'ประกาศ 1 ใครใส่สีแดงหรือสีเขียว',
      };
    case 'BRIGHT_CALL':
      return {
        now: 'ใครใส่สีแดงหรือสีเขียว ให้ลุกขึ้นยืน',
        stress: [`ได้คนละ ${BRIGHT_REWARD} ฿ เข้าแก๊ง`, 'ช่วยนับทีละแก๊ง แล้วบอก GM ใหญ่', ...counted],
        next: 'บวกเงินตามจำนวนคน',
      };
    case 'BRIGHT_PAID':
      return { now: 'ดูว่าแก๊งไหนได้เงินเพิ่ม', next: 'ประกาศ 2 ใครไม่ใส่เครื่องหัว' };
    case 'BARE_CALL':
      return {
        now: 'ใครไม่ใส่เครื่องหัว ให้ลุกขึ้นยืน',
        stress: [`โดนหักคนละ ${BARE_HEAD_FINE} ฿`, 'ช่วยนับทีละแก๊ง แล้วบอก GM ใหญ่', ...counted],
        next: 'หักเงินตามจำนวนคน',
      };
    case 'BARE_PAID':
      return { now: 'แซวแก๊งที่โดนหักเยอะสุด', next: 'ประกาศ 3 ลูกค่ายที่มาคนเดียวในภาค' };
    default:
      return {
        now: 'ปรบมือให้ลูกค่ายที่กล้ามาคนเดียวในภาค',
        stress: TEAM_ORDER.flatMap((tid) =>
          (opening.lone[tid] ?? []).map(
            (name) => `${name} จาก ${gang(state, tid)} ได้ ${LONE_REWARD} ฿ เข้าแก๊ง`
          )
        ),
        next: state.isProfileLocked ? 'หน้าคฤหาสน์' : 'ให้เอลฟ์สแกน QR ตั้งชื่อแก๊ง',
      };
  }
}

function getAuctionStep(state: KrampusGameState): Step {
  const auction = state.elfAuction;
  const elf = auction?.current ? ELVES[auction.current].name : 'เอลฟ์';
  switch (auction?.phase) {
    case 'DRAWING':
      return {
        now: 'ลุ้นด้วยกันว่าเอลฟ์ตัวไหนจะได้ขึ้นแท่น',
        stress:
          getTeamsWithoutElf(state).length === 1
            ? [`ตัวสุดท้ายไม่ต้องบิด จ่าย ${getLastElfPrice(auction)} ฿ เท่าตัวที่แพงสุด`]
            : [],
        next:
          getTeamsWithoutElf(state).length === 1
            ? 'ยกเอลฟ์ตัวนี้ให้แก๊งสุดท้าย'
            : 'เปิดให้ตะโกนราคา',
      };
    case 'BIDDING':
      return {
        now: auction.countdownEndsAt
          ? 'นับถอยหลังดัง ๆ ใครจะสู้ต้องรีบแล้ว'
          : auction.leader
          ? `${gang(state, auction.leader)} นำที่ ${auction.price} ฿ ใครจะสู้อีก?`
          : `ชวนบิด${elf} เริ่มที่ ${ELF_START_PRICE} ฿`,
        stress: [
          ...(!auction.leader && auction.current
            ? [`อ่านกลอนใบ้ แต่อย่าเฉลย: ${ELVES[auction.current].verse.join(' / ')}`]
            : []),
          ...(getNextElfBid(auction) <= ELF_BUDGET
            ? [`ราคาต่อไปต้อง ${getNextElfBid(auction)} ฿ ขึ้นไป`]
            : []),
          'ตะโกนชื่อแก๊งกับราคา GM ใหญ่เป็นคนกด',
          'มีคนบิดตอนนับ จะเริ่มนับ 5 ใหม่',
          `บิด ${ELF_BUDGET} ฿ ได้ไปทันที`,
        ],
        next: auction.countdownEndsAt ? 'ปิดประมูลเอง เมื่อนับครบ' : 'นับถอยหลัง 5 วินาที',
      };
    case 'SOLD':
      return {
        now:
          auction.leader
            ? `ปรบมือให้ ${gang(state, auction.leader)} ได้${elf}ไป จ่าย ${auction.price} ฿`
            : 'ปิดประมูล',
        stress: ['ให้เอลฟ์เดินไปหาแก๊งของตัวเอง'],
        next: getUnsoldElves(auction).length ? 'สุ่มเอลฟ์ตัวต่อไป' : 'สรุปว่าใครได้เอลฟ์ตัวไหน',
      };
    case 'DONE':
      if (auction.opening) return getOpeningMoneyStep(state);
      return {
        now: 'สรุปว่าแก๊งไหนได้เอลฟ์ตัวไหน',
        stress: [
          ...TEAM_ORDER.flatMap((tid) => {
            const owned = state.teams[tid].elf;
            return owned
              ? [`${gang(state, tid)} ได้${ELVES[owned].name} เหลือ ${getElfLeftover(state, tid)} ฿`]
              : [];
          }),
          'พลังของเอลฟ์จะเปิดให้ดูทีละด่าน',
        ],
        next: 'สรุปเงินของทุกแก๊ง',
      };
    default:
      return {
        now: 'แนะนำเอลฟ์ทั้ง 4 ตัว',
        stress: [
          `ทุกแก๊งมีเงินประมูล ${ELF_BUDGET} ฿`,
          `เริ่มที่ ${ELF_START_PRICE} ฿ เพิ่มทีละ 10 ฿ จะกระโดดเท่าไหร่ก็ได้`,
          'เงินที่เหลือเก็บไว้เล่นต่อ',
          'ตัวสุดท้ายไม่ต้องบิด แต่จ่ายเท่าตัวที่แพงสุด รอไปก็ไม่ถูกกว่า',
          'กลอนใต้ชื่อเป็นแค่คำใบ้ อย่าเพิ่งบอกพลังจริง',
        ],
        next: 'สุ่มเอลฟ์ตัวแรก',
      };
  }
}

function getLobbyStep(state: KrampusGameState): Step {
  if (state.elfAuction?.phase !== 'DONE') {
    return {
      now: 'ทักทายทุกแก๊ง แล้วชวนเข้าลานประมูล',
      stress: ['ยังไม่มีใครต้องใช้มือถือ', 'ประมูลเอลฟ์ก่อน แล้วค่อยตั้งชื่อแก๊ง'],
      next: 'โชว์เอลฟ์ทั้ง 4 ตัว',
    };
  }
  if (state.isProfileLocked) return { now: 'ชื่อแก๊งครบแล้ว เตรียมเข้าคฤหาสน์', next: 'หน้าคฤหาสน์' };
  return {
    now: 'ให้เอลฟ์สแกน QR ของแก๊งตัวเอง แล้วช่วยกันตั้งชื่อแก๊ง',
    stress: ['ชื่อห้ามซ้ำกับแก๊งอื่น', 'พอล็อกแล้ว เปลี่ยนชื่อไม่ได้'],
    waitingFor: TEAM_ORDER.filter((tid) => !state.teams[tid].isRegistered),
    next: 'ล็อกรายชื่อทั้ง 4 แก๊ง',
  };
}

function getMapStep(state: KrampusGameState): Step {
  if (state.round.introStep === 'MANSION') {
    return {
      now: 'เล่าเรื่อง เด็กดื้อ 4 แก๊งหลงมาเจอคฤหาสน์กลางหิมะ',
      stress: [
        '3 ด่านแรก เก็บเงินให้ได้มากที่สุด',
        'ด่านสุดท้าย ใช้เงินแลกขั้นบันได ใครรวยได้เริ่มสูงกว่า',
        'ให้เอลฟ์ของทุกแก๊งกดเคาะประตูบนมือถือ',
      ],
      waitingFor: TEAM_ORDER.filter((tid) => !getKnocks(state.round, tid)),
      next: 'เปิดประตูคฤหาสน์ ไปดูแผนที่',
    };
  }
  const nextRoom = ROOM_OF_STAGE.find(([stage]) => !state.clearedStages?.includes(stage));
  return nextRoom
    ? { now: `ชวนทุกแก๊งไปที่ ${ROOM_NAMES[nextRoom[1]]}`, next: ROOM_NAMES[nextRoom[1]] }
    : { now: 'เล่นครบทุกด่านแล้ว', next: 'ประกาศผล' };
}

/** What makes the turn that has just begun special. */
function getTurnPranks(state: KrampusGameState): string[] {
  const { doorCurse, doorWhisper } = state.round;
  return [
    ...(doorCurse?.isRunning ? [`ตานี้โดน ${gang(state, doorCurse.by)} สาป มีเวลาแค่ ${DOOR_CURSE_SECONDS} วิ`] : []),
    ...(doorWhisper ? ['อีกแป๊บครามปุสจะกระซิบชื่อประตูบนจอ จริงบ้างหลอกบ้าง ยุให้เชื่อได้เลย'] : []),
  ];
}

/** What the gangs may still do or have won at the door that is open. */
function getDoorAftermath(state: KrampusGameState): string[] {
  const { pollMineLastTurnOutcome: outcome, doorCurse } = state.round;
  if (!outcome) return [];
  const canCurse = getCurseTargets(state.round, outcome.teamId).length > 0;
  return [
    ...(outcome.isDouble ? ['บานนี้เดิมพัน 2 เท่า'] : []),
    ...(doorCurse && !doorCurse.isRunning
      ? [`${gang(state, doorCurse.by)} สาป ${gang(state, doorCurse.target)} ตาหน้าเหลือ ${DOOR_CURSE_SECONDS} วิ`]
      : canCurse
      ? [`พอประตูเปิดแล้ว ถาม ${gang(state, outcome.teamId)} ว่าจะสาปใคร รอกดในมือถือก่อนไปต่อ`]
      : []),
  ];
}

function getDoorsStep(state: KrampusGameState): Step {
  const { round } = state;
  const sub = round.eightDoorsSubRound;
  const order = round.snakeDraftOrder ?? [];
  const turnTeam = order[round.snakeDraftIndex ?? 0];
  const turnName = turnTeam ? gang(state, turnTeam) : 'แก๊งต่อไป';
  const stress =
    sub === 'SUB3_POLARITY'
      ? [
          'เปิดเรียงจากอันดับ 12 ลงมา ห้ามข้าม',
          'เปิดถูกได้ 100 ฿ เปิดผิดเสียไฟ 1 ดวง',
          'เล่นแก๊งละ 2 ตา ครบ 2 รอบก็จบ',
          'ไฟหมดรอบนี้ตกรอบเลย จ่ายเงินแลกไฟไม่ได้',
        ]
      : [
          sub === 'SUB2_SNAKE_DRAFT'
            ? 'หาอันดับ 3 ถึง 7 ที่เหลือเป็นกับดักหมด อันดับ 1 กับ 2 ก็ด้วย'
            : 'หา 5 อันดับแรก',
          'เจอได้ 200 ฿ กับไฟ 1 ดวง',
          'เจอกับดักเสียไฟ 1 ดวง ครบ 7 บานเสียแก๊งละ 200 ฿',
          'ไฟหมดต้องจ่าย 500 ฿ แลกไฟ 2 ดวง',
          'ทั้ง 1.1 และ 1.2 เดิมพัน 2 เท่าได้แก๊งละครั้งเดียว ถูกได้ 400 ฿ พลาดเสียไฟ 2 ดวง',
        ];
  stress.push('ไม่เลือกจนหมดเวลา ครั้งแรกเสีย 300 ฿ ครั้งที่สอง 600 ฿ ครั้งที่สามขึ้นไป 1,000 ฿');
  stress.push(`แก๊งที่รอ ทายในมือถือว่ารอดหรือพลาด ถูกได้ ${DOOR_BET_REWARD} ฿ ผิดไม่เสีย`);
  if (round.pollMineTurnPhase === 'GAME1_SUMMARY') {
    return {
      now: 'สรุปไฟกับเงินของแต่ละแก๊ง',
      next: sub === 'SUB3_POLARITY' ? 'จบด่าน กลับแผนที่' : 'ข้อต่อไป',
    };
  }
  if (round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' || round.doorZoomPaused) {
    return round.pollMinePendingQuestionEnd
      ? { now: 'จบข้อนี้แล้ว ชวนลุ้นอันดับทั้งหมด', next: 'เฉลยอันดับทั้ง 12 บาน' }
      : { now: `พากย์ผลประตูของ ${turnName}`, stress: [...getDoorAftermath(state), ...stress], next: 'คิวแก๊งถัดไป' };
  }
  if (round.status === 'REVEALED') {
    return { now: 'ไล่อ่านอันดับทั้ง 12 บาน', next: 'สรุปไฟกับเงิน' };
  }
  if (round.status === 'ACTIVE' || round.status === 'LOCKED') {
    return {
      now: `ถึงคิว ${turnName} เลือกประตู 1 บาน`,
      stress: isPollMineWaitMode(round)
        ? ['ข้อนี้ยังไม่เปิดผล จนกว่าจะเลือกครบ', ...getTurnPranks(state), ...stress]
        : [...getTurnPranks(state), ...stress],
      next: isPollMineWaitMode(round) ? 'คิวแก๊งถัดไป' : `ผลประตูของ ${turnName}`,
    };
  }
  if (round.questionPreviewOpen) {
    return {
      now: 'อ่านโจทย์ให้ทุกแก๊งฟัง ยังไม่จับเวลา',
      stress: [...(order[0] ? [`${gang(state, order[0])} ได้เปิดก่อน`] : []), ...stress],
      next: 'เริ่มจับเวลาคิวแรก',
    };
  }
  return { now: 'เกริ่นเข้าข้อใหม่ โจทย์ยังไม่ขึ้นจอ', stress, next: 'เปิดโจทย์' };
}

/** Room 2 question number within its part, 1 to 3. */
function getCinemaQuestion(round: RoundConfig): number | null {
  const n = /^tj-(\d+)$/.exec(round.presetId ?? '')?.[1];
  return n ? ((Number(n) - 1) % 3) + 1 : null;
}

function getCinemaNext(round: RoundConfig): string {
  if (getCinemaQuestion(round) !== 3) return 'ข้อต่อไป';
  switch (round.chronoSubRound) {
    case 'CHRONO_SUB3_FAST_FINGER':
      return 'จบด่าน กลับแผนที่';
    case 'CHRONO_SUB2_TRAP':
      return `ช่วงใหม่ ${ROOM2_PART_NAMES.CHRONO_SUB3_FAST_FINGER}`;
    default:
      return `ช่วงใหม่ ${ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}`;
  }
}

/** What the MC should know about the joke before the answer, so as not to spoil it. */
const CINEMA_TEASES: Record<CinemaTrick, string> = {
  slip: 'ฟิล์มจะหยุดที่เลขหลอกก่อน ทำเนียนว่าใช่ แล้วค่อยเลื่อนไปเลขจริง',
  burn: 'จอจะโหลดค้างที่ 99% แล้วหลุด ชวนบ่นเน็ตไปก่อน พอฟิล์มไหม้คำตอบถึงโผล่',
  shadow: 'ครามปุสจะเดินมาบังจอ ขยับออกครั้งแรกเป็นเลขหลอก ครั้งที่สองถึงเป็นของจริง',
  fuse: 'ระเบิดจะด้านก่อน ชวนนับถอยหลังให้เก้อ แล้วครามปุสมาเขี่ยถึงระเบิดออกเป็นคำตอบ',
  advert: 'มีโฆษณาคั่น 2 ตัว ชวนโห่ได้เลย จบแล้วคำตอบถึงขึ้น',
  upside: 'เลขจะเบลอ แล้วกลับหัว ชวนอ่านผิด ๆ ไปก่อน แล้วค่อยพลิกกลับ',
  search: 'ไฟจะหยุดที่เก้าอี้ผิดก่อน ชวนปรบมือไปเลย แล้วไฟจะย้ายไปตัวจริง',
  sink: 'เก้าอี้ผิดร่วงลงหลุมทีละตัว ชวนลุ้นสองตัวสุดท้าย',
  sniff: 'ครามปุสดมหาเก้าอี้ จะหลงดมตัวผิดก่อน แล้ววิ่งกลับไปตัวจริง',
};

function getCinemaStep(state: KrampusGameState): Step {
  const { round } = state;
  const active = getActiveTeamIds(state.teams);
  const sub = round.chronoSubRound ?? 'CHRONO_SUB1_CLASSIC';
  const phase = resolveCurrentGame2Phase(round);
  const isTrap = sub === 'CHRONO_SUB2_TRAP';
  const isChairs = sub === 'CHRONO_SUB3_FAST_FINGER';
  const unit = getChronoShortUnit(round);
  const guess = describeGuessPay(round);
  const pay = isChairs
    ? [
        'ตรงเป๊ะได้ 1,000 ฿',
        `พลาดไม่เกิน 2 ${unit} ได้ 400 ฿`,
        `พลาด 3 ขึ้นไป เสีย${unit}ละ 100 ฿ มากสุด 600 ฿ เงินไม่ติดลบ`,
      ]
    : [
        `ข้อนี้ตรงเป๊ะได้ 600 ฿ ${guess.near}`,
        `${guess.far} ${guess.more} เงินไม่ติดลบ`,
        ...(isTrap ? ['โดนกับดักแล้วยังตรงเป๊ะหรือพลาดแค่ 1 ได้ 2 เท่า'] : []),
        ...(isTrap && round.chronoActiveEvent === 'DOUBLE_BLOOD'
          ? ['โดนกับดักแล้วพลาดเกินระยะ เสีย 2 เท่า มากสุด 1,000 ฿']
          : []),
      ];
  if (phase === 'ANSWERING' || phase === 'QUESTION_PREVIEW' || phase === 'CHOICES_REVEALED') {
    pay.push(
      `${isChairs ? 'ไม่มานั่ง' : 'ไม่ตอบ'} ครั้งแรกเสีย 300 ฿ ครั้งที่สอง 600 ฿ ครั้งที่สามขึ้นไป 1,000 ฿`,
      ...active
        .filter((tid) => state.teams[tid].noAnswers)
        .map((tid) => {
          const fine = getNoAnswerFine(state.teams[tid].noAnswers).toLocaleString();
          return `${gang(state, tid)} เคยเงียบมาแล้ว รอบนี้เสีย ${fine} ฿`;
        })
    );
  }
  const isDrawingEvent = phase === 'EVENT_SPIN' || phase === 'EVENT_REVEAL';
  const event = round.chronoEventRevealedOnDisplay || !isDrawingEvent
    ? getChronoBrutalEventMeta(round.chronoActiveEvent)
    : null;
  const eventRule = event ? [`กติกาพิเศษ ${event.title}: ${event.ruleSummary}`] : [];
  const phases = getGame2SubRoundPhases(round);
  const isEventFirst = phases.indexOf('EVENT_SPIN') < phases.indexOf('TRAP_PLACEMENT');

  switch (phase) {
    case 'WHEEL_SPIN': {
      const order = round.chronoSpinOrder?.length ? round.chronoSpinOrder : active;
      const spinner =
        (round.wheelSpinUnlocked && round.wheelActiveTeamId) ||
        order.find((tid) => round.chronoSpunWedges?.[tid] === undefined);
      if (round.chronoSpinStatus === 'SPINNING') {
        return { now: 'ลุ้นวงล้อด้วยกัน', next: 'แก๊งถัดไปหมุนวงล้อ' };
      }
      return spinner
        ? {
            now: `เรียก ${gang(state, spinner)} มาหมุนวงล้อ`,
            stress: ['ได้หมุนแก๊งละครั้งเดียว', 'กับดักกับโล่ที่ได้ ต้องใช้ให้พอทั้ง 3 ข้อ'],
            next: `วงล้อของ ${gang(state, spinner)}`,
          }
        : { now: 'หมุนครบทุกแก๊งแล้ว', next: 'จับฉลากกติกาพิเศษ' };
    }
    case 'EVENT_SPIN':
      return {
        now: 'ชวนลุ้นฉลากกติกาพิเศษ',
        stress: ['ใช้แค่ข้อนี้ข้อเดียว'],
        next: 'รู้ว่าได้กติกาไหน',
      };
    case 'EVENT_REVEAL':
      return {
        now: event ? `อธิบายกติกาพิเศษ ${event.title}` : 'ลุ้นว่าจะได้กติกาไหน',
        stress: event ? [event.ruleSummary] : [],
        next: isEventFirst ? 'เตรียมปากับดัก' : 'เปิดผลว่าใครปาใส่ใคร',
      };
    case 'PRE_TRAP_WARNING':
      return {
        now: isEventFirst
          ? 'เตือนทุกแก๊งให้ปรึกษากัน กำลังจะได้ปากับดัก'
          : 'บอกว่าข้อสุดท้ายสลับลำดับ ปาก่อน แล้วค่อยจับฉลากกติกาพิเศษ',
        stress: [
          ...(isEventFirst ? [] : ['ปาไปแล้วแก้ไม่ได้ สรุปว่าใครโดนหลังจับฉลาก']),
          'มีเวลา 60 วินาที', 'เลือกว่าจะปาใส่ใคร กับจะยกโล่กี่ใบ', ...TRAP_RULES, ...eventRule],
        next: 'เริ่มจับเวลาปากับดัก',
      };
    case 'TRAP_PLACEMENT':
      return {
        now: 'ให้ทุกแก๊งแอบเลือกในมือถือ จะปาใส่ใคร ยกโล่กี่ใบ',
        stress: ['อย่าพูดว่าแก๊งไหนเลือกเสร็จแล้ว', ...eventRule],
        next: isEventFirst ? 'เปิดผลว่าใครปาใส่ใคร' : 'จับฉลากกติกาพิเศษ',
      };
    case 'KILL_FEED':
      return {
        now: 'พากย์ว่าใครโดนใครปาใส่บ้าง',
        stress: [TRAP_RULES[1], 'โดนกับดักแล้วยังตรงเป๊ะหรือพลาดแค่ 1 ได้ 2 เท่า'],
        next: 'เข้าหน้าคำถาม',
      };
    case 'QUESTION_ONLY':
      return {
        now: 'อ่านโจทย์ให้ทุกแก๊งฟัง เลขเก้าอี้ยังไม่เปิด',
        stress: ['ส่งตัวแทนแก๊งละ 1 คน'],
        next: 'เปิดเลขบนเก้าอี้ทั้ง 10 ตัว',
      };
    case 'CHOICES_REVEALED':
      return {
        now: 'บอกเลขบนเก้าอี้ แล้วให้ตัวแทนเตรียมตัว',
        stress: ['เก้าอี้เรียงซ้ายไปขวาเหมือนบนจอ', 'นั่งได้แก๊งละ 1 ตัว', ...pay],
        next: 'เริ่มจับเวลา วิ่งได้เลย',
      };
    case 'QUESTION_PREVIEW':
      return {
        now: 'อ่านโจทย์ให้ทุกแก๊งฟัง ยังไม่จับเวลา',
        stress: [...eventRule, ...pay],
        next: 'เริ่มจับเวลาตอบ',
      };
    case 'ANSWERING': {
      const isOver = round.status === 'LOCKED';
      return {
        now: isChairs
          ? isOver
            ? 'หมดเวลา ทุกคนนั่งนิ่ง ๆ'
            : 'วิ่งไปนั่งเก้าอี้ที่คิดว่าใช่'
          : isOver
          ? 'หมดเวลา ชวนลุ้นคำตอบ'
          : 'ให้ทุกแก๊งส่งคำตอบในมือถือ',
        stress: isChairs ? pay : [...eventRule, ...pay, BUY_TIME],
        waitingFor: isChairs ? getUnconfirmedChairTeams(state) : notAnswered(state, active),
        next: 'เฉลยคำตอบ',
      };
    }
    case 'REVEAL':
      return {
        now: `${CINEMA_TEASES[getCinemaShow(round)?.trick ?? 'slip']} จากนั้นไล่ดูว่าใครได้ใครเสีย`,
        answer: Number.isFinite(round.targetYear)
          ? formatChronoRevealAnswer(round.targetYear, round)
          : undefined,
        next: getCinemaNext(round),
      };
    default:
      return {
        now: 'เกริ่นเข้าข้อใหม่ โจทย์ยังไม่ขึ้นจอ',
        stress: isChairs ? ['วางมือถือ รอบนี้ใช้เก้าอี้จริงหน้าห้อง'] : pay,
        next: 'เปิดโจทย์',
      };
  }
}

function getFactoryStep(state: KrampusGameState): Step {
  const { round } = state;
  const tf = round.toyFactory;
  const pair = tf?.pairings[tf.roundIndex - 1];
  if (!tf || !pair) return { now: 'เตรียมเข้าโรงงาน', next: 'ประกาศหน้าที่ของแต่ละแก๊ง' };
  const sorting = gang(state, pair.sortingTeamId);
  const holding = gang(state, pair.holdingTeamId);
  const pranksters = getActiveTeamIds(state.teams).filter(
    (tid) => tid !== pair.sortingTeamId && tid !== pair.holdingTeamId
  );
  const box = state.toyFactoryDatasets?.find((d) => d.id === tf.selectedDatasetId);
  const topic = box ? [`หัวข้อ ${box.title}`, sayToyFactoryDirection(formatToyFactoryDirection(box.direction))] : [];
  const helpers = sayElfHelpers(getCardHolders(state, pair.holdingTeamId));
  const help = helpers ? [`${helpers} ลงไปถือการ์ดกับ ${holding} ด้วย`] : [];
  const isWaitingForClock = getToyFactoryTimerStage(round) === 'NOT_STARTED';
  const pay = [
    `${sorting} มี 600 ฿ ผิดช่องละ 50 ฿ ถูกหมดได้ 800 ฿`,
    `${holding} ได้ 300 ฿ ถ้าผิดไม่เกิน 2 ช่อง ผิดเกิน 3 ช่องโดนสาป`,
    'แก๊งแกล้งต้องส่งลำดับในมือถือ ไม่ส่งครั้งแรกเสีย 300 ฿ ครั้งที่สอง 600 ฿ ครั้งที่สามขึ้นไป 1,000 ฿',
  ];
  switch (tf.phase) {
    case 'ROLE_ANNOUNCE':
      return {
        now: `${sorting} เป็นคนเรียง ${holding} ถือคำตอบ`,
        stress: [`${gangs(state, pranksters)} เป็นแก๊งแกล้ง`, ...help, ...pay],
        next: `ให้ ${sorting} เลือกกล่อง`,
      };
    case 'TOPIC_SELECT':
      return {
        now: `ให้ ${sorting} เลือกกล่อง 1 ถึง 6`,
        stress: ['ยังไม่มีใครรู้ว่าในกล่องเป็นเรื่องอะไร'],
        next: 'เปิดกล่อง รู้หัวข้อ',
      };
    case 'TOPIC_REVEAL':
      return {
        now: 'อ่านหัวข้อกับวิธีเรียงให้ทุกแก๊งฟัง',
        stress: [...topic, ...help],
        next: `ให้ ${holding} จำข้อมูล`,
      };
    case 'PREP_10S':
      return {
        now: `${holding} จำข้อมูลในมือถือ 60 วินาที`,
        stress: [
          ...topic,
          'หมดเวลาแล้วข้อมูลหายไปเลย',
          'ใบตัวป่วนเห็นแค่ตัวเลข ต้องเดาชื่อเอง',
          `${sorting} ห้ามแอบดู`,
        ],
        next: isWaitingForClock ? 'เริ่มจับเวลาจำ' : `ให้ ${sorting} เรียง`,
      };
    case 'ACTION':
      return {
        now: `${sorting} ถามเพื่อนแล้วไปเรียง 12 ช่องหน้าเวที`,
        stress: [
          ...topic,
          ...pay,
          `${gangs(state, pranksters)} ดับไฟนาฬิกาได้แก๊งละครั้ง แอบเรียงในมือถือถูกครบได้ 400 ฿`,
          'นาทีสุดท้ายกดดับไฟไม่ได้แล้ว ถ้าไม่มีใครดับ ครามปุสดับเอง',
          'ถ้านาฬิกาดับ อย่าบอกเวลาที่เหลือ',
        ],
        next: isWaitingForClock ? 'เริ่มจับเวลาเรียง' : 'ตรวจคำตอบ',
      };
    case 'REVEAL_JUDGE':
      return {
        now: 'ไล่ตรวจทีละช่อง ให้ทุกคนลุ้นว่าถูกหรือผิด',
        stress: pay,
        next: 'สรุปเงินรอบนี้',
      };
    case 'ROUND_SUMMARY':
      return {
        now: 'สรุปเงินของแต่ละแก๊งในรอบนี้',
        next:
          tf.roundIndex >= tf.pairings.length ? 'จบด่าน กลับแผนที่' : 'รอบต่อไป สลับหน้าที่กัน',
      };
  }
}

/** The MC also hears what the big screen lies about. */
function getBargainStep(state: KrampusGameState, bargain: LadderBargain): Step {
  const { kind, step, fallen, safe, offer, answer, drags, asks, gifts } = bargain;
  const isDone = step === 'DONE';
  const baht = (amount = 0) => `${amount.toLocaleString()} ฿`;
  const next = isDone ? 'เปิดตัวมินิเกม' : 'ผลการต่อรอง';
  const waitingFor = isDone
    ? undefined
    : getBargainDeciders(bargain).filter((tid) => !hasDecided(bargain, tid));

  if (kind === 'BRIBE') {
    const who = gangs(state, fallen);
    return {
      now: isDone
        ? `ประกาศว่า ${who} รับเงิน ${baht(offer)} แล้วลากทุกแก๊งลงลาน`
        : `ครามปุสเสนอ ${who} ${baht(offer)} แลกกับลากทุกแก๊งลงลาน ให้เพื่อนช่วยกันกดดัน`,
      stress: isDone
        ? [
            answer === 'TAKE'
              ? `ความจริง: ${who} รับเงินจริง`
              : `ความจริง: ${who} ไม่ได้รับเงิน แต่ห้ามบอกใคร จอจะพูดว่ารับเสมอ`,
          ]
        : ['ความลับ: รับหรือไม่รับ ทุกแก๊งก็โดนลาก และจอจะบอกว่ารับเสมอ อย่าหลุดปาก'],
      waitingFor,
      next,
    };
  }
  if (kind === 'DRAG') {
    const pairs = fallen.flatMap((tid) => {
      const target = drags?.[tid];
      return target && target !== 'NOBODY' ? [`${gangs(state, [tid])} ลาก ${gangs(state, [target])}`] : [];
    });
    return {
      now: isDone
        ? 'พากย์ว่าใครลากใคร แล้วเรียกทุกคนที่โดนลงลาน'
        : `${gangs(state, fallen)} ต้องลากเพื่อนลงลานแก๊งละ 1 ห้ามซ้ำกัน`,
      stress: isDone ? pairs : [...pairs, 'เลือกแล้วขึ้นจอทันที ถ้าหมดเวลา ครามปุสเลือกให้'],
      waitingFor,
      next,
    };
  }
  const survivor = gangs(state, safe);
  if (isDone) {
    const isSafe = getDragged(bargain).length === 0;
    return {
      now: `เปิดจดหมายทีละแก๊ง แล้วบอกว่า ${survivor} ${isSafe ? 'รอด' : 'โดนลากลงลานด้วย'}`,
      stress: fallen.map(
        (tid) =>
          `${gangs(state, [tid])} ขอ ${baht(asks?.[tid])} ได้รับข้อเสนอ ${baht(gifts?.[tid])}${
            isBegMet(bargain, tid) ? '' : ' ไม่พอ เลยอดเงิน'
          }`
      ),
      next,
    };
  }
  return step === 'CHOOSE'
    ? {
        now: `${gangs(state, fallen)} แอบเขียนขอเงิน ${survivor} ในมือถือ`,
        stress: ['ขอได้ไม่เกินครึ่งของเงินที่มี สูงสุด 1,000 ฿', 'ถ้าขอเกินที่เขาให้ จะไม่ได้เงินเลย'],
        waitingFor,
        next: `${survivor} แบ่งเงิน`,
      }
    : {
        now: `${survivor} เลือกว่าจะให้แก๊งไหนเท่าไหร่ ชวนเพื่อนอ้อนให้สุด`,
        stress: ['ให้ถึงที่ขอทุกแก๊งถึงจะรอด ขาดแก๊งเดียวก็โดนลาก'],
        waitingFor,
        next,
      };
}

function getGallowsStep(state: KrampusGameState): Step {
  const { round } = state;
  const lms = round.lastMan;
  if (!lms) return { now: 'เตรียมเข้าลานประหาร', next: 'เปิดตัวด่านสุดท้าย' };
  const active = getActiveTeamIds(state.teams);
  const living = active.filter((tid) => !lms.teamStates?.[tid]?.isGhost);
  const onFloor = active.filter((tid) => lms.teamStates?.[tid]?.inKillingFloor);
  const afterRound =
    lms.part1Round === GREED_TAX_AFTER_ROUND && lms.phase !== 'PART1_GREED_TAX'
      ? 'ครามปุสเก็บภาษีคนงก'
      : lms.part1Round < 5
      ? `คำถามรอบที่ ${lms.part1Round + 1}`
      : 'ขึ้นบันได 25 ขั้น';
  const pay = ['ตอบถูกได้ 250 ฿ ถูกแก๊งเดียวได้ 500 ฿', 'ตอบผิดหรือไม่ตอบ ต้องลงลานประหาร'];
  // Before its poster is up, the drawn minigame is still a surprise
  const minigame = lms.activeMinigame ? MC_MINIGAMES[lms.activeMinigame] : null;

  switch (lms.phase) {
    case 'PART1_TRIVIA':
      if (round.status === 'IDLE') {
        return {
          now: 'อ่านคำถามให้ทุกแก๊งฟัง ตัวเลือกยังไม่ขึ้น',
          stress: pay,
          next: 'เปิดตัวเลือก แล้วเริ่มจับเวลา',
        };
      }
      return {
        now:
          round.status === 'LOCKED' ? 'หมดเวลา ชวนลุ้นว่าใครจะไม่รอด' : 'ให้ทุกแก๊งส่งคำตอบในมือถือ',
        stress: [...pay, BUY_TIME],
        waitingFor: notAnswered(state, living),
        next: 'เฉลยคำตอบ',
      };
    case 'PART1_TRIVIA_REVEAL': {
      const right = round.choices?.find((c) => c.isCorrect || round.correctChoices?.includes(c.key));
      const show = getAnswerShow(round);
      const tease = show?.fetchMs
        ? 'ชวนลุ้น รอบนี้ข้อถูกโดนเป่าทิ้งด้วย อย่าเพิ่งเฉลย รอไฟดับแล้วค่อยกลับมา'
        : show?.joke === 'undo'
          ? 'ครามปุสดีดข้อถูกทิ้งเป็นข้อแรก ทำเนียนไปก่อน ถ้าโดนโวยว่าหาข้อมูลมาจริงเหรอ อย่าเพิ่งเฉลย เดี๋ยวดีดกลับมาหมด'
          : 'ชวนลุ้น ครามปุสตัดทิ้งแค่ 2 อัน แล้วแกล้งก่อนเฉลย';
      return {
        now: onFloor.length
          ? `${tease} จากนั้นเรียก ${gangs(state, onFloor)} ลงลานประหาร`
          : `${tease} จากนั้นปรบมือ ทุกแก๊งรอด`,
        stress: onFloor.length ? [] : ['ตอบถูกทุกแก๊ง ได้เพิ่มอีกแก๊งละ 100 ฿'],
        answer: right ? `${right.key} ${right.label}` : undefined,
        next: getNextBargain(state)
          ? 'ต่อรองก่อนลงลาน'
          : minigame
            ? 'เปิดตัวมินิเกม'
            : afterRound,
      };
    }
    case 'PART1_BARGAIN':
      return lms.bargain ? getBargainStep(state, lms.bargain) : { now: 'ต่อรองก่อนลงลาน', next: 'เปิดตัวมินิเกม' };
    case 'PART1_MINIGAME_POSTER':
      return {
        now: minigame ? `เปิดตัวมินิเกม ${minigame.name}` : 'เปิดตัวมินิเกม',
        next: 'กติกามินิเกม',
      };
    case 'MINIGAME_RULES':
      return {
        now: minigame ? `อธิบายกติกา ${minigame.name}` : 'อธิบายกติกามินิเกม',
        stress: [
          ...(minigame ? [minigame.play] : []),
          `อยู่บนลานตอนนี้ ${gangs(state, onFloor)}`,
        ],
        next: 'เริ่มเล่นมินิเกม',
      };
    case 'PART1_MINIGAME':
      if (lms.activeMinigame === 'DARE_VOTE' && lms.dareTieBreakerActive) {
        return { now: 'เสียงเท่ากัน ให้วงล้อตัดสิน', next: 'หมุนวงล้อ' };
      }
      return {
        now: minigame?.play ?? 'ให้ทุกแก๊งเล่นในมือถือ',
        stress: [
          `อยู่บนลาน ${gangs(state, onFloor)}`,
          'แพ้เสียหัวใจ 1 ดวง',
          ...sumDareGifts(lms.dareGifts).map(
            (g) => `${gang(state, g.from)} โอนให้ ${gang(state, g.to)} แล้ว ${g.amount.toLocaleString()} ฿`
          ),
        ],
        next: lms.activeMinigame === 'DEATH_DICE' ? 'ครามปุสทอยเต๋า' : 'เฉลยผลมินิเกม',
      };
    case 'PART1_MINIGAME_REVEAL':
      return {
        now: 'พากย์ผลมินิเกม ใครรอด ใครเสียหัวใจ',
        stress: ['หัวใจหมดกลายเป็นวิญญาณ แต่ยังเล่นต่อได้'],
        next:
          lms.activeMinigame === 'AMIDAKUJI' && lms.amidakuji && !lms.amidakuji.showSummary
            ? 'สรุปว่าใครไปโผล่ตรงไหน'
            : afterRound,
      };
    case 'PART1_GREED_TAX':
      return {
        now: 'จบ 5 รอบแล้ว ครามปุสเดินเก็บภาษีคนงกทีละแก๊ง คนรวยสุดโดนท้ายสุด',
        stress: [
          'แก๊งที่มีเกิน 2,000 ฿ เสียครึ่งนึงของส่วนที่เกิน',
          ...(lms.greedTaxReport.length
            ? lms.greedTaxReport.map(
                (r) =>
                  `${gang(state, r.teamId)} เสีย ${r.lost.toLocaleString()} ฿${r.elfHelped ? ' เอลฟ์ออมสินช่วยลดให้ครึ่งนึง' : ''}`
              )
            : ['ไม่มีแก๊งไหนมีเงินเกิน รอดหมด']),
        ],
        next: afterRound,
      };
    default: {
      const cursed = active.filter((tid) => state.teams[tid].toyFactoryCurse);
      return {
        now: 'เปิดตัวด่านสุดท้าย เอาชีวิตให้รอด 5 รอบ',
        stress: [
          'ทุกแก๊งมีหัวใจ 3 ดวง',
          ...(cursed.length ? [`${gangs(state, cursed)} โดนสาปมา เหลือ 2 ดวง`] : []),
          ...pay,
        ],
        next: 'เปิดคำถามรอบที่ 1',
      };
    }
  }
}

function getStairsStep(state: KrampusGameState): Step {
  const { round } = state;
  const lms = round.lastMan!;
  const active = getActiveTeamIds(state.teams);
  const steps = active.map((tid) => `${gang(state, tid)} ขั้น ${lms.teamStates?.[tid]?.step ?? 0}`);
  const pranks = getStairsPranks(lms);
  const seated = pranks.throne;
  const choose = 'ให้ทุกแก๊งเลือกในมือถือว่าข้อหน้าจะเดินหรือวิ่ง และจะแอบยัดเงินไหม';
  switch (lms.phase) {
    case 'PART2_QUESTION':
      if (round.status === 'IDLE') {
        return {
          now: 'อ่านคำถามให้ทุกแก๊งฟัง ตัวเลือกยังไม่ขึ้น',
          stress: ['พอตัวเลือกขึ้น จะจับเวลาทันที'],
          next: 'เปิดตัวเลือก แล้วเริ่มจับเวลา',
        };
      }
      return {
        now:
          round.status === 'LOCKED'
            ? 'หมดเวลา ชวนลุ้นว่าใครได้ขึ้น'
            : 'อ่านทีละข้อ ข้อไหนจริงให้แตะ ข้อไหนไม่จริงปล่อยไว้',
        stress: [
          ...(seated
            ? [`${gang(state, seated)} นั่งบัลลังก์อยู่ แก๊งอื่นถูกหมด ${THRONE_KICKERS} แก๊ง ถีบลงขั้น ${THRONE_FALL_STEP}`]
            : []),
          ...(pranks.runs.length ? [`ข้อนี้ ${gangs(state, pranks.runs)} วิ่ง พลาดข้อเดียวร่วง`] : []),
          'ยุให้วิญญาณหลอกแก๊งที่รอด บังจอมือถือได้ 10 วิ',
          'อาจจริงหมด หรือไม่จริงหมดเลยก็ได้',
          'ตัดสินถูกข้อละ 1 ขั้น ไม่กดตอบถอย 1 ขั้น',
          'ข้อสุดท้ายเป็นของวิญญาณเท่านั้น',
        ],
        waitingFor: notAnswered(state, getStairsClimbers(lms, active)),
        next: 'เฉลย แล้วขยับทุกแก๊ง',
      };
    case 'PART2_REVEAL':
      return {
        now: 'จอเฉลยทีละข้อ แก๊งที่ตอบถูกวิ่งขึ้นพร้อมกัน พากย์ตาม ใครขึ้น ใครโดนสิง ครามปุสไล่ถึงไหน',
        stress: [
          ...(pranks.show?.flip !== undefined ? ['ข้อนี้จอจะเฉลยผิดก่อนแล้วกลับคำ ทำเนียนไว้'] : []),
          ...(pranks.show?.dark !== undefined ? ['ข้อนี้ไฟจะดับตอนวิ่ง ชวนทายว่าใครขึ้นใครตก'] : []),
          ...(pranks.show?.isTired ? ['ครามปุสจะแกล้งหมดแรง ชวนทุกคนดีใจเก้อ'] : []),
          ...(pranks.pullers.length
            ? [`พอวิ่งจบ ${gangs(state, pranks.pullers)} ถูกหมด มีเวลา ${STAIRS_PULL_SECONDS} วิ เลือกดึงขาแก๊งอื่น`]
            : []),
          choose,
          ...steps,
          `ครามปุส ขั้น ${lms.krampusStep}`,
        ],
        next: 'เข้าข้อต่อไป',
      };
    case 'CHAMPION':
      return {
        now: lms.winnerTeamId ? `${gang(state, lms.winnerTeamId)} ครองบัลลังก์แล้ว!` : 'มีผู้ชนะแล้ว!',
        next: 'ประกาศอันดับ',
      };
    case 'PART2_STAIRCASE_PREVIEW':
      return {
        now: 'บอกว่าแต่ละแก๊งเริ่มที่ขั้นไหน',
        stress: [choose, ...steps],
        next: 'คำถามข้อแรก ตัวเลือกยังไม่ขึ้น',
      };
    default:
      return {
        now: 'อธิบายกติกาบันได 25 ขั้น',
        stress: [
          'เงินทุก 1,000 ฿ แลกได้ 1 ขั้น ไม่เกิน 5 ขั้น',
          'ตัดสินถูกข้อละ 1 ขั้น ไม่กดตอบถอย 1 ขั้น',
          'ครามปุสไล่ขึ้นมาทุกข้อ โดนทันกลายเป็นวิญญาณ',
          'วิญญาณเจอแก๊งที่รอดบนขั้นเดียวกัน สิงร่างได้ทันที',
          STAIRS_RUN_RULE,
          STAIRS_PULL_RULE,
          STAIRS_HAUNT_RULE,
          'แอบยัดเงินให้ครามปุสได้ก่อนขึ้นคำถาม จ่ายหนักสุดไม่โดนจับ แต่เสียเงินทุกแก๊ง',
          STAIRS_MYSTERY_RULE,
          STAIRS_THRONE_RULE,
        ],
        next: 'ดูจุดเริ่มของแต่ละแก๊ง',
      };
  }
}

function getFinaleStep(state: KrampusGameState): Step {
  const shown = Math.max(0, Math.min(4, state.round.finaleRevealStep ?? 0));
  if (shown === 0) return { now: 'เกริ่นเข้าประกาศผล', next: 'ประกาศอันดับ 4' };
  const entry = computeFinaleSharedRanking(state)[4 - shown];
  const name = entry ? `${gang(state, entry.team.id)} ${entry.team.name}` : '';
  return shown === 4
    ? { now: `แชมป์คือ ${name}`, next: 'จบงาน ถ่ายรูปรวม' }
    : { now: `อันดับ ${5 - shown} คือ ${name}`, next: `ประกาศอันดับ ${4 - shown}` };
}

function getPlace(state: KrampusGameState): Pick<McCue, 'stop' | 'place' | 'progress'> {
  const { round } = state;
  const lms = round.lastMan;
  if (state.showLeaderboardOverlay && round.gameStage !== 'FINALE') {
    return { stop: Math.min(4, 1 + (state.clearedStages?.length ?? 0)), place: 'สมุดเงินของทุกแก๊ง' };
  }
  switch (round.gameStage) {
    case 'LOBBY':
      return { stop: 0, place: 'หน้าลงชื่อ' };
    case 'WORLD_MAP':
      if (round.introStep === 'AUCTION') return { stop: 0, place: ELF_AUCTION_LABEL };
      return {
        stop: Math.min(4, 1 + (state.clearedStages?.length ?? 0)),
        place: round.introStep === 'MANSION' ? 'หน้าคฤหาสน์' : 'แผนที่ดินแดนครามปุส',
      };
    case 'POLL_MINE': {
      const n =
        round.eightDoorsSubRound === 'SUB3_POLARITY'
          ? 3
          : round.eightDoorsSubRound === 'SUB2_SNAKE_DRAFT'
          ? 2
          : 1;
      return { stop: 1, place: getRoom1Label(n).split(' · ')[0], progress: `ข้อ ${n} จาก 3` };
    }
    case 'TIMEJINX': {
      const sub = round.chronoSubRound ?? 'CHRONO_SUB1_CLASSIC';
      const part = Object.keys(ROOM2_PART_NAMES).indexOf(sub) + 1;
      const n = getCinemaQuestion(round);
      return {
        stop: 2,
        place: ROOM2_PART_NAMES[sub],
        progress: `ช่วง ${part} จาก 3${n ? ` ข้อ ${n} จาก 3` : ''}`,
      };
    }
    case 'QUIXORT':
      return {
        stop: 3,
        place: ROOM3,
        progress: round.toyFactory
          ? `รอบ ${round.toyFactory.roundIndex} จาก ${round.toyFactory.pairings.length}`
          : undefined,
      };
    case 'TRIVIA_MURDER':
      if (lms && isStairs(round)) {
        return { stop: 5, place: STAIRS, progress: `ข้อ ${(lms.part2QuestionIndex ?? 0) + 1}` };
      }
      return {
        stop: 4,
        place: getRoom4Label(1).split(' · ')[0],
        progress: lms ? `รอบ ${lms.part1Round} จาก 5` : undefined,
      };
    case 'FINALE':
      return { stop: 6, place: FINALE };
  }
}

function isStairs(round: RoundConfig): boolean {
  const phase = round.lastMan?.phase ?? '';
  return phase.startsWith('PART2_') || phase === 'CHAMPION';
}

function getStep(state: KrampusGameState): Step {
  const { round } = state;
  if (round.isIntermission) {
    return { now: 'พักเบรก บอกทุกคนว่ากลับมากี่โมง', next: 'เล่นต่อจากเดิม' };
  }
  if (state.showLeaderboardOverlay && round.gameStage !== 'FINALE') {
    const ranked = [...TEAM_ORDER].sort((a, b) => getShownMoney(state, b) - getShownMoney(state, a));
    return {
      now: 'ประกาศเงินของแต่ละแก๊ง',
      stress: ranked.map((tid) => `${gang(state, tid)} มี ${getShownMoney(state, tid).toLocaleString()} ฿`),
      next: 'กลับแผนที่',
    };
  }
  const game = getElfGame(round);
  if (round.elfIntro && game) {
    return {
      now: 'บอกพลังเอลฟ์ของแต่ละแก๊งในด่านนี้',
      stress: TEAM_ORDER.flatMap((tid) => {
        const { elf } = state.teams[tid];
        return elf ? [`${gang(state, tid)} ${ELVES[elf].name}: ${ELF_POWERS[elf][game]}`] : [];
      }).concat('พลังที่ต้องกด มีปุ่มอยู่ในมือถือของแก๊งนั้น กดแล้วเอาคืนไม่ได้'),
      next: round.briefingOpen ? 'กติกาด่านนี้' : 'เริ่มด่าน',
    };
  }
  if (round.briefingOpen) {
    return { now: 'อธิบายกติกา', next: 'ปิดกติกา แล้วเข้าข้อแรก' };
  }
  const buyer = getExtraTimeRunningTeam(round);
  if (buyer && isClockRunning(round)) {
    return {
      now: `${gang(state, buyer)} ซื้อเวลาเพิ่ม 15 วินาที`,
      stress: ['ตอบได้แก๊งนี้แก๊งเดียว'],
      next: 'หมดเวลา แล้วเฉลย',
    };
  }
  switch (round.gameStage) {
    case 'LOBBY':
      return getLobbyStep(state);
    case 'WORLD_MAP':
      return round.introStep === 'AUCTION' ? getAuctionStep(state) : getMapStep(state);
    case 'POLL_MINE':
      return getDoorsStep(state);
    case 'TIMEJINX':
      return getCinemaStep(state);
    case 'QUIXORT':
      return getFactoryStep(state);
    case 'TRIVIA_MURDER':
      return isStairs(round) ? getStairsStep(state) : getGallowsStep(state);
    case 'FINALE':
      return getFinaleStep(state);
  }
}

/** Everything the MC's phone says about this moment, worked out from the synced state alone. */
export function getMcCue(state: KrampusGameState): McCue {
  const cue = { ...getPlace(state), stress: [], ...getStep(state) };
  const { autoPick } = state.round;
  if (!autoPick) return cue;
  const chosen = (Object.entries(autoPick.picks) as Array<[TeamId, string]>).map(([tid, pick]) =>
    describeAutoPick(state.teams, autoPick.kind, tid, pick)
  );
  return { ...cue, waitingFor: undefined, now: 'หมดเวลา ครามปุสเลือกให้', stress: chosen, next: 'เล่นต่อเองเมื่อหน้านี้จบ' };
}
