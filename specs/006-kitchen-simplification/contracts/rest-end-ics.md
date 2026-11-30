# Contract: Add to calendar file (spec 006)

This replaces the per-step file from `specs/001-pizza-dough-planner/contracts/calendar-ics.md`. The line rules are unchanged: CRLF endings, lines folded at 75 octets, UTC times, and text escaped.

```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Pizza Dough Planner//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:<planId>-poolish-rest-open@pizza-dough-planner
DTSTAMP:<export instant>
DTSTART:<poolish-rest-open endAt>
DTEND:<+5 min>
SUMMARY:Pizza dough: Seal it and rest
DESCRIPTION:Rest over. Next: Seal the container and rest it at room temperature for 1 hour.
TRANSP:TRANSPARENT
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:Seal it and rest
TRIGGER;RELATED=START:PT0S
END:VALARM
END:VEVENT
… one VEVENT per wait step …
END:VCALENDAR
```

## Rules

- One VEVENT per wait step, in plan order. There are 7 for the standard plan: `poolish-rest-open`, `poolish-rest-sealed`, `poolish-fridge`, `poolish-warm`, `final-oil-rest`, `final-bulk` and `final-proof`.
- No VEVENT for active steps.
- After `final-proof` the SUMMARY is `Pizza dough: time to bake`, and the alarm text is `Time to bake`.
- Exactly one VALARM per event, relative to the start, at `PT0S`. No `VALUE=DATE-TIME` triggers.
- UIDs are stable per plan and wait step, and never end in `-start` (spec 005).
- The filename is unchanged: `pizza-dough-<YYYY-MM-DD of bake>.ics`.
