import React, { useMemo } from 'react';
import type { RoundConfig, Team, TeamId } from '../types/game';
import {
  buildChronoKillFeedData,
  getChronoBrutalEventMeta,
  getChronoShortUnit,
} from '../logic/chronoLogic';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getReelNumber } from '../logic/cinemaShow';
import { getRoom2Label } from '../logic/stageNames';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getTeamCharSrc } from '../utils/teamCharacter';
import {
  Bomb,
  CinemaHost,
  CinemaHouse,
  FilmScreen,
  FrontRow,
  Marquee,
  Shield,
} from './display/cinemaArt';

interface ChronoTacticalRevealBoardProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
}

const ROW_DELAY_SEC = 0.34;

/** Who threw at whom in 2.2, one row at a time, then what each team is left with. */
export const ChronoTacticalRevealBoard: React.FC<ChronoTacticalRevealBoardProps> = ({
  round,
  teams,
}) => {
  const { feedRows, netImpacts } = useMemo(
    () => buildChronoKillFeedData(round, teams),
    [round, teams]
  );
  const event = getChronoBrutalEventMeta(round.chronoActiveEvent);

  const nameTag = (tid: TeamId) => (
    <>
      <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
      <b data-team={teams[tid]?.number}>{getDisplayTeamLabel(teams[tid])}</b>
    </>
  );

  const columns = feedRows.length > 4 ? 2 : 1;
  const rows = Math.ceil(feedRows.length / columns);
  const resultsDelaySec = Math.min(2.6, feedRows.length * ROW_DELAY_SEC + 0.18);

  return (
    <CinemaHouse>
      <Marquee label={getRoom2Label('CHRONO_SUB2_TRAP', getReelNumber(round))}>
        <h1>ใครโดนบ้างน้า~</h1>
        <span>โดนแล้วยังพลาดไม่เกิน 1 {getChronoShortUnit(round)} ข้าจ่าย 2 เท่า!</span>
        {event && <mark>{event.title}</mark>}
      </Marquee>
      <FilmScreen className="cn-feed-screen">
        {feedRows.length === 0 ? (
          <p>ไม่มีใครปาเลย? รักกันดีจัง น่าเบื่อ~</p>
        ) : (
          <ol
            className="cn-feed"
            style={{ '--rows': rows } as React.CSSProperties}
          >
            {feedRows.map((row, i) => (
              <li key={i} style={{ animationDelay: `${(i * ROW_DELAY_SEC).toFixed(2)}s` }}>
                {nameTag(row.from)}
                {row.kind === 'attack' ? (
                  <>
                    <span>ปา</span>
                    <Bomb />
                    <span>{row.count} ลูกใส่</span>
                    {nameTag(row.to)}
                  </>
                ) : (
                  <>
                    {row.kind !== 'penalty' && <Shield isBroken={row.kind === 'shatter'} />}
                    <span>{row.text}</span>
                  </>
                )}
              </li>
            ))}
          </ol>
        )}
      </FilmScreen>
      <CinemaHost src={KRAMPUS_SPRITES.gavel} speech="แค้นกันมานานสินะ~" />
      <FrontRow
        teams={teams}
        isLit={() => true}
        ticket={(tid, i) => {
          const impact = netImpacts.find((entry) => entry.teamId === tid);
          const hits = impact?.netTraps ?? 0;
          const isElfHelped = round.chronoEventEffects?.some(
            (effect) => effect.type === 'ELF' && effect.teamId === tid
          );
          return (
            <div
              className={`cn-ticket is-late ${hits > 0 ? 'is-hit' : ''}`}
              style={{ animationDelay: `${(resultsDelaySec + i * 0.14).toFixed(2)}s` }}
            >
              <span>{isElfHelped ? 'เอลฟ์โต้รับแทน 1 ลูก' : 'หักโล่แล้ว'}</span>
              <strong>{hits > 0 ? `โดน ${hits} ลูก` : 'ไม่โดนเลย'}</strong>
              <em>{impact?.handicapText}</em>
            </div>
          );
        }}
      />
    </CinemaHouse>
  );
};
