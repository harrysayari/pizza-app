# Contract: start reminder calendar file

RFC 5545. It has the same line rules as `specs/001-pizza-dough-planner/contracts/calendar-ics.md`: CRLF endings, lines folded at 75 octets, UTC times, and text escaped.

```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Pizza Dough Planner//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:<planId>-start@pizza-dough-planner
DTSTAMP:<export instant, UTC>
DTSTART:<plan.steps[0].startAt, UTC>
DTEND:<startAt + 15 min, UTC>
SUMMARY:Pizza dough: time to start
DESCRIPTION:Open Pizza Dough Planner and start with: Mix the poolish.
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Pizza dough: start in 30 minutes.
TRIGGER;RELATED=START:-PT30M
END:VALARM
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Time to start your pizza dough.
TRIGGER;RELATED=START:PT0S
END:VALARM
END:VEVENT
END:VCALENDAR
```

## Rules

- Exactly one `VEVENT`, with two `VALARM`s in this order: 30 min before, then at the start.
- Triggers are relative to the start, never `VALUE=DATE-TIME`: Outlook ignores absolute triggers on import, and relative ones are the most widely honoured. Apple Calendar shows the two as "Alert" and "Second alert". Google Calendar often drops alerts from imported files and applies its own default reminder (30 min unless the user changed it).
- The UID is stable for a plan (same request and bake time) and never equals any full-plan export UID, which end in `-<step id>@…`.
- The filename is `pizza-dough-start-<YYYY-MM-DD>.ics`, using the local date of `startAt`.
- The event is not `TRANSP:TRANSPARENT`: it is a real reminder, so it shows as busy for 15 min.
- It is handed over by `deliver()`: download first, then the share sheet. The result `failed` means the failed state.
