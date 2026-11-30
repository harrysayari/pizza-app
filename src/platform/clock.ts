// The real clock. Instant and localDateOf live in the recipe engine (packages/domain/src/time.ts) and are
// re-exported here so callers outside the domain keep one import.
import type { Instant } from '@pizza/domain/time';

export { localDateOf, type Instant } from '@pizza/domain/time';

export interface Clock {
  now(): Instant;
}

export const systemClock: Clock = { now: () => Date.now() };
