import React from 'react';
import { GameStage, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { getTeamCharSrc } from '../utils/teamCharacter';
import { ManorScene, Nail, Paper, Snowfall, WaxSeal } from './display/gateParts';

interface MansionIntroHubDisplayProps {
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  clearedStages: GameStage[];
}

/** Rooms on the map. `x` and `y` are the centre of the picture, in map units (58 wide, 51 high). */
const HUB_ROOMS: Array<{
  stage: GameStage;
  look: 'doors' | 'cinema' | 'factory' | 'stairs';
  title: string;
  subtitle: string;
  bgArt: string;
  x: number;
  y: number;
}> = [
  {
    stage: 'POLL_MINE',
    look: 'doors',
    title: 'โถงประตู',
    subtitle: 'หลังประตูมีอะไร ลองเปิดดูสิ~',
    bgArt: MANOR_ASSETS.backgrounds.game1Doors,
    x: 15,
    y: 34.5,
  },
  {
    stage: 'TIMEJINX',
    look: 'cinema',
    title: 'โรงหนังย้อนเวลา',
    subtitle: 'จำได้ไหมว่าเรื่องนี้เกิดปีไหน?',
    bgArt: MANOR_ASSETS.backgrounds.game2Cinema,
    x: 15,
    y: 10.8,
  },
  {
    stage: 'QUIXORT',
    look: 'factory',
    title: 'โรงงานของเล่น',
    subtitle: 'เรียงของเล่นให้ถูกล่ะ~',
    bgArt: MANOR_ASSETS.backgrounds.game3ToyFactory,
    x: 43.5,
    y: 35.2,
  },
  {
    stage: 'TRIVIA_MURDER',
    look: 'stairs',
    title: 'บันไดสู่บัลลังก์',
    subtitle: 'ปีนให้ไว ข้าตามมาติดๆ~',
    bgArt: MANOR_ASSETS.backgrounds.game4Stairs,
    x: 43.5,
    y: 12.2,
  },
];

const HOOF =
  'M-.08-.78C-.36-.66-.6-.2-.5.3c.06.26.38.24.42 0zM.08-.78C.36-.66.6-.2.5.3c-.06.26-.38.24-.42 0zM-.34.62a.13.17 0 1 0 .01 0zM.34.62a.13.17 0 1 0 .01 0z';

/** Hoof prints walking from one room to the next, in map units. */
const TRAILS: Array<{ after: GameStage; steps: Array<[x: number, y: number, deg: number]> }> = [
  { after: 'POLL_MINE', steps: walk([3.4, 34], [2.2, 22], [3.4, 13]) },
  { after: 'TIMEJINX', steps: walk([27.6, 12], [30, 22], [30.8, 34]) },
  { after: 'QUIXORT', steps: walk([55, 35], [56, 24], [55, 13]) },
];

function walk(
  [ax, ay]: [number, number],
  [bx, by]: [number, number],
  [cx, cy]: [number, number]
): Array<[number, number, number]> {
  const count = 9;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const s = 1 - t;
    const dx = 2 * s * (bx - ax) + 2 * t * (cx - bx);
    const dy = 2 * s * (by - ay) + 2 * t * (cy - by);
    const len = Math.hypot(dx, dy);
    const side = i % 2 ? 0.6 : -0.6;
    return [
      s * s * ax + 2 * s * t * bx + t * t * cx - (dy / len) * side,
      s * s * ay + 2 * s * t * by + t * t * cy + (dx / len) * side,
      (Math.atan2(dy, dx) * 180) / Math.PI + 90,
    ];
  });
}

const Hoof: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="-0.9 -0.9 1.8 1.9" aria-hidden="true" className={className}>
    <path d={HOOF} fill="currentColor" />
  </svg>
);

const HUB_LINES = [
  'คืนนี้พวกเจ้าต้องผ่าน 4 ห้อง',
  '3 ห้องแรก กอบโกยเงินไปให้เต็มที่',
  'ห้องสุดท้าย เอาเงินมาแลกขั้นบันได',
  'ใครถึงบัลลังก์ข้าก่อน ชนะ!',
];

