import React from 'react';
import type { LastManStandingState, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { ELF_SAVED_HEART, MinigameHeader, Prisoner } from './gallowsArt';
import { CoinsIcon } from './gallowsIcons';

interface StageProps {
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
}

const isOnFloor = (lms: LastManStandingState, tid: TeamId) =>
  !lms.teamStates?.[tid]?.isGhost && Boolean(lms.teamStates?.[tid]?.inKillingFloor);

export const SplitOrStealStage: React.FC<StageProps> = ({ lms, teams, activeTeams }) => {
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL';
  const outcome = lms.splitStealOutcome;
  const players = activeTeams.filter((tid) =>
    isRevealed ? Boolean(lms.splitStealPicks?.[tid]) : isOnFloor(lms, tid)
  );
  const guessers =
    isRevealed && outcome
      ? activeTeams.filter((tid) => lms.splitStealPredictions?.[tid] === outcome)
      : [];

  const describeResult = (tid: TeamId): { text: string; isGood: boolean } => {
    if (outcome === 'ALL_SPLIT') {
      return { text: players.length >= 3 ? 'ได้ 100 ฿' : 'ได้ 150 ฿', isGood: true };
    }
    if (lms.elfBlockedTeamId === tid) return { text: ELF_SAVED_HEART, isGood: true };
    if (outcome === 'MIXED' && lms.splitStealPicks?.[tid] === 'STEAL') {
      return { text: 'ได้ 300 ฿', isGood: true };
    }
    return { text: 'เสียหัวใจ 1 ดวง', isGood: false };
  };

  return (
    <>
      <MinigameHeader
        title="แบ่ง หรือ แย่ง"
        line={isRevealed ? 'ใครใจดำบ้าง มาดูกัน~' : 'มีเงินกองกลาง 300 ฿ จะแบ่งกันดี ๆ หรือจะแย่ง~'}
      />
      <div className="gl-players">
        {players.map((tid) => {
          const pick = lms.splitStealPicks?.[tid];
          const result = describeResult(tid);
          return (
            <Prisoner
              key={tid}
              teamId={tid}
              team={teams[tid]}
              look={!isRevealed ? 'plain' : result.isGood ? 'safe' : 'caught'}
            >
              {isRevealed ? (
                <>
                  <b className={pick === 'STEAL' ? 'is-steal' : 'is-split'}>
                    {pick === 'STEAL' ? 'แย่ง!' : 'แบ่ง'}
                  </b>
                  <span className={`gl-result ${result.isGood ? 'is-good' : 'is-bad'}`}>{result.text}</span>
                </>
              ) : (
                <b>{pick ? 'เลือกแล้ว' : 'คิดอยู่...'}</b>
              )}
            </Prisoner>
          );
        })}
      </div>
      <div className="gl-pot">
        {isRevealed ? (
          <p>
            {guessers.length > 0
              ? `${guessers.map((tid) => getDisplayTeamLabel(teams[tid])).join(' และ ')} ทายถูก ข้าให้แก๊งละ 100 ฿`
              : 'ไม่มีใครทายถูกเลย~'}
          </p>
        ) : (
          <>
            <CoinsIcon />
            <strong>300 ฿</strong>
          </>
        )}
      </div>
    </>
  );
};

export const GreedTaxStage: React.FC<Omit<StageProps, 'activeTeams'>> = ({ lms, teams }) => (
  <div className="gl-intro">
    <img src={KRAMPUS_SPRITES.gold} alt="" />
    <div className="gl-notice gl-tax">
      <h1>ภาษีคนงก</h1>
      <p>
        ใครมีเงินเกิน 1,000 ฿
        <br />
        ส่วนที่เกิน ข้าขอครึ่งนึงนะ~
      </p>
      {lms.greedTaxReport.length === 0 ? (
        <p>
          <em>ไม่มีใครเกินเลยเหรอ... รอดไปทุกแก๊ง</em>
        </p>
      ) : (
        <ul>
          {lms.greedTaxReport.map((r) => (
            <li key={r.teamId}>
              <img src={getTeamCharSrc(teams[r.teamId], r.teamId)} alt="" />
              <span>{getDisplayTeamLabel(teams[r.teamId])}</span>
              <div>
                <strong>สุทธิ {r.after.toLocaleString()} ฿</strong>
                <small>
                  หักไป {(r.before - r.after).toLocaleString()} ฿
                  {r.elfHelped && ' เอลฟ์ออมสินช่วยจ่าย'}
                </small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>
);
