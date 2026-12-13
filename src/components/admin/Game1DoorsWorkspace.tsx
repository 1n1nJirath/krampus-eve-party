import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, DoorOpen, EyeOff, Gavel, Lock, Map, RotateCcw, Shuffle, Trash2, Unlock, Zap } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { getSuggestedSafeRange, TEAM_ORDER } from '../../data/initialData';
import {
  canRevealCurrentRound,
  getNextGame1SubRound,
  getNormalizedChairAssignments,
  scoreGame13ChairAssignment,
} from '../../logic/adminFlowLogic';
import { EightDoorsSubRound, TeamId } from '../../types/game';
import { SafeActionButton } from '../SafeActionButton';
import { ShowDirectorBar } from './ShowDirectorBar';
import { appendQ3MissedDoorLog, Q3MissedDoorLogEntry } from '../../logic/pollMine';

interface Game1DoorsWorkspaceProps {
  onShowFeedback: (lines: string[]) => void;
  onAdvanceToGame2: () => void;
}

export const Game1DoorsWorkspace: React.FC<Game1DoorsWorkspaceProps> = ({
  onShowFeedback,
  onAdvanceToGame2,
}) => {
  const {
    state,
    getAuthoritativeNow,
    switchEightDoorsSubRound,
    switchChronoSubRound,
    finishEightDoorsGame,
    resolveSubRound2Auction,
    updateRoundConfig,
    updateChoiceOption,
    toggleDoorOpened,
    shuffleDoors,
    loadPreset,
    openQuestionPreview,
    startTimer,
    advanceGame1SnakeTurn,
    lockRound,
    revealRound,
    resetRoundSubmissions,
    adjustCoins,
    adjustShields,
    bailoutNiceShield,
    toggleOfflineChairTeam,
    clearAllOfflineChairs,
    calculateAndAwardOfflineChairs,
    setGame1DoorRevealMode,
    saveGame1PresetEdits,
    resetGame1PresetsToDefault,
    revealAllDoors,
    submitPollMinePick,
    setGame1TurnDuration,
  } = useGame();

  const { round, presets, teams } = state;
  const [subTab, setSubTab] = useState<'LIVE' | 'EDIT'>('LIVE');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => getAuthoritativeNow());
  const [q3MissedLog, setQ3MissedLog] = useState<Q3MissedDoorLogEntry[]>([]);

  useEffect(() => {
    setQ3MissedLog([]);
  }, [round.id]);

  useEffect(() => {
    setQ3MissedLog((prev) => appendQ3MissedDoorLog(prev, round));
  }, [round.pollMineLastTurnOutcome, round.eightDoorsSubRound, round.choices]);

  useEffect(() => {
    if (round.status !== 'ACTIVE') return;
    setNowMs(getAuthoritativeNow());
    const id = setInterval(() => setNowMs(getAuthoritativeNow()), 500);
    return () => clearInterval(id);
  }, [round.status, getAuthoritativeNow]);

  const [manualOpen, setManualOpen] = useState(false);
  const isOnAir = round.gameStage === 'POLL_MINE' && round.inputMode === 'MODE_A_CHOICE';
  const subRound: EightDoorsSubRound = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const nextSub = getNextGame1SubRound(subRound);
  const revealCheck = canRevealCurrentRound(state, nowMs);

  const suggested = getSuggestedSafeRange(round.choiceCount, subRound);
  const safeMin = round.safeRankMin ?? suggested.min;
  const safeMax = round.safeRankMax ?? suggested.max;
  const snakeOrder = round.snakeDraftOrder || [];
  const snakeIdx = round.snakeDraftIndex ?? 0;
  const currentSnakeTeam =
    (subRound === 'SUB1_SURVIVAL' ||
      subRound === 'SUB2_SNAKE_DRAFT' ||
      subRound === 'SUB3_POLARITY') &&
    round.status === 'ACTIVE' &&
    snakeIdx < snakeOrder.length
      ? teams[snakeOrder[snakeIdx]]
      : null;
  const activeTurnTeamId =
    snakeOrder.length > 0 ? snakeOrder[snakeIdx % snakeOrder.length] : null;
  const activeChoices = round.choices.slice(0, round.choiceCount);
  const unrankedCount = activeChoices.filter((c) => !c.rank || c.rank <= 0).length;
  const openedTargetsCount = activeChoices.filter(
    (c) => c.isOpened && (c.rank ?? 0) >= safeMin && (c.rank ?? 0) <= safeMax
  ).length;
  const openedTrapsCount = activeChoices.filter(
    (c) => c.isOpened && ((c.rank ?? 0) < safeMin || (c.rank ?? 0) > safeMax)
  ).length;
  const questionNum = subRound === 'SUB3_POLARITY' ? 3 : subRound === 'SUB2_SNAKE_DRAFT' ? 2 : 1;

  const game1Presets = presets.filter((p) => p.gameStage === 'POLL_MINE');

  const handleAssignDoorRank = (doorKey: string, newRank: number) => {
    const nextChoices = round.choices.map((c) => {
      if (c.key === doorKey) {
        const isSafe = newRank >= 1 && newRank >= safeMin && newRank <= safeMax;
        return {
          ...c,
          rank: newRank,
          isCorrect: isSafe,
          isTrap: newRank >= 1 ? !isSafe : false,
        };
      }
      // If another door already had this exact rank (>0), reset that other door to 0 so ranks never collide
      if (newRank > 0 && c.rank === newRank) {
        return {
          ...c,
          rank: 0,
          isCorrect: false,
          isTrap: false,
        };
      }
      return c;
    });
    const correctChoices = nextChoices
      .slice(0, round.choiceCount)
      .filter((c) => (c.rank ?? 0) >= 1 && (c.rank ?? 0) >= safeMin && (c.rank ?? 0) <= safeMax)
      .map((c) => c.key);
    const trapChoices = nextChoices
      .slice(0, round.choiceCount)
      .filter((c) => (c.rank ?? 0) >= 1 && !correctChoices.includes(c.key))
      .map((c) => c.key);
    updateRoundConfig({
      choices: nextChoices,
      correctChoices,
      trapChoices,
    });
  };

  const handleReveal = () => {
    const res = revealRound();
    if (res?.summary && res.summary.length > 0) {
      onShowFeedback(res.summary);
    }
  };

  const handleNext = () => {
    if (nextSub) {
      switchEightDoorsSubRound(nextSub);
    } else {
      finishEightDoorsGame();
    }
  };

  const activeStep: 1 | 2 | 3 | 4 =
    !isOnAir || round.status === 'IDLE' || Boolean(round.doorZoomPaused)
      ? 2
      : round.status === 'REVEALED'
      ? 4
      : 3;

  return (
    <div className="space-y-4">
      {/* Workspace Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <DoorOpen className="w-5 h-5 text-amber-400" />
          <h2 className="text-base md:text-lg font-black text-white">
            เกมที่ 1: The Doors of Doom ({round.choiceCount} ประตู)
          </h2>
          {isOnAir && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-[10px] font-mono font-black">
              ON AIR
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('LIVE')}
            className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
              subTab === 'LIVE'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            🎮 Live Control
          </button>
          <button
            type="button"
            onClick={() => setSubTab('EDIT')}
            className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
              subTab === 'EDIT'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            📝 Edit Questions
          </button>
        </div>
      </div>

      {/* On-Air Mismatch Banner */}
      {!isOnAir && (
        <div className="rounded-2xl bg-amber-950/50 border-2 border-amber-400/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black text-amber-300">
              หน้าจอ /display กำลังอยู่ที่ {round.gameStage} (ยังไม่ได้โหลดเกมที่ 1)
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              กดปุ่มด้านขวาเพื่อสลับจอ /display มาเตรียมความพร้อมในโหมด 🟡 STANDBY (ซ่อนโจทย์)
            </p>
          </div>
          <SafeActionButton
            type="button"
            loadingText="กำลังโหลดเกมที่ 1..."
            onClick={() => switchEightDoorsSubRound('SUB1_SURVIVAL')}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow transition shrink-0"
          >
            📡 โหลดเกมที่ 1 ขึ้นจอ (เข้าโหมด STANDBY)
          </SafeActionButton>
        </div>
      )}

      {subTab === 'LIVE' ? (
        <div className="space-y-4">
          {/* Guided ShowDirectorBar */}
          {isOnAir && (() => {
            const g1Phases = [
              { id: 'IDLE', label: '1. จอโถงประตูปิด' },
              { id: 'PREVIEW', label: '2. เปิดโจทย์ & ชอยส์' },
              { id: 'ACTIVE', label: '3. จับเวลาวนคิว' },
              { id: 'REVEALED', label: '4. เฉลยอันดับทั้งหมด' },
            ];
            const curId =
              round.status === 'REVEALED'
                ? 'REVEALED'
                : round.status === 'ACTIVE' || round.status === 'LOCKED'
                ? 'ACTIVE'
                : round.questionPreviewOpen
                ? 'PREVIEW'
                : 'IDLE';
            const curIdx = g1Phases.findIndex((p) => p.id === curId);

            let g1NextLabel = '▶ เปิดโจทย์ & ตัวเลือก';
            let g1NextAction = openQuestionPreview;
            let g1ConfirmWarning: string | null = null;

            if (round.briefingOpen) {
              g1NextLabel = '▶ ปิดสไลด์กติกา & เข้าข้อนี้';
              g1NextAction = () => updateRoundConfig({ briefingOpen: false });
            } else if (round.doorZoomPaused) {
              g1NextLabel = `▶ ให้กลุ่มถัดไปตอบ (${currentSnakeTeam ? `Team ${currentSnakeTeam.number}` : 'Next'})`;
              g1NextAction = advanceGame1SnakeTurn;
            } else if (curId === 'PREVIEW') {
              g1NextLabel = `▶ เริ่มจับเวลาเทิร์น (${round.durationSeconds || 25} วิ)`;
              g1NextAction = () => startTimer();
            } else if (curId === 'ACTIVE') {
              g1NextLabel = '▶ เฉลยอันดับทั้งหมด';
              g1NextAction = handleReveal;
              if (round.isTimerRunning !== false) {
                g1ConfirmWarning = 'กำลังจับเวลาวนคิวอยู่';
              }
            } else if (curId === 'REVEALED') {
              g1NextLabel = nextSub ? '▶ ไปข้อถัดไป' : '▶ จบห้อง 1 กลับแผนที่ (ไปห้อง 2)';
              g1NextAction = handleNext;
            }

            return (
              <ShowDirectorBar
                phases={g1Phases.map((p, idx) => ({
                  ...p,
                  active: idx === curIdx,
                  done: idx < curIdx,
                }))}
                nextLabel={g1NextLabel}
                onNext={g1NextAction}
                confirmWarning={g1ConfirmWarning}
                statusBadge={
                  activeTurnTeamId
                    ? `คิว: Team ${teams[activeTurnTeamId]?.number}`
                    : undefined
                }
              />
            );
          })()}

          {/* Collapsible Manual Jump & Turn Settings (Emergency Recovery Only) */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-black text-slate-300 hover:bg-slate-800/70 cursor-pointer"
            >
              <span>🔧 ข้ามข้อ / เลือกข้อด้วยมือ &amp; เวลาต่อตา ({round.durationSeconds || 25} วิ)</span>
              {manualOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {manualOpen && (
              <div className="p-3.5 space-y-3 border-t border-slate-800">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {(
                    [
                      {
                        sub: 'SUB1_SURVIVAL' as EightDoorsSubRound,
                        tag: 'ข้อที่ 1 (Top 5)',
                        title: 'Cyclic Turn 1→2→3→4 (#1–#5)',
                        subText: 'ถูก +200 ฿, +1 🔥 / พลาด -1 🔥 / 7 กับดัก -200 ฿ ทุกทีม',
                      },
                      {
                        sub: 'SUB2_SNAKE_DRAFT' as EightDoorsSubRound,
                        tag: 'ข้อที่ 2 (Middle 5)',
                        title: 'Cyclic Continue (#3–#7)',
                        subText: 'เริ่มต่อจากทีมถัดไป! ระวัง #1–#2 คือกับดัก',
                      },
                      {
                        sub: 'SUB3_POLARITY' as EightDoorsSubRound,
                        tag: 'ข้อที่ 3 (Final Online)',
                        title: 'Sequential #12 ➔ #1 (เล่นบนมือถือ)',
                        subText: 'เริ่มต่อจากทีมถัดไป! ผิด -1 🔥 & ปิดกลับ • เหลือ <3 บานตกรอบ',
                      },
                    ] as const
                  ).map((item) => {
                    const active = isOnAir && subRound === item.sub;
                    return (
                      <SafeActionButton
                        key={item.sub}
                        type="button"
                        showSpinner={false}
                        onClick={() => switchEightDoorsSubRound(item.sub)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          active
                            ? 'bg-emerald-950/70 border-emerald-400 text-white shadow'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-[10px] font-mono font-black text-amber-300">{item.tag}</div>
                        <div className="text-xs font-extrabold mt-0.5">{item.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{item.subText}</div>
                      </SafeActionButton>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                    <span>⏱️ เวลาต่อตา:</span>
                    {([20, 25, 30] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setGame1TurnDuration(sec)}
                        className={`px-2.5 py-1 rounded-lg font-mono font-black border transition cursor-pointer ${
                          round.durationSeconds === sec
                            ? 'bg-amber-400 text-slate-950 border-white'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {sec} วิ
                      </button>
                    ))}
                    {subRound === 'SUB3_POLARITY' && (
                      <span className="ml-2 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-black">
                        เป้าหมาย: #{round.pollMineExpectedRank ?? 12}
                      </span>
                    )}
                  </div>

                  {round.status === 'ACTIVE' && snakeOrder.length > 0 && (
                    <SafeActionButton
                      type="button"
                      showSpinner={false}
                      onClick={() => {
                        const activeTid = snakeOrder[snakeIdx % snakeOrder.length];
                        if (activeTid) submitPollMinePick(activeTid, null);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-900/80 hover:bg-rose-800 border border-rose-500/60 text-rose-100 text-xs font-black cursor-pointer"
                    >
                      ⏱️ หมดเวลาตานี้ (Timeout -1 🔥)
                    </SafeActionButton>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Turn Status, Team Torches/Coins & Proxy Door Picker */}
          {isOnAir && (
            <div className="rounded-2xl bg-slate-950/90 border border-amber-400/40 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black">
                    ข้อที่ {questionNum}/3
                  </span>
                  {questionNum < 3 ? (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-bold">
                      เทิร์น {Math.min(snakeIdx + 1, 8)}/8 • เจอเป้า {openedTargetsCount}/5 • กับดัก {openedTrapsCount}/7
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-200 font-bold">
                      เป้าหมายถัดไป: #{round.pollMineExpectedRank ?? 12}
                    </span>
                  )}
                </div>
                {activeTurnTeamId && (
                  <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-black">
                    🎯 คิวปัจจุบัน: Team {teams[activeTurnTeamId]?.number} ({teams[activeTurnTeamId]?.name})
                  </span>
                )}
              </div>

              {/* Live Torches & Coins per Team */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {TEAM_ORDER.map((tid) => {
                  const t = teams[tid];
                  const isTurn = activeTurnTeamId === tid && round.status === 'ACTIVE';
                  const isElim = Boolean(round.pollMineEliminatedTeams?.includes(tid));
                  return (
                    <div
                      key={tid}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center justify-between ${
                        isElim
                          ? 'bg-red-950/60 border-red-700/50 text-red-300 opacity-70'
                          : isTurn
                          ? 'bg-emerald-950/70 border-emerald-400 text-white shadow'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span className="font-black truncate">
                        T{t.number} {isElim ? '💀' : ''}
                      </span>
                      <span className="font-mono font-bold">
                        🔥{t.shields} · {t.coins.toLocaleString()}฿
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Proxy Door Picker for Active Turn Team */}
              {round.status === 'ACTIVE' && activeTurnTeamId && (
                <div className="space-y-1.5 pt-1 border-t border-slate-800">
                  <div className="text-[11px] font-bold text-slate-400">
                    🎛️ กดเลือกประตูแทน Team {teams[activeTurnTeamId]?.number} (Proxy Pick):
                  </div>
                  <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                    {activeChoices.map((c, idx) => {
                      const missedCount =
                        questionNum === 3
                          ? q3MissedLog.filter((m) => m.doorKey === c.key).length
                          : 0;
                      return (
                        <SafeActionButton
                          key={c.key}
                          type="button"
                          showSpinner={false}
                          disabled={Boolean(c.isOpened)}
                          onClick={() => submitPollMinePick(activeTurnTeamId, c.key)}
                          className={`relative py-1.5 rounded-lg font-mono font-black text-xs border transition ${
                            c.isOpened
                              ? 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
                              : missedCount > 0
                              ? 'bg-rose-950/70 hover:bg-amber-400 hover:text-slate-950 text-rose-200 border-rose-500/70 cursor-pointer'
                              : 'bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border-slate-600 cursor-pointer'
                          }`}
                        >
                          {idx + 1}({c.key})
                          {missedCount > 0 && !c.isOpened && (
                            <span
                              className="absolute -top-1.5 -right-1 px-1 rounded-full bg-rose-600 text-[9px] text-white leading-tight"
                              title={`เคยเปิดพลาด ${missedCount} ครั้ง (#${c.rank || '?'})`}
                            >
                              ✗{missedCount}
                            </span>
                          )}
                        </SafeActionButton>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Host-Only Game 1.3 Missed Doors History Log (NEVER leaked to /display or /play) */}
              {questionNum === 3 && (
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-black text-rose-300">
                    <span>📜 ประวัติประตูที่เปิดพลาด (1.3 — เฉพาะ Admin/MC)</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      พลาดสะสม {q3MissedLog.length} ครั้ง
                    </span>
                  </div>
                  {q3MissedLog.length === 0 ? (
                    <div className="text-[11px] text-slate-500 font-bold">
                      ยังไม่มีประตูที่เปิดผิดลำดับในข้อนี้
                    </div>
                  ) : (
                    <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                      {[...q3MissedLog].reverse().map((m) => (
                        <div
                          key={m.timestamp}
                          className="text-[11px] font-bold text-rose-200 bg-rose-950/50 border border-rose-500/30 rounded-lg px-2.5 py-1 flex items-center justify-between gap-2"
                        >
                          <span>
                            ครั้งที่ {m.turnNumber} · Team {teams[m.teamId]?.number} เปิดพลาด ประตู{' '}
                            {m.doorIndex + 1} ({m.doorKey})
                          </span>
                          <span className="font-mono font-black text-amber-300 shrink-0">
                            [ความจริงคือ #{m.actualRank || '?'}]
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Live Turn Status, Team Torches/Coins & Proxy Door Picker */}

          {/* Prominent Next-Team Banner when paused on Door Zoom Reveal */}
          {isOnAir && round.doorZoomPaused && (
            <div className="rounded-2xl bg-emerald-950/85 border-2 border-emerald-400 p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div>
                <div className="text-sm font-black text-emerald-300">
                  🚪 กำลังซูมเฉลยประตู {round.lastOpenedDoorKey || ''} บนจอหลัก (หยุดเวลาชั่วคราว)
                </div>
                <p className="text-xs text-slate-200 mt-0.5">
                  กดปุ่มด้านขวาเพื่อปิดหน้าซูมและเปิดให้{' '}
                  <span className="font-black text-amber-300">
                    {currentSnakeTeam
                      ? `Team ${currentSnakeTeam.number} (${currentSnakeTeam.name})`
                      : 'กลุ่มถัดไป'}
                  </span>{' '}
                  เริ่มตอบ (90 วินาที)
                </p>
              </div>
              <SafeActionButton
                type="button"
                showSpinner={false}
                onClick={advanceGame1SnakeTurn}
                className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm border-2 border-white shadow-lg transition shrink-0 animate-pulse"
              >
                ⏭️ เปิดให้กลุ่มถัดไปตอบ (Next Team)
              </SafeActionButton>
            </div>
          )}

          {/* Special Sub2 Auction banner (legacy support if entered) */}
          {isOnAir && subRound === 'SUB2_AUCTION' && (
            <div className="rounded-xl bg-amber-950/60 border border-amber-400/60 p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-200">
                🔨 รอบประมูลชิงสิทธิ์: เมื่อทุกทีมเสนอราคาเสร็จ กดปุ่มนี้เพื่อตัดสินผู้ชนะประมูล
              </span>
              <SafeActionButton
                type="button"
                loadingText="กำลังตัดสิน..."
                onClick={() => {
                  const res = resolveSubRound2Auction();
                  if (res?.message) onShowFeedback([res.message]);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1"
              >
                <Gavel className="w-3.5 h-3.5" />
                <span>ตัดสินผู้ชนะประมูล</span>
              </SafeActionButton>
            </div>
          )}

          {/* Host Preview Card + Doors Board */}
          {isOnAir && (
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-mono font-black text-amber-300 uppercase">
                    HOST PREVIEW • ซ่อนจากผู้เล่นขณะ STANDBY
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/50 text-emerald-300 font-bold">
                    โซนปลอดภัย: #{safeMin}–#{safeMax}
                  </span>
                  {currentSnakeTeam && (
                    <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black animate-pulse">
                      คิว {snakeIdx + 1}/{snakeOrder.length}: {currentSnakeTeam.icon}{' '}
                      {currentSnakeTeam.name}
                    </span>
                  )}
                  {round.doorZoomPaused && (
                    <SafeActionButton
                      type="button"
                      showSpinner={false}
                      onClick={advanceGame1SnakeTurn}
                      className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs border border-white shadow animate-pulse"
                    >
                      ⏭️ กลุ่มถัดไป (Next Team)
                    </SafeActionButton>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div className="text-base font-black text-white">{round.questionText}</div>
                <div className="text-xs text-slate-400 mt-1">{round.subtitle}</div>
              </div>

              {/* Quick Timer Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-400 font-bold">เวลา:</span>
                  {[30, 45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() =>
                        updateRoundConfig({
                          durationSeconds: sec,
                          timerRemainingMs: sec * 1000,
                        })
                      }
                      className={`px-2 py-0.5 rounded font-mono font-bold border ${
                        round.durationSeconds === sec
                          ? 'bg-amber-400 text-slate-950 border-white'
                          : 'bg-slate-950 text-slate-300 border-slate-700'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <SafeActionButton
                    type="button"
                    showSpinner={false}
                    onClick={() => {
                      if (window.confirm('ล้างคำตอบรอบนี้และกลับเข้าสู่ STANDBY?')) {
                        resetRoundSubmissions();
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/60 text-xs font-bold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ล้างคำตอบรอบนี้</span>
                  </SafeActionButton>

                  <SafeActionButton
                    type="button"
                    showSpinner={false}
                    onClick={finishEightDoorsGame}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1"
                  >
                    <Map className="w-3 h-3" />
                    <span>กลับ World Map</span>
                  </SafeActionButton>
                </div>
              </div>

              {/* Quick Preset Selector + Door Reveal Mode Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-400 font-bold">เลือกข้อโพล:</span>
                  {game1Presets.map((p, idx) => (
                    <SafeActionButton
                      key={p.id}
                      type="button"
                      showSpinner={false}
                      onClick={() => loadPreset(p)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        round.presetId === p.id
                          ? 'bg-amber-400 text-slate-950 border-white'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      ข้อ {idx + 1} ({p.id})
                    </SafeActionButton>
                  ))}
                </div>
                {unrankedCount > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-950/90 border border-amber-400 text-amber-200 text-xs font-extrabold">
                    ⏳ รอใส่ Ranking อีก {unrankedCount} ประตู (เลือก #1–#{round.choiceCount} ด้านล่างได้เลย)
                  </span>
                )}
              </div>

              {/* Host-Selectable Reveal Mode ('instant' vs 'after_all') + Reveal All Button */}
              {(subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') && (
                <div className="rounded-xl bg-slate-950 border border-indigo-500/40 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black text-indigo-300">
                      🎛️ โหมดการเฉลยประตู:
                    </span>
                    <div className="inline-flex rounded-xl bg-slate-900 border border-slate-700 p-0.5">
                      <button
                        type="button"
                        onClick={() => setGame1DoorRevealMode('instant')}
                        className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition cursor-pointer ${
                          (round.doorRevealMode || 'instant') === 'instant'
                            ? 'bg-amber-400 text-slate-950 shadow'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>เฉลยทันทีที่เลือก (Instant)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGame1DoorRevealMode('after_all')}
                        className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition cursor-pointer ${
                          round.doorRevealMode === 'after_all'
                            ? 'bg-indigo-500 text-white shadow'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>รอเลือกครบแล้วค่อยกดเฉลย (After All)</span>
                      </button>
                    </div>
                  </div>

                  {round.doorRevealMode === 'after_all' && (
                    <SafeActionButton
                      type="button"
                      loadingText="กำลังเปิดเฉลยทั้งหมด..."
                      disabled={
                        round.status === 'REVEALED' ||
                        !(round.snakeDraftPicks && round.snakeDraftPicks.length > 0)
                      }
                      onClick={() => {
                        const res = revealAllDoors();
                        if (res?.summary && res.summary.length > 0) {
                          onShowFeedback(res.summary);
                        }
                      }}
                      className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs border-2 border-white shadow-lg flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>
                        เปิดเฉลยทั้งหมด (Reveal All •{' '}
                        {(round.snakeDraftPicks || []).filter((p) => p.applied === false).length} บาน)
                      </span>
                    </SafeActionButton>
                  )}
                </div>
              )}

              {/* Game 1 Fireballs (🔥 ลูกไฟ) & Offline Musical Chairs Spatial Seat-Assignment Matrix */}
              <div className="rounded-xl bg-slate-950 border border-amber-500/40 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-300">
                    {subRound === 'SUB3_POLARITY'
                      ? '🔥 แผงควบคุมคบเพลิง & สถานะรอบตัดสิน (#12 ➔ #1 ออนไลน์)'
                      : '🔥 แผงควบคุมคบเพลิงประจำทีม (Game 1 คบเพลิง & จุดไฟคืนชีพ)'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {subRound === 'SUB3_POLARITY'
                      ? 'เปิดเรียง #12 ➔ #1 บนมือถือ • ผิดลำดับ -1 🔥 (ประตูปิดกลับ) • ไฟหมดตอนเปิด <3 บาน ตกรอบทันที'
                      : 'คบเพลิง 🔥 ใช้เฉพาะในเกมที่ 1 เท่านั้น'}
                  </span>
                </div>

                {subRound === 'SUB3_POLARITY' ? (
                  (() => {
                    const normalizedChairs = getNormalizedChairAssignments(round);
                    const totalSelectedCount = Object.values(normalizedChairs).reduce(
                      (sum, list) => sum + list.length,
                      0
                    );
                    const activeTeamPillCls: Record<TeamId, string> = {
                      team1: 'bg-rose-500 text-white border-white ring-2 ring-rose-300 shadow scale-[1.03]',
                      team2: 'bg-emerald-400 text-slate-950 border-white ring-2 ring-emerald-200 shadow scale-[1.03]',
                      team3: 'bg-amber-400 text-slate-950 border-white ring-2 ring-amber-200 shadow scale-[1.03]',
                      team4: 'bg-sky-400 text-slate-950 border-white ring-2 ring-sky-200 shadow scale-[1.03]',
                    };

                    return (
                      <div className="space-y-3">
                        {/* Quick Controls: 8 vs 12 Chair Count + Clear All */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-slate-300 font-bold">จำนวนเก้าอี้หน้าห้อง:</span>
                            {[8, 12].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => updateRoundConfig({ choiceCount: cnt })}
                                className={`px-2.5 py-1 rounded-lg font-mono font-black text-xs border cursor-pointer transition ${
                                  round.choiceCount === cnt
                                    ? 'bg-amber-400 text-slate-950 border-white shadow'
                                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400/60'
                                }`}
                              >
                                {cnt} ตัว (A–{cnt === 8 ? 'H' : 'L'})
                              </button>
                            ))}
                            <span className="text-[11px] text-emerald-300 font-bold ml-1">
                              • กดเลือกทีมได้ตลอดทั้งระหว่างเล่นและหลังกด Reveal (รองรับหลายทีมต่อเก้าอี้)
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={clearAllOfflineChairs}
                            disabled={totalSelectedCount === 0}
                            className="px-3 py-1 rounded-lg bg-red-950/70 hover:bg-red-900 disabled:opacity-40 text-red-200 border border-red-500/50 text-xs font-black flex items-center gap-1 cursor-pointer transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>ล้างการเลือกทั้งหมด (Clear All)</span>
                          </button>
                        </div>

                        {/* Dynamic Chair Cards (Matches Active Question Choices A–H / A–L) */}
                        <div
                          className={`grid grid-cols-2 sm:grid-cols-4 gap-2 ${
                            round.choiceCount > 8 ? 'lg:grid-cols-6' : 'lg:grid-cols-4 xl:grid-cols-8'
                          }`}
                        >
                          {round.choices.slice(0, round.choiceCount).map((choice, idx) => {
                            const seatedTeams = normalizedChairs[idx] || [];
                            const rank = choice.rank ?? 0;
                            const isTargetSeat =
                              rank === 1 || (rank > 0 && rank === round.choiceCount);
                            const hasAnyTeam = seatedTeams.length > 0;

                            return (
                              <div
                                key={choice.key}
                                className={`p-2.5 rounded-xl border-2 flex flex-col justify-between gap-2 transition ${
                                  hasAnyTeam
                                    ? 'bg-slate-900 border-amber-400 ring-1 ring-amber-400/50 shadow-md'
                                    : isTargetSeat
                                    ? 'bg-emerald-950/50 border-emerald-500/70'
                                    : 'bg-slate-900 border-slate-800'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-[10px] font-mono font-black text-amber-300">
                                      🪑 เก้าอี้ {idx + 1} ({choice.key})
                                    </span>
                                    {rank > 0 && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                                          isTargetSeat
                                            ? 'bg-emerald-400 text-slate-950'
                                            : 'bg-slate-800 text-slate-300'
                                        }`}
                                      >
                                        #{rank}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-bold text-white mt-1 leading-snug break-words">
                                    {choice.label}
                                  </div>
                                </div>

                                {/* Multi-Toggle Team Pills (100% Interactive Across Active & Reveal Phases) */}
                                <div className="grid grid-cols-4 gap-1 pt-1.5 border-t border-slate-800">
                                  {TEAM_ORDER.map((tid) => {
                                    const active = seatedTeams.includes(tid);
                                    return (
                                      <button
                                        key={tid}
                                        type="button"
                                        onClick={() => toggleOfflineChairTeam(idx, tid)}
                                        className={`py-1.5 rounded-lg font-mono font-black text-[11px] border cursor-pointer transition ${
                                          active
                                            ? activeTeamPillCls[tid]
                                            : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-amber-400/70 hover:text-white'
                                        }`}
                                      >
                                        T{teams[tid].number}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* 4-Team Live Score Preview Strip + Award / Recalculate Controls */}
                        <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-[11px] font-mono font-black text-slate-400 uppercase">
                              พรีวิวคะแนนสด:
                            </span>
                            {TEAM_ORDER.map((tid) => {
                              const preview = scoreGame13ChairAssignment(round, tid);
                              const deltaCls =
                                preview.delta > 0
                                  ? 'text-emerald-300 border-emerald-500/50 bg-emerald-950/60'
                                  : preview.delta < 0
                                  ? 'text-rose-300 border-rose-500/50 bg-rose-950/60'
                                  : 'text-slate-200 border-slate-700 bg-slate-950';
                              return (
                                <span
                                  key={tid}
                                  className={`px-2.5 py-1 rounded-lg border font-bold ${deltaCls}`}
                                >
                                  {teams[tid].icon} T{teams[tid].number} ({preview.chairCount} เก้าอี้
                                  {preview.chairs.length > 0 ? `: ${preview.chairs.join(',')}` : ''}):{' '}
                                  <span className="font-mono font-black">
                                    {preview.delta > 0 ? `+${preview.delta}` : preview.delta} ฿
                                  </span>
                                </span>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <SafeActionButton
                              type="button"
                              disabled={Boolean(round.offlineChairsAwarded)}
                              loadingText="กำลังคำนวณคะแนน..."
                              onClick={() => {
                                const res = calculateAndAwardOfflineChairs();
                                if (res?.summary && res.summary.length > 0) {
                                  onShowFeedback(res.summary);
                                }
                              }}
                              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-emerald-300 disabled:border-emerald-500/40 text-slate-950 font-black text-xs border-2 border-white shadow-lg cursor-pointer transition"
                            >
                              {round.offlineChairsAwarded
                                ? '✅ แจกคะแนนข้อนี้แล้ว'
                                : '💰 คำนวณและแจกคะแนนตามจริง (Calculate & Award)'}
                            </SafeActionButton>

                            {round.offlineChairsAwarded && (
                              <SafeActionButton
                                type="button"
                                loadingText="กำลังคำนวณใหม่..."
                                onClick={() => {
                                  const res = calculateAndAwardOfflineChairs({ allowReaward: true });
                                  if (res?.summary && res.summary.length > 0) {
                                    onShowFeedback(res.summary);
                                  }
                                }}
                                className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs border border-white shadow cursor-pointer transition"
                              >
                                ✏️ แก้ไขและคำนวณใหม่
                              </SafeActionButton>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {TEAM_ORDER.map((tid) => {
                      const t = teams[tid];
                      return (
                        <div
                          key={tid}
                          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black text-white truncate">
                              {t.icon} T{t.number} {t.name}
                            </span>
                            <span className="text-xs font-mono font-bold text-amber-300 shrink-0">
                              {t.coins.toLocaleString()} ฿
                            </span>
                          </div>

                          {/* Fireball HP Controls */}
                          <div className="flex items-center justify-between gap-1 bg-slate-950 rounded-lg px-2 py-1 border border-slate-800">
                            <span className="text-[11px] font-bold text-orange-300">
                              {t.shields > 0 ? '🔥'.repeat(t.shields) : '💨 0 🔥'}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => adjustShields(tid, -1)}
                                className="px-2 py-0.5 rounded bg-red-950 hover:bg-red-900 border border-red-500/50 text-red-200 font-mono text-[10px] font-black cursor-pointer"
                              >
                                -1 🔥
                              </button>
                              <button
                                type="button"
                                onClick={() => adjustShields(tid, 1)}
                                className="px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-200 font-mono text-[10px] font-black cursor-pointer"
                              >
                                +1 🔥
                              </button>
                            </div>
                          </div>

                          {t.shields <= 0 && (
                            <button
                              type="button"
                              onClick={() => bailoutNiceShield(tid)}
                              className="w-full py-1 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer transition"
                            >
                              🔥 จุดไฟคืนชีพ: แลก 500 ฿ รับ 2 🔥
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 8-12 Doors Live Grid (Host Secret Rank View + Quick Rank Selector) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {round.choices.slice(0, round.choiceCount).map((choice) => {
                  const rank = choice.rank ?? 0;
                  const isUnranked = rank <= 0;
                  const isSafe = !isUnranked && rank >= safeMin && rank <= safeMax;
                  const deferredPick = !choice.isOpened
                    ? (round.snakeDraftPicks || []).find((p) => p.doorKey === choice.key)
                    : undefined;
                  return (
                    <div
                      key={choice.key}
                      className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-2 ${
                        choice.isOpened
                          ? isSafe
                            ? 'bg-emerald-950/70 border-emerald-400'
                            : 'bg-red-950/60 border-red-500'
                          : deferredPick
                          ? 'bg-indigo-950/70 border-indigo-400'
                          : isUnranked
                          ? 'bg-slate-950 border-amber-500/50'
                          : isSafe
                          ? 'bg-slate-950 border-emerald-700/60 hover:border-emerald-400'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono font-black text-xs text-amber-300">
                            ประตู {choice.key}
                          </span>
                          <select
                            value={rank}
                            onChange={(e) =>
                              handleAssignDoorRank(choice.key, Number(e.target.value))
                            }
                            className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-black border cursor-pointer ${
                              isUnranked
                                ? 'bg-amber-950 text-amber-200 border-amber-400'
                                : isSafe
                                ? 'bg-emerald-950 text-emerald-300 border-emerald-500'
                                : 'bg-slate-900 text-slate-200 border-slate-700'
                            }`}
                            title="เลือกอันดับ Ranking ของประตูนี้"
                          >
                            <option value={0}>⏳ รอใส่ Rank</option>
                            {Array.from({ length: round.choiceCount }, (_, i) => i + 1).map(
                              (rNum) => (
                                <option key={rNum} value={rNum}>
                                  อันดับ #{rNum}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                        <div className="text-xs text-white font-semibold mt-1.5">
                          {choice.label}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-800/80">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                            choice.isOpened
                              ? 'bg-amber-400 text-slate-950'
                              : deferredPick
                              ? 'bg-indigo-500 text-white'
                              : isUnranked
                              ? 'bg-amber-950/80 text-amber-300'
                              : isSafe
                              ? 'bg-emerald-900/70 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {choice.isOpened
                            ? 'เปิดแล้ว'
                            : deferredPick
                            ? `🔒 เลือกโดย T${teams[deferredPick.teamId]?.number}`
                            : isUnranked
                            ? 'ยังไม่ตั้ง Rank'
                            : isSafe
                            ? 'ปลอดภัย'
                            : 'กับดัก'}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleDoorOpened(choice.key)}
                          className="text-[10px] font-bold text-slate-400 hover:text-amber-300 underline cursor-pointer"
                        >
                          {choice.isOpened ? 'ปิดประตู' : 'เปิดประตู'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* EDIT QUESTIONS SUB-TAB */
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-black text-white">📝 แก้ไขโจทย์ & ประตูเกมที่ 1</h3>
              <p className="text-xs text-slate-400">
                เลือกข้อจาก Preset หรือปรับข้อความและอันดับประตู #1–#{round.choiceCount} ด้านล่าง
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {game1Presets.map((p, idx) => (
                <SafeActionButton
                  key={p.id}
                  type="button"
                  showSpinner={false}
                  onClick={() => loadPreset(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                    round.presetId === p.id
                      ? 'bg-amber-400 text-slate-950 border-white'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  ข้อ {idx + 1} ({p.id})
                </SafeActionButton>
              ))}
              <button
                type="button"
                onClick={() => {
                  saveGame1PresetEdits();
                  setSaveToast('บันทึกคำถามเรียบร้อยแล้ว');
                  window.setTimeout(() => setSaveToast(null), 3000);
                }}
                className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black shadow cursor-pointer"
              >
                💾 บันทึกคำถาม
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('ยืนยันคืนค่าคำถามเกมที่ 1 กลับเป็นค่าเริ่มต้นทั้งหมด?')) {
                    resetGame1PresetsToDefault();
                    setSaveToast('คืนค่าคำถามเริ่มต้นเรียบร้อยแล้ว');
                    window.setTimeout(() => setSaveToast(null), 3000);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700 cursor-pointer"
              >
                ↺ คืนค่าเริ่มต้น
              </button>
            </div>
          </div>

          {saveToast && (
            <div className="rounded-xl bg-emerald-950/90 border border-emerald-400 px-3.5 py-2 text-xs font-black text-emerald-200 flex items-center justify-between">
              <span>✅ {saveToast}</span>
              <button
                type="button"
                onClick={() => setSaveToast(null)}
                className="text-emerald-300 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 font-bold">ชื่อรอบ:</label>
              <input
                type="text"
                value={round.title}
                onChange={(e) => updateRoundConfig({ title: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 font-bold">คำอธิบายกติกา:</label>
              <input
                type="text"
                value={round.subtitle}
                onChange={(e) => updateRoundConfig({ subtitle: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 font-bold">ข้อความคำถาม:</label>
            <textarea
              rows={2}
              value={round.questionText}
              onChange={(e) => updateRoundConfig({ questionText: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-400">จำนวนประตู:</span>
              {[8, 9, 10, 11, 12].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => updateRoundConfig({ choiceCount: cnt })}
                  className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                    round.choiceCount === cnt
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {cnt}
                </button>
              ))}
              <SafeActionButton
                type="button"
                showSpinner={false}
                onClick={shuffleDoors}
                className="ml-2 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>สุ่มสลับประตู</span>
              </SafeActionButton>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-emerald-300 font-bold">โซนปลอดภัย: #</span>
              <input
                type="number"
                min={1}
                max={round.choiceCount}
                value={safeMin}
                onChange={(e) =>
                  updateRoundConfig({ safeRankMin: Math.max(1, Number(e.target.value)) })
                }
                className="w-12 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-center font-mono text-emerald-300"
              />
              <span>–</span>
              <input
                type="number"
                min={1}
                max={round.choiceCount}
                value={safeMax}
                onChange={(e) =>
                  updateRoundConfig({
                    safeRankMax: Math.min(round.choiceCount, Number(e.target.value)),
                  })
                }
                className="w-12 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-center font-mono text-emerald-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {round.choices.slice(0, round.choiceCount).map((choice) => {
              const usedRanks = new Set(
                round.choices
                  .slice(0, round.choiceCount)
                  .filter((c) => c.key !== choice.key)
                  .map((c) => c.rank)
              );
              return (
                <div
                  key={choice.key}
                  className="flex items-center gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800"
                >
                  <span className="w-7 h-7 rounded-lg bg-slate-800 font-mono font-black text-xs flex items-center justify-center text-amber-300 shrink-0">
                    {choice.key}
                  </span>
                  <input
                    type="text"
                    value={choice.label}
                    onChange={(e) => updateChoiceOption(choice.key, { label: e.target.value })}
                    className="flex-1 min-w-0 bg-transparent text-xs text-white border-b border-transparent focus:border-amber-400 focus:outline-none"
                  />
                  <select
                    value={choice.rank ?? 0}
                    onChange={(e) => handleAssignDoorRank(choice.key, Number(e.target.value))}
                    className="px-1.5 py-1 rounded bg-slate-900 border border-slate-700 font-mono text-xs text-amber-300"
                  >
                    <option value={0}>⏳ รอใส่ Rank</option>
                    {Array.from({ length: round.choiceCount }, (_, i) => i + 1).map((rNum) => (
                      <option key={rNum} value={rNum}>
                        #{rNum} {usedRanks.has(rNum) ? '(สลับ)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          {/* Poll Mine Turn Duration (20s / 25s / 30s) & Timeout Trigger */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <span>⏱️ เวลาต่อตา:</span>
              {([20, 25, 30] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setGame1TurnDuration(sec)}
                  className={`px-2.5 py-1 rounded-lg font-mono font-black border transition cursor-pointer ${
                    round.durationSeconds === sec
                      ? 'bg-amber-400 text-slate-950 border-white'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {sec} วิ
                </button>
              ))}
              {subRound === 'SUB3_POLARITY' && (
                <span className="ml-2 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-black">
                  เป้าหมาย: #{round.pollMineExpectedRank ?? 12}
                </span>
              )}
            </div>

            {round.status === 'ACTIVE' && snakeOrder.length > 0 && (
              <SafeActionButton
                type="button"
                showSpinner={false}
                onClick={() => {
                  const activeTid = snakeOrder[snakeIdx % snakeOrder.length];
                  if (activeTid) submitPollMinePick(activeTid, null);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-900/80 hover:bg-rose-800 border border-rose-500/60 text-rose-100 text-xs font-black cursor-pointer"
              >
                ⏱️ หมดเวลาตานี้ (Timeout -1 🔥)
              </SafeActionButton>
            )}
          </div>

          {/* Live Turn Status, Team Torches/Coins & Proxy Door Picker */}
          {isOnAir && (
            <div className="rounded-2xl bg-slate-950/90 border border-amber-400/40 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black">
                    ข้อที่ {questionNum}/3
                  </span>
                  {questionNum < 3 ? (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-bold">
                      เทิร์น {Math.min(snakeIdx + 1, 8)}/8 • เจอเป้า {openedTargetsCount}/5 • กับดัก {openedTrapsCount}/7
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-200 font-bold">
                      เป้าหมายถัดไป: #{round.pollMineExpectedRank ?? 12}
                    </span>
                  )}
                </div>
                {activeTurnTeamId && (
                  <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-black">
                    🎯 คิวปัจจุบัน: Team {teams[activeTurnTeamId]?.number} ({teams[activeTurnTeamId]?.name})
                  </span>
                )}
              </div>

              {/* Live Torches & Coins per Team */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {TEAM_ORDER.map((tid) => {
                  const t = teams[tid];
                  const isTurn = activeTurnTeamId === tid && round.status === 'ACTIVE';
                  const isElim = Boolean(round.pollMineEliminatedTeams?.includes(tid));
                  return (
                    <div
                      key={tid}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center justify-between ${
                        isElim
                          ? 'bg-red-950/60 border-red-700/50 text-red-300 opacity-70'
                          : isTurn
                          ? 'bg-emerald-950/70 border-emerald-400 text-white shadow'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span className="font-black truncate">
                        T{t.number} {isElim ? '💀' : ''}
                      </span>
                      <span className="font-mono font-bold">
                        🔥{t.shields} · {t.coins.toLocaleString()}฿
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Proxy Door Picker for Active Turn Team */}
              {round.status === 'ACTIVE' && activeTurnTeamId && (
                <div className="space-y-1.5 pt-1 border-t border-slate-800">
                  <div className="text-[11px] font-bold text-slate-400">
                    🎛️ กดเลือกประตูแทน Team {teams[activeTurnTeamId]?.number} (Proxy Pick):
                  </div>
                  <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                    {activeChoices.map((c, idx) => (
                      <SafeActionButton
                        key={c.key}
                        type="button"
                        showSpinner={false}
                        disabled={Boolean(c.isOpened)}
                        onClick={() => submitPollMinePick(activeTurnTeamId, c.key)}
                        className={`py-1.5 rounded-lg font-mono font-black text-xs border transition ${
                          c.isOpened
                            ? 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
                            : 'bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border-slate-600 cursor-pointer'
                        }`}
                      >
                        {idx + 1}({c.key})
                      </SafeActionButton>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
