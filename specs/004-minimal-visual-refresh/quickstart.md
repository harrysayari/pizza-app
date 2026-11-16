# Quickstart: Minimal Visual Refresh

Run: `npm run tokens && npm run lint && npm test`, then `E2E_PORT=<free port> npx playwright test tests/e2e/design-v2.spec.ts`, then the whole suite and `npm run build`.

| # | Scenario | Steps | Expected | Covers |
|---|---|---|---|---|
| 1 | Tokens build | `npm run tokens` | `tokens.css` regenerated; contrast checks pass for every pair, light and dark | FR-001, FR-014 |
| 2 | Reference page | Open `design/reference/` in light and dark | Tiles in all five states, every icon at 24, 48, 96, progress, buttons | FR-016, SC-002 |
| 3 | One question per slide | Open each planning slide at 360 px | Controls counted: one question, at most the allowed groups, one main button | FR-002, SC-001 |
| 4 | No scrolling on slides 1 and 2 | 360 by 640 viewport | Question, tiles and the main button are inside the viewport | SC-001 |
| 5 | Size tiles | Slide 1 | Three tiles with growing round drawings, inches and ball weights | FR-005 |
| 6 | Number tiles | Slide 2 | 1 to 6 and More; More reveals 7 to 12; no plus or minus; choosing 9 and reloading keeps 9 visible and selected | FR-006, edge case |
| 7 | Time tiles | Slide 3 | Sun high, sun low, moon with name and clock time; days as text tiles | FR-007 |
| 8 | Selected is not colour alone | Select any tile | A tick and a heavier edge appear | FR-008 |
| 9 | Icons and screen readers | Read the page with the accessibility tree | Decorative icons absent, labelled icons named | FR-010 |
| 10 | Emoji | Strip every `.emoji`; compare text | No emoji left, no instruction lost; the style check rejects an emoji outside `decor.ts` | FR-011, SC-006 |
| 11 | Spacing | Measure gaps and side margins | Group gap at least 32 px, side margins at least 24 px at 360 px | FR-003 |
| 12 | Tap and text sizes | The existing checks on every screen | No violations | FR-014, SC-002 |
| 13 | Existing screens | The schedule, steps, alert, settings, offline and privacy specs | Pass with no change to what they check | FR-013, SC-003 |
| 14 | Reduced motion | Emulate reduce | No slide, press or selection animation | FR-015 |
| 15 | Large text | Browser text size 200% | Tiles grow or wrap, nothing clips | edge case |
| 16 | Budget | `npm run build` | Gzipped JavaScript grew by 3 KB or less | FR-017, SC-004 |

## Real-device checks (owner's phones)

- V1: slides and tiles feel light, not cramped, at 360 px; the tiles are easy to hit with a thumb.
- V2: dark appearance in a dim room: tiles, icons and the tick are easy to see.
- V3: the emoji look fine on iPhone and Android, and nothing breaks if one looks different.
