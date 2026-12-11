import React, { useState } from 'react';
import { CheckCircle2, Lock, Map, QrCode, Sparkles, Trophy, Unlock, X } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import { AdminTabId } from '../../logic/adminFlowLogic';
import { GameStage } from '../../types/game';
import { SafeActionButton } from '../SafeActionButton';

interface LobbyWorkspaceProps {
  onOpenQr: () => void;
  onJumpToGameTab: (tab: AdminTabId) => void;
}

const DEMO_12_NAMES_BY_TEAM: Record<'team1' | 'team2' | 'team3' | 'team4', { name: string; motto: string; names: string[] }> = {
  team1: {
    name: 'แก๊งเด็กดื้อไม่กลัวแพะ',
    motto: 'ตอบไวไม่กลัวคำสาป!',
    names: ['บอส', 'แพรว', 'เจมส์', 'มิ้นท์', 'ต้น', 'พลอย', 'กาย', 'เฟิร์น', 'นัท', 'ใบเตย', 'โอ๊ต', 'มายด์'],
  },
  team2: {
    name: 'ซานต้าส่งมาป่วน',
    motto: 'ของขวัญไม่ต้อง ขอแค่รอด!',
    names: ['ภูมิ', 'น้ำฝน', 'เบสท์', 'ไอซ์', 'กันต์', 'เนย', 'พีท', 'กิ๊ฟ', 'เต้', 'ปอ', 'อาร์ม', 'ฟ้า'],
  },
  team3: {
    name: 'กวางเรนเดียร์สายดริฟต์',
    motto: 'ซิ่งทุกด่าน แซงทุกโค้ง!',
    names: ['วิน', 'จูน', 'แทค', 'แบม', 'ปอนด์', 'มาย', 'เค', 'นิว', 'ซัน', 'อิง', 'ตัง', 'บีม'],
  },
  team4: {
    name: 'ภาคีคุกกี้กล่องแดง',
    motto: 'เปิดกล่องเมื่อไหร่ เจอแต่เรื่อง!',
    names: ['แม็กซ์', 'พิม', 'โน้ต', 'ขิง', 'ฟลุ๊ค', 'แจน', 'ไทม์', 'ออม', 'ริว', 'ฝ้าย', 'เซน', 'เกด'],
  },
};

const WORLD_STAGES: Array<{
  stage: GameStage;
  tab: AdminTabId;
  icon: string;
  title: string;
  desc: string;
}> = [
  {
    stage: 'POLL_MINE',
    tab: 'GAME1',
    icon: '🚪',
    title: 'เกมที่ 1: 8 Doors of Krampus',
    desc: 'Snake Draft 2 ด่าน + Polarity (#1 & #8)',
  },
  {
    stage: 'TIMEJINX',
    tab: 'GAME2',
    icon: '⏳',
    title: 'เกมที่ 2: The Chrono Crush',
    desc: 'โรงหนังย้อนเวลา (Classic / Time Trap / Fast Finger)',
  },
  {
    stage: 'QUIXORT',
    tab: 'GAME3',
    icon: '⚙️',
    title: 'เกมที่ 3: Toy Factory',
    desc: 'สายพานเรียงของเล่น 4 รอบ + ปุ่มป่วน ⚙️ ดับไฟนาฬิกา',
  },
  {
    stage: 'TRIVIA_MURDER',
    tab: 'GAME4',
    icon: '💀',
    title: 'เกมที่ 4: The Last Man Standing',
    desc: 'ลานประหาร 4 รอบ + ตลาดมืด + บันไดหนีตาย 25 ขั้น',
  },
];

