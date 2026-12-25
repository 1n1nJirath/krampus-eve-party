import React, { useEffect } from 'react';
import type { RoundConfig, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getRoundTaxShow } from '../../logic/gallowsShow';
import { GREED_TAX_FREE_COINS } from '../../logic/money';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX } from '../../utils/sound';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { useBeats } from '../../utils/useBeats';
import { useMsIntoShow } from '../../utils/useMsIntoShow';
import { useRolling } from '../openingBill';
import { MinigameHeader } from './gallowsArt';
import '../../styles/greedTax.css';

/** The tallest pile, in stage units, and the money it stands for when nobody is very rich. */
const TALLEST = 23;
const LEAST_SCALE = 3000;
/** Where the piles start, how wide a gang's place is, and the mouth of the sack. */
const LEFT = 3;
const PLACE = 17.5;
const SACK = { x: 80, y: 38 };

/**
 * Every gang stands on its own money. Krampus stops at each of them, the richest last, and what
 * sticks out above the rope gets thinner.
 */
export const GreedTaxStage: React.FC<{ round: RoundConfig; teams: Record<TeamId, Team> }> = ({
  round,
  teams,
}) => {
  const show = getRoundTaxShow(round);
  const turns = show?.turns ?? [];
  const beats = show ? [...turns.flatMap((t) => [t.atMs, t.tellMs]), show.resultMs] : [];
  const passed = useBeats(show?.key ?? null, beats, useMsIntoShow(round, show?.key ?? null));
  const isDone = passed >= beats.length;
  const turnIndex = isDone ? -1 : Math.ceil(passed / 2) - 1;
  const report = round.lastMan?.greedTaxReport ?? [];
  const taxOf = (tid: TeamId) => report.find((r) => r.teamId === tid);
  const isTold = (tid: TeamId) => passed >= turns.findIndex((t) => t.teamId === tid) * 2 + 2;

  const places = turns.map((t) => t.teamId).sort();
  const richest = Math.max(
    LEAST_SCALE,
    ...places.map((tid) => taxOf(tid)?.before ?? teams[tid].coins)
  );
  const heightOf = (coins: number) => Math.max(1, (Math.max(0, coins) / richest) * TALLEST);
  const loot = report.reduce((sum, r) => sum + (isTold(r.teamId) ? r.lost : 0), 0);
  const shownLoot = useRolling(loot);
  const current = turns[turnIndex];
  const currentTax = current && taxOf(current.teamId);
  const isTelling = Boolean(current) && passed % 2 === 0;

  useEffect(() => {
    if (!show || passed === Infinity) return;
    if (passed === 0) {
      soundFX.play('laugh');
      soundFX.play('rope-turn', { delayMs: 900 });
    } else if (passed > turns.length * 2) {
      soundFX.play(report.length > 0 ? 'win-gallows' : 'trick-snigger');
    } else {
      const turn = turns[Math.ceil(passed / 2) - 1];
      if (passed % 2 === 1) soundFX.play(turn.isTaxed ? 'riser' : 'trick-tiptoe');
      else if (turn.isTaxed) {
        soundFX.play('pot-grab');
        soundFX.play('coin-down', { delayMs: 450 });
      } else soundFX.play('stamp');
    }
  }, [show?.key, passed]);

  const line = isDone
    ? report.length > 0
      ? 'ขอบใจนะ ข้ารวยขึ้นเยอะเลย~'
      : 'ไม่มีใครเกินเลยเหรอ... รอดไปทุกแก๊ง'
    : !current
      ? 'ใครมีเงินเกิน 2,000 ฿ ส่วนที่เกิน ข้าขอครึ่งนึงนะ~'
      : currentTax
        ? isTelling
          ? 'อันนี้ข้าขอนะ~'
          : 'โห... ตุนไว้เยอะเลยนี่'
        : isTelling
          ? 'ไม่เกินนี่นา รอดไป~'
          : 'ไหนดูซิ มีเท่าไหร่...';

  return (
    <>
      <MinigameHeader title="ภาษีคนงก" line={line} />
      <div className={`tx ${currentTax && isTelling ? 'is-grabbing' : ''}`}>
        <div
          className="tx-rope"
          style={{ '--h': heightOf(GREED_TAX_FREE_COINS) } as React.CSSProperties}
        >
          <b>{GREED_TAX_FREE_COINS.toLocaleString()} ฿</b>
        </div>
        {places.map((tid, i) => {
          const tax = taxOf(tid);
          const told = isTold(tid);
          const coins = tax && !told ? tax.before : teams[tid].coins;
          const x = LEFT + i * PLACE;
          const isCurrent = current?.teamId === tid;
          return (
            <figure
              key={tid}
              className={`tx-gang ${isCurrent ? 'is-current' : ''} ${told ? (tax ? 'is-taxed' : 'is-spared') : ''}`}
              style={{ '--x': x, '--h': heightOf(coins) } as React.CSSProperties}
            >
              <div className="tx-pile">
                <i />
                <i />
                <i />
              </div>
              <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
              {told && <em>{tax ? `−${tax.lost.toLocaleString()} ฿` : 'รอด~'}</em>}
              {isCurrent && tax && isTelling && (
                <span
                  aria-hidden="true"
                  className="tx-coins"
                  style={
                    {
                      '--dx': SACK.x - x - PLACE / 2,
                      '--dy': SACK.y - (46 - heightOf(tax.before)),
                    } as React.CSSProperties
                  }
                >
                  {Array.from({ length: 16 }, (_, n) => (
                    <i key={n} style={{ animationDelay: `${n * 65}ms` }}>
                      <i />
                    </i>
                  ))}
                </span>
              )}
              <figcaption>
                <strong>{getDisplayTeamLabel(teams[tid])}</strong>
                <span>
                  <Money value={coins} />
                </span>
                <small>{told && tax?.elfHelped ? 'เอลฟ์ออมสินช่วยไว้ครึ่งนึง' : ''}</small>
              </figcaption>
            </figure>
          );
        })}
        <div className="tx-boss">
          <img src={KRAMPUS_SPRITES.gold} alt="" />
          <p>
            <small>ข้าเก็บได้</small>
            <strong>{shownLoot.toLocaleString()} ฿</strong>
          </p>
        </div>
      </div>
    </>
  );
};

const Money: React.FC<{ value: number }> = ({ value }) => (
  <>{useRolling(value).toLocaleString()} ฿</>
);
