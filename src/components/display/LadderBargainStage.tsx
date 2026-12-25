import React, { useEffect } from 'react';
import type { LadderBargain, Team, TeamId } from '../../types/game';
import type { BargainShow } from '../../logic/gallowsShow';
import { getBegLimit, getDragged, hasDecided, isBegMet } from '../../logic/ladderBargain';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX } from '../../utils/sound';
import { useBeats } from '../../utils/useBeats';
import { MinigameHeader, Prisoner } from './gallowsArt';

const baht = (amount: number) => `${amount.toLocaleString()} ฿`;

/** Where everybody stands, in stage units. */
function getSpots({ kind, fallen, safe }: LadderBargain): Partial<Record<TeamId, number>> {
  const spread = (ids: TeamId[], from: number, to: number) =>
    ids.map((tid, i) => [tid, from + ((to - from) * (i + 0.5)) / ids.length] as const);
  if (kind === 'BRIBE') return Object.fromEntries([...spread(fallen, 30, 48), ...spread(safe, 54, 98)]);
  if (kind === 'BEG') return Object.fromEntries([...spread(fallen, 3, 69), ...spread(safe, 74, 98)]);
  return Object.fromEntries([[fallen[0], 13], ...spread(safe, 28, 72), [fallen[1], 87]]);
}

const HAND_Y = 27;
const LINK_GAP = 1.75;

/** A chain that flies out link by link from one gang and closes around another. */
const Chain: React.FC<{ from: number; to: number; isTight: boolean }> = ({ from, to, isTight }) => {
  const count = Math.max(3, Math.round(Math.abs(to - from) / LINK_GAP));
  const sag = isTight ? 1 : 5;
  const yAt = (t: number) => HAND_Y + 4 * sag * t * (1 - t);
  return (
    <g className={isTight ? 'is-tight' : ''}>
      {Array.from({ length: count + 1 }, (_, i) => {
        const t = i / count;
        const angle = (Math.atan2(4 * sag * (1 - 2 * t), to - from) * 180) / Math.PI;
        return (
          <g key={i} transform={`translate(${from + (to - from) * t} ${yAt(t)}) rotate(${angle})`}>
            <ellipse
              className="gl-link"
              rx={1.25}
              ry={i % 2 ? 0.28 : 0.72}
              style={{ animationDelay: `${(i * 420) / count}ms` }}
            />
          </g>
        );
      })}
      <ellipse className="gl-shackle" cx={to} cy={HAND_Y} rx={4.6} ry={1.3} style={{ animationDelay: '430ms' }} />
    </g>
  );
};

interface Props {
  bargain: LadderBargain;
  show: BargainShow | null;
  teams: Record<TeamId, Team>;
}

/**
 * What the gangs settle before the minigame. One that is offered money always takes it, as far as
 * this screen is concerned: the truth stays between Krampus and that gang.
 */
