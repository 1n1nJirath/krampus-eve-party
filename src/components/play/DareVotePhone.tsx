import React, { useState } from 'react';
import type { LastManStandingState, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getAccused, type DareVote } from '../../logic/dareShow';
import { ELF_BLOCKED_HEART_TEXT } from '../../logic/elfAuction';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { SafeActionButton } from '../SafeActionButton';
import { BallotEnvelope } from '../display/dareArt';
import { withoutLeadingEmoji } from '../display/DoorsRoomDisplay';
import { AxeIcon, CandleIcon } from '../display/gallowsIcons';
import { RoomIcon } from './RoomIcon';

const CHOICES: Array<{ vote: DareVote; name: string; effect: string; className: string }> = [
  { vote: 'SPARE', name: 'ไว้ชีวิต', effect: 'เพื่อนได้ 150 ฿', className: 'kp-good' },
  { vote: 'EXECUTE', name: 'ประหาร', effect: 'เพื่อนเสียหัวใจ 1 ดวง', className: 'kp-bad' },
];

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
}) => {
  const [draft, setDraft] = useState<DareVote | null>(null);
  const accused = getAccused(lms, activeTeams);
  const isAccused = accused.includes(teamId);
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL';
  const names = accused.map((tid) => getDisplayTeamLabel(teams[tid])).join(' กับ ') || 'เพื่อน';
  const myVote = lms.dareVotes?.[teamId];

  const cell = (className = '') => (
    <div className={`kp-cell ${className}`}>
      <span className="kp-cell-axe">
        <AxeIcon />
      </span>
      {(isAccused ? [teamId] : accused).map((tid) => (
        <img key={tid} src={getTeamCharSrc(teams[tid], tid)} alt="" />
      ))}
      <i aria-hidden="true" />
    </div>
  );

  if (isRevealed && !isShowRunning) {
    const fate = accused.map((tid) => lms.dareTieBreakResults?.[tid]).find(Boolean);
    const isExecuted = fate === 'EXECUTE';
    const isSavedByElf = isExecuted && isAccused && lms.elfBlockedTeamId === teamId;
    const isGood = !isExecuted || isSavedByElf;
    return (
      <div className="kp-board kp-trial text-center">
        {cell(isGood ? 'is-free' : 'is-chopped')}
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
        <RoomIcon name="wheel" className={isRevealed ? 'is-turning' : ''} />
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
        {cell()}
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
        {cell('is-large')}
        <h3 className="kp-hl">ชีวิตเจ้าอยู่ในมือเพื่อนแล้ว</h3>
        <p>ยิ้มหวาน ๆ อ้อนเพื่อนไว้สิ เผื่อเขาใจอ่อน~</p>
        <div className="kp-envelopes">
          {Array.from({ length: Math.max(voterCount, voted) }, (_, i) => (
            <BallotEnvelope key={i} className={i < voted ? '' : 'is-missing'} />
          ))}
        </div>
        <p className="kp-dim">
          {voted === 0 ? 'ยังไม่มีใครส่งซองมาเลย' : `ส่งซองมาแล้ว ${voted} จาก ${voterCount} แก๊ง`}
        </p>
      </div>
    );
  }

  if (myVote) {
    const mine = CHOICES.find((c) => c.vote === myVote)!;
    return (
      <div className="kp-board kp-trial text-center">
        <BallotEnvelope className="kp-sealed" />
        <h3>ปิดผนึกซองแล้ว</h3>
        <p className={`kp-inset kp-myvote ${mine.className}`}>
          <ChoiceIcon vote={myVote} /> เจ้าเลือก{mine.name}
        </p>
        <p className="kp-dim">เปลี่ยนใจไม่ได้แล้วนะ แล้วก็อย่าหลุดปากบอกใครล่ะ~</p>
      </div>
    );
  }

  return (
    <div className="kp-board kp-trial text-center">
      {cell()}
      <h3>จะเอายังไงกับ {names} ดี~</h3>
      <div className="kp-fates">
        {CHOICES.map(({ vote, name, effect, className }) => (
          <button
            key={vote}
            type="button"
            aria-pressed={draft === vote}
            disabled={isLocked || isTimeUp}
            onClick={() => setDraft(vote)}
            className={`kp-choice ${className} ${draft === vote ? 'is-on' : draft ? 'is-faded' : ''}`}
          >
            <ChoiceIcon vote={vote} />
            <strong>{name}</strong>
            <small>{effect}</small>
          </button>
        ))}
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
