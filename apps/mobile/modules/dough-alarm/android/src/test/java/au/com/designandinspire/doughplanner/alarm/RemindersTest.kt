package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

// Spec 008 T071 (FR-030, contracts/alarm-module.md, contracts/deep-links.md): the two too-early
// reminders post at their times with "doughplanner://schedule"; cancelReminders removes them.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class RemindersTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private val now = 1_795_000_000_000L
  private val comeBack = now + 30 * HOUR

  private val items = listOf(
    Reminder("start-soon", comeBack - 30 * MINUTE, "Pizza dough: start in 30 minutes."),
    Reminder("start-now", comeBack, "Time to start your pizza dough."),
  )

  private fun reminders() = Reminders(context, store) { now }

  private fun posted() = shadowOf(context.notifications()).allNotifications

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    store = Store(context)
    store.cancelAll()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    DoughClock.now = { now }
  }

  @After
  fun tearDown() {
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    DoughClock.reset()
  }

  @Test
  fun setsOneExactAlarmPerReminderAndStoresThem() {
    reminders().schedule(items)
    assertEquals(listOf(comeBack - 30 * MINUTE, comeBack), context.alarmTimes(Reminders.ACTION_REMINDER).sorted())
    val alarms = context.alarmManager().scheduledAlarms.filter { shadowOf(it.operation).savedIntent.action == Reminders.ACTION_REMINDER }
    assertTrue(alarms.all { it.type == AlarmManager.RTC_WAKEUP && it.allowWhileIdle && it.alarmClockInfo == null })
    assertEquals(items, store.reminders)
  }

  @Test
  fun withoutExactAlarmsTheyStillFireWhileIdle() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    reminders().schedule(items)
    assertEquals(listOf(comeBack - 30 * MINUTE, comeBack), context.alarmTimes(Reminders.ACTION_REMINDER).sorted())
  }

  @Test
  fun eachPostsItsTextAndOpensTheSchedule() {
    reminders().schedule(items)
    val intents = context.alarmManager().scheduledAlarms
      .map { shadowOf(it.operation).savedIntent }
      .filter { it.action == Reminders.ACTION_REMINDER }
    for (intent in intents) AlarmReceiver().onReceive(context, intent)

    val shown = posted()
    assertEquals(setOf("Pizza dough: start in 30 minutes.", "Time to start your pizza dough."), shown.map { it.text() }.toSet())
    for (n in shown) {
      // T081 (FR-040): the whole sentence wraps when expanded, at any font size.
      assertEquals(n.text(), n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString())
      assertEquals(Channels.REMINDER, n.channelId)
      val open = shadowOf(n.contentIntent).savedIntent
      assertEquals("doughplanner://schedule", open.dataString)
      assertEquals(context.packageName, open.`package`)
    }
    val channel = context.notifications().getNotificationChannel(Channels.REMINDER)
    assertEquals(NotificationManager.IMPORTANCE_HIGH, channel.importance)
  }

  @Test
  fun aReminderAlreadyPastIsNotSet() {
    reminders().schedule(listOf(Reminder("start-soon", now - MINUTE, "Pizza dough: start in 30 minutes."), items[1]))
    assertEquals(listOf(comeBack), context.alarmTimes(Reminders.ACTION_REMINDER))
  }

  @Test
  fun schedulingAgainReplacesTheEarlierReminders() {
    reminders().schedule(items)
    val later = items.map { it.copy(at = it.at + HOUR) }
    reminders().schedule(later)
    assertEquals(later.map { it.at }, context.alarmTimes(Reminders.ACTION_REMINDER).sorted())
    assertEquals(later, store.reminders)
  }

  @Test
  fun cancelRemovesTheAlarmsTheNotificationsAndTheStoredReminders() {
    reminders().schedule(items)
    context.fire(Reminders.ACTION_REMINDER)
    assertEquals(1, posted().size)

    reminders().cancel()
    assertEquals(emptyList<Long>(), context.alarmTimes(Reminders.ACTION_REMINDER))
    assertEquals(0, posted().size)
    assertEquals(emptyList<Reminder>(), store.reminders)
  }

  @Test
  fun aCancelledReminderThatFiresLatePostsNothing() {
    reminders().schedule(items)
    val intent = context.alarmIntent(Reminders.ACTION_REMINDER)!!
    reminders().cancel()
    AlarmReceiver().onReceive(context, intent)
    assertEquals(0, posted().size)
    assertNull(store.reminders.firstOrNull())
  }
}
