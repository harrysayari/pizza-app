// US5 slot: optional typed request. What is understood sets only those choices; the tiles stay the source
// of truth, so a tag is shown only while it still matches. Voice input was removed on 2026-11-16 (it did not
// work well) and must not be added back; see the constitution, principle VIII.

import { labelFor, parseRequest, type ParsedRequest } from '../../domain/request';
import { localDateOf, systemClock } from '../../platform/clock';
import { currentChoices, offeredDays, setRequest, type Choices } from '../../state/actions/plan';
import { update } from '../../state/store';
import { renderTextField } from '../components/text-field';

type Status = 'idle' | 'understood' | 'partial' | 'none';

const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  understood: 'Got it. Check the choices below, then tap Make my plan.',
  partial: 'Got part of it. Choose the rest below.',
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
  setRequest(patch); // re-renders
}

/** Tags for the heard fields that still match the chips. */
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
