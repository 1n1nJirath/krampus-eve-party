import React from 'react';
import type { RoundConfig, Team, TeamId } from '../../types/game';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import { areChairYearsShown, getChairMoney, getShownChairs, type ShownChair } from '../../logic/chairShow';
import { getChronoShortUnit } from '../../logic/chronoLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { CinemaSeat } from '../display/cinemaArt';

function getCall(round: RoundConfig, mine: ShownChair | undefined, isAbsent: boolean, self: TeamId) {
  const spot = mine && `ตัวที่ ${mine.number}${mine.isYearShown ? ` เลข ${mine.year}` : ''}`;
  if (round.status === 'REVEALED') {
    const fine = round.noAnswerFines?.[self];
    if (fine) return { title: `เสีย ${fine.toLocaleString()} ฿`, note: 'ไม่ส่งใครมานั่งเลยสักคน', tone: 'is-bad' };
    if (!mine) return { title: 'ข้าเฉลยแล้ว!', note: 'เงยหน้าดูจอใหญ่สิ', tone: '' };
    const money = getChairMoney(round, mine, self);
    return {
      title: `${money > 0 ? 'ได้' : 'เสีย'} ${Math.abs(money).toLocaleString()} ฿`,
      note: `นั่ง${spot} ${mine.miss === 0 ? 'ตรงเป๊ะ' : `พลาดไป ${mine.miss} ${getChronoShortUnit(round)}`}`,
      tone: money > 0 ? 'is-good' : 'is-bad',
    };
  }
  if (mine) return { title: `พวกเจ้านั่ง${spot}`, note: 'ข้าจดไว้แล้ว ห้ามลุกนะ~', tone: 'is-good' };
  if (isAbsent) return { title: 'ข้าไม่เห็นใครนั่งเลย', note: 'ถ้านั่งอยู่ รีบบอก GM ด่วน!', tone: 'is-bad' };
  if (round.status === 'LOCKED') return { title: 'หมดเวลา! นั่งนิ่ง ๆ', note: 'ข้ากำลังเดินดูว่าใครนั่งตัวไหน', tone: '' };
  if (round.status === 'ACTIVE') {
    return { title: 'วางมือถือ แล้ววิ่งไปนั่งเลย!', note: 'ส่งไป 1 คน นั่งเก้าอี้จริงหน้าห้อง ไม่ต้องกดตอบ', tone: 'is-go' };
  }
  return { title: 'เตรียมวางมือถือ', note: 'รอบนี้ตอบด้วยการไปนั่งเก้าอี้จริงหน้าห้อง', tone: '' };
}

/** Phone of 2.3: there is nothing to press, only where to run and who already sits where. */
export const ChairPlan: React.FC<{
  round: RoundConfig;
  teams: Record<TeamId, Team>;
  self: TeamId;
}> = ({ round, teams, self }) => {
  const chairs = getShownChairs(round);
  const mine = chairs.find((chair) => chair.seated.includes(self));
  const call = getCall(round, mine, Boolean(round.chairAbsent?.includes(self)), self);

  const renderHalf = (half: ShownChair[], label: string) => (
    <section>
      <h4>{label}</h4>
      <ol>
        {half.map((chair) => {
          const sitter = chair.seated[0];
          return (
            <li
              key={chair.number}
              className={`${chair.look} ${chair === mine ? 'is-mine' : ''} ${sitter ? 'is-taken' : ''}`}
            >
              <CinemaSeat plate={chair.isYearShown ? chair.year : '?'}>
                {sitter && <img key={sitter} src={getTeamCharSrc(teams[sitter], sitter)} alt="" />}
              </CinemaSeat>
              <small>{chair.number}</small>
              <span data-team={sitter ? teams[sitter].number : undefined}>
                {sitter ? getDisplayTeamLabel(teams[sitter]) : 'ว่าง'}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );

  return (
    <div className="cp-plan">
      <div className={`cp-call ${call.tone}`} role="status">
        <strong>{call.title}</strong>
        <span>{call.note}</span>
      </div>
      {renderHalf(chairs.slice(0, 5), 'ฝั่งซ้าย ตัวที่ 1 ถึง 5')}
      {renderHalf(chairs.slice(5), 'ฝั่งขวา ตัวที่ 6 ถึง 10')}
      {!areChairYearsShown(round) && <p>เดี๋ยวข้าค่อยเปิดเลขบนเก้าอี้</p>}
    </div>
  );
};
