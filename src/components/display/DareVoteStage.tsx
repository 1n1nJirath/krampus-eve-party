import React, { useEffect, useRef } from 'react';
import type { DareGift, LastManStandingState, RoundConfig, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import {
  AXE_FALL_MS,
  LAST_BALLOT_PAUSE_MS,
  PAN_LANDING_MS,
  getAccused,
  getBallots,
  getDareShow,
  type DareVote,
} from '../../logic/dareShow';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { soundFX } from '../../utils/sound';
import { useBeats } from '../../utils/useBeats';
import { DarevoteTrollWheel } from '../DarevoteTrollWheel';
import { BallotEnvelope } from './dareArt';
import {
  ExecutionHall,
  Gallows,
  WIDE,
  getAccusedX,
  getFallenDrop,
  getGallowsHalf,
  spot,
  type Shot,
} from './ExecutionHall';
import { FrontCandles, HallSvg, PAN_DROP, PLATFORM, ScaleBeam, ScalePan, BEAM_HALF } from './executionArt';
import { GiftCoins, GiftNote, useNewGift } from './DareGiftShow';
import { MinigameHeader } from './gallowsArt';
import { AxeIcon, CandleIcon, HeartIcon } from './gallowsIcons';

const CENTER = 50;
const BEAM_Y = 15.6;
const GALLOWS_TOP = 13;
/** Degrees the scales tip for every vote more on one side. */
const TILT_PER_VOTE = 5.5;
const MAX_TILT = 11;
/** How far the blade hangs down: level scales, and per vote against the accused. */
const BLADE_LEVEL = 9;
const BLADE_PER_VOTE = 3;
const PAN_X: Record<DareVote, number> = { SPARE: CENTER - BEAM_HALF, EXECUTE: CENTER + BEAM_HALF };
/** Where the voters wait, on the floor in front. */
const FLOOR_Y = 53;
const VOTER_X = [11, 88, 24, 76];
const PAN_SPACING = 6.6;

interface DareVoteStageProps {
  round: RoundConfig;
  lms: LastManStandingState;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
}

/** What became of the accused, in the same band as the captions on the stairs. */
export const VerdictCaption: React.FC<{
  isExecuted: boolean;
  accused: TeamId[];
  teams: Record<TeamId, Team>;
  line?: string;
  elfTeam?: Team;
}> = ({ isExecuted, accused, teams, line, elfTeam }) => (
  <div className={`ex-caption ${isExecuted ? 'is-dead' : 'is-saved'}`} role="status">
    <img src={KRAMPUS_SPRITES[isExecuted ? 'gavel' : 'gold']} alt="" />
    <div>
      <strong>
        {accused.map((tid) => getDisplayTeamLabel(teams[tid])).join(' กับ ')}{' '}
        {isExecuted ? 'โดนประหาร!' : 'รอดตัวไป!'}
      </strong>
      <p>
        {elfTeam
          ? `เอลฟ์โต้รับแทน ${getDisplayTeamLabel(elfTeam)} หัวใจอยู่ครบ~`
          : line ?? (isExecuted ? 'เพื่อนรักกันจังเลยนะ~' : 'รอบนี้ข้ายอมก็ได้~')}
      </p>
    </div>
    <b>
      {isExecuted ? (
        <>
          <small>เสีย</small>
          <HeartIcon />
        </>
      ) : (
        <>
          <small>ได้</small>150 ฿
        </>
      )}
    </b>
  </div>
);

/** The gangs vote whether their friends live, on scales that hold up the blade. */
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
    show ? [...ballotsMs, show.fallMs, show.resultMs] : []
  );
  const isRevealed = lms.phase === 'PART1_MINIGAME_REVEAL';
  const hasFallen = isRevealed && passed > ballotsMs.length;
  const isResult = isRevealed && passed >= ballotsMs.length + 2;

  const gift = useNewGift(lms.dareGifts, !isRevealed && !lms.dareTieBreakerActive);

  if (lms.dareTieBreakerActive) {
    return (
      <DarevoteTrollWheel
        sliceId={lms.activeDareWheelSliceId ?? null}
        isSpinning={Boolean(lms.activeDareWheelSliceId) && !hasFallen}
        isResult={isResult}
        accused={accused}
        teams={teams}
        elfTeam={elfTeam}
      />
    );
  }

  return (
    <VoteScales
      ballots={getBallots(lms.dareVotes)}
      opened={isRevealed ? Math.min(passed, ballotsMs.length) : 0}
      stage={!isRevealed ? 'voting' : isResult ? 'result' : hasFallen ? 'falling' : 'opening'}
      voters={activeTeams.filter((tid) => !accused.includes(tid))}
      accused={accused}
      teams={teams}
      elfTeam={elfTeam}
      gift={gift}
    />
  );
};

