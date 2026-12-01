package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon

/** Appends to the journal and tells the running app, if any (research R7). */
object Journal {
  fun append(store: Store, type: String, stepId: String, at: Long, alarmAt: Long? = null): JournalEntry {
    val entry = store.appendJournal(type, stepId, at, alarmAt)
    DoughAlarmModule.journalChanged(entry)
    return entry
  }
}

// Spec 008 T048 (research R5, FR-020, FR-023, contracts/alarm-module.md guarantee 2): what happens
// when a rest is over. The rest's alarm posts an insistent alarm-category notification with a
// full-screen intent to the alarm screen; then exact alarms step it on, following the engine's
// ringTimes: quiet after 2 minutes, ringing again at 7, and at 9 the quiet missed notice. The
// times count from when it actually rang, so an alarm the phone delivered late still rings fully.
class RingCycle(
  private val context: Context,
  private val store: Store = Store(context),
  private val now: () -> Long = DoughClock.now,
) {
  private val nm = context.getSystemService(NotificationManager::class.java)
  private val am = context.getSystemService(AlarmManager::class.java)

  /** The rest's alarm went off. */
  fun ring() {
    val rest = store.scheduledRest ?: return
    if (rest.phase != Phase.WAITING) return
    val t = now()
    Countdown(context, store, now).cancel()
    val ringing = rest.copy(phase = Phase.RINGING)
    store.scheduledRest = ringing
    // While the app rings on screen (FR-025) the notification stays quiet: one ring at a time.
    val loud = !InAppRinger.isRinging
    post(ringing, loud)
    Journal.append(store, "rang", rest.stepId, t)
    if (loud) setStep(rest.stepId, maxOf(rest.alarmAt, t), RING_MS)
  }

  /** The next phase of the cycle that started at `base`; ignored if the rest changed since. */
  fun step(stepId: String, base: Long) {
    val rest = store.scheduledRest ?: return
    if (rest.stepId != stepId) return
    when (rest.phase) {
      Phase.RINGING -> {
        store.scheduledRest = rest.copy(phase = Phase.REPEAT_WAIT)
        post(rest, loud = false)
        setStep(stepId, base, REPEAT_AT_MS)
      }
      Phase.REPEAT_WAIT -> {
        store.scheduledRest = rest.copy(phase = Phase.REPEATING)
        post(rest, loud = true)
        setStep(stepId, base, MISSED_AT_MS)
      }
      Phase.REPEATING -> missed(rest)
      Phase.WAITING, Phase.MISSED -> Unit
    }
  }

  /** Nobody stopped it: the quiet notice that says how long ago the rest ended (FR-023, FR-034). */
  fun missed(rest: ScheduledRest) {
    val t = now()
    store.scheduledRest = rest.copy(phase = Phase.MISSED)
    Channels.ensure(context)
    val text = AlarmWords.missedText(rest.title, rest.body, rest.alarmAt, t)
    val n = Notification.Builder(context, Channels.MISSED)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setCategory(Notification.CATEGORY_REMINDER)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setWhen(rest.alarmAt)
      .setShowWhen(true)
      .setAutoCancel(true)
      .setContentIntent(
        PendingIntent.getActivity(context, REQUEST_MISSED, AlarmScheduler.stepIntent(context, rest.stepId), FLAGS),
      )
      .build()
    nm.notify(NOTIFICATION_ID, n)
    Journal.append(store, "missed", rest.stepId, t)
  }

  /** Stops the ringing and its later steps, and takes the alarm notification away. */
  fun silence() {
    am.cancel(stepOperation(null, 0L))
    nm.cancel(NOTIFICATION_ID)
  }

  private fun post(rest: ScheduledRest, loud: Boolean) {
    Channels.ensure(context)
    val exact = AlarmScheduler.canScheduleExact(context)
    val channel = when {
      !loud -> Channels.MISSED
      exact -> Channels.ALARM
      else -> Channels.ALERT
    }
    val b = Notification.Builder(context, channel)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(rest.title)
      .setContentText(rest.body)
      .setStyle(Notification.BigTextStyle().bigText(rest.body))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setWhen(rest.alarmAt)
      .setShowWhen(true)
      .setOngoing(loud)
      .setAutoCancel(false)
      .setContentIntent(screenIntent(context, REQUEST_CONTENT))
    if (loud && exact) b.setFullScreenIntent(screenIntent(context, REQUEST_SCREEN), true)
    if (rest.nextIsRest && store.chain.isNotEmpty()) {
      b.addAction(action("Done", ActionReceiver.intent(context, ActionReceiver.ACTION_DONE, rest.stepId), REQUEST_DONE))
    }
    if (snoozeOffered(rest)) {
      b.addAction(action("5 more minutes", ActionReceiver.intent(context, ActionReceiver.ACTION_SNOOZE, rest.stepId), REQUEST_SNOOZE))
    }
    b.addAction(Notification.Action.Builder(null as Icon?, "Open", AlarmActivity.openIntent(context, rest.stepId, REQUEST_OPEN)).build())
    val n = b.build()
    if (loud && channel == Channels.ALARM) n.flags = n.flags or Notification.FLAG_INSISTENT
    nm.notify(NOTIFICATION_ID, n)
  }

  private fun action(title: String, intent: Intent, request: Int) =
    Notification.Action.Builder(null as Icon?, title, PendingIntent.getBroadcast(context, request, intent, FLAGS)).build()

  private fun setStep(stepId: String, base: Long, afterMs: Long) {
    val at = base + afterMs
    val op = stepOperation(stepId, base)
    if (AlarmScheduler.canScheduleExact(context)) {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op)
    }
  }

  /** One pending step at a time: the extras change, the intent's identity does not. */
  private fun stepOperation(stepId: String?, base: Long): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java).setAction(ACTION_STEP)
    if (stepId != null) intent.putExtra(EXTRA_STEP_ID, stepId).putExtra(EXTRA_BASE, base)
    return PendingIntent.getBroadcast(context, REQUEST_STEP, intent, FLAGS)
  }

  companion object {
    const val ACTION_STEP = "au.com.designandinspire.doughplanner.alarm.RING_STEP"
    const val EXTRA_STEP_ID = "stepId"
    const val EXTRA_BASE = "base"
    const val NOTIFICATION_ID = 1001

    /** The engine's ringTimes: ring 0 to 2 minutes, again 7 to 9, missed at 9. */
    const val RING_MS = 2 * 60_000L
    const val REPEAT_AT_MS = 7 * 60_000L
    const val MISSED_AT_MS = 9 * 60_000L

    /** The engine's ALARM_SNOOZE_MS. */
    const val SNOOZE_MS = 5 * 60_000L

    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    private const val REQUEST_STEP = 3
    private const val REQUEST_CONTENT = 4
    private const val REQUEST_SCREEN = 5
    private const val REQUEST_DONE = 6
    private const val REQUEST_SNOOZE = 7
    private const val REQUEST_OPEN = 8
    private const val REQUEST_MISSED = 9

    /** FR-011: 5 more minutes only on a ranged rest, and only within its longest length. */
    fun snoozeOffered(rest: ScheduledRest): Boolean {
      val max = rest.snoozeMaxAt ?: return false
      return rest.alarmAt + SNOOZE_MS <= max
    }

    private fun screenIntent(context: Context, request: Int): PendingIntent = PendingIntent.getActivity(
      context,
      request,
      Intent(context, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION),
      FLAGS,
    )
  }
}
