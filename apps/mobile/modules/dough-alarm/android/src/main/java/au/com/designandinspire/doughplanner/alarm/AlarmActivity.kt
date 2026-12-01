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

// Spec 008 T049 (research R6, FR-020 to FR-022): the alarm screen, shown over the lock screen by the
// ringing notification's full-screen intent. It names the finished rest and what is next, and
// offers Done (when another rest follows, which starts it without opening the app), 5 more minutes
// (when allowed) and Open (the app on the step). Native, so it appears at once with the app closed.
// It always uses the light theme (themes.xml has no night variant, constitution I).
class AlarmActivity : Activity() {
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
    val store = Store(this)
    val rest = store.scheduledRest
    if (rest == null || rest.phase == Phase.WAITING) {
      finish()
      return
    }
    findViewById<TextView>(R.id.alarm_title).text = rest.title
    findViewById<TextView>(R.id.alarm_body).text = rest.body
    val done = findViewById<Button>(R.id.alarm_done)
    val snooze = findViewById<Button>(R.id.alarm_snooze)
    val open = findViewById<Button>(R.id.alarm_open)
    done.visibility = if (rest.nextIsRest && store.chain.isNotEmpty()) View.VISIBLE else View.GONE
    snooze.visibility = if (RingCycle.snoozeOffered(rest)) View.VISIBLE else View.GONE
    done.setOnClickListener { act { AlarmActions(this).done(rest.stepId) } }
    snooze.setOnClickListener { act { AlarmActions(this).snooze(rest.stepId) } }
    open.setOnClickListener { openApp(rest.stepId, dismissKeyguard = true) }
  }

  private fun act(block: () -> Unit) {
    try {
      block()
    } catch (_: AlarmError) {
      // The rest moved on meanwhile (Done in the app); there is nothing left to do here.
    }
    finish()
  }

  /** Stops the ringing and opens the app on the step (contracts/deep-links.md). */
  private fun openApp(stepId: String?, dismissKeyguard: Boolean) {
    RingCycle(this).silence()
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
    const val ACTION_OPEN = "au.com.designandinspire.doughplanner.alarm.OPEN"
    const val EXTRA_STEP_ID = "stepId"

    /** The notification's Open: through this activity, so the ringing stops before the app opens. */
    fun openIntent(context: Context, stepId: String, request: Int): PendingIntent = PendingIntent.getActivity(
      context,
      request,
      Intent(context, AlarmActivity::class.java).setAction(ACTION_OPEN).putExtra(EXTRA_STEP_ID, stepId)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}
