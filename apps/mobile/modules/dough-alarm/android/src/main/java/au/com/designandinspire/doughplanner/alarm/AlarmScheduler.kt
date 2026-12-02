package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.provider.Settings

/** A rejection the JavaScript side sees as its code (contracts/alarm-module.md, Errors). */
class AlarmError(val code: String, message: String) : Exception(message)

/** What the app asks for; the scheduler adds the clock bookkeeping and the phase. */
data class RestRequest(
  val stepId: String,
  val startedAt: Long,
  val alarmAt: Long,
  val title: String,
  val body: String,
  val countdownText: String,
  val nextIsRest: Boolean,
  val snoozeMaxAt: Long?,
)

// Spec 008 T040 (research R4): one rest alarm at a time. With exact alarms allowed it is an
// alarm-clock alarm (exempt from Doze and battery savers, shown like the clock app's), whose
// show-intent opens the app on the step; without, an inexact alarm that still fires while idle.
// Story 2: scheduling also stops any ringing and posts the lock-screen countdown (Countdown.kt).
class AlarmScheduler(
  private val context: Context,
  private val store: Store = Store(context),
  private val now: () -> Long = System::currentTimeMillis,
) {
  private val alarmManager = context.getSystemService(AlarmManager::class.java)

  fun canScheduleExact(): Boolean = canScheduleExact(context)

  /** Replaces any previous rest alarm, its ringing and chain; posts the countdown (research R11). */
  fun schedule(rest: RestRequest, chain: List<ChainLink>) {
    if (rest.alarmAt < rest.startedAt) throw AlarmError("E_INVALID", "alarmAt is before startedAt")
    if (chain.any { it.minMs > it.maxMs || it.minMs < 0 }) throw AlarmError("E_INVALID", "a chained rest has minMs > maxMs")
    alarmManager.cancel(operation())
    RingCycle(context, store, now).silence()
    val scheduled = ScheduledRest(
      stepId = rest.stepId,
      startedAt = rest.startedAt,
      alarmAt = rest.alarmAt,
      alarmElapsed = SystemClock.elapsedRealtime() + (rest.alarmAt - now()),
      bootCount = bootCount(),
      title = rest.title,
      body = rest.body,
      countdownText = rest.countdownText,
      nextIsRest = rest.nextIsRest,
      snoozeMaxAt = rest.snoozeMaxAt,
      phase = Phase.WAITING,
    )
    store.scheduledRest = scheduled
    store.chain = chain
    setAlarm(rest.stepId, rest.alarmAt)
    Countdown(context, store, now).post(scheduled)
  }

  /** Sets the stored rest's alarm again (after boot or a clock change, or a snooze). */
  fun setAlarm(stepId: String, at: Long) {
    if (canScheduleExact()) {
      alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(at, showIntent(stepId)), operation())
    } else {
      alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation())
    }
  }

  /** The alarm, its ringing, the countdown, the stored rest and its chain. The journal stays. */
  fun cancel() {
    alarmManager.cancel(operation())
    RingCycle(context, store, now).silence()
    Countdown(context, store, now).cancel()
    store.scheduledRest = null
    store.chain = emptyList()
  }

  // Story 7 (T077, T078): restore after a restart, update or clock change, and cancel everything.

  /**
   * BootReceiver: a waiting rest is set again at its alarm time; one already past after a restart
   * or update is missed (FR-034). A ring cut short by a restart (its later steps are gone with the
   * boot) is missed too. After a clock change a past alarm is set anyway, so it rings now.
   */
  fun restore(afterRestart: Boolean) {
    val rest = store.scheduledRest ?: return
    val t = now()
    val boot = bootCount()
    when (rest.phase) {
      Phase.WAITING -> if (rest.alarmAt > t || !afterRestart) {
        val again = rest.copy(alarmElapsed = SystemClock.elapsedRealtime() + (rest.alarmAt - t), bootCount = boot)
        store.scheduledRest = again
        setAlarm(rest.stepId, rest.alarmAt)
        if (rest.alarmAt > t) Countdown(context, store, now).post(again)
      } else {
        Countdown(context, store, now).cancel()
        RingCycle(context, store, now).missed(rest)
      }
      Phase.RINGING, Phase.REPEAT_WAIT, Phase.REPEATING -> if (rest.bootCount != boot) {
        RingCycle(context, store, now).silence()
        RingCycle(context, store, now).missed(rest.copy(bootCount = boot))
      }
      Phase.MISSED -> Unit
    }
  }

  /** New plan / Clear saved data (FR-035): every alarm, ring, reminder and notification of the app. */
  fun cancelAll() {
    cancel()
    InAppRinger.stop()
    Reminders(context, store, now).cancel()
    WorkTimer(context, now = now).cancel() // spec 010
    StartAlarm(context, now).cancel() // spec 011
    store.cancelAll()
    context.getSystemService(NotificationManager::class.java).cancelAll()
  }

  private fun operation(): PendingIntent = PendingIntent.getBroadcast(
    context,
    REQUEST_ALARM,
    Intent(context, AlarmReceiver::class.java).setAction(AlarmReceiver.ACTION_ALARM),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )

  private fun showIntent(stepId: String): PendingIntent = PendingIntent.getActivity(
    context,
    REQUEST_SHOW,
    stepIntent(context, stepId),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )

  private fun bootCount(): Int = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0)

  companion object {
    private const val REQUEST_ALARM = 1
    private const val REQUEST_SHOW = 2

    fun canScheduleExact(context: Context): Boolean =
      Build.VERSION.SDK_INT < Build.VERSION_CODES.S || context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

    /** contracts/deep-links.md: opens the app on the step. */
    fun stepIntent(context: Context, stepId: String): Intent =
      Intent(Intent.ACTION_VIEW, Uri.parse("doughplanner://step/$stepId"))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
  }
}
