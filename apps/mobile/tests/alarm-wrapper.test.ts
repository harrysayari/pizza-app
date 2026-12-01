import { alarm } from '../src/platform/alarm';
import * as mock from './__mocks__/alarm';

// Spec 008 T031: without the native methods (as in Jest), the wrapper degrades quietly; the mock
// records calls for later tests.
describe('platform/alarm without the native module', () => {
  it('reports no permissions and an empty journal, and sets nothing', async () => {
    await expect(alarm.getPermissions()).resolves.toEqual({ notifications: 'not-asked', exactAlarms: false, fullScreen: false });
    await expect(alarm.readJournal(0)).resolves.toEqual([]);
    await expect(alarm.cancelAll()).resolves.toBeUndefined();
    expect(() => alarm.addJournalListener(() => undefined).remove()).not.toThrow();
  });
});

describe('the alarm mock', () => {
  beforeEach(() => mock.reset());

  it('records calls and replays the journal', async () => {
    const seen: unknown[] = [];
    mock.alarm.addJournalListener((e) => seen.push(e));
    await mock.alarm.cancelAll();
    mock.emitJournal({ seq: 1, type: 'done', stepId: 'poolish-rest-open', at: 5 });
    expect(mock.calls.map((c) => c.method)).toEqual(['addJournalListener', 'cancelAll']);
    expect(seen).toHaveLength(1);
    await expect(mock.alarm.readJournal(0)).resolves.toHaveLength(1);
  });
});
