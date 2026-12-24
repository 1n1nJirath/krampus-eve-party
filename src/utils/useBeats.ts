import { useEffect, useRef, useState } from 'react';

/**
 * Plays a show that starts whenever `key` changes: returns how many of the beats (ms from the start)
 * have passed. Without a show, or on a page opened after it began, every beat has passed (Infinity).
 */
export function useBeats(key: string | null, beatsMs: number[]): number {
  const [show, setShow] = useState({ key, passed: Infinity });
  const beatsRef = useRef(beatsMs);
  const startPassed = key === null ? Infinity : 0;
  // Set while rendering, so what comes later is never on the screen for even one frame
  if (key !== show.key) setShow({ key, passed: startPassed });

  useEffect(() => {
    beatsRef.current = beatsMs;
  });

  const playingKey = show.passed === Infinity ? null : show.key;
  useEffect(() => {
    if (playingKey === null) return;
    const timers = beatsRef.current.map((ms, i) =>
      window.setTimeout(
        () => setShow((now) => (now.key === playingKey ? { ...now, passed: i + 1 } : now)),
        ms
      )
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [playingKey]);

  return key !== show.key ? startPassed : show.passed;
}
