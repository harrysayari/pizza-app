// Spec 008 FR-001/FR-002 (spec 001 FR-013, spec 003 FR-008): the too-soon banner with the earliest
// ready time and a one-tap way to use it. Copy word for word from the web's src/ui/slots/too-soon.ts.
import type { Plan } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import { dayTime, earliest } from '../store/actions/plan';
import { Banner } from './banner';

export function TooSoon({ plan, now, onUse }: { plan: Plan | null; now: Instant; onUse: () => void }) {
  if (plan === null || plan.status !== 'tooSoon') return null;
  const label = dayTime(earliest(now).bakeAt);
  return (
    <Banner
      title={`Not enough time for ${dayTime(plan.bakeAt)}`}
      body={`This dough needs about 22 hours. The earliest it can be ready is ${label}.`}
      action={{ label: `Use ${label}`, onPress: onUse }}
    />
  );
}
