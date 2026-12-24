import React from 'react';
import type { KrampusGameState } from '../../types/game';
import {
  computeFinaleSharedRanking,
  type computeSharedTeamsRanking,
} from '../../logic/adminFlowLogic';
import { ELVES } from '../../logic/elfAuction';
import { FINALE } from '../../logic/stageNames';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { GallowsKicker } from './gallowsArt';
import { StairsHouse, ThroneScene } from './stairsArt';

/** Final ranking: last place to second are stamped one by one, then the winner gets the throne. */
export const FinaleStage: React.FC<{ state: KrampusGameState }> = ({ state }) => {
  const { round } = state;
  const ranked = computeFinaleSharedRanking(state).map((entry, place) => ({ ...entry, place }));
  const revealStep = Math.max(0, Math.min(4, round.finaleRevealStep ?? 0));
  const champion = ranked[0]?.team;

  if (revealStep >= 4 && champion) {
    const step = round.lastMan?.teamStates?.[champion.id]?.step ?? 0;
    const members = champion.members?.map((m) => m.name).filter(Boolean) ?? [];
    const leader = champion.elf
      ? ELVES[champion.elf].name
      : champion.subGm?.name && `หัวหน้าแก๊ง: ${champion.subGm.name}`;
    return (
      <StairsHouse className="st-hall is-finale">
        <GallowsKicker label={FINALE} />
        <ThroneScene teamId={champion.id} team={champion}>
          <p className="st-decree-line">ก็ได้... บัลลังก์นี้เป็นของพวกเจ้า</p>
          <h1 className={champion.name.length > 18 ? 'is-long' : undefined}>{champion.name}</h1>
          <div className="st-honours">
            <span>แชมป์คืนนี้</span>
            <span>{step >= 25 ? 'ปีนมาถึงขั้น 25 จนได้' : 'อึดกว่าทุกแก๊งในคฤหาสน์'}</span>
            {champion.coins > 0 && <span>สุทธิ {champion.coins.toLocaleString()} ฿</span>}
          </div>
          {(leader || members.length > 0) && (
            <ul className={`gl-notice st-members ${members.length > 12 ? 'is-many' : ''}`}>
              {leader && <li className="is-leader">{leader}</li>}
              {members.map((name, i) => (
                <li key={`${name}-${i}`}>{name}</li>
              ))}
            </ul>
          )}
        </ThroneScene>
        <div className="st-losers">
          {ranked.slice(1, 4).map(({ team, rank }) => (
            <figure key={team.id}>
              <img src={getTeamCharSrc(team, team.id)} alt="" />
              <figcaption>
                <span>อันดับ {rank}</span>
                <strong>{team.name}</strong>
              </figcaption>
            </figure>
          ))}
        </div>
      </StairsHouse>
    );
  }

  return (
    <StairsHouse className="is-finale">
      <header className="gl-game-head">
        <GallowsKicker label={FINALE} />
        <h1>{revealStep === 3 ? 'เหลืออยู่แก๊งเดียวแล้วสิ...' : 'ใครดื้อที่สุด ข้าจดไว้หมดแล้ว~'}</h1>
      </header>
      <img className="st-keeper" src={KRAMPUS_SPRITES.gold} alt="" />
      <div className="st-book">
        {/* Seated by team number: standing in ranked order would give the winner away */}
        {[...ranked]
          .sort((a, b) => a.team.number - b.team.number)
          .map(({ team, rank, place }) => {
            const isWasted = place > 0 && revealStep >= 4 - place;
            return (
              <figure key={team.id} className={isWasted ? 'is-wasted' : undefined}>
                <div>
                  <img src={getTeamCharSrc(team, team.id)} alt="" />
                  {isWasted && <b>WASTED</b>}
                </div>
                <figcaption>
                  <strong>{team.name}</strong>
                  <span>{isWasted ? `อันดับ ${rank}` : 'ลุ้นไปก่อนนะ~'}</span>
                </figcaption>
              </figure>
            );
          })}
      </div>
    </StairsHouse>
  );
};

/** Money of every team, shown between the rooms. */
export const MoneyLedger: React.FC<{
  rankedTeams: ReturnType<typeof computeSharedTeamsRanking>;
  isEndOfGame: boolean;
  onClose: () => void;
}> = ({ rankedTeams, isEndOfGame, onClose }) => (
  <StairsHouse isOver className="is-money-page">
    <header className="gl-game-head">
      <GallowsKicker label="บัญชีเงินของพวกเจ้า" />
      <h1>
        {isEndOfGame ? 'รอดมาได้อีกห้อง ไหนดูซิ เหลือเงินกันเท่าไหร่~' : 'ตอนนี้ใครรวยสุดน้า~'}
      </h1>
    </header>
    <img className="st-keeper" src={KRAMPUS_SPRITES.gold} alt="" />
    <ol className="st-book is-money">
      {rankedTeams.map(({ team, rankLabel, isNiceLeader, isNaughty }) => (
        <li key={team.id}>
          <em>{rankLabel}</em>
          <img src={getTeamCharSrc(team, team.id)} alt="" />
          <div>
            <strong>{team.name}</strong>
            {isNiceLeader && <span className="is-nice">เด็กดี</span>}
            {isNaughty && <span className="is-naughty">เด็กดื้อ</span>}
          </div>
          <b>{team.coins.toLocaleString()} ฿</b>
        </li>
      ))}
    </ol>
    <button type="button" className="st-close" onClick={onClose}>
      {isEndOfGame ? 'ไปห้องต่อไป~' : 'ปิดบัญชี'}
    </button>
  </StairsHouse>
);
