import React, { useEffect } from 'react';
import type { LastManStandingState, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import type { SplitShow } from '../../logic/gallowsShow';
import { soundFX } from '../../utils/sound';
import { useBeats } from '../../utils/useBeats';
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

/** Everybody opens their hand one after another, then the pot does what they deserve. */
export const SplitOrStealStage: React.FC<StageProps & { show: SplitShow | null }> = ({
  lms,
  teams,
  activeTeams,
  show,
}) => {
  const hands = show?.hands ?? [];
  const beats = show ? [...hands.map((h) => h.openMs), show.potMs, show.resultMs] : [];
  const passed = useBeats(show?.key ?? null, beats);
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL';
  const outcome = lms.splitStealOutcome;
  const players = activeTeams.filter((tid) =>
    isRevealed ? Boolean(lms.splitStealPicks?.[tid]) : isOnFloor(lms, tid)
  );
  const guessers =
    isRevealed && outcome
      ? activeTeams.filter((tid) => lms.splitStealPredictions?.[tid] === outcome)
      : [];

  const isOpen = (tid: TeamId) =>
    isRevealed && passed > hands.findIndex((h) => h.teamId === tid);
  const isPotSettled = isRevealed && passed > hands.length;
  const isResult = isRevealed && passed >= beats.length;
  const potLook = !isPotSettled
    ? ''
    : outcome === 'ALL_SPLIT'
      ? 'is-shared'
      : outcome === 'MIXED'
        ? 'is-grabbed'
        : 'is-burst';

  // Where the coins fly to, in stage units from the middle of the pot
  const catchers = players.flatMap((tid, i) =>
    outcome === 'ALL_SPLIT' || (outcome === 'MIXED' && lms.splitStealPicks?.[tid] === 'STEAL')
      ? [((i + 1) / (players.length + 1) - 0.5) * 94]
      : []
  );

  useEffect(() => {
    if (!show || passed === Infinity) return;
    if (passed === 0) soundFX.play('riser');
    else if (passed <= hands.length) {
      const isSteal = lms.splitStealPicks?.[hands[passed - 1].teamId] === 'STEAL';
      soundFX.play('page');
      soundFX.play(isSteal ? 'slam' : 'toy-good', { delayMs: 180 });
      if (passed < hands.length) soundFX.play('trick-heartbeat', { volume: 0.5, delayMs: 500 });
    } else if (passed === hands.length + 1) {
      soundFX.play(
        outcome === 'ALL_SPLIT' ? 'coin-up' : outcome === 'MIXED' ? 'pot-grab' : 'pot-burst'
      );
    } else soundFX.play(outcome === 'ALL_SPLIT' ? 'win-gallows' : 'heart-lost');
  }, [show?.key, passed]);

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
        line={isResult ? 'ใจใครเป็นยังไง ก็เห็นกันหมดแล้ว~' : isRevealed ? 'ใครใจดำบ้าง มาดูกัน~' : 'มีเงินกองกลาง 300 ฿ จะแบ่งกันดี ๆ หรือจะแย่ง~'}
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
              look={!isResult ? 'plain' : result.isGood ? 'safe' : 'caught'}
            >
              {isOpen(tid) ? (
                <>
                  <b className={`is-open ${pick === 'STEAL' ? 'is-steal' : 'is-split'}`}>
                    {pick === 'STEAL' ? 'แย่ง!' : 'แบ่ง'}
                  </b>
                  {isResult && (
                    <span className={`gl-result ${result.isGood ? 'is-good' : 'is-bad'}`}>
                      {result.text}
                    </span>
                  )}
                </>
              ) : (
                <b className={isRevealed ? 'is-trembling' : ''}>
                  {isRevealed ? 'แบมือซิ~' : pick ? 'เลือกแล้ว' : 'คิดอยู่...'}
                </b>
              )}
            </Prisoner>
          );
        })}
      </div>
      <div className={`gl-pot ${potLook}`}>
        {isResult ? (
          <p>
            {guessers.length > 0
              ? `${guessers.map((tid) => getDisplayTeamLabel(teams[tid])).join(' และ ')} ทายถูก ข้าให้แก๊งละ 100 ฿`
              : 'ไม่มีใครทายถูกเลย~'}
          </p>
        ) : (
          <>
            <CoinsIcon />
            <strong>{potLook === 'is-burst' ? 'หายวับ!' : '300 ฿'}</strong>
            {potLook && <PotCoins catchers={catchers} />}
          </>
        )}
      </div>
    </>
  );
};

/** Coins jump out of the pot, to whoever catches them or all over the floor. */
const PotCoins: React.FC<{ catchers: number[] }> = ({ catchers }) => (
  <span aria-hidden="true" className="gl-coins">
    {Array.from({ length: 22 }, (_, i) => (
      <i
        key={i}
        className={catchers.length > 0 ? 'is-caught' : ''}
        style={
          {
            '--x':
              catchers.length > 0
                ? catchers[i % catchers.length] + Math.sin(i * 2.4) * 4
                : Math.sin(i * 2.4) * (8 + (i % 5) * 7),
            '--y': catchers.length > 0 ? -(20 + ((i * 7) % 11)) : -(10 + ((i * 7) % 11) * 1.8),
            animationDelay: `${(i % (catchers.length > 0 ? 11 : 6)) * 45}ms`,
          } as React.CSSProperties
        }
      />
    ))}
  </span>
);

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
