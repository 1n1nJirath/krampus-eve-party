import React, { useEffect, useMemo, useRef } from 'react';
import type { RoundConfig } from '../../types/game';
import {
  getCinemaShow,
  getSlipFrames,
  TICKET_EVERY_MS,
  type ChairHunt,
  type CinemaShow,
  type CinemaTrick,
} from '../../logic/cinemaShow';
import { formatChronoRevealAnswer } from '../../logic/chronoLogic';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX, type SfxName } from '../../utils/sound';
import { useBeats } from '../../utils/useBeats';
import { Bomb, FilmScreen } from './cinemaArt';
import '../../styles/cinemaTricks.css';

type Css = React.CSSProperties & Record<`--${string}`, string | number>;

/** What Krampus says at every step. The last line comes with the answer. */
const LINES: Record<CinemaTrick, string[]> = {
  slip: ['ฟิล์มม้วนนี้เก่าหน่อยนะ~', 'ปีนี้แหละ! ดีใจได้เลย~', 'อ้าว ฟิล์มลื่น~', 'อันนี้ของจริง!'],
  burn: [
    'โหลดแป๊บเดียว~',
    'อีก 1% เอง ใจเย็น~',
    'อุ๊ย หลุด เริ่มใหม่นะ~',
    'กลิ่นอะไรไหม้!?',
    'ฟิล์มไหม้ แต่คำตอบรอด~',
  ],
  shadow: ['ขอเดินผ่านหน่อย~', 'บังเหรอ โทษที~', 'เดี๋ยว นั่นป้ายผิด!', 'เอ้า ดูกันให้เต็มตา~'],
  fuse: ['ถอยไปหน่อย ข้าเตือนแล้วนะ~', 'แป้ก...', 'ไหน ขอเขี่ยดูหน่อย', 'ตู้ม! ออกมาแล้ว~'],
  advert: ['พักชมสิ่งที่น่าสนใจ~', 'กดข้ามได้เลย~', 'กดให้โดนสิ~', 'เหลืออีกตัวเดียวเอง~', 'จบโฆษณาแล้ว เอ้า ดู~'],
  upside: ['ภาพเบลอเหรอ ตาเจ้าต่างหาก~', 'ชัดแล้ว อ่านออกไหม~', 'ตะแคงคออ่านเอาสิ~', 'ก็แค่กลับหัวเอง~'],
  search: ['ตัวไหนน้า~', 'ไม่ใช่ตัวนี้~', 'ตัวนี้ก็ไม่ใช่~', 'ตัวนี้แหละ! ปรบมือ~', 'ล้อเล่น~', 'นี่ต่างหาก!'],
  sink: [
    'เก้าอี้ผิด ข้าถีบลงหลุม~',
    'ไปหนึ่ง~',
    'ไปอีก~',
    'เกาะไว้แน่น ๆ~',
    'ไปอีก~',
    'ไปอีก~',
    'ไปอีก~',
    'ใครยังอยู่บ้าง~',
    'เหลือสองตัว ใครจะร่วง~',
    'บ๊ายบาย~',
    'รอดตัวเดียว!',
  ],
  sniff: [
    'ขอดมหน่อย ตัวไหนถูก~',
    'หอมจัง ตัวนี้ชัวร์!',
    'อืม ไปดูตัวอื่นก่อน~',
    'เดี๋ยวนะ กลิ่นเมื่อกี้...',
    'ตัวนี้! จมูกข้าไม่เคยพลาด~',
  ],
};

/** Sounds at every step, and how long after its start. */
const SOUNDS: Record<CinemaTrick, Array<Array<[SfxName, number?]>>> = {
  slip: [
    [['film-roll']],
    [['trick-tada']],
    [['trick-slide'], ['reel-click', 700], ['reel-click', 1300]],
    [],
  ],
  burn: [[['reel-loop']], [['tick'], ['tick', 900]], [['spell-down']], [['film-burn']], []],
  shadow: [[['trick-tiptoe']], [['trick-tada']], [['trick-spotted']], []],
  fuse: [
    [['fuse-dud']],
    [['trick-pant', 300]],
    [['trick-tiptoe'], ['trick-punch', 1150]],
    [['bomb']],
  ],
  advert: [
    [['ad-jingle']],
    [['trick-slide', 900]],
    [
      ['trick-slide', 200],
      ['trick-snigger', 500],
    ],
    [['ad-jingle']],
    [],
  ],
  upside: [[['trick-wind-up']], [['trick-snigger']], [['chains']], [['slam-light']]],
  search: [
    [['sneak']],
    [['wheel-hop']],
    [['wheel-hop']],
    [['trick-tada']],
    [['power-on'], ['trick-snigger', 300]],
    [],
  ],
  sink: [
    [['drumroll']],
    ...Array.from({ length: 9 }, (): Array<[SfxName]> => [['trick-kick']]),
    [],
  ],
  sniff: [
    [['trick-tiptoe']],
    [['trick-inhale']],
    [['trick-tiptoe']],
    [['trick-spotted']],
    [['trick-chase']],
  ],
};

