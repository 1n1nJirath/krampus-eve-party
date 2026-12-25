import React from 'react';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { KrampusHead } from '../FilmReel';
import { CinemaHouse, CinemaSeat, FilmScreen, Shield, TrapEffects } from './cinemaArt';
import type { DoorsRoomRules } from './DoorsRulesSlide';

const HOST_SPRITES = {
  1: KRAMPUS_SPRITES.cinema,
  2: KRAMPUS_SPRITES.dice,
  3: KRAMPUS_SPRITES.chase,
} as const;

/** Example for 2.1: what each guess pays when the answer is 2012. Not the year of a real question. */
const YearStrip: React.FC = () => (
  <div className="cn-strip">
    {Array.from({ length: 9 }, (_, i) => {
      const miss = Math.abs(i - 4);
      const money = [600, 300, 0, -150, -200][miss];
      return (
        <div key={i} className={money > 0 ? 'is-good' : money < 0 ? 'is-bad' : 'is-even'}>
          <i style={{ '--amount': Math.abs(money) } as React.CSSProperties}>
            <span>{money === 0 ? 'เสมอตัว' : money > 0 ? money : `เสีย\n${-money}`}</span>
          </i>
          <b>{2008 + i}</b>
        </div>
      );
    })}
  </div>
);

/** Example for 2.3: ten chairs when the answer is 2020. */
const ChairStrip: React.FC = () => (
  <div className="cn-demo-chairs">
    {Array.from({ length: 10 }, (_, i) => {
      const miss = Math.abs(i - 5);
      return (
        <div key={i} className={`cn-chair ${miss === 0 ? 'is-exact' : miss <= 2 ? 'is-near' : 'is-far'}`}>
          <span>{miss === 0 ? 'ได้ 1,000' : miss <= 2 ? 'ได้ 400' : ''}</span>
          <CinemaSeat plate={<strong>{2015 + i}</strong>} />
        </div>
      );
    })}
  </div>
);

export const CinemaRulesSlide: React.FC<{
  part: 1 | 2 | 3;
  rules: DoorsRoomRules;
  onStartGame: () => void;
}> = ({ part, rules, onStartGame }) => (
  <CinemaHouse isOver className="cn-rules">
    <header>
      {rules.breadcrumb && <div className="cn-kicker">{rules.breadcrumb}</div>}
      <h1>{rules.title}</h1>
      <p>{rules.subtitle}</p>
    </header>

    <FilmScreen>
      {part === 1 && <YearStrip />}
      {part === 2 && (
        <>
          <TrapEffects />
          <p className="cn-shield-rule">
            <Shield /> โล่ 1 ใบ กันกับดักได้ 1 ลูก
          </p>
        </>
      )}
      {part === 3 && <ChairStrip />}
    </FilmScreen>

    <dl>
      {rules.bottomStrip.map((item) => (
        <div key={item.label} className={item.tone === 'crimson' ? 'is-bad' : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>

    <section className="cn-title-card">
      <ul className={part === 1 ? 'is-short' : undefined}>
        {rules.bullets.map((line) => (
          <li key={line}>
            <svg viewBox="-34 -34 68 68" aria-hidden="true">
              <KrampusHead fill="#c9303a" cut="#0c0a09" />
            </svg>
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </section>

    <div className="cn-quote">“{rules.krampusQuote}”</div>
    <img className="cn-rules-host" src={HOST_SPRITES[part]} alt="" />
    <button type="button" className="cn-start" onClick={onStartGame}>
      เริ่มเล่น / ปิดกติกา
    </button>
  </CinemaHouse>
);
