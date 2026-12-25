import React, { useEffect, useState } from 'react';
import type { DareGift, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { soundFX } from '../../utils/sound';
import { getTeamCharSrc } from '../../utils/teamCharacter';

const GIFT_MS = 3400;
const COIN_COUNT = 14;

/**
 * The gift that flies over the big screen now, or null. Gifts wait for each other, and those from
 * before the page was opened are not shown again.
 */
export function useNewGift(gifts: DareGift[] = [], isOpen: boolean): DareGift | null {
  const lastId = gifts[gifts.length - 1]?.id ?? 0;
  const [shownId, setShownId] = useState(lastId);
  // A new vote, or a step back by the GM, starts counting anew
  if (shownId > lastId) setShownId(lastId);
  const gift = isOpen ? gifts.find((g) => g.id > shownId) ?? null : null;

  useEffect(() => {
    if (!isOpen) setShownId(lastId);
  }, [isOpen, lastId]);
  const id = gift?.id;
  useEffect(() => {
    if (id === undefined) return;
    soundFX.play('pot-grab');
    soundFX.play('coin-up', { delayMs: 1000 });
    const timer = window.setTimeout(() => setShownId(id), GIFT_MS);
    return () => window.clearTimeout(timer);
  }, [id]);
  return gift;
}

const describe = (amount: number) =>
  amount >= 1000 ? 'โห ใจป้ำขนาดนั้นเลย~' : amount >= 200 ? 'ซื้อใจกันเหรอเนี่ย~' : 'ให้แค่นี้เองเหรอ~';

export const GiftNote: React.FC<{ gift: DareGift; teams: Record<TeamId, Team> }> = ({
  gift,
  teams,
}) => (
  <div className="ex-gift" role="status">
    <img src={getTeamCharSrc(teams[gift.from], gift.from)} alt="" />
    <div>
      <strong>
        {getDisplayTeamLabel(teams[gift.from])} โอนให้ {getDisplayTeamLabel(teams[gift.to])}
      </strong>
      <p>{describe(gift.amount)}</p>
    </div>
    <b>{gift.amount.toLocaleString()} ฿</b>
  </div>
);

/** Coins jump from the gallows to whoever gets them. Places in stage units. */
export const GiftCoins: React.FC<{
  from: [number, number];
  to: [number, number];
  amount: number;
}> = ({ from, to, amount }) => (
  <div
    aria-hidden="true"
    className="ex-coins"
    style={
      {
        '--x': from[0],
        '--y': from[1] - 7,
        '--dx': to[0] - from[0],
        '--dy': to[1] - from[1] + 2,
      } as React.CSSProperties
    }
  >
    {Array.from({ length: COIN_COUNT }, (_, i) => (
      <i key={i} style={{ animationDelay: `${i * 70}ms` }}>
        <i />
      </i>
    ))}
    <b>+{amount.toLocaleString()} ฿</b>
  </div>
);
