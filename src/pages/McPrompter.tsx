import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { KrampusGameState, RoundConfig, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getPhaseBriefingKey, SLIDE_SPECS } from '../components/PhaseBriefingModal';
import { GAME4_RULE_SLIDES, resolveInitialGame4RuleSlide } from '../components/Game4RulesOverlay';
import { getDisplayTeamLabel, shouldShowQuestionOnPlayerScreen } from '../logic/adminFlowLogic';
import { TRAP_RULES } from '../logic/chronoLogic';
import { ELVES, getShownMoney } from '../logic/elfAuction';
import { getExtraTimeWindowMs } from '../logic/extraTime';
import { getPart2QuestionByIndex, getPart2Statements } from '../logic/game4';
import { getMcCue, MC_STOPS } from '../logic/mcCues';
import { getPollMineRuleText } from '../logic/pollMine';
import { getQuestionsForMode } from '../logic/questionModeLogic';
import { computeSecondsLeft } from '../logic/syncLogic';
import { shouldMaskPlayClockForBlackout } from '../logic/toyFactoryLogic';
import { useScreenWakeLock } from '../utils/useScreenWakeLock';

interface McRules {
  title: string;
  bullets: string[];
  bottomStrip: Array<{ label: string; value: string }>;
}

/** The same rules as the big screen's slide for this part. */
function getRules(round: RoundConfig): McRules | null {
  const key = getPhaseBriefingKey(round);
  if (!key) return null;
  if (key === 'TRIVIA_MURDER:PART1' || key === 'TRIVIA_MURDER:PART2') {
    const lms = round.lastMan;
    const isMinigameUp = lms?.phase === 'MINIGAME_RULES';
    return (
      (isMinigameUp && GAME4_RULE_SLIDES.find((s) => s.id === lms?.activeMinigame)) ||
      GAME4_RULE_SLIDES[resolveInitialGame4RuleSlide(round)]
    );
  }
  const spec = SLIDE_SPECS[key];
  const bullets = spec.bullets.map((b) => getPollMineRuleText(b, round));
  // On the big screen the slide draws these as a picture
  return { ...spec, bullets: key === 'TIMEJINX:CHRONO_SUB2_TRAP' ? [...bullets, ...TRAP_RULES] : bullets };
}

/** What the audience can read on the big screen now, so the MC can read it out from the phone. */
function getQuestion(state: KrampusGameState): { text: string; lines: string[]; opened?: string[] } | null {
  const { round } = state;
  const lms = round.lastMan;
  if (round.elfIntro || round.briefingOpen || round.isIntermission) return null;
  if (state.showLeaderboardOverlay || !shouldShowQuestionOnPlayerScreen(round)) return null;
  if (round.gameStage === 'TRIVIA_MURDER') {
    if (lms?.phase === 'PART1_TRIVIA') {
      const list =
        state.lastManPart1Questions ??
        getQuestionsForMode(state.gameMode || 'live').lastManPart1Questions;
      const q = list[(lms.part1Round - 1) % list.length];
      return {
        text: q.questionText,
        lines: round.status === 'IDLE' ? [] : q.choices.map((c) => `${c.key} ${c.label}`),
      };
    }
    const isStairsReveal = lms?.phase === 'PART2_REVEAL';
    if (lms && (isStairsReveal || lms.phase === 'PART2_QUESTION')) {
      const q = getPart2QuestionByIndex(
        state.lastManPart2Questions,
        lms.part2QuestionIndex,
        lms.part2QuestionOrder
      );
      return {
        text: q.questionText,
        lines: (round.status === 'IDLE' ? [] : getPart2Statements(q)).map(
          (s, i) =>
            `${'ABC'[i]} ${s.text}${isStairsReveal ? (s.isTrue ? ' (จริง)' : ' (ไม่จริง)') : ''}`
        ),
      };
    }
    return null;
  }
  if (round.gameStage === 'POLL_MINE' && round.pollMineTurnPhase !== 'GAME1_SUMMARY') {
    const doors = round.choices.slice(0, round.choiceCount);
    if (round.status === 'REVEALED') {
      return {
        text: round.questionText,
        lines: doors
          .filter((c) => c.rank)
          .sort((x, y) => x.rank! - y.rank!)
          .map((c) => `อันดับ ${c.rank} ${c.label}`),
      };
    }
    const toLine = (c: (typeof doors)[number]) => `${c.key} ${c.label}`;
    return {
      text: round.questionText,
      lines: doors.map(toLine),
      opened: doors.filter((c) => c.isOpened).map(toLine),
    };
  }
  return round.gameStage === 'TIMEJINX' ? { text: round.questionText, lines: [] } : null;
}

