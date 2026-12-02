package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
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

  @Synchronized
  fun start(context: Context) {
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
