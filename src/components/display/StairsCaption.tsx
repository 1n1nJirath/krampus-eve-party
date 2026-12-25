import React, { useEffect, useRef } from 'react';
import type {
  LastManPart2Statement,
  Part2RevealBreakdownEntry,
  Team,
  TeamId,
} from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import type { StairsBeat, StairsFrame } from '../../logic/stairsShow';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX } from '../../utils/sound';
import { getTeamCharSrc } from '../../utils/teamCharacter';

export const roundStep = (step: number) => Math.round(step * 10) / 10;
export const describeMove = (steps: number) =>
  steps > 0 ? `ขึ้น ${steps} ขั้น` : steps < 0 ? `ถอย ${-steps} ขั้น` : 'อยู่กับที่';
export const moveTone = (steps: number) => (steps > 0 ? 'is-good' : steps < 0 ? 'is-bad' : '');
export const describeAnswer = ({ hits, isRun }: Part2RevealBreakdownEntry) => {
  if (hits === undefined) return 'ไม่ตอบ';
  const right = [...hits].filter((hit) => hit === '1').length;
  return `${isRun ? 'วิ่ง' : 'ถูก'} ${right} จาก ${hits.length} ข้อ`;
};

const CLAIM_BEATS: ReadonlySet<StairsBeat> = new Set<StairsBeat>([
  'claim',
  'truth',
  'flipped',
  'stride',
  'lit',
]);
const KRAMPUS_BEATS: ReadonlySet<StairsBeat> = new Set<StairsBeat>([
  'bribed',
  'hunt',
  'stomp',
  'tired',
  'spared',
  'caught',
]);
/** Every gang has a voice of its own. */
const VOICE_RATE: Record<TeamId, number> = { team1: 1, team2: 0.86, team3: 1.14, team4: 0.94 };
const HOP_SOUNDS = ['stairs-hop-1', 'stairs-hop-2', 'stairs-hop-3'] as const;
export const STATEMENT_LETTERS = ['A', 'B', 'C'] as const;
export const isStatementTrue = (s: LastManPart2Statement) => Boolean(s.isMatch ?? s.isTrue);

/** Everybody moves at once, each with its own voice and a moment apart. */
function playStride({ moves = {}, ghosts, statement = 0 }: StairsFrame) {
  (Object.keys(moves) as TeamId[]).forEach((tid, i) => {
    const options = { rate: VOICE_RATE[tid], delayMs: i * 70, volume: 0.8 };
    if (moves[tid] === 'slip' || moves[tid] === 'tumble') soundFX.play('stairs-slip', options);
    else if (moves[tid] === 'hop' || moves[tid] === 'dash') {
      soundFX.play(
        ghosts[tid] ? 'stairs-ghost-hop' : HOP_SOUNDS[(statement + i) % HOP_SOUNDS.length],
        options
      );
    }
  });
  // One set of chattering teeth is enough
  if (Object.values(moves).includes('stay')) soundFX.play('stairs-stay', { volume: 0.55 });
}

