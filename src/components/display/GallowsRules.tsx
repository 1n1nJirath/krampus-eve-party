import React from 'react';
import type { LastManMinigameId } from '../../types/game';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { Dice3DCube } from '../Dice3DCube';
import { GothicWineChalice } from '../GothicWineChalice';
import type { DoorsRoomRules } from './DoorsRulesSlide';
import { GallowsKicker, Hearts, useStageUnit } from './gallowsArt';
import { AxeIcon, CandleIcon, CoinsIcon, CrownIcon, HeartIcon, SkullIcon } from './gallowsIcons';

export type GallowsRulesText = DoorsRoomRules;
type Topic = 'PART1_TRIVIA' | LastManMinigameId | 'PART2_STAIRCASE';

const HOST: Record<Topic, string> = {
  PART1_TRIVIA: KRAMPUS_SPRITES.gavel,
  DEATH_DICE: KRAMPUS_SPRITES.dice,
  POISONED_WINE: KRAMPUS_SPRITES.poison,
  AMIDAKUJI: KRAMPUS_SPRITES.lantern,
  SPLIT_OR_STEAL: KRAMPUS_SPRITES.gold,
  DARE_VOTE: KRAMPUS_SPRITES.gavel,
  PART2_STAIRCASE: KRAMPUS_SPRITES.chase,
};

const Plate: React.FC<{ caption: string; tone?: 'good' | 'bad'; children: React.ReactNode }> = ({
  caption,
  tone,
  children,
}) => (
  <figure className={tone ? `is-${tone}` : undefined}>
    <div>{children}</div>
    <figcaption>{caption}</figcaption>
  </figure>
);

/** What the room or the toy looks like, so the rules can be read from the picture too. */
const RulesPicture: React.FC<{ topic: Topic }> = ({ topic }) => {
  const unit = useStageUnit();
  switch (topic) {
    case 'PART1_TRIVIA':
      return (
        <>
          <Plate caption={'มีหัวใจ\nแก๊งละ 3 ดวง'}>
            <Hearts count={3} />
          </Plate>
          <Plate caption="แพ้มินิเกม หายไป 1 ดวง" tone="bad">
            <Hearts count={2} />
          </Plate>
          <Plate caption="หมดเมื่อไหร่ เป็นวิญญาณ" tone="bad">
            <img className="is-ghost" src="/art/char-1.png" alt="" />
          </Plate>
        </>
      );
    case 'DEATH_DICE':
      return (
        <>
          <Plate caption="เต๋าของพวกเจ้า">
            <Dice3DCube value={5} size={unit * 7} variant="team1" />
          </Plate>
          <Plate caption="เต๋าเลือดของข้า" tone="bad">
            <Dice3DCube value={3} size={unit * 7} variant="blood" />
          </Plate>
          <Plate caption="เต๋าลวงตา" tone="bad">
            <Dice3DCube value={4} size={unit * 7} variant="illusion" />
          </Plate>
        </>
      );
    case 'POISONED_WINE':
      return (
        <>
          {[1, 2, 3, 4].map((num) => (
            <Plate key={num} caption={num === 3 ? 'ยาพิษ!' : `แก้ว ${num}`} tone={num === 3 ? 'bad' : undefined}>
              <GothicWineChalice
                numeral={num}
                variant={num === 3 ? 'poisoned' : 'normal'}
                className="gl-rules-goblet"
                showBaseNumeral={false}
              />
            </Plate>
          ))}
        </>
      );
    case 'AMIDAKUJI':
      return (
        <svg viewBox="0 0 47 21" aria-hidden="true" className="gl-rules-paths">
          <g stroke="#8d7352" strokeWidth="0.5">
            {[4, 11.8, 19.6, 27.4, 35.2, 43].map((x) => (
              <line key={x} x1={x} x2={x} y1="0" y2="21" />
            ))}
            <path d="M4 14H11.8M19.6 4H27.4M27.4 12H35.2M35.2 5H43M35.2 17H43" />
          </g>
          <path d="M11.8 0V8H19.6V16H27.4V21" fill="none" stroke="#f59e0b" strokeWidth="0.9" />
          <path d="M11.8 8H19.6M19.6 16H27.4" stroke="#f59e0b" strokeWidth="0.9" />
          <circle cx="11.8" cy="1.2" r="1.2" fill="#f59e0b" />
          <circle cx="27.4" cy="19.8" r="1.2" fill="#f59e0b" />
        </svg>
      );
    case 'DARE_VOTE':
      return (
        <>
          <Plate caption="ไว้ชีวิต" tone="good">
            <CandleIcon className="gl-big" />
          </Plate>
          <Plate caption="ประหาร" tone="bad">
            <AxeIcon className="gl-big" />
          </Plate>
        </>
      );
    case 'SPLIT_OR_STEAL':
      return (
        <>
          <Plate caption={'แบ่งกันทุกแก๊ง\nได้ทุกแก๊ง'} tone="good">
            <CoinsIcon className="gl-big" />
          </Plate>
          <Plate caption={'แย่งแก๊งเดียว\nได้ 300 ฿'}>
            <CrownIcon className="gl-big" />
          </Plate>
          <Plate caption={'แย่งชนกัน\nเจ็บทุกแก๊ง'} tone="bad">
            <SkullIcon className="gl-big" />
          </Plate>
        </>
      );
    case 'PART2_STAIRCASE':
      return (
        <div className="gl-rules-stairs">
          {[
            { name: 'ข้าไล่พังบันไดขึ้นมา', src: KRAMPUS_SPRITES.chase, look: 'is-krampus' },
            { name: 'แก๊งที่รอด', src: '/art/char-2.png', look: '' },
            { name: 'วิญญาณ สิงร่างได้', src: '/art/char-1.png', look: 'is-ghost' },
          ].map((step) => (
            <figure key={step.name}>
              <img className={step.look} src={step.src} alt="" />
              <figcaption>{step.name}</figcaption>
            </figure>
          ))}
        </div>
      );
  }
};

/** Rules nailed to the wall: a picture on the left, Krampus's notice on the right. */
export const GallowsRules: React.FC<{ topic: Topic; rules: GallowsRulesText }> = ({
  topic,
  rules,
}) => (
  <div className="gl-rules-page">
    <header>
      {rules.breadcrumb && <GallowsKicker label={rules.breadcrumb} />}
      <h1>{rules.title}</h1>
      <p>{rules.subtitle}</p>
    </header>
    <div className="gl-picture">
      <RulesPicture topic={topic} />
    </div>
    <dl>
      {rules.bottomStrip.map((item) => (
        <div key={item.label} className={item.tone === 'crimson' ? 'is-bad' : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
    <div className="gl-notice gl-orders">
      <ul>
        {rules.bullets.map((line) => (
          <li key={line}>
            <HeartIcon />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
    <div className="gl-quote">“{rules.krampusQuote}”</div>
    <img className="gl-host" src={HOST[topic]} alt="" />
  </div>
);
