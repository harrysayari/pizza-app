package au.com.designandinspire.doughplanner.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.RingtoneManager

// Spec 008 research R4, R5 and R11: the module's notification channels. The alarm channel plays the
// phone's alarm sound with alarm audio attributes, so Do Not Disturb and silent mode treat it the
// way they treat the clock app's alarms (FR-020). Creating a channel again keeps the cook's settings
// and only updates its name and description. Rests (spec 008), hands-on timers (spec 010) and the
// start alarm (spec 011) share these channels, so their names say "alarm", not "rest".
object Channels {
  /** Exact alarms allowed: rings like a clock alarm, over the lock screen. */
  const val ALARM = "rest-alarm"

  /** Exact alarms not allowed: a plain alert that follows the phone's sound settings. */
  const val ALERT = "rest-alert"

  /** The silent lock-screen countdown while a rest or a hands-on timer runs. */
  const val COUNTDOWN = "rest-countdown"

  /** Quiet: between the two rings, and the notice left when nobody stopped an alarm. */
  const val MISSED = "rest-missed"

  /** Spec 011: the start alarm's heads-up, 30 minutes before the start time. */
  const val REMINDER = "start-reminder"

  private val VIBRATION = longArrayOf(0, 600, 400, 600)

  fun ensure(context: Context) {
    val nm = context.getSystemService(NotificationManager::class.java)
    val alarm = NotificationChannel(ALARM, "Alarms", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings over the lock screen when a rest or a timer is over, or it is time to start."
      setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
      )
      enableVibration(true)
      vibrationPattern = VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val alert = NotificationChannel(ALERT, "Alerts instead of alarms", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Used when the phone does not allow exact alarms."
      enableVibration(true)
      vibrationPattern = VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val countdown = NotificationChannel(COUNTDOWN, "Countdown", NotificationManager.IMPORTANCE_LOW).apply {
      description = "Shows the time left while a rest or a timer runs."
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val missed = NotificationChannel(MISSED, "Missed alarms", NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = "A quiet note when an alarm rang and nobody stopped it."
      setSound(null, null)
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val reminder = NotificationChannel(REMINDER, "Heads-up to start your dough", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "30 minutes before the start alarm of a bake that was too far away to start."
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    nm.createNotificationChannels(listOf(alarm, alert, countdown, missed, reminder))
  }
}
