import React from 'react';
import { useGame } from '../../../context/GameContext';
import { TEAM_ORDER } from '../../../data/initialData';
import { getToyFactoryElfHelp } from '../../../logic/elfPowers';
import {
  getToyFactoryRoundScore,
  isToyFactoryWildcard,
  sayToyFactoryDirection,
} from '../../../logic/toyFactoryLogic';
import { Btn } from '../kit';
import { CardHolders } from './CardHolders';

/** Room 3: who does what, the boxes, the secret cards, and checking the order. */
export const ToysPanel: React.FC = () => {
  const game = useGame();
  const { state } = game;
  const { round, teams } = state;
  const tf = round.toyFactory!;
  const pair = tf.pairings[tf.roundIndex - 1];
  const datasets = state.toyFactoryDatasets ?? [];
  const box = datasets.find((d) => d.id === tf.selectedDatasetId);
  if (!pair) return null;
  const name = (tid: typeof pair.sortingTeamId) => `แก๊ง ${teams[tid].number}`;
  const saboteurs = TEAM_ORDER.filter(
    (tid) => tid !== pair.sortingTeamId && tid !== pair.holdingTeamId
  );
  const score = getToyFactoryRoundScore(tf.revealSlots, getToyFactoryElfHelp(state, pair));

  return (
    <section className="gm-sub gm-stack">
      <div className="gm-row" style={{ columnGap: 28 }}>
        <span>
          <span className="gm-muted">เรียง</span> {name(pair.sortingTeamId)}
        </span>
        <span>
          <span className="gm-muted">ถือการ์ด</span> {name(pair.holdingTeamId)}
        </span>
        <span>
          <span className="gm-muted">แกล้ง</span> {saboteurs.map(name).join(', ')}
        </span>
        {tf.phase === 'ACTION' && (
          <span>
            <span className="gm-muted">ดับไฟแล้ว</span>{' '}
            {tf.lastBlackoutTeamId === 'KRAMPUS'
              ? 'ครามปุสดับเอง'
              : `${tf.blackoutUsedByTeams?.length ?? 0} จาก ${saboteurs.length} แก๊ง${tf.darkGuard ? ' เอลฟ์โต้กันไว้ 1 ครั้ง' : ''}`}
          </span>
        )}
      </div>

      {(tf.phase === 'ROLE_ANNOUNCE' ||
        tf.phase === 'TOPIC_SELECT' ||
        tf.phase === 'TOPIC_REVEAL') && (
        <CardHolders holdingId={pair.holdingTeamId} sortingId={pair.sortingTeamId} />
      )}

      {tf.phase === 'TOPIC_SELECT' && (
        <div className="gm-doors">
          {datasets.map((ds, i) => {
            const isUsed = tf.usedDatasetIds.includes(ds.id);
            return (
              <button
                key={ds.id}
                type="button"
                className="gm-door"
                title={ds.title}
                disabled={isUsed || round.status === 'IDLE'}
                onClick={() => game.selectToyFactoryDataset(pair.sortingTeamId, ds.id, i + 1)}
              >
                <b style={{ gridRow: 'span 2' }}>{i + 1}</b>
                <span>{ds.title}</span>
                <small>{isUsed ? 'เปิดไปแล้ว' : 'เลือกกล่องนี้แทน'}</small>
              </button>
            );
          })}
        </div>
      )}

      {(tf.phase === 'TOPIC_REVEAL' || tf.phase === 'PREP_10S' || tf.phase === 'ACTION') && (
        <div className="gm-card">
          <div className="gm-between">
            <h2 className="gm-eyebrow">
              {box?.title} {box && sayToyFactoryDirection(box.direction)}
            </h2>
            <div className="gm-row">
              {box?.imageUrl && (
                <Btn on={Boolean(tf.imageZoomOpen)} onClick={() => game.toggleGame3ImageZoom()}>
                  ขยายรูปบนจอ
                </Btn>
              )}
              <Btn
                on={Boolean(tf.game3CardsUnlocked)}
                onClick={() => game.toggleGame3CardsUnlocked()}
              >
                ให้ดูการ์ดได้ตลอด
              </Btn>
            </div>
          </div>
          <table className="gm-table">
            <thead>
              <tr>
                <th>คนถือ</th>
                <th>การ์ด</th>
                <th>ค่าจริง</th>
              </tr>
            </thead>
            <tbody>
              {tf.assignments.map((a) => (
                <tr key={a.itemId}>
                  <td>{a.memberName}</td>
                  <td>
                    {a.label}
                    {isToyFactoryWildcard(a) && <span className="gm-warn"> ตัวป่วน</span>}
                  </td>
                  <td className="gm-num">{a.realValue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tf.phase === 'REVEAL_JUDGE' && (
        <div className="gm-card">
          <div className="gm-between">
            <h2 className="gm-eyebrow">
              {box && sayToyFactoryDirection(box.direction)}{' '}
              <span className="gm-muted">
                ถูก {score.correctCount} ผิด {score.wrongCount}
              </span>
            </h2>
            <Btn onClick={game.revealAllToyFactorySlots}>เปิดกล่องที่เหลือทั้งหมด</Btn>
          </div>
          {score.unjudgedCount === 0 && (
            <p className="gm-small">
              แก๊งเรียงได้ {score.sortingReward} ฿ แก๊งถือการ์ดได้ {score.holdingReward} ฿
              {score.isHoldingCursed && ' และติดคำสาป'}
            </p>
          )}
          <table className="gm-table">
            <tbody>
              {tf.revealSlots.map((slot) => (
                <tr key={slot.index}>
                  <td className="gm-num">{slot.index + 1}</td>
                  <td>
                    {slot.label}
                    {isToyFactoryWildcard(slot) && <span className="gm-warn"> ตัวป่วน</span>}
                    <div className="gm-small gm-muted">
                      {slot.holderName} {slot.realValue}
                    </div>
                  </td>
                  <td>
                    <div className="gm-row" style={{ justifyContent: 'flex-end' }}>
                      {slot.isMystery && !slot.revealed && (
                        <Btn onClick={() => game.revealToyFactoryMystery(slot.index)}>เปิดค่า</Btn>
                      )}
                      <Btn
                        on={slot.verdict === 'CORRECT'}
                        onClick={() => game.judgeToyFactorySlot(slot.index, 'CORRECT')}
                      >
                        ถูก
                      </Btn>
                      <Btn
                        on={slot.verdict === 'WRONG'}
                        onClick={() => game.judgeToyFactorySlot(slot.index, 'WRONG')}
                      >
                        ผิด
                      </Btn>
                      <Btn
                        kind="plain"
                        disabled={!slot.revealed}
                        onClick={() => game.judgeToyFactorySlot(slot.index, null)}
                      >
                        ปิดคืน
                      </Btn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
