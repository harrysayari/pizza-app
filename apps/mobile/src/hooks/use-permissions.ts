// Spec 008 T068 (FR-027): the phone's permissions, read when a step screen opens (`key` changes) and
// again each time the app comes back to the front (after a Turn on button opened a setting).
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { DoughAlarm, Permissions } from '../../modules/dough-alarm';

/** Until the first read: as if all were allowed, so no message flashes up. */
const ASSUMED: Permissions = { notifications: 'granted', exactAlarms: true, fullScreen: true };

export function usePermissions(alarm: DoughAlarm, key: unknown): [Permissions, (p: Permissions) => void] {
  const [permissions, setPermissions] = useState<Permissions>(ASSUMED);
  const read = useCallback(() => alarm.getPermissions(), [alarm]);

  useEffect(() => {
    let live = true;
    void read().then((p) => live && setPermissions(p));
    return () => {
      live = false;
    };
  }, [read, key]);

  useEffect(() => {
    let live = true;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void read().then((p) => live && setPermissions(p));
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [read]);

  return [permissions, setPermissions];
}
