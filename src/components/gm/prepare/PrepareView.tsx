import React, { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useGame } from '../../../context/GameContext';
import { TEAM_ORDER } from '../../../data/initialData';
import {
  CHRONO_BRUTAL_EVENTS,
  CHRONO_GACHA_EFFECTS,
  formatChronoRevealAnswer,
  shouldSpinChronoEventBeforeQuestion,
} from '../../../logic/chronoLogic';
import {
  countPlanned,
  EMPTY_GM_PLAN,
  getPlanKey,
  getWheelKey,
  GmPlan,
  MINIGAME_IDS,
  TOYS_PLAN_KEY,
  withPlanValue,
} from '../../../logic/gmPlan';
import { MC_MINIGAMES } from '../../../logic/mcCues';
import {
  ChronoBrutalEventId,
  ChronoGachaEffectId,
  DoorRevealMode,
  GameStage,
  LastManMinigameId,
  QuestionPreset,
  RoundConfig,
} from '../../../types/game';
import {
  getMinigameMusicKey,
  getStairsMusicKey,
  getToysMusicKey,
  getTriviaMusicKey,
} from '../../../logic/questionMusic';
import { Btn, Pick, Seg } from '../kit';
import { MusicField } from '../MusicField';
import { SPIN_SPEEDS, useGmPlan } from '../useGmPlan';
import { useLastManQuestions } from '../useQuestions';
import {
  BoxEditor,
  CinemaEditor,
  DoorsEditor,
  StatementsEditor,
  TriviaEditor,
} from './QuestionEditors';

interface Item {
  id: string;
  stage: GameStage;
  place: string;
  title: string;
  answer?: string;
  /** What the GM set ahead here, in words */
  planned: string[];
  /** Extra words the search finds this by */
  words: string;
  isUp: boolean;
  plan?: React.ReactNode;
  edit?: React.ReactNode;
  open?: () => void;
}

const ROOM_FILTERS = [
  ['ALL', 'ทุกห้อง'],
  ['POLL_MINE', 'ด่าน 1'],
  ['TIMEJINX', 'ด่าน 2'],
  ['QUIXORT', 'ด่าน 3'],
  ['TRIVIA_MURDER', 'ด่าน 4'],
] as const;

type RoomFilter = (typeof ROOM_FILTERS)[number][0];

const MUSIC_SET = 'เพลงจาก YouTube';

const seconds = (list: number[]) => list.map((n) => [n, `${n} วินาที`] as const);

