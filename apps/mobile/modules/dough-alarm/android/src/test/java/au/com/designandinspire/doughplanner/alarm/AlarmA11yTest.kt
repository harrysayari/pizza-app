package au.com.designandinspire.doughplanner.alarm

import android.app.Notification
import android.content.Context
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.ScrollView
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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

// Spec 008 T080 and T081 (FR-040, FR-041, constitution II): the alarm screen at the phone's largest
// font size. Every control has a name TalkBack reads, every text is in sp and scales, nothing has a
// fixed height or a line limit, and the whole screen scrolls, so no word is cut off. The alarm
// notifications carry their sentences as BigTextStyle text, which wraps.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], fontScale = 2.0f)
class AlarmA11yTest {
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

  private fun View.all(): List<View> = listOf(this) + if (this is ViewGroup) (0 until childCount).flatMap { getChildAt(it).all() } else emptyList()

  @Test
  fun theScreenFollowsTheLargestFontSize() {
    val activity = ring(openRest(start), listOf(sealedLink))
    assertEquals(2.0f, activity.resources.configuration.fontScale, 0.001f)
    val res = activity.resources
    val dp = { v: Float -> TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, res.displayMetrics) }

    // Sizes in sp, so they grow with the font size (Android 14 and later scale large text a little
    // less than small text, so "grows" is the test, not "doubles").
    val sizes = listOf(
      activity.findViewById<TextView>(R.id.alarm_title) to (R.dimen.text_h1 to 32f),
      activity.findViewById<TextView>(R.id.alarm_body) to (R.dimen.text_body_lg to 18f),
      activity.findViewById<Button>(R.id.alarm_open) to (R.dimen.text_label to 16f),
    )
    for ((view, size) in sizes) {
      assertEquals(res.getDimension(size.first), view.textSize, 0.5f) // TextView rounds to whole pixels
      assertTrue("${view.id} grows with the font size", view.textSize > 1.2f * dp(size.second))
    }

    // The whole screen scrolls; nothing below it has a fixed height or cuts text short.
    val root = activity.findViewById<View>(R.id.alarm_root)
    assertTrue(root is ScrollView)
    for (v in root.all().drop(1)) {
      assertEquals("${v.javaClass.simpleName} ${v.id} height", ViewGroup.LayoutParams.WRAP_CONTENT, v.layoutParams.height)
      if (v is TextView) {
        assertEquals(Int.MAX_VALUE, v.maxLines)
        assertNull(v.ellipsize)
      }
    }
  }

  @Test
  fun everyControlHasANameTalkBackReads() {
    val activity = ring(proofRest(start))
    val root = activity.findViewById<View>(R.id.alarm_root)
    val controls = root.all().filter { it.isClickable }
    assertTrue(controls.isNotEmpty())
    for (c in controls) {
      assertFalse("${c.id} has no contentDescription", c.contentDescription.isNullOrBlank())
      assertTrue(c.minimumHeight >= context.resources.getDimensionPixelSize(R.dimen.tap_min))
    }
    assertTrue(activity.findViewById<TextView>(R.id.alarm_title).isAccessibilityHeading)
  }

  @Test
  fun theRingingAndCountdownNotificationsWrapTheirWords() {
    AlarmScheduler(context, store) { now }.schedule(openRest(start), listOf(sealedLink))
    val countdown = shadowOf(context.notifications()).getNotification(Countdown.NOTIFICATION_ID)!!
    assertEquals(countdown.text(), countdown.extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString())

    now = openRest(start).alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    val ringing = shadowOf(context.notifications()).getNotification(RingCycle.NOTIFICATION_ID)!!
    assertEquals(ringing.text(), ringing.extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString())
  }
}
