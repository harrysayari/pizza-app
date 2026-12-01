import { requireOptionalNativeModule } from 'expo';

// Spec 008 T031: the native side, or null where it is not built (tests, or a build without it).
// Its methods arrive with US1 and US2; until then the app's wrapper (src/platform/alarm.ts)
// treats each missing one as unavailable.
export default requireOptionalNativeModule<Record<string, unknown>>('DoughAlarm');
