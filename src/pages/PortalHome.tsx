import React, { useState } from 'react';
import { ChevronRight, Mic, Monitor, SlidersHorizontal, Smartphone } from 'lucide-react';
import { EmergencyRecoveryModal } from '../components/EmergencyRecoveryModal';
import { Btn, Sheet } from '../components/gm/kit';
import { PinForm } from '../components/gm/PinForm';
import { useGame } from '../context/GameContext';
import { TEAM_ORDER } from '../data/initialData';
import '../styles/gm.css';

const SCREENS = [
  { path: '/admin', name: 'หน้าคุมเกม', about: 'เปิดในคอมของ GM คนอื่นห้ามเห็น', Icon: SlidersHorizontal },
  { path: '/display', name: 'จอใหญ่', about: 'ลากขึ้นโปรเจกเตอร์ แล้วคลิกหนึ่งครั้งให้มีเสียง', Icon: Monitor },
  { path: '/mc', name: 'หน้า MC', about: 'เปิดในมือถือพิธีกร บอกว่าต้องพูดอะไร', Icon: Mic },
];

function openPath(path: string) {
  if (path === '/admin') {
    window.location.assign(path);
    return;
  }
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Where everybody picks their screen. */
export const PortalHome: React.FC = () => {
  const { state, resetAllGameData } = useGame();
  const [isRescueOpen, setIsRescueOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [isReset, setIsReset] = useState(false);

  return (
    <main className="gm gm-page">
      <header style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 30 }}>The Krampus Eve</h1>
        <p className="gm-muted">เครื่องนี้จะใช้เป็นจออะไร</p>
      </header>
      <nav className="gm-list" aria-label="เลือกจอ">
        {SCREENS.map(({ path, name, about, Icon }) => (
          <a
            key={path}
            href={path}
            className="gm-link"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openPath(path);
            }}
          >
            <Icon size={26} aria-hidden />
            <span style={{ flex: 1 }}>
              <h2 style={{ fontSize: 19 }}>{name}</h2>
              <span className="gm-muted">{about}</span>
            </span>
            <ChevronRight size={20} aria-hidden />
          </a>
        ))}
        <section className="gm-link" style={{ alignItems: 'flex-start' }}>
          <Smartphone size={26} aria-hidden />
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 19, textDecoration: 'none' }}>มือถือของแก๊ง</h2>
            <p className="gm-muted">สแกน QR จากหน้าคุมเกม ที่ "แก๊งกับลิงก์" เครื่องที่เคยสแกนแล้วกดเข้าได้เลย</p>
            <div className="gm-row" style={{ marginTop: 10 }}>
              {TEAM_ORDER.map((tid) => (
                <a key={tid} className="gm-btn" href={`/play?team=${state.teams[tid].number}`}>
                  แก๊ง {state.teams[tid].number}
                </a>
              ))}
            </div>
          </div>
        </section>
      </nav>
      <footer className="gm-row" style={{ marginTop: 28 }}>
        <Btn kind="plain" onClick={() => setIsRescueOpen(true)}>
          กู้เกม
        </Btn>
        <Btn kind="plain" onClick={() => setIsResetOpen(true)}>
          เริ่มเกมใหม่ทั้งหมด
        </Btn>
        {isReset && (
          <span role="status" className="gm-good">
            เริ่มใหม่แล้ว
          </span>
        )}
      </footer>
      <EmergencyRecoveryModal
        isOpen={isRescueOpen}
        onClose={() => setIsRescueOpen(false)}
        onNavigateSafeAdmin={() => {
          setIsRescueOpen(false);
          openPath('/admin?safe=1');
        }}
      />
      {isResetOpen && (
        <Sheet title="เริ่มเกมใหม่ทั้งหมด" onClose={() => setIsResetOpen(false)}>
          <p style={{ marginBottom: 16 }}>เงิน ชื่อแก๊ง และผลทุกด่านจะหายหมด เหลือแค่สมาชิกที่จัดแก๊งไว้ ย้อนกลับไม่ได้</p>
          <PinForm
            button="ล้างแล้วเริ่มใหม่"
            onRight={() => {
              resetAllGameData();
              setIsResetOpen(false);
              setIsReset(true);
              window.setTimeout(() => setIsReset(false), 4500);
            }}
          />
        </Sheet>
      )}
    </main>
  );
};
