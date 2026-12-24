import React, { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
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

function moveId(order: string[], from: number, to: number): string[] {
  const out = [...order];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

/** Distance from the top or bottom of the screen where dragging starts to scroll the page */
const EDGE_SCROLL_ZONE_PX = 130;
const EDGE_SCROLL_STEP_PX = 9;

function findScrollParent(el: HTMLElement): Element {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return document.scrollingElement || document.documentElement;
}

interface DragState {
  from: number;
  to: number;
  /** How far the row has been dragged, and how far the rows it passes move aside */
  offsetY: number;
  rowStep: number;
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

  const listRef = useRef<HTMLOListElement>(null);
  const pointerRef = useRef<{ id: number; y: number; grabY: number } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const canEdit = timerStage === 'RUNNING' && !isPending && !hasSubmitted;
  const isDragging = drag !== null;

  // A drag in progress is dropped when the clock stops
  useEffect(() => {
    if (canEdit) return;
    pointerRef.current = null;
    setDrag(null);
  }, [canEdit]);

  // Rows keep their place in the page until the finger lifts, so the row under it is never re-created
  const updateDrag = () => {
    const list = listRef.current;
    const pointer = pointerRef.current;
    if (!list || !pointer) return;
    const offsetY = pointer.y - list.getBoundingClientRect().top - pointer.grabY;
    setDrag((prev) => {
      if (!prev) return prev;
      const rows = Array.from(list.children) as HTMLElement[];
      const dragged = rows[prev.from];
      if (!dragged) return null;
      const top = dragged.offsetTop + offsetY;
      const bottom = top + dragged.offsetHeight;
      let to = prev.from;
      rows.forEach((row, i) => {
        const middle = row.offsetTop + row.offsetHeight / 2;
        if (i < prev.from && top < middle) to = Math.min(to, i);
        if (i > prev.from && bottom > middle) to = Math.max(to, i);
      });
      return { ...prev, to, offsetY };
    });
  };

  // Scrolls while the finger is held near the top or bottom edge
  useEffect(() => {
    if (!isDragging || !listRef.current) return;
    const scroller = findScrollParent(listRef.current);
    let frame = requestAnimationFrame(function tick() {
      const y = pointerRef.current?.y;
      if (y !== undefined) {
        const step =
          y < EDGE_SCROLL_ZONE_PX
            ? -EDGE_SCROLL_STEP_PX
            : y > window.innerHeight - EDGE_SCROLL_ZONE_PX
            ? EDGE_SCROLL_STEP_PX
            : 0;
        const before = scroller.scrollTop;
        if (step) scroller.scrollTop += step;
        if (scroller.scrollTop !== before) updateDrag();
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [isDragging]);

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

  const itemById = new Map(items.map((it) => [it.id, it]));

  const applyDraft = (next: string[]) => {
    setDraft(next);
    setSelectedId(null);
    setConfirming(false);
  };

  const swap = (a: number, b: number) => {
    const next = [...draft];
    [next[a], next[b]] = [next[b], next[a]];
    applyDraft(next);
  };

  const startDrag = (e: React.PointerEvent<HTMLButtonElement>, index: number) => {
    const list = listRef.current;
    const row = list?.children[index] as HTMLElement | undefined;
    if (!canEdit || pointerRef.current || !list || !row || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current = {
      id: e.pointerId,
      y: e.clientY,
      grabY: e.clientY - list.getBoundingClientRect().top,
    };
    const neighbour = (list.children[index + 1] || list.children[index - 1]) as HTMLElement;
    const gap =
      Math.abs(neighbour.offsetTop - row.offsetTop) -
      (index + 1 < draft.length ? row.offsetHeight : neighbour.offsetHeight);
    setDrag({ from: index, to: index, offsetY: 0, rowStep: row.offsetHeight + gap });
  };

  const moveDrag = (e: React.PointerEvent) => {
    if (pointerRef.current?.id !== e.pointerId) return;
    pointerRef.current.y = e.clientY;
    updateDrag();
  };

  const endDrag = (e: React.PointerEvent, isDrop: boolean) => {
    if (pointerRef.current?.id !== e.pointerId) return;
    pointerRef.current = null;
    if (isDrop && drag && drag.to !== drag.from) applyDraft(moveId(draft, drag.from, drag.to));
    setDrag(null);
  };

  const moveByKey = (e: React.KeyboardEvent, index: number) => {
    const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : -1;
    if (!canEdit || to < 0 || to >= draft.length) return;
    e.preventDefault();
    applyDraft(moveId(draft, index, to));
  };

  /** The slot number each row would have if the finger lifted now */
  const getShownPosition = (index: number): number => {
    if (!drag) return index + 1;
    if (index === drag.from) return drag.to + 1;
    return index + 1 + Math.sign(getRowOffset(index));
  };

  /** Rows between the start and the target slot step aside for the dragged one */
  const getRowOffset = (index: number): number => {
    if (!drag) return 0;
    if (index === drag.from) return drag.offsetY;
    if (index > drag.from && index <= drag.to) return -drag.rowStep;
    if (index < drag.from && index >= drag.to) return drag.rowStep;
    return 0;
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
          : 'จับแถบด้านขวาแล้วลากขึ้นลงได้เลย หรือแตะ 2 ช่องให้สลับที่กัน'}
      </div>
      <ol ref={listRef} className="relative space-y-1.5">
        {draft.map((itemId, idx) => {
          const isSelected = selectedId === itemId;
          const item = itemById.get(itemId);
          const isDragged = drag?.from === idx;
          const rowOffset = getRowOffset(idx);
          const isWildcard = Boolean(item && isToyFactoryWildcard(item));
          return (
            <li
              key={itemId}
              style={rowOffset ? { transform: `translateY(${rowOffset}px)` } : undefined}
              className={`flex items-stretch rounded-xl border pl-2.5 ${
                isDragged
                  ? 'relative z-10 shadow-[0_10px_24px_rgba(0,0,0,0.7)]'
                  : isDragging
                  ? 'transition-transform duration-150'
                  : ''
              } ${
                isDragged
                  ? 'bg-[#5A3A12] border-amber-300'
                  : isSelected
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
                  {getShownPosition(idx)}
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
                aria-label={`ลากช่อง ${idx + 1}`}
                disabled={!canEdit}
                onPointerDown={(e) => startDrag(e, idx)}
                onPointerMove={moveDrag}
                onPointerUp={(e) => endDrag(e, true)}
                onPointerCancel={(e) => endDrag(e, false)}
                onKeyDown={(e) => moveByKey(e, idx)}
                onContextMenu={(e) => e.preventDefault()}
                className="w-16 shrink-0 flex items-center justify-center rounded-r-xl border-l border-white/10 text-[#F6C76A] disabled:opacity-25 touch-none select-none cursor-grab"
              >
                <GripVertical className="w-6 h-6" />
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
