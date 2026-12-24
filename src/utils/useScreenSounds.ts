import { useEffect, useRef } from 'react';
import type { KrampusGameState } from '../types/game';
import { getScreenSounds } from '../logic/screenSounds';
import { soundFX } from './sound';

/** A soundboard cue older than this was pressed before this screen was opened. */
const CUE_MAX_AGE_MS = 8000;

/** /display: plays the sounds of everything that changes on the screen, and the GM's soundboard. */
export function useScreenSounds(state: KrampusGameState) {
  const prevRef = useRef(state);
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = state;
    if (prev === state) return;
    getScreenSounds(prev, state).forEach(({ name, ...options }) => soundFX.play(name, options));

    const cue = state.soundboardCue;
    if (cue && cue.id !== prev.soundboardCue?.id && Date.now() - cue.timestamp < CUE_MAX_AGE_MS) {
      soundFX.playSoundboard(cue.sfx);
    }
  }, [state]);
}
