import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, X } from 'lucide-react';
import type { Team, TeamId } from '../../types/game';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import { isTrapPartOfRoom2 } from '../../logic/chronoLogic';
import { getTeamCharSrc } from '../../utils/teamCharacter';

const COIN_STEPS = [50, 100, 300];

const Stepper: React.FC<{
  label: string;
  value: React.ReactNode;
  onStep: (delta: 1 | -1) => void;
}> = ({ label, value, onStep }) => (
  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-1.5">
    <span className="text-sm font-bold text-slate-300 whitespace-nowrap">{label}</span>
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={`ลด ${label}`}
        onClick={() => onStep(-1)}
        className="w-9 h-9 rounded-lg bg-red-950 hover:bg-red-800 border border-red-600/60 text-red-200 flex items-center justify-center"
      >
        <Minus className="w-4 h-4" />
      </button>
      <span className="min-w-[2.2rem] text-center font-mono text-lg font-black text-white">{value}</span>
      <button
        type="button"
        aria-label={`เพิ่ม ${label}`}
        onClick={() => onStep(1)}
        className="w-9 h-9 rounded-lg bg-emerald-950 hover:bg-emerald-800 border border-emerald-600/60 text-emerald-200 flex items-center justify-center"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  </div>
);

const CoinField: React.FC<{ team: Team }> = ({ team }) => {
  const { adjustCoins, setExactCoins } = useGame();
  const [draft, setDraft] = useState<string | null>(null);

  const save = () => {
    const amount = Math.round(Number(draft));
    if (draft !== null && draft.trim() !== '' && Number.isFinite(amount) && amount !== team.coins) {
      setExactCoins(team.id, amount, `GM ตั้งเงิน ${team.name} เป็น ${amount.toLocaleString()} ฿`);
    }
    setDraft(null);
  };

  return (
    <div className="rounded-xl bg-slate-950 border border-amber-500/40 p-2.5 space-y-2">
      <label className="flex items-center gap-2 text-sm font-bold text-amber-200">
        💰 เงิน
        <input
          type="number"
          step={50}
          value={draft ?? team.coins}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          aria-label={`เงินของ ${team.name}`}
          className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-600 text-right font-mono text-lg font-black text-white"
        />
        ฿
      </label>
      <div className="grid grid-cols-3 gap-1.5">
        {[...COIN_STEPS, ...COIN_STEPS.map((n) => -n)].map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() =>
              adjustCoins(team.id, amount, `GM ปรับ ${amount > 0 ? '+' : ''}${amount} ฿ (${team.name})`)
            }
            className={`py-1.5 rounded-lg border font-mono text-sm font-black ${
              amount > 0
                ? 'bg-emerald-950 hover:bg-emerald-800 border-emerald-600/60 text-emerald-200'
                : 'bg-red-950 hover:bg-red-800 border-red-600/60 text-red-200'
            }`}
          >
            {amount > 0 ? `+${amount}` : amount}
          </button>
        ))}
      </div>
    </div>
  );
};

/** Everything a team owns, editable by the GM in case a phone or a calculation goes wrong. */
export const GangControlModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { state, adjustShields, adjustChronoItem, adjustLmsHearts, adjustLmsStep } = useGame();
  const { round, teams } = state;
  const hasTraps = isTrapPartOfRoom2(round);
  const climbers = round.gameStage === 'TRIVIA_MURDER' ? round.lastMan?.teamStates : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const renderTeam = (tid: TeamId) => {
    const team = teams[tid];
    const climber = climbers?.[tid];
    return (
      <section key={tid} aria-label={team.name} className="rounded-2xl bg-slate-900 border border-slate-700 p-3 space-y-2">
        <header className="flex items-center gap-2.5">
          <img src={getTeamCharSrc(team, tid)} alt="" className="h-14 w-11 object-contain" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-400">แก๊ง {team.number}</div>
            <div className="text-base font-black text-white truncate">{team.name}</div>
          </div>
        </header>
        <CoinField team={team} />
        <Stepper label="🔥 ลูกไฟ" value={team.shields} onStep={(d) => adjustShields(tid, d)} />
        {hasTraps && (
          <>
            <Stepper
              label="💣 ระเบิดในมือ"
              value={round.chronoQuotas?.[tid] ?? 0}
              onStep={(d) => adjustChronoItem(tid, 'TRAP', d)}
            />
            <Stepper
              label="🛡️ โล่ในมือ"
              value={round.chronoShieldInventory?.[tid] ?? 0}
              onStep={(d) => adjustChronoItem(tid, 'SHIELD', d)}
            />
          </>
        )}
        {climber && (
          <>
            <Stepper
              label="❤️ หัวใจ"
              value={climber.isGhost ? '💀' : climber.hearts}
              onStep={(d) => adjustLmsHearts(tid, d)}
            />
            <Stepper label="🪜 ขั้นบันได" value={climber.step} onStep={(d) => adjustLmsStep(tid, d)} />
          </>
        )}
      </section>
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-black/75 flex items-start justify-center overflow-y-auto p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="คุมแก๊ง"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl my-auto rounded-3xl bg-slate-950 border-2 border-amber-400/60 p-4 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-amber-300">🎛️ คุมแก๊ง</h2>
            <p className="text-sm text-slate-300">กดแล้วขึ้นทุกจอทันที ช่องเงินพิมพ์ตัวเลขใหม่แล้วกด Enter ได้เลย</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">{TEAM_ORDER.map(renderTeam)}</div>
        {(!hasTraps || !climbers) && (
          <p className="text-sm text-slate-400">
            {!hasTraps && 'ระเบิดกับโล่จะขึ้นให้ปรับตอนเล่นห้อง 2.2 '}
            {!climbers && 'หัวใจกับขั้นบันไดจะขึ้นตอนเล่นห้อง 4'}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
};