const VoteScales: React.FC<{
  ballots: Array<{ teamId: TeamId; vote: DareVote }>;
  opened: number;
  stage: 'voting' | 'opening' | 'falling' | 'result';
  voters: TeamId[];
  accused: TeamId[];
  teams: Record<TeamId, Team>;
  elfTeam?: Team;
  gift: DareGift | null;
}> = ({ ballots, opened, stage, voters, accused, teams, elfTeam, gift }) => {
  const shown = ballots.slice(0, opened);
  const count = (vote: DareVote, of = shown) => of.filter((b) => b.vote === vote).length;
  const isExecuted = count('EXECUTE', ballots) > count('SPARE', ballots);
  const isDecided = stage === 'falling' || stage === 'result';
  const last = shown[shown.length - 1];

  useEffect(() => {
    if (stage !== 'opening' || !last) return;
    soundFX.play('page');
    soundFX.play('stairs-hop-2', { rate: last.vote === 'EXECUTE' ? 0.85 : 1.1, volume: 0.7 });
    soundFX.play('slam', {
      rate: last.vote === 'EXECUTE' ? 0.85 : 1.25,
      volume: 0.8,
      delayMs: PAN_LANDING_MS,
    });
    // Its roll peaks 1.85 s in, just as the axe lands
    if (opened === ballots.length) {
      soundFX.play('drumroll', { delayMs: LAST_BALLOT_PAUSE_MS + AXE_FALL_MS - 1850 });
    }
  }, [opened, stage]);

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

  const lead = count('EXECUTE') - count('SPARE');
  const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, lead * TILT_PER_VOTE));
  const sink = BEAM_HALF * Math.sin((tilt * Math.PI) / 180);
  const sinkOf = (vote: DareVote) => (vote === 'EXECUTE' ? sink : -sink);
  const drop = isDecided
    ? isExecuted
      ? getFallenDrop(GALLOWS_TOP)
      : 3
    : Math.max(4, BLADE_LEVEL + lead * BLADE_PER_VOTE);

  let shot: Shot = WIDE;
  if (stage === 'opening' && last) {
    shot = { zoom: 1.25, x: last.vote === 'EXECUTE' ? 60 : 40, y: 33.6 };
  } else if (stage === 'opening') {
    shot = { zoom: 1.12, x: CENTER, y: 30 };
  } else if (stage === 'falling') {
    shot = { zoom: 1.85, x: CENTER, y: 32 };
  } else if (stage === 'result') {
    shot = { zoom: 1.5, x: CENTER, y: 32 };
  }
  const placeOf = (tid: TeamId): [number, number] => {
    const voter = voters.indexOf(tid);
    return voter < 0
      ? [getAccusedX(CENTER, accused.indexOf(tid), accused.length), PLATFORM.stand]
      : [VOTER_X[voter], FLOOR_Y];
  };
  const fate = isDecided ? (isExecuted ? 'dead' : 'saved') : null;
  const half = getGallowsHalf(accused.length);

  const caption =
    stage === 'result' ? (
      <VerdictCaption isExecuted={isExecuted} accused={accused} teams={teams} elfTeam={elfTeam} />
    ) : stage === 'opening' && last ? (
      <div key={opened} className={`ex-caption is-vote is-${last.vote === 'EXECUTE' ? 'dead' : 'saved'}`}>
        <img src={getTeamCharSrc(teams[last.teamId], last.teamId)} alt="" />
        <div>
          <strong>{getDisplayTeamLabel(teams[last.teamId])}</strong>
          <p>{last.vote === 'EXECUTE' ? 'เลือกประหารเพื่อน!' : 'เลือกไว้ชีวิตเพื่อน~'}</p>
        </div>
        <b>
          <CandleIcon />
          {count('SPARE')}
          <AxeIcon />
          {count('EXECUTE')}
        </b>
      </div>
    ) : null;

  return (
    <ExecutionHall
      shot={shot}
      light={fate}
      isShaking={fate === 'dead'}
      windows={[CENTER]}
      caption={
        <>
          {stage === 'voting' && (
            <>
              <MinigameHeader title="โหวตประหาร" line="ซองใครซองมัน ข้าไม่ฟ้องหรอก~" />
              <p className="ex-line">
                {ballots.length === 0
                  ? 'ยังไม่มีใครส่งซองมาเลย~'
                  : ballots.length >= voters.length
                  ? 'ซองมาครบแล้ว เปิดเลยไหม~'
                  : `ได้มาแล้ว ${ballots.length} จาก ${voters.length} ซอง`}
              </p>
            </>
          )}
          {gift && <GiftNote key={gift.id} gift={gift} teams={teams} />}
          {caption}
        </>
      }
    >
      <Gallows
        x={CENTER}
        top={GALLOWS_TOP}
        accused={accused}
        teams={teams}
        drop={drop}
        fate={fate}
      />
      <div className="ex-gang is-krampus" style={spot(CENTER + half + 7.2, PLATFORM.stand + 0.6)}>
        <img src={KRAMPUS_SPRITES.gavel} alt="" />
      </div>

      <div className="ex-beam" style={{ ...spot(CENTER, BEAM_Y), '--tilt': `${tilt}deg` } as React.CSSProperties}>
        <ScaleBeam />
      </div>
      {(['SPARE', 'EXECUTE'] as const).map((vote) => (
        <div
          key={vote}
          className="ex-pan"
          style={{ ...spot(PAN_X[vote], BEAM_Y), '--sink': sinkOf(vote) } as React.CSSProperties}
        >
          <ScalePan kind={vote} />
          <span>
            {vote === 'SPARE' ? <CandleIcon /> : <AxeIcon />}
            {vote === 'SPARE' ? 'ไว้ชีวิต' : 'ประหาร'}
          </span>
        </div>
      ))}

      {voters.map((tid, i) => {
        const vote = shown.find((b) => b.teamId === tid)?.vote;
        const onPan = vote ? shown.filter((b) => b.vote === vote) : [];
        const place = onPan.findIndex((b) => b.teamId === tid);
        const target = vote
          ? spot(
              PAN_X[vote] + (place - (onPan.length - 1) / 2) * PAN_SPACING,
              BEAM_Y + PAN_DROP + 1.1
            )
          : spot(VOTER_X[i], FLOOR_Y);
        const hasSealed = !vote && ballots.some((b) => b.teamId === tid);
        return (
          <div
            key={tid}
            className="ex-ride"
            style={{ '--sink': vote ? sinkOf(vote) : 0 } as React.CSSProperties}
          >
            <div className={`ex-gang is-voter ${vote ? 'is-on-pan' : ''}`} style={target}>
              {hasSealed && <BallotEnvelope className="ex-envelope" />}
              <img
                key={gift?.to === tid ? gift.id : undefined}
                className={gift?.to === tid ? 'is-gifted' : undefined}
                src={getTeamCharSrc(teams[tid], tid)}
                alt=""
              />
              {!vote && <span>{getDisplayTeamLabel(teams[tid])}</span>}
            </div>
          </div>
        );
      })}
      {gift && (
        <GiftCoins
          key={gift.id}
          from={placeOf(gift.from)}
          to={placeOf(gift.to)}
          amount={gift.amount}
        />
      )}
      <HallSvg className="is-front">
        <FrontCandles x={-4} />
        <FrontCandles x={104} />
      </HallSvg>
    </ExecutionHall>
  );
};
