import React from 'react';
import type { ChronoGachaEffectId } from '../types/game';
import type { TrickBeat, TrickFrame } from '../logic/spinMotion';
import { PUMP_STROKES } from '../logic/spinMotion';
import { CHRONO_WHEEL_WEDGES } from '../logic/chronoLogic';
import { getKrampusSprite, type KrampusPose } from '../utils/krampusSprites';
import '../styles/wheelTrick.css';

const INK = '#15110f';

/** Title cards between the shots, as in a silent film. */
const LINES: Partial<Record<TrickBeat, string>> = {
  stop1: 'หยุดแล้ว!',
  kick1: 'ล้อเล่น~',
  stop2: 'คราวนี้หยุดจริง!',
  kick2: 'เชื่อด้วยเหรอ~',
  stop3: 'พอแล้ว ข้าเหนื่อย',
  kick3: 'หายเหนื่อยแล้ว~',
  aim: 'ช่องนี้ไม่สวยเลย',
  punch: 'เปรี้ยง!',
  throw: 'กล้วยหมดพอดี~',
  splat: 'อุ๊ย มือลื่น',
  crash: 'ใครทิ้งไว้เนี่ย~',
  zoom: 'อีกนิดเดียวเองนะ',
  blow1: 'ฟู่~',
  blow2: 'ฟู่~~',
  breath: 'ขอสูดลมแป๊บ',
  blow3: 'ฟู่ววววว!',
  busted: 'ใบนี้ข้าวาดเอง~',
  bribe: 'มานี่มา ข้ามีทอง~',
  paid: 'ซื้อง่ายจังนะเข็มนี้~',
  pant: 'แฮ่ก... แฮ่ก...',
  spotted: 'จะหนีไปไหน~',
  chase: 'กลับมานะ!',
  caught: 'จับได้แล้ว~',
  full: 'พอดีเป๊ะ~',
};
const POINTER_LINES: Partial<Record<ChronoGachaEffectId, string>> = {
  ARROW_TROLL: 'เข็มตื่นแล้ว',
  ARROW_CHASE: 'เข็มไม่อยากทำงานแล้ว',
  WEDGE_EXPAND: 'ช่องเล็กไป เดี๋ยวข้าสูบลมให้~',
};

interface Actor {
  pose: KrampusPose;
  /** Which side of the wheel he leans out from. */
  spot: 'left' | 'right' | 'low';
  move: string;
}

const getActor = (effect: ChronoGachaEffectId, beat: TrickBeat): Actor | null => {
  switch (effect) {
    case 'FALSE_STOP_BOUNCE':
      return beat.startsWith('kick')
        ? { pose: 'chase', spot: 'left', move: 'kick' }
        : { pose: beat === 'stop3' ? 'lantern' : 'gift', spot: 'left', move: 'peek' };
    case 'BOUNCE':
      return { pose: beat === 'aim' ? 'hourglass' : 'dice', spot: 'left', move: beat === 'aim' ? 'peek' : 'hop' };
    case 'SLIDE':
      return beat === 'slip'
        ? { pose: 'dice', spot: 'left', move: 'tumble' }
        : { pose: beat === 'crash' ? 'lantern' : 'cinema', spot: 'left', move: 'peek' };
    case 'FAKE_OUT':
      return beat === 'busted' || beat === 'fix' ? { pose: 'gift', spot: 'left', move: 'hop' } : null;
    case 'ARROW_TROLL':
      return beat === 'wake' ? null : { pose: 'gold', spot: 'right', move: beat === 'paid' ? 'hop' : 'lure' };
    case 'WEDGE_EXPAND':
      return { pose: 'gavel', spot: 'left', move: beat === 'pump' ? 'pump' : 'peek' };
    default:
      return null;
  }
};

