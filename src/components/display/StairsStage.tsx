import React from 'react';
import type { Team, TeamId } from '../../types/game';
import type { StairsBeat, StairsFrame } from '../../logic/stairsShow';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import {
  STAIR_DEPTH_WIDTH,
  StairwellBack,
  StoneStairs,
  THRONE_SPOT,
  stairSpot,
} from './StoneStairs';
import { LAST_STEP } from '../../logic/stairsWalk';
import { CrownIcon } from './gallowsIcons';
import { ThroneArt } from './ThroneArt';

interface Spot {
  x: number;
  y: number;
}

const TEAM_SPACING = 3.3;
/** Close-ups put the gang here on the 100 x 56.25 stage, above the caption. */
const CLOSE_UP: Spot = { x: 50, y: 25 };
const GANG_BEATS: ReadonlySet<StairsBeat> = new Set<StairsBeat>([
  'possess',
  'possessed',
  'mystery',
  'surprise',
  'kicked',
  'seated',
  'spared',
  'caught',
  'revived',
  'crown',
]);
/** Krampus and what he does to the stairs fill the picture. */
const CHASE_BEATS: ReadonlySet<StairsBeat> = new Set<StairsBeat>(['hunt', 'stomp', 'tired']);
/** Where stones fly to when a step breaks: left, up and turn, in stage units and degrees. */
const DEBRIS = [
  [-5, 7, 160],
  [-2.6, 10, -210],
  [-1, 6, 90],
  [1.4, 9, 240],
  [3.2, 6.4, -120],
  [5, 8.2, 200],
  [0.4, 12, -300],
] as const;

const POPS = { hop: '+1', dash: '+2', slip: '-1', tumble: 'ร่วง!', stay: '' } as const;
const SURPRISES = { UP: '+2', DOWN: '-2', SWAP: 'สลับ!' } as const;

const at = ({ x, y }: Spot) => ({ '--x': x, '--y': y }) as React.CSSProperties;

/** Teams close together are pushed apart just enough that nobody hides behind another. */
function spreadApart(centers: number[]): number[] {
  const order = centers.map((_, i) => i).sort((a, b) => centers[a] - centers[b] || a - b);
  const groups: Array<{ members: number[]; middle: number }> = [];
  order.forEach((i) => {
    let group = { members: [i], middle: centers[i] };
    let previous = groups[groups.length - 1];
    while (
      previous &&
      group.middle - previous.middle <
        ((group.members.length + previous.members.length) / 2) * TEAM_SPACING
    ) {
      const members = [...previous.members, ...group.members];
      group = { members, middle: members.reduce((sum, m) => sum + centers[m], 0) / members.length };
      groups.pop();
      previous = groups[groups.length - 1];
    }
    groups.push(group);
  });
  const result = [...centers];
  groups.forEach(({ members, middle }) =>
    members.forEach((m, k) => {
      result[m] = middle + (k - (members.length - 1) / 2) * TEAM_SPACING;
    })
  );
  return result;
}

/** Whoever is alive on the last step sits on the throne, away from everybody else. */
const SEAT: Spot = { x: THRONE_SPOT.x, y: THRONE_SPOT.y + 3.4 };

function getTeamSpots(steps: number[]): Spot[] {
  const middles = steps.map((step) => stairSpot(step, 0.5));
  const centers = spreadApart(middles.map((m) => m.x));
  return steps.map((step, i) => {
    // Moving along the depth of the stairs keeps a team on its own step while it stands beside another
    const shift = centers[i] - middles[i].x;
    const depth = Math.min(0.92, Math.max(0.08, 0.5 - shift / STAIR_DEPTH_WIDTH));
    return { ...stairSpot(step, depth), x: centers[i] };
  });
}

function getKrampusSpot(step: number): Spot {
  const spot = stairSpot(step, 0.5);
  // On the floor he waits behind the teams
  return step < 1 ? { ...spot, x: spot.x - (1 - step) * 9 } : spot;
}

