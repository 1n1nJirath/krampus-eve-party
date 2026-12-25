import React, { useEffect, useState } from 'react';
import { useGame } from '../../../context/GameContext';
import { getActiveTeamIds, scoreChronoTeam, TEAM_ORDER } from '../../../data/initialData';
import { getUnconfirmedChairTeams } from '../../../logic/adminFlowLogic';
import { getChairMoney, getShownChairs } from '../../../logic/chairShow';
import {
  buildChronoKillFeedData,
  CHRONO_BRUTAL_EVENTS,
  CHRONO_GACHA_EFFECTS,
  CHRONO_WHEEL_WEDGES,
  formatChronoValue,
  getChronoBrutalEventMeta,
  getChronoShortUnit,
  isBrutalEventEligible,
} from '../../../logic/chronoLogic';
import { resolveCurrentGame2Phase } from '../../../logic/game2Phases';
import { getPlanKey, getWheelKey, withPlanValue } from '../../../logic/gmPlan';
import { ChronoBrutalEventId, ChronoGachaEffectId, TeamId } from '../../../types/game';
import { useCinemaShow } from '../../../utils/useCinemaShow';
import { AnswerFor } from '../AnswerFor';
import { Btn, Pick, Seg } from '../kit';
import { SPIN_SPEEDS, useGmPlan } from '../useGmPlan';
import { useOpenEventPage } from '../useNextStep';