function playFrame(frame: StairsFrame, isLastStomp: boolean, isTrue: boolean) {
  const { beat } = frame;
  switch (beat) {
    case 'claim':
      soundFX.play('page', { volume: 0.7 });
      soundFX.play('riser', { delayMs: 620 });
      break;
    case 'truth':
      soundFX.play('slam-light', { rate: isTrue ? 1.2 : 0.8 });
      if (frame.near) soundFX.play('stairs-ghost-hop', { rate: 0.6, volume: 0.6, delayMs: 200 });
      break;
    case 'stride':
      if (frame.isDark) soundFX.play('blackout-hit');
      playStride(frame);
      break;
    case 'possess':
      soundFX.play('stairs-possess');
      break;
    case 'flipped':
      soundFX.play('trick-scratch');
      soundFX.play('trick-snigger', { delayMs: 700 });
      break;
    case 'lit':
      soundFX.play('power-on');
      break;
    case 'mystery':
      soundFX.play('drumroll', { volume: 0.7 });
      break;
    case 'surprise':
      soundFX.play(frame.mystery?.effect === 'DOWN' ? 'stairs-slip' : 'trick-tada');
      break;
    case 'kicked':
      soundFX.play('trick-kick');
      soundFX.play('stairs-slip', { delayMs: 500 });
      break;
    case 'seated':
      soundFX.play('fanfare');
      break;
    case 'bribed':
      soundFX.play('trick-bribe');
      soundFX.play('trick-paid', { delayMs: 1200 });
      break;
    case 'tired':
      soundFX.play('trick-pant');
      break;
    case 'spared':
      soundFX.play('trick-snigger');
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
  question: string;
  statements: LastManPart2Statement[];
  /** Where Krampus ends up. */
  krampusTarget: number;
  /** Krampus has pretended that he can't go on. */
  isTired: boolean;
  /** The winner has already sat on the throne for a question. */
  isLastSeat: boolean;
}

/** What is happening on the stairs right now, in words and in sound. */
export const StairsCaption: React.FC<StairsCaptionProps> = ({
  frame,
  frameIndex,
  teams,
  question,
  statements,
  krampusTarget,
  isTired,
  isLastSeat,
}) => {
  const { beat, teamId, victimId, krampusStep } = frame;
  const isLastStomp = krampusStep === krampusTarget;
  const wasTired = isTired && isLastStomp;
  const claim = frame.statement === undefined ? undefined : statements[frame.statement];
  const isTrue = Boolean(claim && (frame.isFlip || isStatementTrue(claim)));
  const playedRef = useRef(-1);
  useEffect(() => {
    if (playedRef.current === frameIndex) return;
    playedRef.current = frameIndex;
    playFrame(frame, isLastStomp, isTrue);
  }, [frame, frameIndex, isLastStomp, isTrue]);

  const nameOf = (tid: TeamId | undefined) => (tid ? getDisplayTeamLabel(teams[tid]) : '');
  if (beat === 'settled') return null;
  // A statement alone says nothing, so the question sits right on top of it
  const asked = <h1 className="st-asked">{question}</h1>;
  if (claim && CLAIM_BEATS.has(beat)) {
    const isOut = beat !== 'claim';
    const namesOf = (move: 'hop' | 'dash' | 'slip' | 'tumble') =>
      (Object.keys(frame.moves ?? {}) as TeamId[])
        .filter((tid) => frame.moves?.[tid] === move)
        .map(nameOf)
        .join(' ');
    const [up, dash, down, fall] = [namesOf('hop'), namesOf('dash'), namesOf('slip'), namesOf('tumble')];
    const news =
      beat === 'claim'
        ? frame.statement === 2
          ? 'ข้อนี้มีแต่วิญญาณที่ได้ตอบ~'
          : 'จริงหรือข้าโกหกน้า...'
        : beat === 'truth'
        ? frame.near
          ? `${nameOf(frame.near[0])} จ้องร่าง ${nameOf(frame.near[1])} อยู่นะ~`
          : 'ใครตอบถูก วิ่ง!'
        : beat === 'flipped'
        ? 'ฮ่า ๆ ข้าหลอก! ดีใจเก้อกันเลยสิ~'
        : beat === 'lit'
        ? 'ไฟมาแล้ว! ใครยืนอยู่ตรงไหนกันบ้าง~'
        : frame.isDark
        ? 'อ้าว ไฟดับ~ เสียงเท้าใครน่ะ?'
        : [
            up && `${up} ขึ้น 1 ขั้น`,
            dash && `${dash} วิ่งขึ้น 2 ขั้น`,
            fall && `${fall} วิ่งพลาด ร่วงลงไปเลย`,
            down && `${down} ไม่ตอบ ลื่นตก 1 ขั้น`,
          ]
            .filter(Boolean)
            .join(' / ') || 'ไม่มีใครตอบถูกเลย ขาสั่นกันหมด~';
    return (
      <div
        className={`st-caption is-claim ${isOut ? (isTrue ? 'is-true' : 'is-lie') : ''}`}
        role="status"
      >
        {asked}
        <i>{STATEMENT_LETTERS[frame.statement ?? 0]}</i>
        <div>
          <strong>{claim.text}</strong>
          <p>{news}</p>
        </div>
        <b key={`${isOut}${isTrue}`}>{isOut ? (isTrue ? 'จริง!' : 'โกหก!') : '?'}</b>
      </div>
    );
  }

  const isGhost = Boolean(teamId && frame.ghosts[teamId]);
  const step = teamId ? frame.steps[teamId] ?? 0 : krampusStep;
  const isKrampusTurn = KRAMPUS_BEATS.has(beat);

  let title = nameOf(teamId);
  let line = '';
  let tone = '';
  switch (beat) {
    case 'ready':
      title = 'เฉลยแล้วนะ~';
      line = 'ข้อไหนตอบถูก ก็วิ่งขึ้นพร้อมกันเลย!';
      break;
    case 'possess':
      line = `กำลังสิงร่าง ${nameOf(victimId)}...`;
      break;
    case 'possessed':
      title = `${nameOf(teamId)} ได้ร่างแล้ว!`;
      line = `${nameOf(victimId)} กลายเป็นวิญญาณแทน~`;
      break;
    case 'mystery':
      line = `หยุดบนขั้น ${frame.mystery?.step} มีอะไรอยู่ข้างใต้น้า...`;
      break;
    case 'surprise': {
      const { effect, to } = frame.mystery!;
      line =
        effect === 'UP'
          ? `โชคดีไปนะ เด้งขึ้นไปขั้น ${to}!`
          : effect === 'DOWN'
          ? `บันไดลื่น ไถลลงไปขั้น ${to}~`
          : `สลับที่กับ ${nameOf(victimId)} ซะงั้น~`;
      tone = effect === 'UP' ? 'is-good' : '';
      break;
    }
    case 'kicked':
      title = `${nameOf(teamId)} ตกบัลลังก์!`;
      line = `${(frame.kickers ?? []).map(nameOf).join(' ')} ช่วยกันถีบลงมา~`;
      break;
    case 'seated':
      title = `${nameOf(teamId)} นั่งบัลลังก์แล้ว!`;
      line = 'ยังไม่ชนะนะ ต้องนั่งให้รอดอีก 1 ข้อ~';
      tone = 'is-good';
      break;
    case 'bribed':
      title = `มีคนแอบยัดเงินข้า รวม ${frame.bribe?.total.toLocaleString()} ฿`;
      line = teamId
        ? `${nameOf(teamId)} จ่ายหนักสุด ${frame.bribe?.most.toLocaleString()} ฿ ข้าไม่เห็นก็แล้วกัน~`
        : `จ่ายหนักสุดเท่ากัน ${frame.bribe?.most.toLocaleString()} ฿ งั้นข้าไม่ช่วยใครเลย~`;
      break;
    case 'tired':
      title = 'แฮ่ก... แฮ่ก...';
      line = 'ข้าไม่ไหวแล้ว... พอแค่นี้ก็ได้...';
      break;
    case 'spared':
      title = `${nameOf(teamId)} เหรอ? ข้าไม่เห็นนะ~`;
      line = `รับเงินมาแล้ว อุ้มไปวางขั้น ${step} ให้ด้วย`;
      break;
    case 'hunt':
      title = 'ตาข้าบ้างล่ะ~';
      line = 'วิ่งสิ วิ่ง!';
      break;
    case 'stomp':
      title = wasTired ? 'เชื่อด้วยเหรอ~ ฮ่า ๆ' : 'บันไดข้างหลังไม่ต้องใช้แล้ว~';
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
      line = isLastSeat ? 'ถีบไม่ลง! บัลลังก์เป็นของเจ้า' : 'ถึงบัลลังก์ของข้าแล้ว!';
      tone = 'is-good';
      break;
  }

  return (
    <div
      className={`st-caption ${isKrampusTurn ? 'is-krampus' : ''} ${isGhost ? 'is-ghost' : ''}`}
      role="status"
    >
      {beat === 'ready' && asked}
      <img
        className={isGhost && !isKrampusTurn ? 'is-ghost' : undefined}
        src={isKrampusTurn || !teamId ? KRAMPUS_SPRITES.chase : getTeamCharSrc(teams[teamId], teamId)}
        alt=""
      />
      <div>
        <strong>{title}</strong>
        <p className={tone}>{line}</p>
      </div>
      {beat !== 'ready' && beat !== 'bribed' && (
        <b key={step}>
          <small>ขั้น</small>
          {roundStep(step)}
        </b>
      )}
    </div>
  );
};
