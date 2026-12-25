import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import { useConnected } from './GangRail';
import { Btn, Section, Sheet, TextBox } from './kit';
import { RosterTable } from './RosterTable';

function getDefaultOrigin(lanIp: string): string {
  const { hostname, port, protocol, origin } = window.location;
  const isThisMachine = hostname === 'localhost' || hostname === '127.0.0.1';
  // A phone can't open "localhost", so give it this computer's address on the Wi-Fi
  return isThisMachine ? `${protocol}//${lanIp}${port ? `:${port}` : ''}` : origin;
}

/** Names, QR codes and members. */
export const GangsView: React.FC = () => {
  const game = useGame();
  const { state, lanIp } = game;
  const isConnected = useConnected();
  const [typedOrigin, setTypedOrigin] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [big, setBig] = useState<{ title: string; url: string } | null>(null);
  const origin = (typedOrigin ?? getDefaultOrigin(lanIp)).replace(/\/$/, '');
  const isLocked = state.teamTokenLockEnabled !== false;
  const warnings = state.securityWarnings ?? [];
  const copy = (url: string) =>
    navigator.clipboard?.writeText(url).then(
      () => {
        setCopied(url);
        window.setTimeout(() => setCopied(null), 2000);
      },
      () => {}
    );

  return (
    <div className="gm-stack" style={{ gap: 24 }}>
      <header className="gm-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>แก๊งกับลิงก์</h1>
          <p className="gm-muted">แต่ละแก๊งสแกน QR ของตัวเองเท่านั้น อย่าขึ้นหน้านี้บนจอใหญ่</p>
        </div>
        <Btn on={state.isProfileLocked} onClick={() => game.setProfileLocked(!state.isProfileLocked)}>
          {state.isProfileLocked ? 'ชื่อแก๊งล็อกอยู่' : 'ล็อกชื่อแก๊ง'}
        </Btn>
      </header>
      <div className="gm-gangs">
        {TEAM_ORDER.map((tid) => {
          const team = state.teams[tid];
          const token = state.teamSessionTokens?.[tid];
          const url = token ? `${origin}/play?team=${tid}&token=${encodeURIComponent(token)}` : '';
          return (
            <section key={tid} className="gm-card gm-stack">
              <div className="gm-between">
                <h2>แก๊ง {team.number}</h2>
                <span className={`gm-small ${isConnected(tid) ? 'gm-good' : 'gm-muted'}`}>
                  {isConnected(tid) ? 'มือถือต่ออยู่' : 'ยังไม่ต่อ'}
                </span>
              </div>
              <button
                type="button"
                className="gm-qr"
                disabled={!url}
                aria-label={`ขยาย QR ของแก๊ง ${team.number}`}
                onClick={() => setBig({ title: `แก๊ง ${team.number} ${team.name}`, url })}
              >
                {url ? <QRCodeSVG value={url} size={132} level="M" /> : 'กำลังสร้าง QR'}
              </button>
              <TextBox
                label="ชื่อแก๊ง"
                value={team.name}
                onSave={(name) => name.trim() && game.updateTeamProfile(tid, { name: name.trim() })}
              />
              <div className="gm-row">
                <Btn disabled={!url} onClick={() => copy(url)}>
                  {copied === url && url ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
                </Btn>
                <Btn
                  confirm="เครื่องเดิมจะหลุด กดอีกครั้ง"
                  title="มือถือของแก๊งนี้จะหลุด แล้วต้องสแกน QR ใหม่ คะแนนไม่หาย"
                  onClick={() => game.unlockTeamDevice(tid)}
                >
                  ปล่อยเครื่องเดิม
                </Btn>
                <Btn
                  on={Boolean(team.isRegistered)}
                  onClick={() => game.updateTeamProfile(tid, { isRegistered: !team.isRegistered })}
                >
                  {team.isRegistered ? 'ลงชื่อแล้ว' : 'ยังไม่ลงชื่อ'}
                </Btn>
              </div>
            </section>
          );
        })}
      </div>
      <RosterTable />
      <section className="gm-stack">
        <h2 className="gm-eyebrow">ลิงก์และความปลอดภัย</h2>
        <div className="gm-between">
          <span>ให้เข้าได้เฉพาะคนที่สแกน QR</span>
          <Btn
            on={isLocked}
            confirm={isLocked ? 'ใครพิมพ์ลิงก์เองก็เข้าได้ กดอีกครั้งเพื่อปิด' : null}
            onClick={() => game.toggleTeamTokenLock(!isLocked)}
          >
            {isLocked ? 'เปิดอยู่' : 'ปิดอยู่'}
          </Btn>
        </div>
        <TextBox label="ที่อยู่เว็บใน QR" value={origin} onSave={(v) => setTypedOrigin(v.trim() || null)} />
        <div className="gm-row">
          <Btn onClick={() => setBig({ title: 'หน้า MC', url: `${origin}/mc` })}>QR หน้า MC</Btn>
        </div>
        {warnings.length > 0 && (
          <div className="gm-between">
            <span className="gm-warn">มีคนพยายามกดแทนแก๊งอื่น {warnings.length} ครั้ง</span>
            <Btn onClick={game.clearSecurityWarnings}>รับทราบ</Btn>
          </div>
        )}
      </section>
      {big && (
        <Sheet title={big.title} onClose={() => setBig(null)}>
          <Section title="ยื่นหน้าจอให้สแกน">
            <div className="gm-qr">
              <QRCodeSVG value={big.url} size={380} level="M" />
            </div>
            <div className="gm-row">
              <Btn onClick={() => copy(big.url)}>
                {copied === big.url ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
              </Btn>
              <a className="gm-btn" href={big.url} target="_blank" rel="noreferrer">
                เปิดในแท็บใหม่
              </a>
            </div>
          </Section>
        </Sheet>
      )}
    </div>
  );
};
