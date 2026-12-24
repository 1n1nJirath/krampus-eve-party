import React, { useEffect, useRef } from 'react';
import type { LastManStandingState, RoundConfig, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import {
  AXE_FALL_MS,
  getAccused,
  getBallots,
  getDareShow,
  type DareVote,
} from '../../logic/dareShow';
import { DARE_WHEEL_SLICES } from '../../logic/game4';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX } from '../../utils/sound';
import { useBeats } from '../../utils/useBeats';
import { DarevoteTrollWheel } from '../DarevoteTrollWheel';
import { BallotEnvelope, Blade } from './dareArt';
import { MinigameHeader } from './gallowsArt';
import { AxeIcon, CandleIcon } from './gallowsIcons';

/** How low the blade hangs, in stage units: at rest, per ballot, and where it lands. */
const BLADE = { rest: 3.4, perBallot: 2.2, top: 0.4, fallen: 15.4, away: -9 };

interface DareVoteStageProps {
  round: RoundConfig;
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
}

const Verdict: React.FC<{
  isExecuted: boolean;
  line?: string;
  elfTeam?: Team;
}> = ({ isExecuted, line, elfTeam }) => (
  <div className={`gl-verdict ${isExecuted ? 'is-bad' : 'is-good'}`}>
    {line && <span>{line}</span>}
    <strong>{isExecuted ? 'โดนประหาร! เสียหัวใจ 1 ดวง' : 'รอดตัวไป! ได้ 150 ฿'}</strong>
    {elfTeam && (
      <span className="gl-elf">เอลฟ์โต้รับแทน {getDisplayTeamLabel(elfTeam)} หัวใจอยู่ครบ~</span>
    )}
  </div>
);

/** The gangs vote whether their friends on the floor live, under an axe that follows the votes. */
export const DareVoteStage: React.FC<DareVoteStageProps> = ({
  round,
  lms,
  teams,
  activeTeams,
}) => {
  const show = getDareShow(round);
  const accused = getAccused(lms, activeTeams);
  const elfTeam = lms.elfBlockedTeamId ? teams[lms.elfBlockedTeamId] : undefined;
  const ballotsMs = show?.ballotsMs ?? [];
  const passed = useBeats(
    show?.key ?? null,
    show ? [...ballotsMs, show.resultMs - AXE_FALL_MS, show.resultMs] : []
  );
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL';
  const isResult = isRevealed && passed >= ballotsMs.length + 2;

  if (lms.dareTieBreakerActive) {
    const slice = DARE_WHEEL_SLICES.find((s) => s.id === lms.activeDareWheelSliceId);
    const isSpinning = Boolean(slice) && !isResult;
    const isExecuted = slice?.result === 'EXECUTE';
    return (
      <>
        <DarevoteTrollWheel sliceId={slice?.id ?? null} isSpinning={isSpinning} />
        <MinigameHeader title="โหวตประหาร" line="เสียงเท่ากันเหรอ? งั้นข้าตัดสินเอง~" />
        <div className={`gl-wheel-accused ${isResult ? (isExecuted ? 'is-bad' : 'is-good') : ''}`}>
          {accused.map((tid) => (
            <figure key={tid}>
              <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
              <figcaption>{getDisplayTeamLabel(teams[tid])}</figcaption>
            </figure>
          ))}
        </div>
        <img
          className={`gl-wheel-krampus ${isSpinning ? 'is-cranking' : ''}`}
          src={KRAMPUS_SPRITES.gavel}
          alt=""
        />
        {slice && isResult ? (
          <Verdict isExecuted={isExecuted} line={slice.taunt} elfTeam={elfTeam} />
        ) : (
          <p className="gl-bottom-line">
            {isSpinning ? 'จะรอดหรือไม่รอดน้า...' : 'เดี๋ยวข้าหมุนให้ ใจเย็น ๆ~'}
          </p>
        )}
      </>
    );
  }

  return (
    <VoteScaffold
      ballots={getBallots(lms.dareVotes)}
      opened={isRevealed ? Math.min(passed, ballotsMs.length) : 0}
      stage={!isRevealed ? 'voting' : isResult ? 'result' : passed > ballotsMs.length ? 'falling' : 'opening'}
      voterCount={activeTeams.length - accused.length}
      accused={accused}
      teams={teams}
      elfTeam={elfTeam}
    />
  );
};

