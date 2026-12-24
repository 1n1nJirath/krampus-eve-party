import { ROOM2_PART_NAMES } from '../logic/stageNames';
import React, { useEffect, useRef, useState } from 'react';
import { getActiveTeamIds } from '../data/initialData';
import { RoundConfig, Team, TeamId, TeamSubmission } from '../types/game';
import { getChronoBrutalEventMeta } from '../logic/chronoLogic';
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
  const lastSecRef = useRef(-1);
  const timeUpKeyRef = useRef<string | null>(null);
  const allSubmittedPlayedRef = useRef<string | null>(null);

  const activeTids = getActiveTeamIds(teams);
  const allSubmitted =
    activeTids.length > 0 && activeTids.every((tid) => Boolean(submissions[tid]));

  useEffect(() => {
    if (!allSubmitted) return;
    const key = `${round.id}:traps-all-done`;
    if (allSubmittedPlayedRef.current !== key) {
      allSubmittedPlayedRef.current = key;
      soundFX.playAllTeamsLocked();
    }
  }, [allSubmitted, round.id]);

  useEffect(() => {
    lastSecRef.current = -1;
    soundFX.cancelScheduledCountdown();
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
      const left = computeSecondsLeft(endAt, getAuthoritativeNow());
      setSecondsLeft(left);
      if (left !== lastSecRef.current) {
        lastSecRef.current = left;
        if (left > 0 && left <= 10) soundFX.playCountdownTick(left);
      }
      if (left === 0) {
        const key = `${round.id}:${endAt}`;
        if (timeUpKeyRef.current !== key) {
          timeUpKeyRef.current = key;
          soundFX.playTimeUp();
        }
      }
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
          {allSubmitted ? 'ครบทุกทีมแล้ว มาดูกันว่าใครโดน~' : 'ปาใส่ใครดี? อย่าลืมยกโล่ล่ะ~'}
        </h1>
        <TrapEffects />
      </FilmScreen>
      <CinemaHost
        src={resolveKrampusWithUrgency('hourglass', { isUrgentOrTimeout: isUrgent })}
        speech="ใครเคยแค้นใคร เชิญเลย~"
      />
      <FrontRow
        teams={teams}
        isLit={(tid) => Boolean(submissions[tid])}
        ticket={(tid) => (
          <div className={`cn-status ${submissions[tid] ? 'is-done' : ''}`}>
            {submissions[tid] ? 'เลือกแล้ว' : 'แอบวางแผนอยู่...'}
          </div>
        )}
      />
    </CinemaHouse>
  );
};

/** Before the throwing starts: time to talk it over. */
export const Game22PreThrowDisplay: React.FC<{
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}> = ({ round, teams }) => {
  const activeEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);
  return (
    <CinemaHouse>
      <Marquee label={ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}>
        {activeEvent && <mark>{activeEvent.title}</mark>}
        {activeEvent && <span>{activeEvent.ruleSummary}</span>}
      </Marquee>
      <FilmScreen>
        <h1>เล็งไว้หรือยัง ว่าจะปาใส่ใคร?</h1>
        <p>
          จะปาหรือจะยกโล่ ตกลงกันให้ดี เวลามีไม่มากนะ
          <br />
          เดี๋ยวข้าให้สัญญาณ แล้วกดบนมือถือได้เลย
        </p>
      </FilmScreen>
      <CinemaHost src={KRAMPUS_SPRITES.hourglass} speech="เดี๋ยวได้ปากันแล้ว~" />
      <FrontRow teams={teams} isLit={() => true} />
    </CinemaHouse>
  );
};
