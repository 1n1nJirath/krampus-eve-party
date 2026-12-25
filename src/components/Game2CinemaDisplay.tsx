import React from 'react';
import type { RoundConfig, Team, TeamId, TeamSubmission } from '../types/game';
import { getActiveTeamIds, getChronoNetTraps, scoreChronoTeam } from '../data/initialData';
import {
  describeGuessPay,
  formatChronoRevealAnswer,
  formatChronoValue,
  getChronoBrutalEventMeta,
  getChronoShortUnit,
} from '../logic/chronoLogic';
import { CHRONO_LOSS_PER_UNIT, getGuessRule } from '../logic/money';
import { getRoom2Label } from '../logic/stageNames';
import { resolveKrampusWithUrgency } from '../utils/krampusSprites';
import { useRoundCountdown } from '../utils/useRoundCountdown';
import {
  CinemaHost,
  CinemaHouse,
  describeMoney,
  FilmScreen,
  FrontRow,
  getReelNumber,
  LeaderClock,
  Marquee,
} from './display/cinemaArt';

interface Game2CinemaDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  submissions: Partial<Record<TeamId, TeamSubmission>>;
  getAuthoritativeNow: () => number;
}

/** Big screen while teams guess a year or number in 2.1 and 2.2, and its answer. */
export const Game2CinemaDisplay: React.FC<Game2CinemaDisplayProps> = ({
  round,
  teams,
  submissions,
  getAuthoritativeNow,
}) => {
  const { secondsLeft, isUrgent } = useRoundCountdown(round, getAuthoritativeNow);

  const part = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const isTrapPart = part === 'CHRONO_SUB2_TRAP';
  const isRevealed = round.status === 'REVEALED';
  const isActive = round.status === 'ACTIVE';
  const isQuestionShown = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const unit = getChronoShortUnit(round);
  const event = isTrapPart ? getChronoBrutalEventMeta(round.chronoActiveEvent) : null;
  const questionText = round.questionText || round.title || 'เดาให้ใกล้ที่สุดล่ะ~';

  const getMiss = (tid: TeamId) => Math.abs(Number(submissions[tid]?.value) - round.targetYear);
  const maxDiff = Math.max(
    0,
    ...getActiveTeamIds(teams)
      .map(getMiss)
      .filter((miss) => Number.isFinite(miss))
  );

  const renderTicket = (tid: TeamId) => {
    if (!isRevealed) return null;
    const submission = submissions[tid];
    const miss = getMiss(tid);
    if (!submission || !Number.isFinite(miss)) {
      const fine = round.noAnswerFines?.[tid] ?? 0;
      return (
        <div className="cn-ticket">
          <strong>ไม่ทัน</strong>
          <span>ไม่ยอมตอบ</span>
          <em className={fine ? 'is-bad' : undefined}>{describeMoney(-fine)}</em>
        </div>
      );
    }
    const guess = Number(submission.value);
    const { delta } = scoreChronoTeam(round, tid, guess, maxDiff);
    const isDoubled = isTrapPart && miss <= 1 && delta > 300 && getChronoNetTraps(round, tid) >= 1;
    return (
      <div className={`cn-ticket ${miss === 0 ? 'is-exact' : ''}`}>
        <strong>{formatChronoValue(guess, round)}</strong>
        <span>
          {miss === 0 ? 'ตรงเป๊ะ' : `พลาด ${miss.toLocaleString()} ${unit}`}
        </span>
        <em className={delta < 0 ? 'is-bad' : delta > 0 ? 'is-good' : undefined}>
          {describeMoney(delta)}
          {isDoubled ? ' (2 เท่า)' : ''}
        </em>
      </div>
    );
  };

  const pay = describeGuessPay(round);
  const speech = isRevealed
    ? 'เฉลยแล้ว! ใครมั่วบ้าง~'
    : isActive
    ? isUrgent
      ? 'หมดเวลาแล้วนะ~!'
      : 'เร็วเข้า ข้ารออยู่~'
    : 'พร้อมเดาหรือยัง~';

  return (
    <CinemaHouse isUrgent={isUrgent} className={isRevealed ? 'is-revealed' : ''}>
      <Marquee label={getRoom2Label(part, getReelNumber(round))}>
        <span>ตรงเป๊ะ ได้ 600 ฿</span>
        <span>{pay.near}</span>
        <span>
          {round.chronoActiveEvent === 'DOUBLE_BLOOD'
            ? 'เกินนั้นเสีย คนโดนปาเสีย 2 เท่า'
            : `เกินนั้นเสีย ${CHRONO_LOSS_PER_UNIT} ถึง ${getGuessRule(round).lossMax} ฿`}
        </span>
        {event && <mark>{event.title}</mark>}
      </Marquee>
      {!isRevealed && <LeaderClock seconds={secondsLeft} isUrgent={isUrgent} />}

      <FilmScreen className={isQuestionShown ? '' : 'is-dark'}>
        {isQuestionShown && (
          <>
            <h1 className={questionText.length > 60 ? 'is-long' : undefined}>{questionText}</h1>
            <div className="cn-answer">
              {isRevealed ? formatChronoRevealAnswer(round.targetYear, round) : '????'}
            </div>
          </>
        )}
      </FilmScreen>
      <CinemaHost
        src={resolveKrampusWithUrgency('cinema', {
          isUrgentOrTimeout: isActive && secondsLeft <= 10,
        })}
        speech={speech}
      />

      <FrontRow
        teams={teams}
        isLit={(tid) => Boolean(submissions[tid])}
        ticket={renderTicket}
      />
    </CinemaHouse>
  );
};
