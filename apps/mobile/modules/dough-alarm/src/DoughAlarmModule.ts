import { NativeModule, requireNativeModule } from 'expo';

// Spec 008 T011: empty until T031 defines contracts/alarm-module.md here.
declare class DoughAlarmModule extends NativeModule<Record<string, never>> {}

export default requireNativeModule<DoughAlarmModule>('DoughAlarm');
