import React, { useEffect, useState } from 'react';
import { ArrowRight, Pause, Play, Undo2 } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import {
  canCutRoundTimer,
  canExtendRoundTimer,
  CUT_SECONDS,
  MAX_EXTEND_SECONDS,
  parseExtendSeconds,
} from '../../logic/adminFlowLogic';
import {
  EXTRA_TIME_PRICE,
  EXTRA_TIME_SECONDS,
  getExtraTimeBlock,
  getExtraTimePrice,
  getExtraTimeRunningTeam,
  getExtraTimeWindowMs,
} from '../../logic/extraTime';
import { computeSecondsLeft } from '../../logic/syncLogic';
import { CountdownTimer } from '../CountdownTimer';
import { Btn } from './kit';
import { NextStep } from './useNextStep';
import { useNow } from './useNow';

const CONFIRM_MS = 4000;
/** A double click on "next" must not run two steps */
const NEXT_GAP_MS = 600;

/** The clock and the one big button. Always at the bottom, always in the same place. */
export const Deck: React.FC<{ step: NextStep }> = ({ step }) => {
  const game = useGame();
  const { state } = game;
  const { round, teams } = state;
  const isRunning = round.status === 'ACTIVE' && round.isTimerRunning !== false;
  const isPaused = round.status === 'ACTIVE' && round.isTimerRunning === false;
  const now = useNow(isRunning || Boolean(round.extraTime?.openedAt && round.status === 'LOCKED'));
  const [seconds, setSeconds] = useState('15');

  const left =
    isRunning && typeof round.timerEndAt === 'number'
      ? computeSecondsLeft(round.timerEndAt, now)
      : typeof round.timerRemainingMs === 'number'
      ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
      : round.durationSeconds || 0;
  const canExtend = canExtendRoundTimer(round, now);
  const extend = parseExtendSeconds(seconds);

  const buyer = getExtraTimeRunningTeam(round);
  const windowMs = getExtraTimeWindowMs(round, now);
  const buyers = windowMs > 0 ? TEAM_ORDER.filter((tid) => !getExtraTimeBlock(state, tid, now)) : [];
  const warning = buyer
    ? `แก๊ง ${teams[buyer].number} ซื้อเวลาไว้และยังตอบอยู่ กดอีกครั้งเพื่อข้าม`
    : buyers.length
    ? 'ยังมีแก๊งที่ซื้อเวลาได้ กดอีกครั้งเพื่อข้าม'
    : step.warning;

  return (
    <footer className="gm-deck">
      {/* Only this hidden clock closes answering when the time is up */}
      <div hidden>
        <CountdownTimer autoLockOnZero />
      </div>
      <div
        className="gm-clock"
        aria-label={`เวลาเหลือ ${left} วินาที`}
        data-late={(isRunning && left <= 10) || undefined}
        data-paused={isPaused || undefined}
        data-idle={round.status !== 'ACTIVE' || undefined}
      >
        {left}
      </div>
      <div className="gm-stack" style={{ gap: 8 }}>
        <div className="gm-row">
          {isPaused ? (
            <Btn onClick={game.resumeActiveTimer}>
              <Play size={16} /> เดินต่อ
            </Btn>
          ) : (
            <Btn disabled={!isRunning} onClick={game.pauseActiveTimer}>
              <Pause size={16} /> หยุดเวลา
            </Btn>
          )}
          <form
            className="gm-row"
            style={{ flexWrap: 'nowrap', gap: 4 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (canExtend && extend !== null) game.extendActiveTimer(extend);
            }}
          >
            <button type="submit" className="gm-btn" disabled={!canExtend || extend === null}>
              เพิ่มเวลา
            </button>
            <input
              className="gm-input"
              style={{ width: 58, minHeight: 40, textAlign: 'center' }}
              inputMode="numeric"
              maxLength={3}
              aria-label={`จำนวนวินาทีที่จะเพิ่ม ไม่เกิน ${MAX_EXTEND_SECONDS}`}
              value={seconds}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setSeconds(e.target.value.replace(/\D/g, ''))}
            />
          </form>
          <Btn
            disabled={!canCutRoundTimer(round, now)}
            onClick={() => game.cutActiveTimer(CUT_SECONDS)}
          >
            ลด {CUT_SECONDS} วินาที
          </Btn>
          <Btn
            disabled={round.status !== 'ACTIVE'}
            confirm="กดอีกครั้งเพื่อหมดเวลา"
            onClick={game.expireActiveTimerNow}
          >
            หมดเวลาเลย
          </Btn>
          <Btn kind="plain" disabled={game.undoCount === 0} onClick={game.undoHostTransition}>
            <Undo2 size={17} /> ย้อน 1 ขั้น
          </Btn>
        </div>
        {(buyer || windowMs > 0) && (
          <div className="gm-row gm-small">
            {buyer ? (
              <span className="gm-warn">
                แก๊ง {teams[buyer].number} ซื้อเวลา
                {round.extraTime?.isFree ? 'ฟรีด้วยเอลฟ์' : ` ${EXTRA_TIME_PRICE} ฿`} ตอบได้แก๊งเดียว
              </span>
            ) : (
              <>
                <span className="gm-warn">
                  ซื้อเวลา {EXTRA_TIME_SECONDS} วินาทีได้อีก {Math.ceil(windowMs / 1000)} วินาที
                </span>
                {buyers.map((tid) => (
                  <Btn key={tid} onClick={() => game.buyExtraTime(tid)}>
                    ซื้อแทนแก๊ง {teams[tid].number}
                    {getExtraTimePrice(state, tid) === 0 && ' ฟรี'}
                  </Btn>
                ))}
                {buyers.length === 0 && <span className="gm-muted">ไม่มีแก๊งที่ซื้อได้</span>}
              </>
            )}
          </div>
        )}
      </div>
      <NextButton step={step} warning={warning ?? null} />
    </footer>
  );
};

const NextButton: React.FC<{ step: NextStep; warning: string | null }> = ({ step, warning }) => {
  const [isAsking, setIsAsking] = useState(false);
  const [isResting, setIsResting] = useState(false);
  useEffect(() => {
    if (!isAsking) return;
    const id = window.setTimeout(() => setIsAsking(false), CONFIRM_MS);
    return () => window.clearTimeout(id);
  }, [isAsking]);
  useEffect(() => {
    if (!isResting) return;
    const id = window.setTimeout(() => setIsResting(false), NEXT_GAP_MS);
    return () => window.clearTimeout(id);
  }, [isResting]);
  useEffect(() => setIsAsking(false), [step.label, warning]);

  return (
    <button
      type="button"
      className="gm-btn gm-go"
      data-kind="primary"
      data-asking={isAsking || undefined}
      disabled={step.disabled}
      onClick={() => {
        if (isResting) return;
        setIsResting(true);
        if (warning && !isAsking) {
          setIsAsking(true);
          return;
        }
        setIsAsking(false);
        step.run();
      }}
    >
      {isAsking ? (
        warning
      ) : (
        <>
          {step.label}
          {!step.disabled && <ArrowRight size={22} aria-hidden />}
        </>
      )}
    </button>
  );
};
