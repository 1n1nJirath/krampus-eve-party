import React, { useEffect, useRef, useState } from 'react';
import type { KrampusGameState, OpeningMoney, OpeningMoneyStep, TeamId } from '../types/game';
import { getElfLeftover, getGmOpeningChange } from '../logic/elfAuction';
import { START_COINS } from '../logic/money';
import { getOpeningLines, OpeningLine } from '../logic/openingMoney';
import { useBeats } from '../utils/useBeats';

/** START: the auction's leftover, then the starting money. LONE: the names, then the money. */
const BEATS_MS: Partial<Record<OpeningMoneyStep, number[]>> = {
  START: [1100, 3600],
  BRIGHT_PAID: [900],
  BARE_PAID: [900],
  LONE: [3600, 7600],
};

/** Runs in the parent, which is already on the screen when the page opens. */
export function useOpeningBeats(opening?: OpeningMoney): number {
  const step = opening?.step ?? null;
  return useBeats(step, (step && BEATS_MS[step]) || []);
}

const ROLL_MS = 900;

/** A number that rolls to its new value instead of jumping there. */
export function useRolling(target: number): number {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  useEffect(() => {
    const from = shownRef.current;
    if (from === target) return;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function roll(now) {
      const t = Math.min(1, Math.max(0, (now - startedAt) / ROLL_MS));
      shownRef.current = t < 1 ? Math.round((from + (target - from) * (1 - (1 - t) ** 3)) / 10) * 10 : target;
      setShown(shownRef.current);
      if (t < 1) frame = requestAnimationFrame(roll);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

export const sayDelta = (delta: number) =>
  `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta).toLocaleString()} ฿`;

export interface BillLine {
  id: string;
  label: string;
  delta: number;
}

function toBillLine(line: OpeningLine, names: string[]): BillLine {
  const who = line.count ? `${line.count} คน` : 'ไม่มีเลย';
  const label =
    line.id === 'BRIGHT'
      ? `แดงเขียว ${who}`
      : line.id === 'BARE'
        ? `หัวโล่ง ${who}`
        : names.join(' ') || 'ไม่มีใครมาคนเดียว';
  return { id: line.id, label, delta: line.delta };
}

/** A gang's bill after `passed` beats, so the big screen and the phones write each line together. */
export function getBillLines(
  state: KrampusGameState,
  opening: OpeningMoney,
  tid: TeamId,
  passed: number
): BillLine[] {
  const { step } = opening;
  const byHand = getGmOpeningChange(state, tid);
  const lines: BillLine[] = [
    { id: 'LEFT', label: 'เหลือจากประมูล', delta: getElfLeftover(state, tid) },
    ...(byHand ? [{ id: 'GM', label: 'ข้าปรับให้', delta: byHand }] : []),
    { id: 'BASE', label: 'เงินเริ่มต้น', delta: START_COINS },
    ...getOpeningLines(state.elfAuction, tid).map((line) => toBillLine(line, opening.lone[tid] ?? [])),
  ];
  if (step === 'START') {
    const isBaseIn = passed >= 2;
    return passed ? lines.filter((line) => isBaseIn || line.id !== 'BASE') : [];
  }
  return (BEATS_MS[step]?.length ?? 0) > passed ? lines.slice(0, -1) : lines;
}

export const sumBill = (lines: BillLine[]) => lines.reduce((sum, line) => sum + line.delta, 0);

const Total: React.FC<{ value: number }> = ({ value }) => <>{useRolling(value).toLocaleString()} ฿</>;

/** Phone: the gang's own bill, or every gang's sum on a phone that hasn't signed in yet. */
export const OpeningPhoneBill: React.FC<{
  state: KrampusGameState;
  opening: OpeningMoney;
  tid: TeamId | null;
  tids: TeamId[];
  passed: number;
}> = ({ state, opening, tid, tids, passed }) => {
  const row = 'flex items-baseline justify-between gap-3 py-2 text-left text-sm font-bold';
  if (!tid) {
    return (
      <ul className="kp-inset px-4 py-1">
        {tids.map((id) => (
          <li key={id} className={row}>
            <span className="kp-ink">แก๊ง {state.teams[id].number}</span>
            <strong className="kp-num text-lg">
              <Total value={sumBill(getBillLines(state, opening, id, passed))} />
            </strong>
          </li>
        ))}
      </ul>
    );
  }
  const lines = getBillLines(state, opening, tid, passed);
  return (
    <div>
      <p className="text-sm font-bold kp-dim">แก๊ง {state.teams[tid].number} มีเงิน</p>
      <p className="kp-num font-black text-4xl py-1" aria-live="polite">
        <Total value={sumBill(lines)} />
      </p>
      <ul className="kp-inset px-4 py-1 mt-2">
        {lines.map((line) => (
          <li key={line.id} className={row}>
            <span className="kp-ink">{line.label}</span>
            <span className={`shrink-0 ${line.delta < 0 ? 'kp-no' : line.delta ? 'kp-good' : 'kp-dim'}`}>
              {sayDelta(line.delta)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
