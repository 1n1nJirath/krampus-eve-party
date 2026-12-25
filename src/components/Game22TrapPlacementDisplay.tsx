import { ROOM2_PART_NAMES } from '../logic/stageNames';
import React, { useEffect, useRef, useState } from 'react';
import { getActiveTeamIds } from '../data/initialData';
import { RoundConfig, Team, TeamId, TeamSubmission } from '../types/game';
import { getChronoBrutalEventMeta, shouldSpinChronoEventBeforeQuestion } from '../logic/chronoLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { KRAMPUS_SPRITES, resolveKrampusWithUrgency } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import {
  CinemaHost,
  CinemaHouse,
  FilmScreen,
  FrontRow,
  LeaderClock,
  Marquee,
  TrapEffects,
} from './display/cinemaArt';

interface Game22TrapPlacementDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  submissions: Partial<Record<TeamId, TeamSubmission>>;
  getAuthoritativeNow: () => number;
}

export const Game22TrapPlacementDisplay: React.FC<Game22TrapPlacementDisplayProps> = ({
  round,
  teams,
  submissions,
  getAuthoritativeNow,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds || 25);
  const allSubmittedPlayedRef = useRef<string | null>(null);

  const activeTids = getActiveTeamIds(teams);
  const allSubmitted =
    activeTids.length > 0 && activeTids.every((tid) => Boolean(submissions[tid]));

  useEffect(() => {
    if (!allSubmitted) return;
    const key = `${round.id}:traps-all-done`;
    if (allSubmittedPlayedRef.current !== key) {
      allSubmittedPlayedRef.current = key;
      soundFX.play('all-locked', { delayMs: 200 });
    }
  }, [allSubmitted, round.id]);

  useEffect(() => {
    if (
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      allSubmitted ||
      (!round.timerEndAt && !round.timerStartedAt)
    ) {
      setSecondsLeft(
        allSubmitted
          ? 0
          : round.timerRemainingMs !== null
          ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
          : round.durationSeconds || 25
      );
      return;
    }
    const endAt =
      typeof round.timerEndAt === 'number'
        ? round.timerEndAt
        : (round.timerStartedAt as number) + (round.durationSeconds || 25) * 1000;
    const tick = () => {
      setSecondsLeft(computeSecondsLeft(endAt, getAuthoritativeNow()));
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [
    round.id,
    round.status,
    round.isTimerRunning,
    round.timerEndAt,
    round.timerStartedAt,
    round.timerRemainingMs,
    round.durationSeconds,
    allSubmitted,
    getAuthoritativeNow,
  ]);

  const activeEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);
  const isUrgent =
    round.status === 'ACTIVE' &&
    round.isTimerRunning !== false &&
    !allSubmitted &&
    secondsLeft > 0 &&
    secondsLeft <= 10;

  return (
    <CinemaHouse isUrgent={isUrgent}>
      <Marquee label={ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}>
        {activeEvent && <mark>{activeEvent.title}</mark>}
        {activeEvent && <span>{activeEvent.ruleSummary}</span>}
      </Marquee>
      <LeaderClock seconds={secondsLeft} isUrgent={isUrgent} />
      <FilmScreen>
        <h1>
          {allSubmitted ? 'ครบทุกแก๊งแล้ว มาดูกันว่าใครโดน~' : 'ปาใส่ใครดี? อย่าลืมยกโล่ล่ะ~'}
        </h1>
        <TrapEffects />
      </FilmScreen>
      <CinemaHost
        src={resolveKrampusWithUrgency('hourglass', { isUrgentOrTimeout: isUrgent })}
        speech="ใครเคยแค้นใคร เชิญเลย~"
      />
      {/* Never show who has chosen: the others would know whom to hit before they can react */}
      <FrontRow teams={teams} isLit={() => true} />
    </CinemaHouse>
  );
};

/** Before the throwing starts: time to talk it over. */
export const Game22PreThrowDisplay: React.FC<{
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}> = ({ round, teams }) => {
  const activeEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);
  const isEventLast = !shouldSpinChronoEventBeforeQuestion(round);
  return (
    <CinemaHouse>
      <Marquee label={ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}>
        {activeEvent && <mark>{activeEvent.title}</mark>}
        {activeEvent && <span>{activeEvent.ruleSummary}</span>}
      </Marquee>
      <FilmScreen>
        {isEventLast ? (
          <>
            <h1>ข้อสุดท้าย ข้าสลับลำดับ!</h1>
            <ol className="cn-order">
              <li>
                <strong>ปากับดัก</strong>
                <span>เลือกให้ดี ยังไม่รู้กติกาพิเศษนะ</span>
              </li>
              <li>
                <strong>จับฉลาก</strong>
                <span>กติกาพิเศษเพิ่งโผล่ แก้อะไรไม่ได้แล้ว</span>
              </li>
              <li>
                <strong>สรุปผล</strong>
                <span>มาดูกันว่าใครโดนไปเท่าไหร่</span>
              </li>
            </ol>
          </>
        ) : (
          <>
            <h1>เล็งไว้หรือยัง ว่าจะปาใส่ใคร?</h1>
            <p>
              จะปาหรือจะยกโล่ ตกลงกันให้ดี เวลามีไม่มากนะ
              <br />
              เดี๋ยวข้าให้สัญญาณ แล้วกดบนมือถือได้เลย
            </p>
          </>
        )}
      </FilmScreen>
      <CinemaHost src={KRAMPUS_SPRITES.hourglass} speech="เดี๋ยวได้ปากันแล้ว~" />
      <FrontRow teams={teams} isLit={() => true} />
    </CinemaHouse>
  );
};
