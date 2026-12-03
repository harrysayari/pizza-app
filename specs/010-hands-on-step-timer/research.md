# Research: Optional Timer for Hands-On Steps

Decisions made while planning and building spec 010, without questions to the owner (the
owner's two answers are in spec.md Clarifications). Each one says what was chosen, why, and what
else was considered.

## R1. Where the timer's length and words live

- **Decision**: a hands-on step's alarm words are recipe data, an optional `timer` block on
  `RecipeStep` with `endText` (the alarm's first line, "Mixing time is up.") and `doneText` (its
  second, "Tap Done when the dough has come together."). The timer's length is not stored: it is
  the step's planned `minutes` (FR-003; for the poolish, already the top of each range the
  instruction names). The engine module `work-timer.ts` decides that a step offers a timer when
  it is hands-on (`kind: 'active'`) and its `minutes` is 2 or more (`WORK_TIMER_MIN_MINUTES`).
  `checkRecipe` requires `timer` words on every step that offers a timer and refuses them
  anywhere else (on a rest, or a hands-on step under 2 minutes), so the data and the rule cannot
  disagree.
- **Rationale**: constitution XI and FR-006/FR-011. Storing a separate `timerMinutes` would let
  the timer and the schedule drift apart, which the owner ruled out ("the timer matches the
  schedule").
- **Alternatives**: a `timerMinutes` field per step (rejected: duplicates `minutes`); a timer on
  every hands-on step with words built from the title (rejected: FR-006 asks for words written to
  the alarm-copy rules, and titles in an alarm read badly: "Add the salt water slowly is over").

## R2. A second alarm in the module, not a generalised rest alarm

- **Decision**: a separate **work timer** in new Kotlin files: `WorkTimer.kt` (its record in
  `SharedPreferences` key `work_timer`, scheduling, ring cycle, restore, the broadcast receiver
  and the Expo record type) and `WorkAlarmActivity.kt` (the alarm screen). It reuses `Phase`,
  `Channels`, `AlarmWords`, `DoughClock`, `InAppRinger`, the ring times of `RingCycle`
  (`RING_MS`, `REPEAT_AT_MS`, `MISSED_AT_MS`) and the layout `activity_alarm.xml`. PendingIntent
  request codes are 3000 to 3099; notification ids 3001 (alarm and missed notice) and 3002
  (countdown). Edits to existing files are one line each where possible: `DoughAlarmModule`
  (two functions), `BootReceiver` (restore), `AlarmScheduler.cancelAll` (cancel),
  `InAppRinger.start` (quiet the work alarm's notification), the manifest (two entries).
- **Rationale**: FR-013 (rests unchanged) and the parallel spec 011, which edits the same module.
  At most one rest alarm and at most one work timer exist, and in practice never both, since a
  work timer belongs to a hands-on step and a rest alarm to a rest; keeping them apart means
  neither can cancel the other by accident.
- **Alternatives**: generalising `ScheduledRest`/`RingCycle` to two slots (rejected: rewrites
  device-validated code and conflicts with 011); scheduling the hands-on timer through
  `scheduleRest` with `nextIsRest: false` (rejected: it would journal `rang`/`missed` for a
  hands-on step into the rest journal the app replays, show the rest's "Open" deep-link
  semantics, and be cancelled by any rest scheduling).

## R3. The work timer does not write the journal

- **Decision**: the work timer never appends to the journal. The app knows everything it needs
  from the saved `endAt`: it is over when `now >= endAt`, and missed once `now >= endAt + 9 min`
  (the engine's `ringTimes`). Stop on the alarm clears the module's record only; the app still
  shows "Mixing time is up." with the step current, which is what Story 1 scenario 4 asks.
- **Rationale**: "does not touch the rest journal's 'done'" (lead's guidance); `applyEntry`
  ignores unknown entries only by luck of step ids. Fewer moving parts.
- **Alternatives**: journal `work-rang` / `work-stopped` (rejected: the app shows the same screen
  either way, so the entries would change nothing visible).

## R4. What the step screen shows in each state

- **Decision**: on a step that offers a timer:
  - **No timer**: a secondary button **Set a timer for 15 minutes** under the instruction, above
    Done. Done stays the primary button and first in the actions (FR-008).
  - **Running**: the sentence "I'll ring you in 15 minutes, at 7:55 pm." (or the spec 008
    alerts/none variants: "I'll send you an alert in …", "Keep the app open: it rings at 7:55
    pm."), the spec 008 `Countdown` digits, the alert-level line when alarms are off (spec 008
    Story 5, FR-027) and **Stop timer**.
  - **Over, ringing in the app**: the alarm words (title in the "over" style, then the body) and
    **Stop timer**, which stops the ringing and clears the timer.
  - **Over and not ringing** (stopped on the alarm, or missed): the alarm words, the title with
    "(12 minutes ago)" once past the ring cycle (as rests, FR-034 of 008), and **Set a timer for
    15 minutes** to set it again (Story 3 scenario 3).
- **Rationale**: mirrors the rest screen the cook already knows; Done is never hidden or moved.
- **Alternatives**: a "Clear" button in the over state (rejected: one more label to learn; Set a
  timer again covers it).

## R5. Ringing while the app is on screen

- **Decision**: as rests (spec 008 FR-025): when the timer ends with the step screen showing, the
  app rings with `ringInApp()` and saves `rangAt`; Stop timer and Done call `stopRing()` before
  `cancelWorkTimer()`. The module's alarm notification stays quiet while the app rings
  (`WorkTimer.ring` checks `InAppRinger.isRinging`, and `InAppRinger.start` silences a work alarm
  notification that rang first).
- **Rationale**: with alerts off ("none" level) the app can only ring on screen, which is what the
  alert-level line promises. One ring at a time.

## R6. Restore and restart

- **Decision**: on app start (after the journal), a saved work timer that is still ahead is set
  again with `scheduleWorkTimer` (a force-stop drops the phone's alarms; setting it again is
  harmless otherwise). One whose ring cycle has passed is marked rung at its end time, so it shows
  as missed and does not ring in the app. After a phone restart or update `BootReceiver` sets a
  waiting work timer again, or posts its missed notice if it ended while the phone was off, as
  for rests (spec 008 R8).
- **Rationale**: FR-005, FR-010, Story 3.

## R7. Countdown notification words

- **Decision**: title the step title ("Mix the dough"), text "Timer for 15 minutes." with the
  system chronometer counting down (all hands-on timers are under 2 hours). Both strings come from
  the engine (`workTimerAlarm`).
- **Rationale**: contracts/alarm-copy.md of spec 008 titles the countdown with the step; there is
  no "next step" to name, so the text says what is counting.

## R8. Which user actions clear the timer

- **Decision**: Done (and the journal-replayed Done never applies to a hands-on step), Stop timer,
  Undo, Back one step (both go through `goTo`), New plan and Clear saved data (`cancelAll`). A
  new step opened by any of these starts with no work timer, so Undo and Back show the step with
  none running (edge cases). Change choices keeps it (`makePlan` keeps `progress`).
- **Rationale**: FR-010 and the edge cases list.

## R9. Alarm words

- **Decision**: drafted for all seven hands-on steps in `contracts/work-timer-copy.md`, marked
  "draft, owner to approve" (as spec 008 T008/T019 did for rests). The pattern is "<What> time is
  up." then "Tap Done when <the sign the step is finished>.", taken from each step's instruction,
  so the cook still judges the dough (spec Assumptions).

## R10. The website (FR-015)

- **Decision**: no web code changes. The web app imports the same poolish recipe object, so the
  `timer` words travel in its bundle unused (as spec 008's rest words do): about 0.12 kB gzipped
  (25.8 kB in all, budget 50 kB). No web screen reads them, `service/src/steps.json` is unchanged
  (`npm run steps`), and the web unit tests and budget check pass unchanged.
- **Alternatives**: keeping the words in an app-only table keyed by step id (rejected: the app must
  not name step ids, FR-011, and the words are recipe data, constitution XI).
