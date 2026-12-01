package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

// Spec 008 T072 (FR-030, contracts/alarm-module.md "Too-early reminders", contracts/deep-links.md):
// the two reminders to come back and start the dough. Each is an exact alarm that fires while idle
// when exact alarms are allowed, otherwise an inexact one; none shows as a clock alarm. When it
// fires it posts its text as a notification that opens the app on the schedule. The reminders are
// stored (Store.reminders) so cancel can find them and Story 7 can set them again after a restart.
class Reminders(
  private val context: Context,
  private val store: Store = Store(context),
  private val now: () -> Long = DoughClock.now,
) {
  private val alarmManager = context.getSystemService(AlarmManager::class.java)
  private val nm = context.getSystemService(NotificationManager::class.java)

  /** Replaces any earlier reminders. One whose time has passed is stored but not set. */
  fun schedule(items: List<Reminder>) {
    cancel()
    store.reminders = items
    setAgain()
  }

  /** Sets every stored reminder still due (also after a restart or a clock change). */
  fun setAgain() {
    val t = now()
    for (r in store.reminders) if (r.at > t) set(r)
  }

  /** The alarms, any reminder notification showing, and the stored reminders. */
  fun cancel() {
    for (r in store.reminders) {
      alarmManager.cancel(operation(r.id))
      nm.cancel(r.id, NOTIFICATION_ID)
    }
    store.reminders = emptyList()
  }

  /** The alarm for `id` fired: post its text, unless it was cancelled meanwhile. */
  fun fire(id: String) {
    val r = store.reminders.firstOrNull { it.id == id } ?: return
    if (!nm.areNotificationsEnabled()) return
    Channels.ensure(context)
    val n = Notification.Builder(context, Channels.REMINDER)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      // The words as text with BigTextStyle, not as a one-line title, so they wrap at the largest
      // font size instead of being cut off (FR-040).
      .setContentText(r.text)
      .setStyle(Notification.BigTextStyle().bigText(r.text))
      .setCategory(Notification.CATEGORY_REMINDER)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setWhen(r.at)
      .setShowWhen(true)
      .setContentIntent(PendingIntent.getActivity(context, REQUEST_OPEN, scheduleIntent(context), FLAGS))
      .build()
    nm.notify(r.id, NOTIFICATION_ID, n)
  }

  private fun set(r: Reminder) {
    if (AlarmScheduler.canScheduleExact(context)) {
      alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, operation(r.id))
    } else {
      alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, operation(r.id))
    }
  }

  // One pending intent per reminder: the data URI keeps them apart (extras do not).
  private fun operation(id: String): PendingIntent = PendingIntent.getBroadcast(
    context,
    REQUEST_REMINDER,
    Intent(context, AlarmReceiver::class.java)
      .setAction(ACTION_REMINDER)
      .setData(Uri.parse("doughplanner-reminder:$id"))
      .putExtra(EXTRA_ID, id),
    FLAGS,
  )

  companion object {
    const val ACTION_REMINDER = "au.com.designandinspire.doughplanner.alarm.REMINDER"
    const val EXTRA_ID = "id"
    const val NOTIFICATION_ID = 1003
    private const val REQUEST_REMINDER = 20
    private const val REQUEST_OPEN = 21
    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

    /** contracts/deep-links.md: opens the app on the schedule. */
    fun scheduleIntent(context: Context): Intent =
      Intent(Intent.ACTION_VIEW, Uri.parse("doughplanner://schedule"))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
  }
}
