import React from 'react';
import type { RoundConfig, Team, TeamId } from '../../types/game';
import { TEAM_ORDER } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import '../../styles/cinemaDisplay.css';

/** Which of the three reels of a part is on, from the preset id (tj-1 to tj-9). */
export function getReelNumber(round: RoundConfig): number {
  const match = String(round.presetId || round.id || '').match(/(\d+)/);
  const parsed = match ? parseInt(match[1], 10) : 1;
  return ((Math.max(1, parsed) - 1) % 3) + 1;
}

export function describeMoney(delta: number): string {
  if (delta > 0) return `ได้มา ${delta.toLocaleString()} ฿`;
  if (delta < 0) return `เสียไป ${Math.abs(delta).toLocaleString()} ฿`;
  return 'เงินเท่าเดิม';
}

/** The haunted cinema: red curtains and the stage every screen of room 2 is set on. */
export const CinemaHouse: React.FC<{
  className?: string;
  isUrgent?: boolean;
  isOver?: boolean;
  children: React.ReactNode;
}> = ({ className = '', isUrgent, isOver, children }) => (
  <div className={`cn ${isOver ? 'is-over' : ''} ${isUrgent ? 'is-urgent' : ''}`}>
    <div className="cn-curtain" />
    <div className="cn-floor" />
    <div className={`cn-stage ${className}`}>{children}</div>
  </div>
);

/** Theatre sign with bulbs along its edges. */
export const Marquee: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <header className="cn-marquee">
    <div className="cn-kicker">
      {label.split(' · ').map((part) => (
        <span key={part}>{part}</span>
      ))}
    </div>
    <div className="cn-rule">{children}</div>
  </header>
);

/** Countdown drawn as the numbered leader at the start of a film. */
export const LeaderClock: React.FC<{ seconds: number; isUrgent: boolean }> = ({
  seconds,
  isUrgent,
}) => (
  <div
    className={`cn-clock ${isUrgent ? 'is-urgent' : ''}`}
    aria-label={`เหลือเวลา ${seconds} วินาที`}
  >
    <svg viewBox="0 0 120 88" aria-hidden="true">
      <path d="M0 44h120M60 0v88" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="60" cy="44" r="39" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="60" cy="44" r="34" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
    <b>{seconds}</b>
  </div>
);

/** One lit film frame, with sprocket holes down both sides. */
export const FilmScreen: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <section className={`cn-screen ${className}`}>
    <div className="cn-picture">{children}</div>
  </section>
);

export const CinemaHost: React.FC<{ src: string; speech: string }> = ({ src, speech }) => (
  <aside className="cn-host">
    <span>{speech}</span>
    <img src={src} alt="" />
  </aside>
);

/** Velvet chair. Whoever sits in it goes between the back and the front. */
export const CinemaSeat: React.FC<{
  className?: string;
  plate: React.ReactNode;
  children?: React.ReactNode;
}> = ({ className = '', plate, children }) => (
  <div className={`cn-seat ${className}`}>
    <div className="cn-seat-back" />
    {children}
    <div className="cn-seat-front">
      <div className="cn-plate">{plate}</div>
    </div>
  </div>
);

/** The four teams in the front row, lit or still in the dark, each with a ticket above. */
export const FrontRow: React.FC<{
  teams: Record<TeamId, Team>;
  isLit: (tid: TeamId) => boolean;
  ticket?: (tid: TeamId, index: number) => React.ReactNode;
}> = ({ teams, isLit, ticket }) => (
  <footer className="cn-row">
    {TEAM_ORDER.map((tid, i) => (
      <div key={tid} className={`cn-place ${isLit(tid) ? 'is-lit' : ''}`}>
        {ticket?.(tid, i)}
        <CinemaSeat plate={getDisplayTeamLabel(teams[tid])}>
          <img src={getTeamCharSrc(teams[tid], tid)} alt="" />
        </CinemaSeat>
      </div>
    ))}
  </footer>
);

export const Bomb: React.FC = () => (
  <svg viewBox="0 0 24 24" className="cn-token" aria-hidden="true">
    <path d="M14.5 8.5l3-3M18 4l1.5-1M19.5 6.5H22" stroke="#c9861c" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="10" cy="14" r="8" fill="#a5121e" stroke="#2b0508" strokeWidth="1.4" />
    <path d="M5.5 12.5a5 5 0 0 1 3-3" fill="none" stroke="#f0a8a0" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const Shield: React.FC<{ isBroken?: boolean; isBanned?: boolean }> = ({
  isBroken,
  isBanned,
}) => (
  <svg viewBox="0 0 24 24" className="cn-token" aria-hidden="true">
    <path
      d="M12 2l8 3.5v6c0 5-3.5 9-8 10.5-4.5-1.5-8-5.5-8-10.5v-6z"
      fill={isBroken ? '#8d8472' : '#2d6c96'}
      stroke="#14202a"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {isBroken && <path d="M13 2.5l-3.4 6.5 4.4 3-3.4 9.5" stroke="#efe4ca" strokeWidth="2" fill="none" />}
    {isBanned && <path d="M2 3l20 18" stroke="#a5121e" strokeWidth="3" strokeLinecap="round" />}
  </svg>
);

const TRAP_EFFECTS = [
  { hit: 'โดน 1 ลูก', effect: 'ทายได้แค่เลขคู่หรือเลขคี่' },
  { hit: 'โดน 2 ลูก', effect: 'ทายได้ทีละ 5' },
  { hit: 'โดน 3 ลูกขึ้นไป', effect: 'ทายได้ทีละ 10' },
];

/** What being hit does to a team's guess. */
export const TrapEffects: React.FC = () => (
  <ul className="cn-effects">
    {TRAP_EFFECTS.map(({ hit, effect }, i) => (
      <li key={hit}>
        <div>
          {Array.from({ length: i + 1 }, (_, n) => (
            <Bomb key={n} />
          ))}
        </div>
        <strong>{hit}</strong>
        <span>{effect}</span>
      </li>
    ))}
  </ul>
);
