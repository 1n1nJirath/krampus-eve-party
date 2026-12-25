import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Deck } from '../components/gm/Deck';
import { GangRail, GangSheet } from '../components/gm/GangRail';
import { GangsView } from '../components/gm/GangsView';
import { HelpSheet } from '../components/gm/HelpSheet';
import { Btn, Sheet } from '../components/gm/kit';
import { LiveView } from '../components/gm/LiveView';
import { PinForm } from '../components/gm/PinForm';
import { PrepareView } from '../components/gm/prepare/PrepareView';
import { SoundSheet } from '../components/gm/SoundSheet';
import { ToolsSheet } from '../components/gm/ToolsSheet';
import { useNextStep } from '../components/gm/useNextStep';
import { useGame } from '../context/GameContext';
import {
  applyEmergencyAutoSanitize,
  applyEmergencyForceSafeHub,
  clearAdminCrashFlag,
  isAdminPinUnlocked,
  lockAdminPinSession,
  readAdminCrashFlag,
  unlockAdminPinSession,
} from '../logic/emergencyRecovery';
import { isLeftBehind, markPlayed, readLastPlayedAt } from '../logic/newGame';
import '../styles/gm.css';
import { TeamId } from '../types/game';
import { markGmDevice } from '../utils/deviceAccess';

const REPORT_MS = 8000;

export const AdminControl: React.FC = () => {
  const { authorizeHost, hostLeaseStatus, takeOverHost } = useGame();
  const [isUnlocked, setIsUnlocked] = useState(isAdminPinUnlocked);
  const safe = useSafeMode();
  const leftGame = useLeftGame();

  if (!isUnlocked) {
    return (
      <main className="gm gm-page">
        <div style={{ maxWidth: 380, margin: 'auto' }} className="gm-stack">
          <h1 style={{ fontSize: 26 }}>หน้าคุมเกม</h1>
          <PinForm
            onRight={() => {
              unlockAdminPinSession();
              markGmDevice();
              setIsUnlocked(true);
              authorizeHost();
            }}
          />
        </div>
      </main>
    );
  }

  if (hostLeaseStatus === 'BLOCKED') {
    return (
      <main className="gm gm-page">
        <div style={{ maxWidth: 520, margin: 'auto' }} className="gm-stack">
          <h1 style={{ fontSize: 26 }}>มีเครื่องอื่นคุมเกมอยู่</h1>
          <p>เครื่องนี้จึงหยุดส่งข้อมูล เพื่อไม่ให้ทับเกมที่กำลังเล่น ถ้าเปิดมาโดยไม่ตั้งใจ ปิดแท็บนี้ได้เลย</p>
          <p className="gm-warn">
            ถ้าย้ายมาคุมจากเครื่องนี้ ทุกจอจะเปลี่ยนไปใช้คะแนนและรอบที่บันทึกอยู่ในเครื่องนี้
          </p>
          <Btn kind="danger" confirm="เกมของเครื่องเดิมจะถูกแทน กดอีกครั้ง" onClick={takeOverHost}>
            ย้ายมาคุมจากเครื่องนี้
          </Btn>
        </div>
      </main>
    );
  }

  if (!safe.isReady) return <main className="gm gm-page">กำลังซ่อมข้อมูลเกม</main>;

  return (
    <>
      <Console
        firstReport={safe.message}
        onLock={() => {
          lockAdminPinSession();
          setIsUnlocked(false);
        }}
      />
      {leftGame}
    </>
  );
};

const LOOK_EVERY_MS = 60_000;

/** After a long break, asks whether to go on with the game that is still there. */
function useLeftGame(): React.ReactNode {
  const { state, resetAllGameData } = useGame();
  // Read before anything on this page can save the game again
  const [lastPlayedAt, setLastPlayedAt] = useState(() => readLastPlayedAt() ?? state.updatedAt ?? Date.now());
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const look = () => {
      setNow(Date.now());
      setLastPlayedAt((before) => Math.max(before, readLastPlayedAt() ?? 0));
    };
    const id = window.setInterval(look, LOOK_EVERY_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);

  if (!isLeftBehind(state, lastPlayedAt, now)) return null;
  const goOn = () => {
    markPlayed();
    setLastPlayedAt(Date.now());
  };
  return (
    <Sheet title="มีเกมเก่าค้างอยู่" onClose={goOn}>
      <div className="gm-stack">
        <p>
          เล่นล่าสุดเมื่อ{' '}
          {new Date(lastPlayedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })} จะเล่นต่อหรือเริ่มใหม่
        </p>
        <p className="gm-muted">เริ่มใหม่แล้ว เงิน ชื่อแก๊ง และผลทุกด่านจะหาย เหลือแค่สมาชิกที่จัดแก๊งไว้กับคำถาม</p>
        <div className="gm-row">
          <Btn
            kind="primary"
            onClick={() => {
              resetAllGameData();
              setLastPlayedAt(Date.now());
            }}
          >
            เริ่มเกมใหม่
          </Btn>
          <Btn onClick={goOn}>เล่นต่อจากเดิม</Btn>
        </div>
      </div>
    </Sheet>
  );
}

