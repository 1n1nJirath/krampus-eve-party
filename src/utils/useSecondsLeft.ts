import { useEffect, useState } from 'react';
import { computeSecondsLeft } from '../logic/syncLogic';

/** Seconds until a moment on the Host's clock, and 0 once it has passed or when there is none. */
export function useSecondsLeft(
  endsAt: number | null | undefined,
  getAuthoritativeNow: () => number
): number {
  const read = () => (endsAt ? computeSecondsLeft(endsAt, getAuthoritativeNow()) : 0);
  const [, setSeconds] = useState(read);
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => {
      setSeconds(read());
      if (read() <= 0) clearInterval(id);
    }, 200);
    return () => clearInterval(id);
  }, [endsAt, getAuthoritativeNow]);
  return read();
}
