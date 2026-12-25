import React from 'react';
import { useGame } from '../../../context/GameContext';
import { getActiveTeamIds } from '../../../data/initialData';
import { getDeathDiceReadiness, getPart2Statements } from '../../../logic/game4';
import { MINIGAME_IDS } from '../../../logic/gmPlan';
import { MC_MINIGAMES } from '../../../logic/mcCues';
import { useGmPlan } from '../useGmPlan';
import { useLastManQuestions } from '../useQuestions';

/** Room 4, the killing floor. */
export const GallowsPanel: React.FC = () => {
  const { state } = useGame();
  const { round, teams } = state;
  const [plan] = useGmPlan();
  const { now1 } = useLastManQuestions();
  const lms = round.lastMan!;
  const used = lms.usedMinigames ?? [];
  const planned = plan.minigames[lms.part1Round];
  const isDice = lms.phase === 'PART1_MINIGAME' && lms.activeMinigame === 'DEATH_DICE';
  const dice = isDice ? getDeathDiceReadiness(state) : null;
  const isTrivia = !lms.phase.startsWith('PART1_MINIGAME') && lms.phase !== 'MINIGAME_RULES';
  return (
    <section className="gm-sub gm-stack">
      {dice && (
        <p>
          ทอยแล้ว {dice.rolledKfTeams.length} จาก {dice.kfTeams.length} แก๊ง โหวตแล้ว{' '}
          {dice.votedSpectatorTeams.length} จาก {dice.spectatorTeams.length} แก๊ง
        </p>
      )}
      {isTrivia && now1 && (
        <div className="gm-doors">
          {now1.choices.map((c) => (
            <div key={c.key} className="gm-door" data-right={c.key === now1.correctKey || undefined}>
              <b style={{ gridRow: 'span 2' }}>{c.key}</b>
              <span title={c.label}>{c.label}</span>
              <small>
                {getActiveTeamIds(teams)
                  .filter((tid) => state.submissions[tid]?.value === c.key)
                  .map((tid) => `แก๊ง ${teams[tid].number}`)
                  .join(', ') || (c.key === now1.correctKey ? 'ข้อที่ถูก' : 'ยังไม่มีใครเลือก')}
              </small>
            </div>
          ))}
        </div>
      )}
      <p className="gm-small gm-muted">
        มินิเกมที่ยังไม่เล่น:{' '}
        {MINIGAME_IDS.filter((id) => !used.includes(id))
          .map((id) => MC_MINIGAMES[id].name)
          .join(', ') || 'เล่นครบแล้ว'}
        {planned && ` / รอบนี้ตั้งไว้ว่า ${MC_MINIGAMES[planned].name}`}
      </p>
      {lms.killFeed.length > 0 && (
        <ul className="gm-notes gm-small">
          {lms.killFeed.slice(0, 4).map((k) => (
            <li key={k.id}>{k.message}</li>
          ))}
        </ul>
      )}
    </section>
  );
};

/** Room 4, the stairs. */
export const StairsPanel: React.FC = () => {
  const { state } = useGame();
  const { round, teams } = state;
  const { now2 } = useLastManQuestions();
  const lms = round.lastMan!;
  const rows = [
    ...getActiveTeamIds(teams).map((tid) => ({
      name: `แก๊ง ${teams[tid].number}`,
      step: lms.teamStates[tid]?.step ?? 0,
    })),
    { name: 'ครามปุส', step: lms.krampusStep },
  ];
  return (
    <section className="gm-sub gm-stack">
      {now2 && lms.phase !== 'CHAMPION' && (
        <ol className="gm-list">
          {getPart2Statements(now2).map((s) => {
            const isRight = s.isMatch ?? s.isTrue;
            return (
              <li key={s.index} className="gm-between" style={{ padding: '8px 0' }}>
                <span>
                  {s.index + 1}. {s.text}
                </span>
                <span className={isRight ? 'gm-good' : 'gm-muted'}>{isRight ? 'ใช่' : 'ไม่ใช่'}</span>
              </li>
            );
          })}
        </ol>
      )}
      <div className="gm-stack" style={{ gap: 8 }}>
        {rows.map((r) => (
          <div key={r.name} className="gm-climb">
            <span>{r.name}</span>
            <div className="gm-bar">
              <i style={{ width: `${Math.max(0, Math.min(100, (r.step / 25) * 100))}%` }} />
            </div>
            <span className="gm-num">{r.step}</span>
          </div>
        ))}
      </div>
    </section>
  );
};
