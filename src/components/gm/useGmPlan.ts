import { useSyncExternalStore } from 'react';
import { getGmPlan, GmPlan, setGmPlan, subscribeGmPlan } from '../../logic/gmPlan';
import type { ChronoSpinSpeed } from '../../types/game';

/** How long the 2.2 wheel turns. */
export const SPIN_SPEEDS: ReadonlyArray<readonly [ChronoSpinSpeed, string]> = [
  ['fast', 'เร็ว'],
  ['normal', 'ปกติ'],
  ['suspense', 'ช้า ให้ลุ้น'],
];

export function useGmPlan(): [GmPlan, (next: GmPlan) => void] {
  return [useSyncExternalStore(subscribeGmPlan, getGmPlan, getGmPlan), setGmPlan];
}
