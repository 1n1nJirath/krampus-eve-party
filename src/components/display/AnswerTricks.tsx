import React, { useEffect } from 'react';
import type { AnswerShow, AnswerTrick } from '../../logic/gallowsShow';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX, type SfxName } from '../../utils/sound';
import '../../styles/answerTricks.css';

type Css = React.CSSProperties & Record<`--${string}`, string | number>;

const SOUNDS: Record<AnswerTrick, { windUp: SfxName; hit: SfxName }> = {
  blow: { windUp: 'trick-inhale', hit: 'choice-scatter' },
  chains: { windUp: 'chains', hit: 'chain-yank' },
  axe: { windUp: 'axe-air', hit: 'axe-swing' },
  fire: { windUp: 'trick-inhale', hit: 'fire-burst' },
  mallet: { windUp: 'trick-wind-up', hit: 'mallet-smash' },
};

/** Krampus does it himself, next to the choice, or leaves it to his tools and enjoys the show. */
const KRAMPUS: Record<AnswerTrick, { src: string; isWatching: boolean }> = {
  blow: { src: KRAMPUS_SPRITES.lantern, isWatching: false },
  chains: { src: KRAMPUS_SPRITES.key, isWatching: true },
  axe: { src: KRAMPUS_SPRITES.cinema, isWatching: true },
  fire: { src: KRAMPUS_SPRITES.chase, isWatching: false },
  mallet: { src: KRAMPUS_SPRITES.gavel, isWatching: true },
};

/** Where the show stands: which choices are gone, and which one Krampus is after. */
export interface AnswerMoment {
  gone: string[];
  target: { key: string; turn: number; isHit: boolean; isFeint: boolean } | null;
  isRightShown: boolean;
}

/** Every moment of the show, for `useBeats`. */
export const getAnswerBeats = (show: AnswerShow): number[] => [
  ...show.turns.flatMap((turn) => [turn.atMs, turn.hitMs]),
  show.rightMs,
  show.resultMs,
];

export function getAnswerMoment(show: AnswerShow, passed: number): AnswerMoment {
  const isRightShown = passed > show.turns.length * 2;
  const turn = Math.ceil(passed / 2) - 1;
  const current = isRightShown ? undefined : show.turns[turn];
  return {
    gone: show.turns.filter((t, i) => !t.isFeint && passed >= i * 2 + 2).map((t) => t.key),
    target: current
      ? { key: current.key, turn, isHit: passed >= turn * 2 + 2, isFeint: current.isFeint }
      : null,
    isRightShown,
  };
}

export function useAnswerSounds(show: AnswerShow | null, passed: number, hasSurvivor: boolean) {
  useEffect(() => {
    if (!show || passed === 0 || passed === Infinity) return;
    const strikes = show.turns.length * 2;
    if (passed <= strikes) {
      const { windUp, hit } = SOUNDS[show.trick];
      const isFeint = show.turns[Math.ceil(passed / 2) - 1].isFeint;
      if (passed % 2 === 1) soundFX.play(windUp);
      else soundFX.play(isFeint ? 'mallet-feint' : hit);
    } else if (passed === strikes + 1) soundFX.play('choice-right');
    else soundFX.play(hasSurvivor ? 'win-gallows' : 'lose-gallows');
  }, [show?.key, passed]);
}

/** Always the same mess for the same piece. */
const scatter = (i: number, salt: number) => ((Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1 + 1) % 1;

const COLS = 7;
const ROWS = 2;

/** The board in pieces, each showing its own part of the text. */
const Pieces: React.FC<{ trick: AnswerTrick; isFromRight: boolean; children: React.ReactNode }> = ({
  trick,
  isFromRight,
  children,
}) => {
  const dir = isFromRight ? -1 : 1;
  if (trick === 'axe') {
    return (
      <>
        <div className="as-piece is-left">{children}</div>
        <div className="as-piece is-right-half">{children}</div>
      </>
    );
  }
  if (trick === 'chains' || trick === 'fire') return <div className="as-piece">{children}</div>;
  return (
    <>
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const fromKrampus = isFromRight ? COLS - 1 - col : col;
        const outward = (col - (COLS - 1) / 2) / COLS;
        const style: Css = {
          clipPath: `inset(${row * 50}% ${100 - ((col + 1) / COLS) * 100}% ${50 - row * 50}% ${(col / COLS) * 100}%)`,
          transformOrigin: `${((col + 0.5) / COLS) * 100}% ${row * 50 + 25}%`,
          '--dx': trick === 'blow' ? dir * (55 + scatter(i, 1) * 45) : outward * 46 + (scatter(i, 1) - 0.5) * 10,
          '--dy': trick === 'blow' ? (scatter(i, 2) - 0.55) * 44 : -(5 + scatter(i, 2) * 13),
          '--turn': `${(scatter(i, 3) - 0.5) * (trick === 'blow' ? 1300 : 700)}deg`,
          animationDelay: trick === 'blow' ? `${fromKrampus * 65}ms` : '0ms',
        };
        return (
          <div key={i} className="as-piece" style={style}>
            {children}
          </div>
        );
      })}
    </>
  );
};

