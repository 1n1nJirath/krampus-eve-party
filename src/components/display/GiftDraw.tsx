import React, { useEffect, useState } from 'react';
import type { useGiftShow } from '../../utils/useGiftShow';
import { soundFX } from '../../utils/sound';
import { Belt, CraneClaw, GiftBox } from './toyFactoryArt';

const DROP_GAP_MS = 170;
const PEEK_EVERY_MS = 3400;
const PEEK_MS = 1300;

/** Six presents fall onto the belt. While the gang thinks, something in them looks out. */
export const GiftRow: React.FC<{ used: boolean[]; roundKey: string }> = ({ used, roundKey }) => {
  const [peeking, setPeeking] = useState<number | null>(null);
  const usedKey = used.join();

  useEffect(() => {
    const closed = used.flatMap((isUsed, i) => (isUsed ? [] : [i]));
    used.forEach((_, i) => {
      soundFX.play('gift-drop', { delayMs: i * DROP_GAP_MS + 330, rate: 0.85 + i * 0.07 });
    });
    let turn = 0;
    let hide: number | undefined;
    const id = window.setInterval(() => {
      if (closed.length === 0) return;
      // Strides of 5 through the row look random, but nobody peeks twice in a row
      const next = closed[(turn++ * 5 + 2) % closed.length];
      setPeeking(next);
      soundFX.play('gift-peek', { rate: 0.9 + next * 0.05 });
      hide = window.setTimeout(() => setPeeking(null), PEEK_MS);
    }, PEEK_EVERY_MS);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(hide);
      setPeeking(null);
    };
    // `usedKey` stands for the contents of `used`
  }, [usedKey, roundKey]);

  return (
    <div className="tf-pick-row">
      {used.map((isUsed, i) => (
        <div
          key={i}
          className={`${isUsed ? 'is-used' : ''} ${peeking === i ? 'is-peeking' : ''}`}
          style={{ '--i': i } as React.CSSProperties}
        >
          <GiftBox index={i} number={i + 1} isOpen={isUsed} isEmpty={isUsed} isPeeking={peeking === i} />
          <span>{isUsed ? 'กล่องนี้ว่างแล้ว' : `กล่องที่ ${i + 1}`}</span>
        </div>
      ))}
    </div>
  );
};

/** The crane takes the chosen present to the middle, where it shakes until it can't hold any more. */
export const GiftCrane: React.FC<{
  stage: NonNullable<ReturnType<typeof useGiftShow>>;
  used: boolean[];
  /** From 0. */
  chosen: number;
}> = ({ stage, used, chosen }) => {
  useEffect(() => {
    soundFX.play(stage === 'crane' ? 'gift-crane' : stage === 'shake' ? 'gift-shake' : 'gift-burst');
  }, [stage]);
  if (stage === 'open') return null;

  return (
    <section className={`tf-draw is-${stage}`} style={{ '--from': chosen - 2.5 } as React.CSSProperties}>
      <div className="tf-pick-row">
        {used.map((isUsed, i) => (
          <div key={i}>
            {/* It was still full when it was chosen */}
            {i !== chosen && (
              <GiftBox index={i} number={i + 1} isOpen={isUsed} isEmpty={isUsed} />
            )}
          </div>
        ))}
      </div>
      <Belt isMoving={stage === 'crane'} />
      <div className="tf-draw-light" />
      <div className="tf-draw-gift">
        <CraneClaw />
        <GiftBox index={chosen} number={chosen + 1} />
      </div>
    </section>
  );
};
