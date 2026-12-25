import { useEffect, useRef, useState } from 'react';

const countPassed = (beatsMs: number[], ms: number) => beatsMs.filter((beat) => beat <= ms).length;

/**
 * Plays a show that starts whenever `key` changes: returns how many of the beats (ms from the start)
 * have passed. Without a show, or on a page opened after it began, every beat has passed (Infinity),
 * unless `msIntoShow` tells how long ago the show began: then the page joins it there.
 */
export function useBeats(
  key: string | null,
  beatsMs: number[],
  msIntoShow: number | null = null
): number {
  const begin = (isOpening: boolean) => {
    if (key === null || (isOpening && msIntoShow === null)) return { key, passed: Infinity, from: 0 };
    const from = msIntoShow ?? 0;
    const passed = countPassed(beatsMs, from);
    // A show that is over has nothing left to play
    return { key, passed: from > 0 && passed === beatsMs.length ? Infinity : passed, from };
  };
  const [show, setShow] = useState(() => begin(true));
  const beatsRef = useRef(beatsMs);
  // Set while rendering, so what comes later is never on the screen for even one frame
  const current = key === show.key ? show : begin(false);
  if (current !== show) setShow(current);

  useEffect(() => {
    beatsRef.current = beatsMs;
  });

  const playingKey = show.passed === Infinity ? null : show.key;
  useEffect(() => {
    if (playingKey === null) return;
    const timers = beatsRef.current.flatMap((ms, i) =>
      ms <= show.from && i < show.passed
        ? []
        : [
            window.setTimeout(
              () => setShow((now) => (now.key === playingKey ? { ...now, passed: i + 1 } : now)),
              ms - show.from
            ),
          ]
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [playingKey]);

  return current.passed;
}
