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

// Spec 010 (FR-005, FR-007): the hands-on timer's alarm screen over the lock screen, on the rest
// alarm screen's layout (activity_alarm.xml) and light theme. It says what time is up and that the
// cook taps Done when the step is finished, and offers Stop (the layout's primary button) and Open
// (the app on the step). Never Done or 5 more minutes: the alarm marks nothing done.
class WorkAlarmActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (intent?.action == ACTION_OPEN) {
      openApp(intent.getStringExtra(EXTRA_STEP_ID), dismissKeyguard = false)
      return
    }
    showOverLockScreen()
    setContentView(R.layout.activity_alarm)
    bind()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (intent.action == ACTION_OPEN) openApp(intent.getStringExtra(EXTRA_STEP_ID), dismissKeyguard = false) else bind()
  }

  private fun bind() {
    val t = WorkTimerStore(this).timer
    if (t == null || t.phase == Phase.WAITING) {
      finish()
      return
    }
    findViewById<TextView>(R.id.alarm_title).text = t.title
    findViewById<TextView>(R.id.alarm_body).text = t.body
    val stop = findViewById<Button>(R.id.alarm_done)
    stop.text = WorkTimer.STOP
    stop.contentDescription = WorkTimer.STOP
    stop.visibility = View.VISIBLE
    stop.setOnClickListener {
      WorkTimer(this).cancel()
      finish()
    }
    findViewById<Button>(R.id.alarm_snooze).visibility = View.GONE
    findViewById<Button>(R.id.alarm_open).setOnClickListener { openApp(t.stepId, dismissKeyguard = true) }
  }

  /** Stops the ringing, ends the timer and opens the app on the step (contracts/deep-links.md of 008). */
  private fun openApp(stepId: String?, dismissKeyguard: Boolean) {
    WorkTimer(this).cancel()
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (dismissKeyguard && keyguard?.isKeyguardLocked == true) keyguard.requestDismissKeyguard(this, null)
    if (stepId != null) startActivity(AlarmScheduler.stepIntent(this, stepId))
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
    const val ACTION_OPEN = "au.com.designandinspire.doughplanner.alarm.WORK_OPEN"
    const val EXTRA_STEP_ID = "stepId"

    /** The notification's Open: through this activity, so the ringing stops before the app opens. */
    fun openIntent(context: Context, stepId: String, request: Int): PendingIntent = PendingIntent.getActivity(
      context,
      request,
      Intent(context, WorkAlarmActivity::class.java).setAction(ACTION_OPEN).putExtra(EXTRA_STEP_ID, stepId)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}
