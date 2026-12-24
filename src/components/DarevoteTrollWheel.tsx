import React, { useEffect, useRef, useState } from 'react';
import {
  AXE_FALL_MS,
  DARE_SPIN_MS,
  DARE_WHEEL_HANGS,
  getDareWheelRot,
} from '../logic/dareShow';
import { DARE_WHEEL_SLICES } from '../logic/game4';
import type { Team, TeamId } from '../types/game';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import { VerdictCaption } from './display/DareVoteStage';
import { WheelFace, WheelFrame, WheelFront, WHEEL } from './display/dareWheelArt';
import { ExecutionHall, Gallows, WIDE, getFallenDrop, spot, type Shot } from './display/ExecutionHall';
import { FrontCandles, HallSvg, PLATFORM } from './display/executionArt';
import { MinigameHeader } from './display/gallowsArt';

const WEDGE = 360 / DARE_WHEEL_SLICES.length;
const TURNS = 5;
/** Below this many degrees per ms the light of the room follows the wedge on top. Faster would flash. */
const GLOW_MAX_SPEED = 0.09;
const GALLOWS = { x: 21, top: 20 };
/** The camera pulls in on the pointer while the wheel is still fast. */
const CLOSE_UP_MS = 2600;

interface DarevoteTrollWheelProps {
  /** The slice the host drew, or null while the wheel waits for the GM. */
  sliceId: string | null;
  /** False once the blade moves, and on a page opened after the spin. */
  isSpinning: boolean;
  isResult: boolean;
  accused: TeamId[];
  teams: Record<TeamId, Team>;
  elfTeam?: Team;
}