export const LobbyWorkspace: React.FC<LobbyWorkspaceProps> = ({
  onOpenQr,
  onJumpToGameTab,
}) => {
  const {
    state,
    updateTeamProfile,
    setGameStage,
    setStorySlideIndex,
    setProfileLocked,
    setShowLeaderboardOverlay,
    closeLeaderboardAndReturnToMap,
    startMansionGame,
    openMansionHall,
    switchEightDoorsSubRound,
    switchChronoSubRound,
    startToyFactoryGame,
    startLastManStandingGame,
  } = useGame();

  const { teams, round, clearedStages = [] } = state;
  const [startMansionModal, setStartMansionModal] = useState<'NEED_TEAMS' | 'CONFIRM' | null>(null);
  const regCount = TEAM_ORDER.filter((tid) => teams[tid].isRegistered).length;
  const sortedByCoins = [...TEAM_ORDER]
    .map((tid) => teams[tid])
    .sort((a, b) => (b.coins !== a.coins ? b.coins - a.coins : b.shields - a.shields));

  const handleLaunchStage = (stage: GameStage, tab: AdminTabId) => {
    setShowLeaderboardOverlay(false);
    if (stage === 'POLL_MINE') {
      switchEightDoorsSubRound('SUB1_SURVIVAL');
    } else if (stage === 'TIMEJINX') {
      switchChronoSubRound('CHRONO_SUB1_CLASSIC');
    } else if (stage === 'QUIXORT') {
      startToyFactoryGame();
    } else if (stage === 'TRIVIA_MURDER') {
      startLastManStandingGame();
    }
    onJumpToGameTab(tab);
  };

  return (
    <div className="space-y-4">
      {/* Cumulative Scoreboard Popup Control Banner (Automatically triggered after Game 1, 2, or 3) */}
      {state.showLeaderboardOverlay && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-950/90 via-slate-900 to-emerald-950/80 border-2 border-amber-400 p-4 shadow-[0_0_30px_rgba(245,158,11,0.3)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-400 text-slate-950">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-mono font-black text-amber-300 uppercase">
                  CUMULATIVE SCOREBOARD POPUP ACTIVE ON /DISPLAY
                </div>
                <div className="text-sm md:text-base font-black text-white">
                  กำลังแสดงตารางคะแนนสะสมหลังจบเกม — กดปิดเมื่อพร้อมแล้วเลือกเปิดเกมถัดไปด้านล่าง
                </div>
              </div>
            </div>

            <SafeActionButton
              type="button"
              showSpinner={false}
              onClick={closeLeaderboardAndReturnToMap}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shrink-0"
            >
              <X className="w-4 h-4" />
              <span>🗺️ ปิดตารางคะแนน & กลับสู่แผนที่คฤหาสน์</span>
            </SafeActionButton>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {sortedByCoins.map((t, idx) => (
              <div
                key={t.id}
                className="rounded-xl bg-slate-950/90 border border-amber-500/40 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-mono font-black text-amber-400">#{idx + 1}</span>
                  <span className="text-sm">{t.icon}</span>
                  <span className="text-xs font-black text-white truncate">{t.name}</span>
                </div>
                <span className="font-mono font-black text-xs text-amber-300 shrink-0">
                  {t.coins.toLocaleString()} ฿
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lobby Gate Hero Card */}
      <div className="rounded-2xl bg-gradient-to-r from-red-950/70 via-slate-900 to-emerald-950/60 border border-amber-500/40 p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono text-[11px] font-black uppercase">
                LOBBY & MANSION GATE
              </span>
              <span className="text-xs font-mono font-bold text-emerald-300">
                Sub-GM ลงทะเบียนแล้ว: {regCount}/4 ทีม
              </span>
              {state.roomLocked ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-bold">
                  <Lock className="w-3 h-3" /> ล็อกห้องแล้ว
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[11px] font-bold">
                  <Unlock className="w-3 h-3" /> เปิดลงทะเบียน
                </span>
              )}
            </div>
            <h2 className="text-lg font-black text-white mt-1">
              ลงทะเบียนตัวแทน 4 ทีม (คลิกที่การ์ดเพื่อสลับสถานะด้วยมือ)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SafeActionButton
              type="button"
              showSpinner={false}
              onClick={() => setGameStage('LOBBY')}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition ${
                round.gameStage === 'LOBBY'
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              🏠 จอ Lobby
            </SafeActionButton>

            <SafeActionButton
              type="button"
              showSpinner={false}
              onClick={() => openMansionHall()}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition flex items-center gap-1 ${
                round.gameStage === 'WORLD_MAP' && round.introStep !== 'MANSION'
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              <Map className="w-3.5 h-3.5" />
              <span>แผนที่คฤหาสน์ (Hall Hub)</span>
            </SafeActionButton>

            {round.gameStage === 'WORLD_MAP' && round.introStep === 'MANSION' && (
              <SafeActionButton
                type="button"
                showSpinner={false}
                onClick={() => openMansionHall()}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs border-2 border-white shadow-[0_0_24px_rgba(245,158,11,0.7)] animate-pulse flex items-center gap-1.5 transition"
              >
                <span>🚪 เปิดประตูคฤหาสน์ / ถัดไป</span>
              </SafeActionButton>
            )}

            <button
              type="button"
              onClick={onOpenQr}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/50 font-extrabold text-xs flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>เปิด QR Code</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const depts = ['CS', 'Math', 'Chem', 'Bio', 'Phys', 'Stat'];
                TEAM_ORDER.forEach((tid) => {
                  const preset = DEMO_12_NAMES_BY_TEAM[tid];
                  updateTeamProfile(tid, {
                    name: preset.name,
                    motto: preset.motto,
                    isRegistered: true,
                    roster: preset.names,
                    members: preset.names.map((nick, idx) => ({
                      id: `${tid}-demo-${idx + 1}`,
                      name: nick,
                      department: depts[idx % depts.length],
                      year: String((idx % 4) + 1),
                    })),
                  });
                });
              }}
              className="px-3 py-2 rounded-xl bg-amber-950/70 hover:bg-amber-900/80 text-amber-200 border border-amber-500/50 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
              title="เติมชื่อทีมและสมาชิก Demo 12 คนต่อกลุ่มให้ครบทั้ง 4 ทีม"
            >
              <span>🧪 เติมชื่อ Demo 12 คน/กลุ่ม</span>
            </button>

            <button
              type="button"
              onClick={() => setProfileLocked(!state.isProfileLocked)}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition flex items-center gap-1.5 ${
                state.isProfileLocked
                  ? 'bg-red-950 text-red-200 border-red-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              {state.isProfileLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{state.isProfileLocked ? 'ปลดล็อกแก้ไขทีม' : 'ล็อกชื่อ & สมาชิก'}</span>
            </button>

            <SafeActionButton
              type="button"
              loadingText="กำลังเริ่มเกม..."
              onClick={() => {
                if (regCount < 2) {
                  setStartMansionModal('NEED_TEAMS');
                  return;
                }
                setStartMansionModal('CONFIRM');
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs border border-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.4)] flex items-center gap-1.5 transition"
            >
              <Sparkles className="w-4 h-4" />
              <span>🏰 เริ่มเข้าสู่คฤหาสน์ (Start Game)</span>
            </SafeActionButton>
          </div>
        </div>

        {/* 3-Slide Story & Tutorial Synced Controls */}
        <div className="rounded-xl bg-slate-950/90 border border-amber-500/40 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-amber-300">
            📖 Story &amp; Tutorial 3 สไลด์ (ซิงก์ขึ้น /display และ /play):
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {([0, 1, 2] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setStorySlideIndex(state.storySlideIndex === idx ? null : idx)
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-black border transition ${
                  state.storySlideIndex === idx
                    ? 'bg-amber-400 text-slate-950 border-white shadow'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                สไลด์ {idx + 1}
              </button>
            ))}
            {state.storySlideIndex !== null && state.storySlideIndex !== undefined && (
              <button
                type="button"
                onClick={() => setStorySlideIndex(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-black bg-red-600 text-white border border-red-300"
              >
                ✕ ปิดสไลด์
              </button>
            )}
          </div>
        </div>

        {/* 4 Team Registration Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TEAM_ORDER.map((tid) => {
            const t = teams[tid];
            const isReg = Boolean(t.isRegistered);
            return (
              <button
                key={tid}
                type="button"
                onClick={() => updateTeamProfile(tid, { isRegistered: !isReg })}
                className={`p-3.5 rounded-2xl border-2 text-left transition flex flex-col justify-between gap-2 ${
                  isReg
                    ? 'bg-emerald-950/60 border-emerald-400 text-white shadow'
                    : 'bg-slate-950/90 border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-black text-amber-400">
                    TEAM {t.number} {t.icon}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black flex items-center gap-1 ${
                      isReg ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isReg && <CheckCircle2 className="w-3 h-3" />}
                    {isReg ? 'พร้อมลุย!' : 'รอลงทะเบียน'}
                  </span>
                </div>
                <div className="font-black text-sm text-white truncate">{t.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  สมาชิกเกม 3: {t.roster?.length || 0} คน
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mansion World Map Quick Launcher */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white">
            🗺️ ทางลัดเลือกห้องบททดสอบ (เข้าสู่โหมด 🟡 STANDBY ทันที)
          </h3>
          <span className="text-xs text-slate-400">
            ผ่านแล้ว {clearedStages.length}/4 ด่าน
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {WORLD_STAGES.map((st) => {
            const cleared = clearedStages.includes(st.stage);
            const active = round.gameStage === st.stage;
            return (
              <div
                key={st.stage}
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-emerald-950/40 border-emerald-400'
                    : cleared
                    ? 'bg-slate-950/90 border-amber-500/40'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{st.icon}</span>
                    <span className="text-sm font-black text-white truncate">{st.title}</span>
                    {cleared && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400 text-amber-300 text-[10px] font-black shrink-0">
                        CLEARED ✓
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">{st.desc}</p>
                </div>

                <SafeActionButton
                  type="button"
                  loadingText="กำลังโหลด..."
                  onClick={() => handleLaunchStage(st.stage, st.tab)}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-emerald-600 text-white border border-slate-700 hover:border-emerald-300 font-black text-xs shrink-0 transition"
                >
                  {active ? 'กำลังเล่น ➔' : 'เข้าด่าน (Standby)'}
                </SafeActionButton>
              </div>
            );
          })}
        </div>
      </div>

      {/* In-page confirmation modal (avoids window.confirm/alert exiting Fullscreen) */}
      {startMansionModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-slate-900 border-2 border-amber-400 p-6 shadow-2xl space-y-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-black text-amber-300">
                {startMansionModal === 'NEED_TEAMS'
                  ? '⚠️ ยังลงทะเบียนทีมไม่ครบ'
                  : '🏰 ยืนยันเข้าสู่คฤหาสน์'}
              </h3>
              <button
                type="button"
                onClick={() => setStartMansionModal(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              {startMansionModal === 'NEED_TEAMS'
                ? `ต้องมี Sub-GM ลงทะเบียนอย่างน้อย 2 ทีมก่อนเริ่มเกม (ตอนนี้ลงทะเบียนแล้ว ${regCount} ทีม)`
                : `ยืนยันล็อกห้องและเปิด Mansion World Map ด้วย ${regCount} ทีมหรือไม่?`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStartMansionModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs"
              >
                {startMansionModal === 'NEED_TEAMS' ? 'ตกลง' : 'ยกเลิก'}
              </button>
              {startMansionModal === 'CONFIRM' && (
                <button
                  type="button"
                  onClick={() => {
                    setStartMansionModal(null);
                    startMansionGame();
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs border border-emerald-300"
                >
                  ยืนยันเริ่มเกม 🏰
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
