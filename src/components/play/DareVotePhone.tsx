import React, { useState } from 'react';
import type { LastManStandingState, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getAccused, type DareVote } from '../../logic/dareShow';
import { sumDareGifts } from '../../logic/dareGifts';
import { ELF_BLOCKED_HEART_TEXT } from '../../logic/elfAuction';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { SafeActionButton } from '../SafeActionButton';
import { GiveMoneyForm } from './GiveMoneyForm';
import { BallotEnvelope } from '../display/dareArt';
import { WheelFace, WheelFrame, WheelFront, WHEEL } from '../display/dareWheelArt';
import {
  ExecutionHall,
  Gallows,
  getFallenDrop,
  getGallowsHalf,
  spot,
  type Fate,
} from '../display/ExecutionHall';
import { BEAM_HALF, HallSvg, ScaleBeam, ScalePan } from '../display/executionArt';
import { withoutLeadingEmoji } from '../display/DoorsRoomDisplay';
import { AxeIcon, CandleIcon } from '../display/gallowsIcons';

const CHOICES: Array<{ vote: DareVote; name: string; effect: string; className: string }> = [
  { vote: 'SPARE', name: 'ไว้ชีวิต', effect: 'เพื่อนได้ 150 ฿', className: 'kp-good' },
  { vote: 'EXECUTE', name: 'ประหาร', effect: 'เพื่อนเสียหัวใจ 1 ดวง', className: 'kp-bad' },
];

const GALLOWS = { x: 50, top: 17 };
/** Degrees the scales tip towards the choice, and how far that moves a pan. */
const DRAFT_TILT = 7;
const PAN_SINK = BEAM_HALF * Math.sin((DRAFT_TILT * Math.PI) / 180);

const ChoiceIcon: React.FC<{ vote: DareVote }> = ({ vote }) =>
  vote === 'SPARE' ? <CandleIcon /> : <AxeIcon />;

interface DareVotePhoneProps {
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
  teamId: TeamId;
  /** The big screen is still opening ballots or spinning, so nothing here may tell the result. */
  isShowRunning: boolean;
  isLocked: boolean;
  isTimeUp: boolean;
  onVote: (vote: DareVote) => void;
  onGive: (to: TeamId, amount: number) => void;
}

