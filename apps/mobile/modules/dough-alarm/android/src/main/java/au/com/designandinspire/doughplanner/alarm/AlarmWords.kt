package au.com.designandinspire.doughplanner.alarm

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

/** The time the receivers and the alarm screen read; tests replace it. */
object DoughClock {
  private val system: () -> Long = { System.currentTimeMillis() }

  @Volatile
  var now: () -> Long = system

  fun reset() {
    now = system
  }
}

// Spec 008 contracts/alarm-copy.md: the few words the module writes itself, in the same forms as
// the engine's formatClock, formatDayWords and formatSpokenDuration (packages/domain), on the
// phone's local calendar. Every other word arrives from the app, made by the engine.
object AlarmWords {
  private val WEEKDAYS = mapOf(
    DayOfWeek.MONDAY to "Monday", DayOfWeek.TUESDAY to "Tuesday", DayOfWeek.WEDNESDAY to "Wednesday",
    DayOfWeek.THURSDAY to "Thursday", DayOfWeek.FRIDAY to "Friday", DayOfWeek.SATURDAY to "Saturday",
    DayOfWeek.SUNDAY to "Sunday",
  )

  private fun local(at: Long) = Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault())

  fun localDate(at: Long): LocalDate = local(at).toLocalDate()

  /** "7:55 pm", "12:00 am" */
  fun clock(at: Long): String {
    val t = local(at)
    val h = t.hour
    val hour = if (h % 12 == 0) 12 else h % 12
    return "$hour:${t.minute.toString().padStart(2, '0')} ${if (h < 12) "am" else "pm"}"
  }

  /** "today", "tomorrow", or "on Saturday" beyond tomorrow. */
  fun dayWords(at: Long, now: Long): String {
    val days = ChronoUnit.DAYS.between(localDate(now), localDate(at))
    return when {
      days <= 0 -> "today"
      days == 1L -> "tomorrow"
      else -> "on ${WEEKDAYS.getValue(local(at).dayOfWeek)}"
    }
  }

  /** "1 minute", "15 minutes", "1 hour", "1 hour 30 minutes" */
  fun spokenDuration(minutes: Long): String {
    fun unit(n: Long, word: String) = "$n $word${if (n == 1L) "" else "s"}"
    if (minutes < 60) return unit(minutes, "minute")
    val h = minutes / 60
    val m = minutes % 60
    return if (m == 0L) unit(h, "hour") else "${unit(h, "hour")} ${unit(m, "minute")}"
  }

  /** "Ends tomorrow at 2:55 pm" (the countdown notification of a rest over 2 hours). */
  fun endsText(alarmAt: Long, now: Long): String = "Ends ${dayWords(alarmAt, now)} at ${clock(alarmAt)}"

  /** "The dough has risen (12 minutes ago). Next: cut into balls." (the missed notification). */
  fun missedText(title: String, body: String, alarmAt: Long, now: Long): String {
    val minutes = maxOf(1L, (now - alarmAt) / 60_000L)
    return "${title.removeSuffix(".")} (${spokenDuration(minutes)} ago). $body"
  }
}
