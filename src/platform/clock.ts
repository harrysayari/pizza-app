// The real clock. Instant and localDateOf live in the recipe engine (src/domain/time.ts) and are
// re-exported here so callers outside the domain keep one import.
import type { Instant } from '../domain/time';

export { localDateOf, type Instant } from '../domain/time';

export interface Clock {
  now(): Instant;
}

export const systemClock: Clock = { now: () => Date.now() };