function getClock(state: KrampusGameState, now: number): { text: string; isUrgent: boolean } | null {
  const { round } = state;
  const auctionEnd = round.introStep === 'AUCTION' && state.elfAuction?.countdownEndsAt;
  const buyMs = getExtraTimeWindowMs(round, now);
  const isRunning = round.status === 'ACTIVE' && round.isTimerRunning !== false;
  if (shouldMaskPlayClockForBlackout(round, now)) return { text: '??', isUrgent: true };
  let seconds: number;
  if (auctionEnd) seconds = computeSecondsLeft(auctionEnd, now);
  else if (buyMs > 0) seconds = Math.ceil(buyMs / 1000);
  else if (isRunning && round.timerEndAt) seconds = computeSecondsLeft(round.timerEndAt, now);
  else if (round.status === 'ACTIVE' && round.timerStartedAt) return { text: 'หยุดเวลา', isUrgent: false };
  else return null;
  return { text: String(seconds), isUrgent: seconds <= 10 };
}

function getGangStatus(state: KrampusGameState, tid: TeamId): string {
  const { round } = state;
  const team = state.teams[tid];
  const lmsTeam = round.lastMan?.teamStates?.[tid];
  if (round.gameStage === 'POLL_MINE') return `ไฟ ${team.shields} ดวง`;
  if (round.gameStage === 'TRIVIA_MURDER' && lmsTeam) {
    if (round.lastMan!.phase.startsWith('PART2_')) {
      return `ขั้น ${lmsTeam.step}${lmsTeam.isGhost ? ' (วิญญาณ)' : ''}`;
    }
    return lmsTeam.isGhost ? 'วิญญาณ' : `หัวใจ ${lmsTeam.hearts} ดวง`;
  }
  if (team.elf) return ELVES[team.elf].name;
  return round.introStep === 'AUCTION' ? 'ยังไม่มีเอลฟ์' : '';
}

const Section: React.FC<{ title: string; className?: string; children: React.ReactNode }> = ({
  title,
  className,
  children,
}) => (
  <section className={className}>
    <h2 className="text-base font-bold text-slate-400 mb-1.5">{title}</h2>
    {children}
  </section>
);

