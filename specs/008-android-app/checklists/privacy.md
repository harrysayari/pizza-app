# Privacy check: Android app (T082)

**Feature**: [spec.md](../spec.md) FR-036, FR-037, SC-007; constitution VI, VII, IX; research R12
**Checked**: 2026-12-02, on branch `008-android-app` after Stories 1 to 7 (Expo SDK 58, React
Native 0.88.1, targetSdk 36, minSdk 26)
**Guarded by**: `apps/mobile/tests/privacy.test.ts` (runs in `npm run mobile:test`)

## How it was checked

```sh
cd apps/mobile && npx expo prebuild --platform android --no-install   # android/ is git-ignored
cd android && ./gradlew :app:processReleaseManifest :app:processDebugManifest
# merged:  app/build/intermediates/merged_manifest/<variant>/process<Variant>MainManifest/AndroidManifest.xml
# origins: app/build/outputs/logs/manifest-merger-release-report.txt
```

## Dependencies (`apps/mobile/package.json`)

| Package | Why | Network? |
|---|---|---|
| `@pizza/domain` | the shared recipe engine | no |
| `expo`, `expo-constants`, `expo-status-bar`, `expo-system-ui` | runtime, status bar, light system UI | no |
| `expo-build-properties` | build-time only (min and target SDK) | no |
| `expo-font` | the four bundled TTF fonts, embedded at build time | no |
| `expo-sqlite` | the saved plan (`expo-sqlite/kv-store`), in the app's private storage | no |
| `expo-dev-client` | development builds only; not linked into the release build (no dev-launcher component in the merged release manifest) | debug only (Metro) |
| `react`, `react-native` | UI | React Native's networking module is present but never called |
| `react-native-safe-area-context`, `react-native-svg` | layout insets, drawn icons | no |
| devDependencies (Jest, Testing Library, TypeScript, types) | tests only, not shipped | no |

- [x] No analytics SDK, no crash-reporting SDK, no push, ads or attribution SDK.
- [x] No `expo-updates` (research R12: no over-the-air update check in the first release).
  `expo-updates-interface` is installed as part of `expo-dev-client`; it is a type-only interface
  with no network code. The template's `expo.modules.updates.*` meta-data in the main manifest is
  inert without `expo-updates` (and says `ENABLED=false`).
- [x] The whole workspace lockfile contains no denylisted package, directly or indirectly.
- [x] No `fetch`, `XMLHttpRequest`, `WebSocket` or URL in `apps/mobile/src`, the dough-alarm
  module or `packages/domain/src`.
- [x] `app.json` has no `updates` or `runtimeVersion` key and no tracking plugin.

## Permissions in the merged release manifest

After this check (see "Removed" below), the release build asks for exactly these:

| Permission | From | Why | Asked at run time? |
|---|---|---|---|
| `SCHEDULE_EXACT_ALARM` | dough-alarm | `setAlarmClock` at the exact end of a rest (R4) | special access; asked on Start step-by-step (Story 5) |
| `USE_FULL_SCREEN_INTENT` | dough-alarm | the alarm screen over the lock screen (R5) | special access on Android 14+; asked in context |
| `POST_NOTIFICATIONS` | dough-alarm | the alarm, countdown, missed-rest and reminder notifications | runtime, Android 13+; asked in context |
| `POST_PROMOTED_NOTIFICATIONS` | dough-alarm | the countdown as a Live Update on Android 16 (R11) | no (normal) |
| `VIBRATE` | dough-alarm, template | the alarm vibrates | no (normal) |
| `RECEIVE_BOOT_COMPLETED` | dough-alarm | set alarms and reminders again after a restart (R8, Story 7) | no (normal) |
| `<applicationId>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | `androidx.core` | signature-level guard for unexported dynamic receivers; grants nothing to other apps | no |

- [x] No `INTERNET` and no `ACCESS_NETWORK_STATE` in the release build: the app cannot open a
  socket even by accident.
- [x] No location, contacts, camera, microphone (constitution VIII), storage or account permission.
- [x] Every component the app declares is `exported="false"` except the launcher `MainActivity`
  (which also takes the `doughplanner://` deep links of `contracts/deep-links.md`).

## Removed

The Expo template's main manifest and `expo-file-system` (a dependency of `expo` itself) merged
four permissions into the release build that the app does not use:

| Permission | Merged from | Why it is not needed |
|---|---|---|
| `INTERNET` | template main manifest, `expo-file-system` | the app makes no request (FR-037); the release bundle and fonts are inside the APK |
| `SYSTEM_ALERT_WINDOW` | template main manifest | used by the development client's overlay; the alarm screen uses `showWhenLocked` and a full-screen intent instead |
| `READ_EXTERNAL_STORAGE` (max SDK 32) | template, `expo-file-system` | the app stores only in its private storage (SQLite) |
| `WRITE_EXTERNAL_STORAGE` (max SDK 32) | template, `expo-file-system` | as above |

They are removed from the **release** build only, by the config plugin
`apps/mobile/plugins/with-release-permissions.js` (listed in `app.json`), which writes
`android/app/src/release/AndroidManifest.xml` with `tools:node="remove"` for each at prebuild.
The release variant's manifest outranks the main manifest and the libraries, so the merger drops
them. Debug builds keep them (plus `ACCESS_NETWORK_STATE`, `ACCESS_LOCAL_NETWORK` and
`CHANGE_WIFI_MULTICAST_STATE` from the development client), because the development client
reaches Metro over the network. `app.json`'s `android.blockedPermissions` was not used because it
removes a permission from every variant and would break development builds.

If an update check is ever added (constitution IX exception, research R12 "owner may revisit"),
take `INTERNET` off the plugin's list, add the check's one request to SC-007, and update the Play
Data safety answers in `../release/play-listing.md`.

Verified: `./gradlew :app:processReleaseManifest` lists only the seven permissions above;
`:app:processDebugManifest` still lists `INTERNET`; `./gradlew :app:assembleRelease` builds, and
`aapt2 dump permissions app-release.apk` shows the same seven and no `INTERNET`.

## Data stored on the phone

- The saved plan, progress, running rest and reminder state: `expo-sqlite` key-value store in the
  app's private storage. The dough-alarm module keeps its alarm journal in the app's private
  `SharedPreferences`. **Clear saved data** removes both (FR-035).
- Android's own backup is off: `android.allowBackup: false` in `app.json` (owner's decision,
  2026-12-02; the merged manifest has `android:allowBackup="false"`, and `privacy.test.ts` guards
  it). The saved plan is never copied to the cook's Google account, so the Data safety answer
  "no data collected" needs no caveat.

## By hand, on a phone (part of T083)

- [ ] Release build (`npm run mobile:install`) opens, plans, runs the steps and rings an alarm
  with `INTERNET` removed (first on-device run of a release build since this change).
- [ ] Aeroplane mode from installation: plan, steps, alarms and the too-early reminder all work
  (SC-007, quickstart item 7).
- [ ] Normal mode (Wi-Fi on): a traffic capture over a whole plan, a step with a rest and an alarm
  shows zero requests from `au.com.designandinspire.doughplanner` (Android Studio Network
  Inspector, or a proxy, or `adb shell dumpsys netstats detail` showing no bytes for the app's
  UID). The first release has no update check, so SC-007's one allowed request does not occur.

Record the results with the phone and Android version in `device-results.md`.
