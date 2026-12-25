import React, { useState } from 'react';
import {
  FIREBASE_DEFAULT_PRESET,
  isFirebaseDatabaseUrl,
  SUPABASE_ORIGINAL_PRESET,
  useGame,
} from '../../context/GameContext';
import { DisplayZoomMode } from '../../types/game';
import { Btn, Field, Section, Seg, Sheet } from './kit';
import { TrapJumps } from './panels/CinemaPanel';
import { useOpenRoom, ROOMS } from './useNextStep';
import { useRehearsal } from './useRehearsal';

const ZOOMS: ReadonlyArray<readonly [DisplayZoomMode, string]> = [
  ['auto', 'อัตโนมัติ'],
  ['1x', '1 เท่า'],
  ['1.25x', '1.25'],
  ['1.5x', '1.5'],
  ['2x', '2 เท่า'],
];

const LEAVE = 'ข้อที่เล่นอยู่จะถูกทิ้ง กดอีกครั้ง';

/** Everything that is not needed while the show goes as planned. */
export const ToolsSheet: React.FC<{
  onClose: () => void;
  onLock: () => void;
  report: (lines: string[]) => void;
}> = ({ onClose, onLock, report }) => {
  const game = useGame();
  const { state } = game;
  const { round } = state;
  const openRoom = useOpenRoom();
  const rehearse = useRehearsal();
  const isPlaying = round.status === 'ACTIVE';
  const inRoom = ROOMS.some((r) => r.stage === round.gameStage);
  const mode = state.gameMode === 'demo' ? 'demo' : 'live';
  const [nextMode, setNextMode] = useState<'live' | 'demo' | null>(null);

  return (
    <Sheet title="เครื่องมือ" onClose={onClose}>
      <Section title="ซ้อม">
        <div className="gm-between">
          <span>ชุดคำถาม</span>
          <Seg
            label="ชุดคำถาม"
            value={mode}
            disabled={isPlaying}
            options={
              [
                ['live', 'คำถามจริง'],
                ['demo', 'คำถามซ้อม'],
              ] as const
            }
            onChange={(m) => setNextMode(m === mode ? null : m)}
          />
        </div>
        {isPlaying && <p className="gm-muted gm-small">จบข้อนี้ก่อน ถึงจะเปลี่ยนชุดคำถามได้</p>}
        {nextMode && !isPlaying && (
          <div className="gm-row">
            <span>เปลี่ยนเป็น{nextMode === 'live' ? 'คำถามจริง' : 'คำถามซ้อม'}ทันทีเลยไหม</span>
            <Btn
              kind="primary"
              onClick={() => {
                game.setGameMode(nextMode);
                setNextMode(null);
              }}
            >
              เปลี่ยน
            </Btn>
            <Btn onClick={() => setNextMode(null)}>ไม่เปลี่ยน</Btn>
          </div>
        )}
        <div className="gm-between">
          <span>ลองเล่นโดยไม่มีมือถือ</span>
          <Btn onClick={rehearse}>ตอบแทนทุกแก๊งแบบสุ่ม</Btn>
        </div>
      </Section>

      <Section title="ข้ามไปที่อื่น">
        <div className="gm-row">
          <Btn confirm={isPlaying ? LEAVE : null} onClick={game.openMansionHall}>
            แผนที่
          </Btn>
          {ROOMS.map((room) => (
            <Btn key={room.stage} confirm={LEAVE} onClick={() => openRoom(room.stage)}>
              {room.name}
            </Btn>
          ))}
          <Btn
            confirm={LEAVE}
            onClick={() => {
              game.setGameStage('FINALE');
              game.updateRoundConfig({ finaleRevealStep: 0 });
            }}
          >
            ประกาศผล
          </Btn>
        </div>
        {inRoom && (
          <div className="gm-row">
            <Btn
              confirm="คำตอบของข้อนี้จะหาย กดอีกครั้ง"
              onClick={game.resetRoundSubmissions}
            >
              เริ่มข้อนี้ใหม่
            </Btn>
          </div>
        )}
        <TrapJumps />
      </Section>

      <Section title="จุดบันทึก">
        <div className="gm-row">
          <Btn onClick={() => game.saveCheckpoint()}>บันทึกตอนนี้</Btn>
        </div>
        {game.checkpoints.map((c) => (
          <div key={c.id} className="gm-between">
            <span>
              {c.label}{' '}
              <span className="gm-muted gm-small">
                {new Date(c.timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </span>
            <Btn
              confirm="เกมจะย้อนไปจุดนี้ทั้งหมด กดอีกครั้ง"
              onClick={() => game.restoreCheckpoint(c.id)}
            >
              กลับไปจุดนี้
            </Btn>
          </div>
        ))}
      </Section>

      <Section title="จอใหญ่">
        <div className="gm-between">
          <span>ขนาดภาพ</span>
          <Seg
            label="ขนาดภาพบนจอใหญ่"
            value={state.displayZoom ?? 'auto'}
            options={ZOOMS}
            onChange={game.setDisplayZoom}
          />
        </div>
        <div className="gm-between">
          <span>ชนิดจอ</span>
          <Seg
            label="ชนิดจอ"
            value={state.displayMode ?? 'projector'}
            options={
              [
                ['projector', 'โปรเจกเตอร์'],
                ['tv', 'ทีวี'],
              ] as const
            }
            onChange={game.setDisplayMode}
          />
        </div>
        <div className="gm-row">
          <Btn
            onClick={() => {
              game.forceSyncAllScreens();
              report(['ส่งข้อมูลให้ทุกจอใหม่แล้ว']);
            }}
          >
            ส่งข้อมูลให้ทุกจอใหม่
          </Btn>
        </div>
      </Section>

      <Section title="คำถามที่คิดสด">
        <Freestyle onOpened={onClose} />
      </Section>

      <Section title="ที่เก็บข้อมูลออนไลน์">
        <Cloud />
      </Section>

      <Section title="ระบบ">
        <div className="gm-row">
          <Btn onClick={onLock}>ล็อกหน้านี้ด้วย PIN</Btn>
          <Btn
            kind="danger"
            confirm="เงิน ชื่อแก๊ง และผลทั้งหมดจะหาย เหลือแค่สมาชิก กดอีกครั้ง"
            onClick={() => {
              game.resetAllGameData();
              onClose();
            }}
          >
            เริ่มเกมใหม่ทั้งหมด
          </Btn>
        </div>
      </Section>
    </Sheet>
  );
};

type FreestyleKind = 'DOORS' | 'CHOICE' | 'YEAR' | 'BUZZER';

/** A question made up on the spot, outside the four rooms' own questions. */
const Freestyle: React.FC<{ onOpened: () => void }> = ({ onOpened }) => {
  const { launchFreestyle, updateRoundConfig, state } = useGame();
  const [kind, setKind] = useState<FreestyleKind>('CHOICE');
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState('2018');
  const [reward, setReward] = useState('250');
  const [penalty, setPenalty] = useState('0');
  const target = Number(answer);
  const canOpen = text.trim() !== '' && (kind !== 'YEAR' || Number.isFinite(target));
  const open = () => {
    const questionText = text.trim();
    if (kind === 'DOORS') {
      launchFreestyle({ gameStage: 'POLL_MINE', inputMode: 'MODE_A_CHOICE', choiceCount: 8, durationSeconds: 45, questionText });
    } else if (kind === 'YEAR') {
      launchFreestyle({ gameStage: 'TIMEJINX', inputMode: 'MODE_B_YEAR', targetYear: target, durationSeconds: 30, questionText });
    } else if (kind === 'BUZZER') {
      launchFreestyle({ gameStage: 'QUIXORT', inputMode: 'MODE_C_BUZZER', durationSeconds: 15, questionText });
    } else {
      launchFreestyle({ gameStage: 'TRIVIA_MURDER', inputMode: 'MODE_A_CHOICE', choiceCount: 4, durationSeconds: 30, questionText });
    }
    updateRoundConfig({ rewardCoins: Number(reward) || 0, penaltyCoins: Number(penalty) || 0 });
    onOpened();
  };
  return (
    <>
      <Seg
        label="แบบคำถาม"
        value={kind}
        options={
          [
            ['CHOICE', '4 ตัวเลือก'],
            ['DOORS', '8 ประตู'],
            ['YEAR', 'ทายปี'],
            ['BUZZER', 'กดกระดิ่ง'],
          ] as const
        }
        onChange={setKind}
      />
      <Field label="คำถาม">
        <textarea className="gm-input" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <div className="gm-four">
        {kind === 'YEAR' && (
          <Field label="ปีที่ถูก">
            <input className="gm-input" type="number" value={answer} onChange={(e) => setAnswer(e.target.value)} />
          </Field>
        )}
        <Field label="ถูกได้กี่บาท">
          <input className="gm-input" type="number" value={reward} onChange={(e) => setReward(e.target.value)} />
        </Field>
        <Field label="ผิดเสียกี่บาท">
          <input className="gm-input" type="number" value={penalty} onChange={(e) => setPenalty(e.target.value)} />
        </Field>
      </div>
      <div className="gm-row">
        <Btn
          disabled={!canOpen}
          confirm={state.round.status === 'ACTIVE' ? LEAVE : null}
          onClick={open}
        >
          เปิดคำถามนี้
        </Btn>
      </div>
    </>
  );
};

const Cloud: React.FC = () => {
  const { supabaseConfig, saveSupabaseConfig, connectionMode } = useGame();
  const [url, setUrl] = useState(supabaseConfig.url);
  const [key, setKey] = useState(supabaseConfig.anonKey);
  const isOn = supabaseConfig.enabled;
  const presets = [
    ['Firebase (ใช้ประจำ)', FIREBASE_DEFAULT_PRESET],
    ['Supabase (ตัวสำรอง)', SUPABASE_ORIGINAL_PRESET],
  ] as const;
  const use = (config: typeof supabaseConfig) => {
    setUrl(config.url);
    setKey(config.anonKey);
    saveSupabaseConfig(config);
  };
  return (
    <>
      <p className="gm-muted gm-small">
        {connectionMode === 'BROWSER_SYNC'
          ? 'ตอนนี้ต่อกันได้แค่ในเครื่องนี้'
          : `ตอนนี้ต่อผ่าน ${isFirebaseDatabaseUrl(supabaseConfig.url) ? 'Firebase' : 'ที่เก็บข้อมูลที่ตั้งไว้'}`}
      </p>
      <div className="gm-row">
        {presets.map(([name, config]) => (
          <Btn
            key={name}
            on={isOn && supabaseConfig.url.trim() === config.url}
            confirm="ทุกจอจะย้ายไปที่นี่ กดอีกครั้ง"
            onClick={() => use(config)}
          >
            {name}
          </Btn>
        ))}
        <Btn
          confirm={isOn ? 'มือถือจะหลุดหมด กดอีกครั้งเพื่อปิด' : null}
          onClick={() => use({ url, anonKey: key, enabled: !isOn })}
        >
          {isOn ? 'ปิดการต่อออนไลน์' : 'เปิดการต่อออนไลน์'}
        </Btn>
      </div>
      <details>
        <summary>ใช้ที่อยู่อื่น</summary>
        <div className="gm-stack" style={{ marginTop: 10 }}>
          <Field label="Database URL">
            <input className="gm-input" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
          <Field label="API key (Firebase เว้นว่างได้)">
            <input className="gm-input" value={key} onChange={(e) => setKey(e.target.value)} />
          </Field>
          <Btn
            disabled={!url.trim()}
            confirm="ทุกจอจะย้ายไปที่นี่ กดอีกครั้ง"
            onClick={() => use({ url: url.trim(), anonKey: key.trim(), enabled: true })}
          >
            ใช้ที่อยู่นี้
          </Btn>
        </div>
      </details>
    </>
  );
};
