import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ToyFactoryItem } from '../types/game';
import { isToyFactoryWildcard, ToyFactoryTimerStage } from '../logic/toyFactoryLogic';
import { SafeActionButton } from './SafeActionButton';

interface Game3SaboteurSortBoardProps {
  items: ToyFactoryItem[];
  timerStage: ToyFactoryTimerStage;
  hasSubmitted: boolean;
  isPending: boolean;
  /** Unique per game round, dataset and team; the draft order is kept under it across reloads */
  storageKey: string;
  onSubmit: (orderedItemIds: string[]) => void;
}

function isPermutationOf(order: unknown, ids: string[]): order is string[] {
  return Array.isArray(order) && order.length === ids.length && ids.every((id) => order.includes(id));
}

/** Items arrive in the correct order, so the result must never equal the input. */
function shuffleIds(ids: string[]): string[] {
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((id, i) => id === ids[i])) out.reverse();
  return out;
}

function loadDraft(storageKey: string, ids: string[]): string[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (isPermutationOf(stored, ids)) return stored;
  } catch {
    // Unreadable draft: start from a fresh shuffle
  }
  return shuffleIds(ids);
}

const Notice: React.FC<{ title: string; detail: string }> = ({ title, detail }) => (
  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border border-slate-700 p-6 text-center gap-2">
    <h3 className="text-lg font-black text-amber-300">{title}</h3>
    <p className="text-sm font-bold text-slate-300 leading-relaxed">{detail}</p>
  </div>
);

/**
 * Game 3 `/play` board for the two saboteur teams: they sort the same 12 items on their phone while
 * the playing team sorts on stage. They see what the holding team sees: a wildcard shows its
 * number and hides its name. Mount with `key={storageKey}` so every round starts fresh.
 */
export const Game3SaboteurSortBoard: React.FC<Game3SaboteurSortBoardProps> = ({
  items,
  timerStage,
  hasSubmitted,
  isPending,
  storageKey,
  onSubmit,
}) => {
  const ids = items.map((it) => it.id);
  const [draft, setDraft] = useState<string[]>(() => loadDraft(storageKey, ids));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  // The Host can edit the dataset mid-round; a draft with other items is no longer usable
  const isDraftValid = isPermutationOf(draft, ids);
  useEffect(() => {
    if (!isDraftValid) setDraft(shuffleIds(ids));
  }, [isDraftValid]);

  useEffect(() => {
    if (!isDraftValid) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // Storage blocked: the draft just does not survive a reload
    }
  }, [draft, isDraftValid, storageKey]);

  if (hasSubmitted) {
    return (
      <Notice
        title="ข้ารับไว้แล้ว~"
        detail="ถูกครบ 12 ช่องไหม เดี๋ยวจบรอบก็รู้ รอดูบนจอใหญ่ล่ะ"
      />
    );
  }
  if (timerStage === 'NOT_STARTED') {
    return (
      <Notice
        title="ใจเย็น ข้ายังไม่จับเวลา~"
        detail="เวลาเดินเมื่อไหร่ แอบเรียงในนี้ได้เลย ถูกครบ 12 ช่อง ข้าให้ 400 ฿"
      />
    );
  }
  if (timerStage === 'EXPIRED') {
    return <Notice title="ช้าไปแล้ว!" detail="พวกเจ้ายังไม่ได้ส่งให้ข้าเลย รอบนี้อดเงินนะ~" />;
  }
  if (!isDraftValid || items.length === 0) return null;

  const canEdit = timerStage === 'RUNNING' && !isPending;
  const itemById = new Map(items.map((it) => [it.id, it]));

  const swap = (a: number, b: number) => {
    if (!canEdit || b < 0 || b >= draft.length) return;
    const next = [...draft];
    [next[a], next[b]] = [next[b], next[a]];
    setDraft(next);
    setSelectedId(null);
    setConfirming(false);
  };

  const handleTap = (index: number) => {
    if (!canEdit) return;
    const selectedIndex = selectedId ? draft.indexOf(selectedId) : -1;
    if (selectedIndex === -1) setSelectedId(draft[index]);
    else if (selectedIndex === index) setSelectedId(null);
    else swap(selectedIndex, index);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="px-1 text-sm font-bold text-amber-200 leading-snug">
        {timerStage === 'PAUSED'
          ? 'ข้าหยุดเวลาไว้ก่อน เดี๋ยวค่อยเรียงต่อ'
          : 'แตะ 2 ช่องให้สลับที่กัน หรือกดลูกศรเลื่อนก็ได้'}
      </div>
      <ol className="space-y-1.5">
        {draft.map((itemId, idx) => {
          const isSelected = selectedId === itemId;
          const item = itemById.get(itemId);
          const isWildcard = Boolean(item && isToyFactoryWildcard(item));
          return (
            <li
              key={itemId}
              className={`flex items-center gap-1 rounded-xl border pl-2.5 pr-1 transition ${
                isSelected
                  ? 'bg-amber-900/60 border-amber-300'
                  : isWildcard
                  ? 'bg-[#3B0764]/70 border-rose-400/70'
                  : 'bg-[#1D1219] border-white/15'
              }`}
            >
              <button
                type="button"
                disabled={!canEdit}
                aria-pressed={isSelected}
                onClick={() => handleTap(idx)}
                className="flex-1 min-w-0 min-h-[44px] py-1.5 flex items-center gap-2.5 text-left touch-manipulation"
              >
                <span className="w-7 shrink-0 text-center font-mono text-sm font-black text-[#F6C76A]">
                  {idx + 1}
                </span>
                <span className="min-w-0 text-sm font-bold text-[#FFF6EA] leading-snug break-words">
                  {isWildcard ? (
                    <>
                      <span className="text-fuchsia-300">🎭 ตัวป่วน ?</span> · {item?.realValue}
                    </>
                  ) : (
                    item?.label
                  )}
                </span>
              </button>
              <button
                type="button"
                aria-label={`เลื่อนช่อง ${idx + 1} ขึ้น`}
                disabled={!canEdit || idx === 0}
                onClick={() => swap(idx, idx - 1)}
                className="w-10 h-11 shrink-0 flex items-center justify-center text-white disabled:opacity-25 touch-manipulation"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label={`เลื่อนช่อง ${idx + 1} ลง`}
                disabled={!canEdit || idx === draft.length - 1}
                onClick={() => swap(idx, idx + 1)}
                className="w-10 h-11 shrink-0 flex items-center justify-center text-white disabled:opacity-25 touch-manipulation"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </li>
          );
        })}
      </ol>
      <SafeActionButton
        type="button"
        disabled={!canEdit}
        loadingText="กำลังส่งให้ข้า..."
        onClick={() => {
          if (confirming) onSubmit(draft);
          setConfirming(!confirming);
        }}
        className={`w-full min-h-[52px] rounded-2xl font-black text-base transition ${
          canEdit
            ? confirming
              ? 'bg-amber-400 text-slate-950'
              : 'bg-emerald-500 text-slate-950'
            : 'bg-slate-800 text-slate-400'
        }`}
      >
        {confirming ? 'แน่ใจนะ? แตะอีกที ส่งแล้วแก้ไม่ได้' : 'ส่งให้ข้าตรวจ'}
      </SafeActionButton>
    </div>
  );
};
