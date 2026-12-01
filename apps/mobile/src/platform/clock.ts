// Spec 008 T030: the one place the app reads the real time. Everything else is given `now`.
import type { Instant } from '@pizza/domain/time';

export interface Clock {
  now(): Instant;
}

export const systemClock: Clock = { now: () => Date.now() };

/** A clock that only moves when told to, for tests. */
export function fakeClock(start: Instant): Clock & { advance(ms: number): void; set(at: Instant): void } {
  let t = start;
  return {
    now: () => t,
    advance(ms) {
      t += ms;
    },
    set(at) {
      t = at;
    },
  };
}
