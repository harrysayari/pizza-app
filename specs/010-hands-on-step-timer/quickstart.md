# Quickstart: Optional Timer for Hands-On Steps

How to check spec 010. Commands from the repository root (CLAUDE.md); Node 22, `npm install`
once. The Android build and device set-up are spec 008's (specs/008-android-app/quickstart.md).

## 1. Automated checks (no phone)

| Command | What it proves |
|---|---|
| `npm run test:domain` | The engine offers a timer on exactly the 7 poolish hands-on steps with their planned lengths (SC-001), the sentences and labels, the recipe check of the `timer` words, and the golden plans unchanged (SC-005). |
| `npm run mobile:test` | Set a timer, Stop timer, Done/Undo/Back/New plan/Clear cancelling it, the saved timer surviving a restart and being validated, the step screen in every state, announcements and labels, nothing starting by itself (SC-004). |
| `npm run mobile:test:native` | The work timer alarm: set, countdown, ring cycle and missed notice, Stop and Open, the alarm screen without Done, boot restore, `cancelAll`, and the rest alarm untouched. |
| `npm run lint`, `npm test`, `npm run build` | Types, style (no colour literals or emoji), the web app unchanged and within budget (FR-015). |

## 2. On a phone or emulator (the lead, after merging)

Install with `npm run mobile:install` (or `npm run mobile:android`), then run the flow
`apps/mobile/e2e/run-device-flows.sh <serial> us10`, which walks to Mix the dough, sets the timer,
locks the phone and moves the clock past its end. By hand:

1. Make a plan for the earliest bake and start step by step. Walk to **Mix the dough** (Done on
   each step; on rests use Rest is over early). Expect **Set a timer for 15 minutes**; nothing
   counts down.
2. Tap it. Expect the countdown, "I'll ring you in 15 minutes, at <clock>." and **Stop timer**;
   the lock screen shows "Mix the dough — Timer for 15 minutes." counting down.
3. Lock the phone and move the clock 15 minutes on
   (`adb shell cmd alarm set-time <ms>`). Expect the alarm over the lock screen: "Mixing time is
   up." / "Tap Done when the dough has come together." with **Stop** and **Open**, no Done.
4. Tap **Open**. Expect the app on Mix the dough, not done, saying "Mixing time is up.", and
   **Set a timer for 15 minutes** again. Tap Done: the next step opens as before.
5. Set a timer on **Work the dough into a ball**, swipe the app away, reopen: the countdown
   continues. Restart the phone before it ends: the alarm still rings at its time (Story 3).
6. Set a timer, tap **Done**: no alarm rings later. Set one, tap **Undo** within 60 s on the next
   step: the step comes back with no timer.
7. Check every rest: none shows Set a timer, and each still starts itself on Done (FR-013).
8. On the website, the step screens are unchanged (FR-015).
