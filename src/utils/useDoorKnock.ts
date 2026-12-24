import { useEffect, useRef, useState } from 'react';
import type { RoundConfig } from '../types/game';
import { isPollMineWaitMode } from '../logic/pollMine';

/** Game 1, in ms after a pick. `door-knock.mp3` has the same knocks and creak in it. */
export const DOOR_KNOCKS_MS = [550, 1500, 2450];
export const DOOR_CREAK_MS = 2980;
/** What is behind the door shows. */
export const DOOR_REVEAL_MS = 4120;

/** Changes every time a door has to be knocked on before its result may show. */
export function getDoorKnockKey(round: RoundConfig): string | null {
  if (round.gameStage !== 'POLL_MINE') return null;
  if (round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' && round.pollMineLastTurnOutcome) {
    return String(round.pollMineLastTurnOutcome.timestamp);
  }
  // Wait mode opens every door at once, after the last pick
  if (round.pollMineTurnPhase === 'QUESTION_REVEAL' && isPollMineWaitMode(round)) {
    return `all-${round.eightDoorsSubRound}`;
  }
  return null;
}

/** True from the pick until the door opens. A page opened after the pick doesn't wait. */
export function useDoorKnock(round: RoundConfig): boolean {
  const key = getDoorKnockKey(round);
  const [knock, setKnock] = useState({ key, isKnocking: false });
  // Set while rendering, so the result is never on the screen for even one frame
  if (key !== knock.key) setKnock({ key, isKnocking: key !== null });

  useEffect(() => {
    if (!knock.isKnocking) return;
    const timer = window.setTimeout(
      () => setKnock((now) => ({ ...now, isKnocking: false })),
      DOOR_REVEAL_MS
    );
    return () => window.clearTimeout(timer);
  }, [knock]);

  return key !== knock.key ? key !== null : knock.isKnocking;
}

/** The value from before `isHeld`, for as long as it lasts. */
export function useHeldValue<T>(value: T, isHeld: boolean): T {
  const last = useRef(value);
  if (!isHeld) last.current = value;
  return isHeld ? last.current : value;
}
