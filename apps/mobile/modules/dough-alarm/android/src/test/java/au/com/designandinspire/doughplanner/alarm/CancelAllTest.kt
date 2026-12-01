package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

// Spec 008 T078 (FR-035, contracts/alarm-module.md cancelAll): New plan and Clear saved data leave
// no alarm, no ringing, no countdown, no chain, no reminder and no notification of the app. The
// journal stays for the app to clear.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CancelAllTest {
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

  @Test
  fun cancelsTheAlarmTheRingingTheCountdownTheChainAndTheReminders() {
    AlarmScheduler(context, store) { now }.schedule(fridgeRest(start, start + 18 * HOUR), listOf(sealedLink))
    val reminders = listOf(Reminder("start-now", start + 30 * HOUR, "Time to start your pizza dough."))
    store.reminders = reminders
    ReminderAlarms.set(context, reminders, now)
    now = start + 18 * HOUR
    context.fire(AlarmReceiver.ACTION_ALARM) // ringing, with its next ring step set

    AlarmScheduler(context, store) { now }.cancelAll()

    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertTrue(shadowOf(context.notifications()).allNotifications.isEmpty())
    assertNull(store.scheduledRest)
    assertEquals(emptyList<ChainLink>(), store.chain)
    assertEquals(emptyList<Reminder>(), store.reminders)
    assertEquals(listOf("rang"), store.readJournal(0).map { it.type })
  }

  @Test
  fun withNothingSetItDoesNothing() {
    AlarmScheduler(context, store) { now }.cancelAll()
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertNull(store.scheduledRest)
  }
}
