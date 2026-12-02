package au.com.designandinspire.doughplanner.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// Spec 008 T077 (FR-033, FR-034, research R8, contracts/alarm-module.md guarantee 5): what the
// phone drops, set again without the app. After a restart or an update, a waiting rest whose alarm
// is still ahead is set again for the same time and its countdown posted; one that ended while the
// phone was off (or whose ringing the restart cut short) posts the missed notification at once and
// journals `missed`. Reminders still due are set again; past ones are dropped.
//
// TIME_SET: the alarm is set again at its time on the clock, not moved to keep the elapsed time as
// research R8 first said. The app shows the same wall-clock time, so the two agree, and moving the
// emulator clock to an alarm's end (quickstart.md) still rings it. A time-zone change needs no new
// alarm (instants are UTC); only the countdown's day words are posted again.
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> restore(context, afterRestart = true)
      Intent.ACTION_TIME_CHANGED -> restore(context, afterRestart = false)
      Intent.ACTION_TIMEZONE_CHANGED -> Countdown(context).refresh()
    }
  }

  private fun restore(context: Context, afterRestart: Boolean) {
    val store = Store(context)
    val now = DoughClock.now
    AlarmScheduler(context, store, now).restore(afterRestart)
    Reminders(context, store, now).setAgain()
    WorkTimer(context, now = now).restore(afterRestart) // spec 010
    StartAlarm(context, now).restore(afterRestart) // spec 011
  }
}
