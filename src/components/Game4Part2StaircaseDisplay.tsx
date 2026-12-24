import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LastManPart2Question,
  LastManStandingState,
  Part2RevealBreakdownEntry,
  RoundConfig,
  Team,
  TeamId,
  TeamSubmission,
} from '../types/game';
import { getActiveTeamIds } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  cleanPart2ClueText,
  getDefaultPart2KrampusSpeed,
  getPart2Statements,
} from '../logic/game4';
import { STAIRS_LABEL, getStairsQuestionLabel } from '../logic/stageNames';
import { computeSecondsLeft } from '../logic/syncLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { GallowsKicker } from './display/gallowsArt';
import { StairsHouse, ThroneArt, ThroneScene } from './display/stairsArt';

interface Game4Part2StaircaseDisplayProps {
  round: RoundConfig;
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  question: LastManPart2Question;
  submissions?: Partial<Record<TeamId, TeamSubmission>>;
  getAuthoritativeNow: () => number;
}

const LETTERS = ['A', 'B', 'C'] as const;
const LAST_STEP = 25;

const PART2_RULES: ReadonlyArray<{ primary: string; secondary: string }> = [
  {
    primary: 'เงินทุก 500 ฿ แลกบันไดได้ 1 ขั้น',
    secondary: 'แลกได้ไม่เกิน 5 ขั้น เศษที่เหลือข้าเก็บเอง~ วิญญาณแลกไม่ได้ ต้องเริ่มที่พื้น',
  },
  {
    primary: 'ข้อไหนจริง แตะเลือก ข้อไหนไม่จริง ปล่อยไว้',
    secondary: 'แก๊งที่ยังรอดได้ตอบ 2 ข้อ วิญญาณได้ตอบ 3 ข้อ อิจฉาล่ะสิ~',
  },
  {
    primary: 'ตัดสินถูกข้อละ 1 ขั้น',
    secondary: 'คิดว่าไม่จริงสักข้อ ก็กดตอบได้เลย แต่ถ้าไม่กดอะไร ถอยลง 1 ขั้น',
  },
  {
    primary: 'ข้าไล่ขึ้นไปทุกข้อ ข้อละ 1.5 ขั้น พอเริ่มสนุก ข้าเร่งเป็น 2 ขั้น',
    secondary: 'ข้าพังบันไดข้างหลังไปด้วยนะ ใครโดนข้าไล่ทัน กลายเป็นวิญญาณ',
  },
  {
    primary: 'เป็นวิญญาณแล้วก็ยังปีนต่อได้',
    secondary: 'ปีนไปทันแก๊งที่ยังรอดเมื่อไหร่ ได้สิงร่าง แล้วแก๊งนั้นเป็นวิญญาณแทน',
  },
  {
    primary: 'ถึงขั้น 25 ก่อนใคร ชนะ!',
    secondary: 'บัลลังก์ของข้าอยู่บนนั้น อยากได้ก็ขึ้นมาเอา~',
  },
];

/* Staircase geometry in stage units (the stage is 100 x 56.25). Step 0 is the floor. */
const STEP_WIDTH = 2.6;
const FIRST_STEP_LEFT = 19.75;
const FLOOR_CENTER = 13.6;
const KRAMPUS_FLOOR_CENTER = 5;
const TEAM_SPACING = 3.7;

const stepHeight = (step: number) => 3.2 + step * 1.08;
const stepCenter = (step: number, floorCenter: number) => {
  const firstCenter = FIRST_STEP_LEFT + STEP_WIDTH / 2;
  return step >= 1
    ? firstCenter + (step - 1) * STEP_WIDTH
    : floorCenter + step * (firstCenter - floorCenter);
};

const at = (x: number, y: number) => ({ '--x': x, '--y': y }) as React.CSSProperties;
const roundStep = (step: number) => Math.round(step * 10) / 10;

/** Teams close together are pushed apart just enough that nobody hides behind another. */
function spreadApart(centers: number[]): number[] {
  const order = centers.map((_, i) => i).sort((a, b) => centers[a] - centers[b] || a - b);
  const groups: Array<{ members: number[]; middle: number }> = [];
  order.forEach((i) => {
    let group = { members: [i], middle: centers[i] };
    let previous = groups[groups.length - 1];
    while (
      previous &&
      group.middle - previous.middle <
        ((group.members.length + previous.members.length) / 2) * TEAM_SPACING
    ) {
      const members = [...previous.members, ...group.members];
      group = { members, middle: members.reduce((sum, m) => sum + centers[m], 0) / members.length };
      groups.pop();
      previous = groups[groups.length - 1];
    }
    groups.push(group);
  });
  const result = [...centers];
  groups.forEach(({ members, middle }) =>
    members.forEach((m, k) => {
      result[m] = middle + (k - (members.length - 1) / 2) * TEAM_SPACING;
    })
  );
  return result;
}

