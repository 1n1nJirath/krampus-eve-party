import React, { useEffect, useState } from 'react';
import { markGmDevice } from '../utils/deviceAccess';
import { useGame } from '../context/GameContext';
import { TEAM_ORDER } from '../data/initialData';
import { Btn, Section, Sheet } from './gm/kit';
import { PinForm } from './gm/PinForm';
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
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => isAdminPinUnlocked());

  const [storedState, setStoredState] = useState<KrampusGameState | null>(null);
  const [undoStack, setUndoStack] = useState<PersistedUndoEntry[]>([]);
  const [autoCheckpoints, setAutoCheckpoints] = useState<AutoCheckpointEntry[]>([]);
  const [crashFlag, setCrashFlag] = useState<AdminCrashFlag | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);


  const refreshInspector = () => {
    setStoredState(loadStoredHostState());
    setUndoStack(loadPersistedUndoStack());
    setAutoCheckpoints(loadAutoCheckpoints());
    setCrashFlag(readAdminCrashFlag());
  };

  useEffect(() => {
    if (!isOpen) return;
    setIsUnlocked(isAdminPinUnlocked());
    setStatusBanner(null);
    refreshInspector();
  }, [isOpen, state.stateVersion]);

  if (!isOpen) return null;

  const activeState: KrampusGameState = storedState ?? state;

  const showStatus = (kind: 'ok' | 'err', text: string) => {
    setStatusBanner({ kind, text });
    refreshInspector();
  };

  const handleUndoOneStep = () => {
    const { popped } = popPersistedUndoSnapshot();
    if (!popped) {
      showStatus('err', 'ยังไม่มีขั้นให้ย้อนในเครื่องนี้');
      return;
    }
    const next = applyEmergencyUndo(activeState, popped.state);
    applyEmergencyState(next);
    showStatus('ok', `ย้อนไป "${popped.label}" แล้ว ขึ้นทุกจอแล้ว`);
  };

  const handleAutoSanitize = () => {
    const next = applyEmergencyAutoSanitize(activeState);
    applyEmergencyState(next);
    showStatus('ok', 'ซ่อมแล้ว ขึ้นทุกจอแล้ว');
  };

  const handleForceSafeHub = () => {
    const next = applyEmergencyForceSafeHub(activeState);
    applyEmergencyState(next);
    clearAdminCrashFlag();
    showStatus(
      'ok',
      'กลับหน้าแผนที่แล้ว'
    );
  };

  const handleResetCurrentPhase = () => {
    const next = applyEmergencyResetCurrentPhase(activeState);
    applyEmergencyState(next);
    showStatus(
      'ok',
      `เริ่ม ${describeStateStageLabel(next)} ใหม่แล้ว`
    );
  };

  const handleSaveManualCheckpoint = () => {
    saveAutoCheckpoint(activeState, `บันทึกด่วน · ${describeStateStageLabel(activeState)}`);
    showStatus('ok', 'บันทึกแล้ว');
  };

  const handleRestoreCheckpoint = (cp: AutoCheckpointEntry) => {
    const next = applyEmergencyRestoreCheckpoint(activeState, cp.state);
    applyEmergencyState(next);
    showStatus('ok', `กลับไป "${cp.label}" แล้ว`);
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
      showStatus('ok', 'ดาวน์โหลดแล้ว');
    } catch {
      showStatus('err', 'ดาวน์โหลดไม่ได้');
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
        `ใช้ไฟล์ "${file.name}" แล้ว`
      );
    } catch {
      showStatus('err', 'อ่านไฟล์นี้ไม่ได้');
    }
  };

  const actions = [
    {
      name: 'ย้อนกลับ 1 ขั้น',
      about: `ย้อนได้อีก ${undoStack.length} ขั้น`,
      run: handleUndoOneStep,
      isOff: undoStack.length === 0,
    },
    { name: 'ซ่อมข้อมูลเกม', about: 'เติมส่วนที่หายหรือพัง ยังอยู่ข้อเดิม', run: handleAutoSanitize },
    {
      name: 'เริ่มช่วงนี้ใหม่',
      about: 'หยุดเวลาและล้างของที่ค้างในข้อนี้ เงินกับหัวใจไม่เปลี่ยน',
      run: handleResetCurrentPhase,
    },
    { name: 'กลับหน้าแผนที่', about: 'พาทุกจอกลับแผนที่ เงินกับหัวใจไม่เปลี่ยน', run: handleForceSafeHub },
  ];

  return (
    <Sheet title="กู้เกม" onClose={onClose}>
      {!isUnlocked ? (
        <PinForm
          onRight={() => {
            unlockAdminPinSession();
            markGmDevice();
            setIsUnlocked(true);
            refreshInspector();
          }}
        />
      ) : (
        <>
          {crashFlag && (
            <p className="gm-bad">หน้าคุมเกมพังล่าสุดตอน {formatTime(crashFlag.at)}</p>
          )}
          {statusBanner && (
            <p role="status" className={statusBanner.kind === 'ok' ? 'gm-good' : 'gm-bad'}>
              {statusBanner.text}
            </p>
          )}
          <Section title="เกมในเครื่องนี้">
            <p>
              {describeStateStageLabel(activeState)}{' '}
              <span className="gm-muted">บันทึกล่าสุด {formatTime(activeState.serverTimestamp)}</span>
            </p>
            <table className="gm-table">
              <tbody>
                {TEAM_ORDER.map((tid) => {
                  const t = activeState.teams[tid];
                  const me = activeState.round.lastMan?.teamStates?.[tid];
                  return (
                    <tr key={tid}>
                      <td>
                        แก๊ง {t.number} {t.name}
                      </td>
                      <td className="gm-num">{t.coins.toLocaleString()} ฿</td>
                      <td>{me ? (me.isGhost ? 'วิญญาณ' : `หัวใจ ${me.hearts}`) : `ไฟ ${t.shields}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Section>
          <Section title="แก้ที่ค้างอยู่">
            {actions.map((a) => (
              <div key={a.name} className="gm-between">
                <span>
                  {a.name}
                  <span className="gm-muted gm-small" style={{ display: 'block' }}>
                    {a.about}
                  </span>
                </span>
                <Btn disabled={a.isOff} confirm="กดอีกครั้ง" onClick={a.run}>
                  ทำเลย
                </Btn>
              </div>
            ))}
            <div className="gm-row">
              <Btn kind="primary" onClick={onNavigateSafeAdmin}>
                ซ่อม แล้วเปิดหน้าคุมเกม
              </Btn>
            </div>
          </Section>
          <Section title="จุดที่บันทึกไว้">
            <div className="gm-row">
              <Btn onClick={handleSaveManualCheckpoint}>บันทึกตอนนี้</Btn>
            </div>
            {autoCheckpoints.length === 0 && (
              <p className="gm-muted">ยังไม่มี เกมจะบันทึกให้เองทุกครั้งที่เข้าห้องใหม่</p>
            )}
            {autoCheckpoints.map((cp) => (
              <div key={cp.id} className="gm-between">
                <span>
                  {cp.label} <span className="gm-muted gm-small">{formatTime(cp.savedAt)}</span>
                </span>
                <Btn
                  confirm="เกมจะย้อนไปจุดนี้ทั้งหมด กดอีกครั้ง"
                  onClick={() => handleRestoreCheckpoint(cp)}
                >
                  กลับไปจุดนี้
                </Btn>
              </div>
            ))}
          </Section>
          <Section title="ไฟล์สำรอง">
            <div className="gm-row">
              <Btn onClick={handleExportJson}>ดาวน์โหลดไฟล์สำรอง</Btn>
              <label className="gm-btn">
                ใช้ไฟล์สำรอง
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={handleImportFile}
                />
              </label>
              <Btn
                kind="plain"
                onClick={() => {
                  lockAdminPinSession();
                  setIsUnlocked(false);
                }}
              >
                ล็อกด้วย PIN
              </Btn>
            </div>
          </Section>
        </>
      )}
    </Sheet>
  );
};
