import React from 'react';
import type { RoundConfig, Team, TeamId } from '../../types/game';
import { TEAM_ORDER } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { DOOR_AJAR_MS, getKnocks, haveAllKnocked, KNOCK_MS, KNOCK_RAPS_MS } from '../../logic/mansionDoor';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { useBeats } from '../../utils/useBeats';
import { FrontDoor, PorchWall } from './porchArt';
import '../../styles/mansionPorch.css';

/** Where each gang waits in the snow, and where it stands at the door. x is the middle, y the feet. */
const PLACES: Record<TeamId, { wait: [number, number]; door: [number, number] }> = {
  team1: { wait: [170, 826], door: [520, 792] },
  team2: { wait: [375, 846], door: [655, 812] },
  team3: { wait: [1225, 846], door: [945, 812] },
  team4: { wait: [1430, 826], door: [1080, 792] },
};
const CHAR_H = 285;
/** Of `/art/char-N.png` */
const CHAR_RATIO: Record<TeamId, number> = { team1: 0.537, team2: 0.472, team3: 0.43, team4: 0.646 };

const Guest: React.FC<{ tid: TeamId; team: Team; knocks: number }> = ({ tid, team, knocks }) => {
  const isKnocking = useBeats(knocks ? `${knocks}` : null, [KNOCK_MS]) === 0;
  const { wait, door } = PLACES[tid];
  const [x, y] = knocks ? door : wait;
  const w = CHAR_H * CHAR_RATIO[tid];
  return (
    <g
      className={`po-guest ${knocks ? 'is-at-door' : ''}`}
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      <ellipse rx={w * 0.5} ry="13" fill="#1a1220" opacity="0.4" />
      {/* A new key restarts the lean for every knock */}
      <g key={knocks} className={isKnocking ? `po-lean ${x < 800 ? 'to-right' : 'to-left'}` : ''}>
        <image href={getTeamCharSrc(team, tid)} x={-w / 2} y={-CHAR_H} width={w} height={CHAR_H} />
      </g>
      <text y="38" textAnchor="middle" className="po-name">
        {getDisplayTeamLabel(team)}
      </text>
    </g>
  );
};

/** What one knock does to the door: the ring swings, snow falls off the arch, and the sound is written out. */
const useKnockShow = (round: RoundConfig, tids: TeamId[]) => {
  const total = tids.reduce((sum, tid) => sum + getKnocks(round, tid), 0);
  const isPlaying = useBeats(total ? `${total}` : null, [KNOCK_MS]) === 0;
  return { total, isPlaying };
};

const SNOW_LUMPS = [-150, -105, -60, -20, 30, 74, 118, 158];

const Raps: React.FC<{ x: number }> = ({ x }) => (
  <>
    {KNOCK_RAPS_MS.map((ms, i) => (
      <text
        key={ms}
        x={x + (x < 800 ? -1 : 1) * [18, 66, 26][i]}
        y={[372, 318, 262][i]}
        textAnchor="middle"
        className="po-rap"
        style={{ animationDelay: `${ms}ms` }}
      >
        ก๊อก!
      </text>
    ))}
  </>
);

/** Close to the front door: gangs walk up and knock from their phones until all four have. */
export const MansionPorch: React.FC<{ round: RoundConfig; teams: Record<TeamId, Team> }> = ({
  round,
  teams,
}) => {
  const left = useKnockShow(round, ['team1', 'team2']);
  const right = useKnockShow(round, ['team3', 'team4']);
  const isEverybodyHere = haveAllKnocked(round);
  const isAjar = useBeats(isEverybodyHere ? 'ajar' : null, [DOOR_AJAR_MS]) > 0 && isEverybodyHere;
  const isPlaying = left.isPlaying || right.isPlaying;
  const quiet = TEAM_ORDER.filter((tid) => !getKnocks(round, tid));
  // The gangs further back are drawn first
  const drawn: TeamId[] = ['team1', 'team4', 'team2', 'team3'];

  return (
    <div className="po">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="หน้าประตูคฤหาสน์">
        <PorchWall />
        <g transform="translate(800 214)">
          <g key={left.total + right.total} className={isPlaying ? 'po-shake' : ''}>
            <FrontDoor
              isAjar={isAjar}
              rings={[left.isPlaying ? 'po-ring' : '', right.isPlaying ? 'po-ring' : '']}
            />
          </g>
        </g>
        {isPlaying && (
          <g key={`snow-${left.total + right.total}`} fill="#eef3f8">
            {SNOW_LUMPS.map((x, i) => (
              <circle
                key={x}
                cx={800 + x}
                cy={150 + Math.abs(x) * 0.55}
                r={5 + (i % 3) * 3}
                className="po-lump"
                style={{ animationDelay: `${KNOCK_RAPS_MS[i % 3] + i * 25}ms` }}
              />
            ))}
          </g>
        )}
        {drawn.map((tid) => (
          <Guest key={tid} tid={tid} team={teams[tid]} knocks={getKnocks(round, tid)} />
        ))}
        {left.isPlaying && <Raps key={`l${left.total}`} x={640} />}
        {right.isPlaying && <Raps key={`r${right.total}`} x={960} />}
      </svg>
      <div className="po-caption">
        {isAjar
          ? 'มากันครบแล้วสินะ ข้าเปิดให้~'
          : isEverybodyHere
          ? 'ใครมาเคาะดึกๆ...'
          : `ยังไม่กล้าเคาะล่ะสิ ${quiet.map((tid) => getDisplayTeamLabel(teams[tid])).join(', ')}`}
      </div>
    </div>
  );
};
