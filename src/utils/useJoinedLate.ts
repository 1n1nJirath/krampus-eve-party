import { useRef } from 'react';
import { getShowKey } from '../logic/showStart';
import type { RoundConfig } from '../types/game';
import { useMsIntoShow } from './useMsIntoShow';

/**
 * True on a page that was opened, or came back, in the middle of a show. It never saw what the gangs
 * had before, and what it has now would tell the result.
 */
export function useJoinedLate(round: RoundConfig): boolean {
  const key = getShowKey(round);
  const ms = useMsIntoShow(round, key);
  const seen = useRef<{ key: string | null; isLate: boolean } | null>(null);
  if (seen.current?.key !== key) {
    seen.current = { key, isLate: key !== null && (seen.current === null || (ms ?? 0) > 0) };
  }
  return seen.current!.isLate;
}
