package au.com.designandinspire.doughplanner.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// Spec 008 T040, T048: the module's alarms. The rest's alarm starts the ring cycle (RingCycle.kt),
// whose steps come back here, as does the countdown's midnight refresh. (Spec 008's too-early
// reminders were replaced by the start alarm of spec 011, StartAlarm.kt.)
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      ACTION_ALARM -> RingCycle(context).ring()
      RingCycle.ACTION_STEP -> {
        val stepId = intent.getStringExtra(RingCycle.EXTRA_STEP_ID) ?: return
        RingCycle(context).step(stepId, intent.getLongExtra(RingCycle.EXTRA_BASE, 0L))
      }
      Countdown.ACTION_REFRESH -> Countdown(context).refresh()
    }
  }

  companion object {
    const val ACTION_ALARM = "au.com.designandinspire.doughplanner.alarm.REST_OVER"
  }
}
