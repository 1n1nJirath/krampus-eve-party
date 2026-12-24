import React, { useEffect, useState } from 'react';
import { useGame } from '../../../context/GameContext';
import { getSuggestedSafeRange } from '../../../data/initialData';
import {
  appendQ3MissedDoorLog,
  getPollMinePickBlockReason,
  Q3MissedDoorLogEntry,
} from '../../../logic/pollMine';
import { Btn } from '../kit';

/** Room 1: every door with its secret rank. Pressing one opens it for the gang whose turn it is. */
export const DoorsPanel: React.FC<{ report: (lines: string[]) => void }> = ({ report }) => {
  const game = useGame();
  const { round, teams } = game.state;
  const [missed, setMissed] = useState<Q3MissedDoorLogEntry[]>([]);
  useEffect(() => setMissed([]), [round.id]);
  useEffect(() => {
    setMissed((prev) => appendQ3MissedDoorLog(prev, round));
  }, [round.pollMineLastTurnOutcome, round.eightDoorsSubRound, round.choices]);

  const isLast = round.eightDoorsSubRound === 'SUB3_POLARITY';
  const suggested = getSuggestedSafeRange(round.choiceCount, round.eightDoorsSubRound);
  const min = round.safeRankMin ?? suggested.min;
  const max = round.safeRankMax ?? suggested.max;
  const target = round.pollMineExpectedRank ?? 12;
  const turn =
    round.status === 'ACTIVE' ? round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0] : undefined;
  const picks = round.snakeDraftPicks ?? [];
  const canPick = Boolean(turn) && !getPollMinePickBlockReason(round);
  const isWaiting =
    round.doorRevealMode === 'after_all' && picks.some((p) => p.applied === false);

  if (round.eightDoorsSubRound === 'SUB2_AUCTION') {
    return (
      <div className="gm-sub gm-row">
        <Btn onClick={() => report([game.resolveSubRound2Auction().message])}>ตัดสินผู้ชนะประมูล</Btn>
      </div>
    );
  }

  return (
    <section className="gm-sub gm-stack">
      <div className="gm-between">
        <h2 className="gm-eyebrow">
          {canPick
            ? `กดเลือกแทนแก๊ง ${teams[turn!].number}`
            : isLast
            ? `ต้องเปิดอันดับ ${target} เป็นบานต่อไป`
            : `บานที่ถูกคืออันดับ ${min} ถึง ${max}`}
        </h2>
        <div className="gm-row">
          {canPick && (
            <Btn
              confirm={`แก๊ง ${teams[turn!].number} จะเสียตานี้ กดอีกครั้ง`}
              onClick={() => game.submitPollMinePick(turn!, null)}
            >
              ข้ามตานี้
            </Btn>
          )}
          {isWaiting && <Btn onClick={() => report(game.revealAllDoors().summary)}>เปิดทุกบานที่เลือกไว้</Btn>}
        </div>
      </div>
      <div className="gm-doors">
        {round.choices.slice(0, round.choiceCount).map((c) => {
          const rank = c.rank ?? 0;
          const pick = picks.find((p) => p.doorKey === c.key);
          const isRight = isLast ? rank === target : rank >= min && rank <= max;
          const misses = missed.filter((m) => m.doorKey === c.key);
          const by = c.openedByTeamId ?? pick?.teamId;
          return (
            <button
              key={c.key}
              type="button"
              className="gm-door"
              title={c.label}
              data-right={(isRight && !c.isOpened) || undefined}
              disabled={!canPick || Boolean(c.isOpened) || pick?.applied === false}
              onClick={() => game.submitPollMinePick(turn!, c.key)}
            >
              <b style={{ gridRow: 'span 2' }}>{c.key}</b>
              <span>{c.label}</span>
              <small>
                {rank ? `อันดับ ${rank}` : 'ยังไม่ใส่อันดับ'}
                {c.isOpened && ' เปิดแล้ว'}
                {pick?.applied === false && ' เลือกแล้ว'}
                {by && ` แก๊ง ${teams[by].number}`}
                {misses.length > 0 &&
                  !c.isOpened &&
                  ` พลาดโดยแก๊ง ${misses.map((m) => teams[m.teamId].number).join(', ')}`}
              </small>
            </button>
          );
        })}
      </div>
    </section>
  );
};