/** The MC's phone: where the show is, what to say, what comes next. Read-only, and made to be read. */
export const McPrompter: React.FC = () => {
  const { state, getAuthoritativeNow, isConnected, syncStalled, requestManualSync } = useGame();
  const [now, setNow] = useState(() => getAuthoritativeNow());
  useScreenWakeLock(true);
  useEffect(() => {
    const id = setInterval(() => setNow(getAuthoritativeNow()), 250);
    return () => clearInterval(id);
  }, [getAuthoritativeNow]);

  const { round, teams } = state;
  const cue = getMcCue(state);
  const rules = getRules(round);
  const question = getQuestion(state);
  const clock = getClock(state, now);
  const isBuyWindow = getExtraTimeWindowMs(round, now) > 0;
  // Once the 12 doors have been read out, their long list goes below the rules
  const isDoorTurn = round.gameStage === 'POLL_MINE' && round.status === 'ACTIVE';
  const stress =
    round.briefingOpen && !round.elfIntro && !round.isIntermission && rules
      ? rules.bottomStrip.map((s) => `${s.label} ${s.value}`)
      : cue.stress;

  return (
    <div className="min-h-[100dvh] bg-[#0b0d12] text-white flex flex-col">
      <header className="sticky top-0 z-10 bg-[#0b0d12] border-b border-slate-700 px-4 pt-3 pb-2">
        <ol className="flex gap-1 mb-2">
          {MC_STOPS.map((stop, i) => (
            <li
              key={stop}
              aria-current={i === cue.stop ? 'step' : undefined}
              className={`flex-1 rounded py-1 text-center text-xs font-bold whitespace-nowrap ${
                i === cue.stop
                  ? 'bg-amber-400 text-black'
                  : i < cue.stop
                  ? 'bg-slate-700 text-slate-300'
                  : 'bg-slate-900 text-slate-500'
              }`}
            >
              {stop}
            </li>
          ))}
        </ol>
        <div className="flex items-center justify-between gap-3 min-h-[56px]">
          <div className="min-w-0">
            <div className="text-xl font-bold leading-tight">{cue.place}</div>
            {cue.progress && <div className="text-base text-slate-300">{cue.progress}</div>}
          </div>
          {clock && (
            <div
              role="timer"
              className={`shrink-0 font-bold tabular-nums leading-none ${
                clock.text.length > 3 ? 'text-xl' : 'text-5xl'
              } ${clock.isUrgent ? 'text-red-400' : 'text-white'}`}
            >
              {clock.text}
            </div>
          )}
        </div>
        {(syncStalled || !isConnected) && (
          <button
            type="button"
            onClick={requestManualSync}
            className="mt-2 w-full min-h-[48px] rounded bg-red-700 text-lg font-bold"
          >
            สัญญาณหลุด ข้อมูลอาจไม่ล่าสุด แตะเพื่อต่อใหม่
          </button>
        )}
      </header>

      <main className="flex-1 px-4 py-4 flex flex-col gap-5">
        <p className="text-[28px] leading-snug font-bold text-amber-300" aria-live="polite">
          {isBuyWindow ? 'หมดเวลา ถามว่าแก๊งไหนจะซื้อเวลาเพิ่ม' : cue.now}
        </p>

        {cue.answer && (
          <p className="rounded-lg bg-emerald-900 px-4 py-3 text-2xl font-bold">เฉลย {cue.answer}</p>
        )}

        {question && (
          <div className={`rounded-lg bg-slate-800 px-4 py-3 ${isDoorTurn ? 'order-1' : ''}`}>
            <p className="text-xl font-bold leading-relaxed">{question.text}</p>
            {question.lines.length > 0 && (
              <ul className={`mt-2 text-lg leading-snug ${question.lines.length > 4 ? 'grid grid-cols-2 gap-x-4 gap-y-1' : 'space-y-1.5'}`}>
                {question.lines.map((line) => (
                  <li
                    key={line}
                    className={question.opened?.includes(line) ? 'text-slate-500 line-through' : ''}
                  >
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {stress.length > 0 && (
          <Section title="ต้องเน้น">
            <ul className="space-y-2.5 text-xl leading-snug">
              {stress.map((line) => (
                <li key={line} className="border-l-4 border-amber-400 pl-3">
                  {line}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {cue.waitingFor && round.status !== 'REVEALED' && (
          <p className="text-xl font-bold">
            {cue.waitingFor.length
              ? `ยังรอ ${cue.waitingFor.map((tid) => getDisplayTeamLabel(teams[tid])).join(', ')}`
              : 'ครบทุกแก๊งแล้ว'}
          </p>
        )}

        <Section title="ตอนนี้แต่ละแก๊ง" className={isDoorTurn ? 'order-1' : ''}>
          <ul className="divide-y divide-slate-800 text-lg">
            {TEAM_ORDER.map((tid) => {
              const money = getShownMoney(state, tid);
              return (
                <li key={tid} className="grid grid-cols-[1fr_1.3fr_auto] gap-2 py-1.5">
                  <span className="font-bold">{getDisplayTeamLabel(teams[tid])}</span>
                  <span className="text-slate-300">{getGangStatus(state, tid)}</span>
                  <span className="tabular-nums">
                    {money === null ? '' : `${money.toLocaleString()} ฿`}
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>

        {rules && (
          <details className="order-2 rounded-lg bg-slate-900 px-4 py-3">
            <summary className="min-h-[32px] text-lg font-bold cursor-pointer">
              กติกาเต็ม {rules.title}
            </summary>
            <ul className="mt-3 space-y-3 text-lg leading-relaxed list-disc pl-5">
              {rules.bullets.map((b) => (
                <li key={b} className="whitespace-pre-line">
                  {b}
                </li>
              ))}
              {rules.bottomStrip.map((s) => (
                <li key={s.label}>
                  {s.label} <b>{s.value}</b>
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>

      <footer className="sticky bottom-0 bg-slate-800 border-t border-slate-600 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <p className="text-xl font-bold leading-snug">
          <span className="text-slate-400">ต่อไป </span>
          {cue.next}
        </p>
      </footer>
    </div>
  );
};
