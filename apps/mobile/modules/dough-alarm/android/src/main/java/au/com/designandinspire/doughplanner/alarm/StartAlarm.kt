package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.net.Uri
import org.json.JSONObject

/** What the app asks for (contracts/start-alarm-module.md): every time and word comes from the engine. */
data class StartAlarmRequest(
  val at: Long,
  val title: String,
  val body: String,
  val headsUpAt: Long?,
  val headsUpText: String?,
)

data class StoredStartAlarm(val request: StartAlarmRequest, val phase: Phase)

// Spec 011 (FR-008 to FR-010, contracts/start-alarm-module.md): the alarm at the suggested start
// time of a too-early plan. It rings like a rest's alarm (RingCycle.kt: an alarm-clock alarm, the
// insistent alarm notification with the full-screen start alarm screen, 2 minutes, again from 7 to
// 9 minutes, then the quiet missed notice), with one heads-up 30 minutes before. Open and Stop both
// forget it. Stored in the module's SharedPreferences under `start_alarm`, so the receivers and the
// boot receiver work without JavaScript. Request codes 4000 to 4099.
class StartAlarm(
  private val context: Context,
  private val now: () -> Long = DoughClock.now,
) {
  private val prefs = context.getSharedPreferences(Store.PREFS, Context.MODE_PRIVATE)
  private val am = context.getSystemService(AlarmManager::class.java)
  private val nm = context.getSystemService(NotificationManager::class.java)

  var stored: StoredStartAlarm?
    get() = prefs.getString(KEY, null)?.let(::fromJson)
    private set(value) {
      // commit(), not apply(): a receiver may be killed right after it writes.
      prefs.edit().apply { if (value == null) remove(KEY) else putString(KEY, toJson(value).toString()) }.commit()
    }

  /** Replaces any earlier start alarm. */
  fun schedule(request: StartAlarmRequest) {
    cancel()
    stored = StoredStartAlarm(request, Phase.WAITING)
    setAlarms(request)
  }

  /** The alarm, the heads-up, any ringing or notice, and the stored start alarm. */
  fun cancel() {
    am.cancel(ringOperation())
    am.cancel(headsUpOperation())
    am.cancel(stepOperation(0L))
    nm.cancel(NOTIFICATION_ID)
    nm.cancel(HEADS_UP_ID)
    stored = null
  }

  /**
   * BootReceiver: after a restart or update a waiting alarm still ahead is set again, one already
   * past posts the missed notice, and a ring the restart cut short does too. After a clock change a
   * waiting alarm is set again at its time, so it rings at once when the clock passed it.
   */
  fun restore(afterRestart: Boolean) {
    val a = stored ?: return
    when (a.phase) {
      Phase.WAITING -> if (a.request.at > now() || !afterRestart) setAlarms(a.request) else missed(a)
      Phase.RINGING, Phase.REPEAT_WAIT, Phase.REPEATING -> if (afterRestart) missed(a)
      Phase.MISSED -> Unit
    }
  }

  /** 30 minutes before: "Pizza dough: start in 30 minutes.", opening the schedule. */
  fun headsUp() {
    val a = stored ?: return
    val text = a.request.headsUpText ?: return
    if (a.phase != Phase.WAITING || !nm.areNotificationsEnabled()) return
    Channels.ensure(context)
    val n = Notification.Builder(context, Channels.REMINDER)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setCategory(Notification.CATEGORY_REMINDER)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setWhen(a.request.at)
      .setShowWhen(true)
      .setContentIntent(PendingIntent.getActivity(context, REQUEST_HEADS_UP_OPEN, linkIntent(context, "schedule"), FLAGS))
      .build()
    nm.notify(HEADS_UP_ID, n)
  }

  /** The start time: ring. */
  fun ring() {
    val a = stored ?: return
    if (a.phase != Phase.WAITING) return
    nm.cancel(HEADS_UP_ID)
    val ringing = a.copy(phase = Phase.RINGING)
    stored = ringing
    post(ringing, loud = true)
    // The cycle counts from when it actually rang, so an alarm delivered late still rings fully.
    setStep(maxOf(a.request.at, now()), RingCycle.RING_MS)
  }

  /** The next phase of the ring cycle that started at `base`, as RingCycle.step. */
  fun step(base: Long) {
    val a = stored ?: return
    when (a.phase) {
      Phase.RINGING -> {
        stored = a.copy(phase = Phase.REPEAT_WAIT)
        post(a, loud = false)
        setStep(base, RingCycle.REPEAT_AT_MS)
      }
      Phase.REPEAT_WAIT -> {
        stored = a.copy(phase = Phase.REPEATING)
        post(a, loud = true)
        setStep(base, RingCycle.MISSED_AT_MS)
      }
      Phase.REPEATING -> missed(a)
      Phase.WAITING, Phase.MISSED -> Unit
    }
  }

  /** Nobody stopped it: the quiet notice that says how long ago it was time, opening the start link. */
  fun missed(a: StoredStartAlarm) {
    am.cancel(stepOperation(0L))
    stored = a.copy(phase = Phase.MISSED)
    Channels.ensure(context)
    val text = AlarmWords.missedText(a.request.title, a.request.body, a.request.at, now())
    val n = Notification.Builder(context, Channels.MISSED)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setCategory(Notification.CATEGORY_REMINDER)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setWhen(a.request.at)
      .setShowWhen(true)
      .setAutoCancel(true)
      .setContentIntent(PendingIntent.getActivity(context, REQUEST_MISSED, linkIntent(context, "start"), FLAGS))
      .build()
    nm.notify(NOTIFICATION_ID, n)
  }

  private fun setAlarms(r: StartAlarmRequest) {
    if (AlarmScheduler.canScheduleExact(context)) {
      val show = PendingIntent.getActivity(context, REQUEST_SHOW, linkIntent(context, "start"), FLAGS)
      am.setAlarmClock(AlarmManager.AlarmClockInfo(r.at, show), ringOperation())
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, ringOperation())
    }
    val h = r.headsUpAt
    if (h != null && h > now()) exact(h, headsUpOperation())
  }

  private fun setStep(base: Long, afterMs: Long) = exact(base + afterMs, stepOperation(base))

  private fun exact(at: Long, op: PendingIntent) {
    if (AlarmScheduler.canScheduleExact(context)) {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op)
    }
  }

  private fun post(a: StoredStartAlarm, loud: Boolean) {
    Channels.ensure(context)
    val exact = AlarmScheduler.canScheduleExact(context)
    val channel = when {
      !loud -> Channels.MISSED
      exact -> Channels.ALARM
      else -> Channels.ALERT
    }
    val screen = Intent(context, StartAlarmActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
    val b = Notification.Builder(context, channel)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(a.request.title)
      .setContentText(a.request.body)
      .setStyle(Notification.BigTextStyle().bigText(a.request.body))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setWhen(a.request.at)
      .setShowWhen(true)
      .setOngoing(loud)
      .setAutoCancel(false)
      .setContentIntent(PendingIntent.getActivity(context, REQUEST_CONTENT, screen, FLAGS))
    if (loud && exact) b.setFullScreenIntent(PendingIntent.getActivity(context, REQUEST_SCREEN, screen, FLAGS), true)
    b.addAction(Notification.Action.Builder(null as Icon?, OPEN, StartAlarmActivity.openIntent(context, REQUEST_OPEN)).build())
    val stop = Intent(context, StartAlarmReceiver::class.java).setAction(ACTION_STOP)
    b.addAction(Notification.Action.Builder(null as Icon?, STOP, PendingIntent.getBroadcast(context, REQUEST_STOP, stop, FLAGS)).build())
    val n = b.build()
    if (loud && channel == Channels.ALARM) n.flags = n.flags or Notification.FLAG_INSISTENT
    nm.notify(NOTIFICATION_ID, n)
  }

  private fun ringOperation() = broadcast(ACTION_RING, REQUEST_RING)

  private fun headsUpOperation() = broadcast(ACTION_HEADS_UP, REQUEST_HEADS_UP)

  /** One pending step at a time: the extra changes, the intent's identity does not. */
  private fun stepOperation(base: Long): PendingIntent = PendingIntent.getBroadcast(
    context,
    REQUEST_STEP,
    Intent(context, StartAlarmReceiver::class.java).setAction(ACTION_STEP).putExtra(EXTRA_BASE, base),
    FLAGS,
  )

  private fun broadcast(action: String, request: Int): PendingIntent =
    PendingIntent.getBroadcast(context, request, Intent(context, StartAlarmReceiver::class.java).setAction(action), FLAGS)

  companion object {
    const val ACTION_RING = "au.com.designandinspire.doughplanner.alarm.START_RING"
    const val ACTION_HEADS_UP = "au.com.designandinspire.doughplanner.alarm.START_HEADS_UP"
    const val ACTION_STEP = "au.com.designandinspire.doughplanner.alarm.START_STEP"
    const val ACTION_STOP = "au.com.designandinspire.doughplanner.alarm.START_STOP"
    const val EXTRA_BASE = "base"
    const val NOTIFICATION_ID = 4001
    const val HEADS_UP_ID = 4002
    const val OPEN = "Open"
    const val STOP = "Stop"

    private const val KEY = "start_alarm"
    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    private const val REQUEST_RING = 4000
    private const val REQUEST_HEADS_UP = 4001
    private const val REQUEST_STEP = 4002
    private const val REQUEST_SHOW = 4003
    private const val REQUEST_CONTENT = 4004
    private const val REQUEST_SCREEN = 4005
    private const val REQUEST_OPEN = 4006
    private const val REQUEST_STOP = 4007
    private const val REQUEST_MISSED = 4008
    private const val REQUEST_HEADS_UP_OPEN = 4009

    /** contracts/start-alarm-module.md: `doughplanner://start` or `doughplanner://schedule`. */
    fun linkIntent(context: Context, path: String): Intent =
      Intent(Intent.ACTION_VIEW, Uri.parse("doughplanner://$path"))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    private fun JSONObject.optLongOrNull(name: String): Long? = if (has(name) && !isNull(name)) getLong(name) else null

    private fun toJson(a: StoredStartAlarm) = JSONObject()
      .put("at", a.request.at).put("title", a.request.title).put("body", a.request.body)
      .put("headsUpAt", a.request.headsUpAt ?: JSONObject.NULL).put("headsUpText", a.request.headsUpText ?: JSONObject.NULL)
      .put("phase", a.phase.wire)

    private fun fromJson(text: String): StoredStartAlarm {
      val o = JSONObject(text)
      val headsUpText = if (o.has("headsUpText") && !o.isNull("headsUpText")) o.getString("headsUpText") else null
      return StoredStartAlarm(
        StartAlarmRequest(o.getLong("at"), o.getString("title"), o.getString("body"), o.optLongOrNull("headsUpAt"), headsUpText),
        Phase.of(o.getString("phase")),
      )
    }
  }
}
