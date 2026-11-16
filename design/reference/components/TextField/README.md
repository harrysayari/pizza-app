TextField is the optional "Or type it" box: one line of text whose result fills the same visible choices. It never replaces the tiles.

**Markup:** `.field` with a `label.field-label`, a `.field-wrap` holding `input.field-input`, an optional `.field-status[role=status]`, and `.tags` showing what was understood.

**You provide:** the label, a placeholder that is a real example (`Four 14-inch pizzas for Saturday dinner`), and a status line after submitting.

**Rules**
- The wrap is 56px tall. The input has a label, never just a placeholder.
- What was understood is shown as tags and the tiles change, so the cook can check and fix it with a tap.
- **No voice input.** The mic button and speech recognition were removed on 2026-11-16 because they did not work well. Do not add them back (constitution, principle VIII).
