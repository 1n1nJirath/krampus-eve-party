import { getToyFactoryElfHelp } from '../logic/elfPowers';
import { getRoom3Label } from '../logic/stageNames';
import React, { useEffect, useRef, useState } from 'react';
import { RoundConfig, Team, TeamId, ToyFactoryDataset } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  formatToyFactoryDirection,
  GAME3_PENALTY_PER_WRONG_SLOT,
  getToyFactoryPrepSeconds,
  getToyFactoryRoundScore,
  isToyFactoryBlackoutActive,
  isToyFactoryWildcard,
  TOY_FACTORY_PREP_SECONDS,
} from '../logic/toyFactoryLogic';
import { computeSecondsLeft, URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { soundFX } from '../utils/sound';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { withoutLeadingEmoji } from './display/DoorsRoomDisplay';
import {
  Belt,
  FactoryClock,
  FactoryHouse,
  FactoryRole,
  ForemanNote,
  GiftBox,
  ROLE_NAMES,
  ShiftCrew,
  SignBoard,
} from './display/toyFactoryArt';

interface Game3ToyFactoryDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  datasets: ToyFactoryDataset[];
  toyNowMs: number;
  getAuthoritativeNow: () => number;
}

const ROLE_JOBS: Record<FactoryRole, string> = {
  sort: 'เลือกของขวัญ แล้วไปเรียงหน้าเวที',
  hold: 'ข้าให้ดูคำตอบแค่ 60 วิ',
  prank: 'ดับไฟแกล้ง แล้วแอบเรียงชิง 400 ฿',
};

function getExplicitUnit(ds: ToyFactoryDataset | null): string {
  if (ds?.unitLabel && ds.unitLabel.trim()) return ds.unitLabel.trim();
  const dir = ds?.direction || '';
  const m = dir.match(/\(([^)]+)\)/);
  if (m && m[1]) return m[1].trim();
  return 'หน่วย';
}

/** "เรียงจาก น้อยสุด ➔ มากสุด (คน)" as it would be said aloud. */
function sayDirection(direction: string): string {
  return direction
    .replace(/(\d)\s*➔\s*(\d)/, '$1 ถึง $2')
    .replace(/\s*➔\s*/, 'ไป')
    .replace(/^เรียงจาก\s+(เรียง)?/, (_, repeated) => repeated ?? 'เรียงจาก');
}

