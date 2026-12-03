#!/usr/bin/env bash
# Runs the Maestro flows on one device (default: the emulator), moving its clock where a flow needs
# time to pass. The clock is set with `adb shell cmd alarm set-time`, which works without root
# (automatic time is switched off for the run and back on at the end).
# Usage: apps/mobile/e2e/run-device-flows.sh [device-serial] [flow ...]   (flows: us1 us2 us3 us4 us5 us6 us7 us10)
set -euo pipefail
cd "$(dirname "$0")"
DEV="${1:-emulator-5554}"; shift || true
FLOWS=("${@:-us1 us2 us3 us4 us5 us6 us7 us10}")
export PATH="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
APP=au.com.designandinspire.doughplanner
adb_() { adb -s "$DEV" "$@"; }
now_ms() { echo $(( $(adb_ shell date +%s | tr -d '\r') * 1000 )); }
set_time() { adb_ shell cmd alarm set-time "$1" >/dev/null; }
forward() { set_time $(( $(now_ms) + $1 )); }
unlock() {
  adb_ shell input keyevent KEYCODE_WAKEUP; adb_ shell wm dismiss-keyguard >/dev/null 2>&1 || true
  # A phone with a PIN or fingerprint lock: wait (up to 2 minutes) for someone to unlock it.
  for _ in $(seq 60); do
    adb_ shell dumpsys trust | grep -q 'current.*deviceLocked=0' && break
    [ "$_" = 1 ] && echo ">> Unlock the phone to go on"
    sleep 2
  done
  adb_ shell cmd statusbar collapse >/dev/null 2>&1 || true; sleep 1
}
maestro_() { maestro --device "$DEV" test "$@"; }
grant() {
  adb_ shell pm grant $APP android.permission.POST_NOTIFICATIONS 2>/dev/null || true
  adb_ shell appops set $APP SCHEDULE_EXACT_ALARM allow
  adb_ shell appops set $APP USE_FULL_SCREEN_INTENT allow 2>/dev/null || true
}
# Keep the screen on while plugged in (a phone's screen times out between flows); put it back after.
STAY_ON=$(adb_ shell settings get global stay_on_while_plugged_in | tr -d '\r')
adb_ shell settings put global stay_on_while_plugged_in 7
adb_ shell settings put global auto_time 0
# On a failed run, clear the app too: a test alarm left set in the moved clock would ring at real time.
trap 'rc=$?; adb_ shell settings put global auto_time 1; adb_ shell settings put global stay_on_while_plugged_in "$STAY_ON"; [ $rc -ne 0 ] && adb_ shell pm clear $APP >/dev/null' EXIT
for f in ${FLOWS[@]}; do
  echo "== $f"
  unlock
  case "$f" in
    us1) grant; maestro_ us1-done-starts-rest.yaml ;;
    us2)
      maestro_ us2/1-start-and-lock.yaml   # clearState drops permissions, so grant after
      grant
      forward $(( 14 * 60 * 1000 + 50 * 1000 ))
      maestro_ us2/2-alarm-done.yaml
      forward $(( 59 * 60 * 1000 + 50 * 1000 ))
      maestro_ us2/3-alarm-rings.yaml
      forward $(( 10 * 60 * 1000 ))
      maestro_ us2/4-missed.yaml ;;
    us5)
      # A fresh install's permissions: no alerts asked yet, exact alarms off.
      adb_ shell pm clear $APP >/dev/null
      adb_ shell pm revoke $APP android.permission.POST_NOTIFICATIONS 2>/dev/null || true
      adb_ shell pm clear-permission-flags $APP android.permission.POST_NOTIFICATIONS user-set user-fixed 2>/dev/null || true
      adb_ shell appops set $APP SCHEDULE_EXACT_ALARM deny
      maestro_ us5-permissions.yaml ;;
    us3)
      set_time 1795163820000          # Fri 20 Nov 2026, 7:37 pm Sydney
      maestro_ us3/1-plan.yaml
      grant
      set_time 1795165500000          # 8:05 pm: Mix the poolish done 25 minutes late
      maestro_ us3/2-late-absorbed.yaml
      set_time 1795175700000          # 10:55 pm
      unlock; maestro_ us3/3-sealed.yaml
      set_time 1795179300000          # 11:55 pm: the fridge starts 3 hours late
      unlock; maestro_ us3/4-fridge-late.yaml ;;
    us6)
      # Spec 011: the start alarm (replaces spec 008's Remind me).
      set_time 1794697200000          # Sun 15 Nov 2026, 10:00 am Sydney
      maestro_ us6/1-plan-and-alarm.yaml
      # The flow declines exact alarms (clearState drops the grant), so the alarm 4 days ahead is
      # inexact (Android allows it up to an hour late). Grant them, then open the app once: it
      # sets the start alarm again on opening, now as an exact alarm clock.
      grant
      adb_ shell monkey -p $APP -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 4
      adb_ shell input keyevent KEYCODE_HOME; sleep 1
      set_time 1795054020000          # Thu 19 Nov 2026, 1:07 pm: the heads-up
      unlock; sleep 3
      adb_ shell cmd statusbar expand-notifications   # one swipe opens a different panel on some phones
      maestro_ us6/2-heads-up.yaml
      set_time 1795055760000          # 1:36 pm, phone locked: the alarm rings at 1:37 pm
      maestro_ us6/3-start-alarm.yaml ;;
    us7) grant; maestro_ us7-restart.yaml ;;
    us10)
      # Spec 010: the hands-on step timer on Mix the dough.
      maestro_ us10/1-set-and-lock.yaml
      grant
      forward $(( 15 * 60 * 1000 + 10 * 1000 ))
      maestro_ us10/2-alarm-rings.yaml
      unlock
      maestro_ us10/3-done-cancels.yaml
      # Only the pending list: dumpsys also prints a removal history that names cancelled alarms.
      if adb_ shell dumpsys alarm | sed -n '/ pending alarms:/,/Pending user blocked/p' | grep -q WORK_TIMER_OVER; then
        echo "a work timer alarm is still set"; exit 1
      fi ;;
    us4)
      set_time "$(python3 -c "import datetime,zoneinfo;print(int(datetime.datetime(2026,11,18,9,0,tzinfo=zoneinfo.ZoneInfo('Australia/Sydney')).timestamp()*1000))")"
      maestro_ us4-plan.yaml ;;
    *) echo "unknown flow $f"; exit 2 ;;
  esac
done
