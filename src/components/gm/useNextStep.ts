import { getCurseTargets } from '../../logic/doorPranks';
import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { getActiveTeamIds, TEAM_ORDER } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import {
  getNextChronoPreset,
  getNextGame1SubRound,
  getUnconfirmedChairTeams,
} from '../../logic/adminFlowLogic';
import { shouldSpinChronoEventBeforeQuestion } from '../../logic/chronoLogic';
import {
  ELF_DRAW_MS,
  ELVES,
  getLastElfPrice,
  getTeamsWithoutElf,
  getUnsoldElves,
} from '../../logic/elfAuction';
import {
  Game2CanonicalPhase,
  getGame2SubRoundPhases,
  resolveCurrentGame2Phase,
} from '../../logic/game2Phases';
import { getDeathDiceReadiness } from '../../logic/game4';
import { getBargainDeciders, getNextBargain, hasDecided } from '../../logic/ladderBargain';
import { findLoneCampers, getOpenCounts, LONE_CAMPERS } from '../../logic/openingMoney';
import { GREED_TAX_AFTER_ROUND } from '../../logic/lastManLogic';
import { MC_MINIGAMES } from '../../logic/mcCues';
import { getKnocks } from '../../logic/mansionDoor';
import { getStairsClimbers, getStairsPranks, getWaitingPullers } from '../../logic/stairsPranks';
import { getCardHolders } from '../../logic/cardHolders';
import { getSilentPranksters, getToyFactoryTimerStage } from '../../logic/toyFactoryLogic';
import { GameStage } from '../../types/game';
import { useDoorKnock } from '../../utils/useDoorKnock';
import { useCinemaShow } from '../../utils/useCinemaShow';
import { useGallowsShow } from '../../utils/useGallowsShow';
import { useSecondsLeft } from '../../utils/useSecondsLeft';
import { useStairsShow } from '../../utils/useStairsShow';

export interface NextStep {
  label: string;
  run: () => void;
  disabled?: boolean;
  /** Asks for a second press, saying why */
  warning?: string | null;
  /** The parts of this question, in order, and which one is up */
  path: string[];
  at: number;
}

export const ROOMS: Array<{ stage: GameStage; name: string }> = [
  { stage: 'POLL_MINE', name: 'ด่าน 1 โถงสิบสองประตู' },
  { stage: 'TIMEJINX', name: 'ด่าน 2 โรงหนังผีสิง' },
  { stage: 'QUIXORT', name: 'ด่าน 3 โรงงานของเล่น' },
  { stage: 'TRIVIA_MURDER', name: 'ด่าน 4 ลานประหาร' },
];

const CINEMA_PATH: Record<Game2CanonicalPhase, string> = {
  PART_RULES: 'กติกา',
  WHEEL_SPIN: 'หมุนวงล้อ',
  EVENT_SPIN: 'สุ่มเหตุการณ์',
  EVENT_REVEAL: 'บอกเหตุการณ์',
  PRE_TRAP_WARNING: 'เตรียมวาง',
  TRAP_PLACEMENT: 'วางกับดัก',
  KILL_FEED: 'ใครโดนใคร',
  STAGE_BLANK: 'พร้อม',
  QUESTION_ONLY: 'อ่านคำถาม',
  CHOICES_REVEALED: 'เปิดปีบนเก้าอี้',
  QUESTION_PREVIEW: 'อ่านคำถาม',
  ANSWERING: 'ตอบ',
  REVEAL: 'เฉลย',
};

const BARGAIN_STEPS = {
  BRIBE: 'ให้ครามปุสเสนอเงิน',
  DRAG: 'ให้ลากเพื่อน',
  BEG: 'ให้ขอเงินแก๊งที่รอด',
} as const;

/** Opens a room from its first step. */
export function useOpenRoom(): (stage: GameStage) => void {
  const game = useGame();
  return (stage) => {
    game.setShowLeaderboardOverlay(false);
    if (stage === 'POLL_MINE') game.switchEightDoorsSubRound('SUB1_SURVIVAL');
    else if (stage === 'TIMEJINX') game.switchChronoSubRound('CHRONO_SUB1_CLASSIC');
    else if (stage === 'QUIXORT') game.startToyFactoryGame();
    else if (stage === 'TRIVIA_MURDER') game.startLastManStandingGame();
  };
}

