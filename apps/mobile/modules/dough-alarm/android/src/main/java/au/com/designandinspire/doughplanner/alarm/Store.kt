package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

// Spec 008 data-model.md §3: what the module keeps in SharedPreferences, so the alarm receivers,
// the boot receiver and the alarm screen work without JavaScript. The app is the owner; the module
// writes only the journal and the fields that Done or 5 more minutes on an alarm change.

enum class Phase(val wire: String) {
  WAITING("waiting"), RINGING("ringing"), REPEAT_WAIT("repeat-wait"), REPEATING("repeating"), MISSED("missed");

  companion object {
    fun of(wire: String): Phase = entries.firstOrNull { it.wire == wire } ?: WAITING
  }
}

data class ScheduledRest(
  val stepId: String,
  val startedAt: Long,
  /** Wall-clock alarm time (ms since epoch). */
  val alarmAt: Long,
  /** The same moment on the elapsed-realtime clock, valid while bootCount is unchanged. */
  val alarmElapsed: Long,
  val bootCount: Int,
  val title: String,
  val body: String,
  val countdownText: String,
  val nextIsRest: Boolean,
  val snoozeMaxAt: Long?,
  val phase: Phase,
)

data class ChainLink(
  val stepId: String,
  val target: Long?,
  val minMs: Long,
  val maxMs: Long,
  val title: String,
  val body: String,
  val countdownText: String,
  val nextIsRest: Boolean,
  val ranged: Boolean,
)

data class Reminder(val id: String, val at: Long, val text: String)

data class JournalEntry(val seq: Long, val type: String, val stepId: String, val at: Long, val alarmAt: Long? = null)

class Store(context: Context) {
  private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** At most one rest alarm (FR-014): setting a new one replaces the old. */
  var scheduledRest: ScheduledRest?
    get() = prefs.getString(KEY_REST, null)?.let { restFrom(JSONObject(it)) }
    set(value) = edit { if (value == null) remove(KEY_REST) else putString(KEY_REST, restJson(value).toString()) }

  var chain: List<ChainLink>
    get() = array(KEY_CHAIN).map(::linkFrom)
    set(value) = edit { putString(KEY_CHAIN, JSONArray(value.map(::linkJson)).toString()) }

  var reminders: List<Reminder>
    get() = array(KEY_REMINDERS).map { Reminder(it.getString("id"), it.getLong("at"), it.getString("text")) }
    set(value) = edit {
      putString(KEY_REMINDERS, JSONArray(value.map { JSONObject().put("id", it.id).put("at", it.at).put("text", it.text) }).toString())
    }

  /** Appends one entry with the next sequence number; keeps the last 50. */
  @Synchronized
  fun appendJournal(type: String, stepId: String, at: Long, alarmAt: Long? = null): JournalEntry {
    val seq = prefs.getLong(KEY_SEQ, 0L) + 1
    val entry = JournalEntry(seq, type, stepId, at, alarmAt)
    val kept = (journal() + entry).takeLast(JOURNAL_MAX)
    edit {
      putLong(KEY_SEQ, seq)
      putString(KEY_JOURNAL, JSONArray(kept.map(::entryJson)).toString())
    }
    return entry
  }

  fun readJournal(afterSeq: Long): List<JournalEntry> = journal().filter { it.seq > afterSeq }

  /** The app clears what it has applied. Sequence numbers keep counting. */
  @Synchronized
  fun clearJournal(uptoSeq: Long) {
    edit { putString(KEY_JOURNAL, JSONArray(journal().filter { it.seq > uptoSeq }.map(::entryJson)).toString()) }
  }

  /** New plan / Clear saved data (FR-035): everything except the journal. */
  fun cancelAll() = edit {
    remove(KEY_REST)
    remove(KEY_CHAIN)
    remove(KEY_REMINDERS)
  }

  private fun journal(): List<JournalEntry> = array(KEY_JOURNAL).map {
    JournalEntry(it.getLong("seq"), it.getString("type"), it.getString("stepId"), it.getLong("at"), it.optLongOrNull("alarmAt"))
  }

  private fun array(key: String): List<JSONObject> {
    val text = prefs.getString(key, null) ?: return emptyList()
    val a = JSONArray(text)
    return (0 until a.length()).map { a.getJSONObject(it) }
  }

  private inline fun edit(block: android.content.SharedPreferences.Editor.() -> Unit) {
    // commit(), not apply(): a receiver may be killed right after it writes.
    prefs.edit().apply(block).commit()
  }

  companion object {
    const val PREFS = "dough-alarm"
    const val JOURNAL_MAX = 50
    private const val KEY_REST = "rest"
    private const val KEY_CHAIN = "chain"
    private const val KEY_REMINDERS = "reminders"
    private const val KEY_JOURNAL = "journal"
    private const val KEY_SEQ = "journalSeq"

    private fun JSONObject.optLongOrNull(name: String): Long? = if (has(name) && !isNull(name)) getLong(name) else null

    private fun restJson(r: ScheduledRest) = JSONObject()
      .put("stepId", r.stepId).put("startedAt", r.startedAt).put("alarmAt", r.alarmAt)
      .put("alarmElapsed", r.alarmElapsed).put("bootCount", r.bootCount)
      .put("title", r.title).put("body", r.body).put("countdownText", r.countdownText)
      .put("nextIsRest", r.nextIsRest).put("snoozeMaxAt", r.snoozeMaxAt ?: JSONObject.NULL).put("phase", r.phase.wire)

    private fun restFrom(o: JSONObject) = ScheduledRest(
      o.getString("stepId"), o.getLong("startedAt"), o.getLong("alarmAt"), o.getLong("alarmElapsed"), o.getInt("bootCount"),
      o.getString("title"), o.getString("body"), o.getString("countdownText"), o.getBoolean("nextIsRest"),
      o.optLongOrNull("snoozeMaxAt"), Phase.of(o.getString("phase")),
    )

    private fun linkJson(l: ChainLink) = JSONObject()
      .put("stepId", l.stepId).put("target", l.target ?: JSONObject.NULL).put("minMs", l.minMs).put("maxMs", l.maxMs)
      .put("title", l.title).put("body", l.body).put("countdownText", l.countdownText)
      .put("nextIsRest", l.nextIsRest).put("ranged", l.ranged)

    private fun linkFrom(o: JSONObject) = ChainLink(
      o.getString("stepId"), o.optLongOrNull("target"), o.getLong("minMs"), o.getLong("maxMs"), o.getString("title"),
      o.getString("body"), o.getString("countdownText"), o.getBoolean("nextIsRest"), o.getBoolean("ranged"),
    )

    private fun entryJson(e: JournalEntry) = JSONObject()
      .put("seq", e.seq).put("type", e.type).put("stepId", e.stepId).put("at", e.at).put("alarmAt", e.alarmAt ?: JSONObject.NULL)
  }
}
