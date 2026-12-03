# Device results (T083, SC-002)

The checklist in `quickstart.md` ("Device checklist"). Each item must pass on a Pixel and a Samsung
phone with a release build; this file records every run.

## 2026-12-03: emulator rehearsal (not the real-phone run)

Emulator `Medium_Phone_API_36.1` (sdk_gphone64_arm64, Android 16), release build of `main` plus the
fix below. Driven by `apps/mobile/e2e/device-checklist.sh`, which runs one whole bake, moves the clock
to 5 s before each rest's end and measures when the alarm screen shows and whether the alarm sound
plays. Aeroplane mode on for the whole run.

| Item | Result |
|---|---|
| 1. 7 rest alarms of one bake, app swiped away, locked | Pass: every alarm screen 0 to 1 s after the rest's end, alarm sound playing |
| 2. Restart during the fridge rest | Pass: set again for the same time about 30 s after boot, rang 1 s after the end without opening the app |
| 3. Do Not Disturb (priority) and silent | Pass: rest 1 with DND priority, rest 2 with the ringer silent, both rang with sound. Not compared side by side with a clock-app alarm |
| 4. Samsung Optimised battery and Sleeping apps | Emulator stand-in only: app in the `restricted` standby bucket with background running denied; rang 1 s after the end. The Samsung setting itself is still to check |
| 5. Largest font and display size | Pass after a fix: font scale 2.0, density 560. Every screen, the alarm screen and the notifications show all their words; "More" on How many pizzas? broke as "Mo / re" and now spans two columns |
| 6. TalkBack by touch | Not run (needs a person). The Jest audit in `tests/a11y.test.tsx` covers names and announcements |
| 7. Aeroplane mode, no requests | Pass: the whole run in aeroplane mode; the installed build has no INTERNET permission, so it cannot make a request |
| 8. App updated during a rest | Pass: `adb install -r` during rest 5; set again for the same time, rang 0 s after the end |

Found and fixed on the way (both in this branch):

- **Alarm silenced by the app's own ringer.** With the app left in the background (Home and lock, not
  swiped away), the step screen's ticker could reach the rest's end before the alarm did and ask to
  ring in the app. Android muted that ring as background playback, and starting it had already
  quietened the phone's alarm: no sound, no alarm screen. `InAppRinger.start` now does nothing unless
  the app is on screen (foreground, screen on, unlocked), as FR-025 says. Robolectric tests in
  `RingCycleTest` and `WorkTimerTest` fail without the fix.
- **"Mo / re"** at the largest text size (FR-040): fixed as above, with `tests/tile-grid.test.tsx`.

Still needed for T083: the same run on a real Pixel and a real Samsung (the script takes a serial:
`apps/mobile/e2e/device-checklist.sh <serial>`), items 3 and 4 as written, and item 6 by hand.

## 2026-12-03: Samsung SM-S947B, Android 17 (real phone, PIN lock)

Release build of this branch (with both fixes above), same script, the owner unlocking when asked.

| Item | Result |
|---|---|
| 1. 7 rest alarms of one bake | Alarm screen 0 to 4 s after every rest's end. Sound on 5 of 7: the two silent ones are item 3 below |
| 2. Restart during the fridge rest | Pass: set again before anyone unlocked the phone, for the same time; rang 4 s after the end without opening the app |
| 3. Do Not Disturb and silent | DND priority: pass (rest 1, sound). Silent: no sound, accepted by the owner (below). The alarm screen shows but no sound plays (rest 2, and rest 4, which ran still silent because Samsung had kept silent mode and DND on). Samsung's Clock app alarms normally ring in silent mode (not compared side by side in this run), so this does not meet item 3 |
| 4. Sleeping apps | Pass (repeated the same evening): with the app added to Samsung's Sleeping apps by the owner, a rest alarm screen showed 1 s after the end, with sound. adb cannot read Samsung's list, so this relies on the owner having added it |
| 5. Largest font and display size | Pass: font scale 2.0 and density 608 (physical 450). Wizard, meal card, schedule, permissions explanation, step, rest and alarm screen all show every word; "More" fits whole (fix above) |
| 6. TalkBack by touch | Pass: Google TalkBack on; the owner made a plan and did three steps by touch and reported every control named and each new step announced |
| 7. Aeroplane mode, no requests | Pass: the whole run in aeroplane mode; no INTERNET permission |
| 8. App updated during a rest | Pass: set again for the same time; rang 0 s after the end, with sound |

**Owner's decision, 2026-12-03: the alarm respects silent mode.** In silent mode the alarm screen still
shows on time, without sound; no foreground service is added. Item 3 passes on that basis. The
finding, for the record: the alarm sound is the `rest-alarm` notification
channel's sound. The emulator's Android plays alarm-usage notification sounds in silent mode; Samsung
does not, while its Clock app's alarms normally still ring. The usual remedy is for the module to play the alarm
itself (a short foreground service playing the alarm ringtone on the alarm stream, as clock apps
do), which adds foreground-service permissions to the release manifest and a foreground-service
declaration in the Play Console.
