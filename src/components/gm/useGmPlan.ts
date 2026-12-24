import { useSyncExternalStore } from 'react';
import { getGmPlan, GmPlan, setGmPlan, subscribeGmPlan } from '../../logic/gmPlan';

export function useGmPlan(): [GmPlan, (next: GmPlan) => void] {
  return [useSyncExternalStore(subscribeGmPlan, getGmPlan, getGmPlan), setGmPlan];
}
