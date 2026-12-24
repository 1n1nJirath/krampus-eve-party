import React from 'react';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import type { DoorsRoomRules } from './DoorsRulesSlide';
import { Belt, FactoryClock, FactoryHouse, GiftBox } from './toyFactoryArt';

/** What the holding team sees on its phones: names only, or just the number for a wildcard. */
const SAMPLE_CARDS = [
  { title: 'เชียงใหม่', note: 'เห็นแค่ชื่อ' },
  { title: 'ตัวป่วน', note: 'เห็นแค่ 6 คน', isWildcard: true },
  { title: 'ชลบุรี', note: 'เห็นแค่ชื่อ' },
  { title: 'ตัวป่วน', note: 'เห็นแค่ 10 คน', isWildcard: true },
];

export const ToyFactoryRulesSlide: React.FC<{
  rules: DoorsRoomRules;
  onStartGame: () => void;
}> = ({ rules, onStartGame }) => (
  <FactoryHouse isOver className="tf-rules">
    <header>
      {rules.breadcrumb && <div className="tf-kicker">{rules.breadcrumb}</div>}
      <h1>{rules.title}</h1>
      <p>{rules.subtitle}</p>
    </header>

    <section className="tf-demo">
      <div className="tf-demo-row">
        {SAMPLE_CARDS.map((card, i) => (
          <div key={i} className="tf-slot is-open">
            <div className={`tf-label ${card.isWildcard ? 'is-wildcard' : ''}`}>
              <strong>{card.title}</strong>
              <span>{card.note}</span>
            </div>
            <GiftBox index={i} number={i + 1} isOpen />
          </div>
        ))}
      </div>
      <Belt isMoving />
      <div className="tf-demo-dark">
        <FactoryClock seconds={0} isUrgent={false} isBroken />
        <p>
          แก๊งแกล้งดับไฟเมื่อไหร่ นาฬิกาก็มืด
          <br />
          เวลาเหลือเท่าไหร่ ข้าไม่บอก~
        </p>
      </div>
    </section>

    <dl>
      {rules.bottomStrip.map((item) => (
        <div key={item.label} className={item.tone === 'crimson' ? 'is-bad' : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>

    <section className="tf-orders">
      <ul>
        {rules.bullets.map((line, i) => (
          <li key={line}>
            <GiftBox index={i} />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </section>

    <div className="tf-quote">“{rules.krampusQuote}”</div>
    <img className="tf-rules-host" src={KRAMPUS_SPRITES.gift} alt="" />
    <button type="button" className="tf-start" onClick={onStartGame}>
      เริ่มเล่น / ปิดกติกา
    </button>
  </FactoryHouse>
);
