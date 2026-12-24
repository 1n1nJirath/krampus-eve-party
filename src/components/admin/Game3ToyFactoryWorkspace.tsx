import { getToyFactoryElfHelp } from '../../logic/elfPowers';
import React, { useState } from 'react';
import { Cog, EyeOff, Map, Users } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import {
  getToyFactoryRoundScore,
  getToyFactoryTimerStage,
  isToyFactoryBlackoutActive,
  isToyFactoryWildcard,
} from '../../logic/toyFactoryLogic';
import { SafeActionButton } from '../SafeActionButton';
import { RoundStepperBar } from './RoundStepperBar';
import { ShowDirectorBar } from './ShowDirectorBar';

interface Game3ToyFactoryWorkspaceProps {
  onAdvanceToGame4: () => void;
  onOpenTeamsSettings: () => void;
}

async function compressImageFileToSyncSafeDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const attempts: Array<{ maxW: number; quality: number }> = [
    { maxW: 320, quality: 0.7 },
    { maxW: 260, quality: 0.55 },
    { maxW: 200, quality: 0.45 },
    { maxW: 160, quality: 0.35 },
  ];
  for (const { maxW, quality } of attempts) {
    const scale = Math.min(1, maxW / Math.max(1, bitmap.width));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/webp', quality);
    if (dataUrl.length <= 1800) {
      bitmap.close();
      return dataUrl;
    }
  }
  bitmap.close();
  throw new Error('รูปภาพมีขนาดใหญ่เกินขีดจำกัด Realtime Sync (< 2 KB) แนะนำให้วางเป็น URL หรือ path /assets/...');
}

