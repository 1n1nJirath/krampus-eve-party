import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Coffee,
  ExternalLink,
  Lock,
  Map,
  Monitor,
  Music,
  Projector,
  QrCode,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { AdminTabId, getOnAirMirrorLabel, stageToAdminTab } from '../../logic/adminFlowLogic';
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
    openMansionHall,
    toggleGlobalRulesOverlay,
    toggleIntermission,
    toggleSound,
    toggleBgm,
  } = useGame();

  const [utilMenuOpen, setUtilMenuOpen] = useState(false);
  const [confirmMapUntil, setConfirmMapUntil] = useState<number>(0);
  const [syncToast, setSyncToast] = useState(false);

  const onAirTab = stageToAdminTab(state.round.gameStage);
  const onAirLabel = getOnAirMirrorLabel(state.round);
  const currentGameMode = state.gameMode === 'demo' ? 'demo' : 'live';
  const isRoundTimerRunning = state.round.status === 'ACTIVE';

  useEffect(() => {
    if (!confirmMapUntil) return;
    const t = setTimeout(() => setConfirmMapUntil(0), 3500);
    return () => clearTimeout(t);
  }, [confirmMapUntil]);

  const handleMapShortcut = () => {
    if (state.round.status === 'ACTIVE' && Date.now() > confirmMapUntil) {
      setConfirmMapUntil(Date.now() + 3500);
      return;
    }
    setConfirmMapUntil(0);
    openMansionHall();
  };

  const handleForceSync = () => {
    forceSyncAllScreens();
    setSyncToast(true);
    setTimeout(() => setSyncToast(false), 2200);
  };

  return (
    <header className="shrink-0 sticky top-0 z-30 bg-[#0B0F17]/95 border-b border-slate-800 px-3 lg:px-5 py-2 backdrop-blur-md">
      <div className="max-w-[1850px] mx-auto flex flex-wrap items-center justify-between gap-2">
        {/* Left: Brand + Stage Tabs + Teams Tab */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-9 h-9 rounded-xl bg-[#4A0E17] border border-[#C89D54] flex items-center justify-center text-lg shadow">
              👹
            </span>
            <span className="font-black text-sm text-white tracking-tight hidden xl:inline">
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
                  className={`min-h-[38px] px-2.5 rounded-lg text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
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
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                activeTab === 'TEAMS'
                  ? 'bg-[#F6C76A] text-[#120D0D] shadow'
                  : 'text-amber-300 hover:bg-slate-800 border border-amber-500/30'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>รายชื่อ &amp; ลิงก์</span>
            </button>
          </nav>
        </div>

        {/* Center/Right: Live ON AIR Mirror + 4 Dedicated Live Show Shortcuts + Audio + System Popover */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0 relative">
          {/* Live ON AIR Mirror Pill */}
          <div className="px-3 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/50 text-emerald-200 font-black text-xs flex items-center gap-1.5 shadow-inner">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate max-w-[220px]">{onAirLabel}</span>
          </div>

          {/* Shortcut 1: Mansion 4-Room Map */}
          <button
            type="button"
            onClick={handleMapShortcut}
            title="กลับแผนที่คฤหาสน์ 4 ห้อง (ไม่ลบคะแนนทีม)"
            className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer transition ${
              confirmMapUntil > Date.now()
                ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border-slate-700'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>{confirmMapUntil > Date.now() ? 'ยืนยันแผนที่?' : 'แผนที่ 4 ห้อง'}</span>
          </button>

          {/* Shortcut 2: Global Non-Destructive Rules Overlay */}
          <button
            type="button"
            onClick={toggleGlobalRulesOverlay}
            title="เปิด/ปิดสไลด์กติกาบน /display (หยุดเวลาอัตโนมัติและเดินต่อเมื่อปิด)"
            className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer transition ${
              state.round.briefingOpen
                ? 'bg-amber-400 text-slate-950 border-white shadow'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>กติกา</span>
          </button>

          {/* Shortcut 3: Intermission Toggle */}
          <button
            type="button"
            onClick={toggleIntermission}
            title="เปิด/ปิดหน้าพักเบรกบน /display และ /play (พักเวลาให้อัตโนมัติ)"
            className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer transition ${
              state.round.isIntermission
                ? 'bg-cyan-400 text-slate-950 border-white shadow animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-cyan-200 border-slate-700'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>{state.round.isIntermission ? 'ปิดพักเบรก' : 'พักเบรก'}</span>
          </button>

          {/* Shortcut 4: Force Resync All */}
          <SafeActionButton
            type="button"
            showSpinner={false}
            onClick={handleForceSync}
            title="ซิงก์ทุกหน้าจอทันที"
            className="min-h-[38px] px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{syncToast ? 'ซิงก์ทุกจอแล้ว ✓' : 'ซิงก์ทุกจอ'}</span>
          </SafeActionButton>

          {/* Direct Live Audio Controls */}
          <button
            type="button"
            onClick={toggleBgm}
            title={state.bgmEnabled !== false ? 'ปิด BGM' : 'เปิด BGM'}
            className={`min-h-[38px] w-9 rounded-xl border flex items-center justify-center cursor-pointer ${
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
            className={`min-h-[38px] w-9 rounded-xl border flex items-center justify-center cursor-pointer ${
              state.soundEnabled
                ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-red-400'
            }`}
          >
            {state.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Compact System & Display Utilities Popover */}
          <button
            type="button"
            onClick={() => setUtilMenuOpen((v) => !v)}
            className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer ${
              utilMenuOpen
                ? 'bg-amber-400 text-slate-950 border-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>ตั้งค่าจอ &amp; ระบบ</span>
          </button>

          {utilMenuOpen && (
            <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl bg-slate-950 border-2 border-amber-400/50 p-3.5 shadow-2xl space-y-2.5">
              {/* LIVE / DEMO */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-400">โหมดคำถาม:</span>
                <div className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-700 p-0.5 gap-0.5">
                  <button
                    type="button"
                    disabled={isRoundTimerRunning}
                    onClick={() => setGameMode('live')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                      currentGameMode === 'live'
                        ? 'bg-red-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    🔴 LIVE
                  </button>
                  <button
                    type="button"
                    disabled={isRoundTimerRunning}
                    onClick={() => setGameMode('demo')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                      currentGameMode === 'demo'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    🧪 DEMO
                  </button>
                </div>
              </div>

              {/* Zoom & Display Mode */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-400">ซูม /display:</span>
                <select
                  aria-label="Display Zoom Override"
                  value={state.displayZoom || 'auto'}
                  onChange={(e) =>
                    setDisplayZoom(e.target.value as 'auto' | '1x' | '1.25x' | '1.5x' | '2x')
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-500/40 text-amber-200 font-mono font-bold text-xs"
                >
                  <option value="auto">Auto</option>
                  <option value="1x">1.0x</option>
                  <option value="1.25x">1.25x</option>
                  <option value="1.5x">1.5x</option>
                  <option value="2x">2.0x</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDisplayMode(state.displayMode === 'tv' ? 'projector' : 'tv')}
                  className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-200 border border-slate-700 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  {state.displayMode === 'tv' ? <Monitor className="w-3.5 h-3.5" /> : <Projector className="w-3.5 h-3.5" />}
                  <span>{state.displayMode === 'tv' ? 'TV Mode' : 'Projector'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLeaderboardOverlay(!state.showLeaderboardOverlay)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1 cursor-pointer ${
                    state.showLeaderboardOverlay
                      ? 'bg-emerald-500 text-slate-950 border-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>อันดับรวม</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenQr();
                    setUtilMenuOpen(false);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR 4 ทีม</span>
                </button>

                <a
                  href="/display"
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1"
                >
                  <span>เปิด /display</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onOpenManual();
                    setUtilMenuOpen(false);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>คู่มือ GM</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenSettings('PRESETS');
                    setUtilMenuOpen(false);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-amber-400" />
                  <span>คลังโจทย์/Cloud</span>
                </button>
              </div>

              {onLockAdmin && (
                <button
                  type="button"
                  onClick={onLockAdmin}
                  className="w-full py-2 rounded-xl bg-red-950/80 hover:bg-red-900 text-red-200 border border-red-500/40 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Admin</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
