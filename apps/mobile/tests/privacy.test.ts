/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Spec 008 T082 (FR-037, constitution IX, research R12): the app sends nothing anywhere. No
// analytics, crash reporting, push, ads or attribution SDK, and no over-the-air update client, may
// be added to the app or reach it through another package. The release build drops the template's
// INTERNET permission, so a library that needs the network would also fail on the phone.

const APP = join(__dirname, '..');
const ROOT = join(APP, '..', '..');
const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// Package names (or name patterns) that send data off the phone or fetch app code.
const DENYLIST: RegExp[] = [
  /^expo-updates$/,
  /^expo-insights$/,
  /^expo-notifications$/, // push tokens; the app's notifications come from the dough-alarm module
  /^eas-cli$/,
  /sentry/i,
  /firebase/i,
  /analytics/i,
  /crashlytics/i,
  /crash-?report/i,
  /bugsnag/i,
  /instabug/i,
  /rollbar/i,
  /raygun/i,
  /honeybadger/i,
  /datadog/i,
  /newrelic|new-relic/i,
  /appcenter/i,
  /amplitude/i,
  /mixpanel/i,
  /^@segment\//i,
  /posthog/i,
  /logrocket/i,
  /smartlook/i,
  /countly/i,
  /matomo/i,
  /flurry/i,
  /embrace-io|@embrace/i,
  /onesignal/i,
  /appsflyer/i,
  /^react-native-branch$/i,
  /^react-native-adjust$/i,
  /fbsdk|facebook-sdk/i,
  /google-mobile-ads|admob/i,
];

const denied = (name: string) => DENYLIST.some((re) => re.test(name));

test('the app declares no analytics, crash-reporting, push or update package', () => {
  const pkg = readJson(join(APP, 'package.json'));
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  expect(names.filter(denied)).toEqual([]);
});

test('no such package is installed anywhere in the workspace, even indirectly', () => {
  const lock = readJson(join(ROOT, 'package-lock.json'));
  const names = Object.keys(lock.packages ?? {})
    .filter((p) => p.includes('node_modules/'))
    .map((p) => p.slice(p.lastIndexOf('node_modules/') + 'node_modules/'.length));
  expect([...new Set(names.filter(denied))]).toEqual([]);
});

test('the app config adds no update or tracking plugin, and keeps the release permission plugin', () => {
  const { expo } = readJson(join(APP, 'app.json'));
  const plugins: string[] = (expo.plugins ?? []).map((p: string | [string]) => (Array.isArray(p) ? p[0] : p));
  expect(plugins.filter(denied)).toEqual([]);
  expect(plugins).toContain('./plugins/with-release-permissions');
  expect(expo.updates).toBeUndefined();
  expect(expo.runtimeVersion).toBeUndefined();
});

test('the release build removes INTERNET and the other template permissions', () => {
  const { REMOVED_IN_RELEASE } = require('../plugins/with-release-permissions');
  expect(REMOVED_IN_RELEASE).toEqual(
    expect.arrayContaining([
      'android.permission.INTERNET',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ]),
  );
});

test('the alarm module asks only for the permissions the privacy check recorded', () => {
  const manifest = readFileSync(
    join(APP, 'modules/dough-alarm/android/src/main/AndroidManifest.xml'),
    'utf8',
  );
  const permissions = [...manifest.matchAll(/uses-permission\s+android:name="([^"]+)"/g)].map((m) => m[1]).sort();
  // Adding one means updating specs/008-android-app/checklists/privacy.md and the Play listing.
  expect(permissions).toEqual(
    [
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.POST_PROMOTED_NOTIFICATIONS',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.SCHEDULE_EXACT_ALARM',
      'android.permission.USE_FULL_SCREEN_INTENT',
      'android.permission.VIBRATE',
    ].sort(),
  );
});

test("Android's own backup is off, so the saved plan never leaves the phone (Data safety: no data)", () => {
  const { expo } = readJson(join(APP, 'app.json'));
  expect(expo.android.allowBackup).toBe(false);
});

describe('upload signing (with-upload-signing)', () => {
  const { addUploadSigning } = require('../plugins/with-upload-signing');
  const TEMPLATE = [
    'android {',
    '    signingConfigs {',
    '        debug {',
    "            storeFile file('debug.keystore')",
    '        }',
    '    }',
    '    buildTypes {',
    '        debug {',
    '            signingConfig signingConfigs.debug',
    '        }',
    '        release {',
    '            // Caution! In production, you need to generate your own keystore file.',
    '            signingConfig signingConfigs.debug',
    '        }',
    '    }',
    '}',
  ].join('\n');

  test('release uses the upload key only with -PdoughUpload, read from Gradle properties', () => {
    const out: string = addUploadSigning(TEMPLATE);
    expect(out).toContain("if (project.hasProperty('doughUpload')) {");
    expect(out).toContain("storeFile file(project.property('DOUGH_UPLOAD_STORE_FILE'))");
    expect(out).toContain(
      "signingConfig project.hasProperty('doughUpload') ? signingConfigs.upload : signingConfigs.debug",
    );
    // Debug keeps the debug key, and no password is written into the file.
    expect(out.match(/signingConfig signingConfigs\.debug$/gm)).toHaveLength(1);
    expect(out).not.toMatch(/storePassword '/);
  });

  test('running it twice changes nothing', () => {
    const once = addUploadSigning(TEMPLATE);
    expect(addUploadSigning(once)).toBe(once);
  });

  test('fails loudly when the template changes shape', () => {
    expect(() => addUploadSigning('android {}')).toThrow(/expected signing blocks/);
  });
});
