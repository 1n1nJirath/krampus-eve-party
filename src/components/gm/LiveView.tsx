import React from 'react';
import { useGame } from '../../context/GameContext';
import { getMcCue } from '../../logic/mcCues';
import { getMusicKey } from '../../logic/questionMusic';
import { MusicField } from './MusicField';
import { CinemaPanel } from './panels/CinemaPanel';
import { DoorsPanel } from './panels/DoorsPanel';
import { GallowsPanel, StairsPanel } from './panels/GallowsPanel';
import { FinalePanel, HallPanel } from './panels/HallPanel';
import { ToysPanel } from './panels/ToysPanel';
import { isOnStairs, NextStep } from './useNextStep';
import { SecretQuestion, useNowAndNext } from './useQuestions';

interface Props {
  step: NextStep;
  report: (lines: string[]) => void;
}

/** What is up now, what comes next, and the controls that only matter in this part. */
export const LiveView: React.FC<Props> = ({ step, report }) => {
  const { state } = useGame();
  const { round, teams } = state;
  const cue = getMcCue(state);
  const musicKey = getMusicKey(state);
  const { now, next } = useNowAndNext();
  const waiting = cue.waitingFor?.map((tid) => `แก๊ง ${teams[tid].number}`).join(', ');

  return (
    <>
      <header className="gm-head">
        <h1>{cue.place}</h1>
        {cue.progress && <span className="gm-muted">{cue.progress}</span>}
      </header>
      <ol className="gm-path" aria-label="ขั้นตอน">
        {step.path.map((name, i) => (
          <li
            key={name}
            title={name}
            data-done={i < step.at || undefined}
            aria-current={i === step.at ? 'step' : undefined}
          >
            {name}
          </li>
        ))}
      </ol>
      <div className="gm-pair">
        <section className="gm-card gm-now">
          <h2 className="gm-eyebrow">ตอนนี้</h2>
          <p className="gm-say">{cue.now}</p>
          {waiting && <p className="gm-warn">รอ {waiting}</p>}
          {cue.stress.length > 0 && (
            <ul className="gm-notes">
              {cue.stress.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          <Secret question={now} />
        </section>
        <section className="gm-card gm-next">
          <h2 className="gm-eyebrow">ต่อไป</h2>
          <p className="gm-say">{cue.next}</p>
          {next && <p className="gm-eyebrow gm-sub">ข้อถัดไป</p>}
          <Secret question={next} />
        </section>
      </div>
      <Panel report={report} stage={round.gameStage} />
      {musicKey && (
        <section className="gm-sub">
          <MusicField musicKey={musicKey} label="เพลงของข้อนี้จาก YouTube แทนเพลงเกม" />
        </section>
      )}
    </>
  );
};

const Secret: React.FC<{ question?: SecretQuestion }> = ({ question }) =>
  question?.text ? (
    <div className="gm-q">
      <strong>{question.text}</strong>
      {question.answer && <span className="gm-ans">เฉลย: {question.answer}</span>}
    </div>
  ) : null;

const Panel: React.FC<{ report: Props['report']; stage: string }> = ({ report, stage }) => {
  const { state } = useGame();
  const { round } = state;
  switch (stage) {
    case 'LOBBY':
    case 'WORLD_MAP':
      return <HallPanel />;
    case 'POLL_MINE':
      return round.id.startsWith('free-') ? null : <DoorsPanel report={report} />;
    case 'TIMEJINX':
      return round.id.startsWith('free-') ? null : <CinemaPanel report={report} />;
    case 'QUIXORT':
      return round.toyFactory ? <ToysPanel /> : null;
    case 'TRIVIA_MURDER':
      if (!round.lastMan) return null;
      return isOnStairs(round.lastMan.phase) ? <StairsPanel /> : <GallowsPanel />;
    case 'FINALE':
      return <FinalePanel />;
    default:
      return null;
  }
};
