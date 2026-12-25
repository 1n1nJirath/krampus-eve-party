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
import { useStairsShow } from '../utils/useStairsShow';
import { HUNT_BEATS, type StairsFrame } from '../logic/stairsShow';
import {
  getStairsPranks,
  getWaitingPullers,
  STAIRS_HAUNT_SECONDS,
  STAIRS_PULL_SECONDS,
  STAIRS_RUNS,
  THRONE_FALL_STEP,
  THRONE_KICKERS,
} from '../logic/stairsPranks';
import { LAST_STEP } from '../logic/stairsWalk';
import { useSecondsLeft } from '../utils/useSecondsLeft';
import { GallowsKicker } from './display/gallowsArt';
import { StairsHouse, ThroneScene } from './display/stairsArt';
import {
  STATEMENT_LETTERS,
  StairsCaption,
  describeAnswer,
  describeMove,
  isStatementTrue,
  moveTone,
  roundStep,
} from './display/StairsCaption';
import { StairsStage } from './display/StairsStage';

/** Somebody has just been pulled down a step. */
function usePullSound(count: number) {
  const heardRef = useRef(count);
  useEffect(() => {
    if (count > heardRef.current) soundFX.play('chain-yank');
    heardRef.current = count;
  }, [count]);
}

interface Game4Part2StaircaseDisplayProps {
  round: RoundConfig;
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  question: LastManPart2Question;
  submissions?: Partial<Record<TeamId, TeamSubmission>>;
  getAuthoritativeNow: () => number;
}

