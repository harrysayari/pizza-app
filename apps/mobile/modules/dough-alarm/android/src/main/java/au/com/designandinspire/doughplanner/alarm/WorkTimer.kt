package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import org.json.JSONObject

// Spec 010 (contracts/work-timer-module.md, research R2, R3): the optional timer of a hands-on
// step, a second alarm beside the rest alarm. Set only when the cook taps Set a timer; it rings
// like a rest (RingCycle's times, channels and full-screen alarm) with the step's words, offers
// Stop and Open but never Done, and marks nothing done. It has its own record (key `work_timer`),
// request codes (3000 to 3099) and notification ids, and never writes the journal or touches the
// rest alarm, its chain or the reminders. Every word arrives from the app, made by the engine.

/** What the app asks for (the engine's workTimerAlarm). */
data class WorkTimerRequest(
  val stepId: String,
  val startedAt: Long,
  val endAt: Long,
  val title: String,
  val body: String,
  val countdownText: String,
  val countdownBody: String,
)

data class WorkTimerState(
  val stepId: String,
  val startedAt: Long,
  /** Wall-clock end (ms since epoch). */
  val endAt: Long,
  val bootCount: Int,
  val title: String,
  val body: String,
  val countdownText: String,
  val countdownBody: String,
  val phase: Phase,
)

/** At most one work timer, in the module's own preferences file under `work_timer`. */
class WorkTimerStore(context: Context) {
  private val prefs = context.getSharedPreferences(Store.PREFS, Context.MODE_PRIVATE)

  var timer: WorkTimerState?
    get() = prefs.getString(KEY, null)?.let { from(JSONObject(it)) }
    set(value) {
      // commit(), not apply(): a receiver may be killed right after it writes.
      prefs.edit().apply { if (value == null) remove(KEY) else putString(KEY, json(value).toString()) }.commit()
    }

  companion object {
    const val KEY = "work_timer"

    private fun json(t: WorkTimerState) = JSONObject()
      .put("stepId", t.stepId).put("startedAt", t.startedAt).put("endAt", t.endAt).put("bootCount", t.bootCount)
      .put("title", t.title).put("body", t.body).put("countdownText", t.countdownText).put("countdownBody", t.countdownBody)
      .put("phase", t.phase.wire)

    private fun from(o: JSONObject) = WorkTimerState(
      o.getString("stepId"), o.getLong("startedAt"), o.getLong("endAt"), o.getInt("bootCount"), o.getString("title"),
      o.getString("body"), o.getString("countdownText"), o.getString("countdownBody"), Phase.of(o.getString("phase")),
    )
  }
}

