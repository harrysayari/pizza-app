package au.com.designandinspire.doughplanner.alarm

import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

// Spec 008: the dough-alarm module (contracts/alarm-module.md). Story 1 (T040): permissions read,
// scheduleRest, cancelRest, cancelAll, and ringing while the app is on screen. Story 2 adds the
// ring cycle, the alarm screen, Done and 5 more minutes on the alarm, the countdown and the journal.

class RestRecord : Record {
  @Field val stepId: String = ""
  @Field val startedAt: Double = 0.0
  @Field val alarmAt: Double = 0.0
  @Field val title: String = ""
  @Field val body: String = ""
  @Field val countdownText: String = ""
  @Field val nextIsRest: Boolean = false
  @Field val snoozeMaxAt: Double? = null
}

class ChainRecord : Record {
  @Field val stepId: String = ""
  @Field val target: Double? = null
  @Field val minMs: Double = 0.0
  @Field val maxMs: Double = 0.0
  @Field val title: String = ""
  @Field val body: String = ""
  @Field val countdownText: String = ""
  @Field val nextIsRest: Boolean = false
  @Field val ranged: Boolean = false
}

class DoughAlarmModule : Module() {
  private val context: Context get() = requireNotNull(appContext.reactContext) { "no React context" }

  override fun definition() = ModuleDefinition {
    Name("DoughAlarm")

    AsyncFunction("getPermissions") { permissions(context) }

    AsyncFunction("scheduleRest") { rest: RestRecord, chain: List<ChainRecord> ->
      try {
        AlarmScheduler(context).schedule(
          RestRequest(
            rest.stepId, rest.startedAt.toLong(), rest.alarmAt.toLong(), rest.title, rest.body, rest.countdownText,
            rest.nextIsRest, rest.snoozeMaxAt?.toLong(),
          ),
          chain.map {
            ChainLink(it.stepId, it.target?.toLong(), it.minMs.toLong(), it.maxMs.toLong(), it.title, it.body, it.countdownText, it.nextIsRest, it.ranged)
          },
        )
      } catch (e: AlarmError) {
        throw CodedException(e.code, e.message, null)
      }
    }

    AsyncFunction("cancelRest") { AlarmScheduler(context).cancel() }

    AsyncFunction("cancelAll") {
      AlarmScheduler(context).cancel()
      InAppRinger.stop()
      Store(context).cancelAll()
    }

    AsyncFunction("ringInApp") { InAppRinger.start(context) }

    AsyncFunction("stopRing") { InAppRinger.stop() }
  }

  companion object {
    fun permissions(context: Context): Map<String, Any> {
      val notificationsOn = context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()
      val asked = Build.VERSION.SDK_INT < 33 ||
        context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED
      val nm = context.getSystemService(NotificationManager::class.java)
      return mapOf(
        "notifications" to if (notificationsOn && asked) "granted" else if (notificationsOn) "not-asked" else "denied",
        "exactAlarms" to AlarmScheduler(context).canScheduleExact(),
        "fullScreen" to (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent()),
      )
    }

    /** Story 2 (T052) tells the running app; until then the app reads the journal when opened. */
    fun journalChanged(@Suppress("UNUSED_PARAMETER") context: Context) = Unit
  }
}
