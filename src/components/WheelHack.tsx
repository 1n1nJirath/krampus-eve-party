import React from 'react';
import { createPortal } from 'react-dom';
import type { HackFrame } from '../logic/spinMotion';
import { KrampusHead } from './FilmReel';
import '../styles/wheelHack.css';

/** The same "random" number for the same beat, so a re-render never changes the picture. */
const noise = (beat: number, salt: number) => {
  const x = Math.sin(beat * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const JUNK = ['#!', '66', '%&', '??', '0x', '█▓', '-7', '∞', '¥$', '▒░'];
/** What a wedge shows instead of its number while the wheel is hacked. */
export const getJunk = (beat: number, salt: number) =>
  JUNK[Math.floor(noise(beat, salt) * JUNK.length)];

const LOG = [
  'krampus@manor:~$ ./แฮ็กวงล้อ.sh',
  '> เดารหัสผ่าน... 1234',
  '> โอ้โห ผ่านเฉยเลย~',
  '> สลับช่อง........ เสร็จ',
  '> ลบหลักฐาน....... เสร็จ',
  '> วงล้อนี้ของข้าแล้ว',
];
/** Beats between two lines of the log. */
const LINE_BEATS = 5;

/** Filter that tears the wheel into strips and pulls its colours apart, and the hacker's screen on top. */
export const WheelHack: React.FC<{ frame: HackFrame }> = ({ frame: { stage, beat, stageBeat } }) => {
  const isCalmBeat = stage === 'hacked' && noise(beat, 1) < 0.25;
  const tear = stage === 'cut' ? 260 : stage === 'reboot' ? 70 : isCalmBeat ? 40 : 170 + noise(beat, 2) * 260;
  const split = stage === 'reboot' ? 5 : isCalmBeat ? 6 : 10 + noise(beat, 3) * 22;

  return (
    <>
      <svg aria-hidden="true" className="wh-defs">
        <filter id="wheel-hack" x="-5%" y="0" width="110%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.00001 0.021" numOctaves={2} seed={beat} />
          <feComponentTransfer result="strips">
            <feFuncR type="discrete" tableValues="0.5 0.5 0.12 0.5 0.62 0.5 0.36 0.5 0.9 0.5 0.5" />
            <feFuncA type="linear" slope={0} intercept={0.5} />
          </feComponentTransfer>
          <feDisplacementMap
            in="SourceGraphic"
            in2="strips"
            scale={tear}
            xChannelSelector="R"
            yChannelSelector="A"
            result="torn"
          />
          <feColorMatrix in="torn" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
          <feOffset dx={-split} result="red" />
          <feColorMatrix in="torn" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" />
          <feOffset dx={split} />
          <feBlend in2="red" mode="screen" />
        </filter>
      </svg>
      {createPortal(
        <div aria-hidden="true" className={`wh is-${stage}`}>
          {stage !== 'dark' &&
            Array.from({ length: stage === 'reboot' ? 2 : 7 }, (_, i) => (
              <i
                key={i}
                className={`wh-tear is-${i % 4}`}
                style={{
                  top: `${noise(beat, 10 + i) * 100}%`,
                  height: `${0.6 + noise(beat, 30 + i) ** 3 * 11}%`,
                  left: `${noise(beat, 50 + i) * 60 - 20}%`,
                  width: `${30 + noise(beat, 70 + i) * 80}%`,
                }}
              />
            ))}
          {stage === 'hacked' && (
            <>
              <div className="wh-log">
                {LOG.slice(0, 1 + Math.floor(stageBeat / LINE_BEATS)).map((line) => (
                  <p key={line}>{line}</p>
                ))}
                <b />
              </div>
              {stageBeat >= LINE_BEATS * 3 && (
                <div
                  className="wh-taken"
                  style={{
                    transform: `translate(${(noise(beat, 4) - 0.5) * 16}px, ${(noise(beat, 5) - 0.5) * 10}px) skewX(${
                      isCalmBeat ? 0 : (noise(beat, 6) - 0.5) * 16
                    }deg)`,
                  }}
                >
                  <svg viewBox="-60 -60 120 120">
                    <KrampusHead fill="#39ff6a" cut="#031006" />
                  </svg>
                  <strong data-text="โดนแฮ็กแล้ว!">โดนแฮ็กแล้ว!</strong>
                </div>
              )}
            </>
          )}
          {stage === 'dark' && <p className="wh-lost">สัญญาณขาดหาย...</p>}
          {stage === 'reboot' && <p className="wh-lost">อะ คืนให้ก็ได้~</p>}
          <div className="wh-lines" />
        </div>,
        document.body
      )}
    </>
  );
};
