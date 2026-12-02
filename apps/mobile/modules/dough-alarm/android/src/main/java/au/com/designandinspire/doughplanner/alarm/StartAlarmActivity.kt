package au.com.designandinspire.doughplanner.alarm

import android.app.Activity
import android.app.KeyguardManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView

// Spec 011 FR-009: the start alarm's screen over the lock screen, on the rest alarm's layout
// (activity_alarm.xml): "Time to start your pizza dough." and what the first step is, with Open (the
// main button: the app on step 1 through `doughplanner://start`) and Stop. Either forgets the alarm.
// Native, so it shows at once with the app closed; one light theme, as the rest alarm's screen.
class StartAlarmActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (intent?.action == ACTION_OPEN) {
      openApp(dismissKeyguard = false)
      return
    }
    showOverLockScreen()
    setContentView(R.layout.activity_alarm)
    bind()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (intent.action == ACTION_OPEN) openApp(dismissKeyguard = false) else bind()
  }

  private fun bind() {
    val a = StartAlarm(this).stored
    if (a == null || a.phase == Phase.WAITING) {
      finish()
      return
    }
    findViewById<TextView>(R.id.alarm_title).text = a.request.title
    findViewById<TextView>(R.id.alarm_body).text = a.request.body
    findViewById<Button>(R.id.alarm_snooze).visibility = View.GONE
    findViewById<Button>(R.id.alarm_done).apply {
      visibility = View.VISIBLE
      setText(R.string.start_alarm_open)
      contentDescription = getString(R.string.start_alarm_open)
      setOnClickListener { openApp(dismissKeyguard = true) }
    }
    findViewById<Button>(R.id.alarm_open).apply {
      setText(R.string.start_alarm_stop)
      contentDescription = getString(R.string.start_alarm_stop)
      setOnClickListener {
        StartAlarm(this@StartAlarmActivity).cancel()
        finish()
      }
    }
  }

  /** Stops the ringing, forgets the alarm and opens the app on step 1. */
  private fun openApp(dismissKeyguard: Boolean) {
    StartAlarm(this).cancel()
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (dismissKeyguard && keyguard?.isKeyguardLocked == true) keyguard.requestDismissKeyguard(this, null)
    startActivity(StartAlarm.linkIntent(this, "start"))
    finish()
  }

  @Suppress("DEPRECATION")
  private fun showOverLockScreen() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
  }

  companion object {
    const val ACTION_OPEN = "au.com.designandinspire.doughplanner.alarm.START_OPEN"

    /** The notification's Open: through this activity, so the ringing stops before the app opens. */
    fun openIntent(context: Context, request: Int): PendingIntent = PendingIntent.getActivity(
      context,
      request,
      Intent(context, StartAlarmActivity::class.java).setAction(ACTION_OPEN).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}