class WorkTimer(
  private val context: Context,
  private val store: WorkTimerStore = WorkTimerStore(context),
  private val now: () -> Long = DoughClock.now,
) {
  private val am = context.getSystemService(AlarmManager::class.java)
  private val nm = context.getSystemService(NotificationManager::class.java)

  /** Replaces any previous work timer; sets its alarm and posts its countdown. */
  fun schedule(request: WorkTimerRequest) {
    if (request.endAt <= request.startedAt) throw AlarmError("E_INVALID", "endAt is not after startedAt")
    clear()
    val t = WorkTimerState(
      request.stepId, request.startedAt, request.endAt, bootCount(), request.title, request.body,
      request.countdownText, request.countdownBody, Phase.WAITING,
    )
    store.timer = t
    setAlarm(t)
    postCountdown(t)
  }

  /** The alarm, its ringing, the countdown and the record (Stop timer, Done, Stop on the alarm). */
  fun cancel() {
    clear()
    store.timer = null
  }

  /** Stops the ringing and its later steps; the record stays (the app rings on screen instead). */
  fun silence() {
    am.cancel(stepOperation(null, 0L))
    nm.cancel(NOTIFICATION_ID)
  }

  /** The timer's alarm went off. */
  fun ring() {
    val t = store.timer ?: return
    if (t.phase != Phase.WAITING) return
    val at = now()
    nm.cancel(COUNTDOWN_ID)
    val ringing = t.copy(phase = Phase.RINGING)
    store.timer = ringing
    // While the app rings on screen the notification stays quiet: one ring at a time.
    val loud = !InAppRinger.isRinging
    post(ringing, loud)
    if (loud) setStep(t.stepId, maxOf(t.endAt, at), RingCycle.RING_MS)
  }

  /** The next phase of the ring cycle that started at `base` (RingCycle's times). */
  fun step(stepId: String, base: Long) {
    val t = store.timer ?: return
    if (t.stepId != stepId) return
    when (t.phase) {
      Phase.RINGING -> {
        store.timer = t.copy(phase = Phase.REPEAT_WAIT)
        post(t, loud = false)
        setStep(stepId, base, RingCycle.REPEAT_AT_MS)
      }
      Phase.REPEAT_WAIT -> {
        store.timer = t.copy(phase = Phase.REPEATING)
        post(t, loud = true)
        setStep(stepId, base, RingCycle.MISSED_AT_MS)
      }
      Phase.REPEATING -> missed(t)
      Phase.WAITING, Phase.MISSED -> Unit
    }
  }

  /** Nobody stopped it: "Mixing time is up (9 minutes ago). Tap Done when …". */
  fun missed(t: WorkTimerState) {
    store.timer = t.copy(phase = Phase.MISSED)
    Channels.ensure(context)
    val text = AlarmWords.missedText(t.title, t.body, t.endAt, now())
    val n = Notification.Builder(context, Channels.MISSED)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setCategory(Notification.CATEGORY_REMINDER)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setWhen(t.endAt)
      .setShowWhen(true)
      .setAutoCancel(true)
      .setContentIntent(PendingIntent.getActivity(context, REQUEST_MISSED, AlarmScheduler.stepIntent(context, t.stepId), FLAGS))
      .build()
    nm.notify(NOTIFICATION_ID, n)
  }

  /**
   * BootReceiver (as AlarmScheduler.restore): a waiting timer is set again at its end; one already
   * past after a restart or update is missed, as is a ring the restart cut short. After a clock
   * change a past timer is set anyway, so it rings now.
   */
  fun restore(afterRestart: Boolean) {
    val t = store.timer ?: return
    val at = now()
    val boot = bootCount()
    when (t.phase) {
      Phase.WAITING -> if (t.endAt > at || !afterRestart) {
        val again = t.copy(bootCount = boot)
        store.timer = again
        setAlarm(again)
        if (t.endAt > at) postCountdown(again)
      } else {
        nm.cancel(COUNTDOWN_ID)
        missed(t)
      }
      Phase.RINGING, Phase.REPEAT_WAIT, Phase.REPEATING -> if (t.bootCount != boot) {
        silence()
        missed(t.copy(bootCount = boot))
      }
      Phase.MISSED -> Unit
    }
  }

  private fun clear() {
    am.cancel(alarmOperation())
    silence()
    nm.cancel(COUNTDOWN_ID)
  }

  private fun setAlarm(t: WorkTimerState) {
    if (AlarmScheduler.canScheduleExact(context)) {
      val show = PendingIntent.getActivity(context, REQUEST_SHOW, AlarmScheduler.stepIntent(context, t.stepId), FLAGS)
      am.setAlarmClock(AlarmManager.AlarmClockInfo(t.endAt, show), alarmOperation())
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.endAt, alarmOperation())
    }
  }

  /** The silent lock-screen countdown (as Countdown.kt; hands-on timers are short, so always the chronometer). */
  private fun postCountdown(t: WorkTimerState) {
    if (!nm.areNotificationsEnabled()) return
    Channels.ensure(context)
    val b = Notification.Builder(context, Channels.COUNTDOWN)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(t.countdownText)
      .setContentText(t.countdownBody)
      .setStyle(Notification.BigTextStyle().bigText(t.countdownBody))
      .setCategory(Notification.CATEGORY_PROGRESS)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOnlyAlertOnce(true)
      .setOngoing(Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
      .setWhen(t.endAt)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setContentIntent(PendingIntent.getActivity(context, REQUEST_COUNTDOWN, AlarmScheduler.stepIntent(context, t.stepId), FLAGS))
    if (Build.VERSION.SDK_INT >= 36) b.addExtras(Bundle().apply { putBoolean(Countdown.EXTRA_REQUEST_PROMOTED_ONGOING, true) })
    nm.notify(COUNTDOWN_ID, b.build())
  }

  private fun post(t: WorkTimerState, loud: Boolean) {
    Channels.ensure(context)
    val exact = AlarmScheduler.canScheduleExact(context)
    val channel = when {
      !loud -> Channels.MISSED
      exact -> Channels.ALARM
      else -> Channels.ALERT
    }
    val b = Notification.Builder(context, channel)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(t.title)
      .setContentText(t.body)
      .setStyle(Notification.BigTextStyle().bigText(t.body))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setWhen(t.endAt)
      .setShowWhen(true)
      .setOngoing(loud)
      .setAutoCancel(false)
      .setContentIntent(screenIntent(REQUEST_CONTENT))
    if (loud && exact) b.setFullScreenIntent(screenIntent(REQUEST_SCREEN), true)
    val stop = PendingIntent.getBroadcast(context, REQUEST_STOP, WorkTimerReceiver.stopIntent(context, t.stepId), FLAGS)
    b.addAction(Notification.Action.Builder(null as Icon?, STOP, stop).build())
    b.addAction(Notification.Action.Builder(null as Icon?, OPEN, WorkAlarmActivity.openIntent(context, t.stepId, REQUEST_OPEN)).build())
    val n = b.build()
    if (loud && channel == Channels.ALARM) n.flags = n.flags or Notification.FLAG_INSISTENT
    nm.notify(NOTIFICATION_ID, n)
  }

  private fun setStep(stepId: String, base: Long, afterMs: Long) {
    val at = base + afterMs
    val op = stepOperation(stepId, base)
    if (AlarmScheduler.canScheduleExact(context)) {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op)
    }
  }

  private fun alarmOperation(): PendingIntent = PendingIntent.getBroadcast(
    context,
    REQUEST_ALARM,
    Intent(context, WorkTimerReceiver::class.java).setAction(ACTION_ALARM),
    FLAGS,
  )

  /** One pending step at a time: the extras change, the intent's identity does not. */
  private fun stepOperation(stepId: String?, base: Long): PendingIntent {
    val intent = Intent(context, WorkTimerReceiver::class.java).setAction(ACTION_STEP)
    if (stepId != null) intent.putExtra(EXTRA_STEP_ID, stepId).putExtra(EXTRA_BASE, base)
    return PendingIntent.getBroadcast(context, REQUEST_STEP, intent, FLAGS)
  }

  private fun screenIntent(request: Int): PendingIntent = PendingIntent.getActivity(
    context,
    request,
    Intent(context, WorkAlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION),
    FLAGS,
  )

  private fun bootCount(): Int = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0)

  companion object {
    const val ACTION_ALARM = "au.com.designandinspire.doughplanner.alarm.WORK_TIMER_OVER"
    const val ACTION_STEP = "au.com.designandinspire.doughplanner.alarm.WORK_RING_STEP"
    const val ACTION_STOP = "au.com.designandinspire.doughplanner.alarm.WORK_STOP"
    const val EXTRA_STEP_ID = "stepId"
    const val EXTRA_BASE = "base"
    const val NOTIFICATION_ID = 3001
    const val COUNTDOWN_ID = 3002

    /** The alarm's two actions (contracts/work-timer-copy.md). */
    const val STOP = "Stop"
    const val OPEN = "Open"

    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    private const val REQUEST_ALARM = 3000
    private const val REQUEST_SHOW = 3001
    private const val REQUEST_STEP = 3002
    private const val REQUEST_CONTENT = 3003
    private const val REQUEST_SCREEN = 3004
    private const val REQUEST_STOP = 3005
    private const val REQUEST_OPEN = 3006
    private const val REQUEST_MISSED = 3007
    private const val REQUEST_COUNTDOWN = 3008
  }
}