/** `/admin?safe=1` repairs the saved game before anything that could crash on it is drawn. */
function useSafeMode(): { isReady: boolean; message: string | null } {
  const { state, applyEmergencyState } = useGame();
  const [isAsked] = useState(
    () => new URLSearchParams(window.location.search).get('safe') === '1'
  );
  const [isReady, setIsReady] = useState(!isAsked);
  const [message, setMessage] = useState<string | null>(null);
  const hasRun = useRef(false);
  useEffect(() => {
    if (!isAsked || hasRun.current) return;
    hasRun.current = true;
    const crash = readAdminCrashFlag();
    applyEmergencyState(crash ? applyEmergencyForceSafeHub(state) : applyEmergencyAutoSanitize(state));
    if (crash) clearAdminCrashFlag();
    setMessage(
      crash
        ? 'หน้านี้เพิ่งพังไป ซ่อมแล้วและพากลับหน้าแผนที่ เงิน ชื่อ และหัวใจอยู่ครบ'
        : 'ตรวจและซ่อมข้อมูลเกมแล้ว'
    );
    setIsReady(true);
  }, [isAsked, applyEmergencyState, state]);
  return { isReady, message };
}

type View = 'LIVE' | 'PREPARE' | 'GANGS';

const VIEWS: Array<[View, string]> = [
  ['LIVE', 'คุมสด'],
  ['PREPARE', 'เตรียมล่วงหน้า'],
  ['GANGS', 'แก๊งกับลิงก์'],
];

const Console: React.FC<{ firstReport: string | null; onLock: () => void }> = ({
  firstReport,
  onLock,
}) => {
  const game = useGame();
  const { state, ensureTeamSessionTokens } = game;
  const { round } = state;
  const [view, setView] = useState<View>('LIVE');
  const [sheet, setSheet] = useState<'SOUND' | 'TOOLS' | 'HELP' | TeamId | null>(null);
  const [lines, setLines] = useState<string[]>(firstReport ? [firstReport] : []);
  const report = useCallback((next: string[]) => setLines(next), []);
  const step = useNextStep(report);
  const closeSheet = useCallback(() => setSheet(null), []);

  useEffect(() => {
    ensureTeamSessionTokens();
  }, [ensureTeamSessionTokens, state.teamSessionTokens]);
  useEffect(() => {
    if (!lines.length) return;
    const id = window.setTimeout(() => setLines([]), REPORT_MS);
    return () => window.clearTimeout(id);
  }, [lines]);

  return (
    <div className="gm gm-console">
      <header className="gm-top">
        <nav className="gm-row" style={{ gap: 0, flexWrap: 'nowrap' }}>
          {VIEWS.map(([id, name]) => (
            <button
              key={id}
              type="button"
              className="gm-tab"
              aria-current={view === id ? 'page' : undefined}
              onClick={() => setView(id)}
            >
              {name}
            </button>
          ))}
        </nav>
        <span style={{ flex: 1 }} />
        {state.gameMode === 'demo' && <span className="gm-warn">ใช้คำถามซ้อม</span>}
        <Btn on={Boolean(round.briefingOpen)} onClick={game.toggleGlobalRulesOverlay}>
          กติกา
        </Btn>
        <Btn
          on={state.showLeaderboardOverlay}
          onClick={() => game.setShowLeaderboardOverlay(!state.showLeaderboardOverlay)}
        >
          ตารางเงิน
        </Btn>
        <Btn on={Boolean(round.isIntermission)} onClick={game.toggleIntermission}>
          พัก
        </Btn>
        <Btn kind="plain" onClick={() => setSheet('SOUND')}>
          เสียงและประกาศ
        </Btn>
        <Btn kind="plain" onClick={() => setSheet('TOOLS')}>
          เครื่องมือ
        </Btn>
        <Btn kind="plain" onClick={() => setSheet('HELP')}>
          วิธีใช้
        </Btn>
        <a className="gm-btn" data-kind="plain" href="/display" target="_blank" rel="noreferrer">
          เปิดจอใหญ่
        </a>
      </header>
      <div className="gm-body">
        <main key={view} className="gm-main">
          {view === 'LIVE' && <LiveView step={step} report={report} />}
          {view === 'PREPARE' && <PrepareView onOpened={() => setView('LIVE')} />}
          {view === 'GANGS' && <GangsView />}
        </main>
        <GangRail onOpen={setSheet} />
      </div>
      <Deck step={step} />
      {lines.length > 0 && (
        <div className="gm-toast" role="status">
          <div>
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <button type="button" aria-label="ปิด" onClick={() => setLines([])}>
            <X size={18} />
          </button>
        </div>
      )}
      {sheet === 'SOUND' && <SoundSheet onClose={closeSheet} />}
      {sheet === 'TOOLS' && <ToolsSheet onClose={closeSheet} onLock={onLock} report={report} />}
      {sheet === 'HELP' && <HelpSheet onClose={closeSheet} />}
      {sheet && sheet.startsWith('team') && <GangSheet tid={sheet as TeamId} onClose={closeSheet} />}
    </div>
  );
};
