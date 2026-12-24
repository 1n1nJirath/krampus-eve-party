import React, { useEffect, useRef, useState } from 'react';
import { markGmDevice } from '../utils/deviceAccess';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Lock,
  Map,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { TEAM_ORDER } from '../data/initialData';
import { KrampusGameState } from '../types/game';
import {
  AdminCrashFlag,
  applyEmergencyAutoSanitize,
  applyEmergencyForceSafeHub,
  applyEmergencyResetCurrentPhase,
  applyEmergencyRestoreCheckpoint,
  applyEmergencyUndo,
  AutoCheckpointEntry,
  clearAdminCrashFlag,
  describeStateStageLabel,
  exportStateBackupJson,
  getConfiguredAdminPin,
  isAdminPinUnlocked,
  loadAutoCheckpoints,
  loadPersistedUndoStack,
  loadStoredHostState,
  lockAdminPinSession,
  parseAndSanitizeImportedBackup,
  PersistedUndoEntry,
  popPersistedUndoSnapshot,
  readAdminCrashFlag,
  saveAutoCheckpoint,
  unlockAdminPinSession,
} from '../logic/emergencyRecovery';

interface EmergencyRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateSafeAdmin: () => void;
}

function formatTime(ts?: number | null): string {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

export const EmergencyRecoveryModal: React.FC<EmergencyRecoveryModalProps> = ({
  isOpen,
  onClose,
  onNavigateSafeAdmin,
}) => {
  const { state, applyEmergencyState } = useGame();
  const [expectedPin] = useState<string>(() => getConfiguredAdminPin());
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => isAdminPinUnlocked());
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [storedState, setStoredState] = useState<KrampusGameState | null>(null);
  const [undoStack, setUndoStack] = useState<PersistedUndoEntry[]>([]);
  const [autoCheckpoints, setAutoCheckpoints] = useState<AutoCheckpointEntry[]>([]);
  const [crashFlag, setCrashFlag] = useState<AdminCrashFlag | null>(null);
  const [confirmCheckpointId, setConfirmCheckpointId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshInspector = () => {
    setStoredState(loadStoredHostState());
    setUndoStack(loadPersistedUndoStack());
    setAutoCheckpoints(loadAutoCheckpoints());
    setCrashFlag(readAdminCrashFlag());
  };

  useEffect(() => {
    if (!isOpen) return;
    setIsUnlocked(isAdminPinUnlocked());
    setPinInput('');
    setPinError(null);
    setConfirmCheckpointId(null);
    setStatusBanner(null);
    refreshInspector();
  }, [isOpen, state.stateVersion]);

  if (!isOpen) return null;

  const activeState: KrampusGameState = storedState ?? state;

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === expectedPin) {
      unlockAdminPinSession();
      markGmDevice();
      setIsUnlocked(true);
      setPinInput('');
      setPinError(null);
      refreshInspector();
    } else {
      setPinError('รหัส PIN ไม่ถูกต้อง กรุณาลองอีกครั้ง');
      setPinInput('');
    }
  };

  const handleLock = () => {
    lockAdminPinSession();
    setIsUnlocked(false);
    setPinInput('');
    setPinError(null);
  };

  const showStatus = (kind: 'ok' | 'err', text: string) => {
    setStatusBanner({ kind, text });
    refreshInspector();
  };

  const handleUndoOneStep = () => {
    const { popped } = popPersistedUndoSnapshot();
    if (!popped) {
      showStatus('err', 'ยังไม่มีประวัติ Undo ที่บันทึกไว้ในเครื่องนี้');
      return;
    }
    const next = applyEmergencyUndo(activeState, popped.state);
    applyEmergencyState(next);
    showStatus('ok', `↩ ย้อนกลับ 1 ขั้นไปยัง "${popped.label}" และซิงก์ทุกจอเรียบร้อยแล้ว`);
  };

  const handleAutoSanitize = () => {
    const next = applyEmergencyAutoSanitize(activeState);
    applyEmergencyState(next);
    showStatus('ok', '🔧 ซ่อมโครงสร้าง State อัตโนมัติ และซิงก์ทุกจอเรียบร้อยแล้ว');
  };

  const handleForceSafeHub = () => {
    const next = applyEmergencyForceSafeHub(activeState);
    applyEmergencyState(next);
    clearAdminCrashFlag();
    showStatus(
      'ok',
      '🗺️ บังคับกลับหน้าแผนที่ 4 ห้องแล้ว (รักษาชื่อแก๊ง เหรียญ คบไฟ และหัวใจไว้ครบ 100%)'
    );
  };

  const handleResetCurrentPhase = () => {
    const next = applyEmergencyResetCurrentPhase(activeState);
    applyEmergencyState(next);
    showStatus(
      'ok',
      `⏩ รีเซ็ตเฉพาะเฟสปัจจุบัน (${describeStateStageLabel(next)}) เรียบร้อยแล้ว โดยไม่ลบคะแนนแก๊ง`
    );
  };

  const handleSaveManualCheckpoint = () => {
    saveAutoCheckpoint(activeState, `บันทึกด่วน · ${describeStateStageLabel(activeState)}`);
    showStatus('ok', '💾 บันทึก Checkpoint ปัจจุบันเรียบร้อยแล้ว');
  };

  const handleRestoreCheckpoint = (cp: AutoCheckpointEntry) => {
    if (confirmCheckpointId !== cp.id) {
      setConfirmCheckpointId(cp.id);
      return;
    }
    const next = applyEmergencyRestoreCheckpoint(activeState, cp.state);
    applyEmergencyState(next);
    setConfirmCheckpointId(null);
    showStatus('ok', `💾 กู้คืน Checkpoint "${cp.label}" และซิงก์ทุกจอเรียบร้อยแล้ว`);
  };

  const handleExportJson = () => {
    try {
      const json = exportStateBackupJson(activeState);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
      a.href = url;
      a.download = `krampus-eve-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showStatus('ok', '📥 ดาวน์โหลดไฟล์ Backup JSON เรียบร้อยแล้ว');
    } catch {
      showStatus('err', 'ไม่สามารถดาวน์โหลดไฟล์ Backup JSON ได้');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAndSanitizeImportedBackup(text, activeState);
      if (!parsed.ok) {
        showStatus('err', parsed.error);
        return;
      }
      applyEmergencyState(parsed.state);
      showStatus(
        'ok',
        `📤 นำเข้าไฟล์ Backup "${file.name}" และซิงก์ทุกจอเรียบร้อยแล้ว`
      );
    } catch {
      showStatus('err', 'เกิดข้อผิดพลาดระหว่างอ่านไฟล์ Backup');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto"
      style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#130E14] border-2 border-[#C89D54] shadow-[0_28px_80px_rgba(0,0,0,0.95)] p-5 md:p-7 space-y-5 text-[#FFF6EA]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-red-950/90 border border-amber-400/50 text-amber-300 text-[11px] font-black uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" /> GM EMERGENCY RECOVERY CONSOLE
            </div>
            <h2 className="text-xl md:text-2xl font-black text-[#F6C76A]">
              🛟 กู้ชีพฉุกเฉิน GM (Emergency Control)
            </h2>
            <p className="text-xs text-slate-300">
              เครื่องมือซ่อม State, ย้อนกลับ, กู้คืน Checkpoint และเข้า /admin แบบ Safe Mode โดยไม่ลบคะแนนของทั้ง 4 แก๊ง
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isUnlocked && (
              <button
                type="button"
                onClick={handleLock}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                title="ล็อกแผงกู้ชีพด้วย PIN อีกครั้ง"
              >
                <Lock className="w-3.5 h-3.5" /> ล็อก PIN
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-slate-800/90 hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label="ปิดหน้าต่างกู้ชีพฉุกเฉิน"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PIN Gate */}
        {!isUnlocked ? (
          <form onSubmit={handlePinSubmit} className="max-w-md mx-auto py-6 space-y-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-950 border-2 border-amber-400 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7 text-amber-300" />
            </div>
            <div className="space-y-1">
              <div className="text-lg font-black text-white">กรุณายืนยันรหัส PIN ของ GM</div>
              <p className="text-xs text-slate-400">
                ใช้รหัส PIN เดียวกับหน้า /admin เพื่อป้องกันผู้เล่นกดโดนโดยไม่ได้ตั้งใจ
              </p>
            </div>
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
              className="w-full px-4 py-3 rounded-2xl bg-slate-950 border-2 border-slate-700 focus:border-amber-400 focus:outline-none text-center font-mono text-2xl font-black tracking-[0.4em] text-amber-300"
            />
            {pinError && (
              <div className="rounded-xl bg-red-950/90 border border-red-500 px-3 py-2 text-xs font-bold text-red-200 flex items-center justify-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-lg cursor-pointer"
            >
              🔓 ปลดล็อกแผงกู้ชีพฉุกเฉิน
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            {/* Last Crash Flag Warning */}
            {crashFlag && (
              <div className="rounded-2xl bg-red-950/80 border border-red-400/70 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <div className="font-black text-red-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-300" />
                    ตรวจพบการแครชล่าสุดใน /admin เวลา {formatTime(crashFlag.at)}
                  </div>
                  <div className="font-mono text-red-300/90 break-all">{crashFlag.message}</div>
                </div>
                <button
                  type="button"
                  onClick={onNavigateSafeAdmin}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shrink-0"
                >
                  🛡️ เปิด /admin แบบ Safe Mode ทันที
                </button>
              </div>
            )}

            {/* Status Feedback */}
            {statusBanner && (
              <div
                className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center gap-2 border ${
                  statusBanner.kind === 'ok'
                    ? 'bg-emerald-950/85 border-emerald-400/70 text-emerald-100'
                    : 'bg-red-950/85 border-red-400/70 text-red-100'
                }`}
              >
                {statusBanner.kind === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-300 shrink-0" />
                )}
                <span>{statusBanner.text}</span>
              </div>
            )}

            {/* Live Stored-State Inspector */}
            <div className="rounded-2xl bg-slate-950/85 border border-white/15 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 font-bold">
                    LIVE STORED-STATE INSPECTOR
                  </div>
                  <div className="text-base font-black text-white">
                    {describeStateStageLabel(activeState)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-300">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700">
                    v{activeState.stateVersion ?? 0}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700">
                    อัปเดต: {formatTime(activeState.serverTimestamp)}
                  </span>
                  <button
                    type="button"
                    onClick={refreshInspector}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> รีเฟรช
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                {TEAM_ORDER.map((tid) => {
                  const t = activeState.teams[tid];
                  const lmTeam = activeState.round.lastMan?.teamStates?.[tid];
                  const hearts = lmTeam?.hearts ?? 3;
                  const isGhost = Boolean(lmTeam?.isGhost);
                  return (
                    <div
                      key={tid}
                      className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs font-black text-amber-300">
                        <span>
                          {t.icon} แก๊ง {t.number}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {isGhost ? '👻 ผี' : `❤️ ${hearts}`}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white truncate" title={t.name}>
                        {t.name}
                      </div>
                      <div className="text-xs font-mono text-emerald-300">
                        {t.coins.toLocaleString()} ฿ · 🔥 {t.shields}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5 One-Click Rescue Actions */}
            <div className="space-y-2.5">
              <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                ⚡ ปุ่มกู้ชีพด่วน 1 คลิก (ซ่อม + บันทึก + ซิงก์ทุกจอทันที)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleUndoOneStep}
                  disabled={undoStack.length === 0}
                  className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-45 border border-amber-400/50 text-left flex items-center gap-3 cursor-pointer transition"
                >
                  <RotateCcw className="w-5 h-5 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">
                      ↩ ย้อนกลับ 1 ขั้นล่าสุด (Undo 1 Step)
                    </div>
                    <div className="text-xs text-slate-400">
                      ประวัติที่บันทึกไว้ในเครื่อง: {undoStack.length} / 5 ขั้น
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleAutoSanitize}
                  className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/50 text-left flex items-center gap-3 cursor-pointer transition"
                >
                  <Wrench className="w-5 h-5 text-emerald-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">
                      🔧 ซ่อมข้อมูล State อัตโนมัติ (Auto-Sanitize)
                    </div>
                    <div className="text-xs text-slate-400">
                      เติมฟิลด์ที่หาย/พังให้ครบ โดยยังอยู่ห้องเดิมและไม่ลบคะแนน
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleForceSafeHub}
                  className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-sky-400/50 text-left flex items-center gap-3 cursor-pointer transition"
                >
                  <Map className="w-5 h-5 text-sky-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">
                      🗺️ บังคับกลับหน้าแผนที่ 4 ห้อง (Force Safe Hub)
                    </div>
                    <div className="text-xs text-slate-400">
                      พาทุกจอกลับหน้าแผนที่อย่างปลอดภัย (คะแนน/ชื่อแก๊ง/หัวใจอยู่ครบ 100%)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleResetCurrentPhase}
                  className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-orange-400/50 text-left flex items-center gap-3 cursor-pointer transition"
                >
                  <RefreshCw className="w-5 h-5 text-orange-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">
                      ⏩ รีเซ็ตเฉพาะเฟส/รอบปัจจุบัน
                    </div>
                    <div className="text-xs text-slate-400">
                      ล้างสถานะค้างของรอบนี้และหยุดเวลา โดยไม่แตะเงินหรือหัวใจแก๊ง
                    </div>
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={onNavigateSafeAdmin}
                className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>🛡️ เปิด /admin แบบ Safe Mode (/admin?safe=1)</span>
              </button>
            </div>

            {/* Auto-Checkpoints & JSON Backup */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 rounded-2xl bg-slate-950/85 border border-white/15 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <History className="w-4 h-4" /> AUTO-CHECKPOINTS ({autoCheckpoints.length})
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveManualCheckpoint}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-amber-200 cursor-pointer"
                  >
                    + บันทึกจุดนี้ไว้ก่อน
                  </button>
                </div>

                {autoCheckpoints.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center">
                    ยังไม่มี Auto-Checkpoint (ระบบจะบันทึกให้อัตโนมัติทุกครั้งที่เข้าแผนที่ ห้อง 1–4 หรือ Finale)
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {autoCheckpoints.map((cp) => {
                      const isConfirming = confirmCheckpointId === cp.id;
                      return (
                        <div
                          key={cp.id}
                          className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{cp.label}</div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {formatTime(cp.savedAt)} · v{cp.stateVersion}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRestoreCheckpoint(cp)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black shrink-0 cursor-pointer transition ${
                              isConfirming
                                ? 'bg-red-600 hover:bg-red-500 text-white'
                                : 'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200'
                            }`}
                          >
                            {isConfirming ? 'ยืนยันกู้คืนจุดนี้?' : '💾 กู้คืนจุดนี้'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Export / Import JSON */}
              <div className="rounded-2xl bg-slate-950/85 border border-white/15 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-black text-amber-300">
                    📦 JSON BACKUP
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    สำรองสถานะเกมทั้งห้องเป็นไฟล์ JSON หรือโหลดไฟล์สำรองกลับมาซิงก์ทันที
                  </p>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> 📥 Export JSON Backup
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" /> 📤 Import JSON Backup
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
