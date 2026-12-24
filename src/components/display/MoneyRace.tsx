import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import type { computeSharedTeamsRanking } from '../../logic/adminFlowLogic';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { soundFX } from '../../utils/sound';
import { GallowsKicker } from './gallowsArt';
import { CrownIcon } from './gallowsIcons';
import { StairsHouse } from './stairsArt';
import '../../styles/moneyRace.css';

type RankedTeams = ReturnType<typeof computeSharedTeamsRanking>;

const START_MS = 700;
/** How long the richest pile grows. The others grow just as fast, so they stop earlier. */
const RACE_MS = 4200;

/** 0 to 1 through the race; goes straight to 1 for people who asked for less motion. */
function useRace(): number {
  const [progress, setProgress] = useState(() =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1 : 0
  );
  const isDone = progress >= 1;
  useEffect(() => {
    if (isDone) return;
    const startedAt = performance.now() + START_MS;
    let frame = requestAnimationFrame(function follow(now) {
      const t = Math.min(1, Math.max(0, (now - startedAt) / RACE_MS));
      setProgress(t);
      if (t < 1) frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [isDone]);
  return progress;
}

function getKrampusLine(ranked: RankedTeams): string {
  const leaders = ranked.filter((entry) => entry.rank === 1);
  if (leaders.length === ranked.length) return 'เท่ากันหมดเลย ไม่สนุกเลยน้า~';
  if (leaders[0].team.coins <= 0) return 'จนกันทั้งคฤหาสน์เลยเหรอเนี่ย~';
  if (leaders.length > 1) return 'รวยเท่ากันเป๊ะ ตีกันเลยสิ~';
  return ranked[1].team.coins >= leaders[0].team.coins * 0.85
    ? 'หายใจรดต้นคอกันอยู่เลยนะ~'
    : 'ขอยืมสักถุงได้ไหม ข้าไม่คืนหรอก~';
}

/** Everybody's money: each team rides up on its own pile of coins until its money runs out. */
export const MoneyRace: React.FC<{ rankedTeams: RankedTeams; isEndOfGame: boolean }> = ({
  rankedTeams,
  isEndOfGame,
}) => {
  const progress = useRace();
  const richest = Math.max(1, ...rankedTeams.map(({ team }) => team.coins));
  const counted = progress * richest;
  const isOver = progress >= 1;

  // Every pile that stops chinks, and the last one gets the fanfare
  const stoppedCount = rankedTeams.filter(({ team }) => counted >= team.coins).length;
  const heardRef = useRef(rankedTeams.filter(({ team }) => team.coins <= 0).length);
  useEffect(() => {
    if (progress === 0 || stoppedCount <= heardRef.current) return;
    heardRef.current = stoppedCount;
    if (stoppedCount < rankedTeams.length) {
      soundFX.play('coin-up');
      return;
    }
    soundFX.play('fanfare');
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.55 },
      colors: ['#f2b933', '#ffe08a', '#c8202c', '#fff6ea'],
      zIndex: 60,
    });
  }, [progress, stoppedCount, rankedTeams.length]);

  return (
    <StairsHouse isOver className="mr">
      <div aria-hidden="true" className="mr-glow" />
      <header className="gl-game-head">
        <GallowsKicker label="ห้องสมบัติของครามปุส" />
        <h1>{isEndOfGame ? 'รอดมาได้อีกห้อง เหลือเงินกันเท่าไหร่~' : 'ตอนนี้ใครรวยสุดน้า~'}</h1>
      </header>
      <ol className="mr-lanes">
        {[...rankedTeams]
          .sort((a, b) => a.team.number - b.team.number)
          .map(({ team, rank, rankLabel }) => {
            const hasStopped = counted >= team.coins;
            const shown = hasStopped ? team.coins : Math.floor(counted / 10) * 10;
            const isLeader = isOver && rank === 1 && team.coins > 0;
            const gap = richest - team.coins;
            return (
              <li
                key={team.id}
                className={`${isLeader ? 'is-leader' : ''} ${team.coins <= 0 ? 'is-broke' : ''}`}
                style={{ '--h': (Math.max(0, shown) / richest).toFixed(4) } as React.CSSProperties}
              >
                <div className="mr-rider">
                  {isLeader && <CrownIcon className="mr-crown" />}
                  <img className={hasStopped ? '' : 'is-riding'} src={getTeamCharSrc(team, team.id)} alt="" />
                  <div aria-hidden="true" className="mr-pile" />
                </div>
                <div className="mr-plate">
                  <strong className={team.name.length > 14 ? 'is-long' : undefined}>{team.name}</strong>
                  <b>{shown.toLocaleString()} ฿</b>
                  <span className={hasStopped && progress > 0 ? 'is-shown' : undefined}>
                    {team.coins < 0
                      ? 'ติดหนี้ข้าอยู่นะ'
                      : isOver && rank > 1
                        ? `${rankLabel} · ตามอยู่ ${gap.toLocaleString()} ฿`
                        : isOver
                          ? rankLabel
                          : 'หมดแค่นี้แหละ'}
                  </span>
                </div>
              </li>
            );
          })}
      </ol>
      <aside className="mr-krampus">
        {isOver && <p>{getKrampusLine(rankedTeams)}</p>}
        <img src={KRAMPUS_SPRITES.gold} alt="" />
      </aside>
    </StairsHouse>
  );
};
