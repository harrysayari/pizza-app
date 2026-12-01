package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import android.content.res.Configuration
import android.graphics.drawable.ColorDrawable
import android.util.TypedValue
import android.view.View
import android.widget.Button
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

// Spec 008 T049 (research R6, FR-021, FR-022, constitution I): the alarm screen over the lock
// screen says which rest is over and what is next, offers Done (another rest follows) or Open, and
// 5 more minutes when allowed; it keeps the one light theme even with the phone in night mode.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class AlarmActivityTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private val start = 1_795_000_000_000L
  private var now = start

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    store = Store(context)
    store.cancelAll()
    store.clearJournal(Long.MAX_VALUE)
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    now = start
    DoughClock.now = { now }
  }

  @After
  fun tearDown() = DoughClock.reset()

  private fun ring(rest: RestRequest, chain: List<ChainLink> = emptyList()): AlarmActivity {
    AlarmScheduler(context, store) { now }.schedule(rest, chain)
    now = rest.alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    return Robolectric.buildActivity(AlarmActivity::class.java).setup().get()
  }

  private fun AlarmActivity.text(id: Int) = findViewById<TextView>(id).text.toString()
  private fun AlarmActivity.button(id: Int) = findViewById<Button>(id)

  @Test
  @Config(qualifiers = "night")
  fun keepsTheLightThemeWhenThePhoneIsInNightMode() {
    val activity = ring(openRest(start), listOf(sealedLink))
    val night = activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    assertEquals(Configuration.UI_MODE_NIGHT_YES, night)

    val light = TypedValue()
    activity.theme.resolveAttribute(android.R.attr.isLightTheme, light, true)
    assertNotEquals(0, light.data)
    val root = activity.findViewById<View>(R.id.alarm_root)
    assertEquals(context.getColor(R.color.surface_ground), (root.background as ColorDrawable).color)
    assertEquals(context.getColor(R.color.ink), activity.findViewById<TextView>(R.id.alarm_title).currentTextColor)
  }

  @Test
  fun showsTheFinishedRestAndWhatIsNextWithDoneAndOpen() {
    val activity = ring(openRest(start), listOf(sealedLink))
    assertEquals("Uncovered rest is over.", activity.text(R.id.alarm_title))
    assertEquals("Next: seal it and rest 1 hour.", activity.text(R.id.alarm_body))
    assertEquals(View.VISIBLE, activity.button(R.id.alarm_done).visibility)
    assertEquals(View.GONE, activity.button(R.id.alarm_snooze).visibility)
    assertEquals(View.VISIBLE, activity.button(R.id.alarm_open).visibility)
    assertEquals("Done", activity.button(R.id.alarm_done).text.toString())
    assertEquals("Open", activity.button(R.id.alarm_open).text.toString())
  }

  @Test
  fun everyControlIsNamedAndSizedFromTheTokens() {
    val activity = ring(proofRest(start))
    val res = activity.resources
    assertEquals(res.getDimension(R.dimen.text_h1), activity.findViewById<TextView>(R.id.alarm_title).textSize, 0.01f)
    assertEquals(res.getDimension(R.dimen.text_body_lg), activity.findViewById<TextView>(R.id.alarm_body).textSize, 0.01f)
    for (id in listOf(R.id.alarm_done, R.id.alarm_snooze, R.id.alarm_open)) {
      val b = activity.button(id)
      assertFalse(b.contentDescription.isNullOrBlank())
      assertEquals(res.getDimensionPixelSize(R.dimen.tap_comfort), b.minHeight)
    }
  }

  @Test
  fun theLastRestOffersFiveMoreMinutesAndOpenButNotDone() {
    val activity = ring(proofRest(start))
    assertEquals("Your dough balls are ready.", activity.text(R.id.alarm_title))
    assertEquals("Your dough is ready to bake.", activity.text(R.id.alarm_body))
    assertEquals(View.GONE, activity.button(R.id.alarm_done).visibility)
    assertEquals(View.VISIBLE, activity.button(R.id.alarm_snooze).visibility)
    assertEquals("5 more minutes", activity.button(R.id.alarm_snooze).text.toString())
  }

  @Test
  fun doneStartsTheNextRestAndCloses() {
    val activity = ring(openRest(start), listOf(sealedLink))
    now += 30_000L
    activity.button(R.id.alarm_done).performClick()
    assertEquals("poolish-rest-sealed", store.scheduledRest!!.stepId)
    assertEquals(now + HOUR, store.scheduledRest!!.alarmAt)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun fiveMoreMinutesMovesTheAlarmAndCloses() {
    val activity = ring(proofRest(start))
    activity.button(R.id.alarm_snooze).performClick()
    assertEquals(start + HOUR + 5 * MINUTE, store.scheduledRest!!.alarmAt)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun openSilencesTheAlarmAndOpensTheAppOnTheStep() {
    val activity = ring(openRest(start), listOf(sealedLink))
    activity.button(R.id.alarm_open).performClick()
    val started = shadowOf(activity).nextStartedActivity
    assertEquals("doughplanner://step/poolish-rest-open", started.dataString)
    assertEquals(null, shadowOf(context.notifications()).getNotification(RingCycle.NOTIFICATION_ID))
    assertEquals("poolish-rest-open", store.scheduledRest!!.stepId)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun closesItselfWhenNoRestIsRinging() {
    AlarmScheduler(context, store) { now }.cancel()
    val activity = Robolectric.buildActivity(AlarmActivity::class.java).setup().get()
    assertTrue(activity.isFinishing)
  }
}