const Chain: React.FC = () => (
  <svg viewBox="0 0 24 440" className="as-chain">
    {Array.from({ length: 20 }, (_, i) =>
      i % 2 ? (
        <rect key={i} x="10" y={i * 20 - 4} width="4" height="26" rx="2" fill="#8f979b" stroke="#17191a" strokeWidth="2" />
      ) : (
        <rect key={i} x="5" y={i * 20 - 4} width="14" height="27" rx="7" fill="none" stroke="#17191a" strokeWidth="8" />
      )
    )}
    {Array.from({ length: 10 }, (_, i) => (
      <rect key={i} x="5" y={i * 40 - 4} width="14" height="27" rx="7" fill="none" stroke="#aeb6ba" strokeWidth="4" />
    ))}
    <path d="M12 396v14c0 6-9 6-9 0 0 18 20 22 20 4" fill="none" stroke="#17191a" strokeWidth="10" strokeLinecap="round" />
    <path d="M12 396v14c0 6-9 6-9 0 0 18 20 22 20 4" fill="none" stroke="#c3cacd" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

const FLAME = 'M20 60C4 56-2 40 6 26c2 6 6 7 7 4C10 18 18 10 20 0c4 12 14 16 15 30 2-2 3-5 3-8 8 16 2 34-18 38z';

/** What Krampus uses. Drawn inside the choice, so it always lands on it. */
const Tool: React.FC<{ trick: AnswerTrick; isHit: boolean; isFeint: boolean }> = ({
  trick,
  isHit,
  isFeint,
}) => {
  switch (trick) {
    case 'blow':
      return isHit ? (
        <svg viewBox="0 0 470 120" className="as-wind" preserveAspectRatio="none">
          {[
            'M0 60C90 30 190 80 290 50s120-10 180-30',
            'M0 66C110 90 180 50 300 78s110 20 170 10',
            'M0 56C80 10 200 26 270 20c50-4 60 30 30 34s-34-22-10-26',
            'M0 72C90 112 190 96 260 104c56 6 70-26 40-30s-32 18-8 22',
          ].map((d, i) => (
            <path key={d} d={d} pathLength="1" style={{ animationDelay: `${i * 70}ms` }} />
          ))}
        </svg>
      ) : null;
    case 'chains':
      return (
        <div className={`as-chains ${isHit ? 'is-up' : ''}`}>
          <Chain />
          <Chain />
        </div>
      );
    case 'axe':
      return (
        <svg viewBox="0 0 200 420" className="as-axe">
          <path d="M94 0h12v350H94z" fill="#6d4526" stroke="#170c06" strokeWidth="5" />
          <path d="M97 0h3v350h-3z" fill="#a8764a" />
          <path d="M100 318c30 0 62-12 84-30 14 38 14 84 0 124-22-18-54-32-84-32s-62 14-84 32c-14-40-14-86 0-124 22 18 54 30 84 30z" fill="#a9b1b4" stroke="#14171a" strokeWidth="6" strokeLinejoin="round" />
          <path d="M184 288c14 38 14 84 0 124-6-5-10-9-16-13 10-32 10-66 0-98 6-4 10-8 16-13zM16 288c-14 38-14 84 0 124 6-5 10-9 16-13-10-32-10-66 0-98-6-4-10-8-16-13z" fill="#eef3f3" />
          <path d="M172 330c4 20 4 40 0 58M150 402c4 8 2 14-2 18" stroke="#a3141f" strokeWidth="6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'fire':
      return isHit ? (
        <div className="as-flames">
          {Array.from({ length: 11 }, (_, i) => (
            <svg
              key={i}
              viewBox="-4 -4 48 68"
              style={{ left: `${i * 9 - 1}%`, animationDelay: `${i * 105}ms` }}
            >
              <path d={FLAME} fill="#e8481c" stroke="#7a1408" strokeWidth="2" />
              <path d={FLAME} fill="#ffb52e" transform="translate(7 22) scale(.64)" />
              <path d={FLAME} fill="#fff0b0" transform="translate(12 40) scale(.4 .34)" />
            </svg>
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ left: `${scatter(i, 5) * 96}%`, animationDelay: `${i * 100}ms` }} />
          ))}
        </div>
      ) : null;
    case 'mallet':
      return (
        <svg viewBox="0 0 300 220" className={`as-mallet ${isFeint ? 'is-feint' : ''} ${isHit ? 'is-down' : ''}`}>
          <path d="M96 128l196-12v20l-196 4z" fill="#8a5a30" stroke="#1b0e06" strokeWidth="6" strokeLinejoin="round" />
          <path d="M22 28h88v164H22z" fill="#6e3c1e" stroke="#1b0e06" strokeWidth="7" strokeLinejoin="round" />
          <path d="M34 40h14v140H34z" fill="#a5663a" />
          <path d="M14 22h104v26H14zM14 172h104v26H14z" fill="#d9a63a" stroke="#1b0e06" strokeWidth="6" strokeLinejoin="round" />
          <circle cx="66" cy="110" r="20" fill="#d9a63a" stroke="#1b0e06" strokeWidth="5" />
          <path d="M58 104h16v10l-3 8H61l-3-8z" fill="#1b0e06" />
        </svg>
      );
  }
};

