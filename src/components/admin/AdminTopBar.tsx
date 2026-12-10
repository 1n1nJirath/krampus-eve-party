import React from 'react';
import {
  BookOpen,
  ExternalLink,
  Lock,
  Music,
  Monitor,
  Projector,
  QrCode,
  RefreshCw,
  Settings,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { AdminTabId, stageToAdminTab } from '../../logic/adminFlowLogic';
import { SafeActionButton } from '../SafeActionButton';

export type AdminConsoleTab = AdminTabId | 'TEAMS';

interface AdminTopBarProps {
  activeTab: AdminConsoleTab;
  onSelectTab: (tab: AdminConsoleTab) => void;
  onOpenQr: () => void;
  onOpenManual: () => void;
  onOpenSettings: (tab?: 'PRESETS' | 'FREESTYLE' | 'TEAMS' | 'CLOUD') => void;
  onLockAdmin?: () => void;
}

const STAGE_TABS: Array<{ id: AdminTabId; label: string }> = [
  { id: 'LOBBY', label: '🏠 Lobby' },
  { id: 'GAME1', label: '🚪 เกม 1' },
  { id: 'GAME2', label: '⏳ เกม 2' },
  { id: 'GAME3', label: '⚙️ เกม 3' },
  { id: 'GAME4', label: '💀 เกม 4' },
  { id: 'FINALE', label: '🏆 Finale' },
];

export const AdminTopBar: React.FC<AdminTopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenQr,
  onOpenManual,
  onOpenSettings,
  onLockAdmin,
}) => {
  const {
    state,
    setDisplayZoom,
    setDisplayMode,
    setGameMode,
    setShowLeaderboardOverlay,
    forceSyncAllScreens,
    toggleSound,
    toggleBgm,
  } = useGame();

  const onAirTab = stageToAdminTab(state.round.gameStage);
  const currentGameMode = state.gameMode === 'demo' ? 'demo' : 'live';
  const isRoundTimerRunning = state.round.status === 'ACTIVE';

  return (
    <header className="shrink-0 sticky top-0 z-30 bg-[#0B0F17]/95 border-b border-slate-800 px-3 lg:px-5 py-2 backdrop-blur-md">
      <div className="max-w-[1850px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Brand + Stage Tabs + Teams Tab */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-9 h-9 rounded-xl bg-[#4A0E17] border border-[#C89D54] flex items-center justify-center text-lg shadow">
              👹
            </span>
            <span className="font-black text-sm text-white tracking-tight hidden sm:inline">
              GM CONSOLE
            </span>
          </div>

          <nav className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 overflow-x-auto max-w-full">
            {STAGE_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              const isOnAir = onAirTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#F6C76A] text-[#120D0D] shadow'
                      : isOnAir
                      ? 'bg-slate-800 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  {isOnAir && (
                    <span
                      className={`inline-block w-2 h-2 rounded-full animate-pulse ${
                        isSelected ? 'bg-red-600' : 'bg-emerald-400'
                      }`}
                      title="กำลังออนแอร์บนจอ /display"
                    />
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onSelectTab('TEAMS')}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                activeTab === 'TEAMS'
                  ? 'bg-[#F6C76A] text-[#120D0D] shadow'
                  : 'text-amber-300 hover:bg-slate-800 border border-amber-500/30'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>รายชื่อ & ลิงก์</span>
            </button>
          </nav>
        </div>

        {/* Right: Essential Global Utilities (Uncluttered) */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* LIVE / DEMO Switch */}
          <div className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-700 p-0.5 gap-0.5">
            <button
              type="button"
              disabled={isRoundTimerRunning}
              onClick={() => setGameMode('live')}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-black transition ${
                currentGameMode === 'live'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              } ${isRoundTimerRunning ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              🔴 LIVE
            </button>
            <button
              type="button"
              disabled={isRoundTimerRunning}
              onClick={() => setGameMode('demo')}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-black transition ${
                currentGameMode === 'demo'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              } ${isRoundTimerRunning ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              🧪 DEMO
            </button>
          </div>

          <SafeActionButton
            type="button"
            showSpinner={false}
            onClick={forceSyncAllScreens}
            title="ซิงก์ทุกหน้าจอทันที"
            className="min-h-[40px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>ซิงก์ทุกจอ</span>
          </SafeActionButton>

          <SafeActionButton
            type="button"
            showSpinner={false}
            onClick={() => setShowLeaderboardOverlay(!state.showLeaderboardOverlay)}
            title="แสดง/ซ่อนตารางคะแนนรวมบนจอ /display"
            className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer ${
              state.showLeaderboardOverlay
                ? 'bg-emerald-500 text-slate-950 border-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">อันดับ</span>
          </SafeActionButton>

          <select
            aria-label="Display Zoom Override"
            value={state.displayZoom || 'auto'}
            onChange={(e) =>
              setDisplayZoom(e.target.value as 'auto' | '1x' | '1.25x' | '1.5x' | '2x')
            }
            className="min-h-[40px] px-2 rounded-xl bg-slate-900 border border-amber-500/40 text-amber-200 font-mono font-bold text-xs cursor-pointer"
            title="ปรับซูมหน้าจอ /display"
          >
            <option value="auto">Zoom: Auto</option>
            <option value="1x">1.0x</option>
            <option value="1.25x">1.25x</option>
            <option value="1.5x">1.5x</option>
            <option value="2x">2.0x</option>
          </select>

          <button
            type="button"
            onClick={onOpenQr}
            title="QR Code 4 ทีม"
            className="min-h-[40px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-black text-xs flex items-center gap-1 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">QR</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setDisplayMode(state.displayMode === 'tv' ? 'projector' : 'tv')
            }
            title="สลับโหมดแสดงผล /display (Projector vs TV)"
            className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer ${
              state.displayMode === 'tv'
                ? 'bg-sky-500 text-slate-950 border-white'
                : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/40'
            }`}
          >
            {state.displayMode === 'tv' ? (
              <>
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">TV</span>
              </>
            ) : (
              <>
                <Projector className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Projector</span>
              </>
            )}
          </button>

          <a
            href="/display"
            target="_blank"
            rel="noreferrer"
            title="เปิดหน้าจอ /display"
            className="min-h-[40px] px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1"
          >
            <span>/display</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={toggleBgm}
            title={state.bgmEnabled !== false ? 'ปิด BGM' : 'เปิด BGM'}
            className={`min-h-[40px] w-10 rounded-xl border flex items-center justify-center cursor-pointer ${
              state.bgmEnabled !== false
                ? 'bg-amber-950/70 border-amber-400/60 text-amber-200'
                : 'bg-slate-800 border-slate-700 text-slate-500'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={state.soundEnabled ? 'ปิด SFX' : 'เปิด SFX'}
            className={`min-h-[40px] w-10 rounded-xl border flex items-center justify-center cursor-pointer ${
              state.soundEnabled
                ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-red-400'
            }`}
          >
            {state.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenManual}
            title="คู่มือ GM"
            className="min-h-[40px] w-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-indigo-500/40 flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings('PRESETS')}
            title="คลังโจทย์ & ตั้งค่า Cloud"
            className="min-h-[40px] w-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4 text-amber-400" />
          </button>

          {onLockAdmin && (
            <button
              type="button"
              onClick={onLockAdmin}
              title="Lock Admin"
              className="min-h-[40px] w-10 rounded-xl bg-red-950/80 hover:bg-red-900 text-red-200 border border-red-500/40 flex items-center justify-center cursor-pointer"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
