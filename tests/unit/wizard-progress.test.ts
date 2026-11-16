import { describe, expect, it } from 'vitest';
import { renderWizardProgress } from '../../src/ui/components/wizard-progress';

// Feature 003 FR-014 / feature 004 Progress: position in words, dots repeat it and are hidden.
describe('renderWizardProgress', () => {
  it('says the position in words and names the group', () => {
    const el = renderWizardProgress({ position: 2, total: 3 });
    expect(el.getAttribute('role')).toBe('group');
    expect(el.getAttribute('aria-label')).toBe('Question 2 of 3');
    expect(el.querySelector('.progress-text')!.textContent).toBe('Question 2 of 3');
  });

  it('shows one dough-ball dot per question, hidden from screen readers', () => {
    const el = renderWizardProgress({ position: 2, total: 3 });
    const dots = el.querySelector('.progress-dots')!;
    expect(dots.getAttribute('aria-hidden')).toBe('true');
    expect([...dots.querySelectorAll('i')].map((i) => i.className)).toEqual(['is-done', 'is-current', '']);
  });
});
