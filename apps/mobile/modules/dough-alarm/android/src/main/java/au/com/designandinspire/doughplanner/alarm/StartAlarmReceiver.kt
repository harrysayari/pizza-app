package au.com.designandinspire.doughplanner.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// Spec 011: the start alarm's own alarms (StartAlarm.kt): the ring, the heads-up, the ring cycle's
// steps, and Stop on its notification.
class StartAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val alarm = StartAlarm(context)
    when (intent.action) {
      StartAlarm.ACTION_RING -> alarm.ring()
      StartAlarm.ACTION_HEADS_UP -> alarm.headsUp()
      StartAlarm.ACTION_STEP -> alarm.step(intent.getLongExtra(StartAlarm.EXTRA_BASE, 0L))
      StartAlarm.ACTION_STOP -> alarm.cancel()
    }
  }
}
