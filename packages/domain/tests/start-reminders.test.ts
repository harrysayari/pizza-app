import { describe, expect, it } from 'vitest';
import { startReminderTimes } from '../src/alarm-timing';

// Spec 008 Story 6: two reminders, 30 minutes before the come-back time and at it.
describe('startReminderTimes', () => {
  it('is 30 minutes before the come-back time, then the come-back time', () => {
    const comeBackAt = new Date(2026, 10, 20, 13, 37).getTime();
    expect(startReminderTimes(comeBackAt)).toEqual([comeBackAt - 30 * 60_000, comeBackAt]);
  });
});
