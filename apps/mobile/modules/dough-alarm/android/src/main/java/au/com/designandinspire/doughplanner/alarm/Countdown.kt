package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import java.time.ZoneId

// Spec 008 T051 (FR-024, research R11, contracts/alarm-copy.md "Countdown notification"): while a
// rest runs, a silent notification on the lock screen with the step and what comes next. Rests of
// 2 hours or less count down with the system chronometer (no updates from the app); longer ones say
// "Ends <day words> at <clock>", refreshed at local midnight so "tomorrow" becomes "today". The cook
// may dismiss it; that leaves the alarm alone. On Android 16 it asks to be shown as a Live Update.
class Countdown(
  private val context: Context,
  private val store: Store = Store(context),
  private val now: () -> Long = DoughClock.now,
  private val sdk: Int = Build.VERSION.SDK_INT,
) {
  private val nm = context.getSystemService(NotificationManager::class.java)
  private val am = context.getSystemService(AlarmManager::class.java)

  fun post(rest: ScheduledRest) {
    cancelRefresh()
    if (!nm.areNotificationsEnabled()) return
    Channels.ensure(context)
    val t = now()
    val b = Notification.Builder(context, Channels.COUNTDOWN)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(rest.countdownText)
      .setCategory(Notification.CATEGORY_PROGRESS)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOnlyAlertOnce(true)
      // Android 14 and later let the cook swipe an ongoing notification away; below that it must
      // not be ongoing, or it could not be dismissed (FR-024).
      .setOngoing(sdk >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
      .setWhen(rest.alarmAt)
      .setContentIntent(
        PendingIntent.getActivity(context, REQUEST_OPEN, AlarmScheduler.stepIntent(context, rest.stepId), FLAGS),
      )
    if (rest.alarmAt - rest.startedAt <= SHORT_REST_MS) {
      b.setContentText(rest.body)
        .setStyle(Notification.BigTextStyle().bigText(rest.body))
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setChronometerCountDown(true)
    } else {
      val ends = AlarmWords.endsText(rest.alarmAt, t)
      b.setContentText(ends)
        .setStyle(Notification.BigTextStyle().bigText("$ends\n${rest.body}"))
        .setShowWhen(false)
      if (AlarmWords.dayWords(rest.alarmAt, t) != "today") setRefresh(nextMidnight(t))
    }
    if (sdk >= 36) b.addExtras(Bundle().apply { putBoolean(EXTRA_REQUEST_PROMOTED_ONGOING, true) })
    nm.notify(NOTIFICATION_ID, b.build())
  }

  /** At local midnight: the same rest, its day words again. */
  fun refresh() {
    val rest = store.scheduledRest ?: return
    if (rest.phase == Phase.WAITING) post(rest)
  }

  fun cancel() {
    cancelRefresh()
    nm.cancel(NOTIFICATION_ID)
  }

  private fun nextMidnight(t: Long): Long =
    AlarmWords.localDate(t).plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()

  // Not a wake-up alarm: the words only need to be right when someone looks at the screen.
  private fun setRefresh(at: Long) = am.set(AlarmManager.RTC, at, refreshOperation())

  private fun cancelRefresh() = am.cancel(refreshOperation())

  private fun refreshOperation(): PendingIntent = PendingIntent.getBroadcast(
    context,
    REQUEST_REFRESH,
    Intent(context, AlarmReceiver::class.java).setAction(ACTION_REFRESH),
    FLAGS,
  )

  companion object {
    const val NOTIFICATION_ID = 1002
    const val ACTION_REFRESH = "au.com.designandinspire.doughplanner.alarm.COUNTDOWN_REFRESH"

    /** Notification.EXTRA_REQUEST_PROMOTED_ONGOING (API 36), by value so older SDKs compile. */
    const val EXTRA_REQUEST_PROMOTED_ONGOING = "android.requestPromotedOngoing"

    /** contracts/alarm-copy.md: the chronometer for rests of 2 hours or less. */
    const val SHORT_REST_MS = 2 * 60 * 60_000L

    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    private const val REQUEST_OPEN = 10
    private const val REQUEST_REFRESH = 11
  }
}
