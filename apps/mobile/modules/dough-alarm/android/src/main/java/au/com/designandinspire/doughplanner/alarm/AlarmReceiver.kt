package au.com.designandinspire.doughplanner.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// Spec 008 T040: receives the rest alarm. For now it records that the rest's time came (journal
// "rang") so the app shows it when opened; Story 2 (T048) makes it ring over the lock screen.
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != ACTION_ALARM) return
    val store = Store(context)
    val rest = store.scheduledRest ?: return
    store.scheduledRest = rest.copy(phase = Phase.RINGING)
    store.appendJournal("rang", rest.stepId, System.currentTimeMillis())
    DoughAlarmModule.journalChanged(context)
  }

  companion object {
    const val ACTION_ALARM = "au.com.designandinspire.doughplanner.alarm.REST_OVER"
  }
}
