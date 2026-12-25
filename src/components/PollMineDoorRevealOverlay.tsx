import React, { useEffect, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { DOOR_BET_REWARD, DOOR_CURSE_SECONDS, getCrackLight, getCurseTargets, getRollingRanks } from '../logic/doorPranks';
import { ELF_DOOR_TEXT, isPollMineTargetRank } from '../logic/pollMine';
import { soundFX } from '../utils/sound';
import { DOOR_CREAK_MS, DOOR_KNOCKS_MS, useDoorKnock } from '../utils/useDoorKnock';
import { DoorDefs, DoorFrame, DoorInside, DoorLeaf, DoorSvg, HallWall } from './display/doorArt';
import { Nail, Paper } from './display/gateParts';

const KNOCK_LINES = [
  '',
  'เอ๊ะ... หลังประตูมีอะไรน่ะ',
  'ตัวใหญ่ด้วยนะ~',
  'มันจะออกมาแล้ว!',
  'แอ๊ดดดด...',
];
const KNOCK_WORDS = ['', 'ตึง!', 'ตึง!!', 'โครม!!!'];

/** Snow and grit shaken off the arch. */
const DUST = Array.from({ length: 22 }, (_, i) => ({
  left: `${4 + ((i * 37) % 92)}%`,
  top: `${2 + Math.abs(((i * 37) % 92) - 46) * 0.42}%`,
  scale: `${0.5 + ((i * 13) % 10) / 9}`,
  animationDelay: `${(i * 29) % 160}ms`,
}));

const ROLL_MS = 110;
/** How long a knock holds the rolling rank still. */
const HOLD_MS = 420;
/** Jumps about instead of counting up, and still comes past every rank. */
const getStride = (count: number) => (count % 5 === 0 ? 3 : 5);

/** The rank rolls through those still shut, then between money and trap for every door, so it gives nothing away. */
const RankRoll: React.FC<{ shut: number[]; border: number[]; beat: number }> = ({ shut, border, beat }) => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setTick(0);
    const timer = window.setInterval(() => setTick((n) => n + 1), ROLL_MS);
    return () => window.clearInterval(timer);
  }, [beat]);
  const isHeld = beat > 0 && tick * ROLL_MS < HOLD_MS;
  const rank = beat === 0 ? shut[(tick * getStride(shut.length)) % shut.length] : border[(isHeld ? beat : tick) % border.length];
  return (
    <div className={`dr-roll ${isHeld ? 'is-held' : ''}`}>
      ที่ <b>{rank}</b>
    </div>
  );
};

interface PollMineDoorRevealOverlayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}

/**
 * Game 1's single door reveal: the picked door fills the screen, something huge knocks from
 * behind it three times, it creaks ajar, then flies open on the team (right door) or Krampus (wrong door). It follows `pollMineTurnPhase` and
 * `pollMineLastTurnOutcome` alone and never shows vote counts.
 */
