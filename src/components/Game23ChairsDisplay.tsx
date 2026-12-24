import React, { useMemo } from 'react';
import type { RoundConfig, Team, TeamId } from '../types/game';
import { getDisplayTeamLabel, getNormalizedChairAssignments } from '../logic/adminFlowLogic';
import {
  calculateSingleChronoChairDelta,
  formatChronoRevealAnswer,
  getChronoShortUnit,
} from '../logic/chronoLogic';
import { getRoom2Label } from '../logic/stageNames';
import { resolveKrampusWithUrgency } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { useRoundCountdown } from '../utils/useRoundCountdown';
import {
  CinemaHost,
  CinemaHouse,
  CinemaSeat,
  FilmScreen,
  getReelNumber,
  LeaderClock,
  Marquee,
} from './display/cinemaArt';

interface Game23ChairsDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  getAuthoritativeNow: () => number;
}

const CHAIR_COUNT = 10;

/** Big screen of 2.3: the question above ten numbered chairs that match the real ones. */
export const Game23ChairsDisplay: React.FC<Game23ChairsDisplayProps> = ({
  round,
  teams,
  getAuthoritativeNow,
}) => {
  const { secondsLeft, isUrgent } = useRoundCountdown(round, getAuthoritativeNow);

  const isRevealed = round.status === 'REVEALED';
  const isActive = round.status === 'ACTIVE';
  const isQuestionShown = round.status !== 'IDLE' || Boolean(round.questionPreviewOpen);
  const areNumbersShown = round.status !== 'IDLE' || Boolean(round.game23ChoicesRevealed);
  const isEndsOnly = round.offlineChairMode === 'anchors_only';
  const unit = getChronoShortUnit(round);
  const firstYear = round.yearMin ?? (round.yearUnit === 'BE' ? 2533 : 1990);
  const lastYear = firstYear + CHAIR_COUNT - 1;
  const assignments = useMemo(() => getNormalizedChairAssignments(round), [round]);
  const questionText = round.questionText || round.title || 'เรื่องนี้เกิดปีไหนนะ?';

  const speech = isRevealed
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
      {!isRevealed && <LeaderClock seconds={secondsLeft} isUrgent={isUrgent} />}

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
      <CinemaHost
        src={resolveKrampusWithUrgency(isActive && areNumbersShown ? 'chase' : 'cinema', {
          isUrgentOrTimeout: isUrgent,
        })}
        speech={speech}
      />

      {areNumbersShown && !isRevealed && (
        <div className="cn-ends">
          <span>ซ้ายสุด {firstYear}</span>
          <span>ขวาสุด {lastYear}</span>
        </div>
      )}

      <footer className="cn-ten">
        {Array.from({ length: CHAIR_COUNT }, (_, i) => {
          const year = firstYear + i;
          const miss = Math.abs(year - round.targetYear);
          const isEnd = i === 0 || i === CHAIR_COUNT - 1;
          const isYearShown = areNumbersShown && (isRevealed || !isEndsOnly || isEnd);
          const seated = isRevealed ? assignments[i] || [] : [];
          const { delta } = calculateSingleChronoChairDelta(year, round.targetYear);
          const look = !isRevealed ? '' : miss === 0 ? 'is-exact' : miss <= 2 ? 'is-near' : 'is-far';

          return (
            <div key={year} className={`cn-chair ${look}`}>
              {seated.length > 0 && (
                <div className="cn-tags" data-count={seated.length}>
                  {seated.map((tid) => {
                    const change =
                      delta < 0 && tid === round.elfHalfLossTeamId ? delta / 2 : delta;
                    return (
                      <div key={tid} className={change < 0 ? 'is-bad' : undefined}>
                        <b data-team={teams[tid]?.number}>{getDisplayTeamLabel(teams[tid])}</b>
                        {change > 0 ? 'ได้' : 'เสีย'} {Math.abs(change).toLocaleString()} ฿
                      </div>
                    );
                  })}
                </div>
              )}
              <CinemaSeat
                plate={
                  <>
                    <small>{i + 1}</small>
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
    </CinemaHouse>
  );
};
