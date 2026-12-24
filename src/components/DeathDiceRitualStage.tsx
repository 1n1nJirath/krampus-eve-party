import React, { useEffect, useRef, useState } from 'react';
import { ELF_BLOCKED_HEART_TEXT } from '../logic/elfAuction';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { LastManStandingState, Team, TeamId } from '../types/game';
import { soundFX } from '../utils/sound';
import { Dice3DCube } from './Dice3DCube';

interface DeathDiceRitualStageProps {
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
  getTeamLabel: (team: Team, tid: TeamId) => string;
}

const SHADOW_TEXT = '0 4px 16px rgba(0,0,0,0.95), 0 1px 4px rgba(0,0,0,0.95)';

const TEAM_CREST_ACCENTS: Record<TeamId, string> = {
  team1: 'text-[#FCA5A5]',
  team2: 'text-[#6EE7B7]',
  team3: 'text-[#FDE68A]',
  team4: 'text-[#7DD3FC]',
};

/**
 * Maximalist Dark Gothic Ritual Stage for Game 4 Part 1 Death Dice (1920x1080 16:9 locked).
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
  getTeamLabel,
}) => {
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
    };
  }, [isRevealed, lms.krampusRollStartedAt, die2, modifier]);

  const die2DisplayedValue =
    beat < 2 ? null : beat < 2.5 ? die2Fake ?? die2 : die2;
  const isIllusionMorphing = beat === 2.5 && die2 === 4;
  const isIllusionShattering = beat === 2.5 && die2 === 0;
  const displayedTotal = beat >= 3 ? finalTotal : beat >= 2.5 ? baseTotal : null;
  const isKrampusCritical = beat >= 3 && typeof finalTotal === 'number' && finalTotal >= 7;

  return (
    <div
      className="relative flex-1 min-h-0 w-full flex flex-col justify-between overflow-hidden select-none px-[2.5vw] py-[1vh]"
      style={{ textShadow: SHADOW_TEXT }}
    >
      {/* ATMOSPHERIC PROSCENIUM: Overhead volumetric spotlight + Gothic corner filigree + Candelabras */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 48% at 50% 8%, rgba(220,38,38,0.22) 0%, rgba(168,85,247,0.12) 42%, transparent 72%), radial-gradient(ellipse 90% 42% at 50% 96%, rgba(127,29,29,0.45) 0%, rgba(18,13,13,0.0) 75%)',
        }}
      />

      {/* Left & Right Flickering Gothic Candelabras */}
      <div className="pointer-events-none absolute left-[1.2vw] bottom-[4vh] hidden xl:flex flex-col items-center opacity-80">
        <div className="flex items-end gap-2">
          <span className="text-2xl animate-pulse">🕯️</span>
          <span className="text-3xl animate-pulse" style={{ animationDelay: '0.25s' }}>
            🕯️
          </span>
          <span className="text-2xl animate-pulse" style={{ animationDelay: '0.5s' }}>
            🕯️
          </span>
        </div>
        <div className="w-16 h-2 rounded-full bg-gradient-to-r from-[#78350F] via-[#F6C76A] to-[#78350F]" />
        <div className="w-2.5 h-32 bg-gradient-to-b from-[#C89D54] to-[#29150A] rounded-b" />
      </div>
      <div className="pointer-events-none absolute right-[1.2vw] bottom-[4vh] hidden xl:flex flex-col items-center opacity-80">
        <div className="flex items-end gap-2">
          <span className="text-2xl animate-pulse" style={{ animationDelay: '0.4s' }}>
            🕯️
          </span>
          <span className="text-3xl animate-pulse" style={{ animationDelay: '0.1s' }}>
            🕯️
          </span>
          <span className="text-2xl animate-pulse" style={{ animationDelay: '0.6s' }}>
            🕯️
          </span>
        </div>
        <div className="w-16 h-2 rounded-full bg-gradient-to-r from-[#78350F] via-[#F6C76A] to-[#78350F]" />
        <div className="w-2.5 h-32 bg-gradient-to-b from-[#C89D54] to-[#29150A] rounded-b" />
      </div>

      {/* TOP EDGE: Spectator Spell-Casting Indicator (Hidden counts until Beat 3!) */}
      <div className="relative z-10 shrink-0 flex items-center justify-center gap-4">
        {beat < 3 ? (
          <div className="inline-flex items-center gap-2.5 px-5 py-1.5 rounded-full bg-[#1C0B1C]/85 border border-[#C084FC]/55 text-sm md:text-base font-black text-[#E9D5FF] shadow-[0_0_24px_rgba(168,85,247,0.35)]">
            <span>🔮 เลือกข้างแล้ว</span>
            <span className="text-[#F6C76A] tabular-nums">
              {votedCount} จาก {spectatorList.length} ทีม
            </span>
          </div>
        ) : (
          <div className="inline-flex flex-wrap items-center justify-center gap-3 px-6 py-1.5 rounded-full bg-[#1E0B14]/90 border-2 border-[#F6C76A]/80 text-base md:text-xl font-black shadow-[0_0_28px_rgba(246,199,106,0.45)]">
            <span className="text-[#FB7185] tabular-nums">🔥 เข้าข้างข้า {buffVotes} ทีม</span>
            <span className="text-[#F3E8D2]/70">·</span>
            <span className="text-[#7DD3FC] tabular-nums">❄️ ช่วยเพื่อน {nerfVotes} ทีม</span>
            <span
              className={`ml-2 px-3 py-0.5 rounded-full text-sm md:text-base ${
                modifier > 0
                  ? 'bg-rose-600/90 text-white'
                  : modifier < 0
                  ? 'bg-sky-500/90 text-slate-950'
                  : 'bg-amber-500/80 text-slate-950'
              }`}
            >
              {modifier > 0
                ? 'ข้าได้เพิ่ม 1 แต้ม~'
                : modifier < 0
                ? 'ข้าโดนลด 1 แต้ม!'
                : 'เท่ากัน แต้มเท่าเดิม'}
            </span>
          </div>
        )}
      </div>

      {/* UPPER ALTAR: Krampus's 2 Oversized Cursed Dice (Blood Die + Illusion Die) */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center gap-[3.5vw]">
        {/* Krampus Host Mascot (Death Dice = dice) */}
        <div className="hidden lg:flex flex-col items-center shrink-0">
          <img
            src={KRAMPUS_SPRITES.dice}
            alt="ครามปุส"
            className="h-[22vh] max-h-[210px] w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.95)]"
          />
        </div>

        {/* 2 Cursed Dice Ritual Pedestal */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-6 md:gap-10">
            {/* Die 1: Blood Die */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs md:text-sm font-black tracking-wide text-[#FCA5A5]">
                🩸 เต๋าเลือด
              </span>
              <Dice3DCube
                value={beat >= 1 ? die1 : null}
                size={148}
                variant="blood"
                locked={!isRevealed}
                rollKey={`d1-${lms.krampusRollStartedAt ?? 0}`}
              />
            </div>

            {/* Glowing Brass Plus */}
            <div className="text-4xl md:text-5xl font-black text-[#F6C76A] pt-5">+</div>

            {/* Die 2: Illusion Die */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs md:text-sm font-black tracking-wide text-[#D8B4FE]">
                🔮 เต๋าลวงตา
              </span>
              <Dice3DCube
                value={die2DisplayedValue}
                size={148}
                variant="illusion"
                locked={!isRevealed}
                arcaneMist={beat === 2}
                morphing={isIllusionMorphing}
                shattering={isIllusionShattering}
                rollKey={`d2-${lms.krampusRollStartedAt ?? 0}-${beat >= 2.5 ? 'real' : 'decoy'}`}
              />
            </div>

            {/* Embossed Total Medallion (Beat 2.5+) */}
            {displayedTotal !== null && (
              <div className="flex items-center gap-4 pt-5">
                <span className="text-4xl md:text-5xl font-black text-[#F6C76A]">=</span>
                <div
                  className={`relative w-24 h-24 md:w-28 md:h-28 rounded-full flex items-center justify-center border-4 font-black tabular-nums transition-all duration-300 ${
                    isKrampusCritical
                      ? 'bg-gradient-to-b from-[#991B1B] to-[#29060C] border-[#FDE047] text-[#FDE047] scale-110 shadow-[0_0_45px_rgba(225,29,72,0.95)]'
                      : beat >= 3 && modifier < 0
                      ? 'bg-gradient-to-b from-[#0C4A6E] to-[#082F49] border-[#7DD3FC] text-[#E0F2FE] shadow-[0_0_35px_rgba(56,189,248,0.85)]'
                      : 'bg-gradient-to-b from-[#4A0E17] to-[#1A080C] border-[#F6C76A] text-[#FFF6EA] shadow-[0_0_30px_rgba(246,199,106,0.55)]'
                  }`}
                  style={{ fontSize: 'clamp(2.8rem, 4.4vw, 4.2rem)' }}
                >
                  {displayedTotal}
                </div>
              </div>
            )}
          </div>

          {/* Theatrical Beat Callout Banner */}
          <div className="min-h-[2.2rem] flex items-center justify-center">
            {!isRevealed ? (
              <span className="text-base md:text-xl font-black text-[#F6C76A] animate-pulse">
                พวกเจ้าทอยกันก่อนเลย เดี๋ยวข้าทอยทีหลัง~
              </span>
            ) : beat === 0.5 ? (
              <span className="text-lg md:text-2xl font-black text-[#F6C76A] transition-opacity duration-300">
                ได้แค่นี้เองเหรอ? ตาข้าบ้างล่ะ~
              </span>
            ) : beat === 2 ? (
              <span className="text-lg md:text-2xl font-black text-[#D8B4FE] transition-opacity duration-300">
                แน่ใจนะว่าเห็นแต้มนั้นจริง ๆ...
              </span>
            ) : beat === 2.5 && die2 === 4 ? (
              <span className="text-xl md:text-3xl font-black text-[#FB7185] drop-shadow-[0_0_24px_rgba(251,113,133,0.85)]">
                หลอกเล่นน่ะ จริง ๆ แล้วได้ 4 ต่างหาก~
              </span>
            ) : beat === 2.5 && die2 === 0 ? (
              <span className="text-xl md:text-3xl font-black text-[#7DD3FC] drop-shadow-[0_0_24px_rgba(125,211,252,0.85)]">
                อ้าว... เหลือ 0 ซะงั้น!
              </span>
            ) : isKrampusCritical ? (
              <span className="text-xl md:text-3xl font-black text-[#FDE047] drop-shadow-[0_0_24px_rgba(253,224,71,0.85)]">
                💀 ข้าได้ตั้ง {finalTotal} แต้ม ไม่มีใครรอดหรอก~
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* LOWER ALTAR: Dark Crimson-Velvet Altar with Oversized Team-Colored 3D Dice + Full-Body Mascots */}
      <div
        className="relative z-10 shrink-0 rounded-t-[2.2rem] pt-4 pb-2 px-4 border-t-2 border-[#C89D54]/65"
        style={{
          background:
            'linear-gradient(180deg, rgba(74,14,23,0.72) 0%, rgba(28,10,14,0.92) 100%)',
          boxShadow: '0 -12px 36px rgba(0,0,0,0.65), inset 0 2px 14px rgba(246,199,106,0.2)',
        }}
      >
        <div
          className="w-full max-w-[1680px] mx-auto grid gap-4 items-end justify-items-center"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, kfList.length)}, minmax(0, 1fr))`,
          }}
        >
          {kfList.map((tid) => {
            const team = teams[tid];
            const roll = lms.teamDiceRolls?.[tid];
            const ts = lms.teamStates?.[tid];
            const isUnsealed = isRevealed && beat >= 0.5;
            const showVerdict = beat >= 4 && typeof roll === 'number' && typeof finalTotal === 'number';
            const won = showVerdict && roll >= finalTotal;
            const lost = showVerdict && roll < finalTotal;

            return (
              <div key={tid} className="flex flex-col items-center gap-2">
                {/* Sleek Unboxed Team Crest */}
                <div
                  className={`text-xl md:text-2xl font-black tracking-wide ${TEAM_CREST_ACCENTS[tid]}`}
                >
                  {getTeamLabel(team, tid)}
                </div>

                {/* Full-Body Mascot + Giant Team-Colored 3D Die Side-by-Side */}
                <div className="flex items-end justify-center gap-4">
                  <img
                    src={`/art/char-${team.number}.png`}
                    alt={getTeamLabel(team, tid)}
                    className={`h-[17vh] max-h-[168px] w-auto object-contain transition-all duration-500 ${
                      won
                        ? 'scale-105 drop-shadow-[0_0_24px_rgba(52,211,153,0.9)]'
                        : lost
                        ? 'scale-95 opacity-75 grayscale-[35%] drop-shadow-[0_0_20px_rgba(225,29,72,0.85)]'
                        : 'drop-shadow-[0_10px_18px_rgba(0,0,0,0.9)]'
                    }`}
                  />
                  <div className="relative pb-2">
                    <Dice3DCube
                      value={isUnsealed ? roll : undefined}
                      size={kfList.length >= 4 ? 128 : 142}
                      variant={tid}
                      victoryGlow={won}
                      cracked={lost}
                      rollKey={`p-${tid}-${isUnsealed ? roll ?? 'none' : 'sealed'}`}
                    />
                    {!isUnsealed && roll != null && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="px-3 py-1 rounded-full bg-[#120D0D]/90 border-2 border-[#F6C76A] text-[#FFE28A] font-black text-xs md:text-sm shadow-[0_0_20px_rgba(246,199,106,0.75)] whitespace-nowrap">
                          🔒 ทอยแล้ว!
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Status / Verdict Badge ONLY (Calm Rim Glow — Zero Screen Bounce) */}
                <div className="min-h-[2rem] flex items-center justify-center">
                  {won ? (
                    <span className="px-4 py-1 rounded-full bg-emerald-500/90 text-slate-950 font-black text-base md:text-lg shadow-[0_0_22px_rgba(52,211,153,0.85)]">
                      ✨ รอด! ได้ 150 ฿
                    </span>
                  ) : lost ? (
                    <span className="px-4 py-1 rounded-full bg-rose-600/95 text-white font-black text-base md:text-lg shadow-[0_0_22px_rgba(225,29,72,0.85)]">
                      {lms.elfBlockedTeamId === tid
                        ? ELF_BLOCKED_HEART_TEXT
                        : ts?.isGhost ? '👻 เป็นวิญญาณแล้ว~' : '💔 เสียหัวใจ 1 ดวง'}
                    </span>
                  ) : roll == null ? (
                    <span className="text-sm md:text-base font-bold text-[#F3E8D2]/75">
                      ยังไม่ทอย...
                    </span>
                  ) : !isUnsealed ? (
                    <span className="text-sm font-black text-[#F6C76A]">เดี๋ยวค่อยเปิดพร้อมกัน</span>
                  ) : (
                    <span className="text-sm font-black text-[#FFE28A]">🎲 ได้ {roll} แต้ม</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