/** Search anything in the game, set it ahead, and edit the questions. The projector shows none of it. */
export const PrepareView: React.FC<{ onOpened: () => void }> = ({ onOpened }) => {
  const game = useGame();
  const [plan, setPlan] = useGmPlan();
  const items = useItems(plan, setPlan, onOpened);
  const [query, setQuery] = useState('');
  const [room, setRoom] = useState<RoomFilter>('ALL');
  const [isOnlyPlanned, setIsOnlyPlanned] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  // "แก๊ง 2" is one word here, or the 2 would match every question of room 2
  const words = query.toLowerCase().match(/แก๊ง\s*\d|\S+/g) ?? [];
  const shown = items.filter((item) => {
    if (room !== 'ALL' && item.stage !== room) return false;
    if (isOnlyPlanned && item.planned.length === 0) return false;
    const text = [item.place, item.title, item.answer, item.words, ...item.planned]
      .join(' ')
      .toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const count = countPlanned(plan);

  return (
    <>
      <header className="gm-head">
        <div>
          <h1>เตรียมล่วงหน้า</h1>
          <p className="gm-muted">ที่ตั้งไว้ตรงนี้ จอใหญ่และมือถือแก๊งมองไม่เห็น พอถึงข้อนั้นเกมจะใช้เอง</p>
        </div>
        <div className="gm-row">
          <Btn
            kind="plain"
            confirm="คำถามด่าน 1 ที่แก้ไว้จะหาย กดอีกครั้ง"
            onClick={game.resetGame1PresetsToDefault}
          >
            คืนคำถามด่าน 1 เป็นชุดแรก
          </Btn>
          {count > 0 && (
            <Btn
              kind="plain"
              confirm="ที่ตั้งไว้ทั้งหมดจะหาย กดอีกครั้ง"
              onClick={() => setPlan(EMPTY_GM_PLAN)}
            >
              ล้างที่ตั้งไว้ {count} อย่าง
            </Btn>
          )}
        </div>
      </header>
      <div className="gm-stack">
        <div className="gm-search">
          <Search size={18} aria-hidden />
          <input
            className="gm-input"
            type="search"
            aria-label="ค้นหา"
            placeholder="ค้นหา เช่น วงล้อ แก๊ง 2 หรือคำในคำถาม"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="gm-between">
          <Seg label="ห้อง" value={room} options={ROOM_FILTERS} onChange={setRoom} />
          <Btn on={isOnlyPlanned} onClick={() => setIsOnlyPlanned(!isOnlyPlanned)}>
            ดูเฉพาะที่ตั้งไว้
          </Btn>
        </div>
      </div>
      <div className="gm-list" style={{ marginTop: 16 }}>
        {shown.map((item) => {
          const isOpen = openId === item.id;
          return (
            <section key={item.id}>
              <button
                type="button"
                className="gm-item"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : item.id)}
              >
                <span className="gm-muted">{item.place}</span>
                <span>
                  <span className="gm-item-title">{item.title}</span>
                  {item.answer && <span className="gm-small gm-ans">เฉลย: {item.answer}</span>}
                  {item.planned.length > 0 && (
                    <span className="gm-small gm-warn">ตั้งไว้: {item.planned.join(', ')}</span>
                  )}
                  {item.isUp && <span className="gm-small gm-bad">อยู่บนจอตอนนี้</span>}
                </span>
                <ChevronDown
                  size={18}
                  aria-hidden
                  style={{ rotate: isOpen ? '180deg' : undefined }}
                />
              </button>
              {isOpen && (
                <div className="gm-editor gm-stack">
                  {item.plan}
                  {item.edit && (
                    <details className="gm-stack">
                      <summary>แก้ข้อความและเฉลย</summary>
                      <div className="gm-stack" style={{ marginTop: 12 }}>
                        {item.edit}
                      </div>
                    </details>
                  )}
                  {item.open && (
                    <div className="gm-row">
                      <Btn confirm="ข้อที่เล่นอยู่จะถูกทิ้ง กดอีกครั้งเพื่อเปิด" onClick={item.open}>
                        เปิดขึ้นจอใหญ่เลย
                      </Btn>
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
        {shown.length === 0 && <p className="gm-muted">ไม่เจอ ลองคำที่สั้นลง</p>}
      </div>
    </>
  );
};

function useItems(plan: GmPlan, setPlan: (next: GmPlan) => void, onOpened: () => void): Item[] {
  const game = useGame();
  const { state } = game;
  const { round, teams, presets } = state;
  const { part1, part2, now2 } = useLastManQuestions();

  const doors = presets.filter((p) => p.gameStage === 'POLL_MINE');
  const cinema = presets.filter((p) => p.gameStage === 'TIMEJINX');
  const boxes = state.toyFactoryDatasets ?? [];
  const isPresetUp = (p: QuestionPreset) =>
    round.gameStage === p.gameStage && round.presetId === p.id;
  const planSeconds = (key: string, list: number[], label = 'เวลาตอบ') => (
    <Pick
      label={label}
      auto="ตามเดิม"
      value={plan.seconds[key]}
      options={seconds(list)}
      onChange={(v) => setPlan({ ...plan, seconds: withPlanValue(plan.seconds, key, v) })}
    />
  );

  const doorItems = doors.map((p, i): Item => {
    const key = getPlanKey(p.id);
    const reveal = plan.doorReveal[key];
    return {
      id: p.id,
      stage: 'POLL_MINE',
      place: `ข้อ 1.${i + 1}`,
      title: p.questionText,
      words: `ประตู โถงสิบสองประตู ${(p.choices ?? []).map((c) => c.label).join(' ')}`,
      isUp: isPresetUp(p),
      planned: [
        plan.seconds[key] && `ตาละ ${plan.seconds[key]} วินาที`,
        reveal && (reveal === 'instant' ? 'เฉลยทันที' : 'เฉลยพร้อมกัน'),
        plan.music[key] && MUSIC_SET,
      ].filter(Boolean) as string[],
      plan: (
        <>
          <div className="gm-four">
            {planSeconds(key, [20, 25, 30, 60, 90], 'เวลาต่อตา')}
            {p.eightDoorsSubRound !== 'SUB3_POLARITY' && (
              <Pick<DoorRevealMode>
                label="เฉลยประตูเมื่อไหร่"
                auto="ตามเดิม"
                value={reveal}
                options={[
                  ['instant', 'ทันทีที่เลือก'],
                  ['after_all', 'พร้อมกันตอนเลือกครบ'],
                ]}
                onChange={(v) =>
                  setPlan({ ...plan, doorReveal: withPlanValue(plan.doorReveal, key, v) })
                }
              />
            )}
          </div>
          <MusicField musicKey={key} />
        </>
      ),
      edit: <DoorsEditor preset={p} />,
      open: () => {
        game.loadPreset(p);
        onOpened();
      },
    };
  });

  const partNumbers: Record<string, number> = {};
  const cinemaItems = cinema.flatMap((p): Item[] => {
    const sub = p.chronoSubRound ?? 'CHRONO_SUB1_CLASSIC';
    const part = sub === 'CHRONO_SUB1_CLASSIC' ? 1 : sub === 'CHRONO_SUB2_TRAP' ? 2 : 3;
    partNumbers[part] = (partNumbers[part] ?? 0) + 1;
    const place = `ข้อ 2.${part}.${partNumbers[part]}`;
    const key = getPlanKey(p.id);
    const event = plan.events[key];
    const hasWheel =
      part === 2 && shouldSpinChronoEventBeforeQuestion({ presetId: p.id } as RoundConfig);
    const wheels = hasWheel
      ? TEAM_ORDER.map((tid): Item => {
          const wheelKey = getWheelKey(p.id, tid);
          const style = plan.wheelStyle[wheelKey];
          const effect = CHRONO_GACHA_EFFECTS.find((e) => e.id === style);
          return {
            id: wheelKey,
            stage: 'TIMEJINX',
            place: `วงล้อ 2.2.${partNumbers[part]}`,
            title: `แก๊ง ${teams[tid].number} ${teams[tid].name}`,
            words: `วงล้อ หมุน ${place}`,
            isUp: false,
            planned: effect ? [effect.title] : [],
            plan: (
              <>
                <Pick<ChronoGachaEffectId>
                  label="วงล้อจะหมุนแบบไหน (ของที่ได้ยังสุ่มเสมอ)"
                  auto="สุ่มให้"
                  value={style}
                  options={CHRONO_GACHA_EFFECTS.map((e) => [e.id, e.title] as const)}
                  onChange={(v) =>
                    setPlan({ ...plan, wheelStyle: withPlanValue(plan.wheelStyle, wheelKey, v) })
                  }
                />
                {effect && <p className="gm-muted gm-small">{effect.subtitle}</p>}
              </>
            ),
          };
        })
      : [];
    return [
      ...wheels,
      {
        id: p.id,
        stage: 'TIMEJINX',
        place,
        title: p.questionText,
        answer:
          p.targetYear === undefined
            ? undefined
            : formatChronoRevealAnswer(p.targetYear, { ...p, targetYear: p.targetYear }),
        words: `โรงหนังผีสิง ${part === 3 ? 'เก้าอี้' : part === 2 ? 'เหตุการณ์ กับดัก ระเบิด' : ''}`,
        isUp: isPresetUp(p),
        planned: [
          plan.seconds[key] && `${plan.seconds[key]} วินาที`,
          event && CHRONO_BRUTAL_EVENTS.find((e) => e.id === event)?.title,
          plan.music[key] && MUSIC_SET,
        ].filter(Boolean) as string[],
        plan: (
          <>
            <div className="gm-four">
              {planSeconds(key, [25, 30, 45, 60, 90])}
              {part === 2 && (
                <Pick<ChronoBrutalEventId>
                  label="เหตุการณ์ (ถ้าไม่มีแก๊งไหนโดน จะสุ่มให้)"
                  auto="สุ่มให้"
                  value={event}
                  options={CHRONO_BRUTAL_EVENTS.map((e) => [e.id, e.title] as const)}
                  onChange={(v) => setPlan({ ...plan, events: withPlanValue(plan.events, key, v) })}
                />
              )}
            </div>
            <MusicField musicKey={key} />
          </>
        ),
        edit: <CinemaEditor preset={p} />,
        open: () => {
          game.switchChronoSubRound(sub, { presetId: p.id });
          onOpened();
        },
      },
    ];
  });
  const speed: Item = {
    id: 'wheel-speed',
    stage: 'TIMEJINX',
    place: 'วงล้อ 2.2',
    title: 'ความเร็ววงล้อ ใช้กับทุกแก๊ง',
    words: 'วงล้อ หมุน เร็ว ช้า',
    isUp: false,
    planned: plan.spinSpeed ? [SPIN_SPEEDS.find(([id]) => id === plan.spinSpeed)![1]] : [],
    plan: (
      <Pick
        label="ความเร็ว"
        auto="ตามเดิม"
        value={plan.spinSpeed}
        options={SPIN_SPEEDS}
        onChange={(spinSpeed) => setPlan({ ...plan, spinSpeed })}
      />
    ),
  };
  const firstWheel = cinemaItems.findIndex((item) => item.place.startsWith('วงล้อ'));
  if (firstWheel >= 0) cinemaItems.splice(firstWheel, 0, speed);

  const toys: Item = {
    id: 'toys-time',
    stage: 'QUIXORT',
    place: 'ด่าน 3',
    title: 'เวลาเรียงการ์ด ใช้กับทุกรอบ',
    words: 'โรงงานของเล่น',
    isUp: false,
    planned: plan.seconds[TOYS_PLAN_KEY] ? [`${plan.seconds[TOYS_PLAN_KEY]} วินาที`] : [],
    plan: planSeconds(TOYS_PLAN_KEY, [90, 120, 150], 'เวลาเรียง'),
    open: () => {
      game.startToyFactoryGame();
      onOpened();
    },
  };
  const toysMusic = TEAM_ORDER.map((_, i): Item => {
    const key = getToysMusicKey(i + 1);
    return {
      id: key,
      stage: 'QUIXORT',
      place: `รอบ 3.${i + 1}`,
      title: `เพลงของรอบที่ ${i + 1}`,
      words: 'โรงงานของเล่น',
      isUp: round.gameStage === 'QUIXORT' && round.toyFactory?.roundIndex === i + 1,
      planned: plan.music[key] ? [MUSIC_SET] : [],
      plan: <MusicField musicKey={key} />,
    };
  });
  const boxItems = boxes.map((box, i): Item => ({
    id: box.id,
    stage: 'QUIXORT',
    place: `กล่อง ${i + 1}`,
    title: box.title,
    words: `โรงงานของเล่น การ์ด ${box.items.map((it) => it.label).join(' ')}`,
    isUp: round.toyFactory?.selectedDatasetId === box.id,
    planned: [],
    edit: <BoxEditor box={box} />,
  }));

  const usedElsewhere = (n: number, id: LastManMinigameId) =>
    Object.entries(plan.minigames).some(([r, game]) => Number(r) !== n && game === id);
  const gallowsItems = part1.slice(0, 5).map((q, i): Item => {
    const n = i + 1;
    const minigame = plan.minigames[n];
    const right = q.choices.find((c) => c.key === q.correctKey);
    return {
      id: q.id,
      stage: 'TRIVIA_MURDER',
      place: `ลานประหาร ${n}`,
      title: q.questionText,
      answer: `${q.correctKey}. ${right?.label ?? ''}`,
      words: `มินิเกม ${q.choices.map((c) => c.label).join(' ')}`,
      isUp:
        round.gameStage === 'TRIVIA_MURDER' && round.lastMan?.part1Round === n && !now2IsUp(round),
      planned: [
        minigame && MC_MINIGAMES[minigame].name,
        plan.music[getTriviaMusicKey(n)] && MUSIC_SET,
      ].filter(Boolean) as string[],
      plan: (
        <>
          <Pick<LastManMinigameId>
            label="มินิเกม (ถ้าจำนวนแก๊งบนลานเล่นเกมนี้ไม่ได้ จะเลือกให้เอง)"
            auto="เลือกให้ตามจำนวนแก๊ง"
            value={minigame}
            options={MINIGAME_IDS.filter((id) => !usedElsewhere(n, id)).map(
              (id) => [id, MC_MINIGAMES[id].name] as const
            )}
            onChange={(v) => setPlan({ ...plan, minigames: withPlanValue(plan.minigames, n, v) })}
          />
          <MusicField musicKey={getTriviaMusicKey(n)} />
        </>
      ),
      edit: <TriviaEditor question={q} />,
      open: round.lastMan
        ? () => {
            game.prepareLastManPart1Round(n);
            onOpened();
          }
        : undefined,
    };
  });
  const minigameItems = MINIGAME_IDS.map((id): Item => {
    const key = getMinigameMusicKey(id);
    return {
      id: key,
      stage: 'TRIVIA_MURDER',
      place: 'มินิเกม',
      title: MC_MINIGAMES[id].name,
      words: 'ลานประหาร เพลง',
      isUp: false,
      planned: plan.music[key] ? [MUSIC_SET] : [],
      plan: <MusicField musicKey={key} />,
    };
  });
  const stairItems = part2.map((q, i): Item => ({
    id: q.id,
    stage: 'TRIVIA_MURDER',
    place: `บันได คำถาม ${i + 1}`,
    title: q.questionText,
    words: 'บันได 25 ขั้น',
    isUp: now2IsUp(round) && now2?.id === q.id,
    planned: plan.music[getStairsMusicKey(q.id)] ? [MUSIC_SET] : [],
    plan: <MusicField musicKey={getStairsMusicKey(q.id)} />,
    edit: <StatementsEditor question={q} />,
  }));

  return [
    ...doorItems,
    ...cinemaItems,
    toys,
    ...toysMusic,
    ...boxItems,
    ...gallowsItems,
    ...minigameItems,
    ...stairItems,
  ];
}

function now2IsUp(round: RoundConfig): boolean {
  return Boolean(round.lastMan?.phase.startsWith('PART2_'));
}
