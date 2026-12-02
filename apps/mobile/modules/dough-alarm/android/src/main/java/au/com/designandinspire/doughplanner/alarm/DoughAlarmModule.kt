package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.lang.ref.WeakReference

// Spec 008: the dough-alarm module (contracts/alarm-module.md). Story 1 (T040): permissions read,
// scheduleRest, cancelRest, cancelAll, and ringing while the app is on screen. Story 2 adds the
// ring cycle, the alarm screen, Done and 5 more minutes on the alarm, the countdown and the journal
// (T050 snooze, T052 readJournal, clearJournal and the "onJournal" event behind addJournalListener).
// Story 5 (T067): requestNotifications and the three settings pages (AlarmPermissions.kt).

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

class ReminderRecord : Record {
  @Field val id: String = ""
  @Field val at: Double = 0.0
  @Field val text: String = ""
}

class DoughAlarmModule : Module() {
  private val context: Context get() = requireNotNull(appContext.reactContext) { "no React context" }

  override fun definition() = ModuleDefinition {
    Name("DoughAlarm")

    Events(JOURNAL_EVENT)

    OnCreate { current = WeakReference(this@DoughAlarmModule) }

    OnDestroy { if (current?.get() === this@DoughAlarmModule) current = null }

    AsyncFunction("getPermissions") { permissions(context) }

    // Story 5 (T067): the phone's alert prompt on Android 13 and later, then the new permissions.
    AsyncFunction("requestNotifications") { promise: Promise ->
      val manager = appContext.permissions
      if (!AlarmPermissions.needsPrompt(context) || manager == null) {
        promise.resolve(permissions(context))
        return@AsyncFunction
      }
      manager.askForPermissions({ _ ->
        AlarmPermissions.markAsked(context)
        promise.resolve(permissions(context))
      }, AlarmPermissions.POST_NOTIFICATIONS)
    }

    AsyncFunction("openExactAlarmSettings") { AlarmPermissions.openExactAlarmSettings(context) }

    AsyncFunction("openFullScreenSettings") { AlarmPermissions.openFullScreenSettings(context) }

    AsyncFunction("openNotificationSettings") { AlarmPermissions.openNotificationSettings(context) }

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

    AsyncFunction("snooze") { stepId: String ->
      try {
        AlarmActions(context).snooze(stepId).toDouble()
      } catch (e: AlarmError) {
        throw CodedException(e.code, e.message, null)
      }
    }

    AsyncFunction("cancelRest") { AlarmScheduler(context).cancel() }

    // Story 6 (T072, FR-030): the too-early reminders.
    AsyncFunction("scheduleReminders") { items: List<ReminderRecord> ->
      Reminders(context).schedule(items.map { Reminder(it.id, it.at.toLong(), it.text) })
    }

    AsyncFunction("cancelReminders") { Reminders(context).cancel() }

    // Spec 011: the start alarm of a too-early plan (StartAlarm.kt).
    AsyncFunction("scheduleStartAlarm") { alarm: StartAlarmRecord -> StartAlarm(context).schedule(alarm.toRequest()) }

    AsyncFunction("cancelStartAlarm") { StartAlarm(context).cancel() }

    // FR-035: alarm, ringing, countdown, chain, reminders and every notification of the app.
    AsyncFunction("cancelAll") { AlarmScheduler(context).cancelAll() }

    AsyncFunction("ringInApp") { InAppRinger.start(context) }

    AsyncFunction("stopRing") {
      InAppRinger.stop()
      RingCycle(context).silence()
    }

    // Spec 010: the hands-on step timer (WorkTimer.kt, contracts/work-timer-module.md).
    AsyncFunction("scheduleWorkTimer") { timer: WorkTimerRecord ->
      try {
        WorkTimer(context).schedule(timer.toRequest())
      } catch (e: AlarmError) {
        throw CodedException(e.code, e.message, null)
      }
    }

    AsyncFunction("cancelWorkTimer") { WorkTimer(context).cancel() }

    AsyncFunction("readJournal") { afterSeq: Double -> Store(context).readJournal(afterSeq.toLong()).map(::entryMap) }

    AsyncFunction("clearJournal") { uptoSeq: Double -> Store(context).clearJournal(uptoSeq.toLong()) }
  }

  companion object {
    const val JOURNAL_EVENT = "onJournal"

    /** The module while the app's JavaScript runs; receivers tell it about new journal entries. */
    @Volatile
    private var current: WeakReference<DoughAlarmModule>? = null

    fun entryMap(e: JournalEntry): Map<String, Any?> {
      val m = mutableMapOf<String, Any?>("seq" to e.seq.toDouble(), "type" to e.type, "stepId" to e.stepId, "at" to e.at.toDouble())
      if (e.alarmAt != null) m["alarmAt"] = e.alarmAt.toDouble()
      return m
    }

    fun permissions(context: Context): Map<String, Any> = AlarmPermissions.read(context)

    /** Tells the running app (addJournalListener); a closed app reads the journal when opened. */
    fun journalChanged(entry: JournalEntry) {
      try {
        current?.get()?.sendEvent(JOURNAL_EVENT, entryMap(entry))
      } catch (_: Exception) {
        // The JavaScript side went away; it reads the journal when it starts again.
      }
    }
  }
}
