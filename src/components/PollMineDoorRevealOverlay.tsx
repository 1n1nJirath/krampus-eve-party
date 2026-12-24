import React, { useEffect, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { ELF_DOOR_TEXT } from '../logic/pollMine';
import { soundFX } from '../utils/sound';
import { DoorDefs, DoorFrame, DoorInside, DoorLeaf, DoorSvg, HallWall } from './display/doorArt';
import { Nail, Paper } from './display/gateParts';

interface PollMineDoorRevealOverlayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}

/**
 * Game 1's single door reveal: the picked door fills the screen, swings open, and shows the team
 * (right door) or Krampus (wrong door). It follows `pollMineTurnPhase` and
 * `pollMineLastTurnOutcome` alone and never shows vote counts.
 */
export const PollMineDoorRevealOverlay: React.FC<PollMineDoorRevealOverlayProps> = ({
  round,
  teams,
}) => {
  const outcome = round.pollMineLastTurnOutcome;
  const isAwaiting = round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' && Boolean(outcome);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const playedKeyRef = useRef<number | null>(null);
  // Every state sync rebuilds `outcome`, so the reveal is keyed on its timestamp, not the object
  const revealKey = isAwaiting && outcome ? outcome.timestamp : null;
  const isCorrectReveal = Boolean(outcome?.isCorrect);

  useEffect(() => {
    if (revealKey === null) {
      setZoomedIn(false);
      setDoorOpen(false);
      return;
    }
    if (playedKeyRef.current !== revealKey) {
      playedKeyRef.current = revealKey;
      setZoomedIn(false);
      setDoorOpen(false);
      soundFX.playCountdownTick(3);
      const tZoom = window.setTimeout(() => setZoomedIn(true), 30);
      const tOpen = window.setTimeout(() => {
        setDoorOpen(true);
        // The countdown tick has a delayed second beat that would land on top of the door
        soundFX.cancelScheduledCountdown();
        soundFX.playDoorOpen(isCorrectReveal);
      }, 380);
      return () => {
        window.clearTimeout(tZoom);
        window.clearTimeout(tOpen);
      };
    } else {
      setZoomedIn(true);
      setDoorOpen(true);
    }
  }, [revealKey, isCorrectReveal]);

  if (!isAwaiting || !outcome) return null;

  const isLastQuestion = round.eightDoorsSubRound === 'SUB3_POLARITY';
  const { isCorrect } = outcome;
  const team = teams[outcome.teamId];
  const teamLabel = getDisplayTeamLabel(team);
  const door = outcome.doorIndex >= 0 ? round.choices[outcome.doorIndex] : undefined;
  // A wrong door in the last question closes again, and the rules promise its rank stays secret
  const rank = outcome.revealedRank || (isLastQuestion && !isCorrect ? 0 : door?.rank) || 0;

  return (
    <div className={`dr is-over dr-reveal ${isCorrect ? 'is-good' : 'is-trap'}`}>
      <DoorDefs />
      <HallWall />
      <div className={`dr-stage ${zoomedIn ? 'is-near' : ''} ${doorOpen ? 'is-open' : ''}`}>
        <div className="dr-big-door">
          <div className="dr-spill" />
          <DoorSvg>
            <DoorInside look={isCorrect ? 'good' : 'trap'} />
          </DoorSvg>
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
          <div className="dr-big-leaf">
            <DoorSvg>
              <DoorLeaf variant={Math.max(0, outcome.doorIndex)} />
            </DoorSvg>
            {outcome.doorKey && <div className="dr-letter">{outcome.doorKey}</div>}
          </div>
          <DoorSvg>
            <DoorFrame />
          </DoorSvg>
        </div>

        <div className="dr-verdict">
          <h2>
            {teamLabel} {outcome.doorKey ? `เปิดประตู ${outcome.doorKey}` : 'ช้าไปแล้ว!'}
          </h2>
          {outcome.isTimeout && <p>มัวแต่คิด ข้าเปิดให้เองเลยละกัน~</p>}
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
                    : 'ผิดบาน! ข้าดับไฟ 1 ดวง แล้วปิดคืน~'
                  : isCorrect
                  ? `ชิ เจอจนได้! เอาไป ${outcome.coinDelta} ฿ กับไฟ 1 ดวง`
                  : 'ติดกับข้าแล้ว~ เสียไฟ 1 ดวง'}
              </strong>
            </div>
          )}
          {doorOpen && outcome.eliminated && (
            <p className="is-bad">ไฟหมดแล้ว... {teamLabel} ตายทันที!</p>
          )}
          {doorOpen && outcome.elfHelp && <p>{ELF_DOOR_TEXT[outcome.elfHelp]}</p>}
          {doorOpen && outcome.revived && <p>ไฟหมดแล้ว! จ่ายข้า 500 ฿ แลกไฟ 2 ดวง</p>}
          {doorOpen && outcome.allTrapsTriggered && (
            <p className="is-bad">โดนกับดักครบ 7 บาน! ข้าริบแก๊งละ 200 ฿</p>
          )}
        </div>
      </div>
    </div>
  );
};