export interface CinemaMoment {
  show: CinemaShow | null;
  /** How far the joke is: 0 at its start, and the last one is the answer. */
  step: number;
  isRunning: boolean;
  isAnswered: boolean;
  areTicketsOut: boolean;
  line: string | null;
}

/** Runs the joke of this question and its sounds. Without one, everything is out already. */
export function useCinemaMoment(round: RoundConfig, hasWinner: boolean): CinemaMoment {
  const show = getCinemaShow(round);
  const answerStep = show?.stepsMs.length ?? 0;
  const passed = useBeats(
    show?.key ?? null,
    show ? [...show.stepsMs, show.ticketsMs, show.resultMs] : []
  );
  const isRunning = show !== null && passed <= answerStep + 1;
  const step = Math.min(passed, answerStep);
  const trick = show?.trick;

  const hasWinnerRef = useRef(hasWinner);
  hasWinnerRef.current = hasWinner;
  useEffect(() => {
    if (!trick || passed > answerStep + 2) return;
    if (passed <= answerStep) {
      SOUNDS[trick][passed].forEach(([name, delayMs]) => soundFX.play(name, { delayMs }));
      if (passed === answerStep) soundFX.play('answer-cinema');
    } else if (passed === answerStep + 1) {
      [0, 1, 2, 3].forEach((i) =>
        soundFX.play('stamp', {
          delayMs: 150 + i * TICKET_EVERY_MS,
          rate: 0.94 + i * 0.05,
        })
      );
    } else {
      soundFX.play(hasWinnerRef.current ? 'win-cinema' : 'lose-cinema');
    }
  }, [trick, passed, answerStep]);

  return {
    show,
    step,
    isRunning,
    isAnswered: show !== null && passed >= answerStep,
    areTicketsOut: show !== null && passed > answerStep,
    line: trick && isRunning ? LINES[trick][step] : null,
  };
}

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Numbers that only fly past, never the right one. */
function getPassingNumbers(
  { yearMin = 0, yearMax = 100, targetYear }: RoundConfig,
  count: number
): number[] {
  const span = Math.max(1, yearMax - yearMin);
  return range(count).map((i) => {
    const year = yearMin + ((i * 37 + 11) % span);
    return year === targetYear ? year + 1 : year;
  });
}

const PASSING = 14;

const SlippingFilm: React.FC<TrickProps> = ({ round, step, fake, say }) => {
  const frames = useMemo(
    () => [...getPassingNumbers(round, PASSING), ...getSlipFrames(fake, round.targetYear)],
    [round, fake]
  );
  const at =
    step === 0 || step === 1 ? PASSING : step === 2 ? frames.length - 2 : frames.length - 1;
  return (
    <div className={`ct-slip is-${step}`}>
      <ol style={{ '--at': at } as Css}>
        {frames.map((year, i) => (
          <li key={i} className={i === at && step !== 0 ? 'is-on' : undefined}>
            {say(year)}
          </li>
        ))}
      </ol>
    </div>
  );
};

const BurningFilm: React.FC<TrickProps> = ({ round, step, say }) => (
  <>
    {step >= 3 && <div className="cn-answer">{say(round.targetYear)}</div>}
    <div className={`ct-burn is-${step}`}>
      <div className="ct-load">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="4" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <circle
              key={deg}
              cx="24"
              cy="12.5"
              r="5"
              fill="currentColor"
              transform={`rotate(${deg} 24 24)`}
            />
          ))}
        </svg>
        <span>{step === 2 ? 'หลุด! กำลังโหลดใหม่' : 'กำลังโหลดคำตอบ'}</span>
        <b />
        <i />
      </div>
    </div>
    {step >= 3 && <div className={`ct-embers ${step === 3 ? '' : 'is-out'}`} />}
  </>
);

const ShadowOnScreen: React.FC<TrickProps> = ({ round, step, fake, say }) => (
  <>
    <div className="cn-answer">
      {step === 0 ? '????' : say(step >= 3 ? round.targetYear : fake)}
    </div>
    <img className={`ct-shadow is-${step}`} src={KRAMPUS_SPRITES.gavel} alt="" />
  </>
);

const DudBomb: React.FC<TrickProps> = ({ round, step, say }) =>
  step >= 3 ? (
    <>
      <div className="cn-answer">{say(round.targetYear)}</div>
      <div className="ct-blast">
        {range(14).map((i) => (
          <i
            key={i}
            style={
              {
                '--a': `${i * 25.7}deg`,
                '--d': 0.7 + ((i * 7) % 5) * 0.12,
              } as Css
            }
          />
        ))}
      </div>
    </>
  ) : (
    <div className={`ct-bomb is-${step}`}>
      <Bomb />
      <svg viewBox="0 0 200 60" aria-hidden="true">
        <path d="M4 52 C50 8 90 60 130 28 S180 20 196 8" pathLength={100} />
      </svg>
      <span className="ct-smoke" />
      {step >= 1 && <strong>แป้ก</strong>}
      {step === 2 && <img src={KRAMPUS_SPRITES.key} alt="" />}
    </div>
  );