export const MansionIntroHubDisplay: React.FC<MansionIntroHubDisplayProps> = ({
  round,
  teams,
  clearedStages,
}) => {
  if (round.introStep === 'MANSION') {
    /* INTRO SLIDE 1: the four teams in the snow, and a door that is already open */
    return (
      <div className="fixed inset-0 z-20 select-none overflow-hidden bg-[#0b0f18]">
        <ManorScene
          isWelcoming
          shade="radial-gradient(ellipse 60% 75% at 50% 58%, transparent 30%, rgba(8,9,18,0.62)), linear-gradient(180deg, transparent 70%, rgba(8,9,18,0.7))"
        />
        <Snowfall />
        <div className="gt">
          <div className="gt-intro-letter">
            <Paper w={36} h={19} seed={7} />
            <Nail />
            <div className="gt-kicker">บทนำ คืนคริสต์มาสอีฟ</div>
            <h1 className="gt-hand">
              เด็กดื้อ 4 ทีม
              <br />
              หลงมาถึงหน้าบ้านข้า
            </h1>
            <p>ไฟเปิดอยู่ ประตูก็ไม่ได้ล็อก... เข้ามาสิ~</p>
          </div>
          <div className="gt-intro-teams">
            {TEAM_ORDER.map((tid) => (
              <figure key={tid} className="gt-guest">
                <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
                <figcaption>
                  {teams[tid] ? getDisplayTeamLabel(teams[tid]) : `Team ${tid.replace('team', '')}`}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="gt-hand gt-intro-door">เปิดประตูคฤหาสน์</div>
        </div>
      </div>
    );
  }

  /* INTRO SLIDE 2 = THE ONLY GAME HUB: Krampus's own map of the four rooms */
  const nextStage = HUB_ROOMS.find((r) => !clearedStages.includes(r.stage))?.stage;

  return (
    <div className="fixed inset-0 z-20 select-none overflow-hidden bg-[#120d0d]">
      <div aria-hidden="true" className="gt-scene">
        <img src={MANOR_ASSETS.backgrounds.worldMap} alt="" />
        <div
          className="gt-shade"
          style={{ background: 'linear-gradient(90deg, rgba(14,6,8,0.72), rgba(14,6,8,0.5))' }}
        />
      </div>
      <div className="gt">
        <div className="gt-hub-side">
          <div className="gt-hub-kicker">บทนำ ห้องโถงใหญ่</div>
          <h1 className="gt-hand">
            ยินดีต้อนรับ
            <br />
            สู่คฤหาสน์ของข้า~
          </h1>
          <ul>
            {HUB_LINES.map((line) => (
              <li key={line}>
                <Hoof />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <img src={KRAMPUS_SPRITES.lantern} alt="ครามปุส" className="mn-float gt-hub-host" />

        <div className="gt-map">
          <Paper w={58} h={51} seed={5} />
          <Nail className="is-left" />
          <Nail className="is-right" />
          <svg viewBox="0 0 58 51" aria-hidden="true" className="gt-map-trail">
            {TRAILS.map(({ after, steps }) => (
              <g key={after} className={clearedStages.includes(after) ? 'is-walked' : ''}>
                {steps.map(([x, y, deg], i) => (
                  <path key={i} d={HOOF} transform={`translate(${x} ${y}) rotate(${deg}) scale(1.25)`} />
                ))}
              </g>
            ))}
          </svg>

          {HUB_ROOMS.map((room) => {
            const isCleared = clearedStages.includes(room.stage);
            const isNext = room.stage === nextStage;
            return (
              <div
                key={room.stage}
                data-look={room.look}
                className={`gt-room ${isNext ? 'is-next' : ''} ${isCleared ? 'is-cleared' : ''}`}
                style={{ '--x': room.x, '--y': room.y } as React.CSSProperties}
              >
                <div className="gt-room-frame">
                  <img src={room.bgArt} alt="" />
                  {isCleared && <WaxSeal />}
                </div>
                {room.look === 'stairs' && (
                  <svg viewBox="0 0 40 26" aria-hidden="true" className="gt-crown">
                    <path
                      d="M3 24 1 6l10 8L20 1l9 13 10-8-2 18z"
                      fill="#d9a13b"
                      stroke="#5a3a12"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                <h2>{room.title}</h2>
                <p>{room.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
