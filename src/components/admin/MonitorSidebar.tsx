import React, { useState } from 'react';
import {
  AlertOctagon,
  ChevronDown,
  ChevronUp,
  Coins,
  FlaskConical,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
  Zap,
} from 'lucide-react';
import { useGame } from '../../context/GameContext';
import {
  DEFAULT_LAST_MAN_PART1_QUESTIONS,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  DEFAULT_TOY_FACTORY_DATASETS,
  getChronoNetTraps,
  getSuggestedSafeRange,
  TEAM_ORDER,
} from '../../data/initialData';
import { deriveLiveScreenPhase } from '../../logic/adminFlowLogic';
import { getPollMinePickBlockReason } from '../../logic/pollMine';
import {
  AMIDAKUJI_GAPS,
  AMIDAKUJI_LANES,
  AMIDAKUJI_ROWS,
  canPlaceAmidakujiRung,
  getCombinedAmidakujiRungs,
} from '../../logic/amidakuji';
import { getDeterministicLockedParity } from '../../logic/chronoLogic';
import {
  getPart2EligibleIndices,
  getPart2QuestionByIndex,
  getPart2Statements,
  isTeamTwoChoiceRestricted,
} from '../../logic/game4';
import { TeamId } from '../../types/game';
import { CountdownTimer } from '../CountdownTimer';
import { SafeActionButton } from '../SafeActionButton';

const QUICK_ALERTS = [
  '🤫 ฟัง Host อธิบายกติกาบนเวทีก่อนนะ!',
  '⏰ เหลือเวลา 10 วินาทีสุดท้าย รีบส่งคำตอบ!',
  '👹 ครามปุสกำลังจ้องมองพวกเจ้าอยู่!',
];

