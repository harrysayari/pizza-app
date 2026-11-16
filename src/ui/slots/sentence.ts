// US5 slot: optional typed request. What is understood sets only those choices; the tiles stay the source
// of truth, so a tag is shown only while it still matches. Voice input was removed on 2026-11-16 (it did not
// work well) and must not be added back; see the constitution, principle VIII.

import { labelFor, parseRequest, type ParsedRequest } from '../../domain/request';
import { localDateOf, systemClock } from '../../platform/clock';
import { currentChoices, goToSlide, offeredDays, setRequest, type Choices } from '../../state/actions/plan';
import { update } from '../../state/store';
import { renderTextField } from '../components/text-field';

type Status = 'idle' | 'understood' | 'partial' | 'none';

const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  understood: 'Got it. Check your answers, then tap Make my plan.',
  partial: 'Got part of it. Choose the rest.',
  none: 'Try: 4 pizzas, 14 inch, Saturday dinner',
};

// The screen is rebuilt on every state change, so what the field shows lives here.
let text = '';
let heard: ParsedRequest | null = null;
let status: Status = 'idle';

function rerender(): void {
  update({});
}

function apply(input: string): void {
  let parsed: ParsedRequest;
  try {
    parsed = parseRequest(input, localDateOf(systemClock.now()));
  } catch {
    parsed = { understood: [] };
  }
  const patch: Partial<Choices> = {};
  if (parsed.size !== undefined) patch.size = parsed.size;
  if (parsed.pizzas !== undefined) patch.pizzas = parsed.pizzas;
  if (parsed.day !== undefined) patch.day = parsed.day;
  if (parsed.time !== undefined) patch.time = parsed.time;

  if (parsed.understood.length === 0) {
    heard = null;
    status = 'none';
    rerender();
    return;
  }
  heard = parsed;
  status = parsed.understood.length === 4 ? 'understood' : 'partial';
  setRequest(patch);
  // Feature 003 FR-021: size and count always have an answer, so the next question to answer is "When".
  goToSlide(3); // re-renders
}

/** Tags for the understood fields that still match the tiles. */
function visibleTags(): string[] {
  if (!heard) return [];
  const now = systemClock.now();
  const c = currentChoices(undefined, now);
  const tags: string[] = [];
  if (heard.pizzas !== undefined && heard.pizzas === c.pizzas) tags.push(labelFor('pizzas', heard.pizzas));
  if (heard.size !== undefined && heard.size === c.size) tags.push(labelFor('size', heard.size));
  if (heard.day !== undefined && heard.day === c.day) {
    const offered = offeredDays(now).find((d) => d.value === c.day);
    if (offered) tags.push(offered.label);
  }
  if (heard.time !== undefined && heard.time === c.time) tags.push(labelFor('time', heard.time));
  return tags;
}

export function renderSentence(): string | Node {
  return renderTextField({
    value: text,
    status: STATUS_TEXT[status],
    tags: visibleTags(),
    onInput: (value) => {
      text = value;
    },
    onSubmit: (value) => {
      text = value;
      apply(value);
    },
  });
}

/**
 * Feature 003 T034: after a sentence moves the wizard to "When", show what was understood there too (the status
 * and the tags), so the cook can check it next to the tiles. Empty when nothing was typed.
 */
export function renderSentenceSummary(): string | Node {
  const tags = visibleTags();
  if (status === 'idle' || status === 'none' || (tags.length === 0 && status !== 'partial')) return '';
  const box = document.createElement('div');
  box.className = 'field sentence-summary';
  const line = document.createElement('p');
  line.className = 'field-status';
  line.setAttribute('role', 'status');
  line.textContent = STATUS_TEXT[status];
  box.append(line);
  if (tags.length > 0) {
    const group = document.createElement('div');
    group.className = 'tags';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'What we understood');
    for (const t of tags) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = t;
      group.append(tag);
    }
    box.append(group);
  }
  return box;
}

/** Start a new plan: forget the typed sentence. */
export function resetSentence(): void {
  text = '';
  heard = null;
  status = 'idle';
}
