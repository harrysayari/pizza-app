// Spec 008 T018: Android build commands. Sets JAVA_HOME and ANDROID_HOME to Android Studio's
// defaults on macOS when they are not set.
//   npm run mobile:install      release build, installed on the plugged-in phone (works unplugged)
//   npm run mobile:android      development build (then `npm run mobile:start` for live reload)
//   npm run mobile:test:native  the dough-alarm module's Robolectric tests
//   npm run mobile:bundle       the Play upload: a release .aab signed with the upload key
//                               (keys in ~/.gradle/gradle.properties, never in the repo)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const env = { ...process.env };
const studioJava = '/Applications/Android Studio.app/Contents/jbr/Contents/Home';
if (!env.JAVA_HOME && existsSync(studioJava)) env.JAVA_HOME = studioJava;
const sdk = join(homedir(), 'Library/Android/sdk');
if (!env.ANDROID_HOME && existsSync(sdk)) env.ANDROID_HOME = sdk;
if (env.ANDROID_HOME) env.PATH = `${join(env.ANDROID_HOME, 'platform-tools')}:${env.PATH}`;

const APP = 'apps/mobile';
const run = (cmd, args, cwd = APP) => spawnSync(cmd, args, { cwd, env, stdio: 'inherit' }).status ?? 1;

let status;
if (process.argv.includes('--native-test')) {
  status = existsSync(join(APP, 'android')) ? 0 : run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install']);
  if (status === 0) status = run('./gradlew', [':dough-alarm:testDebugUnitTest', '--console=plain'], join(APP, 'android'));
} else if (process.argv.includes('--bundle')) {
  status = run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install']);
  if (status === 0) status = run('./gradlew', [':app:bundleRelease', '-PdoughUpload', '--console=plain'], join(APP, 'android'));
  if (status === 0) console.log(`\nUpload file: ${join(APP, 'android/app/build/outputs/bundle/release/app-release.aab')}`);
} else {
  const release = process.argv.includes('--release');
  status = run('npx', ['expo', 'run:android', ...(release ? ['--variant', 'release'] : [])]);
}
process.exit(status);
