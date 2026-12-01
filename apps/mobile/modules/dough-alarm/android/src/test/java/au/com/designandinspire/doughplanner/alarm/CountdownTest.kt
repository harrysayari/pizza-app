package au.com.designandinspire.doughplanner.alarm

import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager
import java.util.TimeZone

// Spec 008 T045 (FR-024, research R11, contracts/alarm-copy.md "Countdown notification"): while a
// rest runs, a silent notification on the lock screen names the step and what is next, with a
// chronometer counting down for rests of 2 hours or less, or "Ends <day words> at <clock>".
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CountdownTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private val zone: TimeZone = TimeZone.getDefault()
  // Thu 19 Nov 2026, 2:55 pm in Sydney.
  private val start = 1_795_060_500_000L
  private var now = start

  private fun scheduler() = AlarmScheduler(context, store) { now }
  private val countdown: Notification? get() = shadowOf(context.notifications()).getNotification(Countdown.NOTIFICATION_ID)

  @Before
  fun setUp() {
    TimeZone.setDefault(TimeZone.getTimeZone("Australia/Sydney"))
    context = ApplicationProvider.getApplicationContext()
    store = Store(context)
    store.cancelAll()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    now = start
    DoughClock.now = { now }
  }

  @After
  fun tearDown() {
    TimeZone.setDefault(zone)
    DoughClock.reset()
  }

  @Test
  fun theCountdownChannelIsQuiet() {
    scheduler().schedule(openRest(start), emptyList())
    val channel = context.notifications().getNotificationChannel(Channels.COUNTDOWN)
    assertEquals(NotificationManager.IMPORTANCE_LOW, channel.importance)
    assertNull(channel.sound)
    assertFalse(channel.shouldVibrate())
    assertEquals(Notification.VISIBILITY_PUBLIC, channel.lockscreenVisibility)
  }

  @Test
  fun aShortRestCountsDownToItsAlarmOnTheLockScreen() {
    scheduler().schedule(openRest(start), emptyList())
    val n = countdown!!
    assertEquals(Channels.COUNTDOWN, n.channelId)
    assertEquals("Rest uncovered", n.title())
    assertEquals("Next: seal it and rest 1 hour.", n.text())
    assertTrue(n.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER))
    assertTrue(n.extras.getBoolean(Notification.EXTRA_CHRONOMETER_COUNT_DOWN))
    assertEquals(start + 15 * MINUTE, n.`when`)
    assertEquals(Notification.VISIBILITY_PUBLIC, n.visibility)
    assertEquals("doughplanner://step/poolish-rest-open", shadowOf(n.contentIntent).savedIntent.dataString)
  }

  @Test
  fun aRestOfExactlyTwoHoursStillCounts() {
    scheduler().schedule(openRest(start).copy(alarmAt = start + 2 * HOUR), emptyList())
    assertTrue(countdown!!.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER))
  }

  @Test
  fun aLongerRestNamesItsEndInstead() {
    scheduler().schedule(fridgeRest(start, start + 24 * HOUR), emptyList())
    val n = countdown!!
    assertEquals("Into the fridge", n.title())
    assertEquals("Ends tomorrow at 2:55 pm", n.text())
    assertEquals(
      "Ends tomorrow at 2:55 pm\nNext: take the poolish out of the fridge.",
      n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT).toString(),
    )
    assertFalse(n.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER))
  }

  @Test
  fun dayWordsFollowTheLocalCalendar() {
    // 9:00 am, a 3-hour rest: today; a rest ending Monday (4 days on): its weekday.
    now = start - (5 * HOUR + 55 * MINUTE)
    scheduler().schedule(openRest(now).copy(alarmAt = now + 3 * HOUR), emptyList())
    assertEquals("Ends today at 12:00 pm", countdown!!.text())
    scheduler().schedule(openRest(now).copy(alarmAt = now + 4 * 24 * HOUR - 9 * HOUR), emptyList())
    assertEquals("Ends on Monday at 12:00 am", countdown!!.text())
  }

  @Test
  fun aLongRestIsRefreshedAtMidnightSoTomorrowBecomesToday() {
    scheduler().schedule(fridgeRest(start, start + 24 * HOUR), emptyList())
    val midnight = start + 9 * HOUR + 5 * MINUTE // Fri 20 Nov, 0:00
    assertEquals(listOf(midnight), context.alarmTimes(Countdown.ACTION_REFRESH))
    now = midnight
    context.fire(Countdown.ACTION_REFRESH)
    assertEquals("Ends today at 2:55 pm", countdown!!.text())
  }

  @Test
  fun notPostedWhenNotificationsAreOff() {
    shadowOf(context.notifications()).setNotificationsEnabled(false)
    scheduler().schedule(openRest(start), emptyList())
    assertNull(countdown)
    assertNotNull(store.scheduledRest)
  }

  @Test
  fun dismissingItLeavesTheAlarm() {
    scheduler().schedule(openRest(start), emptyList())
    context.notifications().cancel(Countdown.NOTIFICATION_ID)
    assertEquals(listOf(start + 15 * MINUTE), context.alarmTimes(AlarmReceiver.ACTION_ALARM))
    assertNotNull(store.scheduledRest)
  }

  @Test
  fun cancelRestRemovesIt() {
    scheduler().schedule(fridgeRest(start, start + 24 * HOUR), emptyList())
    scheduler().cancel()
    assertNull(countdown)
    assertNull(context.alarmIntent(Countdown.ACTION_REFRESH))
  }

  @Test
  fun onAndroid16ItAsksToBePromotedAsALiveUpdate() {
    // Robolectric has no Android 16 yet: the SDK level is passed in.
    scheduler().schedule(openRest(start), emptyList())
    Countdown(context, store, { now }, sdk = 36).post(store.scheduledRest!!)
    assertTrue(countdown!!.extras.getBoolean(Countdown.EXTRA_REQUEST_PROMOTED_ONGOING))
    assertTrue(countdown!!.flags and Notification.FLAG_ONGOING_EVENT != 0)
  }

  @Test
  fun belowAndroid16ItDoesNotAsk() {
    scheduler().schedule(openRest(start), emptyList())
    assertFalse(countdown!!.extras.getBoolean(Countdown.EXTRA_REQUEST_PROMOTED_ONGOING))
  }
}