export const PollMineDoorRevealOverlay: React.FC<PollMineDoorRevealOverlayProps> = ({
  round,
  teams,
}) => {
  const outcome = round.pollMineLastTurnOutcome;
  const isAwaiting = round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' && Boolean(outcome);
  const isKnocking = useDoorKnock(round) && isAwaiting;
  const doorOpen = isAwaiting && !isKnocking;
  /** 0 to 3 knocks so far; 4 once the door creaks ajar */
  const [beat, setBeat] = useState(0);
  const isCorrectReveal = Boolean(outcome?.isCorrect);

  useEffect(() => {
    if (!isKnocking) return;
    soundFX.startKnock();
    const timers = [...DOOR_KNOCKS_MS, DOOR_CREAK_MS].map((ms, i) =>
      window.setTimeout(() => setBeat(i + 1), ms)
    );
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      soundFX.stopKnock();
      setBeat(0);
    };
  }, [isKnocking]);

  const wasKnockingRef = useRef(false);
  useEffect(() => {
    if (wasKnockingRef.current && doorOpen) {
      soundFX.play(isCorrectReveal ? 'door-safe' : 'door-doom');
    }
    wasKnockingRef.current = isKnocking;
  }, [isKnocking, doorOpen, isCorrectReveal]);

  if (!isAwaiting || !outcome) return null;

  const isLastQuestion = round.eightDoorsSubRound === 'SUB3_POLARITY';
  const { isCorrect } = outcome;
  const team = teams[outcome.teamId];
  const teamLabel = getDisplayTeamLabel(team);
  const door = outcome.doorIndex >= 0 ? round.choices[outcome.doorIndex] : undefined;
  // A wrong door in the last question closes again, and the rules promise its rank stays secret
  const rank = outcome.revealedRank || (isLastQuestion && !isCorrect ? 0 : door?.rank) || 0;

  const isGood = (n: number) => isPollMineTargetRank(n, round.eightDoorsSubRound ?? 'SUB1_SURVIVAL');
  const gangs = (ids: TeamId[]) => ids.map((tid) => getDisplayTeamLabel(teams[tid])).join(', ');
  const betWinners = outcome.betWinners ?? [];
  const curse = round.doorCurse?.by === outcome.teamId && !round.doorCurse.isRunning ? round.doorCurse : null;
  const canCurse = getCurseTargets(round, outcome.teamId).length > 0;
  const isGuarded = !isCorrect && !outcome.torchDelta;
  const fine = isGuarded ? '' : `เสียไฟ ${-outcome.torchDelta} ดวง`;

  return (
    <div
      className={`dr is-over dr-reveal ${isKnocking ? 'is-knocking' : isCorrect ? 'is-good' : 'is-trap'} ${
        getCrackLight(outcome) === 'SAFE' ? 'has-gold-light' : 'has-red-light'
      }`}
    >
      <DoorDefs />
      <HallWall />
      <div className={`dr-stage ${doorOpen ? 'is-open' : beat === 4 ? 'is-ajar' : ''}`}>
        <div className="dr-big-door">
          <div className="dr-spill" />
          <DoorSvg>
            <DoorInside look={isKnocking ? 'plain' : isCorrect ? 'good' : 'trap'} />
          </DoorSvg>
          {isKnocking && beat === 4 && <div className="dr-crack" />}
          {isKnocking ? (
            <div className="dr-eyes">
              <i />
              <i />
            </div>
          ) : (
            <img
              className="dr-behind"
              src={
                isCorrect
                  ? getTeamCharSrc(team, outcome.teamId)
                  : outcome.eliminated
                  ? KRAMPUS_SPRITES.gavel
                  : KRAMPUS_SPRITES.chase
              }
              alt=""
            />
          )}
          <div className="dr-big-leaf">
            <DoorSvg>
              <DoorLeaf variant={Math.max(0, outcome.doorIndex)} />
            </DoorSvg>
            {outcome.doorKey && <div className="dr-letter">{outcome.doorKey}</div>}
          </div>
          <DoorSvg>
            <DoorFrame />
          </DoorSvg>
          {isKnocking && beat > 0 && beat < 4 && (
            <div key={`dust-${beat}`} className={`dr-dust is-${beat}`}>
              {DUST.map((style, i) => (
                <i key={i} style={style} />
              ))}
            </div>
          )}
          {isKnocking && (
            <img className="dr-gang" src={getTeamCharSrc(team, outcome.teamId)} alt="" />
          )}
          {isKnocking && KNOCK_WORDS[beat] && (
            <div key={beat} className={`dr-knock-word is-${beat}`}>
              {KNOCK_WORDS[beat]}
            </div>
          )}
        </div>

        <div className="dr-verdict">
          <h2>
            {teamLabel}{' '}
            {outcome.doorKey ? `เปิดประตู ${outcome.doorKey}` : 'ช้าไปแล้ว!'}
          </h2>
          {outcome.isTimeout && <p>มัวแต่คิด ข้าเปิดให้เองเลยละกัน~</p>}
          {isKnocking && outcome.isDouble && <p className="dr-double">เดิมพัน 2 เท่า!</p>}
          {isKnocking && !isLastQuestion && door && (
            <RankRoll {...getRollingRanks(round, door.key, isGood)} beat={beat} />
          )}
          {isKnocking && <p key={beat} className="dr-knock-line">{KNOCK_LINES[beat]}</p>}
          {doorOpen && (
            <div className="dr-verdict-paper">
              <Paper w={46} h={26} seed={31} />
              <Nail />
              {rank > 0 && <div className="dr-rank">ที่ {rank}</div>}
              {door && <h3 className={door.label.length > 34 ? 'is-long' : undefined}>{door.label}</h3>}
              <strong>
                {isLastQuestion
                  ? isCorrect
                    ? `ถูกบาน! เอาไป ${outcome.coinDelta} ฿`
                    : isGuarded
                    ? 'ผิดบาน! ข้าปิดคืนละ~'
                    : 'ผิดบาน! ข้าดับไฟ 1 ดวง แล้วปิดคืน~'
                  : isCorrect
                  ? `ชิ เจอจนได้! เอาไป ${outcome.coinDelta} ฿ กับไฟ 1 ดวง`
                  : `ติดกับข้าแล้ว~ ${fine}`}
              </strong>
            </div>
          )}
          {doorOpen && outcome.eliminated && (
            <p className="is-bad">ไฟหมดแล้ว... {teamLabel} ตายทันที!</p>
          )}
          {doorOpen && outcome.elfHelp && <p>{ELF_DOOR_TEXT[outcome.elfHelp]}</p>}
          {doorOpen && outcome.revived && <p>ไฟหมดแล้ว! จ่ายข้า 500 ฿ แลกไฟ 2 ดวง</p>}
          {doorOpen && betWinners.length > 0 && (
            <p>
              {gangs(betWinners)} ทายถูก รับแก๊งละ {DOOR_BET_REWARD} ฿
            </p>
          )}
          {doorOpen && curse && (
            <p key="curse" className="dr-curse">
              {teamLabel} สาป {gangs([curse.target])}! ตาหน้าเหลือ {DOOR_CURSE_SECONDS} วิ~
            </p>
          )}
          {doorOpen && !curse && canCurse && <p className="is-bad">แค้นใครดี... {teamLabel} สาปได้ 1 แก๊ง</p>}
          {doorOpen && outcome.allTrapsTriggered && (
            <p className="is-bad">โดนกับดักครบ 7 บาน! ข้าริบแก๊งละ 200 ฿</p>
          )}
        </div>
      </div>
    </div>
  );
};
