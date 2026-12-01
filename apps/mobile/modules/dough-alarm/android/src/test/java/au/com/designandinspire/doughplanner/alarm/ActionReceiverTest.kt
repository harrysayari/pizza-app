package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import android.content.Intent
import androidx.test.core.app.ApplicationProvider
import org.json.JSONArray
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
import java.io.File

// Spec 008 T044 (contracts/alarm-module.md guarantees 3 and 4, research R7, FR-011, FR-022): Done
// on an alarm starts the next rest at the tap with the engine's clamp (checked against the
// engine's exported vectors), shifts the chain and journals `done`; 5 more minutes only within
// the rest's longest length, journalled as `snooze`, else E_SNOOZE_LIMIT.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ActionReceiverTest {
  private lateinit var context: Context
  private lateinit var store: Store
  private val start = 1_795_000_000_000L
  private var now = start

  private fun scheduler() = AlarmScheduler(context, store) { now }
  private fun actions() = AlarmActions(context, store) { now }
  private val ringing get() = shadowOf(context.notifications()).getNotification(RingCycle.NOTIFICATION_ID)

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

  private fun send(action: String, stepId: String? = null) {
    val intent = Intent(context, ActionReceiver::class.java).setAction(action)
    if (stepId != null) intent.putExtra(ActionReceiver.EXTRA_STEP_ID, stepId)
    ActionReceiver().onReceive(context, intent)
  }

  @Test
  fun doneStopsTheRingingAndStartsTheNextRestAtTheTap() {
    val fridgeTarget = start + 20 * HOUR
    scheduler().schedule(openRest(start), listOf(sealedLink, fridgeLink(fridgeTarget)))
    now = start + 15 * MINUTE
    context.fire(AlarmReceiver.ACTION_ALARM)
    assertNotNull(ringing)

    now = start + 22 * MINUTE // the cook taps Done 7 minutes after the alarm
    send(ActionReceiver.ACTION_DONE)

    assertNull(ringing)
    assertNull(context.alarmIntent(RingCycle.ACTION_STEP))
    val rest = store.scheduledRest!!
    assertEquals("poolish-rest-sealed", rest.stepId)
    assertEquals(now, rest.startedAt)
    assertEquals(now + HOUR, rest.alarmAt)
    assertEquals(Phase.WAITING, rest.phase)
    assertEquals("Sealed rest is over.", rest.title)
    assertEquals("Next: put it in the fridge.", rest.body)
    assertTrue(rest.nextIsRest)
    assertNull(rest.snoozeMaxAt)
    assertEquals(listOf(fridgeLink(fridgeTarget)), store.chain)
    assertEquals(now + HOUR, context.alarmTimes(AlarmReceiver.ACTION_ALARM).last())

    val done = store.readJournal(0).last()
    assertEquals("done", done.type)
    assertEquals("poolish-rest-open", done.stepId)
    assertEquals(now, done.at)

    val countdown = shadowOf(context.notifications()).getNotification(Countdown.NOTIFICATION_ID)
    assertEquals("Seal it and rest", countdown.title())
  }

  @Test
  fun doneOnARangedRestSetsItsLongestEndForFiveMoreMinutes() {
    val target = start + 20 * HOUR
    scheduler().schedule(openRest(start).copy(stepId = "poolish-rest-sealed"), listOf(fridgeLink(target)))
    now = start + HOUR
    actions().done()
    val rest = store.scheduledRest!!
    assertEquals(target, rest.alarmAt)
    assertEquals(now + 24 * HOUR, rest.snoozeMaxAt)
    assertEquals(emptyList<ChainLink>(), store.chain)
  }

  @Test
  fun doneGivesTheSameAlarmAsTheEngineForEveryVector() {
    val vectors = JSONArray(vectorFile().readText())
    assertTrue(vectors.length() > 0)
    for (i in 0 until vectors.length()) {
      val v = vectors.getJSONObject(i)
      val rule = v.getJSONObject("rule")
      val link = ChainLink(
        stepId = rule.getString("stepId"),
        target = if (rule.has("target")) rule.getLong("target") else null,
        minMs = rule.getLong("minMs"), maxMs = rule.getLong("maxMs"),
        title = "t", body = "b", countdownText = "c", nextIsRest = false, ranged = rule.getBoolean("ranged"),
      )
      val startedAt = v.getLong("startedAt")
      now = startedAt - 1
      scheduler().schedule(openRest(now - 15 * MINUTE).copy(alarmAt = now), listOf(link))
      now = startedAt
      actions().done()
      val rest = store.scheduledRest!!
      assertEquals("vector $i (${link.stepId})", v.getLong("alarmAt"), rest.alarmAt)
      assertEquals(startedAt, rest.startedAt)
      assertEquals(if (link.ranged) startedAt + link.maxMs else null, rest.snoozeMaxAt)
    }
  }

  @Test
  fun withoutARestToFollowDoneIsRefusedAndChangesNothing() {
    scheduler().schedule(proofRest(start), emptyList())
    now = start + HOUR
    val error = assertThrows(AlarmError::class.java) { actions().done() }
    assertEquals("E_NO_REST", error.code)
    send(ActionReceiver.ACTION_DONE) // the receiver swallows it
    assertEquals("final-proof", store.scheduledRest!!.stepId)
    assertTrue(store.readJournal(0).none { it.type == "done" })
  }

  @Test
  fun fiveMoreMinutesMovesTheAlarmAndJournalsIt() {
    val alarmAt = start + 16 * HOUR
    scheduler().schedule(fridgeRest(start, alarmAt), emptyList())
    now = alarmAt
    context.fire(AlarmReceiver.ACTION_ALARM)

    now = alarmAt + MINUTE
    send(ActionReceiver.ACTION_SNOOZE, "poolish-fridge")

    assertNull(ringing)
    val rest = store.scheduledRest!!
    assertEquals(alarmAt + 5 * MINUTE, rest.alarmAt)
    assertEquals(Phase.WAITING, rest.phase)
    assertEquals(alarmAt + 5 * MINUTE, context.alarmTimes(AlarmReceiver.ACTION_ALARM).last())
    val entry = store.readJournal(0).last()
    assertEquals("snooze", entry.type)
    assertEquals("poolish-fridge", entry.stepId)
    assertEquals(now, entry.at)
    assertEquals(alarmAt + 5 * MINUTE, entry.alarmAt)
  }

  @Test
  fun fiveMoreMinutesStopsAtTheLongestLength() {
    val max = start + 24 * HOUR
    scheduler().schedule(fridgeRest(start, max - 5 * MINUTE), emptyList())
    now = max - 5 * MINUTE
    assertEquals(max, actions().snooze("poolish-fridge"))
    val error = assertThrows(AlarmError::class.java) { actions().snooze("poolish-fridge") }
    assertEquals("E_SNOOZE_LIMIT", error.code)
    assertEquals(max, store.scheduledRest!!.alarmAt)
  }

  @Test
  fun fiveMoreMinutesIsRefusedOnFixedRestsAndWithoutARest() {
    scheduler().schedule(openRest(start), emptyList())
    assertEquals("E_SNOOZE_LIMIT", assertThrows(AlarmError::class.java) { actions().snooze("poolish-rest-open") }.code)
    assertEquals("E_NO_REST", assertThrows(AlarmError::class.java) { actions().snooze("poolish-fridge") }.code)
    scheduler().cancel()
    assertEquals("E_NO_REST", assertThrows(AlarmError::class.java) { actions().snooze("poolish-rest-open") }.code)
  }

  /** The engine's clamp vectors (packages/domain/tests/fixtures), found from the test's directory. */
  private fun vectorFile(): File {
    var dir: File? = File("").absoluteFile
    while (dir != null) {
      val f = File(dir, "packages/domain/tests/fixtures/alarm-vectors.json")
      if (f.isFile) return f
      dir = dir.parentFile
    }
    error("alarm-vectors.json not found above ${File("").absolutePath}")
  }
}
