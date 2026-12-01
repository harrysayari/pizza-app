package au.com.designandinspire.doughplanner.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.RingtoneManager

// Spec 008 research R4, R5 and R11: the module's notification channels. The alarm channel plays the
// phone's alarm sound with alarm audio attributes, so Do Not Disturb and silent mode treat it the
// way they treat the clock app's alarms (FR-020). Creating a channel again changes nothing.
object Channels {
  /** Exact alarms allowed: rings like a clock alarm, over the lock screen. */
  const val ALARM = "rest-alarm"

  /** Exact alarms not allowed: a plain alert that follows the phone's sound settings. */
  const val ALERT = "rest-alert"

  /** The silent lock-screen countdown while a rest runs. */
  const val COUNTDOWN = "rest-countdown"

  /** Quiet: between the two rings, and the notice left when nobody stopped the alarm. */
  const val MISSED = "rest-missed"

  /** Story 6: the two too-early reminders to come back and start the dough. */
  const val REMINDER = "start-reminder"

  private val VIBRATION = longArrayOf(0, 600, 400, 600)

  fun ensure(context: Context) {
    val nm = context.getSystemService(NotificationManager::class.java)
    val alarm = NotificationChannel(ALARM, "Alarms when a rest is over", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings over the lock screen when a rest is over."
      setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
      )
      enableVibration(true)
      vibrationPattern = VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val alert = NotificationChannel(ALERT, "Alerts when a rest is over", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Used when the phone does not allow exact alarms."
      enableVibration(true)
      vibrationPattern = VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val countdown = NotificationChannel(COUNTDOWN, "Rest countdown", NotificationManager.IMPORTANCE_LOW).apply {
      description = "Shows the time left while a rest runs."
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val missed = NotificationChannel(MISSED, "Rests that are over", NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = "A quiet note when a rest is over and nobody stopped the alarm."
      setSound(null, null)
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val reminder = NotificationChannel(REMINDER, "Reminders to start your dough", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "When a bake is too far away to start now: when to come back and start."
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    nm.createNotificationChannels(listOf(alarm, alert, countdown, missed, reminder))
  }
}
