import React, { useEffect, useRef } from 'react';
import type { ChoiceOption, RoundConfig, Team, TeamId } from '../../types/game';
import { TEAM_ORDER, getSuggestedSafeRange } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import {
  getPollMineTargetRange,
  getPollMineTargetText,
  getPollMineTurnRounds,
  isPollMineWaitMode,
} from '../../logic/pollMine';
import { DOOR_CURSE_SECONDS, canBetOnDoor } from '../../logic/doorPranks';
import { getRoom1Label } from '../../logic/stageNames';
import { resolveKrampusWithUrgency } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { soundFX } from '../../utils/sound';
import { useBeats } from '../../utils/useBeats';
import { useDoorKnock, useHeldValue } from '../../utils/useDoorKnock';
import { CountdownTimer } from '../CountdownTimer';
import { ChoiceEmblem } from './ChoiceEmblem';
import {
  DoorChains,
  DoorDefs,
  DoorFrame,
  DoorInside,
  DoorLeaf,
  DoorLeafAjar,
  DoorSvg,
  HallWall,
  Torches,
} from './doorArt';
import { Nail, Paper } from './gateParts';

/** Round messages start with an emoji, which the phones show and the big screen leaves out. */
export function withoutLeadingEmoji(text: string): string {
  return text.replace(/^[^\p{L}\p{N}]+/u, '');
}

/** A room label such as "โถงสิบสองประตู · เคาะเบา ๆ ก่อนนะ", set as two parts. */
export const RoomKicker: React.FC<{ label: string }> = ({ label }) => (
  <div className="dr-kicker">
    {label.split(' · ').map((part) => (
      <span key={part}>{part}</span>
    ))}
  </div>
);

interface RoomDoorProps {
  choice: ChoiceOption;
  index: number;
  isOpen: boolean;
  isGood: boolean;
  isClaimed: boolean;
  /** The last round has logos on the doors and no letters */
  isLogoRound: boolean;
  isContentHidden: boolean;
  isFullReveal: boolean;
  opener?: TeamId;
  teams: Record<TeamId, Team>;
}

const RoomDoor: React.FC<RoomDoorProps> = ({
  choice,
  index,
  isOpen,
  isGood,
  isClaimed,
  isLogoRound,
  isContentHidden,
  isFullReveal,
  opener,
  teams,
}) => {
  const hasEmblem = isLogoRound || Boolean(choice.logoUrl);

  if (isOpen) {
    return (
      <div className={`dr-door is-open ${isGood ? 'is-good' : 'is-trap'}`}>
        <DoorSvg>
          <DoorInside look={isGood ? 'good' : 'trap'} />
          <DoorLeafAjar />
          <DoorFrame />
        </DoorSvg>
        <div className="dr-doorway">
          <div className="dr-rank">{choice.rank ? `ที่ ${choice.rank}` : choice.key}</div>
          {!isGood && !isLogoRound && <div className="dr-trap-tag">กับดัก</div>}
          <div className="dr-visitor">
            {opener ? (
              <>
                <img src={getTeamCharSrc(teams[opener], opener)} alt="" />
                <span data-team={teams[opener]?.number}>{getDisplayTeamLabel(teams[opener])}</span>
              </>
            ) : isFullReveal ? (
              <small>ไม่มีใครกล้าเปิด</small>
            ) : null}
          </div>
          <div className="dr-doormat">{choice.label}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`dr-door ${isClaimed ? 'is-claimed' : ''}`}>
      <DoorSvg>
        <DoorLeaf variant={index} />
        {isClaimed && <DoorChains isLow />}
        <DoorFrame />
      </DoorSvg>
      {!isLogoRound && <div className="dr-letter">{choice.key}</div>}
      {!isContentHidden && (
        <div className={`dr-note ${hasEmblem ? 'has-emblem' : ''}`}>
          <Paper w={12} h={7} seed={index + 20} />
          <Nail />
          {hasEmblem && <ChoiceEmblem choice={choice} />}
          <span className={choice.label.length > 34 ? 'is-long' : undefined}>{choice.label}</span>
        </div>
      )}
      {isClaimed && <div className="dr-claimed-tag">เลือกแล้ว</div>}
    </div>
  );
};