/** A boxing glove on a spring, from the right-hand side of the screen. */
const Glove: React.FC = () => (
  <svg viewBox="0 0 420 200" className="wt-glove">
    <path
      d="M180 100 L200 66 214 134 232 66 246 134 264 66 278 134 296 66 310 134 328 66 342 134 360 100 H420"
      fill="none"
      stroke={INK}
      strokeWidth="17"
      strokeLinejoin="round"
    />
    <path
      d="M180 100 L200 66 214 134 232 66 246 134 264 66 278 134 296 66 310 134 328 66 342 134 360 100 H420"
      fill="none"
      stroke="#b9b2a2"
      strokeWidth="8"
      strokeLinejoin="round"
    />
    <path d="M142 46h38c8 0 12 5 12 12v84c0 7-4 12-12 12h-38z" fill="#e9dfc9" stroke={INK} strokeWidth="7" />
    <path
      d="M146 40C104 14 40 22 18 62c-20 38-8 84 26 98 34 13 72 6 102-6z"
      fill="#c8202c"
      stroke={INK}
      strokeWidth="7"
      strokeLinejoin="round"
    />
    <path d="M20 78c22-14 52-12 66 4 12 14 6 32-12 34-20 2-40-2-58-8" fill="#a5121e" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    <path d="M52 40c18-10 42-12 62-6" fill="none" stroke="#f08a80" strokeWidth="9" strokeLinecap="round" />
    <path d="M160 58v84M174 58v84" stroke="#b7a47d" strokeWidth="4" />
  </svg>
);

