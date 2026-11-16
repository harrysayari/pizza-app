// Feature 003 FR-014 / feature 004 Progress: "Question 2 of 3" in words, with dough-ball dots that repeat it
// (hidden from screen readers, never the only signal).

export interface ProgressProps {
  position: number;
  total: number;
}

export function renderWizardProgress(props: ProgressProps): HTMLElement {
  const words = `Question ${props.position} of ${props.total}`;
  const el = document.createElement('div');
  el.className = 'progress';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', words);
  const text = document.createElement('span');
  text.className = 'progress-text';
  text.textContent = words;
  const dots = document.createElement('span');
  dots.className = 'progress-dots';
  dots.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= props.total; i++) {
    const dot = document.createElement('i');
    dot.className = i < props.position ? 'is-done' : i === props.position ? 'is-current' : '';
    dots.append(dot);
  }
  el.append(text, dots);
  return el;
}