/** Who opens a door when, round by round. */
const TurnTokens: React.FC<{ round: RoundConfig; teams: Record<TeamId, Team> }> = ({
  round,
  teams,
}) => {
  const current = round.status === 'REVEALED' ? Infinity : round.snakeDraftIndex ?? 0;
  const eliminated = new Set(round.pollMineEliminatedTeams || []);
  return (
    <div className="dr-turns" aria-label="ลำดับการเปิดประตู">
      {getPollMineTurnRounds(round.snakeDraftOrder || []).map((teamIds, r) => (
        <div key={r}>
          <span>รอบ {r + 1}</span>
          {teamIds.map((tid, i) => {
            const turn = r * teamIds.length + i;
            const state = eliminated.has(tid)
              ? 'is-out'
              : turn === current
              ? 'is-now'
              : turn < current
              ? 'is-past'
              : '';
            return (
              <b key={tid} className={state} data-team={teams[tid]?.number}>
                {teams[tid]?.number}
              </b>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** When Krampus starts and stops whispering, in ms after a turn begins. */
const WHISPER_MS = [5000, 12000];
const WHISPERS = ['บานนั้นไง', 'ข้าแอบดูมาแล้ว', 'เชื่อข้าสักครั้ง', 'ข้าเคยโกหกเหรอ'];

/** He names a door, right or wrong. */
const Whisper: React.FC<{ round: RoundConfig }> = ({ round }) => {
  const turn = round.snakeDraftIndex ?? 0;
  const door = round.choices.find((c) => c.key === round.doorWhisper);
  const isTalking = useBeats(door ? `${round.id}-${turn}` : null, WHISPER_MS) === 1;
  useEffect(() => {
    if (isTalking) soundFX.play('trick-snigger');
  }, [isTalking]);
  if (!isTalking || !door) return null;
  const name = round.eightDoorsSubRound === 'SUB3_POLARITY' ? door.label : `บาน ${door.key}`;
  return (
    <div className="dr-whisper">
      <strong>{name}</strong> {WHISPERS[turn % WHISPERS.length]}~
    </div>
  );
};

const TeamRow: React.FC<{
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  activeTeamId: TeamId | null;
  eliminatedTeams?: TeamId[];
}> = ({ round, teams, activeTeamId, eliminatedTeams = [] }) => (
  <>
    {TEAM_ORDER.map((tid) => {
      const team = teams[tid];
      const isOut = eliminatedTeams.includes(tid);
      const isNow = activeTeamId === tid && !isOut;
      return (
        <div key={tid} className={`dr-team ${isNow ? 'is-now' : ''} ${isOut ? 'is-out' : ''}`}>
          <img src={getTeamCharSrc(team, tid)} alt="" />
          <div>
            <strong>{getDisplayTeamLabel(team)}</strong>
            {isOut ? <em>ไฟหมด ตายทันที</em> : <Torches count={team?.shields ?? 0} />}
          </div>
          {isNow && <span className="dr-now-tag">ตาพวกเจ้าแล้ว!</span>}
          {canBetOnDoor(round, tid) && round.doorBets?.[tid] && <span className="dr-bet-tag">ทายแล้ว</span>}
        </div>
      );
    })}
  </>
);

interface DoorsRoomDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  isUrgent: boolean;
}

/** Big screen for all three rounds of the twelve-door hall. */
export const DoorsRoomDisplay: React.FC<DoorsRoomDisplayProps> = (props) => {
  // While somebody knocks, the hall and everybody's torches stay as they were
  const isKnocking = useDoorKnock(props.round);
  const { round, teams, isUrgent } = useHeldValue(props, isKnocking);

  // Single doors are knocked on in PollMineDoorRevealOverlay; here the whole hall opens at once
  const isAllOpening = props.round.pollMineTurnPhase === 'QUESTION_REVEAL';
  const isAllOpen = isAllOpening && !isKnocking;
  const wasAllOpenRef = useRef(isAllOpen);
  useEffect(() => {
    if (isAllOpen && !wasAllOpenRef.current) soundFX.play('doors-open');
    wasAllOpenRef.current = isAllOpen;
  }, [isAllOpen]);
  useEffect(() => {
    if (!isAllOpening || !isKnocking) return;
    soundFX.startKnock();
    return () => soundFX.stopKnock();
  }, [isAllOpening, isKnocking]);

  const subRound = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
  if (round.pollMineTurnPhase === 'GAME1_SUMMARY') {
    return <DoorsSummary round={round} teams={teams} />;
  }

  const isLogoRound = subRound === 'SUB3_POLARITY';
  const questionNumber = isLogoRound ? 3 : subRound === 'SUB2_SNAKE_DRAFT' ? 2 : 1;
  const isRevealed = round.status === 'REVEALED';
  const isQuestionShown = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const target =
    subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT'
      ? getPollMineTargetRange(subRound)
      : getSuggestedSafeRange(round.choiceCount, subRound);
  const goodMin = round.safeRankMin ?? target.min;
  const goodMax = round.safeRankMax ?? target.max;

  const order = round.snakeDraftOrder || [];
  const turn = round.snakeDraftIndex ?? 0;
  const isWaitingForReveal =
    isPollMineWaitMode(round) && round.pollMineTurnPhase === 'AWAITING_NEXT_TURN';
  const activeTeamId =
    round.status === 'ACTIVE' && !isWaitingForReveal ? order[turn] ?? null : null;

  const picks = round.snakeDraftPicks || [];
  const feedback = isLogoRound ? round.pollMineLastFeedback : null;
  const winners = isRevealed && isLogoRound ? round.pollMineWinnerTeamIds ?? [] : [];

  const rule = isLogoRound
    ? 'เปิดเรียงจากอันดับ 12 ห้ามข้าม เปิดถูกได้ 100 ฿ เปิดผิดเสียไฟ 1 ดวง'
    : round.pollMineTrapExhausted
    ? 'โดนกับดักครบ 7 บาน! ข้าริบแก๊งละ 200 ฿'
    : `${getPollMineTargetText(subRound)} ข้าให้คิดตาละ ${round.durationSeconds} วิ`;

  const turnText = isWaitingForReveal
    ? isKnocking
      ? 'มีอะไรอยู่หลังประตูน่ะ!'
      : 'เลือกครบแล้ว รอข้าเปิด~'
    : activeTeamId
    ? `ตาของ ${getDisplayTeamLabel(teams[activeTeamId])}`
    : round.status === 'IDLE'
    ? round.questionPreviewOpen
      ? 'อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~'
      : 'ใครจะเปิดก่อนนะ~'
    : 'จบข้อแล้ว';

  const choices = round.choices.slice(0, round.choiceCount);
  const questionText = round.questionText || round.title;
  const hasLowTorch = TEAM_ORDER.some((tid) => (teams[tid]?.shields ?? 3) <= 1);
  const pose = isRevealed ? 'gold' : isLogoRound || hasLowTorch ? 'lantern' : 'key';

  return (
    <div className={`dr ${isKnocking ? 'is-knocking' : ''}`}>
      <DoorDefs />
      <HallWall />
      <div className="dr-stage">
        <header className="dr-head">
          <div className="dr-sign">
            <RoomKicker label={getRoom1Label(questionNumber)} />
            <h1 className={questionText.length > 62 ? 'is-long' : undefined}>
              {isQuestionShown ? questionText : '\u00a0'}
            </h1>
            <p>
              {winners.length > 0 ? (
                <strong>
                  {winners.length > 1 ? 'รอดจากโถงนี้ไปได้ด้วยกัน' : 'รอดจากโถงนี้ไปได้'}{' '}
                  {winners.map((tid) => getDisplayTeamLabel(teams[tid])).join(' และ ')}
                </strong>
              ) : feedback ? (
                <strong className={feedback.isSafe ? '' : 'is-bad'}>
                  {getDisplayTeamLabel(teams[feedback.teamId])}{' '}
                  {withoutLeadingEmoji(feedback.message)}
                </strong>
              ) : (
                rule
              )}
            </p>
          </div>
          <div className="dr-turn-sign">
            <strong className={turnText.length > 18 ? 'is-long' : undefined}>{turnText}</strong>
            {activeTeamId && round.doorCurse?.isRunning && (
              <em className="is-cursed">
                {getDisplayTeamLabel(teams[round.doorCurse.by])} สาปไว้! มีแค่ {DOOR_CURSE_SECONDS} วิ
              </em>
            )}
            {isLogoRound && activeTeamId && (
              <em>หาอันดับ {round.pollMineExpectedRank ?? 12}</em>
            )}
            <TurnTokens round={round} teams={teams} />
          </div>
          {!isRevealed && <CountdownTimer skin="room" />}
        </header>

        <div className="dr-doors" data-count={round.choiceCount > 8 ? 12 : 8}>
          {choices.map((choice, index) => {
            const pick = isLogoRound ? undefined : picks.find((p) => p.doorKey === choice.key);
            const isOpen = Boolean(choice.isOpened) || (isLogoRound && isRevealed);
            const rank = choice.rank ?? round.choiceCount;
            return (
              <RoomDoor
                key={choice.key}
                choice={choice}
                index={index}
                isOpen={isOpen}
                isGood={
                  isLogoRound ? Boolean(choice.isOpened) : rank >= goodMin && rank <= goodMax
                }
                isClaimed={!isOpen && Boolean(pick)}
                isLogoRound={isLogoRound}
                isContentHidden={!isQuestionShown}
                isFullReveal={isRevealed}
                opener={choice.openedByTeamId || pick?.teamId}
                teams={teams}
              />
            );
          })}
        </div>

        <footer className="dr-floor">
          <TeamRow
            round={round}
            teams={teams}
            activeTeamId={activeTeamId}
            eliminatedTeams={round.pollMineEliminatedTeams}
          />
          {activeTeamId && <Whisper round={round} />}
          <img
            className="dr-host"
            src={resolveKrampusWithUrgency(pose, { isUrgentOrTimeout: isUrgent })}
            alt=""
          />
        </footer>
      </div>
    </div>
  );
};

function describeChange(delta: number): string {
  if (delta > 0) return `ได้เพิ่ม ${delta.toLocaleString()} ฿ จากเดิม`;
  if (delta < 0) return `เสียไป ${Math.abs(delta).toLocaleString()} ฿ จากเดิม`;
  return 'เท่าเดิม';
}

/** After each question: every team in a doorway with its torches and money. */
const DoorsSummary: React.FC<{ round: RoundConfig; teams: Record<TeamId, Team> }> = ({
  round,
  teams,
}) => {
  const subRound = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const isLastQuestion = subRound === 'SUB3_POLARITY';
  const winners = isLastQuestion ? round.pollMineWinnerTeamIds ?? [] : [];

  const title = isLastQuestion
    ? winners.length > 0
      ? `รอดจากข้าไปได้${winners.length > 1 ? 'ด้วยกัน' : ''} ${winners
          .map((tid) => getDisplayTeamLabel(teams[tid]))
          .join(' และ ')}`
      : 'ใครรอดจากห้องแรกบ้าง?'
    : round.pollMineTrapExhausted
    ? 'โดนกับดักครบ 7 บาน ข้าริบแก๊งละ 200 ฿'
    : 'ใครรวย ใครไฟใกล้หมดน้า~';

  return (
    <div className="dr">
      <DoorDefs />
      <HallWall />
      <div className="dr-stage dr-summary">
        <div className="dr-sign">
          <div className="dr-kicker">ปิดประตูก่อน ข้าจะนับศพ</div>
          <h1>{title}</h1>
        </div>
        <div className="dr-results">
          {TEAM_ORDER.map((tid, i) => {
            const team = teams[tid];
            const isOut = Boolean(round.pollMineEliminatedTeams?.includes(tid));
            const isWinner = winners.includes(tid);
            const coins = team?.coins ?? 0;
            const start = round.pollMineStartCoins?.[tid];
            return (
              <div
                key={tid}
                className={`dr-result ${isOut ? 'is-out' : ''} ${isWinner ? 'is-winner' : ''}`}
              >
                <DoorSvg>
                  <DoorInside look={isWinner ? 'good' : 'plain'} />
                  <DoorFrame />
                </DoorSvg>
                {isWinner && <span className="dr-now-tag">รอดจากโถงนี้ไปได้</span>}
                <img src={getTeamCharSrc(team, tid)} alt="" />
                <div className="dr-bill">
                  <Paper w={20} h={14} seed={i + 40} />
                  <Nail />
                  <h2>{getDisplayTeamLabel(team)}</h2>
                  {isOut ? <em>ไม่รอด</em> : <Torches count={team?.shields ?? 0} />}
                  <strong>
                    <small>สุทธิ</small> {coins.toLocaleString()} ฿
                  </strong>
                  {typeof start === 'number' && (
                    <p className={coins < start ? 'is-loss' : coins > start ? 'is-gain' : undefined}>
                      {describeChange(coins - start)}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="dr-next">
          {isLastQuestion
            ? 'ออกจากห้องแรกได้แล้วสินะ... ยังเหลืออีก 3 ห้องนะ~'
            : subRound === 'SUB2_SNAKE_DRAFT'
            ? 'ข้อต่อไป ข้าสลับคิวใหม่ทุกรอบ'
            : 'ข้อต่อไป แก๊ง 4 เปิดก่อน'}
        </p>
      </div>
    </div>
  );
};
