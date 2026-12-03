package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

/** Mix the dough's timer as the app sends it (spec 010 contracts/work-timer-copy.md). */
fun mixTimer(startedAt: Long) = WorkTimerRequest(
  stepId = "final-mix", startedAt = startedAt, endAt = startedAt + 15 * MINUTE, title = "Mixing time is up.",
  body = "Tap Done when the dough has come together.", countdownText = "Mix the dough", countdownBody = "Timer for 15 minutes.",
)

/** Delivers the latest alarm with this action to WorkTimerReceiver. */
fun Context.fireWork(action: String) {
  val intent = requireNotNull(alarmIntent(action)) { "no alarm set for $action" }
  WorkTimerReceiver().onReceive(this, intent)
}

// Spec 010 T007, T020 (FR-004 to FR-008, FR-013, contracts/work-timer-module.md): the hands-on
// step timer rings like a rest, offers Stop and Open but never Done, writes no journal entry,
// survives a restart, and leaves the rest alarm alone.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class WorkTimerTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private lateinit var work: WorkTimerStore
  private val defaultOnScreen = InAppRinger.onScreen
  private val start = 1_795_000_000_000L
  private val endAt = start + 15 * MINUTE
  private var now = start

  private val alarm: Notification? get() = shadowOf(context.notifications()).getNotification(WorkTimer.NOTIFICATION_ID)
  private val countdown: Notification? get() = shadowOf(context.notifications()).getNotification(WorkTimer.COUNTDOWN_ID)
  private val restCountdown: Notification? get() = shadowOf(context.notifications()).getNotification(Countdown.NOTIFICATION_ID)

  private fun timer() = WorkTimer(context, work) { now }

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    store = Store(context)
    store.cancelAll()
    store.clearJournal(Long.MAX_VALUE)
    work = WorkTimerStore(context)
    work.timer = null
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    setBootCount(1)
    now = start
    DoughClock.now = { now }
  }

  @After
  fun tearDown() {
    DoughClock.reset()
    InAppRinger.stop()
    InAppRinger.onScreen = defaultOnScreen
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
  }

  private fun setBootCount(n: Int) = Settings.Global.putInt(context.contentResolver, Settings.Global.BOOT_COUNT, n)

  private fun ringIt() {
    timer().schedule(mixTimer(start))
    now = endAt
    context.fireWork(WorkTimer.ACTION_ALARM)
  }

  // ---- Setting it (FR-004) ----

  @Test
  fun setsOneAlarmClockAlarmAtItsEndThatOpensTheStep() {
    timer().schedule(mixTimer(start))
    val set = context.alarmManager().scheduledAlarms.filter { shadowOf(it.operation).savedIntent.action == WorkTimer.ACTION_ALARM }
    val alarm = set.single()
    assertEquals(endAt, alarm.triggerAtMs)
    assertNotNull(alarm.alarmClockInfo)
    val clock = alarm.alarmClockInfo!!
    assertEquals(endAt, clock.triggerTime)
    assertEquals("doughplanner://step/final-mix", shadowOf(clock.showIntent).savedIntent.dataString)
  }

  @Test
  fun storesTheTimerWaiting() {
    timer().schedule(mixTimer(start))
    val t = work.timer!!
    assertEquals("final-mix", t.stepId)
    assertEquals(endAt, t.endAt)
    assertEquals(Phase.WAITING, t.phase)
    assertEquals("Mixing time is up.", t.title)
  }

  @Test
  fun withoutExactAlarmsItSetsAnInexactAlarmThatFiresWhileIdle() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    timer().schedule(mixTimer(start))
    val alarm = context.alarmManager().scheduledAlarms.single()
    assertNull(alarm.alarmClockInfo)
    assertTrue(alarm.allowWhileIdle)
    assertEquals(endAt, alarm.triggerAtMs)
  }

  @Test
  fun postsTheLockScreenCountdown() {
    timer().schedule(mixTimer(start))
    val n = countdown!!
    assertEquals(Channels.COUNTDOWN, n.channelId)
    assertEquals("Mix the dough", n.title())
    assertEquals("Timer for 15 minutes.", n.text())
    assertTrue(n.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER))
    assertTrue(n.extras.getBoolean(Notification.EXTRA_CHRONOMETER_COUNT_DOWN))
    assertEquals(endAt, n.`when`)
    assertEquals("doughplanner://step/final-mix", shadowOf(n.contentIntent).savedIntent.dataString)
  }

  @Test
  fun refusesAnEndThatIsNotAfterTheStart() {
    val e = assertThrows(AlarmError::class.java) { timer().schedule(mixTimer(start).copy(endAt = start)) }
    assertEquals("E_INVALID", e.code)
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertNull(work.timer)
  }

  @Test
  fun settingAgainReplacesTheTimer() {
    timer().schedule(mixTimer(start))
    now = start + 5 * MINUTE
    timer().schedule(mixTimer(now))
    assertEquals(listOf(now + 15 * MINUTE), context.alarmTimes(WorkTimer.ACTION_ALARM))
    assertEquals(now + 15 * MINUTE, work.timer!!.endAt)
  }

  // ---- Ringing (FR-005 to FR-007) ----

  @Test
  fun atItsEndItRingsLikeARestWithStopAndOpenButNoDone() {
    ringIt()
    val n = alarm!!
    assertEquals(Channels.ALARM, n.channelId)
    assertEquals(Notification.CATEGORY_ALARM, n.category)
    assertTrue(n.insistent())
    assertEquals(Notification.VISIBILITY_PUBLIC, n.visibility)
    assertEquals("Mixing time is up.", n.title())
    assertEquals("Tap Done when the dough has come together.", n.text())
    assertEquals(WorkAlarmActivity::class.java.name, shadowOf(n.fullScreenIntent).savedIntent.component?.className)
    assertEquals(listOf("Stop", "Open"), n.actionTitles())
    assertNull(countdown)
    assertEquals(Phase.RINGING, work.timer!!.phase)
    assertEquals(listOf(endAt + 2 * MINUTE), context.alarmTimes(WorkTimer.ACTION_STEP))
  }

  @Test
  fun ringsTwoMinutesThenQuietThenTwoMoreThenLeavesTheMissedNotice() {
    ringIt()
    now = endAt + 2 * MINUTE
    context.fireWork(WorkTimer.ACTION_STEP)
    assertFalse(alarm!!.insistent())
    assertEquals(Channels.MISSED, alarm!!.channelId)
    assertEquals(endAt + 7 * MINUTE, context.alarmTimes(WorkTimer.ACTION_STEP).last())

    now = endAt + 7 * MINUTE
    context.fireWork(WorkTimer.ACTION_STEP)
    assertTrue(alarm!!.insistent())
    assertEquals(endAt + 9 * MINUTE, context.alarmTimes(WorkTimer.ACTION_STEP).last())

    now = endAt + 9 * MINUTE
    context.fireWork(WorkTimer.ACTION_STEP)
    val missed = alarm!!
    assertFalse(missed.insistent())
    assertNull(missed.fullScreenIntent)
    assertEquals("Mixing time is up (9 minutes ago). Tap Done when the dough has come together.", missed.text())
    assertEquals("doughplanner://step/final-mix", shadowOf(missed.contentIntent).savedIntent.dataString)
    assertEquals(Phase.MISSED, work.timer!!.phase)
  }

  @Test
  fun neverWritesTheJournal() {
    ringIt()
    now = endAt + 9 * MINUTE
    repeat(3) { context.fireWork(WorkTimer.ACTION_STEP) }
    assertEquals(emptyList<JournalEntry>(), store.readJournal(0))
  }

  @Test
  fun withoutExactAlarmsItIsAPlainAlertWithoutTheAlarmScreen() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    ringIt()
    assertEquals(Channels.ALERT, alarm!!.channelId)
    assertNull(alarm!!.fullScreenIntent)
  }

  @Test
  fun staysQuietWhileTheAppRingsOnScreen() {
    InAppRinger.onScreen = { true }
    timer().schedule(mixTimer(start))
    InAppRinger.start(context)
    now = endAt
    context.fireWork(WorkTimer.ACTION_ALARM)
    assertFalse(alarm!!.insistent())
    assertEquals(Channels.MISSED, alarm!!.channelId)
    assertTrue(context.alarmTimes(WorkTimer.ACTION_STEP).isEmpty())
  }

  @Test
  fun ringingInTheAppQuietsTheAlarmThatRangFirst() {
    InAppRinger.onScreen = { true }
    ringIt()
    InAppRinger.start(context)
    assertNull(alarm)
    assertTrue(context.alarmTimes(WorkTimer.ACTION_STEP).isEmpty())
  }

  // FR-025 is "on screen": the step screen's ticker can still run after Home and lock.
  @Test
  fun anInAppRingAskedForOffScreenIsIgnoredAndTheAlarmStillRings() {
    InAppRinger.onScreen = { false }
    timer().schedule(mixTimer(start))
    now = endAt
    InAppRinger.start(context)
    assertFalse(InAppRinger.isRinging)
    context.fireWork(WorkTimer.ACTION_ALARM)
    assertEquals(Channels.ALARM, alarm!!.channelId)
    assertTrue(alarm!!.insistent())
    assertNotNull(alarm!!.fullScreenIntent)
  }

  @Test
  fun anInAppRingAskedForOffScreenLeavesTheRingingAlarmAlone() {
    ringIt()
    InAppRinger.onScreen = { false }
    InAppRinger.start(context)
    assertTrue(alarm!!.insistent())
    assertFalse(context.alarmTimes(WorkTimer.ACTION_STEP).isEmpty())
  }

  @Test
  fun stopOnTheNotificationEndsEverything() {
    ringIt()
    val stop = shadowOf(alarm!!.actions.first { it.title == "Stop" }.actionIntent).savedIntent
    WorkTimerReceiver().onReceive(context, stop)
    assertNull(alarm)
    assertNull(work.timer)
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
  }

  @Test
  fun aStaleStepForAnotherTimerIsIgnored() {
    ringIt()
    val stale = context.alarmIntent(WorkTimer.ACTION_STEP)!!.putExtra(WorkTimer.EXTRA_STEP_ID, "final-work")
    now = endAt + 2 * MINUTE
    WorkTimerReceiver().onReceive(context, stale)
    assertEquals(Phase.RINGING, work.timer!!.phase)
  }

  // ---- Cancelling (FR-008, FR-010) ----

  @Test
  fun cancelStopsTheRingingAndRemovesTheAlarmCountdownAndTimer() {
    ringIt()
    timer().cancel()
    assertNull(alarm)
    assertNull(countdown)
    assertNull(work.timer)
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
  }

  @Test
  fun cancelBeforeItEndsRemovesTheAlarmAndCountdown() {
    timer().schedule(mixTimer(start))
    timer().cancel()
    assertNull(countdown)
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    now = endAt
    WorkTimerReceiver().onReceive(context, Intent(context, WorkTimerReceiver::class.java).setAction(WorkTimer.ACTION_ALARM))
    assertNull(alarm)
  }

  @Test
  fun cancelAllCancelsTheWorkTimerToo() {
    ringIt()
    AlarmScheduler(context, store) { now }.cancelAll()
    assertNull(work.timer)
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertTrue(shadowOf(context.notifications()).allNotifications.isEmpty())
  }

  // ---- Rests unchanged (FR-013) ----

  @Test
  fun theRestAlarmAndTheWorkTimerLeaveEachOtherAlone() {
    AlarmScheduler(context, store) { now }.schedule(openRest(start), listOf(sealedLink))
    timer().schedule(mixTimer(start))
    timer().cancel()
    assertNotNull(store.scheduledRest)
    assertNotNull(restCountdown)
    assertEquals(listOf(start + 15 * MINUTE), context.alarmTimes(AlarmReceiver.ACTION_ALARM))

    timer().schedule(mixTimer(start))
    AlarmScheduler(context, store) { now }.cancel()
    assertNotNull(work.timer)
    assertNotNull(countdown)
    assertEquals(listOf(endAt), context.alarmTimes(WorkTimer.ACTION_ALARM))
  }

  // ---- Restart (Story 3, T020) ----

  /** What a restart does to the app: every alarm and notification gone, a new boot count. */
  private fun reboot() {
    val am = context.getSystemService(AlarmManager::class.java)
    context.alarmManager().scheduledAlarms.toList().forEach { it.operation?.let(am::cancel) }
    context.notifications().cancelAll()
    setBootCount(2)
  }

  private fun receive(action: String) = BootReceiver().onReceive(context, Intent(action))

  @Test
  fun afterARestartAWaitingTimerIsSetAgainForTheSameTime() {
    timer().schedule(mixTimer(start))
    reboot()
    now = start + 5 * MINUTE
    receive(Intent.ACTION_BOOT_COMPLETED)
    assertEquals(listOf(endAt), context.alarmTimes(WorkTimer.ACTION_ALARM))
    assertNotNull(countdown)
    assertEquals(Phase.WAITING, work.timer!!.phase)
  }

  @Test
  fun aTimerThatEndedWhileThePhoneWasOffPostsTheMissedNotice() {
    timer().schedule(mixTimer(start))
    reboot()
    now = endAt + 20 * MINUTE
    receive(Intent.ACTION_BOOT_COMPLETED)
    assertEquals("Mixing time is up (20 minutes ago). Tap Done when the dough has come together.", alarm!!.text())
    assertTrue(context.alarmTimes(WorkTimer.ACTION_ALARM).isEmpty())
    assertEquals(Phase.MISSED, work.timer!!.phase)
    assertEquals(emptyList<JournalEntry>(), store.readJournal(0))
  }

  @Test
  fun aRingCutShortByARestartIsMissed() {
    ringIt()
    reboot()
    now = endAt + 3 * MINUTE
    receive(Intent.ACTION_BOOT_COMPLETED)
    assertEquals(Phase.MISSED, work.timer!!.phase)
    assertFalse(alarm!!.insistent())
  }

  @Test
  fun afterAClockChangeAPastTimerIsSetSoItRingsNow() {
    timer().schedule(mixTimer(start))
    now = endAt + MINUTE
    receive(Intent.ACTION_TIME_CHANGED)
    assertEquals(listOf(endAt), context.alarmTimes(WorkTimer.ACTION_ALARM))
  }

  @Test
  fun withNoTimerARestartDoesNothing() {
    reboot()
    receive(Intent.ACTION_BOOT_COMPLETED)
    assertNull(work.timer)
    assertTrue(context.alarmTimes(WorkTimer.ACTION_ALARM).isEmpty())
  }
}
