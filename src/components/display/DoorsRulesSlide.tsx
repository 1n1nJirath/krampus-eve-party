import React from 'react';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { Hoof } from './CastleMap';
import {
  DoorChains,
  DoorDefs,
  DoorFrame,
  DoorInside,
  DoorLeaf,
  DoorLeafAjar,
  DoorSvg,
  HallWall,
} from './doorArt';
import { RoomKicker } from './DoorsRoomDisplay';
import { Nail, Paper } from './gateParts';

export interface DoorsRoomRules {
  breadcrumb?: string;
  title: string;
  subtitle?: string;
  krampusQuote: string;
  bullets: string[];
  bottomStrip: Array<{ label: string; value: string; tone?: string }>;
}

type DoorLook = 'good' | 'trap' | 'shut' | 'chained';

/** The twelve doors as they turn out in each round, by rank. */
function getDoorLooks(questionNumber: 1 | 2 | 3): Array<{ rank: number; look: DoorLook }> {
  const ranks = Array.from({ length: 12 }, (_, i) => i + 1);
  if (questionNumber === 3) {
    return ranks
      .reverse()
      .map((rank) => ({ rank, look: rank >= 9 ? 'good' : rank <= 2 ? 'chained' : 'shut' }));
  }
  const [min, max] = questionNumber === 1 ? [1, 5] : [3, 7];
  return ranks.map((rank) => ({ rank, look: rank >= min && rank <= max ? 'good' : 'trap' }));
}

export const DoorsRulesSlide: React.FC<{
  questionNumber: 1 | 2 | 3;
  rules: DoorsRoomRules;
  onStartGame: () => void;
}> = ({ questionNumber, rules, onStartGame }) => (
  <div className="dr is-over">
    <DoorDefs />
    <HallWall />
    <div className="dr-stage dr-rules">
      <header>
        {rules.breadcrumb && <RoomKicker label={rules.breadcrumb} />}
        <h1>{rules.title}</h1>
        <p>{rules.subtitle}</p>
      </header>

      <section className="dr-demo">
        <div className="dr-demo-doors">
          {getDoorLooks(questionNumber).map(({ rank, look }, i) => (
            <div key={rank} className={`dr-demo-door is-${look}`}>
              <DoorSvg>
                {look === 'good' || look === 'trap' ? (
                  <>
                    <DoorInside look={look} />
                    <DoorLeafAjar />
                  </>
                ) : (
                  <DoorLeaf variant={i} />
                )}
                {look === 'chained' && <DoorChains />}
                <DoorFrame />
              </DoorSvg>
              {look !== 'chained' && <b>{look === 'shut' ? rank : `ที่ ${rank}`}</b>}
            </div>
          ))}
        </div>
        <p>
          {questionNumber === 3 ? (
            <>
              ครบ 3 รอบ หรือเหลือ 2 บาน ก็จบ
              <br />
              ไฟหมด... ตายทันที!
            </>
          ) : (
            'มีของดี 5 บาน กับดักอีก 7 บาน ระวังล่ะ~'
          )}
        </p>
        <dl>
          {rules.bottomStrip.map((item) => (
            <div key={item.label} className={item.tone === 'crimson' ? 'is-bad' : undefined}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="dr-orders">
        <Paper w={46} h={35} seed={11} />
        <Nail className="is-left" />
        <Nail className="is-right" />
        <ul>
          {rules.bullets.map((line) => (
            <li key={line}>
              <Hoof />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="dr-quote">“{rules.krampusQuote}”</div>
      <img
        className="dr-rules-host"
        src={questionNumber === 3 ? KRAMPUS_SPRITES.lantern : KRAMPUS_SPRITES.key}
        alt=""
      />
      <button type="button" onClick={onStartGame}>
        เริ่มเล่น / ปิดกติกา
      </button>
    </div>
  </div>
);