/** The work timer's alarms and the Stop action, without JavaScript. */
class WorkTimerReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      WorkTimer.ACTION_ALARM -> WorkTimer(context).ring()
      WorkTimer.ACTION_STEP -> {
        val stepId = intent.getStringExtra(WorkTimer.EXTRA_STEP_ID) ?: return
        WorkTimer(context).step(stepId, intent.getLongExtra(WorkTimer.EXTRA_BASE, 0L))
      }
      WorkTimer.ACTION_STOP -> {
        // Only the timer this alarm was for; a stale notification leaves a newer timer alone.
        val stepId = intent.getStringExtra(WorkTimer.EXTRA_STEP_ID)
        val t = WorkTimerStore(context).timer ?: return
        if (stepId == null || stepId == t.stepId) WorkTimer(context).cancel()
      }
    }
  }

  companion object {
    fun stopIntent(context: Context, stepId: String): Intent =
      Intent(context, WorkTimerReceiver::class.java).setAction(WorkTimer.ACTION_STOP).putExtra(WorkTimer.EXTRA_STEP_ID, stepId)
  }
}

/** scheduleWorkTimer's argument from JavaScript (contracts/work-timer-module.md). */
class WorkTimerRecord : Record {
  @Field val stepId: String = ""
  @Field val startedAt: Double = 0.0
  @Field val endAt: Double = 0.0
  @Field val title: String = ""
  @Field val body: String = ""
  @Field val countdownText: String = ""
  @Field val countdownBody: String = ""

  fun toRequest() = WorkTimerRequest(stepId, startedAt.toLong(), endAt.toLong(), title, body, countdownText, countdownBody)
}
