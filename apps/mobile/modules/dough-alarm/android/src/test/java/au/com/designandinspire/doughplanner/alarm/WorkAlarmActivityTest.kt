package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import android.content.res.Configuration
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

// Spec 010 T008 (FR-005, FR-007, FR-012): the hands-on timer's alarm screen over the lock screen
// says what time is up and to tap Done when finished, offers Stop and Open but never Done or 5 more
// minutes, and marks nothing done. Same layout, sizes and light theme as the rest alarm screen.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class WorkAlarmActivityTest {
  private lateinit var context: Context
  private lateinit var work: WorkTimerStore
  private val start = 1_795_000_000_000L
  private var now = start

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    Store(context).cancelAll()
    work = WorkTimerStore(context)
    work.timer = null
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    now = start
    DoughClock.now = { now }
  }

  @After
  fun tearDown() = DoughClock.reset()

  private fun ring(): WorkAlarmActivity {
    WorkTimer(context, work) { now }.schedule(mixTimer(start))
    now = start + 15 * MINUTE
    context.fireWork(WorkTimer.ACTION_ALARM)
    return Robolectric.buildActivity(WorkAlarmActivity::class.java).setup().get()
  }

  private fun WorkAlarmActivity.text(id: Int) = findViewById<TextView>(id).text.toString()
  private fun WorkAlarmActivity.button(id: Int) = findViewById<Button>(id)
  private fun View.all(): List<View> = listOf(this) + if (this is ViewGroup) (0 until childCount).flatMap { getChildAt(it).all() } else emptyList()

  @Test
  fun showsWhatTimeIsUpWithStopAndOpenButNoDone() {
    val activity = ring()
    assertEquals("Mixing time is up.", activity.text(R.id.alarm_title))
    assertEquals("Tap Done when the dough has come together.", activity.text(R.id.alarm_body))
    val stop = activity.button(R.id.alarm_done)
    assertEquals(View.VISIBLE, stop.visibility)
    assertEquals("Stop", stop.text.toString())
    assertEquals("Stop", stop.contentDescription.toString())
    assertEquals(View.GONE, activity.button(R.id.alarm_snooze).visibility)
    assertEquals(View.VISIBLE, activity.button(R.id.alarm_open).visibility)
    assertEquals("Open", activity.button(R.id.alarm_open).text.toString())
    val labels = activity.findViewById<View>(R.id.alarm_root).all().filter { it.isShown && it is Button }.map { (it as Button).text.toString() }
    assertFalse(labels.contains("Done"))
  }

  @Test
  fun stopEndsTheRingingAndTheTimerAndCloses() {
    val activity = ring()
    activity.button(R.id.alarm_done).performClick()
    assertNull(shadowOf(context.notifications()).getNotification(WorkTimer.NOTIFICATION_ID))
    assertNull(work.timer)
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertNull(shadowOf(activity).nextStartedActivity)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun openEndsTheRingingAndOpensTheAppOnTheStep() {
    val activity = ring()
    activity.button(R.id.alarm_open).performClick()
    assertEquals("doughplanner://step/final-mix", shadowOf(activity).nextStartedActivity.dataString)
    assertNull(shadowOf(context.notifications()).getNotification(WorkTimer.NOTIFICATION_ID))
    assertNull(work.timer)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun theNotificationsOpenGoesThroughTheScreenAndOpensTheStep() {
    WorkTimer(context, work) { now }.schedule(mixTimer(start))
    now = start + 15 * MINUTE
    context.fireWork(WorkTimer.ACTION_ALARM)
    val n = shadowOf(context.notifications()).getNotification(WorkTimer.NOTIFICATION_ID)!!
    val open = shadowOf(n.actions.first { it.title == "Open" }.actionIntent).savedIntent
    val activity = Robolectric.buildActivity(WorkAlarmActivity::class.java, open).setup().get()
    assertEquals("doughplanner://step/final-mix", shadowOf(activity).nextStartedActivity.dataString)
    assertNull(work.timer)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun closesItselfWhenNoTimerIsRinging() {
    WorkTimer(context, work) { now }.schedule(mixTimer(start))
    val activity = Robolectric.buildActivity(WorkAlarmActivity::class.java).setup().get()
    assertTrue(activity.isFinishing)
  }

  @Test
  fun everyControlIsNamedAndAtLeastTheTapSize() {
    val activity = ring()
    val controls = activity.findViewById<View>(R.id.alarm_root).all().filter { it.isClickable && it.isShown }
    assertTrue(controls.isNotEmpty())
    for (c in controls) {
      assertFalse("${c.id} has no contentDescription", c.contentDescription.isNullOrBlank())
      assertTrue(c.minimumHeight >= context.resources.getDimensionPixelSize(R.dimen.tap_min))
    }
    assertTrue(activity.findViewById<TextView>(R.id.alarm_title).isAccessibilityHeading)
  }

  @Test
  @Config(qualifiers = "night")
  fun keepsTheLightTheme() {
    val activity = ring()
    val light = TypedValue()
    activity.theme.resolveAttribute(android.R.attr.isLightTheme, light, true)
    assertNotEquals(0, light.data)
    assertEquals(Configuration.UI_MODE_NIGHT_YES, activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK)
  }
}