const Peel: React.FC = () => (
  <svg viewBox="0 0 160 110" className="wt-peel">
    <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
      <path d="M76 26C50 34 22 58 8 92c22 8 48-6 66-34z" fill="#e8b64c" />
      <path d="M84 26c28 8 56 32 68 66-22 8-48-6-66-34z" fill="#e8b64c" />
      <path d="M68 28c-10 24-10 52 8 76 20-20 24-52 18-76z" fill="#f6cf5e" />
      <path d="M70 32c-2-10 0-20 4-28l14 2c0 10 0 18 4 26-6 6-16 6-22 0z" fill="#f6cf5e" />
    </g>
    <path d="M74 5l13 2-1 8-13-1z" fill="#4a3018" />
    <path d="M80 46c-4 14-4 28-2 40" fill="none" stroke="#fff0b8" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

const Pump: React.FC = () => (
  <svg viewBox="0 0 200 260" className="wt-pump">
    <path d="M118 214c60 10 74-30 60-70S150 60 190 30" fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
    <path d="M118 214c60 10 74-30 60-70S150 60 190 30" fill="none" stroke="#7a4a2c" strokeWidth="9" strokeLinecap="round" />
    <g className="wt-plunger">
      <path d="M80 24v110" stroke={INK} strokeWidth="20" />
      <path d="M80 24v110" stroke="#b9b2a2" strokeWidth="8" />
      <rect x="28" y="8" width="104" height="26" rx="13" fill="#c8202c" stroke={INK} strokeWidth="7" />
    </g>
    <path d="M52 104h56v122H52z" fill="#e8b64c" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
    <path d="M66 116v98" stroke="#fff0b8" strokeWidth="8" strokeLinecap="round" />
    <path d="M22 226h116v22H22z" fill="#8d8576" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
  </svg>
);

const spread = (count: number, make: (i: number) => React.CSSProperties) =>
  Array.from({ length: count }, (_, i) => <i key={i} style={make(i)} />);
const vars = (values: Record<string, string>) => values as React.CSSProperties;

const Burst: React.FC<{ kind: 'stars' | 'coins' | 'confetti' | 'dust'; count: number }> = ({ kind, count }) => (
  <div className={`wt-burst is-${kind}`}>
    {spread(count, (i) => {
      const angle = i * 2.4;
      const reach = 18 + ((i * 37) % 30);
      return vars({
        '--x': `${(Math.cos(angle) * reach).toFixed(1)}cqw`,
        '--y': `${(Math.sin(angle) * reach).toFixed(1)}cqw`,
        '--r': `${(i * 97) % 360}deg`,
        '--n': String(i % 4),
      });
    })}
  </div>
);

/** A gala for a prize nobody has won. */
const FakePrize: React.FC<{ wedgeIndex: number; beat: TrickBeat }> = ({ wedgeIndex, beat }) => {
  const wedge = CHRONO_WHEEL_WEDGES[wedgeIndex];
  return (
    <div className={`wt-prize is-${beat}`}>
      <div className="cd-card">
        <p className="cd-title">ยินดีด้วย!</p>
        <strong>{wedge.name.replace(/\s*\(.*?\)/g, '')}</strong>
        <span>
          กับดัก {wedge.traps} ลูก กับโล่ {wedge.shields} ใบ
        </span>
        <em>ของปลอม</em>
      </div>
    </div>
  );
};

interface Props {
  effect: ChronoGachaEffectId;
  frame: TrickFrame;
  spinMs: number;
  targetWedgeIndex: number;
  /** Krampus leans out from behind the wheel; everything else happens in front of it. */
  layer: 'behind' | 'front';
}

/** The slapstick around the 2.2 wheel. Sized by the wheel: 1cqw is a hundredth of its width. */
export const WheelTrick: React.FC<Props> = ({ effect, frame, spinMs, targetWedgeIndex, layer }) => {
  const { beat, length } = frame;
  const beatMs = Math.round(length * spinMs);
  const style = vars({ '--beat': `${beatMs}ms`, '--stroke': `${Math.round(beatMs / PUMP_STROKES)}ms` });

  if (layer === 'behind') {
    const actor = getActor(effect, beat);
    return (
      <div aria-hidden="true" className="wt" style={style}>
        {actor && (
          <div key={actor.move === 'kick' ? beat : actor.move} className={`wt-actor is-${actor.spot} is-${actor.move}`}>
            <img src={getKrampusSprite(actor.pose)} alt="" />
          </div>
        )}
        {effect === 'WEDGE_EXPAND' && (
          <div className={`wt-pump-spot is-${beat}`}>
            <Pump />
          </div>
        )}
      </div>
    );
  }

  const line = beat === 'wake' ? POINTER_LINES[effect] : LINES[beat];
  return (
    <div aria-hidden="true" className={`wt is-front is-${beat}`} style={style}>
      {effect === 'TEASE' && (
        <>
          <div className="wt-iris" />
          <div className={`wt-blower is-${beat}`}>
            <img src={getKrampusSprite('lantern')} alt="" />
          </div>
          {beat.startsWith('blow') && (
            <div key={beat} className="wt-puffs">
              {spread(beat === 'blow3' ? 9 : 4, (i) => vars({ '--i': String(i), '--dy': `${((i * 5) % 7) - 3}cqw` }))}
            </div>
          )}
        </>
      )}
      {effect === 'BOUNCE' && (
        <div className={`wt-glove-spot is-${beat}`}>
          <Glove />
        </div>
      )}
      {effect === 'SLIDE' && (
        <div className={`wt-peel-spot is-${beat}`}>
          <Peel />
        </div>
      )}
      {effect === 'FAKE_OUT' && beat !== 'fix' && (
        <FakePrize wedgeIndex={(targetWedgeIndex + 1) % CHRONO_WHEEL_WEDGES.length} beat={beat} />
      )}
      {beat === 'tada' && <Burst kind="confetti" count={42} />}
      {beat === 'paid' && <Burst kind="coins" count={18} />}
      {(beat === 'punch' || beat === 'crash' || beat === 'caught' || beat === 'full') && (
        <Burst kind="stars" count={14} />
      )}
      {beat.startsWith('kick') && <Burst key={beat} kind="dust" count={8} />}
      {line && (
        <p key={line} className="wt-line cd-title">
          {line}
        </p>
      )}
    </div>
  );
};

/** The pointer once it has woken up: eyes, and legs to run away on. Drawn in the wheel's 400x400 space. */
export const PointerFace: React.FC<{ beat: TrickBeat }> = ({ beat }) => (
  <g className={`wt-face is-${beat}`} stroke={INK} strokeLinecap="round" strokeLinejoin="round">
    <g className="wt-legs" fill="none" strokeWidth="4">
      <path d="M188 14C182 22 178 26 176 34h-8" />
      <path d="M212 14c6 8 10 12 12 20h8" />
    </g>
    <circle cx="191" cy="0" r="8.5" fill="#fff" strokeWidth="2.4" />
    <circle cx="209" cy="0" r="8.5" fill="#fff" strokeWidth="2.4" />
    <g className="wt-pupils" fill={INK} stroke="none">
      <circle cx="191" cy="0" r="3.9" />
      <circle cx="209" cy="0" r="3.9" />
    </g>
    <path className="wt-mouth" d="M195 14c3 4 7 4 10 0" fill="none" strokeWidth="2.6" />
  </g>
);

/** Krampus on the pointer's heels, running along the rim. Drawn in the pointer's own layer. */
export const PointerHunter: React.FC<{ beat: TrickBeat }> = ({ beat }) =>
  beat === 'spotted' || beat === 'chase' || beat === 'caught' ? (
    <g transform={`rotate(${beat === 'caught' ? -25 : -36} 200 200)`}>
      <g className={`wt-hunter is-${beat}`}>
        <image href={getKrampusSprite('chase')} x="118" y="-160" width="164" height="164" />
      </g>
    </g>
  ) : null;
