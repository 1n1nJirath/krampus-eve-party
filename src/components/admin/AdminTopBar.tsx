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
import { GangControlModal } from './GangControlModal';

export type AdminConsoleTab = AdminTabId | 'TEAMS';

interface AdminTopBarProps {
  activeTab: AdminConsoleTab;
  onSelectTab: (tab: AdminConsoleTab) => void;
  onOpenQr: () => void;
  onOpenManual: () => void;
  onOpenSettings: (tab?: 'PRESETS' | 'FREESTYLE' | 'TEAMS' | 'CLOUD') => void;
  onLockAdmin?: () => void;
}

const STAGE_TABS: Array<{ id: AdminTabId; label: string; stageKey?: string }> = [
  { id: 'LOBBY', label: '0. เปิดงาน' },
  { id: 'GAME1', label: '1. โถงสิบสองประตู', stageKey: 'POLL_MINE' },
  { id: 'GAME2', label: '2. โรงหนัง', stageKey: 'TIMEJINX' },
  { id: 'GAME3', label: '3. โรงงาน', stageKey: 'QUIXORT' },
  { id: 'GAME4', label: '4. บันไดบัลลังก์', stageKey: 'TRIVIA_MURDER' },
  { id: 'FINALE', label: '5. ประกาศผล' },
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

  const [gangControlOpen, setGangControlOpen] = useState(false);
  const [utilMenuOpen, setUtilMenuOpen] = useState(false);
  const [confirmMapUntil, setConfirmMapUntil] = useState<number>(0);
  const [confirmTabTarget, setConfirmTabTarget] = useState<AdminTabId | null>(null);
  const [confirmModeSwitch, setConfirmModeSwitch] = useState<'live' | 'demo' | null>(null);
  const [syncToast, setSyncToast] = useState(false);

  const onAirTab = stageToAdminTab(state.round.gameStage);
  const onAirLabel = getOnAirMirrorLabel(state.round);
  const currentGameMode = state.gameMode === 'demo' ? 'demo' : 'live';
  const isRoundTimerRunning = state.round.status === 'ACTIVE';
  const clearedStages = state.clearedStages || [];

  useEffect(() => {
    if (!confirmMapUntil) return;
    const t = setTimeout(() => setConfirmMapUntil(0), 3500);
    return () => clearTimeout(t);
  }, [confirmMapUntil]);

  useEffect(() => {
    if (!confirmTabTarget) return;
    const t = setTimeout(() => setConfirmTabTarget(null), 3500);
    return () => clearTimeout(t);
  }, [confirmTabTarget]);

  const handleTabClick = (tabId: AdminTabId) => {
    if (isRoundTimerRunning && tabId !== activeTab && confirmTabTarget !== tabId) {
      setConfirmTabTarget(tabId);
      return;
    }
    setConfirmTabTarget(null);
    onSelectTab(tabId);
  };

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
            {STAGE_TABS.map((tab, idx) => {
              const isSelected = activeTab === tab.id;
              const isOnAir = onAirTab === tab.id;
              const isCompleted = tab.stageKey
                ? clearedStages.includes(tab.stageKey as typeof clearedStages[number])
                : tab.id === 'LOBBY' && state.round.gameStage !== 'LOBBY';
              const isConfirming = confirmTabTarget === tab.id;
              return (
                <React.Fragment key={tab.id}>
                  {idx > 0 && <span className="text-slate-600 text-[10px] select-none">➔</span>}
                  <button
                    type="button"
                    onClick={() => handleTabClick(tab.id)}
                    className={`min-h-[38px] px-2.5 rounded-lg text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                      isConfirming
                        ? 'bg-rose-600 text-white animate-pulse'
                        : isSelected
                        ? 'bg-[#F6C76A] text-[#120D0D] ring-2 ring-amber-300 shadow'
                        : isOnAir
                        ? 'bg-slate-800 text-emerald-300 ring-2 ring-emerald-400/60'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {isCompleted && !isConfirming && (
                      <span className="text-emerald-400 font-black">✓</span>
                    )}
                    <span>{isConfirming ? 'ยืนยันสลับแท็บ?' : tab.label}</span>
                    {isOnAir && (
                      <span
                        className={`inline-block w-2 h-2 rounded-full animate-pulse ${
                          isSelected ? 'bg-red-600' : 'bg-emerald-400'
                        }`}
                        title="กำลังออนแอร์บนจอ /display"
                      />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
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
            title="กลับแผนที่คฤหาสน์ 4 ห้อง (ไม่ลบคะแนนแก๊ง)"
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

          <button
            type="button"
            onClick={() => setGangControlOpen(true)}
            title="ปรับเงิน ลูกไฟ ระเบิด โล่ หัวใจ และขั้นบันไดของแต่ละแก๊ง"
            className="min-h-[38px] px-2.5 rounded-xl border text-xs font-black cursor-pointer whitespace-nowrap bg-slate-800 hover:bg-slate-700 text-amber-200 border-amber-400/60"
          >
            🎛️ คุมแก๊ง
          </button>
          {gangControlOpen && <GangControlModal onClose={() => setGangControlOpen(false)} />}

          {/* Which question set is in play; the switch itself is in the settings popover */}
          <button
            type="button"
            onClick={() => setUtilMenuOpen((v) => !v)}
            title="กดเพื่อสลับชุดคำถาม LIVE / DEMO"
            className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-black cursor-pointer whitespace-nowrap ${
              currentGameMode === 'demo'
                ? 'bg-amber-400 text-slate-950 border-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            {currentGameMode === 'demo' ? '🧪 คำถาม DEMO' : '🔴 คำถาม LIVE'}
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
            <span>⚙️ ตั้งค่า</span>
          </button>

          {utilMenuOpen && (
            <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl bg-slate-950 border-2 border-amber-400/50 p-3.5 shadow-2xl space-y-2.5">
              <div className="text-[11px] font-black text-amber-300 uppercase tracking-wider">
                ⚙️ ตั้งค่า &amp; เตรียมงาน (Setup Drawer)
              </div>
              {/* LIVE / DEMO with confirmation warning */}
              <div className="space-y-1.5 rounded-xl bg-slate-900 border border-slate-800 p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-400">โหมดคำถาม:</span>
                  <div className="inline-flex items-center rounded-xl bg-slate-950 border border-slate-700 p-0.5 gap-0.5">
                    <button
                      type="button"
                      disabled={isRoundTimerRunning}
                      onClick={() => {
                        if (currentGameMode !== 'live') setConfirmModeSwitch('live');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-black disabled:opacity-50 disabled:cursor-not-allowed ${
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
                      onClick={() => {
                        if (currentGameMode !== 'demo') setConfirmModeSwitch('demo');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-black disabled:opacity-50 disabled:cursor-not-allowed ${
                        currentGameMode === 'demo'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      🧪 DEMO
                    </button>
                  </div>
                </div>
                {isRoundTimerRunning && (
                  <p className="text-[11px] font-bold text-amber-200">
                    ข้อนี้ยังเล่นอยู่ จบเวลาก่อนแล้วค่อยสลับ
                  </p>
                )}
                {confirmModeSwitch && !isRoundTimerRunning && (
                  <div className="rounded-lg bg-rose-950 border border-rose-400 p-2 text-[11px] text-rose-100 space-y-1.5">
                    <div className="font-black">
                      ⚠️ ยืนยันสลับเป็นโหมด {confirmModeSwitch.toUpperCase()}? (ชุดคำถามจะเปลี่ยนทันที)
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmModeSwitch(null)}
                        className="px-2 py-1 rounded bg-slate-800 text-slate-200 font-bold"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGameMode(confirmModeSwitch);
                          setConfirmModeSwitch(null);
                        }}
                        className="px-2 py-1 rounded bg-rose-600 text-white font-black"
                      >
                        ยืนยันสลับโหมด
                      </button>
                    </div>
                  </div>
                )}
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
                  <span>QR 4 แก๊ง</span>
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
                    onSelectTab('TEAMS');
                    setUtilMenuOpen(false);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>รายชื่อ &amp; ลิงก์</span>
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
                  <span>แก้ไขคำถาม</span>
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