/** Krampus's wheel for a tied vote. Candle and skull take turns, so every edge is life or death. */
export const DarevoteTrollWheel: React.FC<DarevoteTrollWheelProps> = ({
  sliceId,
  isSpinning,
  isResult,
  accused,
  teams,
  elfTeam,
}) => {
  const wheelRef = useRef<SVGGElement>(null);
  const pointerRef = useRef<SVGGElement>(null);
  const [glow, setGlow] = useState<'SURVIVE' | 'EXECUTE' | null>(null);
  const [view, setView] = useState<'wide' | 'close' | 'landed'>('wide');

  const index = DARE_WHEEL_SLICES.findIndex((s) => s.id === sliceId);
  const slice = DARE_WHEEL_SLICES[index];
  const restingRot = index < 0 ? 0 : 360 - (index + 0.5) * WEDGE;

  useEffect(() => {
    const turn = (rot: number, flick = 0) => {
      wheelRef.current?.setAttribute('transform', `rotate(${rot})`);
      pointerRef.current?.setAttribute('transform', `rotate(${flick})`);
    };
    if (!isSpinning || index < 0) {
      turn(restingRot);
      setView('wide');
      return;
    }

    const startedAt = Date.now();
    const target = TURNS * 360 + restingRot;
    const isSlippingOver = Math.floor(index / 2) % 2 === 0;
    const hangs = DARE_WHEEL_HANGS.map((share) => share * DARE_SPIN_MS);
    let last = { ms: 0, rot: 0, pegAt: -Infinity };
    let frame = 0;

    soundFX.play('wheel-launch');
    const step = () => {
      const ms = Math.min(DARE_SPIN_MS, Date.now() - startedAt);
      const rot = getDareWheelRot(ms / DARE_SPIN_MS, target, WEDGE, isSlippingOver);
      const speed = ms > last.ms ? Math.abs(rot - last.rot) / (ms - last.ms) : 0;
      const wedgesPassed = Math.floor(rot / WEDGE);
      let { pegAt } = last;
      if (wedgesPassed !== Math.floor(last.rot / WEDGE) && ms - pegAt > 55) {
        pegAt = ms;
        soundFX.play('wheel-peg', { rate: 0.8 + Math.min(0.5, speed * 0.8) });
      }
      hangs.forEach((hang, i) => {
        if (last.ms < hang && ms >= hang) soundFX.play(i === 0 ? 'wheel-tense' : 'wheel-stall');
      });
      // The pointer is pushed aside by a peg and swings back
      turn(rot, -14 * Math.exp(-(ms - pegAt) / 90));
      soundFX.setWheelSpeed(Math.min(1, speed * 1.4));
      const count = DARE_WHEEL_SLICES.length;
      const onTop = DARE_WHEEL_SLICES[(((-wedgesPassed - 1) % count) + count) % count];
      setGlow(speed < GLOW_MAX_SPEED && ms > hangs[0] / 2 ? onTop.result : null);
      setView(ms >= DARE_SPIN_MS ? 'landed' : ms > CLOSE_UP_MS ? 'close' : 'wide');
      last = { ms, rot, pegAt };
      if (ms < DARE_SPIN_MS) frame = window.requestAnimationFrame(step);
      else soundFX.stopWheel();
    };
    step();
    return () => {
      window.cancelAnimationFrame(frame);
      soundFX.stopWheel();
    };
  }, [isSpinning, index, restingRot]);

  const isDecided = Boolean(slice) && !isSpinning;
  const isExecuted = slice?.result === 'EXECUTE';
  const wasSpinning = useRef(false);
  useEffect(() => {
    if (wasSpinning.current && isDecided) {
      if (isExecuted) {
        soundFX.play('answer-gallows');
        soundFX.play('lose-gallows', { delayMs: AXE_FALL_MS + 1100 });
      } else {
        soundFX.play('win-gallows', { delayMs: AXE_FALL_MS - 100 });
      }
    }
    wasSpinning.current = isSpinning;
  }, [isSpinning, isDecided, isExecuted]);

  const accusedShot: Shot = { zoom: isResult ? 1.6 : 1.9, x: GALLOWS.x + (isResult ? 5 : 0), y: 34 };
  const shot: Shot = isDecided
    ? accusedShot
    : view === 'wide'
    ? WIDE
    : { zoom: view === 'close' ? 2.15 : 2.4, x: WHEEL.x, y: WHEEL.y - WHEEL.r + 7.5 };
  const lit = isSpinning ? (view === 'wide' ? null : glow) : slice?.result;
  const fate = isDecided ? (isExecuted ? 'dead' : 'saved') : null;

  return (
    <ExecutionHall
      shot={shot}
      light={lit === 'SURVIVE' ? 'saved' : lit === 'EXECUTE' ? 'dead' : null}
      isShaking={fate === 'dead'}
      windows={[GALLOWS.x, 104]}
      caption={
        isDecided && isResult ? (
          <VerdictCaption
            isExecuted={isExecuted}
            line={slice.taunt}
            accused={accused}
            teams={teams}
            elfTeam={elfTeam}
          />
        ) : view === 'wide' && !isDecided ? (
          <>
            <MinigameHeader title="เสียงเท่ากัน!" line="งั้นข้าตัดสินเอง~" />
            <p className="ex-line">{isSpinning ? 'จะรอดหรือไม่รอดน้า...' : 'เดี๋ยวข้าหมุนให้ ใจเย็น ๆ~'}</p>
          </>
        ) : null
      }
    >
      <Gallows
        {...GALLOWS}
        accused={accused}
        teams={teams}
        drop={isDecided ? (isExecuted ? getFallenDrop(GALLOWS.top) : 2.6) : 6}
        fate={fate}
      />
      <HallSvg>
        <WheelFrame gallowsX={GALLOWS.x} gallowsTop={GALLOWS.top} />
        <g transform={`translate(${WHEEL.x} ${WHEEL.y})`}>
          <g ref={wheelRef}>
            <WheelFace />
          </g>
        </g>
        <WheelFront pointerRef={pointerRef} isTurning={isSpinning && view !== 'landed'} />
      </HallSvg>
      <div
        className={`ex-gang is-krampus ${isSpinning && view !== 'landed' ? 'is-cranking' : ''}`}
        style={spot(94, PLATFORM.stand + 2.6)}
      >
        <img src={KRAMPUS_SPRITES.gavel} alt="" />
      </div>
      <HallSvg className="is-front">
        <FrontCandles x={-6} />
        <FrontCandles x={106} />
      </HallSvg>
    </ExecutionHall>
  );
};
