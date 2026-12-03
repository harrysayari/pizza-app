package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.app.Notification
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.Button
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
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

// Spec 011 (FR-008 to FR-010, contracts/start-alarm-module.md): the start alarm at the suggested
// start time rings like a rest's alarm (alarm clock, insistent alarm notification over the lock
// screen, 2 minutes, again at 7, the missed notice at 9), with one heads-up 30 minutes before; Open
// and Stop on the alarm; cancelled by cancelStartAlarm and cancelAll; set again after a restart.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class StartAlarmTest {
  private lateinit var context: Context
  private val start = 1_795_000_000_000L
  private val at = start + 4 * HOUR + 37 * MINUTE
  private var now = start

  private val request = StartAlarmRequest(
    at = at, title = "Time to start your pizza dough.", body = "Open to begin: Mix the poolish.",
    headsUpAt = at - 30 * MINUTE, headsUpText = "Pizza dough: start in 30 minutes.",
  )

  private fun startAlarm() = StartAlarm(context) { now }
  private fun shown(id: Int): Notification? = shadowOf(context.notifications()).getNotification(id)
  private val alarm get() = shown(StartAlarm.NOTIFICATION_ID)
  private val headsUp get() = shown(StartAlarm.HEADS_UP_ID)
  private fun deliver(action: String) {
    val intent = requireNotNull(context.alarmIntent(action)) { "no alarm set for $action" }
    StartAlarmReceiver().onReceive(context, intent)
  }

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    StartAlarm(context).cancel()
    Store(context).cancelAll()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    now = start
    DoughClock.now = { now }
  }

  @After
  fun tearDown() {
    DoughClock.reset()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
  }

  @Test
  fun setsAnAlarmClockAtTheStartThatOpensTheStartLinkAndAHeadsUpBefore() {
    startAlarm().schedule(request)
    val ring = context.alarmManager().scheduledAlarms.single { shadowOf(it.operation).savedIntent.action == StartAlarm.ACTION_RING }
    assertEquals(at, ring.triggerAtMs)
    assertNotNull(ring.alarmClockInfo)
    assertEquals("doughplanner://start", shadowOf(ring.alarmClockInfo!!.showIntent).savedIntent.dataString)
    assertEquals(listOf(at - 30 * MINUTE), context.alarmTimes(StartAlarm.ACTION_HEADS_UP))
    assertEquals(request, startAlarm().stored?.request)
  }

  @Test
  fun noHeadsUpWhenItIsNotAhead() {
    startAlarm().schedule(request.copy(headsUpAt = null, headsUpText = null))
    assertEquals(emptyList<Long>(), context.alarmTimes(StartAlarm.ACTION_HEADS_UP))
    now = at - 20 * MINUTE
    startAlarm().schedule(request)
    assertEquals(emptyList<Long>(), context.alarmTimes(StartAlarm.ACTION_HEADS_UP))
  }

  @Test
  fun withoutExactAlarmsItIsAnInexactAlarmThatStillFiresWhileIdle() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    startAlarm().schedule(request)
    val ring = context.alarmManager().scheduledAlarms.single { shadowOf(it.operation).savedIntent.action == StartAlarm.ACTION_RING }
    assertNull(ring.alarmClockInfo)
    assertTrue(ring.allowWhileIdle)
  }

  @Test
  fun theHeadsUpPostsItsTextAndOpensTheSchedule() {
    startAlarm().schedule(request)
    now = at - 30 * MINUTE
    deliver(StartAlarm.ACTION_HEADS_UP)
    val n = headsUp!!
    assertEquals("Pizza dough: start in 30 minutes.", n.text())
    assertEquals(Channels.REMINDER, n.channelId)
    assertEquals("doughplanner://schedule", shadowOf(n.contentIntent).savedIntent.dataString)
  }

  @Test
  fun atTheStartItRingsLikeARestAlarmWithOpenAndStop() {
    startAlarm().schedule(request)
    now = at - 30 * MINUTE
    deliver(StartAlarm.ACTION_HEADS_UP)
    now = at
    deliver(StartAlarm.ACTION_RING)

    val n = alarm!!
    assertEquals(Channels.ALARM, n.channelId)
    assertEquals(Notification.CATEGORY_ALARM, n.category)
    assertTrue(n.insistent())
    assertEquals("Time to start your pizza dough.", n.title())
    assertEquals("Open to begin: Mix the poolish.", n.text())
    assertEquals(StartAlarmActivity::class.java.name, shadowOf(n.fullScreenIntent).savedIntent.component?.className)
    assertEquals(listOf("Open", "Stop"), n.actionTitles())
    assertNull(headsUp) // the heads-up gives way to the alarm
    assertEquals(Phase.RINGING, startAlarm().stored?.phase)
    assertEquals(listOf(at + 2 * MINUTE), context.alarmTimes(StartAlarm.ACTION_STEP))
  }

  @Test
  fun quietAfter2MinutesAgainAt7AndTheMissedNoticeAt9() {
    startAlarm().schedule(request)
    now = at
    deliver(StartAlarm.ACTION_RING)
    now = at + 2 * MINUTE
    deliver(StartAlarm.ACTION_STEP)
    assertEquals(Channels.MISSED, alarm!!.channelId)
    assertEquals(listOf(at + 7 * MINUTE), context.alarmTimes(StartAlarm.ACTION_STEP))
    now = at + 7 * MINUTE
    deliver(StartAlarm.ACTION_STEP)
    assertEquals(Channels.ALARM, alarm!!.channelId)
    assertTrue(alarm!!.insistent())
    now = at + 9 * MINUTE
    deliver(StartAlarm.ACTION_STEP)
    val missed = alarm!!
    assertEquals("Time to start your pizza dough (9 minutes ago). Open to begin: Mix the poolish.", missed.text())
    assertEquals("doughplanner://start", shadowOf(missed.contentIntent).savedIntent.dataString)
    assertEquals(Phase.MISSED, startAlarm().stored?.phase)
  }

  @Test
  fun stopOnTheNotificationSilencesItAndForgetsIt() {
    startAlarm().schedule(request)
    now = at
    deliver(StartAlarm.ACTION_RING)
    val stop = alarm!!.actions.single { it.title == "Stop" }
    StartAlarmReceiver().onReceive(context, shadowOf(stop.actionIntent).savedIntent)
    assertNull(alarm)
    assertNull(startAlarm().stored)
    assertEquals(emptyList<Long>(), context.alarmTimes(StartAlarm.ACTION_STEP))
  }

  @Test
  fun theAlarmScreenSaysItIsTimeToStartWithOpenFirstAndStop() {
    startAlarm().schedule(request)
    now = at
    deliver(StartAlarm.ACTION_RING)
    val activity = Robolectric.buildActivity(StartAlarmActivity::class.java).setup().get()
    assertEquals("Time to start your pizza dough.", activity.findViewById<TextView>(R.id.alarm_title).text.toString())
    assertEquals("Open to begin: Mix the poolish.", activity.findViewById<TextView>(R.id.alarm_body).text.toString())
    val open = activity.findViewById<Button>(R.id.alarm_done)
    val stop = activity.findViewById<Button>(R.id.alarm_open)
    assertEquals("Open", open.text.toString())
    assertEquals("Open", open.contentDescription.toString())
    assertEquals("Stop", stop.text.toString())
    assertEquals("Stop", stop.contentDescription.toString())
    assertEquals(View.GONE, activity.findViewById<Button>(R.id.alarm_snooze).visibility)

    open.performClick()
    val started = shadowOf(activity).nextStartedActivity
    assertEquals("doughplanner://start", started.dataString)
    assertEquals(context.packageName, started.`package`)
    assertNull(alarm)
    assertNull(startAlarm().stored)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun stopOnTheScreenForgetsItWithoutOpeningTheApp() {
    startAlarm().schedule(request)
    now = at
    deliver(StartAlarm.ACTION_RING)
    val activity = Robolectric.buildActivity(StartAlarmActivity::class.java).setup().get()
    activity.findViewById<Button>(R.id.alarm_open).performClick()
    assertNull(shadowOf(activity).nextStartedActivity)
    assertNull(startAlarm().stored)
    assertNull(alarm)
    assertTrue(activity.isFinishing)
  }

  @Test
  fun theNotificationsOpenGoesThroughTheScreenToTheStartLink() {
    startAlarm().schedule(request)
    now = at
    deliver(StartAlarm.ACTION_RING)
    val open = alarm!!.actions.single { it.title == "Open" }
    val intent = shadowOf(open.actionIntent).savedIntent
    val activity = Robolectric.buildActivity(StartAlarmActivity::class.java, intent).setup().get()
    assertEquals("doughplanner://start", shadowOf(activity).nextStartedActivity.dataString)
    assertNull(startAlarm().stored)
  }

  @Test
  fun cancelRemovesTheAlarmsTheNotificationsAndTheStoredAlarm() {
    startAlarm().schedule(request)
    now = at - 30 * MINUTE
    deliver(StartAlarm.ACTION_HEADS_UP)
    startAlarm().cancel()
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertNull(headsUp)
    assertNull(startAlarm().stored)
  }

  @Test
  fun aCancelledAlarmThatFiresLateDoesNothing() {
    startAlarm().schedule(request)
    val ring = context.alarmIntent(StartAlarm.ACTION_RING)!!
    startAlarm().cancel()
    now = at
    StartAlarmReceiver().onReceive(context, ring)
    assertNull(alarm)
  }

  @Test
  fun cancelAllCancelsTheStartAlarmToo() {
    startAlarm().schedule(request)
    AlarmScheduler(context, Store(context)) { now }.cancelAll()
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertNull(startAlarm().stored)
  }

  @Test
  fun schedulingAgainReplacesIt() {
    startAlarm().schedule(request)
    startAlarm().schedule(request.copy(at = at + HOUR, headsUpAt = at + 30 * MINUTE))
    assertEquals(listOf(at + HOUR), context.alarmTimes(StartAlarm.ACTION_RING))
    assertEquals(listOf(at + 30 * MINUTE), context.alarmTimes(StartAlarm.ACTION_HEADS_UP))
  }

  private fun reboot() {
    val am = context.getSystemService(AlarmManager::class.java)
    context.alarmManager().scheduledAlarms.toList().forEach { it.operation?.let(am::cancel) }
    context.notifications().cancelAll()
  }

  @Test
  fun afterARestartAWaitingAlarmIsSetAgainWithItsHeadsUp() {
    startAlarm().schedule(request)
    reboot()
    now = start + HOUR
    BootReceiver().onReceive(context, Intent(Intent.ACTION_BOOT_COMPLETED))
    assertEquals(listOf(at), context.alarmTimes(StartAlarm.ACTION_RING))
    assertEquals(listOf(at - 30 * MINUTE), context.alarmTimes(StartAlarm.ACTION_HEADS_UP))
  }

  @Test
  fun afterARestartPastTheHeadsUpOnlyTheAlarmIsSet() {
    startAlarm().schedule(request)
    reboot()
    now = at - 10 * MINUTE
    BootReceiver().onReceive(context, Intent(Intent.ACTION_MY_PACKAGE_REPLACED))
    assertEquals(listOf(at), context.alarmTimes(StartAlarm.ACTION_RING))
    assertEquals(emptyList<Long>(), context.alarmTimes(StartAlarm.ACTION_HEADS_UP))
  }

  @Test
  fun anAlarmWhoseTimePassedWhileThePhoneWasOffPostsTheMissedNotice() {
    startAlarm().schedule(request)
    reboot()
    now = at + 20 * MINUTE
    BootReceiver().onReceive(context, Intent(Intent.ACTION_BOOT_COMPLETED))
    assertTrue(context.alarmManager().scheduledAlarms.isEmpty())
    assertEquals("Time to start your pizza dough (20 minutes ago). Open to begin: Mix the poolish.", alarm!!.text())
    assertEquals(Phase.MISSED, startAlarm().stored?.phase)
  }

  @Test
  fun aRingCutShortByARestartPostsTheMissedNotice() {
    startAlarm().schedule(request)
    now = at
    deliver(StartAlarm.ACTION_RING)
    reboot()
    now = at + 3 * MINUTE
    BootReceiver().onReceive(context, Intent(Intent.ACTION_BOOT_COMPLETED))
    assertEquals("Time to start your pizza dough (3 minutes ago). Open to begin: Mix the poolish.", alarm!!.text())
  }

  @Test
  fun afterTheClockIsSetPastTheStartItRingsAtOnce() {
    startAlarm().schedule(request)
    now = at + 5 * MINUTE
    BootReceiver().onReceive(context, Intent(Intent.ACTION_TIME_CHANGED))
    assertEquals(listOf(at), context.alarmTimes(StartAlarm.ACTION_RING))
  }
}