const PART2_RULES: ReadonlyArray<{ primary: string; secondary: string }> = [
  {
    primary: 'เงินทุก 1,000 ฿ แลกบันไดได้ 1 ขั้น',
    secondary: 'แลกได้ไม่เกิน 5 ขั้น เศษเก็บไว้ใช้ต่อได้ วิญญาณแลกไม่ได้ ต้องเริ่มที่พื้น',
  },
  {
    primary: 'ข้อไหนจริง แตะเลือก ถูกข้อละ 1 ขั้น',
    secondary: 'แก๊งที่รอดตอบ 2 ข้อ วิญญาณ 3 ข้อ ไม่กดอะไรเลย ถอยลง 1 ขั้น',
  },
  {
    primary: 'จะเดินหรือวิ่ง เลือกก่อนเห็นคำถาม',
    secondary: `วิ่งแล้วถูกหมด ขึ้น 2 เท่า พลาดข้อเดียว ร่วงลง 1 ขั้น วิ่งได้แก๊งละ ${STAIRS_RUNS} ครั้ง`,
  },
  {
    primary: 'ตอบถูกหมด ได้ดึงขาแก๊งอื่นลง 1 ขั้น',
    secondary: `ส่วนวิญญาณ หลอกแก๊งที่รอดได้ข้อละครั้ง บังจอมือถือ ${STAIRS_HAUNT_SECONDS} วิ~`,
  },
  {
    primary: 'ข้าไล่ขึ้นไปข้อละ 1.5 ถึง 2 ขั้น ทันใคร เป็นวิญญาณ',
    secondary: 'แอบยัดเงินข้าได้นะ จ่ายหนักสุดข้าไม่จับ แต่ข้าเก็บเงินทุกแก๊ง~',
  },
  {
    primary: 'เป็นวิญญาณแล้วก็ยังปีนต่อได้',
    secondary: 'เจอแก๊งที่รอดบนขั้นเดียวกัน สิงร่างได้ทันที แก๊งนั้นเป็นวิญญาณแทน',
  },
  {
    primary: `ถึงขั้น ${LAST_STEP} แล้ว ต้องนั่งบัลลังก์ให้รอดอีก 1 ข้อ`,
    secondary: `แก๊งอื่นตอบถูกหมด ${THRONE_KICKERS} แก๊งขึ้นไป โดนถีบลงขั้น ${THRONE_FALL_STEP}~`,
  },
];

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

  const active = getActiveTeamIds(teams);
  const isRulesInterstitial = lms.phase === 'PART2_INTRO' || lms.phase === 'PART2_CLUE';
  const isStaircasePreview = lms.phase === 'PART2_STAIRCASE_PREVIEW';
  const isQuestionPhase = lms.phase === 'PART2_QUESTION';
  const isChampion = lms.phase === 'CHAMPION';
  const questionIndex = lms.part2QuestionIndex ?? 0;
  const statements = useMemo(() => getPart2Statements(question), [question]);
  const labelOf = (tid: TeamId) => getDisplayTeamLabel(teams[tid]);

  const show = useStairsShow(round, teams);
  const pranks = getStairsPranks(lms);
  const pullSeconds = useSecondsLeft(pranks.pullEndsAt, getAuthoritativeNow);
  usePullSound(pranks.pulls.length);

  useEffect(() => {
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
      setSecondsLeft(computeSecondsLeft(endAt, getAuthoritativeNow()));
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
                        ? `เอา ${moneyBefore.toLocaleString()} ฿ มาแลก${
                            teams[tid].elfSpent?.includes('STEP_HALF') ? ' เอลฟ์ออมสินต่อขั้นแรกครึ่งราคา' : ''
                          }`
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
        <p className="st-last-word">อ้อ ขั้นที่มี ? น่ะ ลองไปหยุดดูสิ เดี๋ยวก็รู้~</p>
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
          <h1 className={question.questionText?.length > 44 ? 'is-long' : undefined}>
            {question.questionText}
          </h1>
          {clue && <p>ข้าใบ้ให้: {clue}</p>}
        </div>
        <p className="st-ask">
          {pranks.throne
            ? `${labelOf(pranks.throne)} นั่งบัลลังก์อยู่! แก๊งอื่นตอบถูกหมด ${THRONE_KICKERS} แก๊ง ถีบลงมาได้เลย~`
            : 'ข้อไหนจริง ข้อไหนข้าโกหก? อาจจริงหมด หรือโกหกหมดเลยก็ได้~'}
        </p>
        {round.status === 'IDLE' ? (
          <p className="gl-wait">คิดไว้ก่อนเลย เดี๋ยวข้าเปิดตัวเลือกให้~</p>
        ) : (
          <ul className="st-claims">
            {statements.map((st, idx) => (
              <li key={st.index} className={idx === 2 ? 'is-ghost' : undefined}>
                <b>{STATEMENT_LETTERS[idx] ?? idx + 1}</b>
                <div>
                  {idx === 2 && <small>ของวิญญาณเท่านั้น</small>}
                  <span>{st.text}</span>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="st-ledge">
          <div className="st-chaser">
            <p className="st-quote">“ช้าอยู่ได้ ข้าจะถึงตัวแล้วนะ~”</p>
            <img src={KRAMPUS_SPRITES.chase} alt="" />
          </div>
          {active.map((tid) => {
            const sub = submissions[tid];
            const hasAnswered = Boolean(sub && !sub.isAutoTimeout);
            const isGhost = Boolean(lms.teamStates?.[tid]?.isGhost);
            const isSeated = pranks.throne === tid;
            const haunt = pranks.haunts.find((h) => h.target === tid);
            return (
              <figure
                key={tid}
                className={`${hasAnswered || isSeated ? 'is-ready' : ''} ${isGhost ? 'is-ghost' : ''}`}
              >
                {haunt ? (
                  <b className="st-tag is-haunted">โดนหลอก!</b>
                ) : isSeated ? (
                  <b className="st-tag">บนบัลลังก์</b>
                ) : (
                  pranks.runs.includes(tid) && <b className="st-tag">วิ่ง!</b>
                )}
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

  if (isChampion && lms.winnerTeamId && !show?.isRunning) {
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
  const isRunning = Boolean(show?.isRunning);
  // Once the show is over the gangs may still pull each other down
  const frame: StairsFrame = (isRunning && show?.frame) || {
    at: 0,
    beat: 'settled',
    steps: Object.fromEntries(active.map((tid) => [tid, lms.teamStates?.[tid]?.step ?? 0])),
    ghosts: Object.fromEntries(active.map((tid) => [tid, Boolean(lms.teamStates?.[tid]?.isGhost)])),
    krampusStep: lms.krampusStep,
  };
  const stage = (
    <StairsStage
      frame={frame}
      frameIndex={show?.index ?? 0}
      teams={teams}
      activeTeams={active}
    />
  );
  const kicker = <GallowsKicker label={getStairsQuestionLabel(questionIndex + 1)} />;

  if (show && isRunning) {
    const isHunt = HUNT_BEATS.has(frame.beat) && frame.beat !== 'revived';
    return (
      <StairsHouse>
        {stage}
        <div className={`st-dread ${isHunt ? 'is-hunt' : ''}`} />
        {kicker}
        <StairsCaption
          frame={frame}
          frameIndex={show.index}
          teams={teams}
          question={question.questionText}
          statements={statements}
          krampusTarget={lms.krampusStep}
          isTired={Boolean(pranks.show?.isTired)}
          isLastSeat={Boolean(pranks.show?.throneBefore)}
        />
      </StairsHouse>
    );
  }

  const closest = active
    .filter((tid) => !frame.ghosts[tid])
    .sort((a, b) => (frame.steps[a] ?? 0) - (frame.steps[b] ?? 0))[0];
  const caught = lms.part2CollapsedCaughtTeams ?? [];
  const news = caught.length > 0
    ? `ข้าจับได้แล้ว! ${caught.map(labelOf).join(' กับ ')} กลายเป็นวิญญาณ~`
    : closest
    ? `${labelOf(closest)} อีก ${roundStep(
        Math.max(0, (frame.steps[closest] ?? 0) - lms.krampusStep)
      )} ขั้น ข้าก็ถึงตัวแล้ว~`
    : `ข้าพังบันไดถึงขั้น ${lms.krampusStep} แล้วนะ~`;
  const possessions = lms.part2PossessionPairs ?? [];
  const pullers = getWaitingPullers(lms, active, getAuthoritativeNow());
  const turn = isStaircasePreview
    ? 'พร้อมวิ่งหรือยัง~'
    : pullers.length > 0
    ? `${pullers.map(labelOf).join(' ')} เลือกอยู่ว่าจะดึงขาใคร ${Math.min(pullSeconds, STAIRS_PULL_SECONDS)}`
    : 'ข้อหน้าจะเดินหรือวิ่ง เลือกในมือถือเลย~';

  return (
    <StairsHouse>
      {stage}
      {isStaircasePreview ? (
        <header className="gl-game-head">
          <GallowsKicker label={STAIRS_LABEL} />
          <h1>ใครยืนตรงไหนกันบ้าง?</h1>
          <p>จะเดินหรือวิ่ง จะยัดเงินข้าไหม แอบเลือกในมือถือได้เลย~</p>
        </header>
      ) : (
        <>
          {kicker}
          <section className="st-verdict">
            <h1 className="st-asked">{question.questionText}</h1>
            <ul className="st-truths">
              {statements.map((st, idx) => {
                const isTrue = isStatementTrue(st);
                return (
                  <li key={st.index} className={isTrue ? 'is-true' : 'is-lie'}>
                    <b>{STATEMENT_LETTERS[idx] ?? idx + 1}</b>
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
              {pranks.throne && (
                <p>{labelOf(pranks.throne)} นั่งบัลลังก์อยู่ อีกข้อเดียวชนะ~</p>
              )}
              {pranks.pulls.map((pull) => (
                <p key={pull.by} className="is-pull">
                  {labelOf(pull.by)} ดึงขา {labelOf(pull.target)}{' '}
                  {pull.isBlocked ? 'แต่เอลฟ์โต้จับไว้ทัน!' : 'ลง 1 ขั้น!'}
                </p>
              ))}
              {possessions.map((pair) => (
                <p key={pair.ghostTeamId}>
                  {labelOf(pair.ghostTeamId)} สิงร่าง {labelOf(pair.humanTeamId)} ไปแล้ว~
                </p>
              ))}
            </div>
          </section>
        </>
      )}
      <p className="st-turn">{turn}</p>

      <ul
        className="st-tally"
        aria-label={isStaircasePreview ? 'จุดเริ่มของแต่ละแก๊ง' : 'สรุปผลรอบนี้'}
      >
        {active.map((tid) => {
          const isGhost = Boolean(frame.ghosts[tid]);
          const entry = breakdowns[tid];
          return (
            <li key={tid} className={isGhost ? 'is-ghost' : undefined}>
              <img
                className={isGhost ? 'is-ghost' : undefined}
                src={getTeamCharSrc(teams[tid], tid)}
                alt=""
              />
              <strong>{labelOf(tid)}</strong>
              <span>
                {isStaircasePreview
                  ? isGhost
                    ? 'วิญญาณ'
                    : 'พร้อมออกวิ่ง'
                  : entry
                  ? describeAnswer(entry)
                  : pranks.show?.kickedBy
                  ? 'ตกบัลลังก์'
                  : 'นั่งบัลลังก์'}
              </span>
              {!isStaircasePreview && (
                <em className={entry && moveTone(entry.stepsClimbed)}>
                  {entry && describeMove(entry.stepsClimbed)}
                </em>
              )}
              <b>{`ขั้น ${frame.steps[tid] ?? 0}`}</b>
            </li>
          );
        })}
      </ul>
    </StairsHouse>
  );
};
