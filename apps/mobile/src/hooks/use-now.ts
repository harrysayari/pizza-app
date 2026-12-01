// The time, re-read from the app's clock every second while a screen needs it ticking.
import { useEffect, useState } from 'react';
import type { Clock } from '../platform/clock';

export function useNow(clock: Clock, everyMs = 1000): number {
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    const id = setInterval(() => setNow(clock.now()), everyMs);
    return () => clearInterval(id);
  }, [clock, everyMs]);
  return now;
}
