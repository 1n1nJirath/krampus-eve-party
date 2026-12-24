import React, { useEffect, useRef, useState } from 'react';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { LastManStandingState, Team, TeamId } from '../types/game';
import { DICE_SCRIPT } from '../logic/gallowsShow';
import { soundFX } from '../utils/sound';
import { Dice3DCube } from './Dice3DCube';
import { ELF_SAVED_HEART, MinigameHeader, Prisoner, useStageUnit } from './display/gallowsArt';

interface DeathDiceRitualStageProps {
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
}

/** Steps of the reveal, in order. Each die is only talked about once it has stopped. */
const BEAT = {
  waiting: 0,
  teamsRoll: 1,
  teamsLanded: 2,
  bloodRolls: 3,
  bloodLanded: 4,
  illusionRolls: 5,
  illusionLanded: 6,
  illusionResolves: 7,
  total: 8,
  votes: 9,
  verdict: 10,
} as const;

/**
 * Stage of the death dice. Teams roll sealed dice while the others pick a side. The reveal follows
 * DICE_SCRIPT: the teams' dice, Krampus's blood die, his illusion die (which may change to 0 or 4
 * after it lands), the votes, then who survives.
 */
export const DeathDiceRitualStage: React.FC<DeathDiceRitualStageProps> = ({
  lms,
  teams,
  activeTeams,
}) => {
  const unit = useStageUnit();
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL' || Boolean(lms.krampusRolled);

  const [beat, setBeat] = useState<number>(BEAT.waiting);
  const playedRollIdRef = useRef<number | null>(null);

  const kfList = activeTeams.filter((tid) => {
    if (isRevealed) return lms.teamDiceRolls?.[tid] !== undefined;
    const ts = lms.teamStates?.[tid];
    return Boolean(ts && !ts.isGhost && ts.inKillingFloor);
  });

  const spectatorList = activeTeams.filter((tid) => !kfList.includes(tid));
  const votes = Object.values(lms.deathDiceSpectatorVotes || {});
  const votedCount = spectatorList.filter(
    (tid) =>
      lms.deathDiceSpectatorVotes?.[tid] === 1 || lms.deathDiceSpectatorVotes?.[tid] === -1
  ).length;
  const buffVotes = votes.filter((v) => v === 1).length;
  const nerfVotes = votes.filter((v) => v === -1).length;

  const die1 = lms.krampusDie1 ?? null;
  const die2 = lms.krampusDie2 ?? null;
  const die2Fake = lms.die2FakeFace ?? null;
  const baseTotal =
    lms.deathDiceBaseKrampusRoll ??
    (typeof die1 === 'number' && typeof die2 === 'number' ? die1 + die2 : lms.krampusDiceRoll);
  const modifier = lms.deathDiceModifier ?? 0;
  const finalTotal = lms.krampusDiceRoll ?? baseTotal;

  useEffect(() => {
    if (!isRevealed) {
      setBeat(BEAT.waiting);
      playedRollIdRef.current = null;
      return;
    }

    const rollStamp = lms.krampusRollStartedAt ?? 1;
    if (playedRollIdRef.current === rollStamp) return;
    playedRollIdRef.current = rollStamp;

    const resolveIllusion = () => {
      if (die2 === 4) soundFX.play('skull');
      else if (die2 === 0) soundFX.play('miracle');
      else soundFX.play('slam-light');
    };
    const at = DICE_SCRIPT;
    const hasLoser = Object.values(lms.teamDiceRolls ?? {}).some(
      (roll) => typeof roll === 'number' && typeof finalTotal === 'number' && roll < finalTotal
    );
    const script: Array<[at: number, beat: number, playSound?: () => void]> = [
      [at.teamsRoll, BEAT.teamsRoll, () => soundFX.play('dice-roll')],
      [at.teamsLanded, BEAT.teamsLanded, () => soundFX.play('dice-land')],
      [
        at.bloodRolls,
        BEAT.bloodRolls,
        () => {
          soundFX.play('chains');
          soundFX.play('dice-roll', { rate: 0.98 });
        },
      ],
      [at.bloodLanded, BEAT.bloodLanded, () => soundFX.play('slam')],
      [at.illusionRolls, BEAT.illusionRolls, () => soundFX.play('dice-roll', { rate: 1.03 })],
      [
        at.illusionLanded,
        BEAT.illusionLanded,
        () => {
          soundFX.play('dice-land', { rate: 0.85 });
          soundFX.play('mist');
        },
      ],
      [at.illusionResolves, BEAT.illusionResolves, resolveIllusion],
      [at.total, BEAT.total],
      [
        at.votes,
        BEAT.votes,
        () => soundFX.play(modifier > 0 ? 'spell-up' : modifier < 0 ? 'spell-down' : 'spell-even'),
      ],
      [
        at.verdict,
        BEAT.verdict,
        () => {
          soundFX.play('reveal');
          soundFX.play(hasLoser ? 'heart-lost' : 'coin-up', { delayMs: 900 });
        },
      ],
    ];
    const timers = script.map(([at, nextBeat, playSound]) =>
      window.setTimeout(() => {
        setBeat(nextBeat);
        playSound?.();
      }, at)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      playedRollIdRef.current = null;
    };
  }, [isRevealed, lms.krampusRollStartedAt, die2, modifier]);

  const die2DisplayedValue = 
    beat < BEAT.illusionRolls ? null : beat < BEAT.illusionResolves ? (die2Fake ?? die2) : die2;
  const displayedTotal = beat >= BEAT.votes ? finalTotal : beat >= BEAT.total ? baseTotal : null;
  const isKrampusCritical = beat >= BEAT.votes && typeof finalTotal === 'number' && finalTotal >= 7;

  const isIllusionShown = beat === BEAT.illusionResolves || beat === BEAT.total;
  const callout = !isRevealed
    ? 'พวกเจ้าทอยกันก่อนเลย เดี๋ยวข้าทอยทีหลัง~'
    : beat === BEAT.teamsLanded
      ? 'ได้แค่นี้เองเหรอ? ตาข้าบ้างล่ะ~'
      : beat === BEAT.illusionLanded
        ? 'แน่ใจนะว่าเห็นแต้มนั้นจริง ๆ...'
        : isIllusionShown && die2 === 4
          ? 'หลอกเล่นน่ะ จริง ๆ แล้วได้ 4 ต่างหาก~'
          : isIllusionShown && die2 === 0
            ? 'อ้าว... เหลือ 0 ซะงั้น!'
            : isKrampusCritical
              ? `ข้าได้ตั้ง ${finalTotal} แต้ม ไม่มีใครรอดหรอก~`
              : '';

  return (
    <>
      <MinigameHeader title="ลูกเต๋ามรณะ" line={callout || '\u00a0'} />
      <div className="gl-altar">
        <img
          className={beat === BEAT.bloodRolls || beat === BEAT.illusionRolls ? 'is-throwing' : ''}
          src={KRAMPUS_SPRITES.dice}
          alt=""
        />
        <figure>
          <Dice3DCube
            value={beat >= BEAT.bloodRolls ? die1 : null}
            size={unit * 7.6}
            variant="blood"
            locked={!isRevealed}
            rollKey={`d1-${lms.krampusRollStartedAt ?? 0}`}
          />
          <figcaption>เต๋าเลือด</figcaption>
        </figure>
        <b>+</b>
        <figure>
          <Dice3DCube
            value={die2DisplayedValue}
            size={unit * 7.6}
            variant="illusion"
            locked={!isRevealed}
            arcaneMist={beat === BEAT.illusionLanded}
            morphing={beat === BEAT.illusionResolves && die2 === 4}
            shattering={beat === BEAT.illusionResolves && die2 === 0}
            rollKey={`d2-${lms.krampusRollStartedAt ?? 0}`}
            rollMs={beat >= BEAT.illusionResolves ? 800 : undefined}
          />
          <figcaption>เต๋าลวงตา</figcaption>
        </figure>
        <figure className={`gl-total ${isKrampusCritical ? 'is-critical' : ''}`}>
          <strong>{displayedTotal ?? '?'}</strong>
          <figcaption>แต้มของข้า</figcaption>
        </figure>
      </div>

      <div className="gl-sides">
        {beat < BEAT.votes ? (
          <p>
            เลือกข้างแล้ว {votedCount} จาก {spectatorList.length} แก๊ง
          </p>
        ) : (
          <>
            <p className="is-bad">เข้าข้างข้า {buffVotes} แก๊ง</p>
            <p className="is-good">ช่วยเพื่อน {nerfVotes} แก๊ง</p>
            <strong>
              {modifier > 0
                ? 'ข้าได้เพิ่ม 1 แต้ม~'
                : modifier < 0
                  ? 'ข้าโดนลด 1 แต้ม!'
                  : 'เท่ากัน แต้มเท่าเดิม'}
            </strong>
          </>
        )}
      </div>

      <div className={`gl-throwers ${kfList.length >= 4 ? 'is-crowded' : ''}`}>
        {kfList.map((tid) => {
          const roll = lms.teamDiceRolls?.[tid];
          const isUnsealed = isRevealed && beat >= BEAT.teamsRoll;
          const showVerdict =
            beat >= BEAT.verdict && typeof roll === 'number' && typeof finalTotal === 'number';
          const won = showVerdict && roll >= finalTotal;
          const lost = showVerdict && roll < finalTotal;

          return (
            <div key={tid} className="gl-thrower">
              <Prisoner
                teamId={tid}
                team={teams[tid]}
                look={won ? 'safe' : lost ? 'caught' : 'plain'}
              >
                <span
                  className={`gl-result ${won || (lost && lms.elfBlockedTeamId === tid) ? 'is-good' : lost ? 'is-bad' : ''}`}
                >
                  {won
                    ? 'รอด! ได้ 150 ฿'
                    : lost
                      ? lms.elfBlockedTeamId === tid
                        ? ELF_SAVED_HEART
                        : lms.teamStates?.[tid]?.isGhost
                          ? 'เป็นวิญญาณแล้ว~'
                          : 'เสียหัวใจ 1 ดวง'
                      : roll == null
                        ? 'ยังไม่ทอย...'
                        : !isUnsealed
                          ? 'ทอยแล้ว!'
                          : beat === BEAT.teamsRoll
                            ? 'ลุ้นอยู่...'
                            : `ได้ ${roll} แต้ม`}
                </span>
              </Prisoner>
              <Dice3DCube
                value={isUnsealed ? roll : undefined}
                size={unit * (kfList.length >= 4 ? 5.6 : 6.8)}
                variant={tid}
                locked={!isUnsealed && roll != null}
                victoryGlow={won}
                cracked={lost}
                rollKey={`p-${tid}-${isUnsealed || roll == null ? roll ?? 'none' : 'sealed'}`}
              />
            </div>
          );
        })}
      </div>
    </>
  );
};
