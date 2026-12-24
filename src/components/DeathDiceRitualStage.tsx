import React, { useEffect, useRef, useState } from 'react';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { LastManStandingState, Team, TeamId } from '../types/game';
import { soundFX } from '../utils/sound';
import { Dice3DCube } from './Dice3DCube';
import { ELF_SAVED_HEART, MinigameHeader, Prisoner, useStageUnit } from './display/gallowsArt';

interface DeathDiceRitualStageProps {
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
}

/**
 * Stage of the death dice.
 * - Before Krampus rolls: Krampus's 2 Cursed Dice sit chained & locked while Killing Floor teams
 *   roll their team-colored 3D dice and Safe/Ghost teams secretly cast 🔥/❄️ spells.
 * - After Krampus rolls: Choreographed 4-Beat Reveal (~5.8s) with synchronized Web Audio SFX:
 *   Beat 1 (0.0s): Chains shatter + Die 1 (Blood Die 1-3) slams
 *   Beat 2 (1.5s): Die 2 (Illusion Die) slams showing decoy + 1.2s violet mist -> morphs 💀4 or shatters 0 at 2.7s
 *   Beat 3 (3.6s): Spectator Spell-Vote Twist (🔥 +1 / ❄️ -1 / ⚖️ tie) + KRAMPUS CRITICAL banner if >= 7
 *   Beat 4 (4.9s+): Survival (+150 ฿ emerald glow) vs Defeat (-1 ❤️ / 👻 Ghost crimson cracks)
 */
export const DeathDiceRitualStage: React.FC<DeathDiceRitualStageProps> = ({
  lms,
  teams,
  activeTeams,
}) => {
  const unit = useStageUnit();
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL' || Boolean(lms.krampusRolled);

  // Beat progression:
  // 0 = locked/waiting (player dice sealed), 0.5 = Beat 0 Unseal Player Dice,
  // 1 = Die 1 slammed, 2 = Die 2 decoy + mist, 2.5 = Die 2 morphed/resolved,
  // 3 = Spectator spell twist, 4 = Final survival verdict
  const [beat, setBeat] = useState<number>(0);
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
      setBeat(0);
      playedRollIdRef.current = null;
      return;
    }

    const rollStamp = lms.krampusRollStartedAt ?? 1;
    if (playedRollIdRef.current === rollStamp) return;
    playedRollIdRef.current = rollStamp;

    const timers: number[] = [];

    // Beat 0 (0.0s): Unseal ALL Killing Floor teams' colored dice simultaneously (no screen shake!)
    setBeat(0.5);
    soundFX.playReveal();

    // Beat 1 (0.9s): Chains shatter + Die 1 slams
    timers.push(
      window.setTimeout(() => {
        setBeat(1);
        soundFX.playDeathDiceChainsShatter();
      }, 900)
    );
    timers.push(
      window.setTimeout(() => {
        soundFX.playDeathDiceSlam(true);
      }, 1220)
    );

    // Beat 2A (2.3s): Die 2 slams showing decoy + swirling violet arcane mist
    timers.push(
      window.setTimeout(() => {
        setBeat(2);
        soundFX.playDeathDiceSlam(true);
        soundFX.playDeathDiceIllusionMist();
      }, 2300)
    );

    // Beat 2B (3.5s): Illusion resolves (💀4 morph / 0 shatter / hold)
    timers.push(
      window.setTimeout(() => {
        setBeat(2.5);
        if (die2 === 4) {
          soundFX.playDeathDiceSkullMorph();
        } else if (die2 === 0) {
          soundFX.playDeathDiceMiracleShatter();
        } else {
          soundFX.playDeathDiceSlam(false);
        }
      }, 3500)
    );

    // Beat 3 (4.4s): Spectator Spell-Vote Twist
    timers.push(
      window.setTimeout(() => {
        setBeat(3);
        if (modifier > 0) {
          soundFX.playDeathDiceSpellBeam('BUFF');
        } else if (modifier < 0) {
          soundFX.playDeathDiceSpellBeam('NERF');
        } else {
          soundFX.playDeathDiceSpellBeam('TIE');
        }
      }, 4400)
    );

    // Beat 4 (5.6s): Final Survival & Execution Verdict
    timers.push(
      window.setTimeout(() => {
        setBeat(4);
        soundFX.playReveal();
      }, 5600)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      playedRollIdRef.current = null;
    };
  }, [isRevealed, lms.krampusRollStartedAt, die2, modifier]);

  const die2DisplayedValue = beat < 2 ? null : beat < 2.5 ? (die2Fake ?? die2) : die2;
  const displayedTotal = beat >= 3 ? finalTotal : beat >= 2.5 ? baseTotal : null;
  const isKrampusCritical = beat >= 3 && typeof finalTotal === 'number' && finalTotal >= 7;

  const callout = !isRevealed
    ? 'พวกเจ้าทอยกันก่อนเลย เดี๋ยวข้าทอยทีหลัง~'
    : beat === 0.5
      ? 'ได้แค่นี้เองเหรอ? ตาข้าบ้างล่ะ~'
      : beat === 2
        ? 'แน่ใจนะว่าเห็นแต้มนั้นจริง ๆ...'
        : beat === 2.5 && die2 === 4
          ? 'หลอกเล่นน่ะ จริง ๆ แล้วได้ 4 ต่างหาก~'
          : beat === 2.5 && die2 === 0
            ? 'อ้าว... เหลือ 0 ซะงั้น!'
            : isKrampusCritical
              ? `ข้าได้ตั้ง ${finalTotal} แต้ม ไม่มีใครรอดหรอก~`
              : '';

  return (
    <>
      <MinigameHeader title="ลูกเต๋ามรณะ" line={callout || '\u00a0'} />
      <div className="gl-altar">
        <img src={KRAMPUS_SPRITES.dice} alt="" />
        <figure>
          <Dice3DCube
            value={beat >= 1 ? die1 : null}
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
            arcaneMist={beat === 2}
            morphing={beat === 2.5 && die2 === 4}
            shattering={beat === 2.5 && die2 === 0}
            rollKey={`d2-${lms.krampusRollStartedAt ?? 0}-${beat >= 2.5 ? 'real' : 'decoy'}`}
          />
          <figcaption>เต๋าลวงตา</figcaption>
        </figure>
        <figure className={`gl-total ${isKrampusCritical ? 'is-critical' : ''}`}>
          <strong>{displayedTotal ?? '?'}</strong>
          <figcaption>แต้มของข้า</figcaption>
        </figure>
      </div>

      <div className="gl-sides">
        {beat < 3 ? (
          <p>
            เลือกข้างแล้ว {votedCount} จาก {spectatorList.length} ทีม
          </p>
        ) : (
          <>
            <p className="is-bad">เข้าข้างข้า {buffVotes} ทีม</p>
            <p className="is-good">ช่วยเพื่อน {nerfVotes} ทีม</p>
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
          const isUnsealed = isRevealed && beat >= 0.5;
          const showVerdict =
            beat >= 4 && typeof roll === 'number' && typeof finalTotal === 'number';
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
                rollKey={`p-${tid}-${isUnsealed ? roll ?? 'none' : 'sealed'}`}
              />
            </div>
          );
        })}
      </div>
    </>
  );
};
