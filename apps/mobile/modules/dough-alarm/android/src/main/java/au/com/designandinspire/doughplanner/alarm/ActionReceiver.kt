package au.com.designandinspire.doughplanner.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock

// Spec 008 T050 (research R7, FR-011, FR-022, contracts/alarm-module.md guarantees 3 and 4): Done
// and 5 more minutes on an alarm, without starting JavaScript. Done starts the next rest at the
// tap with the one rule the module evaluates itself, the engine's clamp
// (alarmAt = clamp(target ?? now + minMs, now + minMs, now + maxMs)), checked against the engine's
// vectors in ActionReceiverTest. The app replays the journal when it next runs.
class AlarmActions(
  private val context: Context,
  private val store: Store = Store(context),
  private val now: () -> Long = DoughClock.now,
) {
  private val scheduler = AlarmScheduler(context, store, now)

  /** Done on the alarm of `stepId` (or of whichever rest is stored): starts chain[0] now. */
  fun done(stepId: String? = null) {
    val rest = store.scheduledRest ?: throw AlarmError("E_NO_REST", "no rest is running")
    if (stepId != null && rest.stepId != stepId) throw AlarmError("E_NO_REST", "the rest $stepId is no longer running")
    val chain = store.chain
    val link = chain.firstOrNull()
    if (!rest.nextIsRest || link == null) throw AlarmError("E_NO_REST", "no rest follows ${rest.stepId}")
    val t = now()
    scheduler.schedule(
      RestRequest(
        stepId = link.stepId,
        startedAt = t,
        alarmAt = clamp(link.target ?: (t + link.minMs), t + link.minMs, t + link.maxMs),
        title = link.title,
        body = link.body,
        countdownText = link.countdownText,
        nextIsRest = link.nextIsRest,
        snoozeMaxAt = if (link.ranged) t + link.maxMs else null,
      ),
      chain.drop(1),
    )
    Journal.append(store, "done", rest.stepId, t)
  }

  /** 5 more minutes: the alarm moves 5 minutes on, within the rest's longest length. */
  fun snooze(stepId: String): Long {
    val rest = store.scheduledRest
    if (rest == null || rest.stepId != stepId) throw AlarmError("E_NO_REST", "the rest $stepId is not running")
    if (!RingCycle.snoozeOffered(rest)) throw AlarmError("E_SNOOZE_LIMIT", "5 more minutes would pass the longest rest")
    val t = now()
    val at = rest.alarmAt + RingCycle.SNOOZE_MS
    RingCycle(context, store, now).silence()
    val moved = rest.copy(alarmAt = at, alarmElapsed = SystemClock.elapsedRealtime() + (at - t), phase = Phase.WAITING)
    store.scheduledRest = moved
    scheduler.setAlarm(stepId, at)
    Countdown(context, store, now).post(moved)
    Journal.append(store, "snooze", stepId, t, at)
    return at
  }

  companion object {
    fun clamp(aim: Long, min: Long, max: Long): Long = minOf(max, maxOf(min, aim))
  }
}

class ActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val stepId = intent.getStringExtra(EXTRA_STEP_ID)
    try {
      when (intent.action) {
        ACTION_DONE -> AlarmActions(context).done(stepId)
        ACTION_SNOOZE -> if (stepId != null) AlarmActions(context).snooze(stepId)
      }
    } catch (_: AlarmError) {
      // The alarm was for a rest that has moved on (Done in the app, or a stale notification).
    }
  }

  companion object {
    const val ACTION_DONE = "au.com.designandinspire.doughplanner.alarm.DONE"
    const val ACTION_SNOOZE = "au.com.designandinspire.doughplanner.alarm.SNOOZE"
    const val EXTRA_STEP_ID = "stepId"

    fun intent(context: Context, action: String, stepId: String): Intent =
      Intent(context, ActionReceiver::class.java).setAction(action).putExtra(EXTRA_STEP_ID, stepId)
  }
}
