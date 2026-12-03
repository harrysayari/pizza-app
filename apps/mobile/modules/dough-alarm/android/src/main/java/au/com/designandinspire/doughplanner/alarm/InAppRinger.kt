package au.com.designandinspire.doughplanner.alarm

import android.app.ActivityManager
import android.app.KeyguardManager
import android.content.Context
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator

// Spec 008 FR-025: when a rest ends while the app is on screen, it rings there, whatever the
// permissions: the phone's alarm sound on the alarm stream, repeating, with vibration. The app on
// screen takes over from the alarm notification, so only one of them rings.
object InAppRinger {
  private var ringtone: Ringtone? = null
  private var vibrator: Vibrator? = null

  val isRinging: Boolean
    @Synchronized get() = ringtone != null || vibrator != null

  /**
   * Whether the cook can see the app: its process in the foreground, the screen on and not locked.
   * The step screen's ticker keeps running for a while after Home and lock; without this it would
   * start a ring Android mutes in the background and quiet the phone's alarm (found in the spec 008
   * T083 rehearsal). Replaceable in tests.
   */
  @Volatile
  var onScreen: (Context) -> Boolean = ::appOnScreen

  private fun appOnScreen(context: Context): Boolean {
    val info = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(info)
    val power = context.getSystemService(PowerManager::class.java)
    val keyguard = context.getSystemService(KeyguardManager::class.java)
    return info.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND &&
      power?.isInteractive != false && keyguard?.isKeyguardLocked != true
  }

  /** FR-025: rings in the app only while it is on screen; otherwise the phone's alarm rings. */
  @Synchronized
  fun start(context: Context) {
    if (!onScreen(context)) return
    stop()
    RingCycle(context).silence()
    WorkTimer(context).silence() // spec 010: one ring at a time
    val uri = RingtoneManager.getActualDefaultRingtoneUri(context, RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
    ringtone = RingtoneManager.getRingtone(context, uri)?.apply {
      audioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
      isLooping = true
      play()
    }
    vibrator = context.getSystemService(Vibrator::class.java)?.takeIf { it.hasVibrator() }?.apply {
      vibrate(VibrationEffect.createWaveform(longArrayOf(0, 600, 400), 0))
    }
  }

  @Synchronized
  fun stop() {
    ringtone?.stop()
    ringtone = null
    vibrator?.cancel()
    vibrator = null
  }
}
