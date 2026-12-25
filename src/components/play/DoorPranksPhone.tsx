import React from 'react';
import { DOOR_BET_REWARD, DOOR_CURSE_SECONDS } from '../../logic/doorPranks';
import type { DoorBet, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';

interface DoorBetPhoneProps {
  gang: string;
  bet?: DoorBet;
  /** The last question has a right and a wrong door instead of money and traps */
  isLastQuestion: boolean;
  onBet: (bet: DoorBet) => void;
}

/** While another gang stands at the doors: will it get away with it? */
export const DoorBetPhone: React.FC<DoorBetPhoneProps> = ({ gang, bet, isLastQuestion, onBet }) => {
  const choices: Array<[DoorBet, string, string]> = [
    ['SAFE', isLastQuestion ? 'ถูกบาน' : 'รอด', 'kp-ok'],
    ['TRAP', isLastQuestion ? 'ผิดบาน' : 'โดนกับดัก', 'kp-no'],
  ];
  return (
    <div className="w-full space-y-3">
      <h4 className="kp-h text-lg kp-ink">ทายซิ {gang} จะเป็นไง~</h4>
      <div className="grid grid-cols-2 gap-3">
        {choices.map(([value, label, tone]) => (
          <button
            key={value}
            type="button"
            aria-pressed={bet === value}
            onClick={() => onBet(value)}
            className={`min-h-[72px] py-3 font-black text-xl touch-manipulation ${
              bet === value ? 'kp-cta' : `kp-btn ${tone}`
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm font-bold kp-dim">
        {bet
          ? 'จดไว้แล้ว เปลี่ยนใจได้จนกว่าเขาจะเปิดประตู'
          : `ทายถูกได้ ${DOOR_BET_REWARD} ฿ ทายผิดไม่เสียอะไร`}
      </p>
    </div>
  );
};

interface DoorCursePhoneProps {
  targets: TeamId[];
  teams: Record<TeamId, Team>;
  onCurse: (target: TeamId) => void;
}

/** For the gang that has just hit a trap. */
export const DoorCursePhone: React.FC<DoorCursePhoneProps> = ({ targets, teams, onCurse }) => (
  <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-5 text-center gap-4">
    <h3 className="kp-h text-2xl kp-ink">แค้นใครดี~</h3>
    <p className="text-sm font-bold kp-ink">
      สาปได้ 1 แก๊ง ตาหน้าของมันจะเหลือแค่ {DOOR_CURSE_SECONDS} วิ
    </p>
    <div className="w-full grid grid-cols-1 gap-2.5">
      {targets.map((tid) => (
        <button
          key={tid}
          type="button"
          onClick={() => onCurse(tid)}
          className="kp-btn min-h-[64px] px-4 py-2 flex items-center justify-center gap-3 font-black text-lg touch-manipulation"
        >
          <img src={getTeamCharSrc(teams[tid], tid)} alt="" className="h-12" />
          สาป {getDisplayTeamLabel(teams[tid])}
        </button>
      ))}
    </div>
    <p className="text-xs font-bold kp-dim">ไม่สาปใครก็ได้ แต่ข้าจะเสียดายนะ~</p>
  </div>
);
