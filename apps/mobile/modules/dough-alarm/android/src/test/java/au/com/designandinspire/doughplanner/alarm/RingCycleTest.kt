package au.com.designandinspire.doughplanner.alarm

import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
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

// Spec 008 T043 (contracts/alarm-module.md guarantee 2, research R5, FR-020, FR-023): at alarmAt the
// insistent alarm-category notification opens the alarm screen; it rings 2 minutes, is quiet 5,
// rings 2 more, then leaves "<title> (<n> minutes ago). <body>"; each phase is journalled.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class RingCycleTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private val defaultOnScreen = InAppRinger.onScreen
  private val start = 1_795_000_000_000L
  private val alarmAt = start + 15 * MINUTE
  private var now = start

  private val alarm: Notification? get() = shadowOf(context.notifications()).getNotification(RingCycle.NOTIFICATION_ID)

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    store = Store(context)
    store.cancelAll()
    store.clearJournal(Long.MAX_VALUE)
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    now = start
    DoughClock.now = { now }
    AlarmScheduler(context, store) { now }.schedule(openRest(start), listOf(sealedLink))
  }

  @After
  fun tearDown() {
    DoughClock.reset()
    InAppRinger.stop()
    InAppRinger.onScreen = defaultOnScreen
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
  }

  private fun journalTypes() = store.readJournal(0).map { it.type }

  // FR-025 is "on screen": found in the spec 008 T083 rehearsal, where the step screen's ticker,
  // still running after Home and lock, rang in the app (muted by Android) and quieted this alarm.
  @Test
  fun anInAppRingAskedForOffScreenIsIgnoredSoTheRestAlarmStillRings() {
    InAppRinger.onScreen = { false }
    now = alarmAt
    InAppRinger.start(context)
    assertFalse(InAppRinger.isRinging)
    context.fire(AlarmReceiver.ACTION_ALARM)
    assertEquals(Channels.ALARM, alarm!!.channelId)
    assertTrue(alarm!!.insistent())
    assertNotNull(alarm!!.fullScreenIntent)
  }

  @Test
  fun anInAppRingAskedForOffScreenDoesNotSilenceTheRingingRestAlarm() {
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    InAppRinger.onScreen = { false }
    InAppRinger.start(context)
    assertTrue(alarm!!.insistent())
    assertEquals(listOf(alarmAt + 2 * MINUTE), context.alarmTimes(RingCycle.ACTION_STEP))
  }

  @Test
  fun onScreenTheAppTakesOverTheRing() {
    InAppRinger.onScreen = { true }
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    InAppRinger.start(context)
    assertTrue(InAppRinger.isRinging)
    assertNull(alarm)
  }

  @Test
  fun atAlarmAtItRingsAnInsistentAlarmThatOpensTheAlarmScreen() {
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)

    val n = alarm!!
    assertEquals(Channels.ALARM, n.channelId)
    assertEquals(Notification.CATEGORY_ALARM, n.category)
    assertTrue(n.insistent())
    assertEquals(Notification.VISIBILITY_PUBLIC, n.visibility)
    assertEquals("Uncovered rest is over.", n.title())
    assertEquals("Next: seal it and rest 1 hour.", n.text())
    val screen = shadowOf(n.fullScreenIntent).savedIntent
    assertEquals(AlarmActivity::class.java.name, screen.component?.className)
    assertEquals(listOf("Done", "Open"), n.actionTitles())

    assertEquals(Phase.RINGING, store.scheduledRest!!.phase)
    assertEquals(listOf("rang"), journalTypes())
    assertEquals(alarmAt, store.readJournal(0).single().at)
    assertEquals(listOf(alarmAt + 2 * MINUTE), context.alarmTimes(RingCycle.ACTION_STEP))
  }

  @Test
  fun theAlarmChannelUsesAlarmAudioSoDoNotDisturbTreatsItLikeAClockAlarm() {
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    val channel = context.notifications().getNotificationChannel(Channels.ALARM)
    assertEquals(NotificationManager.IMPORTANCE_HIGH, channel.importance)
    assertEquals(AudioAttributes.USAGE_ALARM, channel.audioAttributes.usage)
    assertNotNull(channel.sound)
    assertTrue(channel.shouldVibrate())
    assertEquals(Notification.VISIBILITY_PUBLIC, channel.lockscreenVisibility)
  }

  @Test
  fun ringsTwoMinutesThenQuietThenTwoMoreThenLeavesTheMissedNotice() {
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)

    now = alarmAt + 2 * MINUTE
    context.fire(RingCycle.ACTION_STEP)
    assertFalse(alarm!!.insistent())
    assertEquals(Channels.MISSED, alarm!!.channelId)
    assertEquals(Phase.REPEAT_WAIT, store.scheduledRest!!.phase)
    assertEquals(alarmAt + 7 * MINUTE, context.alarmTimes(RingCycle.ACTION_STEP).last())

    now = alarmAt + 7 * MINUTE
    context.fire(RingCycle.ACTION_STEP)
    assertTrue(alarm!!.insistent())
    assertEquals(Channels.ALARM, alarm!!.channelId)
    assertEquals(Phase.REPEATING, store.scheduledRest!!.phase)
    assertEquals(alarmAt + 9 * MINUTE, context.alarmTimes(RingCycle.ACTION_STEP).last())

    now = alarmAt + 9 * MINUTE
    context.fire(RingCycle.ACTION_STEP)
    val missed = alarm!!
    assertFalse(missed.insistent())
    assertEquals(Channels.MISSED, missed.channelId)
    assertNull(missed.fullScreenIntent)
    assertEquals("Uncovered rest is over (9 minutes ago). Next: seal it and rest 1 hour.", missed.text())
    assertEquals("doughplanner://step/poolish-rest-open", shadowOf(missed.contentIntent).savedIntent.dataString)
    assertEquals(Phase.MISSED, store.scheduledRest!!.phase)
    assertEquals(listOf("rang", "missed"), journalTypes())
    assertEquals(alarmAt + 9 * MINUTE, store.readJournal(0).last().at)
  }

  @Test
  fun theMissedNoticeSaysHowLongAgoTheRestEndedWhenItRangLate() {
    now = alarmAt + 61 * MINUTE // an inexact alarm, delivered an hour late
    context.fire(AlarmReceiver.ACTION_ALARM)
    assertEquals(listOf(now + 2 * MINUTE), context.alarmTimes(RingCycle.ACTION_STEP))
    now += 2 * MINUTE; context.fire(RingCycle.ACTION_STEP)
    now += 5 * MINUTE; context.fire(RingCycle.ACTION_STEP)
    now += 2 * MINUTE; context.fire(RingCycle.ACTION_STEP)
    assertEquals("Uncovered rest is over (1 hour 10 minutes ago). Next: seal it and rest 1 hour.", alarm!!.text())
  }

  @Test
  fun ringingRemovesTheCountdown() {
    assertNotNull(shadowOf(context.notifications()).getNotification(Countdown.NOTIFICATION_ID))
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    assertNull(shadowOf(context.notifications()).getNotification(Countdown.NOTIFICATION_ID))
  }

  @Test
  fun aRangedRestOffersFiveMoreMinutesOnlyWithinItsLongestLength() {
    AlarmScheduler(context, store) { now }.schedule(proofRest(start), emptyList())
    now = start + HOUR
    context.fire(AlarmReceiver.ACTION_ALARM)
    assertEquals(listOf("5 more minutes", "Open"), alarm!!.actionTitles())

    AlarmScheduler(context, store) { now }.schedule(proofRest(start).copy(alarmAt = start + 2 * HOUR - 4 * MINUTE), emptyList())
    now = start + 2 * HOUR - 4 * MINUTE
    context.fire(AlarmReceiver.ACTION_ALARM)
    assertEquals(listOf("Open"), alarm!!.actionTitles())
  }

  @Test
  fun aStaleStepForAnotherRestIsIgnored() {
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    val stale = context.alarmIntent(RingCycle.ACTION_STEP)!!.putExtra(RingCycle.EXTRA_STEP_ID, "final-bulk")
    now = alarmAt + 2 * MINUTE
    AlarmReceiver().onReceive(context, stale)
    assertEquals(Phase.RINGING, store.scheduledRest!!.phase)
    assertTrue(alarm!!.insistent())
  }

  @Test
  fun withoutExactAlarmsItIsAPlainAlertWithoutTheAlarmScreen() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    assertEquals(Channels.ALERT, alarm!!.channelId)
    assertNull(alarm!!.fullScreenIntent)
    assertEquals(listOf("rang"), journalTypes())
  }

  @Test
  fun cancelRestStopsTheRinging() {
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)
    AlarmScheduler(context, store) { now }.cancel()
    assertNull(alarm)
    assertNull(context.alarmIntent(RingCycle.ACTION_STEP))
    assertNull(context.alarmIntent(AlarmReceiver.ACTION_ALARM))
  }
}
