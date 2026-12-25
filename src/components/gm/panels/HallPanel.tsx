import React, { useState } from 'react';
import { useGame } from '../../../context/GameContext';
import { TEAM_ORDER } from '../../../data/initialData';
import { computeFinaleSharedRanking } from '../../../logic/adminFlowLogic';
import {
  canTeamBid,
  ELF_BID_STEP,
  ELF_BUDGET,
  ELVES,
  getNextElfBid,
} from '../../../logic/elfAuction';
import { useSecondsLeft } from '../../../utils/useSecondsLeft';
import { Btn } from '../kit';
import { ROOMS, useOpenRoom } from '../useNextStep';
import { OpeningCounts } from './OpeningCounts';

/** Before the rooms: the elf auction, signing in, and picking a room from the map. */
export const HallPanel: React.FC = () => {
  const { state, setProfileLocked, runElfAuction } = useGame();
  const { round } = state;
  const openRoom = useOpenRoom();
  const isLobby = round.gameStage === 'LOBBY';
  const isAuction = round.introStep === 'AUCTION' && !isLobby;
  const isMap = !isLobby && !isAuction && round.introStep !== 'MANSION';
  const auction = state.elfAuction;
  return (
    <div className="gm-sub gm-stack">
      {isAuction && <Bids />}
      {isAuction && <OpeningCounts />}
      {isMap && (
        <section>
          <h2 className="gm-eyebrow">เข้าห้องอื่นแทน</h2>
          <div className="gm-row">
            {ROOMS.map((room) => {
              const isDone = state.clearedStages?.includes(room.stage);
              return (
                <Btn
                  key={room.stage}
                  confirm={isDone ? 'ห้องนี้เล่นจบแล้ว กดอีกครั้งเพื่อเล่นใหม่' : null}
                  onClick={() => openRoom(room.stage)}
                >
                  {room.name}
                  {isDone && <span className="gm-muted gm-small">จบแล้ว</span>}
                </Btn>
              );
            })}
          </div>
        </section>
      )}
      {(isLobby || isAuction) && (
        <div className="gm-row">
          {auction?.phase !== 'DONE' && (
            <Btn
              kind="plain"
              confirm="ทุกแก๊งจะไม่มีเอลฟ์ กดอีกครั้งเพื่อข้าม"
              onClick={() => runElfAuction('SKIP')}
            >
              ข้ามการประมูล
            </Btn>
          )}
          {auction && (
            <Btn
              kind="plain"
              confirm="ผลประมูลจะหายหมด กดอีกครั้งเพื่อเริ่มใหม่"
              onClick={() => runElfAuction('START')}
            >
              ประมูลใหม่ทั้งหมด
            </Btn>
          )}
          {state.isProfileLocked && (
            <Btn kind="plain" onClick={() => setProfileLocked(false)}>
              ปลดล็อกชื่อแก๊งให้แก้ได้
            </Btn>
          )}
        </div>
      )}
    </div>
  );
};

