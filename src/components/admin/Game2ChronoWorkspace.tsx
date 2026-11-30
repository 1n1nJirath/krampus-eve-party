import React, { useEffect, useState } from 'react';
import { Clock, EyeOff, Map, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import {
  getActiveTeamIds,
  getChronoNetTraps,
  getChronoSliderStep,
  TEAM_ORDER,
} from '../../data/initialData';
import { canRevealCurrentRound, getNextChronoPreset } from '../../logic/adminFlowLogic';
import {
  CHRONO_BRUTAL_EVENTS,
  CHRONO_GACHA_EFFECTS,
  CHRONO_WHEEL_WEDGES,
  getChronoBrutalEventMeta,
  getDeterministicLockedParity,
  isBrutalEventEligible,
} from '../../logic/chronoLogic';
import { ChronoSubRound, TeamId, YearUnit } from '../../types/game';
import { SafeActionButton } from '../SafeActionButton';
import { RoundStepperBar } from './RoundStepperBar';

interface Game2ChronoWorkspaceProps {
  onShowFeedback: (lines: string[]) => void;
  onAdvanceToGame3: () => void;
}

const CHRONO_GROUPS: Array<{
  sub: ChronoSubRound;
  title: string;
  desc: string;
  ids: string[];
}> = [
  {
    sub: 'CHRONO_SUB1_CLASSIC',
    title: '1. หยุดเข็มนาฬิกา (Classic)',
    desc: '+600 / ±1 ปี +300 / ±2 ปี 0 / -100 ต่อปี',
    ids: ['tj-1', 'tj-2', 'tj-3'],
  },
  {
    sub: 'CHRONO_SUB2_TRAP',
    title: '2. กงล้อนรก 12 ช่อง & กับดักเวลา (2.2)',
    desc: 'หมุนล้อ 12 ช่อง ➔ อีเวนต์โหด ➔ ปาระเบิด/ยกโล่ ➔ ทายปี!',
    ids: ['tj-4', 'tj-5', 'tj-6'],
  },
  {
    sub: 'CHRONO_SUB3_FAST_FINGER',
    title: '3. สงครามแย่งปี (Fast Finger)',
    desc: 'เก้าอี้ + แย่งล็อกปี (+1,000 / ≤2 ปี +400)',
    ids: ['tj-7', 'tj-8', 'tj-9'],
  },
];

export const Game2ChronoWorkspace: React.FC<Game2ChronoWorkspaceProps> = ({
  onShowFeedback,
}) => {
  const {
    state,
    getAuthoritativeNow,
    switchChronoSubRound,
    spinChronoWheel,
    setChronoDemoOpen,
    setChronoForcedGachaEffect,
    drawChronoBrutalEvent,
    startChronoTacticalAllocatePhase,
    revealChronoTacticalPhase,
    toggleChronoShowTacticalReveal,
    launchChronoTrapGuessPhase,
    finishChronoGame,
    updateRoundConfig,
    loadPreset,
    startTimer,
    lockRound,
    revealRound,
    resetRoundSubmissions,
    assignOfflineChair,
    calculateAndAwardOfflineChairs,
  } = useGame();

  const { round, presets, teams } = state;
  const [subTab, setSubTab] = useState<'LIVE' | 'EDIT'>('LIVE');
  const [nowMs, setNowMs] = useState(() => getAuthoritativeNow());

  useEffect(() => {
    if (round.status !== 'ACTIVE') return;
    setNowMs(getAuthoritativeNow());
    const id = setInterval(() => setNowMs(getAuthoritativeNow()), 500);
    return () => clearInterval(id);
  }, [round.status, getAuthoritativeNow]);

  const isOnAir = round.gameStage === 'TIMEJINX';
  const chronoSub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const chronoPhase = round.chronoPhase || 'YEAR_GUESS';
  const isSub2 = isOnAir && chronoSub === 'CHRONO_SUB2_TRAP';
  const isSpinPhase = isSub2 && chronoPhase === 'SPIN_WHEEL';
  const isEventPhase = isSub2 && chronoPhase === 'GAME2_2_EVENT';
  const isTacticalAllocate =
    isSub2 && (chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' || chronoPhase === 'TRAP_PLACEMENT');
  const isTacticalReveal = isSub2 && chronoPhase === 'GAME2_2_TACTICAL_REVEAL';

  const activeTeams = getActiveTeamIds(teams);
  const spinOrder =
    round.chronoSpinOrder && round.chronoSpinOrder.length > 0
      ? round.chronoSpinOrder
      : activeTeams;
  const spinIdx = round.chronoSpinIndex ?? 0;
  const currentSpinTid: TeamId | null =
    spinIdx < spinOrder.length ? spinOrder[spinIdx] : null;
  const allSpun = spinOrder.every((tid) => round.chronoSpunWedges?.[tid] !== undefined);
  const activeBrutalEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);
  const forcedEffect = round.chronoForcedGachaEffect || 'AUTO';

  const nextPreset = getNextChronoPreset(presets, round.presetId);
  const revealCheck = canRevealCurrentRound(state, nowMs);
  const chronoPresets = presets.filter((p) => p.gameStage === 'TIMEJINX');

  const handleReveal = () => {
    const res = revealRound();
    if (res?.summary && res.summary.length > 0) {
      onShowFeedback(res.summary);
    }
  };

  const handleNext = () => {
    if (nextPreset) {
      switchChronoSubRound(nextPreset.chronoSubRound || 'CHRONO_SUB1_CLASSIC', {
        presetId: nextPreset.id,
      });
    } else {
      finishChronoGame();
    }
  };

  const activeStep: 1 | 2 | 3 | 4 =
    !isOnAir || round.status === 'IDLE'
      ? 2
      : isTacticalReveal
      ? 2
      : round.status === 'REVEALED'
      ? 4
      : 3;

  return (
    <div className="space-y-4">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-emerald-400" />
          <h2 className="text-base md:text-lg font-black text-white">
            เกมที่ 2: The Chrono Crush (9 ข้อ)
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

      {!isOnAir && (
        <div className="rounded-2xl bg-amber-950/50 border-2 border-amber-400/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black text-amber-300">
              หน้าจอ /display กำลังอยู่ที่ {round.gameStage} (ยังไม่ได้โหลดเกมที่ 2)
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              กดโหลดเกมที่ 2 ข้อที่ 1 เพื่อเริ่มในโหมด 🟡 STANDBY (ผู้เล่นยังไม่เห็นโจทย์)
            </p>
          </div>
          <SafeActionButton
            type="button"
            loadingText="กำลังโหลดเกมที่ 2..."
            onClick={() => switchChronoSubRound('CHRONO_SUB1_CLASSIC', { presetId: 'tj-1' })}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow transition shrink-0"
          >
            📡 โหลดเกมที่ 2 ขึ้นจอ (เข้าโหมด STANDBY)
          </SafeActionButton>
        </div>
      )}

      {subTab === 'LIVE' ? (
        <div className="space-y-4">
          {/* 3x3 Question Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {CHRONO_GROUPS.map((grp) => {
              const activeGroup = isOnAir && chronoSub === grp.sub;
              return (
                <div
                  key={grp.sub}
                  className={`p-2.5 rounded-xl border space-y-2 ${
                    activeGroup
                      ? 'bg-emerald-950/50 border-emerald-400'
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-xs font-black text-white">{grp.title}</div>
                    <div className="text-[10px] text-slate-400">{grp.desc}</div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {grp.ids.map((pid, idx) => (
                      <SafeActionButton
                        key={pid}
                        type="button"
                        showSpinner={false}
                        onClick={() => switchChronoSubRound(grp.sub, { presetId: pid })}
                        className={`py-1.5 rounded-lg font-mono font-black text-xs border transition ${
                          isOnAir && round.presetId === pid
                            ? 'bg-amber-400 text-slate-950 border-white shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-amber-400/60'
                        }`}
                      >
                        ข้อ {idx + 1}
                      </SafeActionButton>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {isOnAir && (
            <>
              <RoundStepperBar
                activeStep={activeStep}
                briefingOpen={Boolean(round.briefingOpen)}
                onToggleBriefing={() => updateRoundConfig({ briefingOpen: !round.briefingOpen })}
                step1={{
                  label: isSub2 ? '1. 🎡 กงล้อ 12 ช่อง' : '1. โหลด / Standby',
                  sublabel: isSub2
                    ? 'รีเซ็ตเข้าเฟสหมุนกงล้อเสบียง'
                    : 'ซ่อนโจทย์ • ล็อกปุ่ม /play',
                  onClick: () =>
                    switchChronoSubRound(chronoSub, {
                      presetId: round.presetId,
                      phase: isSub2 ? 'SPIN_WHEEL' : 'YEAR_GUESS',
                    }),
                }}
                step2={{
                  label: isSpinPhase
                    ? allSpun
                      ? '2. ⚡ สุ่มอีเวนต์โหด (Pre-Tactical)'
                      : `2. 🎡 หมุนกงล้อให้ ${
                          currentSpinTid ? teams[currentSpinTid].name : 'ทีมถัดไป'
                        }`
                    : isEventPhase
                    ? '2. 💣 เปิดเฟสปาระเบิด & ยกโล่ (25 วิ)'
                    : isTacticalAllocate
                    ? '2. 💥 เฉลยผลปาระเบิด & โล่!'
                    : isTacticalReveal
                    ? '2. 🚀 เปิดแถบเลื่อนทายปี!'
                    : '2. ▶️ เปิดโจทย์ & จับเวลา',
                  sublabel: isSpinPhase
                    ? allSpun
                      ? 'ครบ 4 ทีมแล้ว ➔ เปิดการ์ดอีเวนต์ประจำข้อ'
                      : 'ผู้เล่นกดหมุนบน /play หรือ GM กดหมุนให้'
                    : isEventPhase
                    ? 'ผู้เล่นจัดสรรระเบิด 💣 และยกโล่ 🛡️ บนมือถือ'
                    : isTacticalAllocate
                    ? 'หักเสบียง คำนวณโล่ และเช็กกฎอีเวนต์'
                    : isTacticalReveal
                    ? 'คำนวณ Step 1/5/10 ปี & เริ่มจับเวลาทายปี'
                    : 'ขึ้นจอ /display • ปลดล็อก /play',
                  disabled: !isSub2 && round.status === 'ACTIVE',
                  onClick: isSpinPhase
                    ? allSpun
                      ? () => drawChronoBrutalEvent()
                      : () => currentSpinTid && spinChronoWheel(currentSpinTid)
                    : isEventPhase
                    ? startChronoTacticalAllocatePhase
                    : isTacticalAllocate
                    ? revealChronoTacticalPhase
                    : isTacticalReveal
                    ? launchChronoTrapGuessPhase
                    : () => startTimer(),
                }}
                step3={{
                  label: isTacticalAllocate
                    ? '3. 💥 เฉลยผลปาระเบิด & โล่'
                    : round.status === 'ACTIVE' && !revealCheck.allowed
                    ? '3. ⏸️ ล็อกคำตอบ (Pause)'
                    : '3. ✨ เฉลย & คิดคะแนน',
                  sublabel: isTacticalAllocate
                    ? 'หยุดเวลาวางกับดักและสรุป Net Traps'
                    : round.status === 'IDLE'
                    ? 'กรุณาดำเนิน Step 2 ก่อน'
                    : round.status === 'ACTIVE' && !revealCheck.allowed
                    ? revealCheck.reason
                    : round.status === 'REVEALED'
                    ? 'เฉลยรอบนี้แล้ว'
                    : 'แสดงปีเฉลย + คิด ฿ อัตโนมัติ',
                  disabled:
                    isSpinPhase ||
                    isEventPhase ||
                    isTacticalReveal ||
                    round.status === 'IDLE' ||
                    round.status === 'REVEALED',
                  onClick: isTacticalAllocate
                    ? revealChronoTacticalPhase
                    : round.status === 'ACTIVE' && !revealCheck.allowed
                    ? lockRound
                    : handleReveal,
                }}
                step4={{
                  label: nextPreset
                    ? `4. ⏭️ ข้อถัดไป (${nextPreset.id.toUpperCase()})`
                    : '4. 🏁 จบเกมที่ 2 ➔ ล้างเสบียง & กลับ Lobby',
                  sublabel: nextPreset
                    ? isSub2 && nextPreset.chronoSubRound === 'CHRONO_SUB2_TRAP'
                      ? 'เก็บระเบิด/โล่ที่เหลือ ➔ สุ่มอีเวนต์โหดข้อถัดไป!'
                      : `ถัดไป: ${nextPreset.id.toUpperCase()} (เข้าโหมด Standby)`
                    : 'ล้างไอเทมเฉพาะเกม 2 (เหลือแค่ Holy Coins) ➔ กลับ Lobby',
                  onClick: handleNext,
                }}
                secondaryStep3Action={
                  !isTacticalAllocate && round.status === 'ACTIVE' && !revealCheck.allowed
                    ? {
                        label: '⚡ บังคับเฉลยเลย (Override)',
                        onClick: handleReveal,
                      }
                    : undefined
                }
              />

              {/* ============================================================
                  GAME 2.2 SPECIAL DECK: 11 GACHA ENGINE & 8 BRUTAL EVENTS
              ============================================================ */}
              {isSub2 && (
                <div className="rounded-2xl bg-slate-900 border-2 border-amber-500/50 p-4 space-y-4">
                  {/* Phase Switcher Pills */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-black text-amber-300 uppercase">
                        GAME 2.2 FLOW: กงล้อ 12 ช่อง ➔ อีเวนต์โหด ➔ ปาระเบิด/ยกโล่ ➔ ทายปี
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={toggleChronoShowTacticalReveal}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                          round.chronoShowTacticalReveal !== false
                            ? 'bg-emerald-950/90 text-emerald-300 border-emerald-400'
                            : 'bg-slate-950 text-slate-400 border-slate-700'
                        }`}
                        title="เปิด/ปิดหน้าจอ Kill Feed สรุปกับดักบนจอใหญ่ก่อนเปิดคำถาม"
                      >
                        👁️ แสดง Kill Feed กับดักบนจอใหญ่:{' '}
                        {round.chronoShowTacticalReveal !== false ? 'ON' : 'OFF (ข้ามไปคำถาม)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateRoundConfig({ chronoPhase: 'SPIN_WHEEL', status: 'IDLE' })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                          isSpinPhase
                            ? 'bg-amber-400 text-slate-950 border-white'
                            : 'bg-slate-950 text-slate-300 border-slate-700'
                        }`}
                      >
                        1. 🎡 หมุนกงล้อ ({Object.keys(round.chronoSpunWedges || {}).length}/4)
                      </button>
                      <button
                        type="button"
                        onClick={() => drawChronoBrutalEvent()}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                          isEventPhase
                            ? 'bg-red-500 text-white border-white'
                            : 'bg-slate-950 text-slate-300 border-slate-700'
                        }`}
                      >
                        2. ⚡ สุ่มอีเวนต์โหด
                      </button>
                      <button
                        type="button"
                        onClick={startChronoTacticalAllocatePhase}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                          isTacticalAllocate
                            ? 'bg-emerald-400 text-slate-950 border-white'
                            : 'bg-slate-950 text-slate-300 border-slate-700'
                        }`}
                      >
                        3. 💣 ปาระเบิด & ยกโล่
                      </button>
                      <button
                        type="button"
                        onClick={revealChronoTacticalPhase}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                          isTacticalReveal
                            ? 'bg-purple-400 text-slate-950 border-white'
                            : 'bg-slate-950 text-slate-300 border-slate-700'
                        }`}
                      >
                        4. 💥 สรุปผลระเบิด
                      </button>
                      <button
                        type="button"
                        onClick={launchChronoTrapGuessPhase}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                          chronoPhase === 'YEAR_GUESS'
                            ? 'bg-sky-400 text-slate-950 border-white'
                            : 'bg-slate-950 text-slate-300 border-slate-700'
                        }`}
                      >
                        5. 🚀 ทายปี
                      </button>
                    </div>
                  </div>

                  {/* A. SPIN_WHEEL PHASE: GACHA ENGINE SELECTOR GRID (11 EFFECTS + AUTO RNG) */}
                  {isSpinPhase && (
                    <div className="space-y-3">
                      {round.isDemoOpen && (
                        <div className="rounded-xl bg-amber-950/90 border-2 border-amber-400 p-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-black text-amber-200">
                            📖 หน้าต่างอธิบายกติกา/Demo เปิดอยู่ — ล็อกปุ่มหมุนวงล้อทั้งหมดชั่วคราว
                          </div>
                          <button
                            type="button"
                            onClick={() => setChronoDemoOpen(false)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs border border-white shadow cursor-pointer transition"
                          >
                            ✅ ปิดหน้าต่าง Demo & ปลดล็อกให้หมุนวงล้อ
                          </button>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-950 border border-indigo-400 text-indigo-200 font-mono text-[11px] font-black">
                            ACTIVE: {forcedEffect === 'AUTO' ? 'WEIGHTED RNG (100%)' : forcedEffect}
                          </span>
                          <span className="text-xs text-slate-300 font-bold">
                            เลือกโหมดแอนิเมชัน Gacha สำหรับการหมุนครั้งถัดไป:
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {TEAM_ORDER.map((tid) => {
                            const hasSpun = round.chronoSpunWedges?.[tid] !== undefined;
                            const isTurn = currentSpinTid === tid;
                            return (
                              <button
                                key={tid}
                                type="button"
                                disabled={Boolean(round.isDemoOpen)}
                                onClick={() => spinChronoWheel(tid)}
                                className={`px-2.5 py-1 rounded-xl text-xs font-black border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isTurn
                                    ? 'bg-amber-400 text-slate-950 border-white shadow animate-pulse'
                                    : hasSpun
                                    ? 'bg-slate-800 text-emerald-300 border-emerald-500/40'
                                    : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-amber-400'
                                }`}
                              >
                                🎡 หมุนให้ {teams[tid].icon} T{teams[tid].number}
                                {hasSpun
                                  ? ` (${
                                      CHRONO_WHEEL_WEDGES[round.chronoSpunWedges![tid]!]?.label
                                    })`
                                  : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 12-Card Gacha Effect Grid (Auto Weighted RNG + 11 Effects) */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => setChronoForcedGachaEffect('AUTO')}
                          className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                            forcedEffect === 'AUTO'
                              ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.35)]'
                              : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black text-amber-300">
                              🎲 Weighted Randomizer (Auto)
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[10px] font-black">
                              RNG ENGINE
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 mt-1">
                            สุ่มอัตโนมัติตามน้ำหนักความน่าจะเป็นรวม 100%
                          </div>
                        </button>

                        {CHRONO_GACHA_EFFECTS.map((ef) => {
                          const isSelected = forcedEffect === ef.id;
                          return (
                            <button
                              key={ef.id}
                              type="button"
                              onClick={() => setChronoForcedGachaEffect(ef.id)}
                              className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                                isSelected
                                  ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.35)]'
                                  : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-black text-white">{ef.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-300 font-mono text-[10px] font-bold">
                                  {ef.badge}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                                {ef.subtitle}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* B. BRUTAL PRE-TACTICAL EVENT CARD & OVERRIDE PICKER */}
                  <div className="rounded-xl bg-slate-950 border border-red-500/50 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-black text-red-300 flex items-center gap-1.5">
                        <Zap className="w-4 h-4 text-red-400" />
                        <span>
                          อีเวนต์โหดประจำข้อ (Brutal Pre-Tactical Event):{' '}
                          {activeBrutalEvent
                            ? `${activeBrutalEvent.icon} ${activeBrutalEvent.title}`
                            : 'ยังไม่ได้สุ่มอีเวนต์'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => drawChronoBrutalEvent()}
                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-black text-[11px] cursor-pointer transition"
                      >
                        🎲 สุ่มอีเวนต์โหดใหม่
                      </button>
                    </div>

                    {activeBrutalEvent && (
                      <div className="text-xs font-bold text-amber-200 bg-red-950/50 border border-red-500/40 rounded-lg px-3 py-2">
                        {activeBrutalEvent.ruleSummary}
                      </div>
                    )}

                    {round.chronoEventLogs && round.chronoEventLogs.length > 0 && (
                      <div className="space-y-1 text-[11px] font-mono text-emerald-300 bg-black/50 rounded-lg p-2">
                        {round.chronoEventLogs.map((log, i) => (
                          <div key={i}>• {log}</div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1 pt-1">
                      {CHRONO_BRUTAL_EVENTS.map((ev) => {
                        const eligible = isBrutalEventEligible(state, ev.id);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => drawChronoBrutalEvent(ev.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${
                              round.chronoActiveEvent === ev.id
                                ? 'bg-red-500 text-white border-white'
                                : eligible
                                ? 'bg-slate-900 text-emerald-300 border-emerald-500/40 hover:border-red-400/60'
                                : 'bg-slate-950 text-slate-500 border-slate-800 opacity-65'
                            }`}
                            title={`${ev.ruleSummary} (${eligible ? 'เข้าเงื่อนไขตอนนี้' : 'ไม่มีทีมเข้าเงื่อนไขตอนนี้ — ระบบสุ่มจะข้ามอัตโนมัติ'})`}
                          >
                            {ev.icon} {ev.title.replace(/^\d+\.\s*/, '')}
                            {!eligible ? ' (ข้าม)' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Host Preview Card */}
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <EyeOff className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-mono font-black text-amber-300 uppercase">
                      HOST PREVIEW • ซ่อนจากผู้เล่นขณะ STANDBY
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400 text-amber-300 font-mono text-xs font-black">
                      🎯 เฉลย (ลับ):{' '}
                      {(round.yearMax ?? 2026) < 1000
                        ? ''
                        : round.yearUnit === 'BE'
                        ? 'พ.ศ. '
                        : 'ค.ศ. '}
                      {round.targetYear}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      ({round.yearMin ?? 1980}–{round.yearMax ?? 2026})
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-base font-black text-white">{round.questionText}</div>
                  <div className="text-xs text-slate-400 mt-1">{round.subtitle}</div>
                </div>

                {/* Sub2 Trap & Shield Inventory Status + Locked Parity Badge */}
                {chronoSub === 'CHRONO_SUB2_TRAP' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TEAM_ORDER.map((tid) => {
                      const quota = round.chronoQuotas?.[tid] ?? 0;
                      const shieldInv = round.chronoShieldInventory?.[tid] ?? 0;
                      const trapsOnMe = TEAM_ORDER.reduce(
                        (acc, from) => acc + (round.chronoTrapsPlaced?.[from]?.[tid] || 0),
                        0
                      );
                      const activeShield = round.chronoShields?.[tid] ?? 0;
                      const netTraps = getChronoNetTraps(round, tid);
                      const lockedParity = getDeterministicLockedParity(round, tid);
                      const step = getChronoSliderStep(netTraps);
                      return (
                        <div
                          key={tid}
                          className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="font-bold text-white truncate">
                              {teams[tid].icon} {teams[tid].name}
                            </div>
                            {netTraps >= 1 && (
                              <span
                                className="px-1.5 py-0.5 rounded bg-red-600 text-white font-mono text-[10px] font-black border border-yellow-300 shrink-0"
                                title={
                                  netTraps === 1
                                    ? `ติดกับดักสุทธิ 1 ลูก: ล็อกเฉพาะปีเลข${
                                        lockedParity === 'EVEN' ? 'คู่' : 'คี่'
                                      }`
                                    : `ติดกับดักสุทธิ ${netTraps} ลูก: บังคับทีละ ${step} ปี (หาร ${step} ลงตัว)`
                                }
                              >
                                {netTraps === 1
                                  ? lockedParity === 'EVEN'
                                    ? '🔒 คู่'
                                    : '🔒 คี่'
                                  : `🔒 ทีละ ${step}`}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-amber-300 mt-0.5">
                            คลัง: 💣{quota} 🛡️{shieldInv}
                          </div>
                          <div className="text-[11px] font-mono text-rose-300">
                            โดนปา: {trapsOnMe} | ยกโล่: {activeShield} | สุทธิ: {netTraps}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {chronoSub === 'CHRONO_SUB3_FAST_FINGER' && (
                  <div className="rounded-xl bg-slate-950 border-2 border-amber-500/50 p-3 space-y-3">
                    {/* Host Chair Display Mode Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                      <div>
                        <div className="text-xs font-black text-amber-300">
                          🪑 โหมดแสดงเก้าอี้ดนตรี 10 ตัวบนจอใหญ่ (/display)
                        </div>
                        <div className="text-[11px] text-slate-400">
                          ผู้เล่นวางมือถือแล้ววิ่งไปนั่งเก้าอี้ 1–10 หน้าห้อง (เรียงซ้ายไปขวา)
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-700">
                        <button
                          type="button"
                          onClick={() => updateRoundConfig({ offlineChairMode: 'full_row' })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                            (round.offlineChairMode || 'full_row') === 'full_row'
                              ? 'bg-amber-400 text-slate-950 shadow'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          🪑 แสดงครบ 10 เก้าอี้
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRoundConfig({ offlineChairMode: 'anchors_only' })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                            round.offlineChairMode === 'anchors_only'
                              ? 'bg-amber-400 text-slate-950 shadow'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          🎯 แสดงแค่หัว-ท้าย
                        </button>
                      </div>
                    </div>

                    {/* Spatial 10-Chair Seat-Assignment Matrix (Game 2.3) */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-black text-emerald-300">
                          🪑 แผงระบุทีมนั่งเก้าอี้ดนตรี 10 ตัว (Game 2.3 — จิ้มเลือกทีมตามเก้าอี้จริงหน้าห้อง แล้วกดคำนวณคะแนนอัตโนมัติ)
                        </span>
                        <span className="font-mono text-[11px] text-amber-300">
                          เก้าอี้ที่ถูกต้อง: เก้าอี้ #{Math.max(1, round.targetYear - (round.yearMin ?? 1980) + 1)} ({round.targetYear}) • ตรงเป๊ะ +1,000 ฿ • ±1–2 ปี +400 ฿ • เกิน 2 ปี -200 ฿
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
                        {Array.from({ length: 10 }, (_, idx) => {
                          const minY = round.yearMin ?? 1980;
                          const yr = minY + idx;
                          const chairKey = String(yr);
                          const assignedTid = round.offlineChairAssignments?.[chairKey] || null;
                          const diff = Math.abs(yr - round.targetYear);
                          const isExact = diff === 0;
                          const isNear = diff > 0 && diff <= 2;

                          return (
                            <div
                              key={chairKey}
                              className={`p-2 rounded-xl border flex flex-col justify-between gap-2 ${
                                isExact
                                  ? 'bg-amber-950/70 border-amber-400'
                                  : isNear
                                  ? 'bg-emerald-950/50 border-emerald-500/60'
                                  : 'bg-slate-900 border-slate-800'
                              }`}
                            >
                              <div className="text-center">
                                <div className="text-[10px] font-mono font-black text-amber-300">
                                  🪑 เก้าอี้ {idx + 1}
                                </div>
                                <div className="font-mono font-black text-sm text-white mt-0.5">
                                  {yr}
                                </div>
                                <div className="text-[10px] font-mono font-bold text-slate-400">
                                  {isExact ? '🎯 +1,000 ฿' : isNear ? `✨ ±${diff} (+400)` : `ห่าง ${diff}`}
                                </div>
                              </div>

                              <div className="grid grid-cols-5 gap-0.5 pt-1 border-t border-slate-800">
                                {TEAM_ORDER.map((tid) => {
                                  const active = assignedTid === tid;
                                  return (
                                    <button
                                      key={tid}
                                      type="button"
                                      onClick={() =>
                                        assignOfflineChair(chairKey, active ? null : tid)
                                      }
                                      className={`py-1 rounded font-mono font-black text-[10px] border cursor-pointer transition ${
                                        active
                                          ? 'bg-amber-400 text-slate-950 border-white shadow'
                                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-amber-400/60'
                                      }`}
                                    >
                                      T{teams[tid].number}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  onClick={() => assignOfflineChair(chairKey, null)}
                                  className={`py-1 rounded font-bold text-[9px] border cursor-pointer transition ${
                                    !assignedTid
                                      ? 'bg-slate-700 text-white border-slate-500'
                                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                                  }`}
                                >
                                  ว่าง
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {TEAM_ORDER.map((tid) => {
                            const minY = round.yearMin ?? 1980;
                            const seatedYears = Array.from({ length: 10 }, (_, i) => minY + i).filter(
                              (yr) => round.offlineChairAssignments?.[String(yr)] === tid
                            );
                            return (
                              <span
                                key={tid}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-bold"
                              >
                                {teams[tid].icon} T{teams[tid].number}:{' '}
                                <span className="text-amber-300 font-mono">
                                  {seatedYears.length > 0 ? seatedYears.join(', ') : 'ไม่ได้นั่ง'}
                                </span>
                              </span>
                            );
                          })}
                        </div>

                        <SafeActionButton
                          type="button"
                          loadingText="กำลังคำนวณคะแนน..."
                          onClick={() => {
                            const res = calculateAndAwardOfflineChairs();
                            if (res?.summary && res.summary.length > 0) {
                              onShowFeedback(res.summary);
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs border-2 border-white shadow-lg cursor-pointer transition"
                        >
                          💰 คำนวณและแจกคะแนนอัตโนมัติ (Calculate & Award)
                        </SafeActionButton>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400 font-bold">เวลา:</span>
                    {[20, 25, 30, 35, 45].map((sec) => (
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
                        if (window.confirm('ล้างคำตอบรอบนี้และกลับเข้า STANDBY?')) {
                          resetRoundSubmissions();
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/60 font-bold flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>ล้างคำตอบรอบนี้</span>
                    </SafeActionButton>

                    <SafeActionButton
                      type="button"
                      showSpinner={false}
                      onClick={finishChronoGame}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-bold flex items-center gap-1"
                    >
                      <Map className="w-3 h-3" />
                      <span>กลับ World Map</span>
                    </SafeActionButton>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* EDIT QUESTIONS SUB-TAB */
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-black text-white">📝 แก้ไขโจทย์ & ปีเฉลยเกมที่ 2</h3>
              <p className="text-xs text-slate-400">
                เลือกข้อที่ต้องการแก้ไข (เมื่อโหลดแล้วสามารถแก้ปีเฉลย ขอบเขตปี และข้อความได้สดๆ)
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {chronoPresets.map((p, idx) => (
                <SafeActionButton
                  key={p.id}
                  type="button"
                  showSpinner={false}
                  onClick={() => loadPreset(p)}
                  className={`px-2 py-1 rounded-lg text-xs font-mono font-bold border ${
                    round.presetId === p.id
                      ? 'bg-amber-400 text-slate-950 border-white'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {idx + 1}
                </SafeActionButton>
              ))}
            </div>
          </div>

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

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-800">
            <div>
              <label className="text-xs text-emerald-300 font-bold">ด่านย่อย:</label>
              <select
                value={chronoSub}
                onChange={(e) =>
                  updateRoundConfig({
                    chronoSubRound: e.target.value as ChronoSubRound,
                    chronoPhase:
                      e.target.value === 'CHRONO_SUB2_TRAP' ? 'SPIN_WHEEL' : 'YEAR_GUESS',
                  })
                }
                className="w-full mt-1 px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
              >
                <option value="CHRONO_SUB1_CLASSIC">1. Classic</option>
                <option value="CHRONO_SUB2_TRAP">2. Time Trap (Wheel)</option>
                <option value="CHRONO_SUB3_FAST_FINGER">3. Fast Finger</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-emerald-300 font-bold">หน่วยปี:</label>
              <select
                value={round.yearUnit || 'AD'}
                onChange={(e) => updateRoundConfig({ yearUnit: e.target.value as YearUnit })}
                className="w-full mt-1 px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-amber-300"
              >
                <option value="AD">ค.ศ. (AD)</option>
                <option value="BE">พ.ศ. (BE)</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 font-bold">Min Year:</label>
              <input
                type="number"
                value={round.yearMin ?? 1980}
                onChange={(e) => updateRoundConfig({ yearMin: Number(e.target.value) })}
                className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 font-bold">Max Year:</label>
              <input
                type="number"
                value={round.yearMax ?? 2026}
                onChange={(e) => updateRoundConfig({ yearMax: Number(e.target.value) })}
                className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-amber-300 font-bold">Correct Year:</label>
              <input
                type="number"
                value={round.targetYear}
                onChange={(e) => updateRoundConfig({ targetYear: Number(e.target.value) })}
                className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-amber-500/60 font-mono text-base font-black text-amber-300"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
