import { useEffect, useRef } from 'react';
import type { KrampusGameState, TeamId } from '../types/game';
import { getPhoneCue } from '../logic/phoneCueLogic';
import { playPhoneCue, unlockPhoneSound } from './phoneCues';

/**
 * Buzzes and sounds for what happens to the gang that holds this phone. `isHeld`: the big screen is
 * still telling the story, so nothing here may give it away.
 */
export function usePhoneCues(state: KrampusGameState, teamId: TeamId | null, isHeld: boolean) {
  const seenRef = useRef({ teamId, state });

  useEffect(() => {
    if (isHeld) return;
    const seen = seenRef.current;
    seenRef.current = { teamId, state };
    // Choosing another gang is not something that happened to it
    if (!teamId || seen.teamId !== teamId || seen.state === state) return;
    const cue = getPhoneCue(seen.state, state, teamId);
    if (cue) playPhoneCue(cue);
  }, [state, teamId, isHeld]);

  useEffect(() => {
    window.addEventListener('pointerdown', unlockPhoneSound);
    return () => window.removeEventListener('pointerdown', unlockPhoneSound);
  }, []);
}
