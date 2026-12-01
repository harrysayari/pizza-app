package au.com.designandinspire.doughplanner.alarm

import android.app.AlarmManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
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

// Spec 008 T038 (research R4, contracts/alarm-module.md): one alarm-clock alarm at alarmAt, replaced
// by the next, removed by cancel; bad times are refused with E_INVALID.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class AlarmSchedulerTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private lateinit var scheduler: AlarmScheduler
  private val now = 1_795_000_000_000L
  private val alarms get() = shadowOf(context.getSystemService(AlarmManager::class.java))

  private fun rest(stepId: String = "poolish-rest-open", startedAt: Long = now, alarmAt: Long = now + 900_000L) = RestRequest(
    stepId = stepId, startedAt = startedAt, alarmAt = alarmAt, title = "Uncovered rest is over.",
    body = "Next: seal it and rest 1 hour.", countdownText = "Next: seal it and rest 1 hour.", nextIsRest = true, snoozeMaxAt = null,
  )

  private val link = ChainLink(
    stepId = "poolish-rest-sealed", target = null, minMs = 3_600_000L, maxMs = 3_600_000L, title = "Sealed rest is over.",
    body = "Next: put it in the fridge.", countdownText = "Next: put it in the fridge.", nextIsRest = true, ranged = false,
  )

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    store = Store(context)
    store.cancelAll()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    scheduler = AlarmScheduler(context, store, now = { now })
  }

  @After
  fun tearDown() = ShadowAlarmManager.setCanScheduleExactAlarms(true)

  @Test
  fun setsAnAlarmClockAtAlarmAtThatOpensTheStep() {
    scheduler.schedule(rest(), listOf(link))
    val alarm = alarms.scheduledAlarms.single()
    assertEquals(now + 900_000L, alarm.triggerAtMs)
    val clock = alarm.alarmClockInfo
    assertNotNull(clock)
    assertEquals(now + 900_000L, clock!!.triggerTime)
    val show = shadowOf(clock.showIntent).savedIntent
    assertEquals("doughplanner://step/poolish-rest-open", show.dataString)
    assertEquals(context.packageName, show.`package`)
  }

  @Test
  fun storesTheRestAndItsChain() {
    scheduler.schedule(rest(), listOf(link))
    val stored = store.scheduledRest!!
    assertEquals("poolish-rest-open", stored.stepId)
    assertEquals(now + 900_000L, stored.alarmAt)
    assertEquals(Phase.WAITING, stored.phase)
    assertEquals(listOf(link), store.chain)
  }

  @Test
  fun replacesAnyPreviousAlarm() {
    scheduler.schedule(rest(), listOf(link))
    scheduler.schedule(rest(stepId = "poolish-rest-sealed", alarmAt = now + 3_600_000L), emptyList())
    assertEquals(listOf(now + 3_600_000L), alarms.scheduledAlarms.map { it.triggerAtMs })
    assertEquals("poolish-rest-sealed", store.scheduledRest!!.stepId)
    assertEquals(emptyList<ChainLink>(), store.chain)
  }

  @Test
  fun withoutExactAlarmsItStillSetsAnInexactAlarm() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    scheduler.schedule(rest(), emptyList())
    val alarm = alarms.scheduledAlarms.single()
    assertNull(alarm.alarmClockInfo)
    assertTrue(alarm.allowWhileIdle)
    assertEquals(now + 900_000L, alarm.triggerAtMs)
  }

  @Test
  fun cancelRemovesTheAlarmTheRestAndTheChain() {
    scheduler.schedule(rest(), listOf(link))
    scheduler.cancel()
    assertEquals(0, alarms.scheduledAlarms.size)
    assertNull(store.scheduledRest)
    assertEquals(emptyList<ChainLink>(), store.chain)
  }

  @Test
  fun refusesBadTimes() {
    val early = assertThrows(AlarmError::class.java) { scheduler.schedule(rest(alarmAt = now - 1), emptyList()) }
    assertEquals("E_INVALID", early.code)
    val badLink = assertThrows(AlarmError::class.java) { scheduler.schedule(rest(), listOf(link.copy(minMs = 2, maxMs = 1))) }
    assertEquals("E_INVALID", badLink.code)
    assertEquals(0, alarms.scheduledAlarms.size)
  }
}