export const Game3ToyFactoryWorkspace: React.FC<Game3ToyFactoryWorkspaceProps> = ({
  onAdvanceToGame4,
  onOpenTeamsSettings,
}) => {
  const {
    state,
    startToyFactoryGame,
    advanceFromToyFactoryRoleAnnounce,
    selectToyFactoryDataset,
    startToyFactoryMemorize,
    beginToyFactoryMemorizeTimer,
    startToyFactoryActionPhase,
    beginToyFactoryActionTimer,
    enterToyFactoryRevealPhase,
    judgeToyFactorySlot,
    revealAllToyFactorySlots,
    revealToyFactoryMystery,
    finalizeToyFactoryRound,
    nextToyFactoryRound,
    updateToyFactoryDataset,
    finishToyFactoryGame,
    toggleGame3CardsUnlocked,
    toggleGame3ImageZoom,
    startLastManStandingGame,
    updateRoundConfig,
    openQuestionPreview,
    startTimer,
    lockRound,
    revealRound,
    resetRoundSubmissions,
    setGame3SortingDuration,
  } = useGame();

  const { round, teams } = state;
  const [subTab, setSubTab] = useState<'LIVE' | 'EDIT'>('LIVE');

  const isOnAir = round.gameStage === 'QUIXORT' && Boolean(round.toyFactory);
  const isFreestyleOnAir =
    round.gameStage === 'QUIXORT' && !round.toyFactory && round.id.startsWith('free-');
  const tf = round.toyFactory;
  const datasets = state.toyFactoryDatasets || [];
  const pair = tf?.pairings?.[tf.roundIndex - 1];
  const activeDs = datasets.find((d) => d.id === tf?.selectedDatasetId);
  const score = getToyFactoryRoundScore(
    tf?.revealSlots || [],
    getToyFactoryElfHelp(state.teams, tf?.pairings[tf.roundIndex - 1])
  );

  const isStandbyTopicSelect =
    isOnAir && tf?.phase === 'TOPIC_SELECT' && round.status === 'IDLE';
  const isWaitingForDatasetPick =
    isOnAir && tf?.phase === 'TOPIC_SELECT' && round.status === 'ACTIVE';

  const handleNext = () => {
    if (!tf) return;
    if (tf.roundIndex >= tf.pairings.length) {
      finishToyFactoryGame();
    } else {
      nextToyFactoryRound();
    }
  };

  const activeStep: 1 | 2 | 3 | 4 = !tf
    ? 1
    : tf.phase === 'ROLE_ANNOUNCE' || isStandbyTopicSelect || tf.phase === 'TOPIC_REVEAL' || tf.phase === 'PREP_10S'
    ? 2
    : isWaitingForDatasetPick
    ? 2
    : tf.phase === 'ACTION' || (tf.phase === 'REVEAL_JUDGE' && !round.rewardsApplied)
    ? 3
    : 4;

  const isBlackoutActive = Boolean(tf && isToyFactoryBlackoutActive(tf, Date.now()));

  return (
    <div className="space-y-4">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cog className="w-5 h-5 text-purple-400" />
          <h2 className="text-base md:text-lg font-black text-white">
            เกมที่ 3: The Toy Factory Chaos (4 รอบ)
          </h2>
          {isOnAir && (
            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400 text-purple-200 text-[10px] font-mono font-black">
              รอบ {tf?.roundIndex}/{tf?.pairings.length} • {tf?.phase}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenTeamsSettings}
            className="px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1"
          >
            <Users className="w-3.5 h-3.5 text-amber-400" />
            <span>รายชื่อสมาชิก</span>
          </button>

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
              📝 Edit Datasets ({datasets.length} ชุด)
            </button>
          </div>
        </div>
      </div>

      {subTab === 'LIVE' ? (
        !isOnAir || !tf || !pair ? (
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
            <div className="rounded-2xl bg-purple-950/35 border-2 border-purple-400/60 p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-base font-black text-white">
                  พร้อมเริ่มเกมที่ 3: สุ่มจับคู่แก๊งจัดเรียง vs แก๊งถือข้อมูล (4 รอบ)
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  กดปุ่มด้านขวาเพื่อสุ่มจับคู่ 4 รอบ และเข้าสู่โหมด 🟡 STANDBY (ล็อกปุ่มเลือกหัวข้อไว้จนกว่า Host จะกดเริ่ม)
                </p>
              </div>
              <SafeActionButton
                type="button"
                loadingText="กำลังสุ่มจับคู่..."
                onClick={startToyFactoryGame}
                className="px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-sm shadow-lg transition shrink-0"
              >
                🎲 เริ่มเกมที่ 3 (เข้าโหมด STANDBY)
              </SafeActionButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Active Pairing & 4-Role Badges + Sorting Duration Toggle */}
            <div className="rounded-2xl bg-slate-900 border border-purple-500/40 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1.5 rounded-xl bg-sky-950 border border-sky-400/50 text-sky-200 font-black inline-flex items-center gap-1.5">
                  <img src={`/art/char-${((teams[pair.sortingTeamId].number - 1) % 4) + 1}.png`} alt="" className="w-5 h-5 object-contain" />
                  🎯 แก๊งเลือกกล่อง: แก๊ง {teams[pair.sortingTeamId].number}
                </span>
                <span className="px-2.5 py-1.5 rounded-xl bg-amber-950 border border-amber-500/50 text-amber-200 font-black inline-flex items-center gap-1.5">
                  <img src={`/art/char-${((teams[pair.holdingTeamId].number - 1) % 4) + 1}.png`} alt="" className="w-5 h-5 object-contain" />
                  🃏 แก๊งถือคำตอบ: แก๊ง {teams[pair.holdingTeamId].number}
                </span>
                <span className="px-2.5 py-1.5 rounded-xl bg-emerald-950 border border-emerald-500/50 text-emerald-200 font-black inline-flex items-center gap-1.5">
                  <img src={`/art/char-${((teams[pair.sortingTeamId].number - 1) % 4) + 1}.png`} alt="" className="w-5 h-5 object-contain" />
                  🧩 แก๊งเรียง: แก๊ง {teams[pair.sortingTeamId].number}
                </span>
                <span className="px-2.5 py-1.5 rounded-xl bg-rose-950 border border-rose-500/50 text-rose-200 font-black inline-flex items-center gap-1.5">
                  😈 แก๊งแกล้ง (⚙️ ดับไฟ):{' '}
                  {TEAM_ORDER.filter(
                    (tid) => tid !== pair.sortingTeamId && tid !== pair.holdingTeamId
                  )
                    .map((tid) => `แก๊ง ${teams[tid].number}`)
                    .join(', ')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="inline-flex items-center rounded-lg bg-slate-950 border border-slate-700 p-0.5 gap-0.5">
                  <span className="px-1.5 text-[10px] font-bold text-slate-400">เวลาเรียง:</span>
                  {([90, 120, 150] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setGame3SortingDuration(sec)}
                      className={`px-2 py-0.5 rounded font-black text-[11px] ${
                        (tf.sortingDurationSec || 120) === sec
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {sec} วิ
                    </button>
                  ))}
                </div>
                <span
                  className={`px-2 py-0.5 rounded font-bold flex items-center gap-1 ${
                    isBlackoutActive
                      ? 'bg-rose-900 border border-rose-400 text-rose-100 animate-pulse'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  <Cog className="w-3 h-3" />
                  <span>
                    {isBlackoutActive
                      ? '⚙️ Blackout Active — ซ่อนหัก -10 วิ'
                      : tf.lastBlackoutTeamId === 'KRAMPUS'
                      ? 'ไม่มีแก๊งกด ครามปุสดับไฟเองแล้ว'
                      : `ดับไฟใช้แล้ว ${(tf.blackoutUsedByTeams || []).length}/2 แก๊ง`}
                  </span>
                </span>
                {tf.phase === 'ACTION' && (
                  <span className="px-2 py-0.5 rounded font-bold bg-slate-800 text-slate-300">
                    📱 แก๊งแกล้งส่งลำดับแล้ว {Object.keys(tf.saboteurSubmissions || {}).length}/2 แก๊ง
                  </span>
                )}

                <SafeActionButton
                  type="button"
                  showSpinner={false}
                  onClick={() => {
                    if (window.confirm('สุ่มจับคู่เริ่มเกมที่ 3 ใหม่ตั้งแต่รอบที่ 1?')) {
                      startToyFactoryGame();
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-purple-300 border border-purple-500/40 font-bold"
                >
                  🎲 สุ่มคู่ใหม่
                </SafeActionButton>
              </div>
            </div>

            {/* Shared ShowDirectorBar */}
            {(() => {
              const sortDur = tf.sortingDurationSec || 120;
              const timerStage = getToyFactoryTimerStage(round);
              const g3Phases = [
                { id: 'ROLE_ANNOUNCE', label: '0. ประกาศบทบาท' },
                { id: 'TOPIC_SELECT', label: '1. เลือกกล่อง' },
                { id: 'TOPIC_REVEAL', label: '2. เปิดกล่อง' },
                { id: 'PREP_10S', label: '3. จำ 60 วิ' },
                { id: 'ACTION', label: `4. เรียง ${sortDur} วิ` },
                { id: 'REVEAL_JUDGE', label: '5. ตรวจคำตอบ' },
                { id: 'ROUND_SUMMARY', label: '6. สรุปคะแนนรอบ' },
              ];
              const curIdx = Math.max(
                0,
                g3Phases.findIndex((p) => p.id === tf.phase)
              );
              let g3NextLabel = '▶ ดำเนินการขั้นถัดไป';
              let g3NextAction = () => {};
              if (round.briefingOpen) {
                g3NextLabel = '▶ ปิดสไลด์กติกา & เข้าเกม';
                g3NextAction = () => updateRoundConfig({ briefingOpen: false });
              } else if (tf.phase === 'ROLE_ANNOUNCE') {
                g3NextLabel = '▶ ไปเลือกกล่องหมวดปริศนา';
                g3NextAction = advanceFromToyFactoryRoleAnnounce;
              } else if (tf.phase === 'TOPIC_SELECT') {
                if (round.status === 'IDLE') {
                  g3NextLabel = '▶ ปลดล็อกให้เลือกกล่องปริศนา';
                  g3NextAction = startTimer;
                } else {
                  g3NextLabel = '⏳ รอแก๊งเรียงเลือกกล่อง 1–6...';
                  g3NextAction = () => {};
                }
              } else if (tf.phase === 'TOPIC_REVEAL') {
                g3NextLabel = '▶ เข้าสู่ช่วงจำข้อมูล (60 วิ · ยังไม่จับเวลา)';
                g3NextAction = startToyFactoryMemorize;
              } else if (tf.phase === 'PREP_10S') {
                if (timerStage === 'NOT_STARTED') {
                  g3NextLabel = '▶ เริ่มจับเวลาจำข้อมูล (60 วิ)';
                  g3NextAction = beginToyFactoryMemorizeTimer;
                } else {
                  g3NextLabel = `▶ เข้าสู่ช่วงเรียง (${sortDur} วิ · ยังไม่จับเวลา)`;
                  g3NextAction = startToyFactoryActionPhase;
                }
              } else if (tf.phase === 'ACTION') {
                if (timerStage === 'NOT_STARTED') {
                  g3NextLabel = `▶ เริ่มจับเวลาเรียง (${sortDur} วิ)`;
                  g3NextAction = beginToyFactoryActionTimer;
                } else {
                  g3NextLabel = '▶ เข้าหน้าตรวจคำตอบ';
                  g3NextAction = enterToyFactoryRevealPhase;
                }
              } else if (tf.phase === 'REVEAL_JUDGE') {
                g3NextLabel =
                  score.unjudgedCount > 0
                    ? `⏳ ตรวจ ✓/✗ อีก ${score.unjudgedCount} ช่องก่อนสรุปคะแนน`
                    : '▶ สรุปคะแนนรอบนี้';
                g3NextAction = finalizeToyFactoryRound;
              } else if (tf.phase === 'ROUND_SUMMARY') {
                g3NextLabel =
                  tf.roundIndex >= tf.pairings.length
                    ? '▶ จบห้อง 3 กลับแผนที่'
                    : `▶ รอบถัดไป (${tf.roundIndex + 1}/${tf.pairings.length})`;
                g3NextAction = handleNext;
              }

              let g3ConfirmWarning: string | null = null;
              if (
                (tf.phase === 'PREP_10S' || tf.phase === 'ACTION') &&
                timerStage === 'RUNNING'
              ) {
                g3ConfirmWarning = 'เวลายังเดินอยู่ — กดอีกครั้งเพื่อข้ามเลย';
              }

              return (
                <ShowDirectorBar
                  phases={g3Phases.map((p, idx) => ({
                    ...p,
                    active: idx === curIdx,
                    done: idx < curIdx || (p.id === 'ROUND_SUMMARY' && Boolean(round.rewardsApplied)),
                  }))}
                  nextLabel={g3NextLabel}
                  onNext={g3NextAction}
                  nextDisabled={
                    !round.briefingOpen &&
                    ((tf.phase === 'TOPIC_SELECT' && round.status === 'ACTIVE') ||
                      (tf.phase === 'REVEAL_JUDGE' && score.unjudgedCount > 0))
                  }
                  confirmWarning={g3ConfirmWarning}
                  statusBadge={isBlackoutActive ? '⚙️ Blackout Active — ซ่อนหัก -10 วิ' : undefined}
                />
              );
            })()}

            {/* Phase Specific Workspace */}
            {tf.phase === 'ROLE_ANNOUNCE' && pair && (
              <div className="rounded-2xl bg-slate-900 border border-amber-500/50 p-4 space-y-2">
                <div className="text-xs font-black text-amber-300">
                  📢 กำลังประกาศบทบาทประจำรอบ {tf.roundIndex}/{tf.pairings.length} บนจอโปรเจกเตอร์
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-sky-950/50 border border-sky-500/40 p-2.5 text-sky-200 font-bold">
                    🧩 แก๊งเรียงหน้าเวที: {teams[pair.sortingTeamId]?.icon} {teams[pair.sortingTeamId]?.name}
                  </div>
                  <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 p-2.5 text-amber-200 font-bold">
                    🃏 แก๊งถือคำตอบ: {teams[pair.holdingTeamId]?.icon} {teams[pair.holdingTeamId]?.name}
                  </div>
                  <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 p-2.5 text-rose-200 font-bold">
                    😈 แก๊งแกล้ง:{' '}
                    {TEAM_ORDER.filter((t) => t !== pair.sortingTeamId && t !== pair.holdingTeamId)
                      .map((t) => `${teams[t]?.icon} ${teams[t]?.name}`)
                      .join(' · ')}
                  </div>
                </div>
              </div>
            )}

            {tf.phase === 'TOPIC_SELECT' && (
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <EyeOff className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-black text-amber-300">
                      {isStandbyTopicSelect
                        ? '🟡 STANDBY — กด Step 2 เพื่อให้แก๊งจัดเรียงเห็น & เลือกชุดข้อมูล'
                        : '🟢 ปลดล็อกแล้ว — รอแก๊งจัดเรียงเลือกบนมือถือ (หรือ Host กดเลือกแทนด้านล่าง)'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {datasets.map((ds, dIdx) => {
                    const used = tf.usedDatasetIds.includes(ds.id);
                    return (
                      <div
                        key={ds.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          used
                            ? 'bg-slate-950/40 border-slate-800 opacity-50'
                            : 'bg-slate-950 border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">
                            🎁 กล่องที่ {dIdx + 1}: {ds.title}
                          </div>
                          <div className="text-[11px] text-amber-300 truncate">{ds.direction}</div>
                        </div>
                        <SafeActionButton
                          type="button"
                          showSpinner={false}
                          disabled={used || isStandbyTopicSelect}
                          onClick={() => selectToyFactoryDataset(pair.sortingTeamId, ds.id, dIdx + 1)}
                          className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-[11px] shrink-0"
                        >
                          {used ? 'เปิดแล้ว' : `เปิดกล่อง ${dIdx + 1}`}
                        </SafeActionButton>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(tf.phase === 'TOPIC_REVEAL' ||
              tf.phase === 'PREP_10S' ||
              tf.phase === 'ACTION') && (
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-purple-300 font-bold">
                      HOST SECRET VIEW — รายชื่อคนถือข้อมูลรอบนี้
                    </div>
                    {activeDs && (
                      <div className="text-sm font-black text-white">
                        {activeDs.title} • <span className="text-amber-300">{activeDs.direction}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeDs?.imageUrl && (
                      <button
                        type="button"
                        onClick={() => toggleGame3ImageZoom()}
                        className={`px-3 py-1 rounded-lg text-xs font-black border cursor-pointer transition ${
                          tf.imageZoomOpen
                            ? 'bg-sky-500 text-slate-950 border-white shadow'
                            : 'bg-slate-950 hover:bg-slate-800 text-sky-300 border-sky-400/60'
                        }`}
                      >
                        {tf.imageZoomOpen
                          ? '🖼️ ย่อรูปโผบนจอใหญ่'
                          : '🖼️ ซูม/ย่อรูปโผบนจอใหญ่'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleGame3CardsUnlocked()}
                      className={`px-3 py-1 rounded-lg text-xs font-black border cursor-pointer transition ${
                        tf.game3CardsUnlocked
                          ? 'bg-emerald-500 text-slate-950 border-white shadow'
                          : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border-amber-400/60'
                      }`}
                    >
                      {tf.game3CardsUnlocked
                        ? '👁️ เปิดการ์ดผู้เล่นค้างไว้อยู่ (กดเพื่อซ่อน)'
                        : '👁️ ปลดล็อกให้ผู้เล่นดูการ์ดตัวเอง'}
                    </button>
                    <SafeActionButton
                      type="button"
                      showSpinner={false}
                      onClick={finishToyFactoryGame}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1"
                    >
                      <Map className="w-3 h-3" />
                      <span>กลับ World Map</span>
                    </SafeActionButton>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {tf.assignments.map((a, idx) => {
                    const isWildcard = isToyFactoryWildcard(a);
                    return (
                      <div
                        key={`${a.itemId}-${idx}`}
                        className={`p-2.5 rounded-xl border text-xs ${
                          isWildcard
                            ? 'bg-purple-950/40 border-rose-400/70'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-amber-300 truncate">👤 {a.memberName}</span>
                          {isWildcard && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-700 text-amber-100 text-[10px] font-black shrink-0">
                              🎭 ?
                            </span>
                          )}
                        </div>
                        <div className="font-black text-white mt-0.5 truncate">{a.label}</div>
                        <div className="text-[11px] font-mono text-emerald-300 mt-0.5">
                          ค่าจริง: {a.realValue}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tf.phase === 'REVEAL_JUDGE' && (
              <div className="rounded-2xl bg-slate-900 border border-amber-500/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-black text-amber-300">
                    📋 ตรวจคำตอบเรียงจากบนลงล่าง (#1 ➔ #{tf.revealSlots.length}) • ถูก {score.correctCount} ช่อง • ผิด {score.wrongCount} ช่อง{score.unjudgedCount === 0 ? ` • แก๊งเรียง +${score.sortingReward} ฿ • แก๊งถือคำตอบ +${score.holdingReward} ฿` : ''}{score.isHoldingCursed ? ' (แก๊งถือคำตอบติดคำสาป)' : ''}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeDs && (
                      <span className="text-xs text-slate-300 font-bold">{activeDs.direction}</span>
                    )}
                    <SafeActionButton
                      type="button"
                      showSpinner={false}
                      onClick={revealAllToyFactorySlots}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                    >
                      ✨ เปิดกล่องที่เหลือทั้งหมด (ยังต้องกด ✓/✗)
                    </SafeActionButton>
                  </div>
                </div>

                {activeDs?.imageUrl && (
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-2 flex items-center gap-3">
                    <img
                      src={activeDs.imageUrl}
                      alt={activeDs.title}
                      className="w-16 h-12 rounded-lg object-cover border border-amber-400/50 shrink-0"
                    />
                    <div className="text-xs text-slate-300 font-bold truncate">
                      🖼️ ภาพประกอบ: {activeDs.title}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2.5">
                  {tf.revealSlots.map((slot) => (
                    <div
                      key={slot.index}
                      className={`p-3 rounded-xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        slot.verdict === 'CORRECT'
                          ? 'bg-emerald-950/60 border-emerald-400'
                          : slot.verdict === 'WRONG'
                          ? 'bg-red-950/60 border-red-500'
                          : 'bg-slate-950 border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 font-mono font-black text-sm flex items-center justify-center shrink-0">
                          #{slot.index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-black text-white leading-snug flex flex-wrap items-center gap-1.5">
                            {isToyFactoryWildcard(slot) && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-700 text-amber-100 text-[10px] font-black">
                                🎭 ? ตัวป่วน
                              </span>
                            )}
                            <span>{slot.label}</span>
                            {slot.realValue ? (
                              <span className="text-amber-300 font-mono">({slot.realValue})</span>
                            ) : (
                              <span className="text-amber-300 font-mono">
                                (... {activeDs?.unitLabel || 'หน่วย'})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            👤 คนถือ: {slot.holderName}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 justify-end">
                        {slot.isMystery && !slot.revealed && (
                          <SafeActionButton
                            type="button"
                            showSpinner={false}
                            onClick={() => revealToyFactoryMystery(slot.index)}
                            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 text-black font-black text-sm"
                          >
                            🔦 เปิด ???
                          </SafeActionButton>
                        )}
                        <SafeActionButton
                          type="button"
                          showSpinner={false}
                          onClick={() => judgeToyFactorySlot(slot.index, 'CORRECT')}
                          className={`min-h-[48px] min-w-[84px] px-4 py-2.5 rounded-xl font-black text-sm ${
                            slot.verdict === 'CORRECT'
                              ? 'bg-emerald-500 text-black shadow'
                              : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40'
                          }`}
                        >
                          ✓ ถูก
                        </SafeActionButton>
                        <SafeActionButton
                          type="button"
                          showSpinner={false}
                          onClick={() => judgeToyFactorySlot(slot.index, 'WRONG')}
                          className={`min-h-[48px] min-w-[84px] px-4 py-2.5 rounded-xl font-black text-sm ${
                            slot.verdict === 'WRONG'
                              ? 'bg-red-600 text-white shadow'
                              : 'bg-slate-800 hover:bg-slate-700 text-red-300 border border-red-500/40'
                          }`}
                        >
                          ✗ ผิด
                        </SafeActionButton>
                        {slot.revealed && (
                          <button
                            type="button"
                            onClick={() => judgeToyFactorySlot(slot.index, null)}
                            className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-600"
                            title="ยกเลิกการตรวจช่องนี้และปิดกล่องกลับ"
                          >
                            ↩️ ปิดคืน
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        /* EDIT DATASETS SUB-TAB */
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <div className="text-xs font-black text-purple-300">
            📚 แก้ไขคลังชุดข้อมูลเกมที่ 3 ({datasets.length} ชุด — ติ๊ก 🎭 ? ตัวป่วน ได้อิสระ แนะนำ 2–3 ช่องต่อหมวด)
          </div>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {datasets.map((ds, dIdx) => {
              const wildcardCount = ds.items.filter((it) => isToyFactoryWildcard(it)).length;
              return (
              <div
                key={ds.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-amber-300">
                    ชุดที่ {dIdx + 1}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                      wildcardCount >= 2 && wildcardCount <= 3
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/50'
                        : 'bg-rose-950 text-rose-200 border border-rose-500/50'
                    }`}
                  >
                    ตัวป่วน (?): {wildcardCount} / {ds.items.length} แนะนำ 2–3 ช่อง
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={ds.title}
                    onChange={(e) => updateToyFactoryDataset(ds.id, { title: e.target.value })}
                    placeholder={`หัวข้อที่ ${dIdx + 1}`}
                    className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-bold text-white"
                  />
                  <input
                    type="text"
                    value={ds.direction}
                    onChange={(e) => updateToyFactoryDataset(ds.id, { direction: e.target.value })}
                    placeholder="ทิศทางการเรียง"
                    className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-amber-300"
                  />
                  <input
                    type="text"
                    value={ds.unitLabel || ''}
                    onChange={(e) => updateToyFactoryDataset(ds.id, { unitLabel: e.target.value })}
                    placeholder="หน่วย (เช่น ล้านดาวน์โหลด, คน)"
                    className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-sky-300"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={ds.imageUrl || ''}
                      onChange={(e) => updateToyFactoryDataset(ds.id, { imageUrl: e.target.value })}
                      placeholder="URL รูปภาพประกอบ หรือกดอัปโหลดรูป"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-emerald-300"
                    />
                    <label className="px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-black cursor-pointer shrink-0">
                      📷 อัปรูป
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const dataUrl = await compressImageFileToSyncSafeDataUrl(file);
                            updateToyFactoryDataset(ds.id, { imageUrl: dataUrl });
                          } catch (err) {
                            window.alert(
                              err instanceof Error
                                ? err.message
                                : 'ไม่สามารถอัปโหลดรูปภาพได้'
                            );
                          }
                        }}
                      />
                    </label>
                    {ds.imageUrl && (
                      <button
                        type="button"
                        onClick={() => updateToyFactoryDataset(ds.id, { imageUrl: '' })}
                        className="px-2 py-1.5 rounded bg-red-900/70 hover:bg-red-800 text-red-200 text-[11px] font-black shrink-0"
                        title="ลบรูปประกอบ"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
                {ds.imageUrl && (
                  <div className="flex items-center gap-2 bg-slate-900/80 border border-slate-800 rounded-lg p-2">
                    <img
                      src={ds.imageUrl}
                      alt={ds.title}
                      className="h-12 w-16 rounded object-cover border border-emerald-500/40"
                    />
                    <span className="text-[11px] text-emerald-300 font-bold">
                      ✓ มีภาพประกอบสำหรับข้อนี้ (แสดงบน /display และ /play)
                    </span>
                  </div>
                )}
                <div className="space-y-1">
                  {ds.items.map((item, iIdx) => (
                    <div key={item.id} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="w-5 text-slate-400 font-mono">#{iIdx + 1}</span>
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          const nextItems = ds.items.map((it) =>
                            it.id === item.id ? { ...it, label: e.target.value } : it
                          );
                          updateToyFactoryDataset(ds.id, { items: nextItems });
                        }}
                        className="flex-1 min-w-[120px] px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white"
                      />
                      <input
                        type="text"
                        value={item.realValue}
                        onChange={(e) => {
                          const nextItems = ds.items.map((it) =>
                            it.id === item.id ? { ...it, realValue: e.target.value } : it
                          );
                          updateToyFactoryDataset(ds.id, { items: nextItems });
                        }}
                        className="w-24 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-amber-300 font-mono"
                      />
                      <label className="flex items-center gap-1 text-rose-300 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isToyFactoryWildcard(item)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            const nextItems = ds.items.map((it) =>
                              it.id === item.id
                                ? { ...it, isMysteryWildcard: checked, isMystery: checked }
                                : it
                            );
                            updateToyFactoryDataset(ds.id, { items: nextItems });
                          }}
                        />
                        <span>🎭 ? ตัวป่วน</span>
                      </label>
                    </div>
                  ))}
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