/** A picture of the whole pack, as close as it goes. Krampus waits at its left edge. */
function framePack(spots: Spot[]): { zoom: number; look: Spot } {
  const xs = spots.map((s) => s.x);
  const ys = spots.map((s) => s.y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const zoom = Math.min(2, 100 / (right - left + 18), 40 / (high - low + 15));
  return zoom < 1.05
    ? { zoom: 1, look: CLOSE_UP }
    : { zoom, look: { x: (left + right) / 2, y: (low + high) / 2 - 0.5 } };
}

interface StairsStageProps {
  frame: StairsFrame;
  /** Changes with every frame, so the same move can play twice in a row. */
  frameIndex: number;
  teams: Record<TeamId, Team>;
  activeTeams: TeamId[];
}

/** The staircase, the gangs and Krampus on it, and a camera that stays with the pack or whoever is in trouble. */
export const StairsStage: React.FC<StairsStageProps> = ({
  frame,
  frameIndex,
  teams,
  activeTeams,
}) => {
  const { beat, teamId, victimId, krampusStep } = frame;
  const stepOf = (tid: TeamId) => frame.steps[tid] ?? 0;
  const isSeated = (tid: TeamId) => !frame.ghosts[tid] && stepOf(tid) >= LAST_STEP;
  const spots = getTeamSpots(activeTeams.map(stepOf)).map((spot, i) =>
    isSeated(activeTeams[i]) ? SEAT : spot
  );
  const spotOf = (tid: TeamId | undefined) => (tid ? spots[activeTeams.indexOf(tid)] : undefined);

  const krampusHome = getKrampusSpot(krampusStep);
  const target = GANG_BEATS.has(beat) ? spotOf(teamId) : undefined;
  const isChase = CHASE_BEATS.has(beat);
  const isCaught = beat === 'caught' && target;
  const krampusSpot = isCaught ? { x: target.x - 4.2, y: target.y - 0.6 } : krampusHome;

  let zoom = 1;
  let look: Spot = CLOSE_UP;
  if (target) {
    zoom = 2.1;
    const victim = beat === 'possess' ? spotOf(victimId) : undefined;
    look = victim ? { x: (target.x + victim.x) / 2, y: (target.y + victim.y) / 2 } : target;
    if (isCaught) look = { x: target.x - 2, y: target.y };
  } else if (isChase) {
    zoom = 1.9;
    look = { x: krampusSpot.x + 6, y: krampusSpot.y + 2 };
  } else if (beat === 'ready' || beat === 'claim' || beat === 'truth' || beat === 'flipped' || beat === 'stride' || beat === 'lit') {
    // The answer is out: hold on the two that may be about to meet
    const pair = beat === 'ready' || beat === 'claim' ? undefined : frame.near?.map((tid) => spotOf(tid)!);
    ({ zoom, look } = framePack(pair ?? spots));
  }
  const camera = {
    '--zoom': zoom,
    '--cx': zoom === 1 ? 0 : CLOSE_UP.x / zoom - look.x,
    '--cy': zoom === 1 ? 0 : look.y - CLOSE_UP.y / zoom,
  } as React.CSSProperties;

  return (
    <section
      aria-label="บันไดสู่บัลลังก์ 25 ขั้น"
      className={`st-shake ${beat === 'stomp' ? `is-stomp-${frameIndex % 2}` : ''}`}
    >
      <div className="st-staircase" style={camera}>
        <StairwellBack />
        <StoneStairs krampusStep={krampusStep} />
        <div className="st-top" style={at(THRONE_SPOT)}>
          <ThroneArt />
        </div>
        <div
          className={`st-climber is-krampus ${isChase || isCaught ? `is-${beat}` : ''}`}
          style={at(krampusSpot)}
        >
          <img key={isChase ? frameIndex : 'still'} src={KRAMPUS_SPRITES.chase} alt="" />
        </div>
        {beat !== 'settled' && <div className="st-dark" style={at(krampusHome)} />}
        {beat === 'stomp' && (
          <div key={frameIndex} className="st-debris" style={at(krampusSpot)}>
            {DEBRIS.map(([dx, dy, turn]) => (
              <i
                key={dx}
                style={{ '--dx': dx, '--dy': dy, '--turn': `${turn}deg` } as React.CSSProperties}
              />
            ))}
            <b />
          </div>
        )}
        {beat === 'tired' && (
          <div className="st-sweat" style={at(krampusSpot)}>
            <i />
            <i />
            <i />
          </div>
        )}
        {activeTeams.map((tid, i) => {
          const isGhost = Boolean(frame.ghosts[tid]);
          const isStar = target !== undefined && tid === teamId;
          const isVictim = target !== undefined && tid === victimId;
          const isFlyingIn = isStar && beat === 'possess';
          const spot = (isFlyingIn && spotOf(victimId)) || spots[i];
          // In the dark nobody sees who moves
          const step = frame.isDark ? undefined : frame.moves?.[tid];
          const move = step
            ? `is-${step}`
            : isStar
            ? `is-${beat}`
            : isVictim
            ? `is-victim-${beat}`
            : '';
          const isNear = beat === 'truth' && frame.near?.includes(tid);
          return (
            <div
              key={tid}
              className={`st-climber ${isGhost ? 'is-ghost' : ''} ${move} ${isNear ? 'is-near' : ''} ${
                target && !isStar && !isVictim ? 'is-dim' : ''
              }`}
              style={
                {
                  ...at(spot),
                  // Nobody jumps at exactly the same moment
                  '--lag': `${i * 70}ms`,
                  zIndex: isStar || isVictim ? 40 : Math.round(30 - spot.y / 3),
                } as React.CSSProperties
              }
            >
              {step === 'hop' && <span key={`puff${frameIndex}`} className="st-puff" />}
              {step && POPS[step] && (
                <b key={`pop${frameIndex}`} className={`st-pop is-${step}`}>
                  {POPS[step]}
                </b>
              )}
              {isStar && beat === 'mystery' && <b className="st-what">?</b>}
              {beat === 'surprise' && (isStar || isVictim) && frame.mystery && (
                <b className={`st-pop ${frame.mystery.effect === 'DOWN' ? 'is-slip' : ''}`}>
                  {SURPRISES[frame.mystery.effect]}
                </b>
              )}
              {isSeated(tid) && <CrownIcon className="st-worn" />}
              {isStar && (beat === 'possessed' || beat === 'revived') && <span className="st-flash" />}
              <img
                // A new move starts its jump again
                key={step ? frameIndex : 'still'}
                className={isGhost ? 'is-ghost' : undefined}
                src={getTeamCharSrc(teams[tid], tid)}
                alt=""
              />
            </div>
          );
        })}
      </div>
      {frame.isDark && (
        <div className="st-lightsout" aria-hidden="true">
          <i />
          <i />
          {['ตึก', 'ตึก', 'ตึก', 'ตึก'].map((sound, i) => (
            <b key={i}>{sound}</b>
          ))}
        </div>
      )}
    </section>
  );
};