const ADVERTS = [
  {
    pose: KRAMPUS_SPRITES.gift,
    title: 'กระสอบครามปุส',
    text: 'ใส่เด็กดื้อได้ทีละ 3 คน ดิ้นยังไงก็ไม่ขาด',
  },
  {
    pose: KRAMPUS_SPRITES.lantern,
    title: 'ตะเกียงครามปุส',
    text: 'ส่องเจอทุกซอก ต่อให้แอบอยู่ใต้ผ้าห่ม',
  },
];

const Advert: React.FC<TrickProps> = ({ round, step, say }) => {
  if (step >= 4) return <div className="cn-answer">{say(round.targetYear)}</div>;
  const n = step === 3 ? 1 : 0;
  const { pose, title, text } = ADVERTS[n];
  return (
    <div key={n} className={`ct-advert is-${step}`}>
      <img src={pose} alt="" />
      <div>
        <small>โฆษณา {n + 1} จาก 2</small>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
      <em>{step === 0 ? 'ข้ามได้ใน 2 วินาที' : step === 3 ? 'ข้ามไม่ได้หรอก~' : 'ข้ามโฆษณา'}</em>
      {(step === 1 || step === 2) && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M4 2l15 11-7 1 4 7-3.4 1.6L9 15.5l-5 5z"
            fill="#fff"
            stroke="#120c0a"
            strokeWidth="1.6"
          />
        </svg>
      )}
    </div>
  );
};

const UpsideDown: React.FC<TrickProps> = ({ round, step, say }) => (
  <div className={`cn-answer ct-upside is-${step}`}>{say(round.targetYear)}</div>
);

interface TrickProps {
  round: RoundConfig;
  step: number;
  fake: number;
  say: (value: number) => string;
}

const SCREENS: Partial<Record<CinemaTrick, React.FC<TrickProps>>> = {
  slip: SlippingFilm,
  burn: BurningFilm,
  shadow: ShadowOnScreen,
  fuse: DudBomb,
  advert: Advert,
  upside: UpsideDown,
};

/** The film while the answer is being told: the question, and the joke with the number under it. */
export const TrickScreen: React.FC<{
  round: RoundConfig;
  moment: CinemaMoment;
  questionText: string;
  fake: number;
}> = ({ round, moment, questionText, fake }) => {
  const trick = moment.show!.trick;
  const Screen = SCREENS[trick];
  const say = (value: number) => formatChronoRevealAnswer(value, round);
  return (
    <FilmScreen className={`ct is-${trick} ${moment.isAnswered ? 'is-answered' : ''}`}>
      <h1 className={questionText.length > 60 ? 'is-long' : undefined}>{questionText}</h1>
      {Screen ? (
        <Screen round={round} step={moment.step} fake={fake} say={say} />
      ) : (
        <div className="cn-answer">{moment.isAnswered ? say(round.targetYear) : '????'}</div>
      )}
    </FilmScreen>
  );
};

/** The middle of a chair of 2.3, in units of the stage. */
const chairAt = (index: number) => 6.125 + index * 9.75;
const clampChair = (index: number) => Math.min(9, Math.max(0, index));

/** What happens in front of the ten chairs. */
export const ChairTrick: React.FC<{
  moment: CinemaMoment;
  hunt: ChairHunt;
}> = ({ moment, hunt }) => {
  const { show, step } = moment;
  const { right, fake } = hunt;
  if (show?.trick === 'search') {
    const stops = [(right + 5) % 10, (fake + 3) % 10, (right + 7) % 10, fake, fake, right];
    return (
      <div
        className={`ct-spot ${step === 4 ? 'is-off' : ''} ${step === 3 ? 'is-sure' : ''}`}
        style={{ '--x': chairAt(stops[step]) } as Css}
      />
    );
  }
  if (show?.trick === 'sniff') {
    const beyond = clampChair(right + (fake < right ? 3 : -3));
    const stops = [fake > 4 ? 1 : 8, fake, beyond, beyond, right];
    const isLeft = stops[step] < (stops[step - 1] ?? (fake > 4 ? -1 : 10));
    return (
      <div className={`ct-nose is-${step}`} style={{ '--x': chairAt(stops[step]) } as Css}>
        <img
          className={isLeft ? 'is-left' : undefined}
          src={step === 4 ? KRAMPUS_SPRITES.chase : KRAMPUS_SPRITES.lantern}
          alt=""
        />
      </div>
    );
  }
  return null;
};

/** How the joke treats this chair. */
export function getChairTrickClass(moment: CinemaMoment, hunt: ChairHunt, index: number): string {
  if (!moment.isRunning || moment.areTicketsOut) return '';
  if (moment.isAnswered && index === hunt.right) return 'ct-winner';
  if (moment.show?.trick !== 'sink') return '';
  const turn = hunt.wrong.indexOf(index);
  if (turn >= 0 && moment.step > turn) return 'ct-sunk';
  return moment.step === 8 ? 'ct-shaky' : '';
}