/** The 2.2 page the event is drawn on. */
export function useOpenEventPage(): () => void {
  const { updateRoundConfig } = useGame();
  return () =>
    updateRoundConfig({
      chronoSubRound: 'CHRONO_SUB2_TRAP',
      chronoPhase: 'GAME2_2_EVENT',
      chronoActiveEvent: null,
      chronoEventDrawnAt: undefined,
      chronoEventSpinStartedAt: null,
      chronoEventLogs: [],
      status: 'IDLE',
      timerStartedAt: null,
      timerEndAt: null,
    });
}

/** What the GM's one big button does now. `report` gets the money lines after a reveal. */
export function useNextStep(report: (lines: string[]) => void): NextStep {
  const game = useGame();
  const { state, updateRoundConfig, startTimer } = game;
  const { round, teams } = state;
  const openRoom = useOpenRoom();
  const openEventPage = useOpenEventPage();
  const isDoorKnock = useDoorKnock(round);
  const isGallowsShow = useGallowsShow(round);
  const isCinemaShow = useCinemaShow(round);
  const isStairsShow = Boolean(useStairsShow(round, teams)?.isRunning);
  const isElfShuffle = useElfShuffle();

  const active = getActiveTeamIds(teams);
  // The button stops warning when the gangs' time to pull somebody down is over
  useSecondsLeft(getStairsPranks(round.lastMan).pullEndsAt, game.getAuthoritativeNow);
  const isTicking = round.isTimerRunning !== false;
  const gang = (tid: keyof typeof teams) => `แก๊ง ${teams[tid].number}`;
  const reveal = () => {
    const lines = game.revealRound()?.summary;
    if (lines?.length) report(lines);
  };
  const closeRules = { label: 'ปิดกติกา', run: () => updateRoundConfig({ briefingOpen: false }) };

  const inRoom = (): NextStep => {
    switch (round.gameStage) {
      case 'LOBBY':
      case 'WORLD_MAP':
        return beforeRooms();
      case 'POLL_MINE':
        return round.id.startsWith('free-') ? freestyle() : doors();
      case 'TIMEJINX':
        return round.id.startsWith('free-') ? freestyle() : cinema();
      case 'QUIXORT':
        return round.toyFactory ? toys() : freestyle();
      case 'TRIVIA_MURDER':
        if (!round.lastMan) return freestyle();
        return isOnStairs(round.lastMan.phase) ? stairs() : gallows();
      case 'FINALE':
        return finale();
    }
  };

  const getOpeningStep = (): Pick<NextStep, 'label' | 'warning'> => {
    const opening = state.elfAuction?.opening;
    const isUncounted = Object.values(getOpenCounts(opening) ?? {}).every((count) => count === 0);
    const warning = isUncounted ? 'ยังไม่ได้ใส่จำนวนคน กดอีกครั้งถ้าไม่มีเลยสักคน' : null;
    const found = Object.values(findLoneCampers(state)).flat();
    const missing = LONE_CAMPERS.filter((name) => !found.includes(name));
    switch (opening?.step) {
      case undefined:
        return { label: 'สรุปเงินของทุกแก๊ง' };
      case 'START':
        return { label: 'ประกาศ 1 ใครใส่สีแดงหรือสีเขียว' };
      case 'BRIGHT_CALL':
        return { label: 'บวกเงินตามจำนวนคน', warning };
      case 'BRIGHT_PAID':
        return { label: 'ประกาศ 2 ใครไม่ใส่เครื่องหัว' };
      case 'BARE_CALL':
        return { label: 'หักเงินตามจำนวนคน', warning };
      default:
        return {
          label: 'ประกาศ 3 ลูกค่ายที่มาคนเดียวในภาค',
          warning: missing.length
            ? `ไม่เจอชื่อ ${missing.join(' ')} ในแก๊งไหนเลย กดอีกครั้งเพื่อประกาศต่อ`
            : null,
        };
    }
  };

  const beforeRooms = (): NextStep => {
    const path = ['ประมูลเอลฟ์', 'สรุปเงิน', 'ลงชื่อแก๊ง', 'หน้าคฤหาสน์', 'แผนที่'];
    const auction = state.elfAuction;
    const isOver = auction?.phase === 'DONE';
    if (round.gameStage === 'LOBBY') {
      if (!isOver) {
        return { path, at: 0, label: 'เปิดลานประมูลเอลฟ์', run: () => game.runElfAuction('START') };
      }
      if (!state.isProfileLocked) {
        const signed = TEAM_ORDER.filter((tid) => teams[tid].isRegistered).length;
        return {
          path,
          at: 2,
          label: 'ล็อกชื่อแก๊ง',
          run: () => game.setProfileLocked(true),
          warning: signed < 4 ? `ลงชื่อแล้วแค่ ${signed} จาก 4 แก๊ง กดอีกครั้งเพื่อล็อกเลย` : null,
        };
      }
      return { path, at: 2, label: 'ขึ้นหน้าคฤหาสน์', run: game.startMansionGame };
    }
    if (round.introStep === 'AUCTION' && auction) {
      const elf = auction.current ? ELVES[auction.current].name : '';
      const at = 0;
      switch (auction.phase) {
        case 'OVERVIEW':
          return { path, at, label: 'สุ่มเอลฟ์ตัวแรก', run: () => game.runElfAuction('DRAW') };
        case 'DRAWING':
          return {
            path,
            at,
            label: isElfShuffle
              ? 'กำลังสุ่มบนจอ'
              : getTeamsWithoutElf(state).length === 1
              ? `ยก${elf}ให้แก๊งสุดท้าย ${getLastElfPrice(auction)} ฿`
              : `เปิดประมูล${elf}`,
            disabled: isElfShuffle,
            run: () => game.runElfAuction('OPEN'),
          };
        case 'BIDDING':
          return {
            path,
            at,
            label: auction.countdownEndsAt === null ? 'นับถอยหลัง 5 วินาที' : 'กำลังนับ แก๊งอื่นยังบิดได้',
            disabled: auction.countdownEndsAt !== null,
            warning: auction.leader
              ? null
              : 'ยังไม่มีใครบิด เอลฟ์จะเลือกแก๊งเอง กดอีกครั้งเพื่อนับ',
            run: () => game.runElfAuction('COUNTDOWN'),
          };
        case 'SOLD': {
          const left = getUnsoldElves(auction).length;
          return {
            path,
            at,
            label: left ? `สุ่มเอลฟ์ตัวต่อไป เหลือ ${left} ตัว` : 'สรุปว่าใครได้เอลฟ์ตัวไหน',
            run: () => game.runElfAuction(left ? 'DRAW' : 'FINISH'),
          };
        }
        case 'DONE':
          if (auction.opening?.step !== 'LONE') {
            return { path, at: 1, ...getOpeningStep(), run: () => game.runElfAuction('MONEY') };
          }
          return {
            path,
            at: 1,
            label: state.isProfileLocked ? 'ขึ้นหน้าคฤหาสน์' : 'ให้สแกน QR ลงชื่อแก๊ง',
            run: () => game.runElfAuction('LEAVE'),
          };
      }
    }
    if (round.introStep === 'MANSION') {
      const quiet = active.filter((tid) => !getKnocks(round, tid));
      return {
        path,
        at: 3,
        label: 'เปิดประตูคฤหาสน์ ไปแผนที่',
        run: game.openMansionHall,
        warning: quiet.length
          ? `${quiet.map(gang).join(' ')} ยังไม่เคาะประตู กดอีกครั้งเพื่อเปิดเลย`
          : null,
      };
    }
    const room = ROOMS.find((r) => !state.clearedStages?.includes(r.stage));
    if (!room) return { path, at: 4, label: 'ไปหน้าประกาศผล', run: openFinale };
    return { path, at: 4, label: `เข้า${room.name}`, run: () => openRoom(room.stage) };
  };

  const doors = (): NextStep => {
    const loser = round.pollMineLastTurnOutcome?.teamId;
    const isCurseOpen = loser !== undefined && getCurseTargets(round, loser).length > 0;
    const path = ['พร้อม', 'อ่านคำถาม', 'ผลัดกันเปิด', 'เฉลยอันดับ', 'สรุปเงิน'];
    if (round.briefingOpen) return { path, at: 0, ...closeRules };
    if (round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' || round.doorZoomPaused) {
      return {
        path,
        at: 2,
        label: round.pollMinePendingQuestionEnd ? 'เฉลยอันดับทั้งหมด' : 'ให้แก๊งถัดไปเลือก',
        run: game.advanceGame1SnakeTurn,
        warning: isDoorKnock
          ? 'ประตูบนจอยังไม่เปิด กดอีกครั้งเพื่อข้าม'
          : isCurseOpen
          ? 'แก๊งที่พลาดยังเลือกอยู่ว่าจะสาปใคร กดอีกครั้งเพื่อข้าม'
          : null,
      };
    }
    if (round.pollMineTurnPhase === 'GAME1_SUMMARY') {
      const next = getNextGame1SubRound(round.eightDoorsSubRound || 'SUB1_SURVIVAL');
      return next
        ? { path, at: 4, label: 'ไปข้อถัดไป', run: () => game.switchEightDoorsSubRound(next) }
        : { path, at: 4, label: 'จบด่าน 1 ดูตารางเงิน', run: game.finishEightDoorsGame };
    }
    if (round.status === 'REVEALED') {
      return { path, at: 3, label: 'สรุปไฟและเงิน', run: game.enterGame1Summary };
    }
    if (round.status !== 'IDLE') {
      return {
        path,
        at: 2,
        label: 'เฉลยอันดับทั้งหมด',
        run: reveal,
        warning: isTicking ? 'แก๊งยังเลือกอยู่ กดอีกครั้งเพื่อเฉลยเลย' : null,
      };
    }
    if (!round.questionPreviewOpen) {
      return { path, at: 0, label: 'เปิดคำถามบนจอ', run: game.openQuestionPreview };
    }
    return {
      path,
      at: 1,
      label: `เริ่มจับเวลา ${round.durationSeconds} วินาที`,
      run: () => startTimer(),
    };
  };

  const cinema = (): NextStep => {
    const sub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
    const isTrapPart = sub === 'CHRONO_SUB2_TRAP';
    const isEventFirst = shouldSpinChronoEventBeforeQuestion(round);
    const phases = getGame2SubRoundPhases(round, {
      includeRules: false,
      includeWheel: isTrapPart && isEventFirst,
    });
    const phase = resolveCurrentGame2Phase(round);
    const base = { path: phases.map((p) => CINEMA_PATH[p]), at: phases.indexOf(phase) };
    if (isCinemaShow) {
      return { ...base, label: 'รอดูเฉลยบนจอใหญ่ก่อน', disabled: true, run: () => {} };
    }

    switch (phase) {
      case 'PART_RULES':
        return { ...base, ...closeRules };
      case 'WHEEL_SPIN': {
        const order = round.chronoSpinOrder?.length ? round.chronoSpinOrder : active;
        const nextTid = order.find((tid) => round.chronoSpunWedges?.[tid] === undefined);
        if (!nextTid) {
          return isEventFirst
            ? { ...base, label: 'ไปหน้าสุ่มเหตุการณ์', run: openEventPage }
            : { ...base, label: 'เตรียมวางกับดัก', run: game.openChronoPreTrapWarning };
        }
        if (round.chronoSpinStatus === 'SPINNING') {
          return { ...base, label: 'วงล้อกำลังหมุน', disabled: true, run: () => {} };
        }
        if (!round.wheelSpinUnlocked) {
          return {
            ...base,
            label: `เปิดให้${gang(nextTid)} หมุน`,
            run: () => game.unlockChronoWheelTeam(nextTid),
          };
        }
        const turnTid = round.wheelActiveTeamId || nextTid;
        return {
          ...base,
          label: `หมุนให้${gang(turnTid)}`,
          run: () => game.spinChronoWheel(turnTid),
        };
      }
      case 'EVENT_SPIN':
        return round.chronoEventSpinStartedAt && !round.chronoActiveEvent
          ? { ...base, label: 'หยุดตู้สุ่ม', run: () => game.drawChronoBrutalEvent() }
          : { ...base, label: 'เริ่มหมุนตู้สุ่ม', run: game.startChronoEventSpin };
      case 'EVENT_REVEAL':
        return isEventFirst
          ? { ...base, label: 'เตรียมวางกับดัก', run: game.openChronoPreTrapWarning }
          : { ...base, label: 'ดูว่าใครโดนใคร', run: game.revealChronoTacticalPhase };
      case 'PRE_TRAP_WARNING':
        return {
          ...base,
          label: 'เริ่มวางกับดัก 60 วินาที',
          run: game.startChronoTacticalAllocatePhase,
        };
      case 'TRAP_PLACEMENT':
        return !isEventFirst && !round.chronoActiveEvent
          ? { ...base, label: 'ไปหน้าสุ่มเหตุการณ์', run: openEventPage }
          : { ...base, label: 'ดูว่าใครโดนใคร', run: game.revealChronoTacticalPhase };
      case 'KILL_FEED':
        return { ...base, label: 'ไปที่คำถาม', run: game.launchChronoTrapGuessPhase };
      case 'STAGE_BLANK':
        return { ...base, label: 'เปิดคำถามบนจอ', run: game.openQuestionPreview };
      case 'QUESTION_ONLY':
        return {
          ...base,
          label: 'เปิดปีบนเก้าอี้',
          run: () => updateRoundConfig({ game23ChoicesRevealed: true }),
        };
      case 'CHOICES_REVEALED':
      case 'QUESTION_PREVIEW':
        return {
          ...base,
          label: `เริ่มจับเวลา ${round.durationSeconds} วินาที`,
          run: () => startTimer(),
        };
      case 'ANSWERING': {
        const isChairs = sub === 'CHRONO_SUB3_FAST_FINGER';
        const silent = isChairs
          ? getUnconfirmedChairTeams(state)
          : active.filter((tid) => !state.submissions[tid] || state.submissions[tid]?.isAutoTimeout);
        const warning = silent.length
          ? `${silent.map(gang).join(' ')} ${isChairs ? 'ยังไม่มีเก้าอี้' : 'ยังไม่ตอบ'} จะโดนหักเงิน กดอีกครั้งเพื่อเฉลย`
          : null;
        return { ...base, label: 'เฉลย', run: reveal, warning };
      }
      case 'REVEAL': {
        const next = getNextChronoPreset(state.presets, round.presetId);
        const warning =
          sub === 'CHRONO_SUB3_FAST_FINGER' && !round.offlineChairsAwarded
            ? 'ข้อนี้ยังไม่ได้แจกเงิน กดอีกครั้งเพื่อข้าม'
            : null;
        return next
          ? {
              ...base,
              label: 'ไปข้อถัดไป',
              warning,
              run: () =>
                game.switchChronoSubRound(next.chronoSubRound || 'CHRONO_SUB1_CLASSIC', {
                  presetId: next.id,
                }),
            }
          : { ...base, label: 'จบด่าน 2 ดูตารางเงิน', run: game.finishChronoGame, warning };
      }
    }
  };

  const toys = (): NextStep => {
    const path = [
      'บอกหน้าที่',
      'เลือกกล่อง',
      'เปิดกล่อง',
      'จำการ์ด',
      'เรียง',
      'ตรวจ',
      'สรุปเงิน',
    ];
    const tf = round.toyFactory!;
    const clock = getToyFactoryTimerStage(round);
    const sorting = tf.sortingDurationSec || 120;
    const running = clock === 'RUNNING' ? 'เวลายังเดินอยู่ กดอีกครั้งเพื่อข้าม' : null;
    const holdingId = tf.pairings[tf.roundIndex - 1]?.holdingTeamId;
    const missing = holdingId ? getCardHolders(state, holdingId).missing : 0;
    const short = missing ? `คนถือการ์ดยังขาด ${missing} คน กดอีกครั้งเพื่อไปต่อ` : null;
    const pranksters = getSilentPranksters(state);
    const silent = pranksters.length
      ? `${pranksters.map((tid) => getDisplayTeamLabel(teams[tid])).join(' ')} ยังไม่ส่งลำดับ จะโดนปรับ กดอีกครั้งเพื่อไปตรวจ`
      : null;
    if (round.briefingOpen) return { path, at: 0, ...closeRules };
    switch (tf.phase) {
      case 'ROLE_ANNOUNCE':
        return { path, at: 0, label: 'ไปเลือกกล่อง', run: game.advanceFromToyFactoryRoleAnnounce };
      case 'TOPIC_SELECT':
        return round.status === 'IDLE'
          ? { path, at: 1, label: 'ให้แก๊งเรียงเลือกกล่อง', run: () => startTimer() }
          : { path, at: 1, label: 'รอแก๊งเรียงเลือกกล่อง', disabled: true, run: () => {} };
      case 'TOPIC_REVEAL':
        return { path, at: 2, label: 'ไปช่วงจำการ์ด', run: game.startToyFactoryMemorize, warning: short };
      case 'PREP_10S':
        return clock === 'NOT_STARTED'
          ? { path, at: 3, label: 'เริ่มจับเวลาจำ 60 วินาที', run: game.beginToyFactoryMemorizeTimer }
          : { path, at: 3, label: 'ไปช่วงเรียง', run: game.startToyFactoryActionPhase, warning: running };
      case 'ACTION':
        return clock === 'NOT_STARTED'
          ? {
              path,
              at: 4,
              label: `เริ่มจับเวลาเรียง ${sorting} วินาที`,
              run: game.beginToyFactoryActionTimer,
            }
          : { path, at: 4, label: 'ไปตรวจคำตอบ', run: game.enterToyFactoryRevealPhase, warning: silent ?? running };
      case 'REVEAL_JUDGE': {
        const left = tf.revealSlots.filter((s) => !s.verdict).length;
        return {
          path,
          at: 5,
          label: left ? `ตรวจอีก ${left} ช่องก่อน` : 'สรุปเงินรอบนี้',
          disabled: left > 0,
          run: game.finalizeToyFactoryRound,
        };
      }
      case 'ROUND_SUMMARY':
        return tf.roundIndex >= tf.pairings.length
          ? { path, at: 6, label: 'จบด่าน 3 ดูตารางเงิน', run: game.finishToyFactoryGame }
          : { path, at: 6, label: `ไปรอบ ${tf.roundIndex + 1}`, run: game.nextToyFactoryRound };
      default:
        return { path, at: 0, label: 'รอสักครู่', disabled: true, run: () => {} };
    }
  };

  const gallows = (): NextStep => {
    const lms = round.lastMan!;
    const path = ['คำถาม', 'เฉลย', 'เปิดตัวเกม', 'กติกาเกม', 'เล่นเกม', 'ผลเกม'];
    const game4 = lms.activeMinigame;
    const name = game4 ? MC_MINIGAMES[game4].name : '';
    if (round.briefingOpen) return { path, at: 0, ...closeRules };

    if (isGallowsShow) {
      const at = lms.phase === 'PART1_TRIVIA_REVEAL' || lms.phase === 'PART1_BARGAIN' ? 1 : 5;
      const isTax = lms.phase === 'PART1_GREED_TAX';
      return { path, at, label: isTax ? 'รอครามปุสเก็บภาษีให้ครบก่อน' : 'รอดูผลบนจอใหญ่ก่อน', disabled: true, run: () => {} };
    }

    const goOn = (at: number): NextStep => {
      if (lms.part1Round === GREED_TAX_AFTER_ROUND && lms.phase !== 'PART1_GREED_TAX') {
        return { path, at, label: 'เก็บภาษีคนงก', run: game.collectLastManGreedTax };
      }
      return lms.part1Round < 5
        ? { path, at, label: `ไปรอบ ${lms.part1Round + 1}`, run: game.advanceFromLastManMinigame }
        : { path, at, label: 'แลกเงินเป็นขั้น ไปบันได', run: game.startLastManPart2Escape };
    };

    switch (lms.phase) {
      case 'PART1_TRIVIA': {
        if (round.status === 'IDLE') {
          return { path, at: 0, label: 'เปิดตัวเลือก เริ่มจับเวลา', run: () => game.startLastManPart1Trivia() };
        }
        const living = active.filter((tid) => !lms.teamStates?.[tid]?.isGhost);
        return {
          path,
          at: 0,
          label: 'เฉลย',
          run: game.revealLastManPart1Trivia,
          warning: round.status === 'ACTIVE' && isTicking ? missingWarning(living) : null,
        };
      }
      case 'PART1_TRIVIA_REVEAL': {
        const bargain = getNextBargain(state);
        if (bargain) {
          return { path, at: 1, label: BARGAIN_STEPS[bargain.kind], run: game.startLastManBargain };
        }
        return game4
          ? { path, at: 1, label: `เปิดตัว${name}`, run: game.enterLastManMinigamePoster }
          : goOn(1);
      }
      case 'PART1_BARGAIN': {
        const { bargain } = lms;
        if (!bargain || bargain.step === 'DONE') {
          return { path, at: 1, label: `เปิดตัว${name}`, run: game.enterLastManMinigamePoster };
        }
        const waiting = getBargainDeciders(bargain).filter((tid) => !hasDecided(bargain, tid));
        return {
          path,
          at: 1,
          label: bargain.kind === 'BEG' && bargain.step === 'CHOOSE' ? 'ปิดรับจดหมาย' : 'ปิดการต่อรอง',
          run: game.closeLastManBargainStep,
          warning: `${waiting.map((tid) => `แก๊ง ${teams[tid].number}`).join(' ')} ยังไม่ตัดสินใจ กดอีกครั้งเพื่อปิดเลย`,
        };
      }
      case 'PART1_MINIGAME_POSTER':
        return { path, at: 2, label: `กติกา${name}`, run: game.enterLastManMinigameRules };
      case 'MINIGAME_RULES':
        return { path, at: 3, label: `เริ่ม${name}`, run: game.enterLastManMinigame };
      case 'PART1_MINIGAME': {
        if (game4 === 'DEATH_DICE') {
          const canRoll = getDeathDiceReadiness(state).canRollKrampusDice;
          return {
            path,
            at: 4,
            label: canRoll ? 'ให้ครามปุสทอยเต๋า' : 'รอทอยและโหวตให้ครบ',
            disabled: !canRoll,
            run: game.rollKrampusDeathDice,
          };
        }
        return {
          path,
          at: 4,
          label: game4 === 'DARE_VOTE' && lms.dareTieBreakerActive ? 'หมุนวงล้อตัดสิน' : 'เฉลยผล',
          run: game.revealLastManMinigame,
          warning: isTicking ? 'เวลายังเดินอยู่ กดอีกครั้งเพื่อเฉลยเลย' : null,
        };
      }
      case 'PART1_MINIGAME_REVEAL':
        return game4 === 'AMIDAKUJI' && lms.amidakuji && !lms.amidakuji.showSummary
          ? { path, at: 5, label: 'สรุปว่าใครโดนอะไร', run: game.openLastManAmidakujiSummary }
          : goOn(5);
      case 'PART1_GREED_TAX':
        return goOn(5);
      default:
        return {
          path,
          at: 0,
          label: 'เปิดคำถามบนจอ',
          run: () => game.prepareLastManPart1Round(),
        };
    }
  };

  const stairs = (): NextStep => {
    const path = ['กติกา', 'จุดเริ่ม', 'ตอบ', 'เฉลยและวิ่ง'];
    const phase = round.lastMan!.phase;
    const running = isStairsShow ? 'บนจอยังวิ่งไม่จบ กดอีกครั้งเพื่อข้าม' : null;
    if (round.briefingOpen) return { path, at: 0, ...closeRules };
    switch (phase) {
      case 'PART2_STAIRCASE_PREVIEW':
        return { path, at: 1, label: 'เปิดคำถามบนจอ', run: game.previewLastManPart2Question };
      case 'PART2_QUESTION':
        if (round.status === 'IDLE') {
          return { path, at: 2, label: 'เปิดตัวเลือก เริ่มจับเวลา', run: game.openLastManPart2Question };
        }
        return {
          path,
          at: 2,
          label: 'เฉลย แล้วให้วิ่ง',
          run: game.revealLastManPart2Question,
          warning: isTicking ? missingWarning(getStairsClimbers(round.lastMan, active)) : null,
        };
      case 'PART2_REVEAL': {
        const pullers = getWaitingPullers(round.lastMan!, active, game.getAuthoritativeNow());
        const warning = pullers.length
          ? `${pullers.map((tid) => getDisplayTeamLabel(state.teams[tid])).join(' ')} ยังเลือกอยู่ว่าจะดึงใคร กดอีกครั้งเพื่อข้าม`
          : null;
        return {
          path,
          at: 3,
          label: 'ไปข้อถัดไป',
          run: game.nextLastManPart2Question,
          warning: running ?? warning,
        };
      }
      case 'CHAMPION':
        return { path, at: 3, label: 'ไปหน้าประกาศผล', run: openFinale, warning: running };
      default:
        return { path, at: 0, label: 'ดูจุดเริ่มของแต่ละแก๊ง', run: game.openLastManPart2StaircasePreview };
    }
  };

  const openFinale = () => {
    game.setGameStage('FINALE');
    updateRoundConfig({ finaleRevealStep: 0 });
  };

  const finale = (): NextStep => {
    const path = ['พร้อม', 'ที่ 4', 'ที่ 3', 'ที่ 2', 'ผู้ชนะ'];
    const at = Math.max(0, Math.min(4, round.finaleRevealStep ?? 0));
    const labels = ['ประกาศที่ 4', 'ประกาศที่ 3', 'ประกาศที่ 2', 'ประกาศผู้ชนะ', 'ประกาศครบแล้ว'];
    return {
      path,
      at,
      label: labels[at],
      disabled: at === 4,
      run: () => updateRoundConfig({ finaleRevealStep: at + 1 }),
    };
  };

  /** A made-up question outside the four rooms */
  const freestyle = (): NextStep => {
    const path = ['พร้อม', 'ตอบ', 'ปิดรับคำตอบ', 'เฉลย'];
    switch (round.status) {
      case 'IDLE':
        return { path, at: 0, label: 'เปิดคำถาม เริ่มจับเวลา', run: () => startTimer() };
      case 'ACTIVE':
        return { path, at: 1, label: 'ปิดรับคำตอบ', run: game.lockRound };
      case 'LOCKED':
        return { path, at: 2, label: 'เฉลย', run: reveal };
      case 'REVEALED':
        return { path, at: 3, label: 'เริ่มรอบใหม่', run: game.resetRoundSubmissions };
    }
  };

  const missingWarning = (from: typeof active): string | null => {
    const missing = from.filter((tid) => !state.submissions[tid]);
    return missing.length
      ? `${missing.map(gang).join(' ')} ยังไม่ส่ง กดอีกครั้งเพื่อเฉลยเลย`
      : null;
  };

  const step = inRoom();
  if (round.autoPick) {
    return {
      ...step,
      label: 'หมดเวลา ครามปุสกำลังเลือกให้',
      run: game.finishAutoPick,
      disabled: false,
      warning: 'บนจอยังบอกไม่จบ กดอีกครั้งเพื่อข้าม',
    };
  }
  // These pages cover the big screen, so they close before anything else happens
  if (round.isIntermission) {
    return { ...step, label: 'จบพัก เล่นต่อ', run: game.toggleIntermission, disabled: false, warning: null };
  }
  if (state.showLeaderboardOverlay && round.gameStage !== 'FINALE') {
    return {
      ...step,
      ...(state.isEndOfGameLeaderboard && { path: ['สรุปเงิน', 'แผนที่'], at: 0 }),
      label: state.isEndOfGameLeaderboard ? 'ปิดตารางเงิน กลับแผนที่' : 'ปิดตารางเงิน',
      run: game.closeLeaderboardAndReturnToMap,
      disabled: false,
      warning: null,
    };
  }
  if (round.elfIntro) {
    return {
      ...step,
      label: 'ปิดหน้าพลังเอลฟ์',
      run: game.closeElfIntro,
      disabled: false,
      warning: null,
    };
  }
  return step;
}

export function isOnStairs(phase: string): boolean {
  return phase.startsWith('PART2_') || phase === 'CHAMPION';
}

/** Holds "open bidding" back until the big screen has landed on the drawn elf. */
function useElfShuffle(): boolean {
  const { state, getAuthoritativeNow } = useGame();
  const drawnAt = state.elfAuction?.phase === 'DRAWING' ? state.elfAuction.drawnAt : null;
  const [isShuffling, setIsShuffling] = useState(false);
  useEffect(() => {
    const wait = drawnAt == null ? 0 : drawnAt + ELF_DRAW_MS - getAuthoritativeNow();
    setIsShuffling(wait > 0);
    if (wait <= 0) return;
    const id = window.setTimeout(() => setIsShuffling(false), wait);
    return () => window.clearTimeout(id);
  }, [drawnAt, getAuthoritativeNow]);
  return isShuffling;
}