/** Breaks a long value where it reads best: after a rank ("#4 ชื่อ") or before a bracket. */
function sayValue(value: string | undefined): string {
  return (value ?? '')
    .trim()
    .replace(/^#(\d+)\s*/, 'เบอร์ $1\n')
    .replace(/\s+\(/, '\n(');
}

export const Game3ToyFactoryDisplay: React.FC<Game3ToyFactoryDisplayProps> = ({
  round,
  teams,
  datasets,
  toyNowMs,
  getAuthoritativeNow,
}) => {
  const tf = round.toyFactory!;
  const activeDs = datasets.find((d) => d.id === tf.selectedDatasetId) || null;
  const activePairing = tf.pairings[tf.roundIndex - 1] || tf.pairings[0];
  const sortingTeamId: TeamId = activePairing?.sortingTeamId || 'team1';
  const holdingTeamId: TeamId = activePairing?.holdingTeamId || 'team2';
  const spectatorTeamIds = TEAM_ORDER.filter(
    (tid) => tid !== sortingTeamId && tid !== holdingTeamId
  );

  const sortingTeam = teams[sortingTeamId];
  const holdingTeam = teams[holdingTeamId];
  const unitLabel = getExplicitUnit(activeDs);

  const prepSec = getToyFactoryPrepSeconds(round, toyNowMs);

  // Main Action / Topic timer seconds
  const mainSec = (() => {
    const now = getAuthoritativeNow();
    if (round.status === 'ACTIVE' && typeof round.timerEndAt === 'number') {
      return computeSecondsLeft(round.timerEndAt, now);
    }
    if (round.status === 'ACTIVE' && typeof round.timerStartedAt === 'number') {
      return computeSecondsLeft(round.timerStartedAt + round.durationSeconds * 1000, now);
    }
    if (typeof round.timerRemainingMs === 'number') {
      return Math.max(0, Math.ceil(round.timerRemainingMs / 1000));
    }
    return round.durationSeconds;
  })();

  const isBlackout = tf.phase === 'ACTION' && isToyFactoryBlackoutActive(tf, toyNowMs);
  const prevBlackoutRef = useRef<boolean>(false);
  const [lightSnapFlash, setLightSnapFlash] = useState(false);

  useEffect(() => {
    if (prevBlackoutRef.current && !isBlackout) {
      setLightSnapFlash(true);
      const t = setTimeout(() => setLightSnapFlash(false), 650);
      prevBlackoutRef.current = isBlackout;
      return () => clearTimeout(t);
    }
    prevBlackoutRef.current = isBlackout;
  }, [isBlackout]);

  const activeTimerSec = tf.phase === 'PREP_10S' ? prepSec : mainSec;
  const isTimerCurrentlyRunning = round.status === 'ACTIVE' && round.isTimerRunning !== false;
  const phaseTotalSec =
    tf.phase === 'PREP_10S' ? TOY_FACTORY_PREP_SECONDS : round.durationSeconds || 30;
  const urgentLimit = phaseTotalSec <= 15 ? 5 : URGENT_THRESHOLD_SEC;
  const isUrgent =
    !isBlackout &&
    isTimerCurrentlyRunning &&
    activeTimerSec > 0 &&
    activeTimerSec <= urgentLimit &&
    tf.phase !== 'REVEAL_JUDGE' &&
    tf.phase !== 'ROUND_SUMMARY' &&
    tf.phase !== 'ROLE_ANNOUNCE';

  const lastUrgentTickRef = useRef<number>(-1);
  const prevTimerSecRef = useRef<number | null>(null);
  const lastTimeUpPhaseRef = useRef<string | null>(null);

  // Synchronized /display countdown warning ticks + 0s Time's Up Buzzer across TOPIC_SELECT, PREP_10S, and ACTION
  useEffect(() => {
    const isTimedPhase =
      tf.phase === 'TOPIC_SELECT' || tf.phase === 'PREP_10S' || tf.phase === 'ACTION';
    if (!isTimedPhase) {
      lastUrgentTickRef.current = -1;
      prevTimerSecRef.current = null;
      return;
    }
    const prevSec = prevTimerSecRef.current;
    prevTimerSecRef.current = activeTimerSec;

    if (isTimerCurrentlyRunning && activeTimerSec > 0 && activeTimerSec <= urgentLimit) {
      if (lastUrgentTickRef.current !== activeTimerSec) {
        lastUrgentTickRef.current = activeTimerSec;
        soundFX.playCountdownTick(activeTimerSec);
      }
    } else if (activeTimerSec > urgentLimit) {
      lastUrgentTickRef.current = -1;
    }

    if (prevSec !== null && prevSec > 0 && activeTimerSec === 0) {
      const key = `${tf.roundIndex}:${tf.phase}:${tf.prepEndsAt ?? round.timerEndAt ?? '0'}`;
      if (lastTimeUpPhaseRef.current !== key) {
        lastTimeUpPhaseRef.current = key;
        soundFX.playTimeUp();
      }
    }
  }, [
    tf.phase,
    tf.roundIndex,
    tf.prepEndsAt,
    round.timerEndAt,
    activeTimerSec,
    isTimerCurrentlyRunning,
    urgentLimit,
  ]);

  const isReveal = tf.phase === 'REVEAL_JUDGE';
  const isRoundSummary = tf.phase === 'ROUND_SUMMARY';
  const isRoleAnnounce = tf.phase === 'ROLE_ANNOUNCE';
  const slotCount = (tf.revealSlots || []).length;
  const elfHelp = getToyFactoryElfHelp(teams, activePairing);
  const score = getToyFactoryRoundScore(tf.revealSlots || [], elfHelp);
  const penalty = GAME3_PENALTY_PER_WRONG_SLOT / (elfHelp.halfPenalty ? 2 : 1);
  const allJudged = slotCount > 0 && score.unjudgedCount === 0;

  const sortingLabel = getDisplayTeamLabel(sortingTeam);
  const holdingLabel = getDisplayTeamLabel(holdingTeam);
  const direction = sayDirection(
    formatToyFactoryDirection(
      activeDs?.direction,
      activeDs?.direction?.includes('(') ? undefined : unitLabel
    )
  );
  const boxNumber = tf.categoryBoxIndex || 1;
  const crew: Array<{ teamId: TeamId; role: FactoryRole }> = [
    { teamId: sortingTeamId, role: 'sort' },
    { teamId: holdingTeamId, role: 'hold' },
    ...spectatorTeamIds.map((teamId) => ({ teamId, role: 'prank' as const })),
  ];

  const signTitle = isRoleAnnounce
    ? 'รอบนี้ใครได้ทำอะไร?'
    : tf.phase === 'TOPIC_SELECT'
    ? 'ของขวัญ 6 กล่อง เลือกมาหนึ่งสิ~'
    : tf.phase === 'TOPIC_REVEAL'
    ? `กล่องที่ ${boxNumber} มีอะไรอยู่นะ?`
    : isRoundSummary
    ? score.isPerfect
      ? 'ถูกหมดเลยรึ... ชิ!'
      : `ถูก ${score.correctCount} จาก ${slotCount} ช่อง`
    : activeDs?.title || 'โรงงานของเล่นต้องสาป';
  const signAside = isRoundSummary
    ? 'เลิกกะ ข้าขอตรวจของ'
    : activeDs && (tf.phase === 'PREP_10S' || tf.phase === 'ACTION' || isReveal)
    ? direction
    : undefined;
  const hasClock =
    tf.phase === 'TOPIC_SELECT' || tf.phase === 'PREP_10S' || tf.phase === 'ACTION';

  const slots = isReveal
    ? (tf.revealSlots || []).map((s) => ({
        key: `${s.itemId}-${s.index}`,
        isOpen: Boolean(s.revealed),
        label: s.label,
        value: sayValue(s.realValue) || `? ${unitLabel}`,
        isWildcard: isToyFactoryWildcard(s),
        verdict: s.verdict,
        isSpotlit: Boolean(isToyFactoryWildcard(s) && tf.mysterySpotlightActive),
      }))
    : (tf.assignments || []).map((a, i) => ({
        key: `${a.itemId}-${i}`,
        isOpen: false,
        label: '',
        value: '',
        isWildcard: false,
        verdict: undefined,
        isSpotlit: false,
      }));
  const perBelt = slots.length > 6 ? Math.ceil(slots.length / 2) : slots.length;
  const belts = slots.length > 6 ? [slots.slice(0, perBelt), slots.slice(perBelt)] : [slots];

  const foremanLines =
    isReveal && allJudged
      ? [
          score.isPerfect ? 'ถูกหมดเลยรึ...' : `ผิด ${score.wrongCount} ช่อง`,
          `${sortingLabel} เอาไป ${score.sortingReward} ฿`,
          ...(score.holdingReward > 0 ? [`${holdingLabel} เอาไป ${score.holdingReward} ฿`] : []),
          ...(score.isHoldingCursed ? [`ผิดเกิน 3 ช่อง ข้าสาป ${holdingLabel}!`] : []),
        ]
      : [
          `ข้ามีให้ 600 ฿ ผิดช่องหนึ่งข้าหัก ${penalty} ฿`,
          'ไม่ผิดเลย ข้าแถมอีก 200 ฿',
          'ผิดเกิน 3 ช่อง ข้าสาปแก๊งถือคำตอบ!',
        ];

  const describePay = (teamId: TeamId, role: FactoryRole): { text: string; tone: string; note?: string } => {
    const gained = (money: number) => ({ text: `ได้เพิ่ม ${money} ฿`, tone: 'is-good' });
    if (role === 'sort') {
      const pay =
        score.sortingReward > 0
          ? gained(score.sortingReward)
          : { text: 'ไม่ได้เงินเลย', tone: 'is-bad' };
      return elfHelp.halfPenalty && score.wrongCount > 0
        ? { ...pay, note: `เอลฟ์ออมสินต่อราคาให้\nผิดช่องละ ${penalty} ฿` }
        : pay;
    }
    if (role === 'hold') {
      if (score.holdingReward > 0) return gained(score.holdingReward);
      if (score.isCurseBlocked) return { text: 'เอลฟ์โต้รับคำสาปแทน!', tone: 'is-good' };
      return score.isHoldingCursed
        ? { text: 'โดนข้าสาป! ห้องสุดท้าย\nเหลือหัวใจ 2 ดวง', tone: 'is-bad' }
        : { text: 'รอดคำสาปไปได้นะ~', tone: '' };
    }
    const sent = tf.saboteurSubmissions?.[teamId];
    if (!sent) return { text: 'แอบเรียง\nแต่ไม่ได้ส่ง', tone: '' };
    const reward = sent.rewardCoins ?? 0;
    return reward > 0
      ? { text: `เรียงถูกหมด\nได้เพิ่ม ${reward} ฿`, tone: 'is-good' }
      : { text: `เรียงถูก ${sent.correctCount ?? 0} ช่อง\nอดเงิน~`, tone: '' };
  };

  const topicImage = activeDs?.imageUrl ? (
    <img className="tf-topic-image" src={activeDs.imageUrl} alt={activeDs.title} />
  ) : null;
  const saboteur = tf.lastBlackoutTeamId;

  return (
    <FactoryHouse
      className={`${isUrgent ? 'is-urgent' : ''} ${isBlackout ? 'is-dark' : ''} ${
        topicImage ? 'has-image' : ''
      }`}
    >
      <SignBoard label={getRoom3Label(tf.roundIndex)} aside={signAside} title={signTitle} />
      {hasClock ? (
        <FactoryClock seconds={activeTimerSec} isUrgent={isUrgent} isBroken={isBlackout} />
      ) : (
        <img
          className="tf-inspector"
          src={isRoundSummary || isReveal ? KRAMPUS_SPRITES.gavel : KRAMPUS_SPRITES.gift}
          alt=""
        />
      )}

      {isRoleAnnounce && (
        <section className="tf-jobs">
          {(['sort', 'hold', 'prank'] as const).map((role) => (
            <div key={role} className={`tf-job is-${role}`}>
              <h2>{ROLE_NAMES[role]}</h2>
              <div className="tf-job-teams">
                {crew
                  .filter((c) => c.role === role)
                  .map(({ teamId }) => (
                    <figure key={teamId}>
                      <img src={getTeamCharSrc(teams[teamId], teamId)} alt="" />
                      <figcaption>{getDisplayTeamLabel(teams[teamId])}</figcaption>
                    </figure>
                  ))}
              </div>
              <p>{ROLE_JOBS[role]}</p>
            </div>
          ))}
        </section>
      )}

      {tf.phase === 'TOPIC_SELECT' && (
        <section className="tf-pick">
          <h2>{sortingLabel} จะเลือกกล่องไหนนะ...</h2>
          <p>ข้างในมีอะไร ข้าไม่บอก~</p>
          <div className="tf-pick-row">
            {datasets.slice(0, 6).map((ds, i) => {
              const isUsed = tf.usedDatasetIds.includes(ds.id);
              return (
                <div key={ds.id} className={isUsed ? 'is-used' : undefined}>
                  <GiftBox index={i} number={i + 1} isOpen={isUsed} isEmpty={isUsed} />
                  <span>{isUsed ? 'กล่องนี้ว่างแล้ว' : `กล่องที่ ${i + 1}`}</span>
                </div>
              );
            })}
          </div>
          <Belt isMoving />
        </section>
      )}

      {tf.phase === 'TOPIC_REVEAL' && (
        <section className="tf-unboxing">
          <div className="tf-unboxing-gift">
            <GiftBox index={boxNumber - 1} number={boxNumber} isOpen />
          </div>
          <div className="tf-sheet">
            {tf.topicTimeoutMessage && <em>{withoutLeadingEmoji(tf.topicTimeoutMessage)}</em>}
            <h2 className={(activeDs?.title.length ?? 0) > 60 ? 'is-long' : undefined}>
              {activeDs?.title}
            </h2>
            <p>{direction}</p>
          </div>
          {topicImage}
        </section>
      )}

      {tf.phase === 'PREP_10S' && (
        <section className="tf-memorise">
          <div className="tf-memorise-desk">
            {slots.map((slot, i) => (
              <i key={slot.key} style={{ '--i': i - (slots.length - 1) / 2 } as React.CSSProperties} />
            ))}
            <img src={getTeamCharSrc(holdingTeam, holdingTeamId)} alt="" />
          </div>
          <Belt />
          <h2>
            {holdingLabel} {isTimerCurrentlyRunning ? 'กำลังจำอยู่ อย่ากวนนะ~' : 'เตรียมจำให้ดี~'}
          </h2>
          <p>คำตอบอยู่ในมือถือ หมดเวลาเมื่อไหร่ ข้าเก็บคืนทันที!</p>
          {topicImage}
        </section>
      )}

      {(tf.phase === 'ACTION' || isReveal) && (
        <section className="tf-line">
          {topicImage}
          {belts.map((belt, bi) => (
            <div key={bi} className="tf-line-belt">
              <div
                className="tf-line-slots"
                style={{ gridTemplateColumns: `repeat(${Math.max(4, perBelt)}, minmax(0, 1fr))` }}
              >
                {belt.map((slot, i) => {
                  const number = bi * perBelt + i + 1;
                  return (
                    <div
                      key={slot.key}
                      className={`tf-slot ${slot.isOpen ? 'is-open' : ''} ${
                        slot.isSpotlit ? 'is-spotlit' : ''
                      }`}
                    >
                      {slot.isOpen && (
                        <div className={`tf-label ${slot.isWildcard ? 'is-wildcard' : ''}`}>
                          {slot.isWildcard && <em>ตัวป่วน</em>}
                          <strong>{slot.label}</strong>
                          <span>{slot.value}</span>
                        </div>
                      )}
                      <GiftBox index={number - 1} number={number} isOpen={slot.isOpen} />
                      {slot.verdict && (
                        <b className={slot.verdict === 'CORRECT' ? 'is-good' : 'is-bad'}>
                          {slot.verdict === 'CORRECT'
                            ? 'ถูก'
                            : `ผิด หัก ${penalty} ฿`}
                        </b>
                      )}
                    </div>
                  );
                })}
              </div>
              <Belt isMoving={!isReveal && !isBlackout} />
            </div>
          ))}
        </section>
      )}

      {isRoundSummary ? (
        <section className="tf-payday">
          <div className="tf-payday-row">
            {(tf.revealSlots || []).map((slot, i) => (
              <div key={`${slot.itemId}-${slot.index}`}>
                <GiftBox index={i} number={i + 1} />
                <b className={slot.verdict === 'CORRECT' ? 'is-good' : 'is-bad'}>
                  {slot.verdict === 'CORRECT' ? 'ถูก' : 'ผิด'}
                </b>
              </div>
            ))}
          </div>
          <Belt />
          <div className="tf-wages">
            {crew.map(({ teamId, role }) => {
              const pay = describePay(teamId, role);
              return (
                <div key={teamId} className={`tf-wage is-${role}`}>
                  <h2>{ROLE_NAMES[role]}</h2>
                  <img src={getTeamCharSrc(teams[teamId], teamId)} alt="" />
                  <h3>{getDisplayTeamLabel(teams[teamId])}</h3>
                  <strong>สุทธิ {(teams[teamId]?.coins ?? 0).toLocaleString()} ฿</strong>
                  <p className={pay.tone}>
                    {pay.text}
                    {pay.note && <small>{pay.note}</small>}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        !isRoleAnnounce && (
          <footer className="tf-footer">
            <ShiftCrew crew={crew} teams={teams} />
            <ForemanNote lines={foremanLines} isAlone={hasClock} />
          </footer>
        )
      )}

      {isBlackout && (
        <div className="tf-blackout">
          {saboteur && (
            <div>
              <img
                src={
                  saboteur === 'KRAMPUS'
                    ? KRAMPUS_SPRITES.lantern
                    : getTeamCharSrc(teams[saboteur], saboteur)
                }
                alt=""
              />
              <h2>
                {saboteur === 'KRAMPUS'
                  ? 'ข้าดับไฟเองก็ได้!'
                  : `${getDisplayTeamLabel(teams[saboteur])} ดับไฟนาฬิกา!`}
              </h2>
              <p>
                {saboteur === 'KRAMPUS'
                  ? 'มัวแต่เรียงกันหมด ไม่มีใครดับไฟเลยรึ งั้นก็มืดไปเลย~'
                  : 'มืดแล้ว ฮ่าๆ เวลาเหลือเท่าไหร่ ข้าไม่บอกหรอก~'}
              </p>
            </div>
          )}
        </div>
      )}
      {lightSnapFlash && <div aria-hidden="true" className="tf-flash" />}

      {tf.imageZoomOpen && activeDs?.imageUrl && (
        <div aria-label="ภาพประกอบขนาดใหญ่" className="tf-zoom">
          <h2>{activeDs.title}</h2>
          <img src={activeDs.imageUrl} alt={activeDs.title} />
        </div>
      )}
    </FactoryHouse>
  );
};
