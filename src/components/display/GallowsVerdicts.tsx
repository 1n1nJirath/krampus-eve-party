import React, { useState } from 'react';
import type { LastManStandingState, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { DarevoteTrollWheel } from '../DarevoteTrollWheel';
import { ELF_SAVED_HEART, MinigameHeader, Prisoner } from './gallowsArt';
import { AxeIcon, CandleIcon, CoinsIcon } from './gallowsIcons';

interface StageProps {
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
}

const isOnFloor = (lms: LastManStandingState, tid: TeamId) =>
  !lms.teamStates?.[tid]?.isGhost && Boolean(lms.teamStates?.[tid]?.inKillingFloor);

/** Names the team whose elf took the hit when the whole floor shares one verdict. */
const ElfSavedLine: React.FC<{ lms: LastManStandingState; teams: Record<TeamId, Team> }> = ({
  lms,
  teams,
}) =>
  lms.elfBlockedTeamId ? (
    <p className="gl-elf">
      เอลฟ์โต้รับแทน {getDisplayTeamLabel(teams[lms.elfBlockedTeamId])} หัวใจอยู่ครบ~
    </p>
  ) : null;

export const DareVoteStage: React.FC<StageProps> = ({ lms, teams, activeTeams }) => {
  const [landedSliceId, setLandedSliceId] = useState<string | null>(null);
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL';
  const votes = Object.entries(lms.dareVotes || {}) as Array<[TeamId, 'SPARE' | 'EXECUTE']>;
  const spared = votes.filter(([, v]) => v === 'SPARE').map(([tid]) => tid);
  const executed = votes.filter(([, v]) => v === 'EXECUTE').map(([tid]) => tid);
  const isExecuted = executed.length > spared.length;
  const isTie = executed.length === spared.length;

  if (lms.dareTieBreakerActive) {
    const accused = activeTeams.filter(
      (tid) => Boolean(lms.dareTieBreakResults?.[tid]) || isOnFloor(lms, tid)
    );
    return (
      <>
        <MinigameHeader title="โหวตประหาร" line="เสียงเท่ากันเหรอ? งั้นข้าตัดสินเอง~" />
        <DarevoteTrollWheel
          teamLabel={
            accused.map((tid) => getDisplayTeamLabel(teams[tid])).join(' และ ') || 'แก๊งบนลานประหาร'
          }
          activeSliceId={lms.activeDareWheelSliceId}
          settledResult={Object.values(lms.dareTieBreakResults || {})[0]}
          onSpinComplete={() => setLandedSliceId(lms.activeDareWheelSliceId ?? null)}
        />
        {landedSliceId && landedSliceId === lms.activeDareWheelSliceId && (
          <ElfSavedLine lms={lms} teams={teams} />
        )}
      </>
    );
  }

  const side = (name: string, icon: React.ReactNode, voters: TeamId[], className: string) => (
    <section className={`gl-ballot ${className}`}>
      <h2>
        {icon}
        {name}
      </h2>
      {isRevealed && (
        <>
          <strong>{voters.length} เสียง</strong>
          <ul>
            {voters.map((tid) => (
              <li key={tid}>
                <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                <span>{getDisplayTeamLabel(teams[tid])}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );

  return (
    <>
      <MinigameHeader
        title="โหวตประหาร"
        line={isRevealed ? 'เพื่อนรักกันแค่ไหน ดูเอาเอง~' : 'แอบโหวตกันในมือถือเลย ข้าไม่ฟ้องใครหรอก~'}
      />
      <div className={`gl-trial ${isRevealed ? 'is-revealed' : ''}`}>
        {side('ไว้ชีวิต', <CandleIcon />, spared, 'is-spare')}
        {isRevealed ? (
          <img className="gl-judge" src={KRAMPUS_SPRITES.gavel} alt="" />
        ) : (
          <div className="gl-accused">
            {activeTeams
              .filter((tid) => isOnFloor(lms, tid))
              .map((tid) => (
                <Prisoner key={tid} teamId={tid} team={teams[tid]} look="caught" />
              ))}
          </div>
        )}
        {side('ประหาร', <AxeIcon />, executed, 'is-execute')}
      </div>
      {isRevealed ? (
        <div className={`gl-verdict ${isExecuted ? 'is-bad' : 'is-good'}`}>
          <strong>
            {isExecuted ? 'เพื่อนสั่งประหาร! เสียหัวใจ 1 ดวง' : 'เพื่อนไว้ชีวิต! ได้ 150 ฿'}
          </strong>
          {isTie && <span>เสียงเท่ากัน รอบนี้ข้าปล่อยไป~</span>}
          <ElfSavedLine lms={lms} teams={teams} />
        </div>
      ) : (
        <p className="gl-bottom-line">จะไว้ชีวิต หรือจะประหารดี~</p>
      )}
    </>
  );
};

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