/** Room 2: the wheel, the event, the traps or the chairs, whichever is up. */
export const CinemaPanel: React.FC<{ report: (lines: string[]) => void }> = ({ report }) => {
  const { round } = useGame().state;
  if (round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') return <Chairs report={report} />;
  if (round.chronoSubRound !== 'CHRONO_SUB2_TRAP') return <Guesses />;
  switch (resolveCurrentGame2Phase(round)) {
    case 'WHEEL_SPIN':
      return <Wheel />;
    case 'EVENT_SPIN':
    case 'EVENT_REVEAL':
      return <Event />;
    case 'PRE_TRAP_WARNING':
    case 'TRAP_PLACEMENT':
    case 'KILL_FEED':
      return <Traps />;
    default:
      return <Guesses />;
  }
};

/** Lets the GM cut the joke short: the answer and the money come at once, on every screen. */
const SkipJoke: React.FC = () => {
  const { state, updateRoundConfig } = useGame();
  const { round } = state;
  if (!useCinemaShow(round)) return null;
  return (
    <div className="gm-between">
      <span>จอใหญ่กำลังเล่นมุกเฉลย มือถือจะบอกผลหลังมุกจบ</span>
      <Btn onClick={() => updateRoundConfig({ cinemaSkipId: round.id })}>ข้ามมุก เฉลยเลย</Btn>
    </div>
  );
};

/** How long the gangs get, until the clock runs. */
const AnswerTime: React.FC<{ options: number[] }> = ({ options }) => {
  const { state, updateRoundConfig } = useGame();
  return (
    <div className="gm-between">
      <span>เวลาตอบข้อนี้</span>
      <Seg
        label="เวลาตอบข้อนี้"
        value={state.round.durationSeconds}
        options={options.map((n) => [n, `${n} วิ`] as const)}
        onChange={(durationSeconds) => updateRoundConfig({ durationSeconds })}
      />
    </div>
  );
};

/** 2.1, and the questions of 2.2: who has guessed what, and the box to guess for a gang. */
const Guesses: React.FC = () => {
  const { state } = useGame();
  const { round, teams, submissions } = state;
  const active = getActiveTeamIds(teams);
  const isRevealed = round.status === 'REVEALED';
  const missOf = (tid: TeamId) => Math.abs(Number(submissions[tid]?.value) - round.targetYear);
  const maxMiss = Math.max(0, ...active.map(missOf).filter(Number.isFinite));
  const impacts =
    round.chronoSubRound === 'CHRONO_SUB2_TRAP'
      ? buildChronoKillFeedData(round, teams).netImpacts.filter((impact) => impact.netTraps > 0)
      : [];
  return (
    <section className="gm-sub gm-stack">
      <SkipJoke />
      {round.status === 'IDLE' && <AnswerTime options={[30, 45, 60, 90, 120]} />}
      {round.status !== 'IDLE' && (
        <>
          <h2 className="gm-eyebrow">{isRevealed ? 'ใครได้ใครเสีย' : 'คำตอบที่ส่งมา แก๊งอื่นไม่เห็น'}</h2>
          <div className="gm-four">
            {active.map((tid) => {
              const guess = submissions[tid];
              const miss = missOf(tid);
              const hasGuess = guess !== undefined && Number.isFinite(miss);
              const money = hasGuess
                ? scoreChronoTeam(round, tid, Number(guess.value), maxMiss).delta
                : -(round.noAnswerFines?.[tid] ?? 0);
              const handicap = impacts.find((impact) => impact.teamId === tid)?.handicapText;
              return (
                <div key={tid} className="gm-card gm-stack" style={{ padding: 14, gap: 6 }}>
                  <strong>แก๊ง {teams[tid].number}</strong>
                  <span>
                    {hasGuess ? formatChronoValue(Number(guess.value), round) : 'ยังไม่ตอบ'}
                  </span>
                  {hasGuess && (
                    <span className="gm-small gm-muted">
                      {miss === 0
                        ? 'ตรงเป๊ะ'
                        : `พลาด ${miss.toLocaleString()} ${getChronoShortUnit(round)}`}
                    </span>
                  )}
                  {handicap && <span className="gm-small gm-warn">{handicap}</span>}
                  {isRevealed ? (
                    <span className={money < 0 ? 'gm-warn' : undefined}>
                      {money > 0 ? '+' : ''}
                      {money.toLocaleString()} ฿
                    </span>
                  ) : (
                    !hasGuess && <AnswerFor tid={tid} />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};

const Wheel: React.FC = () => {
  const { state, spinChronoWheel, setChronoDemoOpen } = useGame();
  const { round, teams } = state;
  const [plan, setPlan] = useGmPlan();
  const eventKey = getPlanKey(round.presetId);
  if (round.isDemoOpen) {
    return (
      <div className="gm-sub gm-row">
        <span>หน้าอธิบายวงล้อเปิดอยู่ วงล้อหมุนไม่ได้จนกว่าจะปิด</span>
        <Btn onClick={() => setChronoDemoOpen(false)}>ปิดหน้าอธิบาย</Btn>
      </div>
    );
  }
  return (
    <section className="gm-sub gm-stack">
      <h2 className="gm-eyebrow">วงล้อของแต่ละแก๊ง</h2>
      <div className="gm-four">
        {getActiveTeamIds(teams).map((tid) => {
          const wedge = round.chronoSpunWedges?.[tid];
          const wheelKey = getWheelKey(round.presetId, tid);
          const effect = CHRONO_GACHA_EFFECTS.find((e) => e.id === plan.wheelStyle[wheelKey]);
          return (
            <div key={tid} className="gm-card gm-stack" style={{ padding: 14, gap: 6 }}>
              <strong>แก๊ง {teams[tid].number}</strong>
              {wedge !== undefined ? (
                <span className="gm-small gm-muted">ได้ {CHRONO_WHEEL_WEDGES[wedge]?.label}</span>
              ) : (
                <>
                  <Pick<ChronoGachaEffectId>
                    label="หมุนแบบไหน"
                    auto="สุ่มให้"
                    value={plan.wheelStyle[wheelKey]}
                    options={CHRONO_GACHA_EFFECTS.map((e) => [e.id, e.title] as const)}
                    onChange={(v) =>
                      setPlan({
                        ...plan,
                        wheelStyle: withPlanValue(plan.wheelStyle, wheelKey, v),
                      })
                    }
                  />
                  {effect && <span className="gm-small gm-muted">{effect.subtitle}</span>}
                </>
              )}
              {wedge === undefined && (
                <Btn
                  disabled={round.chronoSpinStatus === 'SPINNING'}
                  onClick={() => spinChronoWheel(tid)}
                >
                  หมุนให้
                </Btn>
              )}
            </div>
          );
        })}
      </div>
      <div className="gm-four">
        <Pick
          label="หมุนเร็วแค่ไหน"
          auto="ตามแบบที่หมุน"
          value={plan.spinSpeed}
          options={SPIN_SPEEDS}
          onChange={(spinSpeed) => setPlan({ ...plan, spinSpeed })}
        />
        <Pick<ChronoBrutalEventId>
          label="เหตุการณ์ของข้อนี้"
          auto="สุ่มให้"
          value={plan.events[eventKey]}
          options={CHRONO_BRUTAL_EVENTS.map((e) => [e.id, e.title] as const)}
          onChange={(v) =>
            setPlan({
              ...plan,
              events: withPlanValue(plan.events, eventKey, v),
            })
          }
        />
      </div>
      <p className="gm-small gm-muted">เลือกได้แค่ท่าหมุน ของที่ได้ยังสุ่มเสมอ แก๊งไม่เห็นหน้านี้</p>
    </section>
  );
};

const Event: React.FC = () => {
  const { state, drawChronoBrutalEvent } = useGame();
  const { round } = state;
  const [picked, setPicked] = useState<ChronoBrutalEventId | ''>('');
  const event = getChronoBrutalEventMeta(round.chronoActiveEvent);
  return (
    <section className="gm-sub gm-stack">
      {event && (
        <div>
          <p className="gm-say">{event.title}</p>
          <p className="gm-muted">{event.ruleSummary}</p>
          {round.chronoEventLogs?.map((log) => (
            <p key={log} className="gm-small">
              {log}
            </p>
          ))}
        </div>
      )}
      <div className="gm-row">
        <select
          className="gm-input"
          style={{ width: 'auto' }}
          aria-label="เหตุการณ์ที่จะเลือกเอง"
          value={picked}
          onChange={(e) => setPicked(e.target.value as ChronoBrutalEventId | '')}
        >
          <option value="">เลือกเหตุการณ์เอง</option>
          {CHRONO_BRUTAL_EVENTS.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
              {!isBrutalEventEligible(state, ev.id) && ' (ไม่มีแก๊งไหนโดน)'}
            </option>
          ))}
        </select>
        <Btn
          disabled={!picked}
          confirm={event ? 'เหตุการณ์เดิมจะถูกแทน กดอีกครั้ง' : null}
          onClick={() => picked && drawChronoBrutalEvent(picked)}
        >
          ใช้เหตุการณ์นี้
        </Btn>
      </div>
    </section>
  );
};

const Traps: React.FC = () => {
  const { state } = useGame();
  const { round, teams } = state;
  const active = getActiveTeamIds(teams);
  if (!round.chronoQuotas) return null;
  return (
    <section className="gm-sub">
      <h2 className="gm-eyebrow">ระเบิดและโล่</h2>
      <table className="gm-table">
        <thead>
          <tr>
            <th>แก๊ง</th>
            <th>ปาใส่ใคร</th>
            <th>โดนปา</th>
            <th>ยกโล่</th>
            <th>ยังถืออยู่</th>
          </tr>
        </thead>
        <tbody>
          {active.map((tid) => {
            const thrown = TEAM_ORDER.filter((to) => round.chronoTrapsPlaced?.[tid]?.[to]);
            const got = TEAM_ORDER.reduce(
              (sum, from) => sum + (round.chronoTrapsPlaced?.[from]?.[tid] || 0),
              0
            );
            return (
              <tr key={tid}>
                <td>แก๊ง {teams[tid].number}</td>
                <td>
                  {thrown.length
                    ? thrown
                        .map(
                          (to) => `แก๊ง ${teams[to].number} ${round.chronoTrapsPlaced![tid]![to]} ลูก`
                        )
                        .join(', ')
                    : 'ยังไม่ปา'}
                </td>
                <td className="gm-num">{got}</td>
                <td className="gm-num">{round.chronoShields?.[tid] ?? 0}</td>
                <td>
                  ระเบิด {round.chronoQuotas?.[tid] ?? 0} โล่{' '}
                  {round.chronoShieldInventory?.[tid] ?? 0}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
};

/** 2.3: which real chair each gang sits on. Paid chairs change only through a recount. */
const Chairs: React.FC<{ report: (lines: string[]) => void }> = ({ report }) => {
  const game = useGame();
  const { state } = game;
  const { round, teams } = state;
  const [isFixing, setIsFixing] = useState(false);
  const isPaid = Boolean(round.offlineChairsAwarded);
  useEffect(() => {
    if (!isPaid) setIsFixing(false);
  }, [isPaid]);
  if (round.status === 'IDLE') {
    return (
      <div className="gm-sub gm-stack">
        <AnswerTime options={[15, 20, 30, 45, 60]} />
        <div className="gm-between">
          <span>ป้ายเลขบนเก้าอี้ที่จอใหญ่</span>
          <Seg
            label="ป้ายเลขบนเก้าอี้"
            value={round.offlineChairMode ?? 'full_row'}
            options={
              [
                ['full_row', 'ครบทุกตัว'],
                ['anchors_only', 'แค่ตัวแรกกับตัวสุดท้าย'],
              ] as const
            }
            onChange={(offlineChairMode) => game.updateRoundConfig({ offlineChairMode })}
          />
        </div>
      </div>
    );
  }
  const isLocked = isPaid && !isFixing;
  const chairs = getShownChairs(round);
  const unconfirmed = getUnconfirmedChairTeams(state);
  return (
    <section className="gm-sub gm-stack">
      <SkipJoke />
      <div className="gm-between">
        <h2 className="gm-eyebrow">แต่ละแก๊งนั่งตัวไหน</h2>
        <div className="gm-row">
          {round.status === 'REVEALED' && !isPaid && (
            <Btn
              kind="primary"
              confirm={
                unconfirmed.length
                  ? `${unconfirmed.map((tid) => `แก๊ง ${teams[tid].number}`).join(' ')} ไม่มีเก้าอี้ จะโดนหัก กดอีกครั้ง`
                  : undefined
              }
              onClick={() => report(game.calculateAndAwardOfflineChairs().summary)}
            >
              แจกเงินตามเก้าอี้
            </Btn>
          )}
          {isPaid && !isFixing && <Btn onClick={() => setIsFixing(true)}>แก้เก้าอี้</Btn>}
          {isFixing && (
            <Btn
              kind="primary"
              onClick={() => {
                setIsFixing(false);
                report(game.calculateAndAwardOfflineChairs({ allowReaward: true }).summary);
              }}
            >
              คิดเงินใหม่
            </Btn>
          )}
          {!isLocked && (
            <Btn kind="plain" confirm="กดอีกครั้งเพื่อล้าง" onClick={game.clearAllOfflineChairs}>
              ล้างทั้งหมด
            </Btn>
          )}
        </div>
      </div>
      {getActiveTeamIds(teams).map((tid) => {
        const seat = chairs.find((c) => c.seated.includes(tid));
        const isAbsent = Boolean(round.chairAbsent?.includes(tid));
        const money = seat && getChairMoney(round, seat, tid);
        return (
          <div key={tid} className="gm-seatrow">
            <span>
              <strong>แก๊ง {teams[tid].number}</strong>
              <small className={unconfirmed.includes(tid) ? 'gm-warn' : 'gm-muted'}>
                {isAbsent
                  ? 'ไม่ได้นั่ง'
                  : money === undefined
                    ? 'ยังไม่มีเก้าอี้'
                    : `${money > 0 ? '+' : ''}${money.toLocaleString()} ฿`}
              </small>
            </span>
            <div className="gm-seats">
              {chairs.map((c, i) => {
                const other = c.seated.find((id) => id !== tid);
                return (
                  <Btn
                    key={c.number}
                    on={c.seated.includes(tid)}
                    disabled={isLocked || Boolean(other)}
                    aria-label={`แก๊ง ${teams[tid].number} นั่งตัวที่ ${c.number} เลข ${c.year}`}
                    onClick={() => game.confirmGangChair(tid, i)}
                  >
                    {c.year}
                  </Btn>
                );
              })}
            </div>
            <Btn
              on={isAbsent}
              disabled={isLocked}
              onClick={() => game.confirmGangChair(tid, 'ABSENT')}
            >
              ไม่ได้นั่ง
            </Btn>
          </div>
        );
      })}
    </section>
  );
};

/** Jumps inside 2.2, for when something went wrong. Used on the tools sheet. */
export const TrapJumps: React.FC = () => {
  const game = useGame();
  const openEventPage = useOpenEventPage();
  const { round } = game.state;
  if (round.gameStage !== 'TIMEJINX' || round.chronoSubRound !== 'CHRONO_SUB2_TRAP') return null;
  const confirm = 'กดอีกครั้งเพื่อข้ามไป';
  return (
    <>
      <div className="gm-row">
        <Btn
          confirm={confirm}
          onClick={() =>
            game.updateRoundConfig({
              chronoPhase: 'SPIN_WHEEL',
              status: 'IDLE',
            })
          }
        >
          วงล้อ
        </Btn>
        <Btn confirm={confirm} onClick={openEventPage}>
          สุ่มเหตุการณ์
        </Btn>
        <Btn confirm={confirm} onClick={game.startChronoTacticalAllocatePhase}>
          วางกับดัก
        </Btn>
        <Btn confirm={confirm} onClick={game.revealChronoTacticalPhase}>
          ใครโดนใคร
        </Btn>
        <Btn confirm={confirm} onClick={game.launchChronoTrapGuessPhase}>
          คำถาม
        </Btn>
      </div>
      <div className="gm-between">
        <span>หน้าใครโดนใครบนจอใหญ่</span>
        <Btn
          on={round.chronoShowTacticalReveal !== false}
          onClick={game.toggleChronoShowTacticalReveal}
        >
          {round.chronoShowTacticalReveal !== false ? 'แสดง' : 'ไม่แสดง'}
        </Btn>
      </div>
    </>
  );
};
