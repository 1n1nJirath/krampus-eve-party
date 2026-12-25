import { useMemo } from 'react';
import type { RoundConfig, Team, TeamId } from '../types/game';
import { getStairsFrames, getStairsShowKey, type StairsFrame } from '../logic/stairsShow';
import { useBeats } from './useBeats';
import { useMsIntoShow } from './useMsIntoShow';

/** What the stairs show right now after an answer, or null when no answer is being shown. */
export function useStairsShow(
  round: RoundConfig,
  teams: Record<TeamId, Team>
): { frame: StairsFrame; index: number; isRunning: boolean } | null {
  const key = getStairsShowKey(round);
  // A show plays what it started with, so a later correction by the GM doesn't jumble it
  const frames = useMemo(() => (key === null ? [] : getStairsFrames(round, teams)), [key]);
  const passed = useBeats(
    frames.length > 0 ? key : null,
    frames.slice(1).map((f) => f.at),
    useMsIntoShow(round, key)
  );
  if (frames.length === 0) return null;
  const index = Math.min(passed, frames.length - 1);
  return { frame: frames[index], index, isRunning: index < frames.length - 1 };
}
