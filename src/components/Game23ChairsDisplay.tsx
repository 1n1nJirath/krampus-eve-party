import React, { useMemo } from 'react';
import type { RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { areChairYearsShown, getChairMoney, getShownChairs } from '../logic/chairShow';
import { formatChronoRevealAnswer, getChronoShortUnit } from '../logic/chronoLogic';
import { getChairHunt, getReelNumber, hideCinemaAnswer } from '../logic/cinemaShow';
import { getRoom2Label } from '../logic/stageNames';
import { resolveKrampusWithUrgency } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { useRoundCountdown } from '../utils/useRoundCountdown';
import {
  CinemaHost,
  CinemaHouse,
  CinemaSeat,
  FilmScreen,
  LeaderClock,
  Marquee,
} from './display/cinemaArt';
import {
  ChairTrick,
  getChairTrickClass,
  TrickScreen,
  useCinemaMoment,
} from './display/CinemaTricks';

interface Game23ChairsDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  getAuthoritativeNow: () => number;
}

/** Big screen of 2.3: the question above ten numbered chairs that match the real ones. */
export const Game23ChairsDisplay: React.FC<Game23ChairsDisplayProps> = ({
  round: liveRound,
  teams,
  getAuthoritativeNow,
}) => {
  const { secondsLeft, isUrgent } = useRoundCountdown(liveRound, getAuthoritativeNow);
  const hunt = useMemo(() => getChairHunt(liveRound), [liveRound]);
  const hasWinner = useMemo(
    () =>
      getShownChairs(liveRound).some((chair) =>
        chair.seated.some((tid) => getChairMoney(liveRound, chair, tid) > 0)
      ),
    [liveRound]
  );
  const moment = useCinemaMoment(liveRound, hasWinner);
  // The chairs keep the secret until the joke is told
  const isSecret = moment.isRunning && !moment.areTicketsOut;
  const round = useMemo(
    () => (isSecret ? hideCinemaAnswer(liveRound) : liveRound),
    [liveRound, isSecret]
  );

  const isRevealed = round.status === 'REVEALED';
  const isActive = round.status === 'ACTIVE';
  const isQuestionShown = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const areNumbersShown = areChairYearsShown(round);
  const unit = getChronoShortUnit(round);
  const chairs = useMemo(() => getShownChairs(round), [round]);
  const [first, last] = [chairs[0], chairs[chairs.length - 1]];
  const absent = TEAM_ORDER.filter((tid) => round.noAnswerFines?.[tid]);
  const questionText = round.questionText || round.title || 'เรื่องนี้เกิดปีไหนนะ?';

  const speech = moment.line
    ? moment.line
    : isRevealed
      ? 'นั่งผิดตัว ข้าเก็บเงินนะ~'
      : isUrgent
        ? 'เร็วเข้า! ใกล้หมดเวลาแล้ว~'
        : isActive
          ? 'วิ่งสิ วิ่ง! ข้านับอยู่นะ~'
          : areNumbersShown
            ? 'เล็งตัวไหนไว้ล่ะ~'
            : isQuestionShown
              ? 'อย่าเพิ่งวิ่งนะ~'
              : 'ยืดขาไว้เลย~';

  return (
    <CinemaHouse isUrgent={isUrgent} className={`cn-chairs ${isRevealed ? 'is-revealed' : ''}`}>
      <Marquee label={getRoom2Label('CHRONO_SUB3_FAST_FINGER', getReelNumber(round))}>
        <span>ตรงเป๊ะ ได้ 1,000 ฿</span>
        <span>พลาดไม่เกิน 2 {unit} ได้ 400 ฿</span>
        <span>ยิ่งมั่วยิ่งเสียเยอะ</span>
      </Marquee>
      {!moment.show && <LeaderClock seconds={secondsLeft} isUrgent={isUrgent} />}

      {isSecret ? (
        <TrickScreen round={liveRound} moment={moment} questionText={questionText} fake={0} />
      ) : (
        <FilmScreen className={isQuestionShown ? '' : 'is-dark'}>
          {isQuestionShown && (
            <>
              <h1 className={questionText.length > 60 ? 'is-long' : undefined}>{questionText}</h1>
              {isRevealed && (
                <div className="cn-answer">{formatChronoRevealAnswer(round.targetYear, round)}</div>
              )}
            </>
          )}
        </FilmScreen>
      )}
      <CinemaHost
        src={resolveKrampusWithUrgency(isActive && areNumbersShown ? 'chase' : 'cinema', {
          isUrgentOrTimeout: isUrgent,
        })}
        speech={speech}
      />

      {isRevealed && absent.length > 0 && (
        <p className="cn-absent">
          {absent.map((tid) => (
            <span key={tid}>
              <b data-team={teams[tid].number}>{getDisplayTeamLabel(teams[tid])}</b> ไม่ได้นั่ง เสีย{' '}
              {round.noAnswerFines?.[tid]?.toLocaleString()} ฿
            </span>
          ))}
        </p>
      )}
      {areNumbersShown && !isRevealed && !moment.isRunning && (
        <div className="cn-ends">
          <span className={first.seated.length ? 'is-gone' : ''}>ซ้ายสุด {first.year}</span>
          <span className={last.seated.length ? 'is-gone' : ''}>ขวาสุด {last.year}</span>
        </div>
      )}

      <footer className="cn-ten">
        {chairs.map((chair) => {
          const { number, year, isYearShown, seated, miss, look } = chair;
          return (
            <div
              key={year}
              className={`cn-chair ${look} ${seated.length ? 'is-taken' : ''} ${getChairTrickClass(moment, hunt, number - 1)}`}
            >
              {seated.length > 0 && (
                <div className="cn-tags" data-count={seated.length}>
                  {seated.map((tid) => {
                    const change = getChairMoney(round, chair, tid);
                    return (
                      <div key={tid} className={isRevealed && change < 0 ? 'is-bad' : undefined}>
                        <b data-team={teams[tid]?.number}>{getDisplayTeamLabel(teams[tid])}</b>
                        {isRevealed &&
                          `${change > 0 ? 'ได้' : 'เสีย'} ${Math.abs(change).toLocaleString()} ฿`}
                      </div>
                    );
                  })}
                </div>
              )}
              <CinemaSeat
                plate={
                  <>
                    <small>{number}</small>
                    <strong>{isYearShown ? year : '?'}</strong>
                    {isRevealed && miss <= 2 && (
                      <em>{miss === 0 ? 'ตรงเป๊ะ' : `พลาด ${miss} ${unit}`}</em>
                    )}
                  </>
                }
              >
                <div className="cn-sitters" data-count={seated.length}>
                  {seated.map((tid) => (
                    <img key={tid} src={getTeamCharSrc(teams[tid], tid)} alt="" />
                  ))}
                </div>
              </CinemaSeat>
            </div>
          );
        })}
      </footer>
      {isSecret && <ChairTrick moment={moment} hunt={hunt} />}
    </CinemaHouse>
  );
};