/** Every phone during the execution vote of game 4: the voters, the accused and the result. */
export const DareVotePhone: React.FC<DareVotePhoneProps> = ({
  lms,
  teams,
  activeTeams,
  teamId,
  isShowRunning,
  isLocked,
  isTimeUp,
  onVote,
  onGive,
}) => {
  const [draft, setDraft] = useState<DareVote | null>(null);
  const accused = getAccused(lms, activeTeams);
  const isAccused = accused.includes(teamId);
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL';
  const names = accused.map((tid) => getDisplayTeamLabel(teams[tid])).join(' กับ ') || 'เพื่อน';
  const myVote = lms.dareVotes?.[teamId];
  const gifts = sumDareGifts(lms.dareGifts);
  const received = gifts
    .filter((g) => g.to === teamId)
    .map((g) => (
      <p key={g.from} className="kp-inset kp-good kp-got">
        {getDisplayTeamLabel(teams[g.from])} โอนให้พวกเจ้า {g.amount.toLocaleString()} ฿
      </p>
    ));

  /** The same gallows as on the big screen, up close. */
  const scene = (fate: Fate = null, tease = 0) => {
    const shown = isAccused ? [teamId] : accused;
    const drop = fate === 'dead' ? getFallenDrop(GALLOWS.top) : fate === 'saved' ? 3 : 9 + tease;
    return (
      <div className="kp-hall">
        <ExecutionHall
          shot={{ zoom: 90 / (getGallowsHalf(shown.length) * 2 + 24), x: GALLOWS.x, y: 33.4 }}
          light={fate}
          windows={[GALLOWS.x]}
        >
          <Gallows {...GALLOWS} accused={shown} teams={teams} drop={drop} fate={fate} />
        </ExecutionHall>
      </div>
    );
  };

  if (isRevealed && !isShowRunning) {
    const fate = accused.map((tid) => lms.dareTieBreakResults?.[tid]).find(Boolean);
    const isExecuted = fate === 'EXECUTE';
    const isSavedByElf = isExecuted && isAccused && lms.elfBlockedTeamId === teamId;
    const isGood = !isExecuted || isSavedByElf;
    return (
      <div className="kp-board kp-trial text-center">
        {scene(isGood ? 'saved' : 'dead')}
        <h3 className={isGood ? 'kp-ok' : 'kp-hl'}>
          {isAccused
            ? isGood
              ? 'รอดตัวไปนะ~'
              : 'โดนเข้าให้แล้ว!'
            : `${names} ${isGood ? 'รอดไปได้' : 'โดนประหาร!'}`}
        </h3>
        <p className={`kp-inset ${isGood ? 'kp-good' : 'kp-bad'}`}>
          {isSavedByElf
            ? withoutLeadingEmoji(ELF_BLOCKED_HEART_TEXT)
            : isExecuted
            ? 'เสียหัวใจ 1 ดวง'
            : 'ได้ 150 ฿'}
        </p>
      </div>
    );
  }

  if (lms.dareTieBreakerActive) {
    return (
      <div className="kp-board kp-trial text-center">
        <div className="kp-hall">
          <ExecutionHall shot={{ zoom: 1.42, x: WHEEL.x, y: WHEEL.y - 2.4 }} windows={[21]}>
            <HallSvg>
              <WheelFrame gallowsX={21} gallowsTop={20} />
              <g transform={`translate(${WHEEL.x} ${WHEEL.y})`}>
                <g className={isRevealed ? 'kp-turning' : undefined}>
                  <WheelFace />
                </g>
              </g>
              <WheelFront isTurning={isRevealed} />
            </HallSvg>
          </ExecutionHall>
        </div>
        <h3 className="kp-hl">{isRevealed ? 'จะรอดหรือไม่รอดน้า...' : 'เสียงเท่ากันเหรอ?'}</h3>
        <p>
          {isAccused
            ? 'เพื่อนตกลงกันไม่ได้ ข้าเลยต้องหมุนวงล้อตัดสินเจ้าเอง~'
            : 'งั้นข้าหมุนวงล้อตัดสินเอง ดูจอใหญ่~'}
        </p>
      </div>
    );
  }

  if (isRevealed) {
    return (
      <div className="kp-board kp-trial text-center">
        {scene()}
        <h3 className="kp-hl">ข้ากำลังเปิดซองทีละใบ</h3>
        <p>เงยหน้าดูจอใหญ่เร็ว~</p>
      </div>
    );
  }

  if (isAccused) {
    const voterCount = activeTeams.length - accused.length;
    const voted = Object.values(lms.dareVotes ?? {}).filter(Boolean).length;
    return (
      <div className="kp-board kp-trial text-center">
        {scene()}
        <h3 className="kp-hl">ชีวิตเจ้าอยู่ในมือเพื่อนแล้ว</h3>
        <div className="kp-envelopes">
          {Array.from({ length: Math.max(voterCount, voted) }, (_, i) => (
            <BallotEnvelope key={i} className={i < voted ? '' : 'is-missing'} />
          ))}
        </div>
        <p className="kp-dim">
          {voted === 0 ? 'ยังไม่มีใครส่งซองมาเลย' : `ส่งซองมาแล้ว ${voted} จาก ${voterCount} แก๊ง`}
        </p>
        <GiveMoneyForm
          teams={teams}
          teamId={teamId}
          takers={activeTeams.filter((tid) => tid !== teamId)}
          isOff={isLocked || isTimeUp}
          onGive={onGive}
        />
        {gifts
          .filter((g) => g.from === teamId)
          .map((g) => (
            <p key={g.to} className="kp-dim">
              ให้ {getDisplayTeamLabel(teams[g.to])} ไปแล้ว {g.amount.toLocaleString()} ฿
            </p>
          ))}
      </div>
    );
  }

  if (myVote) {
    const mine = CHOICES.find((c) => c.vote === myVote)!;
    return (
      <div className="kp-board kp-trial text-center">
        <div className="kp-sealed-scene">
          {scene()}
          <BallotEnvelope className="kp-sealed" />
        </div>
        <h3>ปิดผนึกซองแล้ว</h3>
        {received}
        <p className={`kp-inset kp-myvote ${mine.className}`}>
          <ChoiceIcon vote={myVote} /> เจ้าเลือก{mine.name}
        </p>
        <p className="kp-dim">เปลี่ยนใจไม่ได้แล้วนะ แล้วก็อย่าหลุดปากบอกใครล่ะ~</p>
      </div>
    );
  }

  const lean = draft === 'EXECUTE' ? 1 : draft === 'SPARE' ? -1 : 0;
  return (
    <div className="kp-board kp-trial text-center">
      {scene(null, draft === 'EXECUTE' ? 6 : draft === 'SPARE' ? -4 : 0)}
      <h3>จะเอายังไงกับ {names} ดี~</h3>
      {received}
      <div className="kp-fates">
        <div
          className="ex-beam"
          style={{ ...spot(0, 0), '--tilt': `${lean * DRAFT_TILT}deg` } as React.CSSProperties}
        >
          <ScaleBeam />
        </div>
        {CHOICES.map(({ vote, name, effect, className }) => {
          const side = vote === 'EXECUTE' ? 1 : -1;
          return (
            <button
              key={vote}
              type="button"
              aria-pressed={draft === vote}
              disabled={isLocked || isTimeUp}
              onClick={() => setDraft(vote)}
              className={`${className} ${draft === vote ? 'is-on' : draft ? 'is-faded' : ''}`}
            >
              <span
                className="kp-pan"
                style={{ '--sink': side * lean * PAN_SINK } as React.CSSProperties}
              >
                <ScalePan kind={vote} />
                <ChoiceIcon vote={vote} />
                <strong>{name}</strong>
                <small>{effect}</small>
              </span>
            </button>
          );
        })}
      </div>
      <SafeActionButton
        type="button"
        disabled={!draft || isLocked || isTimeUp}
        loadingText="กำลังส่งซองให้ข้า..."
        onClick={() => {
          if (draft && !isTimeUp) onVote(draft);
        }}
        className="kp-cta w-full min-h-[56px] py-3 text-lg"
      >
        {isTimeUp
          ? 'หมดเวลาแล้ว~'
          : draft === 'SPARE'
          ? 'ปล่อยเพื่อนไปเถอะ!'
          : draft === 'EXECUTE'
          ? 'ประหารเลย!'
          : 'เลือกมาก่อนสิ~'}
      </SafeActionButton>
    </div>
  );
};
