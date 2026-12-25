import React from 'react';
import { useGame } from '../../../context/GameContext';
import { TEAM_ORDER } from '../../../data/initialData';
import { canElfHelp, CARD_COUNT, getCardHolders } from '../../../logic/cardHolders';
import { ELF_ORDER, ELVES } from '../../../logic/elfAuction';
import type { TeamId } from '../../../types/game';
import { Btn } from '../kit';

/** Before the cards are looked at: which elves hold cards for a gang of fewer than 12. */
export const CardHolders: React.FC<{ holdingId: TeamId; sortingId: TeamId }> = ({
  holdingId,
  sortingId,
}) => {
  const { state, toggleElfHelper } = useGame();
  const holders = getCardHolders(state, holdingId);
  const gang = `แก๊ง ${state.teams[holdingId].number}`;
  if (holders.childCount >= CARD_COUNT) {
    return <p className="gm-muted">{gang} มีครบ {CARD_COUNT} คน เอลฟ์ไม่ต้องลงเล่น</p>;
  }
  const elves = [...ELF_ORDER].sort(
    (a, b) => Number(b === holders.ownElf) - Number(a === holders.ownElf)
  );
  const isOwnFirst = holders.ownElf && !holders.elves.includes(holders.ownElf);
  return (
    <section className="gm-card gm-stack">
      <div className="gm-between">
        <h2 className="gm-say">
          {gang} มี {holders.childCount} คน ให้เอลฟ์ลงเล่นด้วยไหม
        </h2>
        <span className={holders.missing ? 'gm-warn' : 'gm-good'}>
          {holders.missing ? `ยังขาดอีก ${holders.missing} คน` : `ครบ ${CARD_COUNT} คนแล้ว`}
        </span>
      </div>
      <div className="gm-four">
        {elves.map((elf) => {
          const owner = TEAM_ORDER.find((tid) => state.teams[tid].elf === elf);
          const whose =
            elf === holders.ownElf
              ? 'ของแก๊งนี้'
              : owner === sortingId
              ? 'ของแก๊งเรียง'
              : owner
              ? `ของแก๊ง ${state.teams[owner].number}`
              : '';
          return (
            <Btn
              key={elf}
              on={holders.elves.includes(elf)}
              disabled={!canElfHelp(holders, elf)}
              onClick={() => toggleElfHelper(elf)}
            >
              {ELVES[elf].name} {whose}
            </Btn>
          );
        })}
      </div>
      {holders.missing > 0 && (
        <p className="gm-muted gm-small">
          {isOwnFirst
            ? 'เลือกเอลฟ์ของแก๊งนี้ก่อน ถ้ายังไม่ครบค่อยดึงคนอื่น'
            : 'ดึงเอลฟ์มาเพิ่มได้'}{' '}
          ถ้าปล่อยไว้ บางคนจะได้ถือสองใบ
        </p>
      )}
    </section>
  );
};