const Bids: React.FC = () => {
  const { state, placeElfBid, getAuthoritativeNow } = useGame();
  const auction = state.elfAuction;
  const secondsLeft = useSecondsLeft(auction?.countdownEndsAt ?? null, getAuthoritativeNow);
  const [picked, setPicked] = useState<{ elf: string | null; price: number }>({ elf: null, price: 0 });
  if (auction?.phase !== 'BIDDING' || !auction.current) return null;
  const isCounting = auction.countdownEndsAt !== null;
  const elf = auction.current;
  // The price follows the auction up, and starts over with each elf
  const min = getNextElfBid(auction);
  const price = picked.elf === elf ? Math.max(min, picked.price) : min;
  const step = (by: number) =>
    setPicked({ elf, price: Math.min(ELF_BUDGET, Math.max(min, price + by)) });
  return (
    <section className="gm-card gm-stack">
      <div className="gm-between">
        <h2 className="gm-say">
          {auction.leader
            ? `แก๊ง ${state.teams[auction.leader].number} นำที่ ${auction.price} ฿`
            : 'ยังไม่มีใครบิด'}
        </h2>
        {isCounting && <strong className="gm-call gm-num">{secondsLeft}</strong>}
      </div>
      <div className="gm-row">
        <span>ราคาที่แก๊งเรียก</span>
        <Btn disabled={price <= min} onClick={() => step(-ELF_BID_STEP)}>
          −{ELF_BID_STEP}
        </Btn>
        <output className="gm-say gm-num">{price} ฿</output>
        <Btn disabled={price >= ELF_BUDGET} onClick={() => step(ELF_BID_STEP)}>
          +{ELF_BID_STEP}
        </Btn>
        <Btn disabled={price >= ELF_BUDGET} onClick={() => step(50)}>
          +50
        </Btn>
      </div>
      <div className="gm-four">
        {TEAM_ORDER.map((tid) => {
          const { elf: owned, number } = state.teams[tid];
          return (
            <Btn key={tid} disabled={!canTeamBid(state, tid)} onClick={() => placeElfBid(tid, price)}>
              {owned
                ? `แก๊ง ${number} มี${ELVES[owned].name}แล้ว`
                : auction.leader === tid
                ? `แก๊ง ${number} นำอยู่`
                : `แก๊ง ${number} บิด ${price} ฿`}
            </Btn>
          );
        })}
      </div>
      <p className="gm-muted gm-small">
        {isCounting
          ? 'ยังกดบิดให้แก๊งอื่นได้ กดแล้วเริ่มนับ 5 ใหม่'
          : 'กดผิดแก๊งหรือผิดราคา กด "ย้อน 1 ขั้น" ด้านล่างได้เลย'}
      </p>
    </section>
  );
};

/** The final ranking, kept secret here until it is announced step by step. */
export const FinalePanel: React.FC = () => {
  const game = useGame();
  const { state } = game;
  const [isCopied, setIsCopied] = useState(false);
  const ranking = computeFinaleSharedRanking(state);
  const summary = [
    'สรุปอันดับ THE KRAMPUS EVE',
    ...ranking.map((r) => `${r.ordinalLabel} แก๊ง ${r.team.number} ${r.team.name} ${r.team.coins.toLocaleString()} ฿`),
    'ขอบคุณทุกแก๊งที่มาเล่นกับข้า~',
  ].join('\n');
  const download = () => {
    const results = {
      event: 'THE KRAMPUS EVE',
      timestamp: new Date().toISOString(),
      championId: ranking[0]?.team.id,
      championName: ranking[0]?.team.name,
      finalRankings: ranking.map((r) => ({
        rank: r.rank,
        teamId: r.team.id,
        name: r.team.name,
        coins: r.team.coins,
        step: state.round.lastMan?.teamStates[r.team.id]?.step,
        roster: r.team.roster ?? [],
      })),
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `krampus-eve-results-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="gm-sub gm-stack">
      <section className="gm-card">
        <h2 className="gm-eyebrow">ผลจริง เห็นเฉพาะหน้านี้</h2>
        <table className="gm-table">
          <tbody>
            {ranking.map((r) => (
              <tr key={r.team.id}>
                <td>{r.ordinalLabel}</td>
                <td>
                  แก๊ง {r.team.number} {r.team.name}
                </td>
                <td className="gm-num">{r.team.coins.toLocaleString()} ฿</td>
                <td className="gm-num">
                  {state.round.lastMan ? `ขั้น ${state.round.lastMan.teamStates[r.team.id]?.step ?? 0}` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="gm-row">
        <Btn onClick={() => game.updateRoundConfig({ finaleRevealStep: 0 })}>ประกาศใหม่ตั้งแต่ต้น</Btn>
        <Btn
          onClick={() => {
            navigator.clipboard?.writeText(summary).then(() => {
              setIsCopied(true);
              window.setTimeout(() => setIsCopied(false), 2000);
            }, () => {});
          }}
        >
          {isCopied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความสรุป'}
        </Btn>
        <Btn onClick={download}>ดาวน์โหลดผล</Btn>
      </div>
    </div>
  );
};
