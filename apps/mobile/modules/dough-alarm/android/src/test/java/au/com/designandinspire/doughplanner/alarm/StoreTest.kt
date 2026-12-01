package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

// Spec 008 T032, data-model.md §3: the module's store, readable by receivers without JavaScript.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class StoreTest {
  private lateinit var store: Store

  private val rest = ScheduledRest(
    stepId = "poolish-fridge", startedAt = 1_000L, alarmAt = 86_401_000L, alarmElapsed = 5_000L, bootCount = 3,
    title = "Fridge rest is over.", body = "Next: take the poolish out of the fridge.",
    countdownText = "Next: take the poolish out of the fridge.", nextIsRest = true, snoozeMaxAt = 86_401_000L,
    phase = Phase.WAITING,
  )
  private val link = ChainLink(
    stepId = "poolish-warm", target = null, minMs = 3_600_000L, maxMs = 3_600_000L, title = "Poolish is ready.",
    body = "Next: add the flours.", countdownText = "Next: add the flours.", nextIsRest = false, ranged = false,
  )

  @Before
  fun setUp() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    store = Store(context)
    store.cancelAll()
    store.clearJournal(Long.MAX_VALUE)
  }

  @Test
  fun scheduledRestRoundTrips() {
    store.scheduledRest = rest
    assertEquals(rest, store.scheduledRest)
    store.scheduledRest = rest.copy(snoozeMaxAt = null, phase = Phase.RINGING)
    assertEquals(rest.copy(snoozeMaxAt = null, phase = Phase.RINGING), store.scheduledRest)
  }

  @Test
  fun holdsAtMostOneRest() {
    store.scheduledRest = rest
    store.scheduledRest = rest.copy(stepId = "final-proof")
    assertEquals("final-proof", store.scheduledRest?.stepId)
    store.scheduledRest = null
    assertNull(store.scheduledRest)
  }

  @Test
  fun chainAndRemindersRoundTrip() {
    store.chain = listOf(link, link.copy(stepId = "x", target = 9L, ranged = true))
    assertEquals(listOf(link, link.copy(stepId = "x", target = 9L, ranged = true)), store.chain)
    val reminders = listOf(Reminder("start-30", 100L, "Pizza dough: start in 30 minutes."), Reminder("start", 200L, "Time to start your pizza dough."))
    store.reminders = reminders
    assertEquals(reminders, store.reminders)
  }

  @Test
  fun journalNumbersEntriesAndKeepsTheLast50() {
    for (i in 1..55) store.appendJournal("rang", "poolish-rest-open", i.toLong())
    val all = store.readJournal(0)
    assertEquals(50, all.size)
    assertEquals(6L, all.first().seq)
    assertEquals(55L, all.last().seq)
    assertEquals(listOf(54L, 55L), store.readJournal(53).map { it.seq })
  }

  @Test
  fun snoozeEntriesKeepTheirAlarmTime() {
    store.appendJournal("snooze", "final-proof", 10L, alarmAt = 20L)
    assertEquals(JournalEntry(1L, "snooze", "final-proof", 10L, 20L), store.readJournal(0).single())
  }

  @Test
  fun clearJournalRemovesUpToSeq() {
    for (i in 1..4) store.appendJournal("done", "s$i", i.toLong())
    store.clearJournal(2)
    assertEquals(listOf(3L, 4L), store.readJournal(0).map { it.seq })
    store.appendJournal("done", "s5", 5L)
    assertEquals(5L, store.readJournal(0).last().seq)
  }

  @Test
  fun cancelAllClearsEverythingButTheJournal() {
    store.scheduledRest = rest
    store.chain = listOf(link)
    store.reminders = listOf(Reminder("start", 1L, "Time to start your pizza dough."))
    store.appendJournal("missed", "poolish-fridge", 1L)
    store.cancelAll()
    assertNull(store.scheduledRest)
    assertEquals(emptyList<ChainLink>(), store.chain)
    assertEquals(emptyList<Reminder>(), store.reminders)
    assertEquals(1, store.readJournal(0).size)
  }
}
