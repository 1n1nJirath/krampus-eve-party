import React, { useEffect, useState } from 'react';
import { EyeOff, Skull } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { getActiveTeamIds } from '../../data/initialData';
import { getQuestionsForMode } from '../../logic/questionModeLogic';
import { GREED_TAX_AFTER_ROUND } from '../../logic/lastManLogic';
import { getDeathDiceReadiness, getPart2QuestionByIndex, getPart2Statements, cleanPart2ClueText } from '../../logic/game4';
import { LastManMinigameId } from '../../types/game';
import { useGallowsShow } from '../../utils/useGallowsShow';
import { useStairsShow } from '../../utils/useStairsShow';
import { SafeActionButton } from '../SafeActionButton';
import { RoundStepperBar } from './RoundStepperBar';
import { ShowDirectorBar } from './ShowDirectorBar';

const ALL_MINIGAMES: Array<{ id: LastManMinigameId; label: string }> = [
  { id: 'DEATH_DICE', label: '🎲 ลูกเต๋ามรณะ' },
  { id: 'POISONED_WINE', label: '🍷 ถ้วยยาพิษ' },
  { id: 'AMIDAKUJI', label: '🪜 บันไดผี' },
  { id: 'DARE_VOTE', label: '⚖️ โหวตประหาร' },
  { id: 'SPLIT_OR_STEAL', label: '🤝 แบ่งหรือแย่ง' },
];

interface Game4LmsWorkspaceProps {
  onGoToFinale: () => void;
}

