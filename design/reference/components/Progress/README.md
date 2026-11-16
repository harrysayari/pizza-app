Progress tells the cook which question they are on in the planning slides.

**Markup:** `.progress[role=group][aria-label="Question n of N"]` with `.progress-text` (the same words) and `.progress-dots[aria-hidden=true]` holding one `<i>` per question: `is-done`, `is-current` or plain. Built by `renderWizardProgress` in `src/ui/components/wizard-progress.ts`.

**Rules**
- The position is always in words. The dough-ball dots repeat it and are never the only signal.
- The current dot is larger and has a darker edge, so it does not rely on colour.
