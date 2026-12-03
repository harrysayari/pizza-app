#!/usr/bin/env bash
# Spec 008 T083: the device checklist (quickstart.md) as far as adb can drive it, on one device.
# Runs one whole bake: for each of the 7 rests it moves the clock to 5 s before the rest's end,
# measures when the alarm screen shows (SC-002: within 5 s) and whether the alarm sound plays, taps
# Done on the alarm, then Done through the hands-on steps to the next rest. Along the way:
#   aeroplane mode throughout (item 7)
#   rest 1: Do Not Disturb, priority (item 3)        rest 2: ringer silent (item 3)
#   rest 3, the fridge: restart the device (item 2)  rest 4: app restricted in the background (item 4)
#   rest 5: app updated over itself (item 8)
# Not covered here: TalkBack by touch (item 6) and the largest font and display size (item 5).
# Usage: apps/mobile/e2e/device-checklist.sh [serial] [apk]
set -uo pipefail
cd "$(dirname "$0")"
DEV="${1:-emulator-5554}"
APK="${2:-../android/app/build/outputs/apk/release/app-release.apk}"
export PATH="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
APP=au.com.designandinspire.doughplanner
adb_() { adb -s "$DEV" "$@"; }
sh_() { adb_ shell "$@" | tr -d '\r'; }
maestro_() { maestro --device "$DEV" test "$@" >/dev/null 2>&1; }
now_ms() { echo $(( $(sh_ date +%s) * 1000 )); }
grant() {
  adb_ shell pm grant $APP android.permission.POST_NOTIFICATIONS 2>/dev/null || true
  adb_ shell appops set $APP SCHEDULE_EXACT_ALARM allow
  adb_ shell appops set $APP USE_FULL_SCREEN_INTENT allow 2>/dev/null || true
}
pending_rest() {  # epoch ms of the pending rest alarm, or nothing
  sh_ dumpsys alarm | sed -n '/ pending alarms:/,/Pending user blocked/p' |
    grep -B1 "$APP.alarm.REST_OVER" | grep -oE 'origWhen [0-9]+' | awk '{print $2}' | head -1
}
alarm_showing() { sh_ dumpsys activity activities | grep -E 'ResumedActivity' | grep -q 'AlarmActivity'; }
alarm_sound() {  # the alarm channel's sound starts a moment after the screen
  for _ in 1 2 3 4 5; do sh_ dumpsys audio | grep -E 'state:started' | grep -q 'USAGE_ALARM' && return 0; sleep 1; done; return 1
}
boot_wait() {
  adb_ wait-for-device
  until [ "$(sh_ getprop sys.boot_completed)" = 1 ]; do sleep 2; done
  for _ in $(seq 30); do [ -n "$(pending_rest)" ] && return 0; sleep 3; done
}
unlocked() { sh_ dumpsys trust | grep -q 'current.*deviceLocked=0'; }
wait_unlock() {  # a phone with a PIN: wait (up to 3 minutes) for someone to unlock it
  adb_ shell input keyevent KEYCODE_WAKEUP; adb_ shell wm dismiss-keyguard >/dev/null 2>&1
  unlocked && return 0
  echo ">> Unlock the phone to go on"
  for _ in $(seq 90); do unlocked && { sleep 1; return 0; }; sleep 2; done
  return 1
}
# Samsung turns Do Not Disturb on with silent mode and did not keep NORMAL across the restart:
# set both and check, so later rests run with sound allowed.
normal_sound() {
  adb_ shell cmd notification set_dnd off >/dev/null 2>&1
  adb_ shell cmd audio set-ringer-mode NORMAL >/dev/null 2>&1
  [ "$(sh_ settings get global mode_ringer)" = 2 ] && [ "$(sh_ settings get global zen_mode)" = 0 ] ||
    echo "note: ringer $(sh_ settings get global mode_ringer), Do Not Disturb $(sh_ settings get global zen_mode)"
}
FAIL=0
result() { echo "$1 $2"; if [ "$1" = FAIL ]; then FAIL=1; fi; return 0; }

restore() {
  adb_ shell settings put global stay_on_while_plugged_in "${STAY_ON:-0}"
  adb_ shell settings put global auto_time 1
  adb_ shell cmd connectivity airplane-mode disable >/dev/null 2>&1
  adb_ shell cmd notification set_dnd off >/dev/null 2>&1
  adb_ shell cmd audio set-ringer-mode NORMAL >/dev/null 2>&1
  adb_ shell am set-standby-bucket $APP active >/dev/null 2>&1
  adb_ shell cmd appops set $APP RUN_ANY_IN_BACKGROUND allow >/dev/null 2>&1
  adb_ shell settings put system font_scale 1.0
  adb_ shell wm density reset
}
trap restore EXIT
STAY_ON=$(sh_ settings get global stay_on_while_plugged_in)
adb_ shell settings put global stay_on_while_plugged_in 7


