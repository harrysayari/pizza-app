# Google Play listing: Pizza Dough Planner (T085)

**Feature**: [spec.md](../spec.md) (Dependencies: Google Play); [research.md](../research.md) R12,
R14; privacy findings in [checklists/privacy.md](../checklists/privacy.md)
**Application id**: `au.com.designandinspire.doughplanner` (final; can never change)
**Status**: text ready for the Play Console. Nothing is uploaded until the owner says so (T086).

Everything below describes the first release as built: one poolish dough, three sizes, alarms set
on the phone, no network, no account. Do not add a claim the app does not meet.

## Store listing

**App name** (30 max): `Pizza Dough Planner`

**Short description** (80 max; this one is 79):

```
Plan pizza dough back from dinner time. The phone rings when each rest is over.
```

**Full description** (4000 max):

```
Pizza Dough Planner plans one batch of poolish pizza dough back from the time you want to eat, then walks you through every step and rings you when each rest is over.

Plan with three taps
Choose the pizza size (12, 14 or 16 inch), how many pizzas (1 to 12) and when you want to eat. The app works out the amounts of flour, water, salt, honey and yeast, and a timetable for every step from mixing the poolish to the final proof. If there is not enough time, it shows the earliest time the dough can be ready, and one tap uses it.

Step by step, no timers to set
Each step has its own screen with plain instructions. When you tap Done, the next rest starts by itself and the screen tells you what to do and when the phone will ring: "Leave it uncovered at room temperature. I'll ring you in 15 minutes."

Alarms that ring with the phone locked
When a rest is over, the phone rings like an alarm clock, over the lock screen, even with the app closed: "Uncovered rest is over. Next: seal it and rest 1 hour." Tap Done on the alarm and the next rest starts. Alarms follow your phone's alarm settings for Do Not Disturb, and they are set again after the phone restarts.

Late? Early? It adjusts
If you finish a step later than planned, the remaining alarms move to match. The longer rests absorb the difference, and you are told only if the time your dough is ready changes. Tapped Done by mistake? Undo puts it back and cancels the alarm.

Too early to start
If you plan more than about 30 hours ahead, the app tells you when to come back and can remind you on the phone when it is time to start.

Private and offline
No account, no sign-in, no ads, no analytics. The app makes no internet connection at all: your plan stays on your phone. It works in a kitchen with no signal.

Made for the kitchen
Large buttons for floury hands, big countdown digits, one light theme, and support for your phone's text size and TalkBack.

Permissions
The app asks for notifications and alarms only when you start the steps, and says why. If you say no, everything still works: the app tells you plainly what you lose (for example, it can only ring while it is open).
```

Check before submitting: the full description matches the build being uploaded (sizes, count
range, too-early threshold "more than about 30 hours ahead" = 30 hr 23 min, spec 005 and 009).

**App category**: Food & Drink. **Tags**: cooking, recipes (as Play offers them).
**Contact email**: the owner's support address (required; not stored here).
**Website**: the web app's address (optional).
**Privacy policy URL**: `https://designandinspire.com.au/pizza/privacy.html` (source:
`public/privacy.html`, shipped with the web build; live after the next `npm run deploy`). It also
covers the website's optional reminder service. Keep it in step with the app.

## Data safety

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | not asked when no data is collected |
| Do you provide a way for users to request that their data is deleted? | not asked when no data is collected |

Why "no": Play counts data as *collected* when it is transmitted off the device by the app, and
*shared* when it is transferred to a third party. This app transmits nothing:

- The release build has no `INTERNET` permission (removed in T082), so it cannot open a
  connection. There is no analytics, crash-reporting, advertising, push or update SDK
  (guarded by `apps/mobile/tests/privacy.test.ts`).
- The plan, progress and reminder state are stored only in the app's private storage on the phone,
  and **Clear saved data** in the app deletes them.
- No account, no sign-in, no identifiers, no location, contacts, photos, files, microphone or
  camera.
- Alarms and reminders are scheduled with the phone's own alarm service; no server is involved
  (constitution IX).
- Android's own backup is off (`android.allowBackup: false` in `app.json`, owner's decision
  2026-12-02, guarded by `privacy.test.ts`), so the saved plan is not copied to the cook's Google
  account either.

Security practices section: nothing to declare (no data collected). Do not tick "independent
security review".

## Content rating (IARC questionnaire)

- Category: **Reference, news or educational**? No. Choose **All other app types** (a utility).
- Violence, sexuality, language, controlled substances, gambling, fear: **No** to every question.
  (The recipe has no alcohol.)
- Users can interact or exchange content with each other: **No**.
- Shares the user's current location with others: **No**.
- Allows users to purchase digital goods: **No**.
- Unrestricted internet access (browser, search): **No**.

Expected rating: Everyone / PEGI 3 / USK 0.

## Target audience and content

- Target age groups: **18 and over** (also acceptable: 13 and over). Not designed for children;
  choosing an adult audience avoids the Families policy, which the app would meet anyway (no data,
  no ads).
