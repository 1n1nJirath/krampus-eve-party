import React, { useEffect, useRef } from 'react';
import type { Part2RevealBreakdownEntry, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import type { StairsFrame } from '../../logic/stairsShow';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX } from '../../utils/sound';
import { getTeamCharSrc } from '../../utils/teamCharacter';

export const roundStep = (step: number) => Math.round(step * 10) / 10;
export const describeMove = (steps: number) =>
  steps > 0 ? `ขึ้น ${steps} ขั้น` : steps < 0 ? `ถอย ${-steps} ขั้น` : 'อยู่กับที่';
export const moveTone = (steps: number) => (steps > 0 ? 'is-good' : steps < 0 ? 'is-bad' : '');
export const describeAnswer = ({ stepsClimbed, wasGhostBefore }: Part2RevealBreakdownEntry) =>
  stepsClimbed < 0 ? 'ไม่ตอบ' : `ถูก ${stepsClimbed} จาก ${wasGhostBefore ? 3 : 2} ข้อ`;

/** Every gang has a voice of its own. */
const VOICE_RATE: Record<TeamId, number> = { team1: 1, team2: 0.86, team3: 1.14, team4: 0.94 };
const HOP_SOUNDS = ['stairs-hop-1', 'stairs-hop-2', 'stairs-hop-3'] as const;

function playFrame(frame: StairsFrame, isLastStomp: boolean) {
  const { beat, teamId } = frame;
  const rate = teamId ? VOICE_RATE[teamId] : 1;
  const isGhost = Boolean(teamId && frame.ghosts[teamId]);
  switch (beat) {
    case 'hop':
      if (isGhost) soundFX.play('stairs-ghost-hop', { rate });
      else soundFX.play(HOP_SOUNDS[((frame.hop ?? 1) - 1) % HOP_SOUNDS.length], { rate });
      break;
    case 'land':
      if (!isGhost) soundFX.play('stairs-cheer', { rate });
      break;
    case 'stay':
      soundFX.play('stairs-stay', { rate });
      break;
    case 'slip':
      soundFX.play('stairs-slip', { rate });
      break;
    case 'possess':
      soundFX.play('stairs-possess');
      break;
    case 'hunt':
      soundFX.play('stairs-roar');
      break;
    case 'stomp':
      soundFX.play('stairs-stomp');
      if (isLastStomp) soundFX.play('stairs-collapse', { delayMs: 150 });
      break;
    case 'caught':
      soundFX.play('stairs-caught');
      break;
    case 'revived':
      soundFX.play('miracle');
      break;
    case 'crown':
      soundFX.play('stairs-crown');
      break;
  }
}

interface StairsCaptionProps {
  frame: StairsFrame;
  frameIndex: number;
  teams: Record<TeamId, Team>;
  entry?: Part2RevealBreakdownEntry;
  /** Where Krampus ends up. */
  krampusTarget: number;
}

/** What is happening on the stairs right now, in words and in sound. */
export const StairsCaption: React.FC<StairsCaptionProps> = ({
  frame,
  frameIndex,
  teams,
  entry,
  krampusTarget,
}) => {
  const { beat, teamId, victimId, krampusStep } = frame;
  const isLastStomp = krampusStep === krampusTarget;
  const playedRef = useRef(-1);
  useEffect(() => {
    if (playedRef.current === frameIndex) return;
    playedRef.current = frameIndex;
    playFrame(frame, isLastStomp);
  }, [frame, frameIndex, isLastStomp]);

  if (beat === 'answers' || beat === 'settled') return null;

  const nameOf = (tid: TeamId | undefined) => (tid ? getDisplayTeamLabel(teams[tid]) : '');
  const isGhost = Boolean(teamId && frame.ghosts[teamId]);
  const step = teamId ? frame.steps[teamId] ?? 0 : krampusStep;
  const isKrampusTurn = beat === 'hunt' || beat === 'stomp' || beat === 'caught';

  let title = nameOf(teamId);
  let line = '';
  let tone = '';
  switch (beat) {
    case 'focus':
    case 'hop':
    case 'land':
      line = entry ? `${describeAnswer(entry)} ${describeMove(entry.stepsClimbed)}` : '';
      tone = entry && beat !== 'focus' ? moveTone(entry.stepsClimbed) : '';
      break;
    case 'stay':
      line = 'ตอบผิดหมด ขาสั่นอยู่กับที่~';
      tone = 'is-bad';
      break;
    case 'slip':
      line = 'ไม่ตอบ เลยลื่นตกลงมา 1 ขั้น~';
      tone = 'is-bad';
      break;
    case 'possess':
      line = `กำลังสิงร่าง ${nameOf(victimId)}...`;
      break;
    case 'possessed':
      title = `${nameOf(teamId)} ได้ร่างแล้ว!`;
      line = `${nameOf(victimId)} กลายเป็นวิญญาณแทน~`;
      break;
    case 'hunt':
      title = 'ตาข้าบ้างล่ะ~';
      line = 'วิ่งสิ วิ่ง!';
      break;
    case 'stomp':
      title = 'บันไดข้างหลังไม่ต้องใช้แล้ว~';
      line = `ข้ามาถึงขั้น ${roundStep(krampusStep)}`;
      break;
    case 'caught':
      title = `จับ ${nameOf(teamId)} ได้แล้ว!`;
      line = 'กลายเป็นวิญญาณไปซะ~';
      break;
    case 'revived':
      line = 'ตายกันหมดแล้วไม่สนุก ข้าคืนร่างให้~';
      tone = 'is-good';
      break;
    case 'crown':
      line = 'ถึงบัลลังก์ของข้าแล้ว!';
      tone = 'is-good';
      break;
  }

  return (
    <div
      className={`st-caption ${isKrampusTurn ? 'is-krampus' : ''} ${isGhost ? 'is-ghost' : ''}`}
      role="status"
    >
      <img
        className={isGhost && !isKrampusTurn ? 'is-ghost' : undefined}
        src={isKrampusTurn || !teamId ? KRAMPUS_SPRITES.chase : getTeamCharSrc(teams[teamId], teamId)}
        alt=""
      />
      <div>
        <strong>{title}</strong>
        <p className={tone}>{line}</p>
      </div>
      <b key={step}>
        <small>ขั้น</small>
        {roundStep(step)}
      </b>
    </div>
  );
};