echo "== device: $(sh_ getprop ro.product.model), Android $(sh_ getprop ro.build.version.release)"
# Item 7: no network permission at all in the installed build.
if sh_ dumpsys package $APP | grep -q 'android.permission.INTERNET'; then
  result FAIL "item 7: the installed build asks for INTERNET"
else
  result PASS "item 7: the installed build has no INTERNET permission (it cannot make a request)"
fi
adb_ shell cmd connectivity airplane-mode enable
adb_ shell settings put global auto_time 0
wait_unlock

maestro_ checklist/start.yaml || { result FAIL "could not make a plan and start the first rest"; exit 1; }
grant
wait_unlock
# clearState dropped the exact-alarm grant, so the first rest's alarm may be inexact: open the app
# once with the grant in place so it sets the alarm again as an alarm clock.
adb_ shell monkey -p $APP -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 4
adb_ shell input keyevent KEYCODE_HOME; adb_ shell input keyevent KEYCODE_SLEEP

for i in 1 2 3 4 5 6 7; do
  at=$(pending_rest)
  [ -z "$at" ] && { result FAIL "rest $i: no rest alarm is set"; break; }
  note=""
  case $i in
    1) adb_ shell cmd notification set_dnd priority >/dev/null; note=" (Do Not Disturb on)" ;;
    2) adb_ shell cmd notification set_dnd off >/dev/null; adb_ shell cmd audio set-ringer-mode SILENT >/dev/null; note=" (ringer silent)" ;;
    3) normal_sound
       adb_ reboot; adb_ wait-for-device
       until [ "$(sh_ getprop sys.boot_completed)" = 1 ]; do sleep 2; done; sleep 45
       if [ -n "$(pending_rest)" ]; then
         result PASS "item 2: after a restart, before anyone unlocks the phone, the fridge alarm is set again"
       else
         result FAIL "item 2: after a restart the fridge alarm is not set until the phone is unlocked"
       fi
       wait_unlock; boot_wait; normal_sound; adb_ shell input keyevent KEYCODE_SLEEP
       again=$(pending_rest)
       [ "$again" = "$at" ] && result PASS "item 2: after a restart the fridge alarm is set again for the same time" \
         || result FAIL "item 2: after a restart the alarm is at '${again}', was $at"
       note=" (after a restart, app not opened)" ;;
    4) adb_ shell am set-standby-bucket $APP restricted; adb_ shell cmd appops set $APP RUN_ANY_IN_BACKGROUND ignore
       note=" (app restricted in the background)" ;;
    5) adb_ shell am set-standby-bucket $APP active; adb_ shell cmd appops set $APP RUN_ANY_IN_BACKGROUND allow
       adb_ install -r "$APK" >/dev/null; sleep 8
       again=$(pending_rest)
       [ "$again" = "$at" ] && result PASS "item 8: after an update the alarm is set again for the same time" \
         || result FAIL "item 8: after an update the alarm is at '${again}', was $at"
       note=" (after an app update)" ;;
  esac
  adb_ shell input keyevent KEYCODE_SLEEP
  adb_ shell cmd alarm set-time $(( at - 5000 )) >/dev/null
  shown=""; sound=no
  for _ in $(seq 60); do
    if alarm_showing; then shown=$(now_ms); alarm_sound && sound=yes; break; fi
    sleep 0.5
  done
  if [ -z "$shown" ]; then result FAIL "rest $i$note: no alarm screen within 60 s"; break; fi
  late=$(( (shown - at) / 1000 ))
  [ $late -le 5 ] && [ $sound = yes ] && result PASS "rest $i$note: alarm screen ${late} s after the end, sound playing" \
    || result FAIL "rest $i$note: alarm screen ${late} s after the end, sound $sound"
  adb_ shell input keyevent KEYCODE_WAKEUP
  maestro_ checklist/alarm-done.yaml || { result FAIL "rest $i: Done on the alarm"; break; }
  [ $i -lt 7 ] && { wait_unlock; maestro_ checklist/to-next-rest.yaml || { result FAIL "rest $i: Done through to the next rest"; break; }; }
done
[ $FAIL = 0 ] && echo "== all checks passed" || echo "== some checks failed"
exit $FAIL