const VoteScaffold: React.FC<{
  ballots: Array<{ teamId: TeamId; vote: DareVote }>;
  opened: number;
  stage: 'voting' | 'opening' | 'falling' | 'result';
  voterCount: number;
  accused: TeamId[];
  teams: Record<TeamId, Team>;
  elfTeam?: Team;
}> = ({ ballots, opened, stage, voterCount, accused, teams, elfTeam }) => {
  const shown = ballots.slice(0, opened);
  const count = (vote: DareVote, of = shown) => of.filter((b) => b.vote === vote).length;
  const isExecuted = count('EXECUTE', ballots) > count('SPARE', ballots);
  const isResult = stage === 'result';

  const isOpening = stage === 'opening';
  const lastVote = isOpening ? shown[shown.length - 1]?.vote : undefined;
  const isLastOpen = isOpening && opened === ballots.length;
  useEffect(() => {
    if (!lastVote) return;
    soundFX.play('slam', { rate: lastVote === 'EXECUTE' ? 0.85 : 1.25, volume: 0.8 });
    // Its roll peaks 1.85 s in, just as the axe lands
    if (isLastOpen) soundFX.play('drumroll', { delayMs: 350 });
  }, [opened, lastVote, isLastOpen]);

  const lastStage = useRef(stage);
  useEffect(() => {
    if (lastStage.current === 'opening' && stage === 'falling') {
      if (isExecuted) {
        soundFX.play('answer-gallows');
        soundFX.play('lose-gallows', { delayMs: AXE_FALL_MS + 1100 });
      } else {
        soundFX.play('win-gallows', { delayMs: AXE_FALL_MS - 100 });
      }
    }
    lastStage.current = stage;
  }, [stage, isExecuted]);

  const isDecided = stage === 'falling' || isResult;
  const drop = isDecided
    ? isExecuted
      ? BLADE.fallen
      : BLADE.away
    : Math.max(BLADE.top, BLADE.rest + (count('EXECUTE') - count('SPARE')) * BLADE.perBallot);

  const side = (vote: DareVote, name: string, icon: React.ReactNode) => (
    <section
      className={`gl-ballot ${vote === 'SPARE' ? 'is-spare' : 'is-execute'} ${
        isResult ? ((vote === 'EXECUTE') === isExecuted ? 'is-winner' : 'is-loser') : ''
      }`}
    >
      <h2>
        {icon}
        {name}
      </h2>
      {stage !== 'voting' && (
        <>
          <strong key={count(vote)}>{count(vote)}</strong>
          <ul>
            {shown
              .filter((b) => b.vote === vote)
              .map(({ teamId }) => (
                <li key={teamId}>
                  <img src={getTeamCharSrc(teams[teamId], teamId)} alt="" />
                  <span>{getDisplayTeamLabel(teams[teamId])}</span>
                </li>
              ))}
          </ul>
        </>
      )}
    </section>
  );

  return (
    <div
      className={`gl-trial is-${stage} ${isResult ? (isExecuted ? 'is-dead' : 'is-saved') : ''}`}
      style={{ '--gangs': Math.max(1, accused.length), '--drop': drop } as React.CSSProperties}
    >
      <MinigameHeader
        title="โหวตประหาร"
        line={stage === 'voting' ? 'ซองใครซองมัน ข้าไม่ฟ้องหรอก~' : 'เพื่อนรักกันแค่ไหน ดูเอาเอง~'}
      />
      {side('SPARE', 'ไว้ชีวิต', <CandleIcon />)}
      {side('EXECUTE', 'ประหาร', <AxeIcon />)}

      <div className="gl-scaffold" aria-hidden="true" />
      <div className="gl-guillotine">
        <img className="gl-judge" src={KRAMPUS_SPRITES.gavel} alt="" />
        <div className="gl-shaft">
          <div className="gl-blade">
            <Blade />
          </div>
          <div className="gl-accused">
            {accused.map((tid) => (
              <img key={tid} src={getTeamCharSrc(teams[tid], tid)} alt="" />
            ))}
          </div>
        </div>
        <div className="gl-names">
          {accused.map((tid) => (
            <span key={tid}>{getDisplayTeamLabel(teams[tid])}</span>
          ))}
        </div>
      </div>

      {isResult ? (
        <Verdict isExecuted={isExecuted} elfTeam={elfTeam} />
      ) : (
        <div className="gl-ballots">
          {Array.from({ length: Math.max(voterCount, ballots.length) }, (_, i) => (
            <BallotEnvelope
              key={`${i}-${i < ballots.length}`}
              className={i >= ballots.length ? 'is-missing' : i < opened ? 'is-open' : ''}
            />
          ))}
          <p>
            {stage === 'voting'
              ? ballots.length === 0
                ? 'ยังไม่มีใครส่งซองมาเลย~'
                : ballots.length >= voterCount
                ? 'ซองมาครบแล้ว เปิดเลยไหม~'
                : `ได้มาแล้ว ${ballots.length} จาก ${voterCount} ซอง`
              : opened < ballots.length
              ? 'เปิดทีละซองนะ~'
              : 'สรุปว่า...'}
          </p>
        </div>
      )}
    </div>
  );
};
