import React from 'react';
import type {
  LastManPart1Question,
  LastManStandingState,
  RoundConfig,
  Team,
  TeamId,
  TeamSubmission,
} from '../../types/game';
import { getRoom4Label } from '../../logic/stageNames';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getAnswerShow } from '../../logic/gallowsShow';
import { useBeats } from '../../utils/useBeats';
import {
  AnswerScenery,
  Choice,
  getAnswerBeats,
  getAnswerMoment,
  useAnswerSounds,
} from './AnswerTricks';
import { HauntedFrame } from './HauntedFrame';
import { GallowsKicker, Hearts, Prisoner } from './gallowsArt';

export const GallowsIntro: React.FC<{ label: string }> = ({ label }) => (
  <>
    <header className="gl-game-head">
      <GallowsKicker label={label} />
    </header>
    <div className="gl-intro">
      <img src={KRAMPUS_SPRITES.gavel} alt="" />
      <div className="gl-notice">
        <h1>มาถึงห้องสุดท้ายจนได้สินะ~</h1>
        <p>
          เอาชีวิตให้รอด 5 รอบก่อน
          <br />
          แล้วค่อยไปแย่งบัลลังก์ของข้า
        </p>
        <p>
          เก็บเงินไว้ให้ดีล่ะ
          <br />
          <em>ทุก 1,000 ฿ แลกบันไดได้ 1 ขั้น</em>
        </p>
      </div>
    </div>
  </>
);

export const GallowsTriviaStage: React.FC<{
  round: RoundConfig;
  lms: LastManStandingState;
  question: LastManPart1Question;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
  submissions: Partial<Record<TeamId, TeamSubmission>>;
}> = ({ round, lms, question, teams, activeTeams, submissions }) => {
  const show = getAnswerShow(round);
  const beats = show ? getAnswerBeats(show) : [];
  const passed = useBeats(show?.key ?? null, beats);
  const ms = passed === Infinity ? Infinity : (beats[passed - 1] ?? -1);
  const moment = show && getAnswerMoment(show, ms);
  const isShowRunning = show !== null && passed < beats.length;
  const isAnswerShown = lms.phase !== 'PART1_TRIVIA' && !isShowRunning;
  const areChoicesHidden = lms.phase === 'PART1_TRIVIA' && round.status === 'IDLE';
  const isShaken = show?.trick === 'snap' && Boolean(moment?.target?.isHit);
  const safeTeams = activeTeams.filter((tid) => {
    const ts = lms.teamStates?.[tid];
    return !ts?.isGhost && !ts?.inKillingFloor;
  });
  const reward = (safeTeams.length === 1 ? 500 : 250) + (lms.part1RoundBonusAll ?? 0);
  useAnswerSounds(show, ms, safeTeams.length > 0);
  const longestChoice = Math.max(...question.choices.map((c) => c.label.length));

  return (
    <>
      <GallowsKicker label={getRoom4Label(lms.part1Round)} />
      <div className={`as-scene ${moment?.isDuel ? 'is-close' : ''} ${isShaken ? 'is-hit' : ''}`}>
        <div className={`gl-notice gl-question ${question.imageUrl ? 'has-image' : ''}`}>
          {question.imageUrl && <HauntedFrame src={question.imageUrl} alt="" />}
          <h1 className={question.questionText.length > 90 ? 'is-long' : undefined}>
            {question.questionText}
          </h1>
        </div>

        {areChoicesHidden ? (
          <p className="gl-wait">คิดไว้ก่อนเลย เดี๋ยวข้าเปิดตัวเลือกให้~</p>
        ) : (
          <ol
            className={`gl-choices ${longestChoice > 34 ? 'is-long' : ''} ${moment?.isDuel ? 'is-duel' : ''}`}
          >
            {question.choices.map((c, i) => (
              <Choice
                key={c.key}
                choiceKey={c.key}
                label={c.label}
                isInRightColumn={i % 2 === 1}
                isRightWithoutShow={isAnswerShown && c.key === question.correctKey}
                show={show}
                moment={moment}
              />
            ))}
          </ol>
        )}

        <div className="gl-floor">
          {activeTeams.map((tid) => {
            const ts = lms.teamStates?.[tid];
            const isGhost = Boolean(ts?.isGhost);
            const isCaught = isAnswerShown && Boolean(ts?.inKillingFloor);
            const look = isGhost ? 'ghost' : !isAnswerShown ? 'plain' : isCaught ? 'caught' : 'safe';
            return (
              <Prisoner key={tid} teamId={tid} team={teams[tid]} look={look}>
                {isGhost ? <span>เป็นวิญญาณ</span> : <Hearts count={ts?.hearts ?? 3} />}
                <span className="gl-status">
                  {isGhost
                    ? 'ลอยดูอยู่~'
                    : isCaught
                      ? 'ลงมาหาข้าเลย~'
                      : isAnswerShown
                        ? `รอด ได้ ${reward} ฿`
                        : isShowRunning
                          ? 'ลุ้นอยู่...'
                          : submissions[tid]
                            ? 'ตอบแล้ว'
                            : 'คิดอยู่...'}
                </span>
              </Prisoner>
            );
          })}
        </div>
        {show && moment && isShowRunning && (
          <AnswerScenery
            show={show}
            moment={moment}
            ms={ms}
            choiceKeys={question.choices.map((c) => c.key)}
          />
        )}
      </div>
    </>
  );
};
