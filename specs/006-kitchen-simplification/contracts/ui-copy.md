# Contract: on-screen text (spec 006)

## Footer (every screen, last thing on the page)

| Control | State | Text |
|---|---|---|
| New plan | saved plan | **New plan** |
| New plan | no saved plan | **New plan** (disabled), described by a hidden "No saved plan yet" |
| New plan confirm | | Title "Start a new plan?" · "Your choices, ticked ingredients, steps and timers are cleared." · **Start a new plan** / **Not now** |
| Clear saved data | | **Clear saved data** |
| Clear confirm | | Title "Clear saved data?" · "Everything this page remembers on this device is removed." plus " Timer notifications stay on." only when they are on · **Clear saved data** / **Not now** |

## Too-early line ("when" question)

A warning icon (aria-hidden), then a visually hidden "Warning: ", then:

> Too early to start now: come back on Friday at 7:37 pm.

It uses the warning background and text tokens, with AA contrast.

## Too-early note (schedule)

| State | Body |
|---|---|
| not added | This dough takes about 24 hours, so starting now would leave it resting too long. Come back on Friday at 7:37 pm to start. Do you want a calendar reminder? |

The "added" and "failed" states are unchanged from spec 005.

## Step label (step-by-step screen)

This replaces "Step N of 14". See [data-model.md](../data-model.md#step-label-derived).

## Removed text

The following must no longer appear anywhere:

- "Or type it"
- the sentence summary
- "Settings"
- "Share this plan"
- "Sound and look"
- "Mute sound" and "Unmute sound"
- "Keep screen on"
- the "System", "Light" and "Dark" theme choices
