import React, { useState } from 'react';
import { Crown, Map, RotateCcw, Trophy, Clipboard, Download, Check } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { computeFinaleSharedRanking } from '../../logic/adminFlowLogic';
import { SafeActionButton } from '../SafeActionButton';
import { TeamSouthParkAvatar } from '../SouthParkArt';

export const FinaleWorkspace: React.FC = () => {
  const {
    state,
    setGameStage,
    updateRoundConfig,
    resetAllGameData,
  } = useGame();

  const { teams, round } = state;
  const championId = round.lastMan?.winnerTeamId;
  const finaleRanked = computeFinaleSharedRanking(state);
  const revealStep = Math.max(0, Math.min(4, round.finaleRevealStep ?? 0));

  const nextStepLabels: Record<number, string> = {
    0: '▶ 1. ประกาศอันดับ 4 (💀 WASTED)',
    1: '▶ 2. ประกาศอันดับ 3 (💀 WASTED)',
    2: '▶ 3. ประกาศอันดับ 2 (💀 WASTED)',
    3: '▶ 4. 👑 มอบมงกุฎแชมป์อันดับ 1!',
    4: '🏆 ประกาศครบทุกอันดับแล้ว!',
  };

  const handleAdvanceFinaleStep = () => {
    if (round.gameStage !== 'FINALE') {
      setGameStage('FINALE');
      updateRoundConfig({ finaleRevealStep: 0 });
      return;
    }
    const nextStep = Math.min(4, revealStep + 1);
    updateRoundConfig({ finaleRevealStep: nextStep });
  };

  const [copied, setCopied] = useState(false);

  const handleCopySummary = () => {
    const lines = [
      '🎄🏆 สรุปอันดับสุดท้าย "THE KRAMPUS EVE" 👹🏆',
      '==========================================',
    ];
    finaleRanked.forEach(({ team: t, rank, ordinalLabel }) => {
      const medal =
        rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '🏅';
      lines.push(`${medal} ${ordinalLabel}: ${t.icon} ${t.name}`);
    });
    lines.push('==========================================');
    lines.push('ขอบคุณผู้กล้าทุกคนที่ร่วมเอาชีวิตรอดในคืนคริสต์มาสอีฟ!');

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadJson = () => {
    const data = {
      event: 'THE KRAMPUS EVE',
      timestamp: new Date().toISOString(),
      championId,
      championName: championId ? teams[championId]?.name : finaleRanked[0]?.team.name || null,
      finalRankings: finaleRanked.map(({ team: t, rank, ordinalLabel }) => ({
        rank,
        rankLabel: ordinalLabel,
        teamId: t.id,
        name: t.name,
        icon: t.icon,
      })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krampus-eve-results-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-amber-950/60 via-slate-900 to-red-950/60 border-2 border-amber-400/60 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-black text-amber-300 uppercase">
              <Crown className="w-4 h-4" />
              <span>FINALE & JUDGMENT CEREMONY</span>
            </div>
            <h2 className="text-xl font-black text-white mt-0.5">
              คำพิพากษาแห่งครามปุส & ตารางสรุปแชมป์
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {round.gameStage !== 'FINALE' ? (
              <SafeActionButton
                type="button"
                loadingText="กำลังเปิด Finale..."
                onClick={() => {
                  setGameStage('FINALE');
                  updateRoundConfig({ finaleRevealStep: 0 });
                }}
                className="min-h-[56px] px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-base flex items-center gap-2 shadow-[0_0_24px_rgba(251,191,36,0.4)]"
              >
                <Trophy className="w-5 h-5" />
                <span>▶ เปิดหน้า Finale (เตรียมประกาศอันดับ #4 ➔ #1)</span>
              </SafeActionButton>
            ) : (
              <>
                <SafeActionButton
                  type="button"
                  disabled={revealStep >= 4}
                  loadingText="กำลังประกาศ..."
                  onClick={handleAdvanceFinaleStep}
                  className="min-h-[56px] px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 disabled:from-emerald-600 disabled:to-emerald-700 disabled:text-white text-slate-950 font-black text-base flex items-center gap-2 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
                >
                  <Trophy className="w-5 h-5" />
                  <span>{nextStepLabels[revealStep]}</span>
                </SafeActionButton>
                {revealStep > 0 && (
                  <button
                    type="button"
                    onClick={() => updateRoundConfig({ finaleRevealStep: 0 })}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-bold text-xs"
                  >
                    ↺ เริ่มประกาศใหม่
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleCopySummary}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs border flex items-center gap-1.5 transition ${
                copied
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/50'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}
              <span>{copied ? 'คัดลอกลงคลิปบอร์ดแล้ว!' : '📋 สรุปผลลง LINE/Discord'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/50 font-bold text-xs flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>💾 ดาวน์โหลด JSON</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {finaleRanked.map(({ team: t, rank, ordinalLabel }) => {
            const isWinner = rank === 1;
            return (
              <div
                key={t.id}
                className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                  isWinner
                    ? 'bg-amber-950/50 border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.25)]'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`px-2.5 min-w-[3rem] h-12 rounded-xl border-2 flex items-center justify-center font-mono font-black text-xs shrink-0 whitespace-nowrap ${
                      isWinner
                        ? 'bg-amber-400 text-slate-950 border-white'
                        : 'bg-slate-900 border-slate-700 text-amber-300'
                    }`}
                  >
                    {ordinalLabel}
                  </span>
                  <TeamSouthParkAvatar slotNumber={t.number} className="w-12 h-12 shrink-0" />
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl shrink-0">{t.icon}</span>
                    <span className="font-black text-lg text-white truncate">{t.name}</span>
                  </div>
                </div>

                {isWinner && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black shrink-0">
                    🏆 CHAMPION
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Danger Zone Reset */}
      <div className="rounded-2xl bg-red-950/25 border border-red-800/60 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-black text-red-300">🔄 รีเซ็ตระบบเพื่อเริ่มรอบงานใหม่ทั้งหมด</div>
          <div className="text-xs text-slate-400">
            คืนค่า 1,000 ฿, 3 เกราะ, ล้างสถานะด่านและกลับสู่หน้า Lobby เริ่มต้น (ถามยืนยันก่อนทำงาน)
          </div>
        </div>
        <SafeActionButton
          type="button"
          showSpinner={false}
          onClick={() => {
            if (
              window.confirm(
                'ยืนยันการรีเซ็ตเหรียญ 1,000 ฿ และเกราะ 3 ดวงของทุกแก๊งกลับเป็นค่าเริ่มต้นทั้งหมดหรือไม่?'
              )
            ) {
              resetAllGameData();
            }
          }}
          className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white font-black text-xs flex items-center gap-1.5 shadow"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>รีเซ็ตเกมใหม่ทั้งหมด</span>
        </SafeActionButton>
      </div>
    </div>
  );
};
