import React from 'react';
import type { Team } from '../../types/game';
import { TeamSouthParkAvatar } from '../SouthParkArt';
import { Torches } from '../display/doorArt';
import { CoinsIcon, HeartIcon } from '../display/gallowsIcons';

const MAX_DRAWN_HEARTS = 5;

interface GangHeaderProps {
  team: Team;
  /** What the gang is called on this screen */
  name: string;
  money: number | null;
  rank: number | null;
  isConnected: boolean;
  /** Game 1: torches left */
  torches?: number;
  isOut?: boolean;
  /** Game 4 */
  life?: { hearts: number; isGhost: boolean; isOnFloor: boolean; step?: number };
  /** Opens the gang's name sheet; missing once names are locked */
  onEdit?: () => void;
  onRules: () => void;
}

/** The gang's own plaque on top of every phone screen. Its frame belongs to the room (phoneRooms.css). */
export const GangHeader: React.FC<GangHeaderProps> = ({
  team,
  name,
  money,
  rank,
  isConnected,
  torches,
  isOut,
  life,
  onEdit,
  onRules,
}) => (
  <header className="kp-top gh sticky top-0 z-30" aria-label="ของที่แก๊งเจ้ามี">
    <div className="gh-in">
      <button
        type="button"
        className="gh-face"
        data-team={team.number}
        disabled={!onEdit}
        onClick={onEdit}
        aria-label={onEdit ? 'แก้ชื่อแก๊ง' : name}
      >
        <TeamSouthParkAvatar slotNumber={team.number} className="gh-char" />
      </button>
      <div className="gh-who">
        <strong>{name}</strong>
        <div className="gh-state">
          {!isConnected && <span className="gh-note is-bad">กำลังต่อใหม่...</span>}
          {rank !== null && <span className="gh-note">อันดับ {rank}</span>}
          {isOut ? (
            <span className="gh-note is-bad">ไม่รอด</span>
          ) : (
            torches !== undefined && <Torches count={torches} />
          )}
          {life && (
            <>
              {life.isGhost ? (
                <span className="gh-note is-cool">วิญญาณ</span>
              ) : (
                <span className="gh-hearts" role="img" aria-label={`หัวใจ ${life.hearts} ดวง`}>
                  {Array.from({ length: Math.min(MAX_DRAWN_HEARTS, Math.max(3, life.hearts)) }, (_, i) => (
                    <HeartIcon key={i} isEmpty={i >= life.hearts} />
                  ))}
                </span>
              )}
              {life.isOnFloor && !life.isGhost && <span className="gh-note is-bad">ลงลาน</span>}
              {life.step !== undefined && <span className="gh-note">ขั้น {life.step}</span>}
            </>
          )}
        </div>
      </div>
      <div className="gh-side">
        {money !== null && (
          <span className="gh-money" aria-label={`เงิน ${money.toLocaleString()} บาท`}>
            <CoinsIcon />
            {money.toLocaleString()} ฿
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRules();
          }}
          className="gh-rules touch-manipulation"
        >
          ดูกติกา
        </button>
      </div>
    </div>
  </header>
);