export const LadderBargainStage: React.FC<Props> = ({ bargain, show, teams }) => {
  const { kind, step, fallen, safe } = bargain;
  const isDone = step === 'DONE';
  const beats = show ? [...show.openMs, show.pullMs, show.resultMs] : [];
  const passed = useBeats(show?.key ?? null, beats);
  const opened = show?.openMs.length ?? 0;
  const isPressed = isDone && passed > 0;
  const isPulled = isDone && passed > opened;
  const isResult = isDone && passed >= beats.length;

  const spots = getSpots(bargain);
  const label = (tid: TeamId) => getDisplayTeamLabel(teams[tid]);
  const dragged = getDragged(bargain);
  const dragger = (tid: TeamId) => fallen.find((id) => bargain.drags?.[id] === tid);
  const chains: Array<{ from: TeamId; to: TeamId }> =
    kind === 'DRAG'
      ? safe.flatMap((to) => {
          const from = dragger(to);
          return from ? [{ from, to }] : [];
        })
      : isPulled && dragged.length > 0
        ? kind === 'BRIBE'
          ? safe.map((to) => ({ from: fallen[0], to }))
          : fallen.filter((tid) => !isBegMet(bargain, tid)).map((from) => ({ from, to: safe[0] }))
        : [];

  useEffect(() => {
    if (!show || passed === Infinity) return;
    if (kind === 'BRIBE') {
      if (passed === 0) soundFX.play('trick-heartbeat');
      else if (passed === 1) soundFX.play('bribe-taken');
    } else if (kind === 'BEG' && passed < opened) {
      // Even beats read out what was begged for, odd ones what was offered
      if (passed === 0) soundFX.play('riser');
      else if (passed % 2) soundFX.play('letter-open');
      else soundFX.play(isBegMet(bargain, fallen[passed / 2 - 1]) ? 'toy-good' : 'slam');
    } else if (kind === 'BEG' && passed === opened) {
      soundFX.play(isBegMet(bargain, fallen[fallen.length - 1]) ? 'toy-good' : 'slam');
    }
    if (passed === opened + 1 && dragged.length > 0) soundFX.play('friend-dragged');
    if (passed === beats.length) soundFX.play(dragged.length > 0 ? 'laugh' : 'win-gallows');
  }, [show?.key, passed]);

  const heading = {
    BRIBE: {
      title: 'ข้อเสนอของข้า',
      line: isPressed ? 'เงินซื้อได้ทุกอย่างจริง ๆ ด้วย~' : `${label(fallen[0])} จะขายเพื่อนมั้ยน้า~`,
    },
    DRAG: {
      title: 'ลากเพื่อนมาด้วยสิ~',
      line: 'แก๊งที่พลาด ต้องลากเพื่อนลงลานแก๊งละ 1 ห้ามซ้ำกัน',
    },
    BEG: {
      title: 'ช่วยด้วยเถอะน้า~',
      line: isDone
        ? 'ขอไปเท่าไหร่ ให้มาเท่าไหร่ เปิดดูกัน~'
        : step === 'GIVE'
          ? `${label(safe[0])} ต้องให้ถึงที่ขอทุกแก๊ง ไม่งั้นโดนลากลงลาน`
          : `แอบเขียนขอเงิน ${label(safe[0])} ได้ไม่เกินครึ่งที่มี สูงสุด 1,000 ฿`,
    },
  }[kind];

  const describe = (tid: TeamId): React.ReactNode => {
    const isFallen = fallen.includes(tid);
    if (!isFallen) {
      if (isResult) {
        return dragged.includes(tid) ? (
          <b className="is-steal is-open">โดนลาก!</b>
        ) : (
          <b className="is-split is-open">รอด!</b>
        );
      }
      if (kind === 'BEG' && step === 'GIVE') return <b>กำลังนับเงิน...</b>;
      if (dragger(tid)) return <b className="is-steal">โดนลาก!</b>;
      return <b className="is-trembling">{isDone ? 'ลุ้นอยู่...' : 'เสียว ๆ อยู่...'}</b>;
    }
    if (kind === 'BRIBE') {
      return isPressed ? null : <b className="is-trembling">{isDone ? '...' : 'กำลังตัดสินใจ...'}</b>;
    }
    if (kind === 'DRAG') {
      const target = bargain.drags?.[tid];
      if (!target) return <b className="is-trembling">กำลังเลือก...</b>;
      return target === 'NOBODY' ? (
        <b>ไม่เหลือใครให้ลาก</b>
      ) : (
        <b className="is-steal is-open">ลาก {label(target)}!</b>
      );
    }
    if (!isDone) {
      return step === 'CHOOSE' && !hasDecided(bargain, tid) ? (
        <>
          <b className="is-trembling">กำลังเขียน...</b>
          <span className="gl-ask">ขอได้ถึง {baht(getBegLimit(teams[tid].coins))}</span>
        </>
      ) : (
        <b>ส่งแล้ว</b>
      );
    }
    const at = fallen.indexOf(tid) * 2;
    if (passed <= at) return <b className="is-trembling">ลุ้นอยู่...</b>;
    const isMet = isBegMet(bargain, tid);
    return (
      <>
        <b className="is-open">ขอ {baht(bargain.asks?.[tid] ?? 0)}</b>
        {passed > at + 1 && (
          <span className={`gl-result ${isMet ? 'is-good' : 'is-bad'}`}>
            ให้ {baht(bargain.gifts?.[tid] ?? 0)}
            {isMet ? '' : ' ไม่พอ!'}
          </span>
        )}
      </>
    );
  };

  const ending = !isResult
    ? null
    : kind === 'BRIBE'
      ? `${label(fallen[0])} รับ ${baht(bargain.offer ?? 0)} แล้วลากทุกคนมาด้วย!`
      : kind === 'DRAG'
        ? 'ลงลานไปด้วยกันให้หมดนี่แหละ~'
        : dragged.length > 0
          ? `ให้ไม่พอ! ${label(safe[0])} โดนลากลงลานด้วย ใครขอเกินที่เขาให้ อดเงินนะ~`
          : `${label(safe[0])} จ่ายครบทุกแก๊ง รอดไปได้~`;

  return (
    <>
      <MinigameHeader title={heading.title} line={heading.line} />
      {kind === 'BRIBE' && (
        <div className="gl-tempter">
          <img src={KRAMPUS_SPRITES.gold} alt="" />
          {!isPressed && (
            <p className="gl-notice">
              เอาไปเลย <strong>{baht(bargain.offer ?? 0)}</strong> แลกกับลากทุกคนลงมา
            </p>
          )}
        </div>
      )}
      {kind === 'BRIBE' && isDone && !isPulled && (
        <div aria-hidden="true" className="gl-spot" style={{ '--x': spots[fallen[0]] } as React.CSSProperties} />
      )}
      {[...fallen, ...safe].map((tid) => {
        const isCaught = fallen.includes(tid) || (isResult && dragged.includes(tid));
        const from = chains.find((chain) => chain.to === tid)?.from;
        const isYanked = isPulled && from !== undefined;
        return (
          <div
            key={tid}
            className={`gl-actor ${isYanked ? 'is-yanked' : ''} ${
              kind === 'BRIBE' && fallen[0] === tid && isDone ? 'is-lit' : ''
            }`}
            style={
              {
                '--x': spots[tid],
                '--pull': from ? Math.sign((spots[from] ?? 0) - (spots[tid] ?? 0)) : 0,
              } as React.CSSProperties
            }
          >
            {kind === 'BEG' && fallen.includes(tid) && hasDecided({ ...bargain, step: 'CHOOSE' }, tid) && (
              <Letter isOpen={isDone && passed > fallen.indexOf(tid) * 2} />
            )}
            <Prisoner
              teamId={tid}
              team={teams[tid]}
              look={isCaught && kind !== 'BRIBE' ? 'caught' : isResult ? (isCaught ? 'caught' : 'safe') : 'plain'}
            >
              {describe(tid)}
            </Prisoner>
          </div>
        );
      })}
      <svg aria-hidden="true" className="gl-chains" viewBox="0 0 100 56.25">
        {chains.map(({ from, to }) => (
          <Chain key={`${from}-${to}`} from={spots[from] ?? 0} to={spots[to] ?? 0} isTight={isPulled} />
        ))}
      </svg>
      {kind === 'BRIBE' && isPressed && (
        <>
          <div className="gl-taken" style={{ '--x': spots[fallen[0]] } as React.CSSProperties}>
            รับเงิน!
          </div>
          <span aria-hidden="true" className="gl-gold">
            {Array.from({ length: 26 }, (_, i) => (
              <i key={i} style={{ '--n': i % 7, animationDelay: `${i * 45}ms` } as React.CSSProperties} />
            ))}
          </span>
        </>
      )}
      {ending && <p className={`gl-ending ${dragged.length > 0 ? '' : 'is-good'}`}>{ending}</p>}
    </>
  );
};

/** What a gang begged for, sealed until Krampus reads it out. */
const Letter: React.FC<{ isOpen: boolean }> = ({ isOpen }) => (
  <svg aria-hidden="true" className={`gl-letter ${isOpen ? 'is-open' : ''}`} viewBox="0 0 60 44">
    {isOpen && <path d="M9 4h42v26H9z" fill="#fff8e6" stroke="#4a3520" strokeWidth="1.6" />}
    {isOpen && <path d="M16 11h28M16 16h22" stroke="#a08a68" strokeWidth="2" strokeLinecap="round" />}
    <path d="M3 14l27 17 27-17v27H3z" fill="#e3d1a6" stroke="#4a3520" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M3 41l21-16M57 41L36 25" stroke="#4a3520" strokeWidth="1.4" />
    {!isOpen && (
      <>
        <path d="M3 14h54L30 33z" fill="#f0e0b8" stroke="#4a3520" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="30" cy="29" r="6" fill="#a3141f" stroke="#4d0509" strokeWidth="1.5" />
        <path d="M27 26l6 6M33 26l-6 6" stroke="#ffd9a8" strokeWidth="1.6" strokeLinecap="round" />
      </>
    )}
  </svg>
);
