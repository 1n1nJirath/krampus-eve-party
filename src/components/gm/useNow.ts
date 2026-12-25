import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';

/** The game's shared clock, refreshed every `everyMs` while `isOn`. */
export function useNow(isOn: boolean, everyMs = 200): number {
  const { getAuthoritativeNow } = useGame();
  const [now, setNow] = useState(getAuthoritativeNow);
  useEffect(() => {
    setNow(getAuthoritativeNow());
    if (!isOn) return;
    const id = window.setInterval(() => setNow(getAuthoritativeNow()), everyMs);
    return () => window.clearInterval(id);
  }, [isOn, everyMs, getAuthoritativeNow]);
  return now;
}