const describeMove = (steps: number) =>
  steps > 0 ? `ขึ้น ${steps} ขั้น` : steps < 0 ? `ถอย ${-steps} ขั้น` : 'อยู่กับที่';
const moveTone = (steps: number) => (steps > 0 ? 'is-good' : steps < 0 ? 'is-bad' : '');

/**
 * Game 4 part 2 on the big screen: rules and starting steps, the 25-step staircase, the questions
 * and the climb after each answer.
 */
export const Game4Part2StaircaseDisplay: React.FC<Game4Part2StaircaseDisplayProps> = ({
  round,
  lms,
  teams,
  question,
  submissions = {},
  getAuthoritativeNow,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(round.durationSeconds);
  const lastSecRef = useRef(-1);
  const timeUpKeyRef = useRef<string | null>(null);

  const active = getActiveTeamIds(teams);
  const isRulesInterstitial = lms.phase === 'PART2_INTRO' || lms.phase === 'PART2_CLUE';
  const isStaircasePreview = lms.phase === 'PART2_STAIRCASE_PREVIEW';
  const isQuestionPhase = lms.phase === 'PART2_QUESTION';
  const isReveal = lms.phase === 'PART2_REVEAL';
  const isChampion = lms.phase === 'CHAMPION';
  const questionIndex = lms.part2QuestionIndex ?? 0;
  const statements = useMemo(() => getPart2Statements(question), [question]);
  const labelOf = (tid: TeamId) => getDisplayTeamLabel(teams[tid]);

  // -1: the answers are shown, 0..3: that team climbs, 4: Krampus climbs, 5: settled
  const [actorStage, setActorStage] = useState<number>(-1);
  const [actorHopCount, setActorHopCount] = useState<number>(0);

  useEffect(() => {
    setActorStage(-1);
    setActorHopCount(0);
    if (!isReveal) return;

    const timers: number[] = [];
    const schedule = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };
    let cursor = 900;
    for (let team = 0; team < 4; team++) {
      schedule(cursor, () => {
        setActorStage(team);
        setActorHopCount(1);
      });
      schedule(cursor + 480, () => setActorHopCount(2));
      schedule(cursor + 960, () => setActorHopCount(3));
      cursor += 1650;
    }
    schedule(cursor + 250, () => {
      setActorStage(4);
      setActorHopCount(0);
    });
    schedule(cursor + 1500, () => setActorStage(5));

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [isReveal, round.id, lms.part2QuestionIndex]);

  useEffect(() => {
    lastSecRef.current = -1;
    soundFX.cancelScheduledCountdown();
    if (round.status !== 'ACTIVE' || (round.timerEndAt === null && round.timerStartedAt === null)) {
      setSecondsLeft(
        round.timerRemainingMs !== null
          ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
          : round.durationSeconds
      );
      return;
    }
    const endAt =
      typeof round.timerEndAt === 'number'
        ? round.timerEndAt
        : (round.timerStartedAt as number) + round.durationSeconds * 1000;

    const tick = () => {
      const left = computeSecondsLeft(endAt, getAuthoritativeNow());
      setSecondsLeft(left);
      if (left !== lastSecRef.current) {
        lastSecRef.current = left;
        if (left > 0 && left <= 10) {
          soundFX.playGame3CountdownCue(left);
        }
      }
      if (left === 0) {
        const key = `${round.id}:${endAt}`;
        if (timeUpKeyRef.current !== key) {
          timeUpKeyRef.current = key;
          soundFX.playTimeUp();
        }
      }
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [
    round.id,
    round.status,
    round.timerEndAt,
    round.timerStartedAt,
    round.timerRemainingMs,
    round.durationSeconds,
    getAuthoritativeNow,
  ]);

  if (isRulesInterstitial) {
    return (
      <StairsHouse>
        <header className="gl-game-head">
          <GallowsKicker label={STAIRS_LABEL} />
          <h1>ก่อนออกวิ่ง</h1>
        </header>
        <div className="st-taunt">
          <p className="st-quote">“ข้าจะไล่ตามไปทุกขั้นเลย~”</p>
          <img src={KRAMPUS_SPRITES.chase} alt="" />
        </div>

        <section className="st-starts" aria-label="จุดเริ่มของแต่ละแก๊ง">
          <h2>จุดเริ่มของแต่ละแก๊ง</h2>
          <ul>
            {active.map((tid) => {
              const ts = lms.teamStates?.[tid];
              const breakdown = lms.startingStepBreakdown?.[tid];
              const moneyBefore = breakdown?.moneyBefore ?? 0;
              return (
                <li key={tid} className={ts?.isGhost ? 'is-ghost' : undefined}>
                  <img
                    className={ts?.isGhost ? 'is-ghost' : undefined}
                    src={getTeamCharSrc(teams[tid], tid)}
                    alt=""
                  />
                  <div>
                    <strong>{labelOf(tid)}</strong>
                    <small>
                      {ts?.isGhost
                        ? 'วิญญาณ เริ่มที่พื้นนะ'
                        : moneyBefore > 0
                        ? `เอา ${moneyBefore.toLocaleString()} ฿ มาแลก`
                        : 'ไม่มีเงินเลย เริ่มที่พื้นนะ'}
                    </small>
                  </div>
                  <b>{`ขั้น ${breakdown?.bonusSteps ?? lms.part2StartSteps?.[tid] ?? ts?.step ?? 0}`}</b>
                </li>
              );
            })}
            <li className="is-krampus">
              <img src={KRAMPUS_SPRITES.chase} alt="" />
              <div>
                <strong>ครามปุส</strong>
                <small>ออกทีหลัง แต่ข้าเร็วนะ~</small>
              </div>
              <b>ขั้น 0</b>
            </li>
          </ul>
        </section>

        <section className="gl-notice st-rules" aria-label="กติกา">
          <ol>
            {PART2_RULES.map((rule, i) => (
              <li key={rule.primary}>
                <b>{i + 1}</b>
                <div>
                  <strong>{rule.primary}</strong>
                  <small>{rule.secondary}</small>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <p className="st-last-word">เตรียมขาไว้ให้ดี เดี๋ยวข้าพาไปยืนบนบันได~</p>
      </StairsHouse>
    );
  }

  if (isQuestionPhase) {
    const clue = cleanPart2ClueText(question.clueText);
    const isUrgent = round.status === 'ACTIVE' && secondsLeft > 0 && secondsLeft <= 10;
    return (
      <StairsHouse>
        <GallowsKicker label={getStairsQuestionLabel(questionIndex + 1)} />
        <div
          className={`gl-clock ${isUrgent ? 'is-urgent' : ''}`}
          aria-label={`เหลือเวลา ${secondsLeft} วินาที`}
        >
          <b>{secondsLeft}</b>
        </div>
        <div className="gl-notice st-question">
          <h1 className={question.questionText?.length > 60 ? 'is-long' : undefined}>
            {question.questionText}
          </h1>
          {clue && <p>ข้าใบ้ให้: {clue}</p>}
        </div>
        <p className="st-ask">ข้อไหนจริง ข้อไหนข้าโกหก? อาจจริงหมด หรือโกหกหมดเลยก็ได้~</p>
        <ul className="st-claims">
          {statements.map((st, idx) => (
            <li key={st.index} className={idx === 2 ? 'is-ghost' : undefined}>
              <b>{LETTERS[idx] ?? idx + 1}</b>
              <div>
                {idx === 2 && <small>ของวิญญาณเท่านั้น</small>}
                <span>{st.text}</span>
              </div>
            </li>
          ))}
        </ul>

        <div className="st-ledge">
          <div className="st-chaser">
            <p className="st-quote">“ช้าอยู่ได้ ข้าจะถึงตัวแล้วนะ~”</p>
            <img src={KRAMPUS_SPRITES.chase} alt="" />
          </div>
          {active.map((tid) => {
            const sub = submissions[tid];
            const hasAnswered = Boolean(sub && !sub.isAutoTimeout);
            const isGhost = Boolean(lms.teamStates?.[tid]?.isGhost);
            return (
              <figure
                key={tid}
                className={`${hasAnswered ? 'is-ready' : ''} ${isGhost ? 'is-ghost' : ''}`}
              >
                <img
                  className={isGhost ? 'is-ghost' : undefined}
                  src={getTeamCharSrc(teams[tid], tid)}
                  alt=""
                />
                <figcaption>
                  <strong>{labelOf(tid)}</strong>
                  <span>{hasAnswered ? 'ตอบแล้ว!' : ''}</span>
                </figcaption>
              </figure>
            );
          })}
          <dl>
            <div>
              <dt>ถูกข้อละ</dt>
              <dd className="is-good">ขึ้น 1 ขั้น</dd>
            </div>
            <div>
              <dt>ไม่ตอบ</dt>
              <dd className="is-bad">ถอย 1 ขั้น</dd>
            </div>
            <div>
              <dt>ข้อนี้ข้าไล่ขึ้น</dt>
              <dd className="is-bad">
                {getDefaultPart2KrampusSpeed(questionIndex, lms.teamStates, active)} ขั้น
              </dd>
            </div>
          </dl>
        </div>
      </StairsHouse>
    );
  }

  if (isChampion && lms.winnerTeamId) {
    return (
      <StairsHouse className="st-hall">
        <ThroneScene teamId={lms.winnerTeamId} team={teams[lms.winnerTeamId]}>
          <p className="st-decree-line">ถึงบัลลังก์ของข้าจนได้</p>
          <h1>{labelOf(lms.winnerTeamId)}</h1>
          <p className="st-decree-line">ก็ได้... บัลลังก์นี้เป็นของพวกเจ้าแล้ว</p>
        </ThroneScene>
      </StairsHouse>
    );
  }

  const breakdowns: Partial<Record<TeamId, Part2RevealBreakdownEntry>> = {};
  (lms.part2RevealBreakdown || []).forEach((b) => {
    breakdowns[b.teamId] = b;
  });
  const hasKrampusMoved = !isReveal || actorStage >= 4;
  const isFastChase = Object.values(breakdowns).some(
    (b) => (!b.isGhostAfter || b.caughtByCollapse) && (b.targetStep ?? 0) > 12
  );
  const krampusAdvance = isFastChase
    ? 2
    : getDefaultPart2KrampusSpeed(questionIndex, lms.teamStates, active);
  const krampusStep = hasKrampusMoved
    ? lms.krampusStep
    : Math.max(0, roundStep(lms.krampusStep - krampusAdvance));

  const climbers = active.map((tid, idx) => {
    const ts = lms.teamStates?.[tid];
    const b = breakdowns[tid];
    const settled = {
      tid,
      step: ts?.step ?? 0,
      isGhost: Boolean(ts?.isGhost),
      isClimbing: false,
      move: b?.stepsClimbed ?? 0,
      maxChoices: b?.wasGhostBefore ? 3 : 2,
      hasMoved: true,
    };
    if (!b || hasKrampusMoved) return settled;

    const from = b.prevStep ?? settled.step;
    const to = Math.max(0, Math.min(b.wasGhostBefore ? 24.5 : LAST_STEP, from + b.stepsClimbed));
    const hops = actorStage < idx ? 0 : actorStage === idx ? actorHopCount : Infinity;
    return {
      ...settled,
      step: to >= from ? Math.min(to, from + hops) : Math.max(to, from - hops),
      isGhost: Boolean(b.wasGhostBefore),
      isClimbing: actorStage === idx,
      hasMoved: actorStage >= idx,
    };
  });
  const centers = spreadApart(climbers.map((c) => stepCenter(c.step, FLOOR_CENTER)));

  const closest = climbers
    .filter((c) => !c.isGhost)
    .sort((a, b) => a.step - b.step)[0];
  const caught = lms.part2CollapsedCaughtTeams ?? [];
  const news = !hasKrampusMoved
    ? 'ข้อไหนจริงบ้างน้า...'
    : caught.length > 0
    ? `ข้าจับได้แล้ว! ${caught.map(labelOf).join(' กับ ')} กลายเป็นวิญญาณ~`
    : closest
    ? `${labelOf(closest.tid)} อีก ${roundStep(Math.max(0, closest.step - krampusStep))} ขั้น ข้าก็ถึงตัวแล้ว~`
    : `ข้าพังบันไดถึงขั้น ${krampusStep} แล้วนะ~`;
  const possessions = isReveal && hasKrampusMoved ? lms.part2PossessionPairs ?? [] : [];
  const turn = isStaircasePreview
    ? 'พร้อมวิ่งหรือยัง~'
    : actorStage >= 5
    ? 'หายเหนื่อยหรือยัง? ข้อต่อไปมาแล้ว~'
    : actorStage === 4
    ? 'ตาข้าบ้างล่ะ~'
    : actorStage >= 0 && active[actorStage]
    ? `${labelOf(active[actorStage])} กำลังปีน...`
    : '';

  return (
    <StairsHouse>
      {isStaircasePreview ? (
        <header className="gl-game-head">
          <GallowsKicker label={STAIRS_LABEL} />
          <h1>ใครยืนตรงไหนกันบ้าง?</h1>
          <p>ข้านับถึงสามแล้ววิ่งเลยนะ~</p>
        </header>
      ) : (
        <>
          <GallowsKicker label={getStairsQuestionLabel(questionIndex + 1)} />
          <ul className="st-truths">
            {statements.map((st, idx) => {
              const isTrue = Boolean(st.isMatch ?? st.isTrue);
              return (
                <li key={st.index} className={isTrue ? 'is-true' : 'is-lie'}>
                  <b>{LETTERS[idx] ?? idx + 1}</b>
                  <div>
                    <strong>{isTrue ? 'จริง' : 'ไม่จริง'}</strong>
                    <span>{st.text}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="st-news">
            <p>{news}</p>
            {possessions.map((pair) => (
              <p key={pair.ghostTeamId}>
                {labelOf(pair.ghostTeamId)} สิงร่าง {labelOf(pair.humanTeamId)} ไปแล้ว~
              </p>
            ))}
          </div>
        </>
      )}
      {turn && <p className="st-turn">{turn}</p>}

      <section aria-label="บันไดสู่บัลลังก์ 25 ขั้น" className="st-staircase">
        <div className="st-landing">
          <ThroneArt />
        </div>
        {Array.from({ length: LAST_STEP }, (_, i) => {
          const step = i + 1;
          return (
            <i
              key={step}
              className={`${step < krampusStep ? 'is-broken' : ''} ${step % 5 === 0 ? 'is-mark' : ''}`}
              style={at(FIRST_STEP_LEFT + i * STEP_WIDTH, stepHeight(step))}
            >
              <b>{step}</b>
            </i>
          );
        })}
        <div
          className={`st-climber is-krampus ${isReveal && actorStage === 4 ? 'is-climbing' : ''}`}
          style={at(stepCenter(krampusStep, KRAMPUS_FLOOR_CENTER), stepHeight(krampusStep))}
        >
          <img src={KRAMPUS_SPRITES.chase} alt="" />
        </div>
        {climbers.map((c, idx) => (
          <div
            key={c.tid}
            className={`st-climber ${c.isGhost ? 'is-ghost' : ''} ${c.isClimbing ? 'is-climbing' : ''}`}
            style={at(centers[idx], stepHeight(c.step))}
          >
            {c.isClimbing && (
              <span className={`st-move ${moveTone(c.move)}`}>{describeMove(c.move)}</span>
            )}
            <img
              className={c.isGhost ? 'is-ghost' : undefined}
              src={getTeamCharSrc(teams[c.tid], c.tid)}
              alt=""
            />
          </div>
        ))}
      </section>

      <ul
        className="st-tally"
        aria-label={isStaircasePreview ? 'จุดเริ่มของแต่ละแก๊ง' : 'สรุปผลรอบนี้'}
      >
        {climbers.map((c) => (
          <li
            key={c.tid}
            className={`${c.isClimbing ? 'is-climbing' : ''} ${c.isGhost ? 'is-ghost' : ''}`}
          >
            <img
              className={c.isGhost ? 'is-ghost' : undefined}
              src={getTeamCharSrc(teams[c.tid], c.tid)}
              alt=""
            />
            <strong>{labelOf(c.tid)}</strong>
            <span>
              {isStaircasePreview
                ? c.isGhost
                  ? 'วิญญาณ'
                  : 'พร้อมออกวิ่ง'
                : !c.hasMoved
                ? ''
                : c.move < 0
                ? 'ไม่ตอบ'
                : `ถูก ${c.move} จาก ${c.maxChoices} ข้อ`}
            </span>
            {!isStaircasePreview && (
              <em className={moveTone(c.move)}>{c.hasMoved ? describeMove(c.move) : ''}</em>
            )}
            <b>{`ขั้น ${c.step}`}</b>
          </li>
        ))}
      </ul>
    </StairsHouse>
  );
};