export const Game4LmsWorkspace: React.FC<Game4LmsWorkspaceProps> = ({ onGoToFinale }) => {
  const {
    state,
    startLastManStandingGame,
    prepareLastManPart1Round,
    startLastManPart1Trivia,
    revealLastManPart1Trivia,
    autoResolveMiseryPull,
    enterLastManBlackMarket,
    enterLastManMinigamePoster,
    enterLastManMinigameRules,
    enterLastManMinigame,
    rollKrampusDeathDice,
    revealLastManMinigame,
    openLastManAmidakujiSummary,
    advanceFromLastManMinigame,
    collectLastManGreedTax,
    startLastManPart2Escape,
    openLastManPart2StaircasePreview,
    openLastManPart2Question,
    revealLastManPart2Question,
    nextLastManPart2Question,
    updateLastManPart1Question,
    updateLastManPart2Question,
    finishLastManStandingGame,
    lmsMinigameAction,
    updateRoundConfig,
    startTimer,
    lockRound,
    revealRound,
    resetRoundSubmissions,
  } = useGame();
  const isGallowsShow = useGallowsShow(state.round);
  const isStairsShow = Boolean(useStairsShow(state.round, state.teams)?.isRunning);

  const { round, teams } = state;
  const isOnAir = round.gameStage === 'TRIVIA_MURDER' && Boolean(round.lastMan);
  const isFreestyleOnAir =
    round.gameStage === 'TRIVIA_MURDER' && !round.lastMan && round.id.startsWith('free-');
  const lms = round.lastMan;
  const fallbackBank = getQuestionsForMode(state.gameMode || 'live');
  const p1List = state.lastManPart1Questions || fallbackBank.lastManPart1Questions;
  const p2List = state.lastManPart2Questions || fallbackBank.lastManPart2Questions;
  const active = getActiveTeamIds(teams);

  const isPart2Phase = Boolean(
    lms && (lms.phase.startsWith('PART2_') || lms.phase === 'CHAMPION')
  );
  const [subTab, setSubTab] = useState<'PART1' | 'PART2' | 'EDIT'>(
    isPart2Phase ? 'PART2' : 'PART1'
  );

  useEffect(() => {
    // Follow the game when it changes part, but let the Host open the other tab in between.
    setSubTab((tab) => (tab === 'EDIT' ? tab : isPart2Phase ? 'PART2' : 'PART1'));
  }, [isPart2Phase]);

  const currentP1Q = lms ? p1List[(lms.part1Round - 1) % p1List.length] : p1List[0];
  const currentP2Q = lms
    ? getPart2QuestionByIndex(p2List, lms.part2QuestionIndex, lms.part2QuestionOrder)
    : p2List[0];

  return (
    <div className="space-y-4">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skull className="w-5 h-5 text-rose-400" />
          <h2 className="text-base md:text-lg font-black text-white">
            เกมที่ 4: The Last Man Standing
          </h2>
          {isOnAir && lms && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400 text-rose-200 text-[10px] font-mono font-black">
              {lms.phase} • R{lms.part1Round}/5
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('PART1')}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              subTab === 'PART1'
                ? 'bg-rose-500 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            ⚔️ Part 1: ลานประหาร
          </button>
          <button
            type="button"
            onClick={() => setSubTab('PART2')}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              subTab === 'PART2'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            🪜 Part 2: บันได 25 ขั้น
          </button>
          <button
            type="button"
            onClick={() => setSubTab('EDIT')}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              subTab === 'EDIT'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            📝 Edit Questions
          </button>
        </div>
      </div>

      {subTab !== 'EDIT' && (!isOnAir || !lms) ? (
        <div className="space-y-4">
          {isFreestyleOnAir && (
            <div className="space-y-3 rounded-2xl bg-slate-900 border border-amber-500/50 p-4">
              <div className="text-xs font-mono font-black text-amber-300 uppercase">
                ⚡ FREESTYLE ON AIR • {round.title}
              </div>
              <RoundStepperBar
                activeStep={
                  round.status === 'IDLE' ? 2 : round.status === 'REVEALED' ? 4 : 3
                }
                step1={{
                  label: '1. Standby / ล้างคำตอบ',
                  onClick: resetRoundSubmissions,
                }}
                step2={{
                  label: '2. ▶️ เปิดโจทย์ & จับเวลา',
                  disabled: round.status === 'ACTIVE',
                  onClick: () => startTimer(),
                }}
                step3={{
                  label:
                    round.status === 'ACTIVE'
                      ? '3. ⏸️ ล็อกคำตอบ'
                      : '3. ✨ เฉลย & คิดคะแนน',
                  disabled: round.status === 'IDLE' || round.status === 'REVEALED',
                  onClick: round.status === 'ACTIVE' ? lockRound : () => revealRound(),
                }}
                step4={{
                  label: '4. ⏭️ รอบถัดไป (Standby)',
                  onClick: resetRoundSubmissions,
                }}
              />
            </div>
          )}
          <div className="rounded-2xl bg-rose-950/35 border-2 border-rose-500/60 p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-base font-black text-white">
                พร้อมเริ่มเกมที่ 4: The Last Man Standing (ตัดสินแชมป์ค่าย)
              </div>
              <p className="text-xs text-slate-300 mt-1">
                กดเพื่อเปิดประกาศ Krampus Twist และแจกหัวใจ 3 ดวงให้ทุกแก๊ง (เริ่มต้นในโหมด 🟡 STANDBY)
              </p>
            </div>
            <SafeActionButton
              type="button"
              loadingText="กำลังเริ่มเกมที่ 4..."
              onClick={startLastManStandingGame}
              className="px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm shadow-lg transition shrink-0"
            >
              💀 เริ่มเกมที่ 4 (Krampus Twist + 3 ❤️)
            </SafeActionButton>
          </div>
        </div>
      ) : subTab !== 'EDIT' && lms ? (
        <div className="space-y-4">
          {/* Compact 4-Team Survival Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {active.map((tid) => {
              const ts = lms.teamStates?.[tid] ?? {
                hearts: 3,
                isGhost: false,
                inKillingFloor: false,
                mirrorShield: false,
                activeCurse: null,
                jetpacks: 0,
                step: 0,
              };
              const t = teams?.[tid];
              if (!t) return null;
              return (
                <div
                  key={tid}
                  className={`rounded-xl p-2.5 border text-xs ${
                    ts.isGhost
                      ? 'bg-slate-950 border-purple-500/60'
                      : ts.inKillingFloor
                      ? 'bg-red-950/60 border-red-500'
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-black text-white truncate">
                      {t.icon} {t.name}
                    </span>
                    <span className="font-mono text-[11px] text-amber-300 font-bold shrink-0">
                      {t.coins}฿
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 text-rose-300">
                      {ts.isGhost ? '👻 วิญญาณ' : `❤️${ts.hearts}/3`}
                    </span>
                    {!ts.isGhost && ts.inKillingFloor && (
                      <span className="px-1.5 py-0.5 rounded bg-red-600 text-white">💀 ประหาร</span>
                    )}
                    {isPart2Phase && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-800 text-emerald-100">
                        🪜{ts.step}/25
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Non-Repeating Minigames Tracker Pill Bar */}
          {!isPart2Phase && (
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-black text-amber-300">
                🎮 มินิเกมที่ใช้ไปแล้ว ({(lms.usedMinigames || []).length}/5):
              </span>
              {ALL_MINIGAMES.map((m) => {
                const used = (lms.usedMinigames || []).includes(m.id);
                const isCurrent = lms.activeMinigame === m.id;
                return (
                  <span
                    key={m.id}
                    className={`px-2 py-0.5 rounded-full font-bold border ${
                      isCurrent
                        ? 'bg-amber-400 text-slate-950 border-white font-black'
                        : used
                        ? 'bg-slate-950 text-slate-500 border-slate-800 line-through'
                        : 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    {m.label}
                  </span>
                );
              })}
            </div>
          )}

          {/* ================= PART 1 TAB ================= */}
          {subTab === 'PART1' && (() => {
            const isTriviaStandby =
              lms.phase === 'KRAMPUS_TWIST' ||
              (lms.phase === 'PART1_TRIVIA' && round.status === 'IDLE');
            const isTriviaLive =
              lms.phase === 'PART1_TRIVIA' && round.status === 'ACTIVE';
            const isTriviaLocked =
              lms.phase === 'PART1_TRIVIA' && round.status === 'LOCKED';

            const activeStep: 1 | 2 | 3 | 4 = isTriviaStandby
              ? 2
              : lms.phase === 'PART1_MINIGAME_REVEAL' ||
                lms.phase === 'PART1_GREED_TAX' ||
                (lms.phase === 'PART1_TRIVIA_REVEAL' && !lms.activeMinigame)
              ? 4
              : 3;

            const step3Config = (() => {
              if (isTriviaLive || isTriviaLocked) {
                return {
                  label: isTriviaLive ? '3. ⏸️ ล็อกคำตอบรอบนี้' : '3. ✨ เฉลย & จับคู่มินิเกม',
                  sublabel: isTriviaLive
                    ? 'ปิดรับคำตอบก่อนกดเฉลย'
                    : 'ตัดสินผู้รอด / เลือกมินิเกมอัตโนมัติตามจำนวนแก๊ง',
                  onClick: isTriviaLive ? lockRound : revealLastManPart1Trivia,
                };
              }
              if (lms.phase === 'PART1_TRIVIA_REVEAL' && lms.activeMinigame) {
                return {
                  label: `3. 🎬 เปิดตัวมินิเกม (${lms.activeMinigame})`,
                  sublabel: 'เปิดโปสเตอร์เปิดตัวมินิเกมบนจอใหญ่',
                  onClick: enterLastManMinigamePoster,
                };
              }
              if (lms.phase === 'PART1_MINIGAME_POSTER' && lms.activeMinigame) {
                return {
                  label: `4. 📖 แสดงกติกามินิเกม (${lms.activeMinigame})`,
                  sublabel: 'เปิดสไลด์กติกาก่อนเริ่มมินิเกม',
                  onClick: enterLastManMinigameRules,
                };
              }
              if (lms.phase === 'MINIGAME_RULES' && lms.activeMinigame) {
                return {
                  label: `5. ⚔️ เริ่มเล่นมินิเกม (${lms.activeMinigame})`,
                  sublabel: 'เริ่มจับเวลามินิเกม 60 วินาที',
                  onClick: enterLastManMinigame,
                };
              }
              if (lms.phase === 'PART1_TRIVIA_REVEAL' && !lms.activeMinigame) {
                return {
                  label: '3. 🎉 รอดยกห้อง (+100 ฿ ทุกแก๊ง)',
                  sublabel: 'ไม่มีแก๊งตกลานประหาร • กด Step 4 ไปต่อได้เลย',
                  disabled: true,
                  onClick: () => {},
                };
              }
              if (lms.phase === 'PART1_MINIGAME') {
                return {
                  label: '3. ⚖️ เฉลยมินิเกม & ตัดสิน ❤️',
                  sublabel:
                    lms.activeMinigame === 'DEATH_DICE' && lms.krampusDiceRoll === null
                      ? 'อย่าลืมทอยเต๋า Krampus ก่อนกด!'
                      : 'อัปเดตหัวใจและเคลียร์ลานประหาร',
                  onClick: revealLastManMinigame,
                };
              }
              return {
                label: '3. ✓ จบรอบย่อยแล้ว',
                sublabel: 'กด Step 4 เพื่อไปรอบถัดไป',
                disabled: true,
                onClick: () => {},
              };
            })();

            const isTaxNext =
              lms.part1Round === GREED_TAX_AFTER_ROUND && lms.phase !== 'PART1_GREED_TAX';
            const step4Config =
              lms.part1Round < 5
                ? {
                    label: `4. ⏭️ รอบที่ ${lms.part1Round + 1}/5 (Standby)`,
                    sublabel: 'โหลดคำถามรอบถัดไปในโหมดซ่อนโจทย์',
                    onClick: advanceFromLastManMinigame,
                  }
                : {
                    label: '4. 🪜 เข้าสู่ช่วงที่ 2 (25 ขั้น)',
                    sublabel: 'แปลง 500 ฿ = +1 ขั้น (สูงสุด +5) ➔ เริ่มช่วงหนีตาย',
                    onClick: startLastManPart2Escape,
                  };

            return (
              <div className="space-y-4">
                {/* Shared ShowDirectorBar for Game 4 Part 1 */}
                {(() => {
                  const p1Phases = [
                    { id: 'TRIVIA', label: '1. Trivia' },
                    { id: 'TRIVIA_REVEAL', label: '2. เฉลย Trivia' },
                    { id: 'MINIGAME_POSTER', label: '3. โปสเตอร์เปิดตัว' },
                    { id: 'MINIGAME_RULES', label: '4. กติกามินิเกม' },
                    { id: 'MINIGAME', label: '5. เริ่มมินิเกม' },
                    { id: 'MINIGAME_REVEAL', label: '6. เฉลยมินิเกม' },
                  ];
                  const curP1 =
                    lms.phase === 'PART1_MINIGAME_REVEAL' || lms.phase === 'PART1_GREED_TAX'
                      ? 'MINIGAME_REVEAL'
                      : lms.phase === 'PART1_MINIGAME'
                      ? 'MINIGAME'
                      : lms.phase === 'MINIGAME_RULES'
                      ? 'MINIGAME_RULES'
                      : lms.phase === 'PART1_MINIGAME_POSTER'
                      ? 'MINIGAME_POSTER'
                      : lms.phase === 'PART1_TRIVIA_REVEAL'
                      ? 'TRIVIA_REVEAL'
                      : 'TRIVIA';
                  const curIdx = p1Phases.findIndex((p) => p.id === curP1);

                  const isDeathDiceActive =
                    lms.phase === 'PART1_MINIGAME' && lms.activeMinigame === 'DEATH_DICE';
                  const diceReadiness = isDeathDiceActive ? getDeathDiceReadiness(state) : null;

                  let p1NextLabel = '▶ 1. เปิดคำถาม Trivia (ยังไม่เปิดชอยส์)';
                  let p1NextAction: () => void = () =>
                    updateRoundConfig({
                      status: 'IDLE',
                      questionPreviewOpen: true,
                      isTimerRunning: false,
                      timerStartedAt: null,
                      timerEndAt: null,
                      lastMan: { ...lms, phase: 'PART1_TRIVIA' },
                    });
                  let p1NextDisabled = false;
                  if (lms.phase === 'PART1_TRIVIA' && round.status === 'IDLE') {
                    p1NextLabel = '▶ 2. เปิดชอยส์ & จับเวลา';
                    p1NextAction = startLastManPart1Trivia;
                  } else if (
                    lms.phase === 'PART1_TRIVIA' &&
                    (round.status === 'ACTIVE' || round.status === 'LOCKED')
                  ) {
                    p1NextLabel = '▶ เฉลย Trivia & จับคู่มินิเกม';
                    p1NextAction = revealLastManPart1Trivia;
                  } else if (lms.phase === 'PART1_TRIVIA_REVEAL' && lms.activeMinigame) {
                    p1NextLabel = `▶ เปิดตัวมินิเกม (${lms.activeMinigame})`;
                    p1NextAction = enterLastManMinigamePoster;
                  } else if (lms.phase === 'PART1_MINIGAME_POSTER' && lms.activeMinigame) {
                    p1NextLabel = `▶ แสดงกติกามินิเกม (${lms.activeMinigame})`;
                    p1NextAction = enterLastManMinigameRules;
                  } else if (lms.phase === 'MINIGAME_RULES' && lms.activeMinigame) {
                    p1NextLabel = `▶ เริ่มเล่นมินิเกม (${lms.activeMinigame})`;
                    p1NextAction = enterLastManMinigame;
                  } else if (isDeathDiceActive && diceReadiness) {
                    p1NextLabel = diceReadiness.canRollKrampusDice
                      ? '🎲 เปิดเต๋าผู้เล่น & ปลดโซ่เต๋า Krampus'
                      : '🔒 รอทอยเต๋า & โหวตมนต์ครบ (หรือกด ⏩ จบเวลา)';
                    p1NextAction = rollKrampusDeathDice;
                    p1NextDisabled = !diceReadiness.canRollKrampusDice;
                  } else if (lms.phase === 'PART1_MINIGAME' && lms.activeMinigame === 'DARE_VOTE' && lms.dareTieBreakerActive) {
                    p1NextLabel = '🎡 หมุนกงล้อวัดดวงชี้ชะตา!';
                    p1NextAction = revealLastManMinigame;
                  } else if (lms.phase === 'PART1_MINIGAME') {
                    p1NextLabel = '▶ เฉลยมินิเกม & ตัดสิน ❤️';
                    p1NextAction = revealLastManMinigame;
                  } else if (
                    lms.phase === 'PART1_MINIGAME_REVEAL' &&
                    lms.activeMinigame === 'AMIDAKUJI' &&
                    lms.amidakuji &&
                    !lms.amidakuji.showSummary
                  ) {
                    p1NextLabel = '📊 เปิดหน้าสรุปผล (ใครโดนอะไร)';
                    p1NextAction = openLastManAmidakujiSummary;
                  } else if (
                    lms.phase === 'PART1_MINIGAME_REVEAL' ||
                    lms.phase === 'PART1_GREED_TAX' ||
                    (lms.phase === 'PART1_TRIVIA_REVEAL' && !lms.activeMinigame)
                  ) {
                    p1NextLabel = isTaxNext
                      ? '💸 เก็บภาษีคนรวย (ครึ่งของส่วนที่เกิน 1,000 ฿)'
                      : lms.part1Round < 5
                        ? `▶ ไปรอบที่ ${lms.part1Round + 1}/5`
                        : '▶ เข้าสู่ช่วงที่ 2 (บันได 25 ขั้น)';
                    p1NextAction = isTaxNext
                      ? collectLastManGreedTax
                      : lms.part1Round < 5
                      ? advanceFromLastManMinigame
                      : startLastManPart2Escape;
                  }

                  if (isGallowsShow) {
                    p1NextLabel = '⏳ รอดูผลบนจอใหญ่ก่อน';
                    p1NextDisabled = true;
                  }

                  const livingTeams = active.filter((tid) => !lms.teamStates?.[tid]?.isGhost);
                  const missingTrivia = livingTeams.filter((tid) => !state.submissions?.[tid]).length;
                  let p1ConfirmWarning: string | null = null;
                  if (
                    lms.phase === 'PART1_TRIVIA' &&
                    round.status === 'ACTIVE' &&
                    round.isTimerRunning !== false &&
                    missingTrivia > 0
                  ) {
                    p1ConfirmWarning = `เหลืออีก ${missingTrivia} แก๊งยังไม่ส่งคำตอบ`;
                  } else if (
                    lms.phase === 'PART1_MINIGAME' &&
                    !isDeathDiceActive &&
                    round.isTimerRunning !== false
                  ) {
                    p1ConfirmWarning = 'มินิเกมกำลังจับเวลาอยู่';
                  }

                  const p1StatusBadge =
                    isDeathDiceActive && diceReadiness
                      ? `แก๊งบนลานทอยแล้ว ${diceReadiness.rolledKfTeams.length}/${diceReadiness.kfTeams.length} · แก๊งนอกลานโหวตแล้ว ${diceReadiness.votedSpectatorTeams.length}/${diceReadiness.spectatorTeams.length}`
                      : `Part 1 · รอบ ${lms.part1Round}/5`;

                  return (
                    <ShowDirectorBar
                      phases={p1Phases.map((p, idx) => ({
                        ...p,
                        active: idx === curIdx,
                        done: idx < curIdx,
                      }))}
                      nextLabel={p1NextLabel}
                      onNext={p1NextAction}
                      nextDisabled={p1NextDisabled}
                      confirmWarning={p1ConfirmWarning}
                      statusBadge={p1StatusBadge}
                    />
                  );
                })()}

                {/* Round Selector Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 3, 4, 5].map((rNum) => (
                      <SafeActionButton
                        key={rNum}
                        type="button"
                        showSpinner={false}
                        onClick={() => prepareLastManPart1Round(rNum)}
                        className={`px-3 py-1 rounded-lg text-xs font-black border transition ${
                          lms.part1Round === rNum
                            ? 'bg-rose-600 text-white border-white shadow'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        รอบ {rNum}/5 (Standby)
                      </SafeActionButton>
                    ))}
                  </div>

                  <SafeActionButton
                    type="button"
                    showSpinner={false}
                    onClick={() => {
                      if (window.confirm('รีเซ็ตเกมที่ 4 กลับไป Krampus Twist ตั้งแต่รอบ 1? ถ้าเริ่มบันไดไปแล้ว เงินที่แลกเป็นขั้นจะคืนให้ทุกแก๊ง')) {
                        startLastManStandingGame();
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 text-xs font-bold"
                  >
                    🔄 รีเซ็ตเกมที่ 4
                  </SafeActionButton>
                </div>

                {/* Direct Phase Override Strip + Host Question Preview */}
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <EyeOff className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-mono font-black text-amber-300 uppercase">
                        HOST PREVIEW • คำถามช่วงที่ 1 รอบ {lms.part1Round}/5
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <SafeActionButton
                        type="button"
                        showSpinner={false}
                        onClick={enterLastManMinigame}
                        className="px-2 py-0.5 rounded bg-red-900/70 hover:bg-red-800 text-red-200 border border-red-500/50 font-bold"
                      >
                        ⚔️ มินิเกม
                      </SafeActionButton>
                    </div>
                  </div>

                  {currentP1Q && (
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                      <div className="text-sm font-black text-white">{currentP1Q.questionText}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {currentP1Q.choices.map((c) => (
                          <div
                            key={c.key}
                            className={`px-2.5 py-1.5 rounded-lg border ${
                              c.key === currentP1Q.correctKey
                                ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-black'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            {c.key}. {c.label} {c.key === currentP1Q.correctKey ? '✓' : ''}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {lms.phase === 'PART1_MINIGAME' &&
                    (lms.activeMinigame === 'DEATH_DICE' ||
                      lms.activeMinigame === 'SPLIT_OR_STEAL') && (
                      <div className="rounded-xl bg-slate-950 border border-amber-500/40 p-3 space-y-2">
                        <div className="text-[11px] font-black text-amber-300">
                          👀 โหวต / ทายผลของแก๊งนอกลาน (Proxy Control):
                        </div>
                        <div className="space-y-1.5">
                          {active
                            .filter(
                              (tid) =>
                                lms.teamStates?.[tid]?.isGhost || !lms.teamStates?.[tid]?.inKillingFloor
                            )
                            .map((tid) => (
                              <div
                                key={tid}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-900 rounded-lg px-2.5 py-1.5"
                              >
                                <span className="font-bold text-white">
                                  {teams[tid].icon} แก๊ง {teams[tid].number}
                                </span>
                                {lms.activeMinigame === 'DEATH_DICE' ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        lmsMinigameAction(tid, {
                                          subType: 'DEATH_DICE_VOTE',
                                          modifier: 1,
                                        })
                                      }
                                      className={`px-2 py-1 rounded font-black text-[11px] ${
                                        lms.deathDiceSpectatorVotes?.[tid] === 1
                                          ? 'bg-rose-600 text-white'
                                          : 'bg-slate-800 text-rose-300'
                                      }`}
                                    >
                                      🔥 +1
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        lmsMinigameAction(tid, {
                                          subType: 'DEATH_DICE_VOTE',
                                          modifier: -1,
                                        })
                                      }
                                      className={`px-2 py-1 rounded font-black text-[11px] ${
                                        lms.deathDiceSpectatorVotes?.[tid] === -1
                                          ? 'bg-sky-600 text-white'
                                          : 'bg-slate-800 text-sky-300'
                                      }`}
                                    >
                                      ❄️ -1
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1">
                                    {(
                                      [
                                        { id: 'ALL_SPLIT', label: '🤝 แบ่งหมด' },
                                        { id: 'MIXED', label: '🗡️ มีคนหักหลัง' },
                                        { id: 'ALL_STEAL', label: '💥 แย่งหมด' },
                                      ] as const
                                    ).map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() =>
                                          lmsMinigameAction(tid, {
                                            subType: 'SPLIT_STEAL_PREDICT',
                                            prediction: opt.id,
                                          })
                                        }
                                        className={`px-2 py-1 rounded font-black text-[10px] ${
                                          lms.splitStealPredictions?.[tid] === opt.id
                                            ? 'bg-amber-400 text-black'
                                            : 'bg-slate-800 text-slate-300'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                  {lms.killFeed.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-slate-800">
                      <div className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                        Kill Feed ล่าสุด:
                      </div>
                      {lms.killFeed.slice(0, 4).map((kf) => (
                        <div key={kf.id} className="text-xs text-slate-300 truncate">
                          {kf.icon} {kf.message}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ================= PART 2 TAB ================= */}
          {subTab === 'PART2' && (() => {
            const isIntroPhase =
              lms.phase === 'PART2_INTRO' || lms.phase === 'PART2_CLUE';
            const isPreviewPhase = lms.phase === 'PART2_STAIRCASE_PREVIEW';
            const isQIdle = lms.phase === 'PART2_QUESTION' && round.status === 'IDLE';
            const isQActive = lms.phase === 'PART2_QUESTION' && round.status === 'ACTIVE';
            const isQLocked = lms.phase === 'PART2_QUESTION' && round.status === 'LOCKED';
            const isP2Revealed = lms.phase === 'PART2_REVEAL';
            const isChamp = lms.phase === 'CHAMPION';

            return (
              <div className="space-y-4">
                {!isPart2Phase && (
                  <div className="rounded-xl bg-amber-950/50 border border-amber-400/70 p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-200">
                      ยังอยู่ในช่วงที่ 1 — กดปุ่มเพื่อแปลงเงินคงเหลือเป็นแต้มต่อ (500 ฿ = +1 ขั้น, สูงสุด +5) และเริ่มบันได 25 ขั้น
                    </span>
                    <SafeActionButton
                      type="button"
                      loadingText="กำลังเริ่มช่วงที่ 2..."
                      onClick={startLastManPart2Escape}
                      className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
                    >
                      🪜 เริ่มช่วงที่ 2: บันได 25 ขั้น!
                    </SafeActionButton>
                  </div>
                )}

                {/* Shared ShowDirectorBar for Game 4 Part 2 */}
                {(() => {
                  const p2Phases = [
                    { id: 'INTRO', label: '1. กติกา & จุดเริ่ม' },
                    { id: 'PREVIEW', label: '2. ตำแหน่งบนบันได' },
                    { id: 'QUESTION', label: '3. จับเวลาตอบ' },
                    { id: 'REVEAL', label: '4. เฉลย & Krampus' },
                  ];
                  const curP2 =
                    isChamp || isP2Revealed
                      ? 'REVEAL'
                      : isQActive || isQLocked || isQIdle
                      ? 'QUESTION'
                      : isPreviewPhase
                      ? 'PREVIEW'
                      : 'INTRO';
                  const curIdx = p2Phases.findIndex((p) => p.id === curP2);

                  let p2NextLabel = '▶ เปิดคำถาม & เริ่มจับเวลา';
                  let p2NextAction = openLastManPart2Question;
                  if (!isPart2Phase) {
                    // Opening a question from here would skip the money-to-steps head start
                    p2NextLabel = '🪜 เริ่มช่วงที่ 2: แปลงเงินเป็นขั้น';
                    p2NextAction = startLastManPart2Escape;
                  } else if (isIntroPhase) {
                    p2NextLabel = '▶ ดูตำแหน่งเริ่มต้นบนบันไดจริง';
                    p2NextAction = openLastManPart2StaircasePreview;
                  } else if (isPreviewPhase) {
                    p2NextLabel = '▶ เปิดคำถามข้อที่ 1 (เริ่มจับเวลา)';
                    p2NextAction = openLastManPart2Question;
                  } else if (isQActive || isQLocked) {
                    p2NextLabel = '▶ เฉลย & เดินหน้า (+Krampus)';
                    p2NextAction = revealLastManPart2Question;
                  } else if (isP2Revealed) {
                    p2NextLabel = '▶ ข้อถัดไป';
                    p2NextAction = nextLastManPart2Question;
                  } else if (isChamp) {
                    p2NextLabel = '▶ ไปหน้า Finale ฉลองแชมป์!';
                    p2NextAction = onGoToFinale;
                  }

                  const missingP2 = active.filter((tid) => !state.submissions?.[tid]).length;
                  const isPart1Finished =
                    lms.part1Round >= 5 &&
                    (lms.phase === 'PART1_MINIGAME_REVEAL' ||
                      (lms.phase === 'PART1_TRIVIA_REVEAL' && !lms.activeMinigame));
                  const p2ConfirmWarning = !isPart2Phase
                    ? isPart1Finished
                      ? null
                      : `ลานประหารยังไม่จบ (รอบ ${lms.part1Round}/5)`
                    : (isQActive || isQLocked) && round.isTimerRunning !== false && missingP2 > 0
                      ? `เหลืออีก ${missingP2} แก๊งยังไม่ส่งคำตอบ`
                      : isStairsShow
                      ? 'บนจอยังวิ่งขึ้นบันไดไม่จบ'
                      : null;

                  return (
                    <ShowDirectorBar
                      phases={p2Phases.map((p, idx) => ({
                        ...p,
                        active: idx === curIdx,
                        done: idx < curIdx,
                      }))}
                      nextLabel={p2NextLabel}
                      onNext={p2NextAction}
                      confirmWarning={p2ConfirmWarning}
                      statusBadge={`Part 2 · ข้อ ${(lms.part2QuestionIndex || 0) + 1}`}
                    />
                  );
                })()}

                {/* 0-25 Staircase Progress Visualizer */}
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-white">
                      🪜 สถานะบันไดหนีตาย (เกมที่ 4 · พาร์ทที่ 2 · ข้อที่ {lms.part2QuestionIndex + 1})
                    </span>
                    <span className="px-2 py-0.5 rounded bg-red-950 border border-red-500/60 text-red-300 font-mono font-bold">
                      👹 Krampus อยู่ขั้น: {lms.krampusStep}/25
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {active.map((tid) => {
                      const ts = lms.teamStates?.[tid] ?? {
                        hearts: 3,
                        isGhost: false,
                        inKillingFloor: false,
                        mirrorShield: false,
                        activeCurse: null,
                        jetpacks: 0,
                        step: 0,
                      };
                      const t = teams?.[tid];
                      if (!t) return null;
                      const pct = Math.min(100, (ts.step / 25) * 100);
                      return (
                        <div key={tid} className="flex items-center gap-2 text-xs">
                          <span className="w-28 truncate font-bold text-slate-200">
                            {t.icon} {t.name}
                          </span>
                          <div className="flex-1 h-4 rounded-full bg-slate-950 border border-slate-800 overflow-hidden relative">
                            <div
                              className={`h-full transition-all ${
                                ts.isGhost ? 'bg-purple-600' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-16 text-right font-mono font-bold text-amber-300">
                            {ts.step}/25
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Part 2 Host Question Preview & Live Submission Status */}
                {currentP2Q && (() => {
                  const previewStmts = getPart2Statements(currentP2Q);
                  const cleanClue = cleanPart2ClueText(currentP2Q.clueText);
                  return (
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-black text-amber-300">
                        HOST CHEAT SHEET • เฉลยข้อที่ {lms.part2QuestionIndex + 1} (เลือกเฉพาะข้อที่ใช่)
                      </span>
                      {isP2Revealed && (
                        <span className="text-xs font-bold text-emerald-300">
                          ✓ เฉลยข้อนี้แล้ว
                        </span>
                      )}
                    </div>
                    {cleanClue && (
                      <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 font-bold">
                        💡 คำใบ้: {cleanClue}
                      </div>
                    )}
                    <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-black text-white">
                      ❓ {currentP2Q.questionText}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      {previewStmts.map((st, idx) => {
                        const matched = Boolean(st.isMatch ?? st.isTrue);
                        return (
                          <div
                            key={st.index}
                            className={`p-2.5 rounded-xl border space-y-1 ${
                              matched
                                ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100 font-black'
                                : 'bg-rose-950/35 border-rose-500/40 text-rose-200/90'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px]">
                              <span className="font-mono font-black">
                                ข้อ {idx + 1} {idx === 2 ? '(👻 วิญญาณ)' : ''}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded font-black ${
                                  matched ? 'bg-emerald-500 text-slate-950' : 'bg-rose-800/80 text-rose-100'
                                }`}
                              >
                                {matched ? '✓ ใช่ (ต้องเลือก)' : '✕ ไม่ใช่ (ไม่ต้องเลือก)'}
                              </span>
                            </div>
                            <div className="text-xs font-bold">{st.text}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Live Team Submission Status */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {active.map((tid) => {
                        const t = state.teams[tid];
                        const ts = lms.teamStates?.[tid];
                        const sub = state.submissions?.[tid];
                        let statusText = '⏳ ยังไม่ยืนยัน';
                        let isConfirmed = false;
                        if (sub && !sub.isAutoTimeout) {
                          isConfirmed = true;
                          const raw = String(sub.value ?? '').trim();
                          if (raw === 'NONE' || raw === '[]' || raw === '') {
                            statusText = '✅ ยืนยันแล้ว: ไม่เลือกเลย';
                          } else {
                            const nums = raw
                              .split(',')
                              .map((n) => Number(n.trim()) + 1)
                              .filter((n) => !Number.isNaN(n))
                              .sort((a, b) => a - b);
                            statusText =
                              nums.length > 0
                                ? `✅ ยืนยันแล้ว: ข้อ ${nums.join(', ')}`
                                : '✅ ยืนยันแล้ว: ไม่เลือกเลย';
                          }
                        }
                        return (
                          <div
                            key={tid}
                            className={`rounded-xl px-2.5 py-2 border text-[11px] ${
                              isConfirmed
                                ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                                : 'bg-slate-950 border-slate-800 text-slate-400'
                            }`}
                          >
                            <div className="font-black text-white flex items-center justify-between">
                              <span>
                                {t.icon} แก๊ง {t.number}
                              </span>
                              <span className="text-[10px]">
                                {ts?.isGhost ? '👻 3 ข้อ' : '🕯️ 2 ข้อ'}
                              </span>
                            </div>
                            <div className="font-bold mt-0.5 truncate">{statusText}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  );
                })()}
              </div>
            );
          })()}
        </div>
      ) : (
        /* EDIT QUESTIONS SUB-TAB */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5 max-h-[65vh] overflow-y-auto">
            <h3 className="text-xs font-black text-rose-300 uppercase">
              📝 แก้ไขโจทย์ช่วงที่ 1 ({p1List.length} ข้อ • 4 ตัวเลือก + รูปภาพ)
            </h3>
            {p1List.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2"
              >
                <div className="text-xs font-black text-amber-300">รอบที่ {idx + 1}</div>
                <input
                  type="text"
                  value={q.questionText}
                  onChange={(e) =>
                    updateLastManPart1Question(q.id, { questionText: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  placeholder="คำถาม..."
                />
                <input
                  type="text"
                  value={q.imageUrl || ''}
                  onChange={(e) =>
                    updateLastManPart1Question(q.id, { imageUrl: e.target.value })
                  }
                  className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
                  placeholder="URL รูปภาพประกอบ (ไม่บังคับ)..."
                />
                <div className="grid grid-cols-2 gap-1.5">
                  {q.choices.map((c) => (
                    <div key={c.key} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateLastManPart1Question(q.id, { correctKey: c.key })}
                        className={`px-2 py-1 rounded text-[10px] font-black ${
                          q.correctKey === c.key
                            ? 'bg-emerald-500 text-black'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {c.key}
                      </button>
                      <input
                        type="text"
                        value={c.label}
                        onChange={(e) =>
                          updateLastManPart1Question(q.id, {
                            choices: q.choices.map((x) =>
                              x.key === c.key ? { ...x, label: e.target.value } : x
                            ),
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] text-white"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5 max-h-[65vh] overflow-y-auto">
            <h3 className="text-xs font-black text-emerald-300 uppercase">
              🪜 แก้ไขโจทย์ช่วงที่ 2 (บันได 25 ขั้น • เลือกเฉพาะข้อที่ใช่ · 3 ตัวเลือก)
            </h3>
            {p2List.map((q, idx) => {
              const editStmts = getPart2Statements(q);
              return (
              <div
                key={q.id}
                className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-300">ข้อที่ {idx + 1}</span>
                  <div className="flex items-center gap-1 text-[11px] text-slate-300">
                    <span>เวลา (วิ):</span>
                    <input
                      type="number"
                      min={10}
                      max={180}
                      value={q.durationSeconds}
                      onChange={(e) =>
                        updateLastManPart2Question(q.id, {
                          durationSeconds: Math.max(10, Number(e.target.value) || 30),
                        })
                      }
                      className="w-14 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-center text-white"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={cleanPart2ClueText(q.clueText)}
                  onChange={(e) =>
                    updateLastManPart2Question(q.id, {
                      clueText: cleanPart2ClueText(e.target.value),
                    })
                  }
                  className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-amber-200"
                  placeholder="คำใบ้ 1 บรรทัด (ไม่บังคับ · ไม่ต้องพิมพ์คำว่า คำใบ้:)..."
                />
                <input
                  type="text"
                  value={q.questionText}
                  onChange={(e) =>
                    updateLastManPart2Question(q.id, { questionText: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  placeholder="หัวข้อคำถามสั้นๆ..."
                />
                <div className="grid grid-cols-1 gap-1.5">
                  {editStmts.map((st, sIdx) => {
                    const matched = Boolean(st.isMatch ?? st.isTrue);
                    return (
                      <div key={st.index} className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const nextMatch = !matched;
                            const nextStmts = editStmts.map((x) =>
                              x.index === st.index
                                ? { ...x, isMatch: nextMatch, isTrue: nextMatch }
                                : x
                            );
                            updateLastManPart2Question(q.id, { statements: nextStmts });
                          }}
                          className={`px-2 py-1 rounded text-[10px] font-black shrink-0 cursor-pointer transition ${
                            matched
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-rose-900/80 text-rose-100 border border-rose-500/40'
                          }`}
                          title="สลับ ใช่ (ต้องเลือก) / ไม่ใช่ (ไม่ต้องเลือก)"
                        >
                          {matched ? '✓ ใช่ (ต้องเลือก)' : '✕ ไม่ใช่'}
                        </button>
                        <input
                          type="text"
                          value={st.text}
                          onChange={(e) => {
                            const nextText = e.target.value;
                            const nextStmts = editStmts.map((x) =>
                              x.index === st.index ? { ...x, text: nextText } : x
                            );
                            const nextChoices = (q.choices || []).map((c, cIdx) =>
                              cIdx === sIdx ? { ...c, label: nextText } : c
                            );
                            updateLastManPart2Question(q.id, {
                              statements: nextStmts,
                              choices: nextChoices,
                            });
                          }}
                          className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] text-white"
                          placeholder={`ตัวเลือกที่ ${sIdx + 1}${sIdx === 2 ? ' (เฉพาะวิญญาณ)' : ''}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
