package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import org.robolectric.Shadows.shadowOf
import org.robolectric.shadows.ShadowAlarmManager

// Spec 008 Story 2 tests: the poolish rests as the app sends them (contracts/alarm-copy.md), and
// helpers to fire the module's alarms the way AlarmManager would.

const val MINUTE = 60_000L
const val HOUR = 60 * MINUTE

fun openRest(startedAt: Long) = RestRequest(
  stepId = "poolish-rest-open", startedAt = startedAt, alarmAt = startedAt + 15 * MINUTE, title = "Uncovered rest is over.",
  body = "Next: seal it and rest 1 hour.", countdownText = "Rest uncovered", nextIsRest = true, snoozeMaxAt = null,
)

val sealedLink = ChainLink(
  stepId = "poolish-rest-sealed", target = null, minMs = HOUR, maxMs = HOUR, title = "Sealed rest is over.",
  body = "Next: put it in the fridge.", countdownText = "Seal it and rest", nextIsRest = true, ranged = false,
)

fun fridgeLink(target: Long?) = ChainLink(
  stepId = "poolish-fridge", target = target, minMs = 16 * HOUR, maxMs = 24 * HOUR, title = "Fridge rest is over.",
  body = "Next: take the poolish out of the fridge.", countdownText = "Into the fridge", nextIsRest = true, ranged = true,
)

fun fridgeRest(startedAt: Long, alarmAt: Long) = RestRequest(
  stepId = "poolish-fridge", startedAt = startedAt, alarmAt = alarmAt, title = "Fridge rest is over.",
  body = "Next: take the poolish out of the fridge.", countdownText = "Into the fridge", nextIsRest = true,
  snoozeMaxAt = startedAt + 24 * HOUR,
)

fun proofRest(startedAt: Long) = RestRequest(
  stepId = "final-proof", startedAt = startedAt, alarmAt = startedAt + HOUR, title = "Your dough balls are ready.",
  body = "Your dough is ready to bake.", countdownText = "Cover and rest", nextIsRest = false, snoozeMaxAt = startedAt + 2 * HOUR,
)

fun Context.alarmManager(): ShadowAlarmManager = shadowOf(getSystemService(AlarmManager::class.java))

fun Context.notifications(): NotificationManager = getSystemService(NotificationManager::class.java)

/** The intent of the latest alarm set with this action, or null. */
fun Context.alarmIntent(action: String): Intent? =
  alarmManager().scheduledAlarms.map { shadowOf(it.operation).savedIntent }.lastOrNull { it.action == action }

fun Context.alarmTimes(action: String): List<Long> =
  alarmManager().scheduledAlarms.filter { shadowOf(it.operation).savedIntent.action == action }.map { it.triggerAtMs }

/** Delivers the latest alarm with this action to AlarmReceiver. */
fun Context.fire(action: String) {
  val intent = requireNotNull(alarmIntent(action)) { "no alarm set for $action" }
  AlarmReceiver().onReceive(this, intent)
}

fun Notification.title(): String? = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()

fun Notification.text(): String? = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()

fun Notification.insistent(): Boolean = flags and Notification.FLAG_INSISTENT != 0

fun Notification.actionTitles(): List<String> = (actions ?: emptyArray()).map { it.title.toString() }
