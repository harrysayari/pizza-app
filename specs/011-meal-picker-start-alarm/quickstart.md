# Quickstart: validate the meal picker and the start alarm

Prerequisites as spec 008's quickstart (Node 22, `npm install`, Android Studio's JDK and SDK).

## Automated

```sh
npm run test:domain          # meals, suggested start, the exhaustive SC-002 sweep, golden plans unchanged
npm run mobile:test          # the When question, the card, the start alarm, saved state, parity
npm run mobile:test:native   # StartAlarmTest (Robolectric): schedule, heads-up, ring, Open, Stop, boot
npm run lint && npm test && npm run build   # web unchanged, budget unchanged
E2E_PORT=4520 npm run test:e2e              # web e2e: 300 passed, 38 skipped, as before
```

## On a device (lead, after merging)

Maestro flows in `apps/mobile/e2e/` with `run-device-flows.sh` (it moves the device clock):

1. `us4-plan.yaml`: at Wednesday 9:00 am the When question lists "Tomorrow lunch, 12:30 pm, start
   now", "Tomorrow early dinner…" and "Tomorrow dinner…", then Later. Later shows Friday to Monday
   grouped by day; Fewer days goes back.
2. `us6/1-plan-and-alarm.yaml`: at Sunday 15 Nov 2026 10:00 am pick Later, Friday dinner (the
   last day Later offers; too early; tile "Start Thursday 1:37 pm"); the card says "Start on
   Thursday at 1:37 pm"; Set an alarm; the schedule says "Start alarm set for Thursday at 1:37 pm"
   with Cancel alarm.
3. `us6/2-heads-up.yaml`: clock to Thursday 1:07 pm: "Pizza dough: start in 30 minutes."
4. `us6/3-start-alarm.yaml`: clock to Thursday 1:37 pm with the phone locked: the start alarm rings
   over the lock screen; Open shows Mix the poolish with no too-early question.

Expected device result for SC-003: rings within a minute, every run.