- Ads: **No, my app does not contain ads**.
- App access: **All functionality is available without special access** (no login).
- Government app: No. Financial features: None. Health: None. News: No.

## Permission declarations

### Exact alarms (`SCHEDULE_EXACT_ALARM`)

- Core functionality: **Alarm clock / timer** (the app's main purpose is ringing at the end of
  each dough rest).
- Declaration text:

```
Pizza Dough Planner rings the cook when a dough rest is over. After the cook taps Done on a step, the app sets an exact alarm with the phone (AlarmManager.setAlarmClock) for the end of the next rest, which can be 15 minutes or up to 24 hours later. The alarm must ring at that minute, with the phone locked and the app closed, because the dough has to be sealed, chilled, taken out or shaped at that time. The cook is asked for the permission only when starting the steps; without it the app falls back to ordinary notifications and says so.
```

(The app does not use `USE_EXACT_ALARM`, which Play reserves for alarm-clock and calendar apps;
it asks for `SCHEDULE_EXACT_ALARM`, which the cook can turn off in settings.)

### Full-screen intent (`USE_FULL_SCREEN_INTENT`)

- Use case: **Alarm** (alarms or timers set by the user).
- Declaration text:

```
Pizza Dough Planner rings the cook when a dough rest is over. The full-screen intent is used only for that alarm: when a rest the cook started ends, the alarm screen shows over the lock screen with what has finished, what to do next, and Done and Open buttons, like a clock app's alarm. It is never used for any other notification. Without the permission the app shows a high-priority notification instead.
```

### Other permissions (no declaration form; listed for review notes)

`POST_NOTIFICATIONS`, `POST_PROMOTED_NOTIFICATIONS` (the countdown as a Live Update on Android
16), `VIBRATE`, `RECEIVE_BOOT_COMPLETED` (set alarms again after a restart). No foreground service
is used, so there is no foreground service type declaration.

## Screenshots to take

Phone screenshots, portrait, 1080 x 2400 or similar (Play: 2 to 8, each side 320 to 3840 px,
16:9 or 9:16). Take them on a Pixel with a release build, default font size, a 4 x 14" plan for
Saturday dinner, the clock set so times read naturally. No device frame or extra text needed.

1. The first question, pizza size (12, 14, 16 inch tiles).
2. The "when" question with the day and meal-time tiles.
3. The schedule: amounts and the timeline of steps.
4. An active step ("Mix the poolish") with its ingredients ticked off.
5. A running rest: the countdown and "I'll ring you in 15 minutes, at …".
6. The alarm over the lock screen: "Uncovered rest is over. Next: seal it and rest 1 hour." with
   Done and Open.
7. The lock screen countdown notification during the fridge rest.
8. The too-early note with **Remind me** (a plan more than 30 hr 23 min ahead).

Also required: the **app icon** 512 x 512 PNG (the pizza on tomato from the home-screen icon, from
`scripts/build-app-icons.py`), and a **feature graphic** 1024 x 500 PNG (the pizza on the tomato
background with the app name in Fraunces; no claims or prices).

## Release notes (first closed test)

```
First test release. Plan a poolish pizza dough, follow the steps, and let the phone ring when each rest is over. Please tell us if any alarm was late or missing, and whether each screen told you what to do.
```

## Signing and the upload file

Play App Signing: Google keeps the app signing key; we sign uploads with an **upload key** that
never enters the repository. `apps/mobile/plugins/with-upload-signing.js` signs the release build
with it only when Gradle gets `-PdoughUpload`; otherwise release builds stay debug-signed, so
`npm run mobile:install` keeps updating the copy on the owner's phone.

1. Make the upload key once, outside the repo, and keep a copy somewhere safe (a password manager
   or an encrypted backup). If it is lost, Play support can reset it, but that takes days.

   ```sh
   mkdir -p ~/keys
   "/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool" -genkeypair \
     -keystore ~/keys/dough-upload.jks -alias dough-upload \
     -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Add the four properties to `~/.gradle/gradle.properties` (outside the repo):

   ```properties
   DOUGH_UPLOAD_STORE_FILE=/Users/<you>/keys/dough-upload.jks
   DOUGH_UPLOAD_STORE_PASSWORD=…
   DOUGH_UPLOAD_KEY_ALIAS=dough-upload
   DOUGH_UPLOAD_KEY_PASSWORD=…
   ```

3. `npm run mobile:bundle` runs `expo prebuild`, then `./gradlew :app:bundleRelease -PdoughUpload`,
   and prints the path of `app-release.aab`. Raise `android.versionCode` in `app.json` before every
   upload after the first.

4. Play Console: create the app (default language English (Australia), app, free), choose
   **Use Google-generated key** for Play App Signing, upload the `.aab` to **Internal testing**
   first, install it from the Play link on the owner's phone (uninstall the sideloaded copy first:
   the signatures differ), then promote to the **Closed test** for 12 testers for 14 days.
