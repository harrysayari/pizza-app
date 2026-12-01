package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

// Spec 008 Story 7 (T077, T078): the phone alarms behind the too-early reminders stored in
// Store.reminders, set again after a restart or update and cancelled by cancelAll. Story 6
// (T072) owns what a reminder does when it fires (AlarmReceiver, ACTION_REMINDER) and calls
// `set` from scheduleReminders; one PendingIntent per reminder id, so setting again replaces.
object ReminderAlarms {
  const val ACTION_REMINDER = "au.com.designandinspire.doughplanner.alarm.REMINDER"
  const val EXTRA_ID = "id"
  const val EXTRA_TEXT = "text"

  /** Sets an alarm for each reminder still ahead of `now`; past ones are dropped. */
  fun set(context: Context, reminders: List<Reminder>, now: Long) {
    val am = context.getSystemService(AlarmManager::class.java)
    for (r in reminders) {
      if (r.at <= now) continue
      val op = operation(context, r)
      if (AlarmScheduler.canScheduleExact(context)) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, op)
      } else {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, op)
      }
    }
  }

  fun cancel(context: Context, reminders: List<Reminder>) {
    val am = context.getSystemService(AlarmManager::class.java)
    for (r in reminders) am.cancel(operation(context, r))
  }

  private fun operation(context: Context, r: Reminder): PendingIntent = PendingIntent.getBroadcast(
    context,
    REQUEST_BASE + (r.id.hashCode() and 0xffff),
    Intent(context, AlarmReceiver::class.java).setAction(ACTION_REMINDER).putExtra(EXTRA_ID, r.id).putExtra(EXTRA_TEXT, r.text),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )

  private const val REQUEST_BASE = 0x10000
}
