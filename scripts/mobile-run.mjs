// Spec 008 T018: build the Android app and install it on the phone plugged in over USB (or the
// running emulator). Sets JAVA_HOME and ANDROID_HOME to Android Studio's defaults on macOS when
// they are not set. Usage: npm run mobile:install (release build, works unplugged)
//                          npm run mobile:android (development build, needs `npm -w apps/mobile start`)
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

const release = process.argv.includes('--release');
const args = ['expo', 'run:android', ...(release ? ['--variant', 'release'] : [])];
const result = spawnSync('npx', args, { cwd: 'apps/mobile', env, stdio: 'inherit' });
process.exit(result.status ?? 1);
