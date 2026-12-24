import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SoundboardSfxType } from '../../types/game';
import { Btn, Field, Section, Sheet } from './kit';

const SOUNDS: Array<[SoundboardSfxType, string]> = [
  ['DRUMROLL', 'กลองรัว'],
  ['FANFARE', 'แตรฉลอง'],
  ['KRAMPUS_LAUGH', 'ครามปุสหัวเราะ'],
  ['FAIL_HORN', 'แตรแป้ก'],
];

const LINES = [
  'เงียบก่อน~ ฟังกติกาให้จบ',
  'อีก 10 วินาที ใครยังไม่ส่งรีบเลย',
  'ข้ามองพวกเจ้าอยู่นะ~',
];

const PICTURES: Array<[string, string]> = [
  ['/images/game3-cabinet-poll.jpg', 'โผ ครม. ล่าสุด'],
  ['/images/labubu-durian.jpg', 'ลาบูบู้ทุเรียน'],
];

/** Sounds, a line of text or a picture on every screen. */
export const SoundSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const game = useGame();
  const { state } = game;
  const [line, setLine] = useState('');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const isBgmOn = state.bgmEnabled !== false;
  return (
    <Sheet title="เสียงและประกาศ" onClose={onClose}>
      <Section title="เสียงบนจอใหญ่">
        <div className="gm-between">
          <span>เพลงพื้นหลัง</span>
          <Btn on={isBgmOn} onClick={game.toggleBgm}>
            {isBgmOn ? 'เปิดอยู่' : 'ปิดอยู่'}
          </Btn>
        </div>
        <div className="gm-between">
          <span>เสียงประกอบ</span>
          <Btn on={state.soundEnabled} onClick={game.toggleSound}>
            {state.soundEnabled ? 'เปิดอยู่' : 'ปิดอยู่'}
          </Btn>
        </div>
        <div className="gm-row">
          {SOUNDS.map(([id, name]) => (
            <Btn key={id} onClick={() => game.triggerSoundboardSfx(id)}>
              {name}
            </Btn>
          ))}
        </div>
        <div className="gm-row">
          <Btn kind="danger" onClick={game.silenceAllAudio}>
            เงียบทั้งหมดเดี๋ยวนี้
          </Btn>
        </div>
      </Section>
      <Section title="ข้อความขึ้นทุกจอ">
        {state.krampusAlertMessage && (
          <div className="gm-between">
            <span className="gm-warn">ขึ้นอยู่: {state.krampusAlertMessage}</span>
            <Btn onClick={() => game.triggerKrampusAlert(null)}>เอาลง</Btn>
          </div>
        )}
        <form
          className="gm-row"
          style={{ flexWrap: 'nowrap' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (line.trim()) game.triggerKrampusAlert(line.trim());
          }}
        >
          <input
            className="gm-input"
            aria-label="ข้อความ"
            placeholder="พิมพ์ข้อความ"
            value={line}
            onChange={(e) => setLine(e.target.value)}
          />
          <button type="submit" className="gm-btn" disabled={!line.trim()}>
            ส่ง
          </button>
        </form>
        <div className="gm-row">
          {LINES.map((text) => (
            <Btn key={text} onClick={() => game.triggerKrampusAlert(text)}>
              {text}
            </Btn>
          ))}
        </div>
      </Section>
      <Section title="รูปบนจอใหญ่">
        {state.imageOverlayUrl && (
          <div className="gm-between">
            <span className="gm-warn">ขึ้นอยู่: {state.imageOverlayCaption || 'รูปไม่มีคำบรรยาย'}</span>
            <Btn onClick={() => game.setImageOverlay(null, null)}>เอาลง</Btn>
          </div>
        )}
        <div className="gm-row">
          {PICTURES.map(([src, name]) => (
            <Btn key={src} onClick={() => game.setImageOverlay(src, name)}>
              {name}
            </Btn>
          ))}
        </div>
        <Field label="ลิงก์รูป">
          <input className="gm-input" value={url} onChange={(e) => setUrl(e.target.value)} />
        </Field>
        <Field label="คำบรรยาย">
          <input className="gm-input" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Field>
        <div className="gm-row">
          <Btn
            disabled={!url.trim()}
            onClick={() => game.setImageOverlay(url.trim(), caption.trim() || null)}
          >
            ขึ้นรูปนี้
          </Btn>
        </div>
      </Section>
    </Sheet>
  );
};