export const MonitorSidebar: React.FC = () => {
  const {
    state,
    registerTeam,
    adjustCoins,
    adjustShields,
    adjustLmsHearts,
    adjustLmsStep,
    toggleKillingFloor,
    undoLastTransaction,
    submitTeamAnswer,
    pressTeamBuzzer,
    clearTeamSubmission,
    resetRoundSubmissions,
    bailoutNiceShield,
    submitSnakeDraftPick,
    submitPollMinePick,
    undoTeamSnakePick,
    placeChronoTraps,
    claimChronoYear,
    selectToyFactoryDataset,
    triggerToyFactoryBlackout,
    judgeToyFactorySlot,
    lmsSoulSacrifice,
    lmsMiseryPull,
    lmsBuyItem,
    lmsMinigameAction,
    lmsUseJetpack,
    triggerKrampusAlert,
    triggerSoundboardSfx,
    setImageOverlay,
    checkpoints,
    saveCheckpoint,
    restoreCheckpoint,
    toggleTeamTokenLock,
    rotateTeamSessionToken,
    unlockTeamDevice,
    teamHeartbeats,
    clearSecurityWarnings,
    spinChronoWheel,
    toggleSound,
    toggleBgm,
    silenceAllAudio,
  } = useGame();

  const { round, teams, submissions, buzzerQueue, transactions } = state;
  const livePhase = deriveLiveScreenPhase(round);
  const isLms = round.gameStage === 'TRIVIA_MURDER' && Boolean(round.lastMan);
  const isEightDoors = round.gameStage === 'POLL_MINE' && round.inputMode === 'MODE_A_CHOICE';
  const subRound = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const isSnake = isEightDoors && (subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT');
  const isPolarity = isEightDoors && subRound === 'SUB3_POLARITY';
  const isChrono = round.gameStage === 'TIMEJINX';
  const chronoSub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const isToyFactory = round.gameStage === 'QUIXORT' && Boolean(round.toyFactory);

  const [expandedTeam, setExpandedTeam] = useState<TeamId | null>(null);
  const [expandAllTeams, setExpandAllTeams] = useState<boolean>(true);
  const [presenceNow, setPresenceNow] = useState<number>(() => Date.now());
  React.useEffect(() => {
    const id = setInterval(() => setPresenceNow(Date.now()), 3000);
    return () => clearInterval(id);
  }, []);
  const [customYearInputs, setCustomYearInputs] = useState<Record<TeamId, string>>({
    team1: '',
    team2: '',
    team3: '',
    team4: '',
  });
  const [lmsPart2Drafts, setLmsPart2Drafts] = useState<Record<TeamId, boolean[]>>({
    team1: [false, false, false],
    team2: [false, false, false],
    team3: [false, false, false],
    team4: [false, false, false],
  });
  const [amidakujiRowDrafts, setAmidakujiRowDrafts] = useState<Record<TeamId, number>>({
    team1: 0,
    team2: 0,
    team3: 0,
    team4: 0,
  });
  const [selectedCoinTeam, setSelectedCoinTeam] = useState<TeamId | 'ALL'>('team1');
  const [customCoinInput, setCustomCoinInput] = useState('100');
  const [alertDraft, setAlertDraft] = useState(
    '👹 ครามปุสกำลังออกล่า! รักษาเกราะเด็กดีและเหรียญศักดิ์สิทธิ์ของพวกเจ้าให้ดี!'
  );
  const [imageUrlDraft, setImageUrlDraft] = useState(state.imageOverlayUrl || '');
  const [imageCaptionDraft, setImageCaptionDraft] = useState(
    state.imageOverlayCaption || 'ภาพประกอบโจทย์ / เฉลย'
  );
  const [sidebarTab, setSidebarTab] = useState<'TEAMS' | 'MEDIA'>('TEAMS');

  const phaseMeta = {
    BRIEFING: {
      badge: '📖 BRIEFING — แสดงหน้ากติกา & Demo',
      cls: 'bg-purple-950/90 border-purple-400 text-purple-200',
      dot: 'bg-purple-400',
    },
    STANDBY: {
      badge: '🟡 STANDBY — ซ่อนโจทย์ • ล็อกปุ่มผู้เล่น',
      cls: 'bg-amber-950/70 border-amber-500/70 text-amber-200',
      dot: 'bg-amber-400',
    },
    LIVE: {
      badge: '🟢 LIVE — เปิดโจทย์ • กำลังรับคำตอบ',
      cls: 'bg-emerald-950/80 border-emerald-400 text-emerald-200',
      dot: 'bg-emerald-400 animate-ping',
    },
    LOCKED: {
      badge: '🟠 LOCKED — ปิดรับคำตอบ • รอเฉลย',
      cls: 'bg-orange-950/80 border-orange-400 text-orange-200',
      dot: 'bg-orange-400',
    },
    REVEALED: {
      badge: '✨ REVEALED — เฉลย & คิดคะแนนแล้ว',
      cls: 'bg-sky-950/80 border-sky-400 text-sky-200',
      dot: 'bg-sky-400',
    },
  }[livePhase];

  const submittedCount = TEAM_ORDER.filter((tid) => Boolean(submissions[tid])).length;

  // Game 1 Helpers
  const activeDoors = round.choices.slice(0, round.choiceCount);
  const suggestedRange = getSuggestedSafeRange(round.choiceCount, subRound);
  const safeMin = round.safeRankMin ?? suggestedRange.min;
  const safeMax = round.safeRankMax ?? suggestedRange.max;
  const rank1DoorKey =
    activeDoors.find((c) => (c.rank ?? 0) === 1)?.key || activeDoors[0]?.key || 'A';
  const rank8DoorKey =
    activeDoors.find((c) => (c.rank ?? 0) === round.choiceCount)?.key ||
    activeDoors.find((c) => (c.rank ?? 0) === 8)?.key ||
    activeDoors[activeDoors.length - 1]?.key ||
    'H';
  const wrongDoorKeys = activeDoors
    .filter((c) => c.key !== rank1DoorKey && c.key !== rank8DoorKey)
    .map((c) => c.key);

  // Game 4 Helpers
  const lms = round.lastMan;
  const lmsP1List = state.lastManPart1Questions || DEFAULT_LAST_MAN_PART1_QUESTIONS;
  const lmsP2List = state.lastManPart2Questions || DEFAULT_LAST_MAN_PART2_QUESTIONS;
  const currentLmsP1Q = lms
    ? lmsP1List[(Math.max(1, lms.part1Round) - 1) % lmsP1List.length]
    : null;
  const currentLmsP2Q = lms
    ? getPart2QuestionByIndex(lmsP2List, lms.part2QuestionIndex, lms.part2QuestionOrder)
    : null;

  // Game 3 Helpers
  const tf = round.toyFactory;
  const isTokenLockOn = state.teamTokenLockEnabled !== false;
  const tfDatasets = state.toyFactoryDatasets || DEFAULT_TOY_FACTORY_DATASETS;
  const currentTfPair = tf ? tf.pairings[tf.roundIndex - 1] : null;

  // Quick Batch Simulator Handlers
  const handleSimulateAllTeams = () => {
    if (round.gameStage === 'LOBBY') {
      TEAM_ORDER.forEach((tid, idx) => {
        const t = teams[tid];
        registerTeam(
          tid,
          t.name || `แก๊ง ${idx + 1}`,
          t.icon || '🛡️',
          t.motto || 'แก๊งเด็กดื้อท้าชนครามปุส!',
          t.roster && t.roster.length > 0 ? t.roster : ['A', 'B', 'C', 'D', 'E']
        );
      });
      return;
    }

    if (isSnake) {
      // Pick 1 unopened door for current snake draft turn team
      const turnTid = round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0] || 'team1';
      const unopened = activeDoors.filter((c) => !c.isOpened);
      if (unopened.length > 0) {
        const pick = unopened[Math.floor(Math.random() * unopened.length)];
        submitSnakeDraftPick(turnTid, pick.key);
      }
      return;
    }

    if (isPolarity) {
      // Team 1: both right, Team 2: only #1 right, Team 3: only #8 right, Team 4: both wrong
      const w1 = wrongDoorKeys[0] || 'C';
      const w2 = wrongDoorKeys[1] || 'D';
      submitTeamAnswer('team1', rank1DoorKey, rank8DoorKey, { force: true });
      submitTeamAnswer('team2', rank1DoorKey, w1, { force: true });
      submitTeamAnswer('team3', w1, rank8DoorKey, { force: true });
      submitTeamAnswer('team4', w1, w2, { force: true });
      return;
    }

    if (isChrono) {
      if (chronoSub === 'CHRONO_SUB2_TRAP' && round.chronoPhase === 'SPIN_WHEEL') {
        const spinOrder = round.chronoSpinOrder || TEAM_ORDER;
        const spinTurnTid = spinOrder[round.chronoSpinIndex ?? 0];
        if (spinTurnTid) spinChronoWheel(spinTurnTid);
        return;
      }
      if (
        chronoSub === 'CHRONO_SUB2_TRAP' &&
        (round.chronoPhase === 'TRAP_PLACEMENT' || round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE')
      ) {
        TEAM_ORDER.forEach((tid, idx) => {
          const quota = Math.min(2, round.chronoQuotas?.[tid] ?? 0);
          const shields = Math.min(1, round.chronoShieldInventory?.[tid] ?? 0);
          const targetTid = TEAM_ORDER[(idx + 1) % TEAM_ORDER.length];
          placeChronoTraps(tid, quota > 0 ? { [targetTid]: quota } : {}, shields);
        });
        return;
      }
      if (chronoSub === 'CHRONO_SUB3_FAST_FINGER') {
        const offsets = [0, 1, -2, 4];
        TEAM_ORDER.forEach((tid, idx) => {
          claimChronoYear(tid, round.targetYear + offsets[idx]);
        });
        return;
      }
      // Classic & Year Guess
      const offsets = [0, 1, -2, -5];
      TEAM_ORDER.forEach((tid, idx) => {
        submitTeamAnswer(tid, round.targetYear + offsets[idx], undefined, { force: true });
      });
      return;
    }

    if (isLms && lms) {
      if (lms.phase === 'PART1_TRIVIA' && currentLmsP1Q) {
        const correct = currentLmsP1Q.correctKey;
        const wrong =
          currentLmsP1Q.choices.find((c) => c.key !== correct)?.key ||
          (correct === 'A' ? 'B' : 'A');
        // 3 correct, 1 wrong (to test Killing Floor & Misery Pull)
        submitTeamAnswer('team1', correct, undefined, { force: true });
        submitTeamAnswer('team2', correct, undefined, { force: true });
        submitTeamAnswer('team3', correct, undefined, { force: true });
        submitTeamAnswer('team4', wrong, undefined, { force: true });
        return;
      }
      if (lms.phase === 'PART1_MISERY_PULL' && lms.miseryPullTeamId) {
        const target = TEAM_ORDER.find(
          (tid) =>
            tid !== lms.miseryPullTeamId &&
            !lms.teamStates?.[tid]?.isGhost &&
            !lms.teamStates?.[tid]?.inKillingFloor
        );
        if (target) lmsMiseryPull(lms.miseryPullTeamId, target);
        return;
      }
      if (lms.phase === 'PART1_MINIGAME') {
        TEAM_ORDER.forEach((tid, idx) => {
          const ts = lms.teamStates?.[tid];
          if (ts.isGhost) return;
          if (lms.part1Round === 1) {
            if (ts.inKillingFloor) {
              lmsMinigameAction(tid, { subType: 'CHALICE_PICK', chalice: (idx % 4) + 1 });
            } else {
              lmsMinigameAction(tid, { subType: 'POISON_SET', chalices: [1, 3] });
            }
          } else if (lms.part1Round === 2 && ts.inKillingFloor) {
            lmsMinigameAction(tid, {
              subType: 'SPLIT_STEAL',
              choice: idx % 2 === 0 ? 'SPLIT' : 'STEAL',
            });
          } else if (lms.part1Round === 3 && !ts.inKillingFloor) {
            lmsMinigameAction(tid, {
              subType: 'DARE_VOTE',
              vote: idx % 2 === 0 ? 'SPARE' : 'EXECUTE',
            });
          } else if (lms.part1Round === 4 && ts.inKillingFloor) {
            lmsMinigameAction(tid, { subType: 'DEATH_DICE' });
          }
        });
        return;
      }
      if (
        (lms.phase === 'PART2_CLUE' ||
          lms.phase === 'PART2_QUESTION' ||
          lms.phase === 'PART2_REVEAL') &&
        currentLmsP2Q
      ) {
        // 3 correct, 1 all wrong
        TEAM_ORDER.forEach((tid) => {
          const eligible = getPart2EligibleIndices(!isTeamTwoChoiceRestricted(lms, tid));
          const picks = getPart2Statements(currentLmsP2Q)
            .filter((st) => eligible.includes(st.index))
            .filter((st) => (st.isMatch ?? st.isTrue) === (tid !== 'team4'))
            .map((st) => st.index);
          submitTeamAnswer(tid, picks.length > 0 ? picks.join(',') : 'NONE', undefined, {
            force: true,
          });
        });
        return;
      }
    }

    if (round.inputMode === 'MODE_C_BUZZER') {
      TEAM_ORDER.forEach((tid) => pressTeamBuzzer(tid));
      return;
    }

    if (round.inputMode === 'MODE_B_YEAR') {
      const offsets = [0, 1, -2, -5];
      TEAM_ORDER.forEach((tid, idx) => {
        submitTeamAnswer(tid, round.targetYear + offsets[idx], undefined, { force: true });
      });
      return;
    }

    // Default MODE_A_CHOICE
    const validChoices = round.choices.slice(0, round.choiceCount);
    if (validChoices.length > 0) {
      TEAM_ORDER.forEach((tid, idx) => {
        const c = validChoices[idx % validChoices.length];
        submitTeamAnswer(tid, c.key, undefined, { force: true });
      });
    }
  };

  return (
    <aside className="p-3.5 space-y-3.5 text-slate-100">
      {/* 1. LIVE SCREEN STATUS BADGE + COMPACT TIMER */}
      <div className={`rounded-2xl border-2 p-3 space-y-2.5 ${phaseMeta.cls}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${phaseMeta.dot}`} />
            <span className="text-xs font-black truncate">{phaseMeta.badge}</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 border border-white/15 shrink-0">
            {round.gameStage}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 bg-black/30 rounded-xl px-2.5 py-1.5">
          <div className="min-w-0">
            <div className="text-[10px] text-slate-300 font-semibold truncate">{round.title}</div>
            <div className="text-[11px] font-mono font-bold text-white">
              ส่งแล้ว: {submittedCount}/4 แก๊ง
            </div>
          </div>
          <CountdownTimer size="sm" autoLockOnZero={true} />
        </div>
      </div>

      {/* SIDEBAR TABS: TEAMS/PROXY vs SOUND/BROADCAST */}
      <div className="grid grid-cols-2 gap-1.5 bg-slate-900/90 border border-slate-800 p-1 rounded-xl">
        <button
          type="button"
          onClick={() => setSidebarTab('TEAMS')}
          className={`py-1.5 px-2 rounded-lg text-[11px] font-black transition ${
            sidebarTab === 'TEAMS'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          👥 แก๊ง &amp; ตอบแทน
        </button>
        <button
          type="button"
          onClick={() => setSidebarTab('MEDIA')}
          className={`py-1.5 px-2 rounded-lg text-[11px] font-black transition ${
            sidebarTab === 'MEDIA'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          🔊 เสียง &amp; ประกาศ
        </button>
      </div>

      {sidebarTab === 'TEAMS' && (
        <>
      {/* 2. GM OMNISCIENCE & ANSWER SIMULATOR / EDITOR */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-1">
          <h3 className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
            <span>👁️ ตาทิพย์ & แก้คำตอบ</span>
          </h3>
          <button
            type="button"
            onClick={() => setExpandAllTeams((v) => !v)}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition ${
              expandAllTeams
                ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            {expandAllTeams ? 'ซ่อนแผงแก้คำตอบ' : '✏️ เปิดแก้คำตอบทุกแก๊ง'}
          </button>
        </div>

        {/* QUICK TEST SIMULATOR BAR (Context-aware per game) */}
        <div className="rounded-xl bg-indigo-950/50 border border-indigo-500/40 p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-indigo-200 font-bold">
            <span className="flex items-center gap-1">
              <FlaskConical className="w-3 h-3 text-indigo-400" />
              <span>แผงเทสต์ด่วน (Host Simulator)</span>
            </span>
            {isChrono && (
              <span className="font-mono text-amber-300">เฉลย: {round.targetYear}</span>
            )}
            {isPolarity && (
              <span className="font-mono text-amber-300">
                #1={rank1DoorKey} • #8={rank8DoorKey}
              </span>
            )}
            {isSnake && (
              <span className="font-mono text-emerald-300">
                ตาที่ {(round.snakeDraftIndex ?? 0) + 1}/{round.snakeDraftOrder?.length || 8}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={handleSimulateAllTeams}
              className="flex-1 py-1 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] flex items-center justify-center gap-1 shadow transition"
            >
              <Zap className="w-3 h-3" />
              <span>
                {round.gameStage === 'LOBBY'
                  ? 'จำลองลงทะเบียนครบ 4 แก๊ง'
                  : isSnake
                  ? 'สุ่มเปิดประตูให้คิวปัจจุบัน (1 ตา)'
                  : isChrono &&
                    chronoSub === 'CHRONO_SUB2_TRAP' &&
                    round.chronoPhase === 'TRAP_PLACEMENT'
                  ? 'จำลองวางกับดักครบ 4 แก๊ง'
                  : isChrono && chronoSub === 'CHRONO_SUB3_FAST_FINGER'
                  ? 'จำลองแย่งล็อกปีครบ 4 แก๊ง'
                  : isLms && lms?.phase === 'PART1_MINIGAME'
                  ? 'จำลองเล่นมินิเกมครบทุกแก๊ง'
                  : 'จำลองส่งคำตอบครบ 4 แก๊ง'}
              </span>
            </button>

            {(submittedCount > 0 || buzzerQueue.length > 0) && (
              <button
                type="button"
                onClick={resetRoundSubmissions}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-red-950 text-red-300 border border-slate-700 text-[10px] font-bold flex items-center gap-1"
                title="ล้างคำตอบของทุกแก๊งในรอบนี้"
              >
                <Trash2 className="w-3 h-3" />
                <span>ล้างทั้งหมด</span>
              </button>
            )}
          </div>

          {/* Extra Game 3 Reveal Judge Quick Simulator */}
          {isToyFactory && tf?.phase === 'REVEAL_JUDGE' && (
            <div className="grid grid-cols-2 gap-1 pt-1">
              <button
                type="button"
                onClick={() =>
                  tf.revealSlots.forEach((_, idx) => judgeToyFactorySlot(idx, 'CORRECT'))
                }
                className="py-1 rounded bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 text-[10px] font-bold"
              >
                ✅ ติ๊กถูกทุกช่อง ({tf.revealSlots.length}/{tf.revealSlots.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  tf.revealSlots.forEach((_, idx) =>
                    judgeToyFactorySlot(idx, idx < tf.revealSlots.length - 2 ? 'CORRECT' : 'WRONG')
                  )
                }
                className="py-1 rounded bg-amber-800/80 hover:bg-amber-700 text-amber-100 text-[10px] font-bold"
              >
                ⚠️ ให้ผิด 2 ช่อง ({tf.revealSlots.length - 2}/{tf.revealSlots.length})
              </button>
            </div>
          )}
        </div>

        {/* 4 TEAM CARDS WITH INLINE ANSWER EDITORS */}
        <div className="space-y-2">
          {TEAM_ORDER.map((tid) => {
            const t = teams[tid];
            const pickBlockReason = isEightDoors ? getPollMinePickBlockReason(round) : null;
            const sub = submissions[tid];
            const buzz = buzzerQueue.find((b) => b.teamId === tid);
            const lmsState = isLms ? round.lastMan?.teamStates?.[tid] : null;
            const snakePicks = (round.snakeDraftPicks || []).filter((p) => p.teamId === tid);
            const snakeTurnTid = isSnake || isPolarity
              ? round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0]
              : null;
            const isOpen = expandAllTeams || expandedTeam === tid;

            // Current traps placed by this team in Game 2 Sub 2
            const placedByTeam = round.chronoTrapsPlaced?.[tid] || {};
            const placedSum = Object.values(placedByTeam).reduce((acc, v) => acc + (v || 0), 0);
            const trapQuota = round.chronoQuotas?.[tid] ?? 0;
            const chronoNetTraps =
              isChrono && chronoSub === 'CHRONO_SUB2_TRAP' ? getChronoNetTraps(round, tid) : 0;
            const chronoLockedParity =
              isChrono && chronoSub === 'CHRONO_SUB2_TRAP' && chronoNetTraps >= 1
                ? getDeterministicLockedParity(round, tid)
                : null;

            return (
              <div
                key={tid}
                className={`rounded-xl border p-2.5 transition ${
                  sub || buzz || snakeTurnTid === tid
                    ? 'bg-amber-950/20 border-amber-500/60'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base shrink-0">{t.icon}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-white truncate">
                          T{t.number} {t.name}
                        </span>
                        {(() => {
                          const lastHb = teamHeartbeats[tid];
                          if (!lastHb) {
                            return (
                              <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">
                                ⚪ รอเครื่อง
                              </span>
                            );
                          }
                          const ageSec = Math.max(0, Math.floor((presenceNow - lastHb) / 1000));
                          if (ageSec < 12) {
                            return (
                              <span className="text-[10px] font-black text-emerald-400 whitespace-nowrap">
                                🟢 เชื่อมต่ออยู่
                              </span>
                            );
                          }
                          return (
                            <span className="text-[10px] font-black text-rose-400 animate-pulse whitespace-nowrap">
                              🔴 หลุด ({ageSec} วิ)
                            </span>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            unlockTeamDevice(tid);
                          }}
                          title="ปลดล็อกเครื่องเดิมและเปิดรับเครื่องใหม่โดยไม่เสียข้อมูลแก๊ง"
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-[10px] font-black text-amber-300 border border-amber-500/40 cursor-pointer whitespace-nowrap"
                        >
                          🔓 ปลดล็อกเครื่อง
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        {t.coins < 0 ? (
                          <span className="px-1.5 py-0.2 rounded bg-red-950 text-red-300 border border-red-500 font-black animate-pulse">
                            ⛓️ หนี้ {t.coins.toLocaleString()} ฿
                          </span>
                        ) : (
                          <span className="text-amber-300 font-bold">
                            {t.coins.toLocaleString()} ฿
                          </span>
                        )}
                        {lmsState ? (
                          <>
                            <span className="text-slate-600">•</span>
                            <span className="text-rose-300 font-bold">
                              {lmsState.isGhost ? '👻 ผี' : `❤️${lmsState.hearts}/3`} • ขั้น{' '}
                              {lmsState.step}
                            </span>
                          </>
                        ) : isEightDoors ? (
                          <>
                            <span className="text-slate-600">•</span>
                            <span
                              className={
                                t.shields <= 0 ? 'text-red-400 font-bold' : 'text-orange-300 font-bold'
                              }
                            >
                              {t.shields <= 0 ? '💨 0🔥' : `🔥×${t.shields}`}
                            </span>
                          </>
                        ) : chronoLockedParity ? (
                          <>
                            <span className="text-slate-600">•</span>
                            <span className="px-1.5 py-0.2 rounded bg-red-600 text-white border border-yellow-300 font-black text-[10px]">
                              {chronoNetTraps === 1
                                ? chronoLockedParity === 'EVEN'
                                  ? '🔒 คู่'
                                  : '🔒 คี่'
                                : chronoNetTraps === 2
                                ? '🔒 ทีละ 5'
                                : '🔒 ทีละ 10'}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {/* Answer / Status Pill */}
                    {round.inputMode === 'MODE_C_BUZZER' ? (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold ${
                          buzz
                            ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border border-slate-700 text-slate-400'
                        }`}
                      >
                        {buzz ? `🔔 #${buzz.rank}` : 'รอ...'}
                      </span>
                    ) : isSnake ? (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          snakeTurnTid === tid
                            ? 'bg-emerald-500 text-slate-950 animate-pulse'
                            : snakePicks.length > 0
                            ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
                            : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        {snakeTurnTid === tid
                          ? '🎯 ตาเลือก!'
                          : snakePicks.length > 0
                          ? snakePicks.map((p) => `${p.doorKey}(#${p.rank})`).join(' ')
                          : 'รอคิว...'}
                      </span>
                    ) : sub ? (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-mono text-[10px] font-bold max-w-[115px] truncate">
                        🔒{' '}
                        {isPolarity
                          ? `#1:${sub.value} / #8:${sub.secondaryValue || '?'}`
                          : isChrono &&
                            chronoSub === 'CHRONO_SUB2_TRAP' &&
                            round.chronoPhase === 'TRAP_PLACEMENT'
                          ? `วาง ${sub.value} ลูก`
                          : String(sub.value)}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 text-[10px]">
                        💭 รอส่ง...
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (expandAllTeams) {
                          setExpandAllTeams(false);
                          setExpandedTeam(tid);
                        } else {
                          setExpandedTeam(expandedTeam === tid ? null : tid);
                        }
                      }}
                      className={`p-1 rounded-lg border text-xs transition ${
                        isOpen
                          ? 'bg-amber-400 text-slate-950 border-white'
                          : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-slate-700'
                      }`}
                      title="เปิด/ปิดแผงแก้ไขคำตอบของแก๊งนี้"
                    >
                      {isOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <Zap className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Collapsible Override & Answer Editor Panel */}
                {isOpen && (
                  <div className="mt-2 pt-2 border-t border-slate-800 space-y-2 text-[11px]">
                    {/* Top Row: Fireballs (Game 1), LMS Hearts, Killing Floor, Clear Submission */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      {isEightDoors && (
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">🔥 ลูกไฟ:</span>
                          <button
                            type="button"
                            onClick={() => adjustShields(tid, -1)}
                            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-red-300 font-bold"
                          >
                            -1 🔥
                          </button>
                          <span className="font-mono font-bold text-white">{t.shields}</span>
                          <button
                            type="button"
                            onClick={() => adjustShields(tid, 1)}
                            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold"
                          >
                            +1 🔥
                          </button>
                        </div>
                      )}

                      {lmsState && (
                        <>
                          <div className="flex items-center gap-1">
                            <span className="text-slate-400">❤️:</span>
                            <button
                              type="button"
                              onClick={() => adjustLmsHearts(tid, -1)}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-red-300 font-bold"
                            >
                              -
                            </button>
                            <span className="font-mono font-bold text-rose-300">
                              {lmsState.isGhost ? '💀' : lmsState.hearts}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustLmsHearts(tid, 1)}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold"
                            >
                              +
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <span className="text-slate-400">ขั้น:</span>
                            <button
                              type="button"
                              onClick={() => adjustLmsStep(tid, -1)}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-red-300 font-bold"
                            >
                              -
                            </button>
                            <span className="font-mono font-bold text-amber-300">
                              {lmsState.step}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustLmsStep(tid, 1)}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold"
                            >
                              +
                            </button>
                          </div>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleKillingFloor(tid)}
                        className={`px-2 py-0.5 rounded font-bold border ${
                          t.isInKillingFloor || lmsState?.inKillingFloor
                            ? 'bg-red-600 text-white border-red-300'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        💀 ลานประหาร
                      </button>

                      {(sub || buzz) && (
                        <button
                          type="button"
                          onClick={() => clearTeamSubmission(tid)}
                          className="px-2 py-0.5 rounded bg-red-950 hover:bg-red-900 text-red-300 border border-red-700/60 font-bold"
                        >
                          ล้างคำตอบ
                        </button>
                      )}
                    </div>

                    {t.coins < 0 && (
                      <button
                        type="button"
                        onClick={() => adjustCoins(tid, Math.abs(t.coins), 'GM ล้างหนี้บาป')}
                        className="w-full py-1 rounded bg-amber-950/80 hover:bg-amber-900 border border-amber-500/80 text-amber-200 font-bold flex items-center justify-center gap-1 transition"
                      >
                        <span>✨ ล้างหนี้บาป (ปลดหนี้ {t.coins.toLocaleString()} ฿ เป็น 0)</span>
                      </button>
                    )}

                    {/* ====================================================
                        GAME-SPECIFIC ANSWER EDITORS FOR HOST TESTING
                    ==================================================== */}

                    {/* 0. LOBBY REGISTRATION OVERRIDE */}
                    {round.gameStage === 'LOBBY' && (
                      <div className="flex items-center justify-between gap-1.5 bg-slate-900/90 p-1.5 rounded-lg border border-slate-800">
                        <span className="text-[10px] text-slate-300">
                          สถานะ: {t.isRegistered ? '✅ ลงทะเบียนแล้ว' : '⏳ ยังไม่ลงทะเบียน'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            registerTeam(
                              tid,
                              t.name,
                              t.icon,
                              t.motto || 'พร้อมลุย!',
                              t.roster && t.roster.length > 0
                                ? t.roster
                                : ['สมาชิก 1', 'สมาชิก 2', 'สมาชิก 3', 'สมาชิก 4', 'สมาชิก 5']
                            )
                          }
                          className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px]"
                        >
                          ✅ จำลองลงทะเบียนแก๊งนี้
                        </button>
                      </div>
                    )}

                    {/* 1. GAME 1: THE POLL MINE (ALL 3 ROUNDS ONLINE — ACTIVE TURN ONLY) */}
                    {isEightDoors && (
                      <div className="space-y-1.5 bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-amber-300">
                            🚪 เลือกประตูแทน ({subRound === 'SUB3_POLARITY' ? 'ไล่จาก #12 ลงไป' : `โซนถูก #${safeMin}-#${safeMax}`}):
                          </span>
                          {snakeTurnTid === tid ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 text-[9px] font-black">
                              🔥 เทิร์นแก๊งนี้
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[9px]">
                              ⏳ รอ T{snakeTurnTid ? teams[snakeTurnTid]?.number : '?'}
                            </span>
                          )}
                        </div>

                        {t.shields <= 0 && !round.pollMineEliminatedTeams?.includes(tid) && (
                          <button
                            type="button"
                            onClick={() => bailoutNiceShield(tid)}
                            className="w-full py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px]"
                          >
                            🔥 จุดไฟคืนชีพ: แลก 500 ฿ รับ 2 🔥
                          </button>
                        )}

                        {snakeTurnTid === tid && pickBlockReason && (
                          <div className="text-[10px] font-bold text-amber-200">⏸️ {pickBlockReason}</div>
                        )}

                        <div className="grid grid-cols-4 gap-1">
                          {activeDoors.map((c, idx) => {
                            const rnk = c.rank ?? idx + 1;
                            const isSafe =
                              subRound === 'SUB3_POLARITY'
                                ? rnk === (round.pollMineExpectedRank ?? 12)
                                : rnk >= safeMin && rnk <= safeMax;
                            const pickedByThisTeam = snakePicks.some((p) => p.doorKey === c.key);
                            const canPick = snakeTurnTid === tid && !c.isOpened && !pickBlockReason;
                            return (
                              <button
                                key={c.key}
                                type="button"
                                disabled={!canPick}
                                onClick={() => submitPollMinePick(tid, c.key)}
                                className={`px-1.5 py-1 rounded font-mono text-[10px] font-bold border transition ${
                                  pickedByThisTeam
                                    ? 'bg-amber-400 text-slate-950 border-white'
                                    : c.isOpened
                                    ? 'bg-slate-950 text-slate-600 border-slate-800 line-through cursor-not-allowed'
                                    : !canPick
                                    ? 'bg-slate-900/50 text-slate-500 border-slate-800 cursor-not-allowed'
                                    : isSafe
                                    ? 'bg-emerald-950/80 hover:bg-emerald-600 text-emerald-200 border-emerald-600/60'
                                    : 'bg-rose-950/60 hover:bg-rose-600 text-rose-200 border-rose-700/60'
                                }`}
                                title={`ประตู ${idx + 1} (${c.key}): #${rnk}`}
                              >
                                {idx + 1}({c.key}) #{rnk}
                              </button>
                            );
                          })}
                        </div>

                        {snakePicks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => undoTeamSnakePick(tid)}
                            className="px-1.5 py-0.5 rounded bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-700 text-[10px] font-bold flex items-center gap-0.5"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>ยกเลิกบานล่าสุด</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* 2A. GAME 2: TIME TRAP PLACEMENT PHASE */}
                    {isChrono &&
                      chronoSub === 'CHRONO_SUB2_TRAP' &&
                      round.chronoPhase === 'TRAP_PLACEMENT' && (
                        <div className="space-y-1.5 bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-amber-300">
                              🪤 วางกับดักเวลา (โควตา {trapQuota} ลูก):
                            </span>
                            <span className="font-mono text-emerald-300">
                              วางแล้ว {placedSum}/{trapQuota}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {TEAM_ORDER.filter((targetTid) => targetTid !== tid).map(
                              (targetTid) => {
                                const currentOnTarget = placedByTeam[targetTid] || 0;
                                return (
                                  <button
                                    key={targetTid}
                                    type="button"
                                    onClick={() => {
                                      const nextCount =
                                        currentOnTarget >= Math.max(1, trapQuota)
                                          ? 0
                                          : currentOnTarget + 1;
                                      placeChronoTraps(tid, {
                                        ...placedByTeam,
                                        [targetTid]: nextCount,
                                      });
                                    }}
                                    className={`px-2 py-0.5 rounded font-bold text-[10px] border ${
                                      currentOnTarget > 0
                                        ? 'bg-amber-500 text-slate-950 border-white'
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                                    }`}
                                  >
                                    แกล้ง T{teams[targetTid].number} ({currentOnTarget} ลูก)
                                  </button>
                                );
                              }
                            )}
                            <button
                              type="button"
                              onClick={() => placeChronoTraps(tid, {})}
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 text-[10px]"
                            >
                              วาง 0 (ผ่าน)
                            </button>
                          </div>
                        </div>
                      )}

                    {/* 2B. GAME 2: YEAR INPUT (CLASSIC, TRAP YEAR GUESS, FAST FINGER) & GENERIC MODE_B_YEAR */}
                    {((isChrono &&
                      !(
                        chronoSub === 'CHRONO_SUB2_TRAP' &&
                        round.chronoPhase === 'TRAP_PLACEMENT'
                      )) ||
                      (!isChrono && round.inputMode === 'MODE_B_YEAR')) && (
                      <div className="space-y-1.5 bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-amber-300">
                            {chronoSub === 'CHRONO_SUB3_FAST_FINGER'
                              ? '⚡ ล็อก/แก้ปี Fast Finger:'
                              : '⏳ ส่ง/แก้ปีที่ทาย:'}
                          </span>
                          <span className="font-mono text-slate-400">
                            เฉลย: {round.targetYear}
                          </span>
                        </div>

                        {/* Game 2.3 Exclusive Chairs 1–10 */}
                        {isChrono && chronoSub === 'CHRONO_SUB3_FAST_FINGER' && (
                          <div className="grid grid-cols-5 gap-1">
                            {Array.from({ length: 10 }, (_, idx) => {
                              const chairNum = idx + 1;
                              const chairYear = (round.yearMin ?? 1990) + idx;
                              const ownerTid = TEAM_ORDER.find(
                                (otherTid) =>
                                  Number(submissions[otherTid]?.value) === chairYear
                              );
                              const isMine = ownerTid === tid;
                              const isTakenByOther = Boolean(ownerTid && ownerTid !== tid);
                              return (
                                <button
                                  key={chairNum}
                                  type="button"
                                  disabled={isTakenByOther}
                                  onClick={() => claimChronoYear(tid, chairYear)}
                                  className={`py-1 rounded font-mono font-bold text-[10px] border transition ${
                                    isMine
                                      ? 'bg-amber-400 text-slate-950 border-white'
                                      : isTakenByOther
                                      ? 'bg-slate-950 text-slate-600 border-slate-800 cursor-not-allowed'
                                      : 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-white border-slate-700'
                                  }`}
                                  title={`เก้าอี้ ${chairNum} (${chairYear})`}
                                >
                                  #{chairNum} ({chairYear})
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Quick Year Presets */}
                        <div className="flex flex-wrap gap-1">
                          {[
                            {
                              label: `🎯 ${round.targetYear}`,
                              val: round.targetYear,
                              cls: 'bg-emerald-900/80 text-emerald-200 border-emerald-600/60',
                            },
                            {
                              label: `+1 (${round.targetYear + 1})`,
                              val: round.targetYear + 1,
                              cls: 'bg-sky-900/80 text-sky-200 border-sky-600/60',
                            },
                            {
                              label: `-1 (${round.targetYear - 1})`,
                              val: round.targetYear - 1,
                              cls: 'bg-sky-900/80 text-sky-200 border-sky-600/60',
                            },
                            {
                              label: `+2 (${round.targetYear + 2})`,
                              val: round.targetYear + 2,
                              cls: 'bg-slate-800 text-slate-200 border-slate-700',
                            },
                            {
                              label: `-5 (${round.targetYear - 5})`,
                              val: round.targetYear - 5,
                              cls: 'bg-rose-950 text-rose-200 border-rose-700/60',
                            },
                          ].map((opt) => {
                            const isCurrent = Number(sub?.value) === opt.val;
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => {
                                  if (isChrono && chronoSub === 'CHRONO_SUB3_FAST_FINGER') {
                                    claimChronoYear(tid, opt.val);
                                  } else {
                                    submitTeamAnswer(tid, opt.val, undefined, { force: true });
                                  }
                                }}
                                className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] border transition ${
                                  isCurrent
                                    ? 'bg-amber-400 text-slate-950 border-white'
                                    : `${opt.cls} hover:bg-amber-400 hover:text-slate-950`
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        {/* Custom Year Direct Input */}
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={customYearInputs[tid] ?? ''}
                            onChange={(e) =>
                              setCustomYearInputs((prev) => ({
                                ...prev,
                                [tid]: e.target.value,
                              }))
                            }
                            placeholder={`พิมพ์ปี (เช่น ${round.targetYear})`}
                            className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-[11px] text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const parsed = Number(customYearInputs[tid]);
                              const finalYear = Number.isFinite(parsed) && customYearInputs[tid] !== ''
                                ? parsed
                                : round.targetYear;
                              if (isChrono && chronoSub === 'CHRONO_SUB3_FAST_FINGER') {
                                claimChronoYear(tid, finalYear);
                              } else {
                                submitTeamAnswer(tid, finalYear, undefined, { force: true });
                              }
                            }}
                            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px]"
                          >
                            💾 บันทึกปี
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 3. GAME 3: TOY FACTORY OVERRIDES */}
                    {isToyFactory && tf && currentTfPair && (
                      <div className="space-y-1.5 bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                        <div className="text-[10px] font-bold text-amber-300">
                          ⚙️ บทบาท:{' '}
                          {currentTfPair.sortingTeamId === tid
                            ? '🎯 เลือกกล่อง & 🧩 เรียงหน้าเวที'
                            : currentTfPair.holdingTeamId === tid
                            ? '🃏 แก๊งถือคำตอบ (60 วิ)'
                            : '😈 แก๊งแกล้ง (⚙️ ดับไฟนาฬิกา)'}
                        </div>

                        {currentTfPair.sortingTeamId === tid && tf.phase === 'TOPIC_SELECT' && (
                          <div className="flex flex-wrap gap-1">
                            {tfDatasets.slice(0, 5).map((ds, idx) => (
                              <button
                                key={ds.id}
                                type="button"
                                disabled={tf.usedDatasetIds.includes(ds.id)}
                                onClick={() => selectToyFactoryDataset(tid, ds.id, idx + 1)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  tf.selectedDatasetId === ds.id
                                    ? 'bg-amber-400 text-slate-950 border-white'
                                    : tf.usedDatasetIds.includes(ds.id)
                                    ? 'bg-slate-950 text-slate-600 border-slate-800 line-through'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                                }`}
                              >
                                กล่อง #{idx + 1}
                              </button>
                            ))}
                          </div>
                        )}

                        {currentTfPair.sortingTeamId !== tid &&
                          currentTfPair.holdingTeamId !== tid && (
                            <button
                              type="button"
                              disabled={
                                tf.phase !== 'ACTION' ||
                                (tf.blackoutUsedByTeams || []).includes(tid)
                              }
                              onClick={() => triggerToyFactoryBlackout(tid)}
                              className="w-full py-1 rounded bg-rose-700 hover:bg-rose-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black text-[10px]"
                            >
                              ⚙️ กดดับไฟนาฬิกาแทนแก๊งนี้ (-10 วิ ซ่อน)
                            </button>
                          )}
                      </div>
                    )}

                    {/* 4. GAME 4: LAST MAN STANDING SPECIFIC EDITORS */}
                    {isLms && lms && lmsState && (
                      <div className="space-y-1.5 bg-slate-900/90 p-2 rounded-lg border border-slate-800">
                        {/* 4A. Part 1 Trivia */}
                        {lms.phase === 'PART1_TRIVIA' && (
                          <div className="space-y-1">
                            {lmsState.isGhost ? (
                              <div className="text-[10px] text-indigo-300 font-bold">
                                👻 วิญญาณ (พักรอบคำถาม Part 1)
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="text-[10px] text-amber-300 font-bold">
                                  ✏️ ตอบคำถามแทน:
                                </span>
                                {round.choices.slice(0, round.choiceCount).map((c) => {
                                  const isSelected = String(sub?.value || '') === c.key;
                                  const isCorrect =
                                    Boolean(c.isCorrect) ||
                                    round.correctChoices.includes(c.key) ||
                                    currentLmsP1Q?.correctKey === c.key;
                                  return (
                                    <button
                                      key={c.key}
                                      type="button"
                                      onClick={() =>
                                        submitTeamAnswer(tid, c.key, undefined, { force: true })
                                      }
                                      className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] border transition ${
                                        isSelected
                                          ? 'bg-amber-400 text-slate-950 border-white'
                                          : isCorrect
                                          ? 'bg-emerald-950 text-emerald-300 border-emerald-500/70'
                                          : 'bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white border-slate-700'
                                      }`}
                                    >
                                      {c.key}
                                      {isCorrect ? '✓' : ''}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 4B. Part 1 Auto-Matched Killing Floor Minigames */}
                        {lms.phase === 'PART1_MINIGAME' && (
                          <div className="space-y-1.5">
                            {lms.activeMinigame === 'DEATH_DICE' && (
                              <div className="space-y-1.5">
                                {lmsState.inKillingFloor && !lmsState.isGhost ? (
                                  <>
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="text-[10px] text-amber-300 font-bold">
                                        🎲 แต้มเต๋า: {lms.teamDiceRolls?.[tid] ?? 'ยังไม่ทอย'}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={
                                          Boolean(lms.krampusRolled) ||
                                          lms.teamDiceRolls?.[tid] !== undefined
                                        }
                                        onClick={() =>
                                          lmsMinigameAction(tid, { subType: 'DEATH_DICE' })
                                        }
                                        className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-[10px]"
                                      >
                                        🎲 สุ่มทอยแทน
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      {[1, 2, 3, 4, 5, 6].map((n) => (
                                        <button
                                          key={n}
                                          type="button"
                                          disabled={Boolean(lms.krampusRolled)}
                                          onClick={() =>
                                            lmsMinigameAction(tid, {
                                              subType: 'DEATH_DICE',
                                              value: n,
                                            })
                                          }
                                          className={`flex-1 py-0.5 rounded text-[10px] font-mono font-black border disabled:opacity-40 ${
                                            lms.teamDiceRolls?.[tid] === n
                                              ? 'bg-amber-400 text-slate-950 border-white'
                                              : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-amber-400'
                                          }`}
                                        >
                                          {n}
                                        </button>
                                      ))}
                                    </div>
                                  </>
                                ) : (
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-[10px] text-purple-300 font-bold">
                                      🔮 โหวตมนต์นอกลาน:
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={Boolean(lms.krampusRolled)}
                                        onClick={() =>
                                          lmsMinigameAction(tid, {
                                            subType: 'DEATH_DICE_VOTE',
                                            modifier: 1,
                                          })
                                        }
                                        className={`px-2 py-0.5 rounded text-[10px] font-black disabled:opacity-40 ${
                                          lms.deathDiceSpectatorVotes?.[tid] === 1
                                            ? 'bg-rose-600 text-white'
                                            : 'bg-slate-800 text-rose-300 hover:bg-rose-900'
                                        }`}
                                      >
                                        🔥 +1
                                      </button>
                                      <button
                                        type="button"
                                        disabled={Boolean(lms.krampusRolled)}
                                        onClick={() =>
                                          lmsMinigameAction(tid, {
                                            subType: 'DEATH_DICE_VOTE',
                                            modifier: -1,
                                          })
                                        }
                                        className={`px-2 py-0.5 rounded text-[10px] font-black disabled:opacity-40 ${
                                          lms.deathDiceSpectatorVotes?.[tid] === -1
                                            ? 'bg-sky-600 text-white'
                                            : 'bg-slate-800 text-sky-300 hover:bg-sky-900'
                                        }`}
                                      >
                                        ❄️ -1
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {lms.activeMinigame === 'POISONED_WINE' && (
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="text-[10px] text-amber-300 font-bold">
                                  {lmsState.inKillingFloor && !lmsState.isGhost
                                    ? '🍷 เลือกดื่มแก้ว:'
                                    : '☠️ แก้วที่มีพิษทั้งโต๊ะ (สูงสุด 3):'}
                                </span>
                                {[1, 2, 3, 4].map((ch) => {
                                  const isFloorVictim =
                                    lmsState.inKillingFloor && !lmsState.isGhost;
                                  const picked = isFloorVictim
                                    ? lms.chalicePicks?.[tid] === ch
                                    : (lms.poisonedChalices || []).includes(ch);
                                  return (
                                    <button
                                      key={ch}
                                      type="button"
                                      onClick={() => {
                                        if (isFloorVictim) {
                                          lmsMinigameAction(tid, {
                                            subType: 'CHALICE_PICK',
                                            chalice: ch,
                                          });
                                        } else {
                                          const current = lms.poisonedChalices || [];
                                          const next = current.includes(ch)
                                            ? current.filter((x) => x !== ch)
                                            : [...current, ch].slice(-3);
                                          lmsMinigameAction(tid, {
                                            subType: 'POISON_SET',
                                            chalices: next,
                                          });
                                        }
                                      }}
                                      className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] border ${
                                        picked
                                          ? 'bg-amber-400 text-slate-950 border-white'
                                          : 'bg-slate-800 text-white border-slate-700'
                                      }`}
                                    >
                                      แก้ว #{ch}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {lms.activeMinigame === 'AMIDAKUJI' && lms.amidakuji && (
                              <div className="space-y-1">
                                {lmsState.inKillingFloor && !lmsState.isGhost ? (
                                  <div className="flex flex-wrap items-center gap-1">
                                    <span className="text-[10px] text-amber-300 font-bold">
                                      🪜 เลือกเส้น (1–6):
                                    </span>
                                    {Array.from({ length: AMIDAKUJI_LANES }, (_, i) => {
                                      const laneNum = i + 1;
                                      return (
                                        <button
                                          key={laneNum}
                                          type="button"
                                          onClick={() =>
                                            lmsMinigameAction(tid, {
                                              subType: 'AMIDAKUJI_PICK_LANE',
                                              lane: laneNum,
                                            })
                                          }
                                          className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] border ${
                                            lms.amidakuji?.lanePicks?.[tid] === laneNum
                                              ? 'bg-amber-400 text-slate-950 border-white'
                                              : 'bg-slate-800 text-white border-slate-700'
                                          }`}
                                        >
                                          เส้น {laneNum}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1">
                                      <span className="text-[10px] text-amber-300 font-bold">
                                        🪜 วางสะพาน (แถว):
                                      </span>
                                      {Array.from({ length: AMIDAKUJI_ROWS }, (_, r) => (
                                        <button
                                          key={r}
                                          type="button"
                                          onClick={() =>
                                            setAmidakujiRowDrafts((prev) => ({
                                              ...prev,
                                              [tid]: r,
                                            }))
                                          }
                                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border ${
                                            (amidakujiRowDrafts[tid] ?? 0) === r
                                              ? 'bg-sky-400 text-slate-950 border-white'
                                              : 'bg-slate-800 text-slate-300 border-slate-700'
                                          }`}
                                        >
                                          C{r + 1}
                                        </button>
                                      ))}
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {Array.from({ length: AMIDAKUJI_GAPS }, (_, g) => {
                                        const row = amidakujiRowDrafts[tid] ?? 0;
                                        const placed = lms.amidakuji?.teamRungs?.[tid];
                                        const isMine = placed?.row === row && placed?.gap === g;
                                        const otherTeamRungs = { ...(lms.amidakuji?.teamRungs || {}) };
                                        delete otherTeamRungs[tid];
                                        const combined = getCombinedAmidakujiRungs(
                                          lms.amidakuji?.rungs || [],
                                          otherTeamRungs
                                        );
                                        const canPlace = canPlaceAmidakujiRung(combined, row, g);
                                        return (
                                          <button
                                            key={g}
                                            type="button"
                                            disabled={!canPlace && !isMine}
                                            onClick={() =>
                                              lmsMinigameAction(tid, {
                                                subType: 'AMIDAKUJI_PLACE_RUNG',
                                                row,
                                                gap: g,
                                              })
                                            }
                                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border ${
                                              isMine
                                                ? 'bg-amber-400 text-slate-950 border-white'
                                                : !canPlace
                                                ? 'bg-slate-950 text-slate-600 border-slate-800 cursor-not-allowed'
                                                : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
                                            }`}
                                          >
                                            {g + 1}-{g + 2}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {lms.activeMinigame === 'DARE_VOTE' && (
                              <div className="flex items-center gap-1">
                                {lmsState.inKillingFloor && !lmsState.isGhost ? (
                                  <span className="text-[10px] text-rose-300 font-bold">
                                    ⚖️ กำลังรอผลโหวตชะตาจากแก๊งอื่น...
                                  </span>
                                ) : (
                                  <>
                                    <span className="text-[10px] text-amber-300 font-bold">
                                      โหวตชะตา:
                                    </span>
                                    {(['SPARE', 'EXECUTE'] as const).map((vote) => (
                                      <button
                                        key={vote}
                                        type="button"
                                        onClick={() =>
                                          lmsMinigameAction(tid, { subType: 'DARE_VOTE', vote })
                                        }
                                        className={`px-2.5 py-0.5 rounded font-bold text-[10px] border ${
                                          lms.dareVotes[tid] === vote
                                            ? 'bg-amber-400 text-slate-950 border-white'
                                            : 'bg-slate-800 text-white border-slate-700'
                                        }`}
                                      >
                                        {vote === 'SPARE' ? '🕊️ ไว้ชีวิต' : '🪓 ประหาร'}
                                      </button>
                                    ))}
                                  </>
                                )}
                              </div>
                            )}

                            {lms.activeMinigame === 'SPLIT_OR_STEAL' && (
                              <div className="flex items-center gap-1">
                                {lmsState.inKillingFloor && !lmsState.isGhost ? (
                                  <>
                                    <span className="text-[10px] text-amber-300 font-bold">
                                      เลือกว่าจะ:
                                    </span>
                                    {(['SPLIT', 'STEAL'] as const).map((choice) => (
                                      <button
                                        key={choice}
                                        type="button"
                                        onClick={() =>
                                          lmsMinigameAction(tid, {
                                            subType: 'SPLIT_STEAL',
                                            choice,
                                          })
                                        }
                                        className={`px-2.5 py-0.5 rounded font-bold text-[10px] border ${
                                          lms.splitStealPicks[tid] === choice
                                            ? 'bg-amber-400 text-slate-950 border-white'
                                            : 'bg-slate-800 text-white border-slate-700'
                                        }`}
                                      >
                                        {choice === 'SPLIT'
                                          ? '🤝 SPLIT (แบ่ง)'
                                          : '🗡️ STEAL (หักหลัง)'}
                                      </button>
                                    ))}
                                  </>
                                ) : (
                                  <span className="text-[10px] text-emerald-300 font-bold">
                                    🛡️ รอดอยู่โซนปลอดภัย
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 4C. Part 2 Asymmetric 2-vs-3 True/False Statements */}
                        {lms.phase === 'PART2_QUESTION' && currentLmsP2Q && (
                          <div className="space-y-1.5">
                            <div className="text-[10px] font-bold text-amber-300">
                              🪜 ตอบข้อถูกแทน ({isTeamTwoChoiceRestricted(lms, tid) ? 'เห็น 2 ข้อ' : '👻 เห็นครบ 3 ข้อ'}):
                            </div>
                            <div className="space-y-1">
                              {getPart2Statements(currentLmsP2Q).map((stmt, idx) => {
                                // Same statements as the team's own phone, which are the ones scored
                                const eligible = getPart2EligibleIndices(!isTeamTwoChoiceRestricted(lms, tid));
                                if (!eligible.includes(idx as 0 | 1 | 2)) {
                                  return (
                                    <div
                                      key={idx}
                                      className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-500 font-bold"
                                    >
                                      🔒 ข้อที่ {idx + 1}: ถูกปิดความมืด
                                    </div>
                                  );
                                }
                                const checked = Boolean(lmsPart2Drafts[tid]?.[idx]);
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() =>
                                      setLmsPart2Drafts((prev) => {
                                        const cur = [...(prev[tid] || [false, false, false])];
                                        cur[idx] = !cur[idx];
                                        return { ...prev, [tid]: cur };
                                      })
                                    }
                                    className={`w-full text-left px-2 py-1 rounded border text-[10px] flex items-center justify-between gap-1.5 ${
                                      checked
                                        ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200 font-bold'
                                        : 'bg-slate-800/80 border-slate-700 text-slate-300'
                                    }`}
                                  >
                                    <span className="truncate">
                                      {idx + 1}. {stmt.text}
                                    </span>
                                    <span className="shrink-0 font-mono">
                                      {checked ? '✓ จริง' : '✗ เท็จ'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const draft = lmsPart2Drafts[tid] || [false, false, false];
                                const checkedIndices = draft
                                  .map((v, i) => (v ? i : -1))
                                  .filter((i) => i >= 0);
                                submitTeamAnswer(
                                  tid,
                                  checkedIndices.length > 0 ? checkedIndices.join(',') : 'NONE',
                                  undefined,
                                  { force: true }
                                );
                              }}
                              className="w-full py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px]"
                            >
                              💾 ส่งคำตอบแทนแก๊งนี้
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* STANDARD MULTIPLE CHOICE EDITOR (MODE_A_CHOICE outside Poll Mine & LMS) */}
                    {round.inputMode === 'MODE_A_CHOICE' && !isEightDoors && !isLms && (
                      <div className="flex flex-wrap items-center gap-1 bg-slate-900/90 p-1.5 rounded-lg border border-slate-800">
                        <span className="text-slate-400 text-[10px] mr-1">✏️ แก้คำตอบ:</span>
                        {round.choices.slice(0, round.choiceCount).map((c) => {
                          const isSelected = String(sub?.value || '') === c.key;
                          const isCorrect =
                            Boolean(c.isCorrect) || round.correctChoices.includes(c.key);
                          return (
                            <button
                              key={c.key}
                              type="button"
                              onClick={() =>
                                submitTeamAnswer(tid, c.key, undefined, { force: true })
                              }
                              className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] border transition ${
                                isSelected
                                  ? 'bg-amber-400 text-slate-950 border-white'
                                  : isCorrect
                                  ? 'bg-emerald-950 text-emerald-300 border-emerald-500/70 hover:bg-emerald-500 hover:text-slate-950'
                                  : 'bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white border-slate-700'
                              }`}
                              title={isCorrect ? `ตัวเลือก ${c.key} (คำตอบที่ถูก ✓)` : `ตัวเลือก ${c.key}`}
                            >
                              {c.key}
                              {isCorrect ? '✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* BUZZER OVERRIDE */}
                    {round.inputMode === 'MODE_C_BUZZER' && (
                      <button
                        type="button"
                        onClick={() => pressTeamBuzzer(tid)}
                        className="w-full py-1 rounded bg-red-900/70 hover:bg-red-800 text-amber-200 font-bold"
                      >
                        🔔 กดกระดิ่งแทนแก๊ง {t.number}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. QUICK SCORE ADJUSTER & UNDO */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
            <Coins className="w-4 h-4" />
            <span>ปรับคะแนนด่วน</span>
          </div>
          <SafeActionButton
            type="button"
            loadingText="กำลัง Undo..."
            onClick={undoLastTransaction}
            disabled={transactions.length === 0}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-[11px] font-bold text-amber-300 border border-slate-700 flex items-center gap-1 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo ({transactions.length})</span>
          </SafeActionButton>
        </div>

        {/* Target Team Selector */}
        <div className="grid grid-cols-5 gap-1">
          {([...TEAM_ORDER, 'ALL'] as Array<TeamId | 'ALL'>).map((tid) => (
            <button
              key={tid}
              type="button"
              onClick={() => setSelectedCoinTeam(tid)}
              className={`py-1 rounded-lg text-[11px] font-mono font-black border transition ${
                selectedCoinTeam === tid
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              {tid === 'ALL' ? 'ALL' : `T${teams[tid].number}`}
            </button>
          ))}
        </div>

        {/* +100 / +300 / -100 / -300 Quick Buttons */}
        <div className="grid grid-cols-4 gap-1.5">
          {[100, 300, -100, -300].map((amt) => (
            <SafeActionButton
              key={amt}
              type="button"
              showSpinner={false}
              onClick={() =>
                adjustCoins(
                  selectedCoinTeam,
                  amt,
                  `GM ปรับ ${amt > 0 ? `+${amt}` : amt} ฿ (${
                    selectedCoinTeam === 'ALL' ? 'ทุกแก๊ง' : teams[selectedCoinTeam].name
                  })`
                )
              }
              className={`py-1.5 rounded-lg font-mono text-xs font-black border transition ${
                amt > 0
                  ? 'bg-emerald-950/90 hover:bg-emerald-800 border-emerald-600/60 text-emerald-300'
                  : 'bg-red-950/90 hover:bg-red-800 border-red-600/60 text-red-300'
              }`}
            >
              {amt > 0 ? `+${amt}` : amt}
            </SafeActionButton>
          ))}
        </div>

        {/* Custom Delta Input */}
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            value={customCoinInput}
            onChange={(e) => setCustomCoinInput(e.target.value)}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 font-mono text-xs text-white text-center"
            placeholder="จำนวน ฿"
          />
          <SafeActionButton
            type="button"
            showSpinner={false}
            onClick={() =>
              adjustCoins(
                selectedCoinTeam,
                Math.abs(Number(customCoinInput) || 0),
                'ปรับเพิ่มระบุจำนวนโดย GM'
              )
            }
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1"
            title="บวกตามจำนวนที่กรอก"
          >
            <Plus className="w-3.5 h-3.5" />
          </SafeActionButton>
          <SafeActionButton
            type="button"
            showSpinner={false}
            onClick={() =>
              adjustCoins(
                selectedCoinTeam,
                -Math.abs(Number(customCoinInput) || 0),
                'หักยอดระบุจำนวนโดย GM'
              )
            }
            className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1"
            title="ลบตามจำนวนที่กรอก"
          >
            <Minus className="w-3.5 h-3.5" />
          </SafeActionButton>
        </div>

        {transactions[0] && (
          <div className="text-[10px] text-slate-400 truncate bg-slate-950 rounded-lg px-2 py-1 border border-slate-800">
            ล่าสุด: {transactions[0].reason}
          </div>
        )}
      </div>
        </>
      )}

      {sidebarTab === 'MEDIA' && (
        <>
      {/* 4. QUICK BROADCAST */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        <div className="text-[11px] font-extrabold text-red-400 uppercase flex items-center gap-1.5">
          <AlertOctagon className="w-3.5 h-3.5" />
          <span>Quick Broadcast ขึ้นจอ /display</span>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={alertDraft}
            onChange={(e) => setAlertDraft(e.target.value)}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            placeholder="พิมพ์ข้อความประกาศ..."
          />
          <SafeActionButton
            type="button"
            showSpinner={false}
            onClick={() => triggerKrampusAlert(state.krampusAlertMessage ? null : alertDraft)}
            className={`px-3 py-1.5 rounded-xl font-black text-xs shrink-0 transition ${
              state.krampusAlertMessage
                ? 'bg-slate-700 hover:bg-slate-600 text-white'
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            {state.krampusAlertMessage ? 'ปิดประกาศ' : 'ยิงขึ้นจอ!'}
          </SafeActionButton>
        </div>

        <div className="flex flex-wrap gap-1">
          {QUICK_ALERTS.map((msg) => (
            <button
              key={msg}
              type="button"
              onClick={() => {
                setAlertDraft(msg);
                triggerKrampusAlert(msg);
              }}
              className="px-2 py-0.5 rounded bg-slate-950 hover:bg-red-950/60 border border-slate-800 text-[10px] text-slate-300 truncate max-w-full"
            >
              {msg}
            </button>
          ))}
        </div>
      </div>

      {/* 4B. MC SOUNDBOARD & FULL-SCREEN IMAGE LIGHTBOX OVERLAY */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-extrabold text-amber-300 uppercase flex items-center gap-1.5">
            <span>🎛️ MC Soundboard & Audio Master</span>
          </div>
          <button
            type="button"
            onClick={silenceAllAudio}
            className="px-2 py-0.5 rounded-lg bg-red-600 hover:bg-red-500 border border-white/50 text-[10px] font-black text-white cursor-pointer"
            title="หยุดเสียงค้างและปิดทั้ง BGM และ SFX ทันที"
          >
            🔇 ปิดเสียงทั้งหมดทันที
          </button>
        </div>

        {/* Separate BGM (Display Only) vs SFX Toggles */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={toggleBgm}
            className={`py-1.5 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              state.bgmEnabled !== false
                ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                : 'bg-slate-950 border-slate-800 text-slate-400'
            }`}
          >
            <span>{state.bgmEnabled !== false ? '🎵 BGM จอหลัก: เปิด' : '🔇 BGM จอหลัก: ปิด'}</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className={`py-1.5 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              state.soundEnabled
                ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                : 'bg-slate-950 border-slate-800 text-slate-400'
            }`}
          >
            <span>{state.soundEnabled ? '🔊 SFX เอฟเฟกต์: เปิด' : '🔇 SFX เอฟเฟกต์: ปิด'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => triggerSoundboardSfx('DRUMROLL')}
            className="py-1.5 px-2 rounded-xl bg-slate-950 hover:bg-amber-950/70 border border-amber-500/40 text-xs font-extrabold text-amber-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>🥁 รัวกลองลุ้น</span>
          </button>
          <button
            type="button"
            onClick={() => triggerSoundboardSfx('FANFARE')}
            className="py-1.5 px-2 rounded-xl bg-slate-950 hover:bg-emerald-950/70 border border-emerald-500/40 text-xs font-extrabold text-emerald-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>🎺 แตรชัยชนะ</span>
          </button>
          <button
            type="button"
            onClick={() => triggerSoundboardSfx('KRAMPUS_LAUGH')}
            className="py-1.5 px-2 rounded-xl bg-slate-950 hover:bg-purple-950/70 border border-purple-500/40 text-xs font-extrabold text-purple-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>👹 เสียงหัวเราะปีศาจ</span>
          </button>
          <button
            type="button"
            onClick={() => triggerSoundboardSfx('FAIL_HORN')}
            className="py-1.5 px-2 rounded-xl bg-slate-950 hover:bg-rose-950/70 border border-rose-500/40 text-xs font-extrabold text-rose-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>❌ แตรแป้ก/พลาด</span>
          </button>
        </div>

        {/* Full-Screen Image Lightbox Overlay Controller (Great for Game 3 or Visual Clues) */}
        <div className="pt-2 border-t border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-sky-300">
              🖼️ ขึ้นรูปโจทย์ / รูปเฉลยเต็มจอบน /display
            </span>
            {state.imageOverlayUrl && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black animate-pulse">
                กำลังโชว์รูปบนจอ
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              {
                label: '🖼️ โชว์รูปโผ ครม.',
                url: '/images/game3-cabinet-poll.jpg',
                caption: 'โผ ครม. ล่าสุด (#1–#12)',
              },
              {
                label: '🦔 โชว์รูปลาบูบู้ทุเรียน',
                url: '/images/labubu-durian.jpg',
                caption: 'ลาบูบู้ทุเรียน!',
              },
            ].map((preset) => {
              const isShowing = state.imageOverlayUrl === preset.url;
              return (
                <SafeActionButton
                  key={preset.url}
                  type="button"
                  showSpinner={false}
                  onClick={() => {
                    if (isShowing) {
                      setImageOverlay(null);
                    } else {
                      setImageUrlDraft(preset.url);
                      setImageCaptionDraft(preset.caption);
                      setImageOverlay(preset.url, preset.caption);
                    }
                  }}
                  className={`py-1.5 px-2 rounded-xl font-black text-[11px] border transition cursor-pointer ${
                    isShowing
                      ? 'bg-emerald-500 text-slate-950 border-white shadow'
                      : 'bg-slate-950 hover:bg-sky-950/70 text-sky-200 border-sky-500/40'
                  }`}
                >
                  {isShowing ? '✅ กำลังโชว์ (กดปิด)' : preset.label}
                </SafeActionButton>
              );
            })}
          </div>
          <input
            type="text"
            value={imageUrlDraft}
            onChange={(e) => setImageUrlDraft(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            placeholder="วาง URL รูปภาพ หรือ /assets/art/..."
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              value={imageCaptionDraft}
              onChange={(e) => setImageCaptionDraft(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              placeholder="คำอธิบายใต้ภาพ..."
            />
            <SafeActionButton
              type="button"
              showSpinner={false}
              onClick={() =>
                setImageOverlay(
                  state.imageOverlayUrl ? null : imageUrlDraft || '/assets/art/bg-game3-toy.webp',
                  imageCaptionDraft
                )
              }
              className={`px-3 py-1.5 rounded-xl font-black text-xs shrink-0 transition cursor-pointer ${
                state.imageOverlayUrl
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              }`}
            >
              {state.imageOverlayUrl ? 'ปิดรูปบนจอ' : 'โชว์รูปเต็มจอ!'}
            </SafeActionButton>
          </div>
        </div>
      </div>

      {/* 4C. AUTO-CHECKPOINT / GM TIME MACHINE */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-extrabold text-emerald-300 uppercase flex items-center gap-1.5">
            <span>⏪ จุดเซฟย้อนเวลา (GM Time Machine)</span>
          </div>
          <button
            type="button"
            onClick={() => saveCheckpoint()}
            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] cursor-pointer transition"
          >
            + เซฟจุดนี้ทันที
          </button>
        </div>
        {checkpoints.length === 0 ? (
          <div className="text-[11px] text-slate-400 bg-slate-950 rounded-xl p-2 text-center border border-slate-800">
            ระบบจะเซฟอัตโนมัติทุกครั้งก่อนกดเริ่มจับเวลาหรือจบเกมหลัก (สูงสุด 6 จุดล่าสุด)
          </div>
        ) : (
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {checkpoints.map((cp) => (
              <div
                key={cp.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-white truncate">{cp.label}</div>
                  <div className="text-[10px] font-mono text-slate-400">
                    {new Date(cp.timestamp).toLocaleTimeString('th-TH')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => restoreCheckpoint(cp.id)}
                  className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] shrink-0 cursor-pointer transition"
                >
                  ⏪ ย้อนกลับ
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. ANTI-SPOOFING TEAM SESSION TOKENS & SECURITY MONITOR (OPT-IN) */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5">
              <span>🛡️ ล็อก Token ประจำแก๊ง (กันสวมรอย)</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isTokenLockOn
                ? 'เปิดอยู่: ผู้เล่นต้องสแกน QR รายแก๊งที่มี Token เท่านั้น'
                : 'ปิดอยู่ (แนะนำ): ผู้เล่นทุกเครื่องเข้า /play กดส่งคำตอบได้ทันที'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleTeamTokenLock(!isTokenLockOn)}
            className={`px-3 py-1.5 rounded-xl text-xs font-black border shrink-0 transition ${
              isTokenLockOn
                ? 'bg-emerald-500 text-slate-950 border-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
            }`}
          >
            {isTokenLockOn ? 'เปิดล็อกอยู่' : 'ปิดล็อก (อิสระ)'}
          </button>
        </div>

        {isTokenLockOn && (
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {TEAM_ORDER.map((tid) => {
              const t = teams[tid];
              const token = state.teamSessionTokens?.[tid] || '------';
              return (
                <div
                  key={tid}
                  className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 flex items-center justify-between gap-1.5"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-300 truncate">
                      {t.icon} {t.name}
                    </div>
                    <div className="font-mono text-xs font-black text-amber-300 tracking-wider">
                      {token}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => unlockTeamDevice(tid)}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-[10px] font-black text-amber-300 border border-amber-500/40 shrink-0 transition"
                    title="ปลดล็อกเครื่องเดิม & สุ่ม Token ใหม่ทันที"
                  >
                    🔓 ปลดล็อกเครื่อง
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {state.securityWarnings && state.securityWarnings.length > 0 && (
          <div className="rounded-xl bg-red-950/90 border border-red-500/60 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-red-300 uppercase">
                ⚠️ บล็อกคำสั่งที่ Token ไม่ถูกต้อง ({state.securityWarnings.length})
              </span>
              <button
                type="button"
                onClick={clearSecurityWarnings}
                className="text-[10px] font-bold text-red-200 hover:text-white underline"
              >
                ล้างประวัติ
              </button>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1">
              {state.securityWarnings.slice(0, 6).map((w) => (
                <div
                  key={w.id}
                  className="text-[10px] text-red-100 bg-black/40 rounded px-2 py-1 font-mono"
                >
                  [{teams[w.teamId]?.name || w.teamId}] {w.actionType}: {w.reason}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </aside>
  );
};
