import React, { useEffect, useRef, useState } from 'react';
import { Copy, Lock, QrCode, RefreshCw, ShieldAlert, Unlock, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { TEAM_ORDER } from '../data/initialData';
import { stageToAdminTab } from '../logic/adminFlowLogic';
import {
  ADMIN_UNLOCK_SESSION_KEY,
  applyEmergencyAutoSanitize,
  applyEmergencyForceSafeHub,
  clearAdminCrashFlag,
  getConfiguredAdminPin,
  readAdminCrashFlag,
} from '../logic/emergencyRecovery';
import { QrCodeModal } from '../components/QrCodeModal';
import { AdminConsoleTab, AdminTopBar } from '../components/admin/AdminTopBar';
import { MonitorSidebar } from '../components/admin/MonitorSidebar';
import { SpreadsheetRosterEditor } from '../components/admin/SpreadsheetRosterEditor';
import { LobbyWorkspace } from '../components/admin/LobbyWorkspace';
import { Game1DoorsWorkspace } from '../components/admin/Game1DoorsWorkspace';
import { Game2ChronoWorkspace } from '../components/admin/Game2ChronoWorkspace';
import { Game3ToyFactoryWorkspace } from '../components/admin/Game3ToyFactoryWorkspace';
import { Game4LmsWorkspace } from '../components/admin/Game4LmsWorkspace';
import { FinaleWorkspace } from '../components/admin/FinaleWorkspace';
import { GmManualModal } from '../components/admin/GmManualModal';
import {
  SettingsDrawerTab,
  SettingsEditorDrawer,
} from '../components/admin/SettingsEditorDrawer';

export const AdminControl: React.FC = () => {
  const {
    state,
    updateTeamProfile,
    toggleTeamTokenLock,
    ensureTeamSessionTokens,
    rotateTeamSessionToken,
    applyEmergencyState,
    hostLeaseStatus,
    authorizeHost,
    takeOverHost,
  } = useGame();
  const [expectedPin] = useState<string>(() => getConfiguredAdminPin());
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_UNLOCK_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [safeModeParam] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return new URLSearchParams(window.location.search).get('safe') === '1';
    } catch {
      return false;
    }
  });
  const [safeModeReady, setSafeModeReady] = useState<boolean>(() => !safeModeParam);
  const [safeModeBanner, setSafeModeBanner] = useState<string | null>(null);
  const safeModeRanRef = useRef(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminConsoleTab>(() =>
    stageToAdminTab(state.round.gameStage)
  );
  const [copiedTid, setCopiedTid] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [settingsDrawer, setSettingsDrawer] = useState<{
    open: boolean;
    initialTab: SettingsDrawerTab;
  }>({ open: false, initialTab: 'PRESETS' });
  const [scoringFeedback, setScoringFeedback] = useState<string[] | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!safeModeParam || safeModeRanRef.current) return;
    safeModeRanRef.current = true;
    const crashFlag = readAdminCrashFlag();
    const repaired = crashFlag
      ? applyEmergencyForceSafeHub(state)
      : applyEmergencyAutoSanitize(state);
    applyEmergencyState(repaired);
    if (crashFlag) {
      clearAdminCrashFlag();
      setActiveTab('LOBBY');
      setSafeModeBanner(
        `🛡️ เปิดในโหมด Safe Mode หลังตรวจพบข้อผิดพลาดล่าสุด — ซ่อม State และพากลับหน้าแผนที่ 4 ห้องเรียบร้อยแล้ว (คะแนน ชื่อแก๊ง คบไฟ และหัวใจอยู่ครบ 100%)`
      );
    } else {
      setSafeModeBanner(
        `🛡️ เปิด /admin ในโหมด Safe Mode — ซ่อมและตรวจสอบ State อัตโนมัติก่อนโหลดหน้าจอเรียบร้อยแล้ว`
      );
    }
    setSafeModeReady(true);
  }, [safeModeParam, applyEmergencyState, state]);

  useEffect(() => {
    setActiveTab(stageToAdminTab(state.round.gameStage));
  }, [state.round.gameStage]);

  useEffect(() => {
    ensureTeamSessionTokens();
  }, [ensureTeamSessionTokens, state.teamSessionTokens]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showFeedback = (lines: string[]) => {
    setScoringFeedback(lines);
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => setScoringFeedback(null), 8000);
  };

  const openSettings = (initialTab: SettingsDrawerTab = 'PRESETS') => {
    setSettingsDrawer({ open: true, initialTab });
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === expectedPin) {
      try {
        sessionStorage.setItem(ADMIN_UNLOCK_SESSION_KEY, '1');
      } catch {
        // ignore
      }
      setIsUnlocked(true);
      authorizeHost();
      setPinInput('');
      setPinError(null);
    } else {
      setPinError('รหัส PIN ไม่ถูกต้อง กรุณาลองอีกครั้ง');
      setPinInput('');
    }
  };

  const handleLockAdmin = () => {
    try {
      sessionStorage.removeItem(ADMIN_UNLOCK_SESSION_KEY);
    } catch {
      // ignore
    }
    setIsUnlocked(false);
    setPinInput('');
    setPinError(null);
  };

  if (!isUnlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070a12] text-slate-100 p-4 select-none">
        <div className="w-full max-w-md rounded-3xl bg-slate-900/95 border-2 border-amber-500/60 shadow-[0_0_60px_rgba(220,38,38,0.3)] p-7 space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-950 border-2 border-amber-400 flex items-center justify-center mx-auto shadow-lg">
            <Lock className="w-8 h-8 text-amber-300" />
          </div>
          <div className="space-y-1">
            <div className="inline-block px-3 py-0.5 rounded-full bg-red-950 border border-red-500/40 text-amber-300 font-mono text-[11px] font-bold uppercase tracking-widest">
              GM SECURITY GATE
            </div>
            <h1 className="text-2xl font-black text-white">THE KRAMPUS EVE • /admin</h1>
            <p className="text-xs text-slate-400">
              กรุณากรอกรหัส PIN สำหรับ Host (GM) เพื่อเข้าสู่แผงควบคุมและเฉลยคำตอบ
            </p>
          </div>

          <form onSubmit={handleUnlockSubmit} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (pinError) setPinError(null);
              }}
              placeholder="••••"
              maxLength={12}
              className="w-full px-4 py-3.5 rounded-2xl bg-slate-950 border-2 border-slate-700 focus:border-amber-400 focus:outline-none text-center font-mono text-2xl font-black tracking-[0.4em] text-amber-300"
            />
            {pinError && (
              <div className="rounded-xl bg-red-950/90 border border-red-500 px-3 py-2 text-xs font-bold text-red-200 flex items-center justify-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base shadow-lg transition cursor-pointer"
            >
              🔓 ปลดล็อกด้วยรหัส PIN
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (hostLeaseStatus === 'BLOCKED') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070a12] text-slate-100 p-4 select-none">
        <div className="w-full max-w-lg rounded-3xl bg-slate-900/95 border-2 border-red-500/70 p-7 space-y-5 text-center">
          <ShieldAlert className="w-14 h-14 text-red-400 mx-auto" />
          <h1 className="text-2xl font-black text-white">มีเครื่องอื่นเป็น Host อยู่แล้ว</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            เครื่องนี้หยุดส่งข้อมูลเข้าเกมแล้ว เพื่อไม่ให้ทับเกมที่กำลังเล่น ถ้าเปิดหน้านี้มาโดยไม่ตั้งใจ
            ปิดแท็บนี้ได้เลย
          </p>
          <div className="rounded-2xl bg-red-950/70 border border-red-500/60 p-4 text-sm font-bold text-red-100 leading-relaxed">
            ถ้าย้ายมาคุมจากเครื่องนี้ ทุกจอจะเปลี่ยนไปใช้คะแนนและรอบที่บันทึกอยู่ในเครื่องนี้
            ไม่ใช่ของ Host เดิม
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('ใช้ข้อมูลเกมในเครื่องนี้แทนของ Host เดิมใช่ไหม?')) {
                takeOverHost();
              }
            }}
            className="w-full min-h-[48px] rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-base transition cursor-pointer"
          >
            ย้าย Host มาที่เครื่องนี้
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#090D16] text-slate-100 font-sans">
      <AdminTopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenQr={() => setQrOpen(true)}
        onOpenManual={() => setManualOpen(true)}
        onOpenSettings={(tab) => openSettings(tab || 'PRESETS')}
        onLockAdmin={handleLockAdmin}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 lg:overflow-hidden">
        <main className="flex-1 min-w-0 p-4 lg:p-5 space-y-4 lg:h-full lg:overflow-y-auto overscroll-contain">
          {safeModeBanner && (
            <div className="rounded-2xl bg-amber-950/90 border-2 border-amber-400/80 p-4 text-sm text-amber-100 flex items-start justify-between gap-3 shadow-lg">
              <div className="font-bold leading-relaxed">{safeModeBanner}</div>
              <button
                type="button"
                onClick={() => setSafeModeBanner(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-amber-900/70 text-amber-200 shrink-0"
                aria-label="ปิดแถบ Safe Mode"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!safeModeReady ? (
            <div className="rounded-2xl bg-slate-900/90 border border-amber-500/40 p-8 text-center text-amber-200 font-bold">
              🛡️ กำลังตรวจสอบและซ่อม State ในโหมด Safe Mode...
            </div>
          ) : (
            <>
          {scoringFeedback && scoringFeedback.length > 0 && (
            <div className="rounded-2xl bg-emerald-950/85 border border-emerald-400/70 p-4 text-sm text-emerald-100 flex items-start justify-between gap-3 shadow-lg">
              <div className="space-y-0.5">
                <div className="font-black text-emerald-300">
                  ✨ สรุปการคำนวณเหรียญศักดิ์สิทธิ์ & เกราะเด็กดี:
                </div>
                {scoringFeedback.map((line, i) => (
                  <div key={i}>• {line}</div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setScoringFeedback(null)}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl hover:bg-emerald-900 text-emerald-200 shrink-0"
                aria-label="ปิดสรุปคะแนน"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {activeTab === 'LOBBY' && (
            <LobbyWorkspace
              onOpenQr={() => setQrOpen(true)}
              onJumpToGameTab={() => setActiveTab('GAME1')}
            />
          )}

          {activeTab === 'GAME1' && (
            <Game1DoorsWorkspace
              onShowFeedback={showFeedback}
              onAdvanceToGame2={() => setActiveTab('GAME2')}
            />
          )}

          {activeTab === 'GAME2' && (
            <Game2ChronoWorkspace
              onShowFeedback={showFeedback}
              onAdvanceToGame3={() => setActiveTab('GAME3')}
            />
          )}

          {activeTab === 'GAME3' && (
            <Game3ToyFactoryWorkspace
              onAdvanceToGame4={() => setActiveTab('GAME4')}
              onOpenTeamsSettings={() => setActiveTab('TEAMS')}
            />
          )}

          {activeTab === 'GAME4' && (
            <Game4LmsWorkspace onGoToFinale={() => setActiveTab('FINALE')} />
          )}

          {activeTab === 'FINALE' && <FinaleWorkspace />}

          {/* TEAMS & LINKS — Token Copy Links + Spreadsheet Roster Editor */}
          {activeTab === 'TEAMS' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-white">👥 Teams & Links</h2>
                <p className="text-xs text-slate-400">
                  คัดลอกลิงก์เข้าเล่นของแต่ละแก๊ง, ล็อก/รีเซ็ต Token และจัดการรายชื่อสมาชิกแบบ Spreadsheet
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="min-h-[48px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm flex items-center gap-2 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>เปิด QR Code ทั้ง 4 แก๊ง</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {TEAM_ORDER.map((tid) => {
                const t = state.teams[tid];
                const token = state.teamSessionTokens?.[tid] || '';
                const isTokenLocked = state.teamTokenLockEnabled !== false;
                const joinUrl = token
                  ? `${window.location.origin}/play?team=${tid}&token=${token}`
                  : `${window.location.origin}/play?team=${tid}`;
                return (
                  <div
                    key={tid}
                    className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{t.icon}</span>
                        <div>
                          <div className="text-xs font-mono font-bold text-amber-400">
                            แก๊ง {t.number} ({tid})
                          </div>
                          <div className="text-base font-black text-white">{t.name}</div>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                          t.isRegistered
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {t.isRegistered ? 'ลงทะเบียนแล้ว' : 'รอลงทะเบียน'}
                      </span>
                    </div>

                    <label className="block text-xs font-bold text-slate-400">
                      ชื่อแก๊ง
                      <input
                        type="text"
                        value={t.name}
                        onChange={(e) =>
                          updateTeamProfile(tid, { name: e.target.value })
                        }
                        className="mt-1 w-full min-h-[48px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(joinUrl).catch(() => {});
                          setCopiedTid(tid);
                          setTimeout(() => setCopiedTid(null), 2000);
                        }}
                        className="min-h-[48px] flex-1 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                        <span>{copiedTid === tid ? 'คัดลอกลิงก์แล้ว ✓' : 'คัดลอกลิงก์เข้าเล่น'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTeamTokenLock(!isTokenLocked)}
                        className={`min-h-[48px] px-3 rounded-xl border font-black text-xs flex items-center gap-1.5 cursor-pointer ${
                          isTokenLocked
                            ? 'bg-red-950/80 border-red-500/50 text-red-200'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        {isTokenLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                        <span>{isTokenLocked ? 'Locked' : 'Unlocked'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateTeamSessionToken(tid)}
                        className="min-h-[48px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                        title="สร้าง Token ใหม่"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>Rotate</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <SpreadsheetRosterEditor />
          </div>
        )}
            </>
          )}
        </main>

        <div className="w-full lg:w-[380px] xl:w-[420px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-950/95 lg:h-full lg:overflow-y-auto overscroll-contain">
          <MonitorSidebar />
        </div>
      </div>

      <QrCodeModal isOpen={qrOpen} onClose={() => setQrOpen(false)} isAdmin={true} />

      <GmManualModal isOpen={manualOpen} onClose={() => setManualOpen(false)} />

      <SettingsEditorDrawer
        isOpen={settingsDrawer.open}
        initialTab={settingsDrawer.initialTab}
        onClose={() => setSettingsDrawer((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
};
