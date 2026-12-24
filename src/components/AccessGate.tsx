import React, { useState } from 'react';
import { INITIAL_TEAMS } from '../data/initialData';
import type { Access, AppRoute } from '../logic/deviceLock';
import { getConfiguredAdminPin } from '../logic/emergencyRecovery';
import type { TeamId } from '../types/game';
import { getKrampusSprite, type KrampusPose } from '../utils/krampusSprites';
import { DoorChains, DoorDefs, DoorFrame, DoorInside, DoorLeaf, DoorSvg, HallWall } from './display/doorArt';

const POSES: Record<Exclude<Access, 'open'>, KrampusPose> = {
  trespass: 'lantern',
  scan: 'key',
  pin: 'gavel',
  checking: 'hourglass',
};

const PinForm: React.FC<{ onPin: () => void }> = ({ onPin }) => {
  const [pin, setPin] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  return (
    <form
      className="ag-pin"
      onSubmit={(e) => {
        e.preventDefault();
        if (pin.trim() === getConfiguredAdminPin()) return onPin();
        setIsWrong(true);
        setPin('');
      }}
    >
      <input
        type="password"
        inputMode="numeric"
        autoFocus
        maxLength={12}
        value={pin}
        aria-label="PIN ของ GM"
        placeholder="PIN"
        onChange={(e) => {
          setPin(e.target.value);
          setIsWrong(false);
        }}
      />
      <button type="submit" className="kp-cta min-h-[52px] px-6 font-black">
        เปิด
      </button>
      {isWrong && <p role="alert">รหัสนี้ไม่ใช่ ลองใหม่อีกที</p>}
    </form>
  );
};

/** The shut door that somebody finds where they have no business. */
export const AccessGate: React.FC<{
  access: Exclude<Access, 'open'>;
  route: AppRoute;
  boundTeamId: TeamId | null;
  onPin: () => void;
}> = ({ access, route, boundTeamId, onPin }) => {
  const [isPinOpen, setIsPinOpen] = useState(false);
  const gangNumber = boundTeamId ? INITIAL_TEAMS[boundTeamId].number : null;

  const [title, text] = {
    trespass: [
      'จะแอบไปไหน~',
      `ประตูนี้ไม่ใช่ของแก๊ง ${gangNumber} นะ ข้าถือตะเกียงเฝ้าอยู่ตรงนี้ทั้งคืน กลับไปหาเพื่อนเจ้าซะดี ๆ`,
    ],
    scan: [
      'ไม่มีกุญแจ ก็ไม่ได้เข้า~',
      'ไปสแกน QR ของแก๊งเจ้าจากแอดมินก่อน ถ้าเมื่อกี้ยังเล่นอยู่ดี ๆ แปลว่ากุญแจดอกเก่าใช้ไม่ได้แล้ว ขอสแกนใหม่อีกที',
    ],
    pin: [
      route === 'MC' ? 'ห้องของพิธีกร' : 'ห้องฉายจอใหญ่',
      'เข้าได้เฉพาะคนของข้า ใส่ PIN ของ GM ก่อน เครื่องนี้ใส่ครั้งเดียวพอ',
    ],
    checking: ['ขอข้าดูหน้าก่อน...', 'กำลังเช็กว่าเจ้าอยู่แก๊งไหน รอแป๊บเดียว'],
  }[access];

  return (
    <main data-room="doors" className={`kp ag is-${access}`}>
      <DoorDefs />
      <HallWall />
      <div className="ag-scene" aria-hidden="true">
        <div className="ag-door">
          <DoorSvg>
            <DoorInside look={access === 'trespass' ? 'trap' : 'plain'} />
            <g className="ag-leaf">
              <DoorLeaf />
            </g>
            <DoorFrame />
            <g className="ag-chains">
              <DoorChains />
            </g>
            <g className="ag-lock">
              <path d="M66 116v-9q0-10 9-10t9 10v9" fill="none" stroke="#1a1012" strokeWidth="8" />
              <path d="M66 116v-9q0-10 9-10t9 10v9" fill="none" stroke="#b9aca4" strokeWidth="4" />
              <path d="M59 114h32v25H59z" fill="#d8a53a" stroke="#1a1012" strokeWidth="2.5" />
              <path d="M75 121a4 4 0 0 1 2 7l1 6h-6l1-6a4 4 0 0 1 2-7z" fill="#2a1609" />
            </g>
          </DoorSvg>
        </div>
        <div className="ag-floor" />
        <img src={getKrampusSprite(POSES[access])} alt="" />
      </div>

      <section className="kp-board ag-note" role={access === 'trespass' ? 'alert' : undefined}>
        <h1 className="kp-h">{title}</h1>
        <p>{text}</p>
        {access === 'trespass' && (
          <a className="kp-cta" href={`/play?team=${gangNumber}`}>
            กลับไปหาแก๊งของข้า
          </a>
        )}
        {(access === 'pin' || isPinOpen) && <PinForm onPin={onPin} />}
        {access === 'trespass' && !isPinOpen && (
          <button type="button" className="ag-gm" onClick={() => setIsPinOpen(true)}>
            เครื่องนี้เป็นของ GM
          </button>
        )}
      </section>
    </main>
  );
};
