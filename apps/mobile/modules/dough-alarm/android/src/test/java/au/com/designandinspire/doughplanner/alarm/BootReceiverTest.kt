package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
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

// Spec 008 T075 (FR-033, FR-034, research R8, contracts/alarm-module.md guarantee 5): after the
// phone restarts, the app is updated or the clock is set, the stored rest and reminders are set
// again for the same time without the app; a rest that ended while the phone was off posts the
// missed notification at once and journals `missed`.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class BootReceiverTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private val start = 1_795_000_000_000L
  private var now = start

  private val alarm: Notification? get() = shadowOf(context.notifications()).getNotification(RingCycle.NOTIFICATION_ID)
  private val countdown: Notification? get() = shadowOf(context.notifications()).getNotification(Countdown.NOTIFICATION_ID)

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    store = Store(context)
    store.cancelAll()
    store.clearJournal(Long.MAX_VALUE)
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    setBootCount(1)
    now = start
    DoughClock.now = { now }
  }

  @After
  fun tearDown() {
    DoughClock.reset()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
  }

  private fun setBootCount(n: Int) = Settings.Global.putInt(context.contentResolver, Settings.Global.BOOT_COUNT, n)

  private fun schedule(rest: RestRequest, chain: List<ChainLink> = emptyList()) =
    AlarmScheduler(context, store) { now }.schedule(rest, chain)

  /** What a restart does to the app: every alarm and notification gone, a new boot count. */
  private fun reboot() {
    val am = context.getSystemService(AlarmManager::class.java)
    context.alarmManager().scheduledAlarms.toList().forEach { it.operation?.let(am::cancel) }
    context.notifications().cancelAll()
    setBootCount(2)
  }

  private fun receive(action: String) = BootReceiver().onReceive(context, Intent(action))

  private fun journalTypes() = store.readJournal(0).map { it.type }

  @Test
  fun afterARestartTheFridgeAlarmIsSetAgainForTheSameTime() {
    val alarmAt = start + 18 * HOUR
    schedule(fridgeRest(start, alarmAt), listOf(sealedLink))
    reboot()
    now = start + 3 * HOUR

    receive(Intent.ACTION_BOOT_COMPLETED)

    val set = context.alarmManager().scheduledAlarms.single { shadowOf(it.operation).savedIntent.action == AlarmReceiver.ACTION_ALARM }
    assertEquals(alarmAt, set.triggerAtMs)
    assertNotNull(set.alarmClockInfo)
    val rest = store.scheduledRest!!
    assertEquals(alarmAt, rest.alarmAt)
    assertEquals(Phase.WAITING, rest.phase)
    assertEquals(2, rest.bootCount)
    assertEquals(listOf(sealedLink), store.chain)
    assertNotNull(countdown)
    assertNull(alarm)
    assertEquals(emptyList<String>(), journalTypes())
  }

  @Test
  fun afterAnUpdateTheAlarmIsStillSetForTheSameTime() {
    val alarmAt = start + 18 * HOUR
    schedule(fridgeRest(start, alarmAt))
    now = start + HOUR

    receive(Intent.ACTION_MY_PACKAGE_REPLACED)

    assertEquals(listOf(alarmAt), context.alarmTimes(AlarmReceiver.ACTION_ALARM))
    assertEquals(Phase.WAITING, store.scheduledRest!!.phase)
    assertEquals(emptyList<String>(), journalTypes())
  }

  @Test
  fun aClockChangeSetsTheAlarmAgainAtItsTimeOnTheClock() {
    // Deliberate (research R8 deviation, tasks.md T077): the alarm keeps its wall-clock time, as the
    // app's countdown does, so the app and the alarm agree after the change.
    schedule(openRest(start))
    now = start + 5 * MINUTE

    receive(Intent.ACTION_TIME_CHANGED)

    assertEquals(listOf(start + 15 * MINUTE), context.alarmTimes(AlarmReceiver.ACTION_ALARM))
    assertEquals(Phase.WAITING, store.scheduledRest!!.phase)
    assertNotNull(countdown)
    assertEquals(emptyList<String>(), journalTypes())
  }

  @Test
  fun aRestThatEndedWhileThePhoneWasOffPostsTheMissedNotificationAtOnce() {
    schedule(openRest(start), listOf(sealedLink))
    reboot()
    now = start + 27 * MINUTE

    receive(Intent.ACTION_BOOT_COMPLETED)

    val n = alarm!!
    assertEquals(Channels.MISSED, n.channelId)
    assertEquals("Uncovered rest is over (12 minutes ago). Next: seal it and rest 1 hour.", n.text())
    assertEquals("doughplanner://step/poolish-rest-open", shadowOf(n.contentIntent).savedIntent.dataString)
    assertNull(n.fullScreenIntent)
    assertEquals(Phase.MISSED, store.scheduledRest!!.phase)
    assertEquals(listOf("missed"), journalTypes())
    assertEquals(now, store.readJournal(0).single().at)
    assertNull(context.alarmIntent(AlarmReceiver.ACTION_ALARM))
    assertNull(countdown)
  }

  @Test
  fun anUpdateAfterTheEndAlsoPostsTheMissedNotification() {
    schedule(openRest(start))
    now = start + 20 * MINUTE
    receive(Intent.ACTION_MY_PACKAGE_REPLACED)
    assertEquals(listOf("missed"), journalTypes())
    assertNull(countdown)
  }

  @Test
  fun aRingInterruptedByARestartIsMissed() {
    schedule(openRest(start))
    now = start + 15 * MINUTE
    context.fire(AlarmReceiver.ACTION_ALARM)
    reboot()
    now = start + 40 * MINUTE

    receive(Intent.ACTION_BOOT_COMPLETED)

    assertEquals(Phase.MISSED, store.scheduledRest!!.phase)
    assertEquals(listOf("rang", "missed"), journalTypes())
    assertEquals("Uncovered rest is over (25 minutes ago). Next: seal it and rest 1 hour.", alarm!!.text())
  }

  @Test
  fun aRestAlreadyMissedIsNotJournalledTwice() {
    schedule(openRest(start))
    reboot()
    now = start + 20 * MINUTE
    receive(Intent.ACTION_BOOT_COMPLETED)
    receive(Intent.ACTION_BOOT_COMPLETED)
    assertEquals(listOf("missed"), journalTypes())
  }

  @Test
  fun withNothingStoredNothingIsSet() {
    receive(Intent.ACTION_BOOT_COMPLETED)
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertNull(alarm)
    assertNull(countdown)
  }

  @Test
  fun remindersStillDueAreSetAgainAndPastOnesAreDropped() {
    store.reminders = listOf(
      Reminder("start-soon", start + 2 * HOUR, "Pizza dough: start in 30 minutes."),
      Reminder("start-now", start + 2 * HOUR + 30 * MINUTE, "Time to start your pizza dough."),
    )
    reboot()
    now = start + 2 * HOUR + 10 * MINUTE

    receive(Intent.ACTION_BOOT_COMPLETED)

    assertEquals(listOf(start + 2 * HOUR + 30 * MINUTE), context.alarmTimes(ReminderAlarms.ACTION_REMINDER))
    val intent = context.alarmIntent(ReminderAlarms.ACTION_REMINDER)!!
    assertEquals("start-now", intent.getStringExtra(ReminderAlarms.EXTRA_ID))
    assertEquals("Time to start your pizza dough.", intent.getStringExtra(ReminderAlarms.EXTRA_TEXT))
    assertNull(context.alarmIntent(AlarmReceiver.ACTION_ALARM))
  }

  @Test
  fun aTimeZoneChangeOnlyRefreshesTheCountdown() {
    schedule(fridgeRest(start, start + 18 * HOUR))
    context.notifications().cancel(Countdown.NOTIFICATION_ID)
    receive(Intent.ACTION_TIMEZONE_CHANGED)
    assertNotNull(countdown)
    assertEquals(listOf(start + 18 * HOUR), context.alarmTimes(AlarmReceiver.ACTION_ALARM))
  }

  @Test
  fun otherBroadcastsAreIgnored() {
    schedule(openRest(start))
    now = start + 20 * MINUTE
    receive("au.com.designandinspire.doughplanner.alarm.SOMETHING_ELSE")
    assertEquals(Phase.WAITING, store.scheduledRest!!.phase)
    assertEquals(emptyList<String>(), journalTypes())
  }
}
