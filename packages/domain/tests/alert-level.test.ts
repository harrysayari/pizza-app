import { describe, expect, it } from 'vitest';
import { alertLevel } from '../src/alarm-timing';

// Spec 008 data-model.md §1.5, research R6: the full-screen permission never lowers the level.
describe('alertLevel', () => {
  it('is "full" with notifications and exact alarms, whatever full screen is', () => {
    expect(alertLevel({ notifications: 'granted', exactAlarms: true, fullScreen: true })).toBe('full');
    expect(alertLevel({ notifications: 'granted', exactAlarms: true, fullScreen: false })).toBe('full');
  });

  it('is "alerts" with notifications only', () => {
    expect(alertLevel({ notifications: 'granted', exactAlarms: false, fullScreen: true })).toBe('alerts');
  });

  it('is "none" without notifications', () => {
    expect(alertLevel({ notifications: 'denied', exactAlarms: true, fullScreen: true })).toBe('none');
    expect(alertLevel({ notifications: 'not-asked', exactAlarms: true, fullScreen: true })).toBe('none');
  });
});