/** One choice, whatever happens to it. */
export const Choice: React.FC<{
  choiceKey: string;
  label: string;
  isInRightColumn: boolean;
  /** The answer is out, and this is it. Only needed when no show tells. */
  isRightWithoutShow: boolean;
  show: AnswerShow | null;
  moment: AnswerMoment | null;
}> = ({ choiceKey, label, isInRightColumn, isRightWithoutShow, show, moment }) => {
  const face = (
    <>
      <b>{choiceKey}</b>
      <span>{label}</span>
    </>
  );
  if (!show || !moment) return <li className={isRightWithoutShow ? 'is-right' : ''}>{face}</li>;

  const target = moment.target?.key === choiceKey ? moment.target : null;
  const isGone = moment.gone.includes(choiceKey);
  const isRight = !show.turns.some((t) => t.key === choiceKey && !t.isFeint);
  const { src, isWatching } = KRAMPUS[show.trick];
  const className = [
    `as-${show.trick}`,
    isInRightColumn ? 'is-mirrored' : '',
    isGone ? 'is-gone' : '',
    target ? 'is-target' : '',
    target && !target.isHit ? 'is-threatened' : '',
    isRight && moment.isRightShown ? 'is-right' : '',
  ].join(' ');
  return (
    <li className={className} aria-hidden={isGone || undefined}>
      {face}
      {isGone && target && (
        <Pieces trick={show.trick} isFromRight={isInRightColumn}>
          {face}
        </Pieces>
      )}
      {target && (
        <div key={target.turn} className="as-actor" aria-hidden="true">
          <Tool trick={show.trick} isHit={target.isHit} isFeint={target.isFeint} />
          {!isWatching && <img className={target.isHit ? 'is-blowing' : ''} src={src} alt="" />}
        </div>
      )}
    </li>
  );
};

/** Krampus next to the question while his tools do the work. */
export const AnswerSpectator: React.FC<{ show: AnswerShow; moment: AnswerMoment }> = ({ show, moment }) => {
  const { src, isWatching } = KRAMPUS[show.trick];
  if (!isWatching) return null;
  return (
    <img
      key={moment.gone.length}
      className={`as-spectator ${moment.gone.length > 0 ? 'is-amused' : ''}`}
      src={src}
      alt=""
    />
  );
};
