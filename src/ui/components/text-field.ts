// "Type it" field: one line of text whose result fills the same visible choices.
// Voice input (a mic and speech recognition) was removed on 2026-11-16 because it did not work well;
// see the constitution (principle VIII) and specs/001-pizza-dough-planner/spec.md. Do not add it back.

export interface TextFieldProps {
  value: string;
  /** Status line text (role=status), or '' for none. */
  status: string;
  /** What was understood, as tag labels. */
  tags: readonly string[];
  onInput: (text: string) => void;
  onSubmit: (text: string) => void;
}

export function renderTextField(props: TextFieldProps): HTMLElement {
  const field = document.createElement('form');
  field.className = 'field';
  field.noValidate = true;
  field.addEventListener('submit', (e) => {
    e.preventDefault();
    props.onSubmit(input.value);
  });

  const label = document.createElement('label');
  label.className = 'field-label';
  label.htmlFor = 'type-it';
  label.textContent = 'Or type it';

  const wrap = document.createElement('div');
  wrap.className = 'field-wrap';
  const input = document.createElement('input');
  input.className = 'field-input';
  input.id = 'type-it';
  input.type = 'text';
  input.value = props.value;
  input.placeholder = 'Four 14-inch pizzas for Saturday dinner';
  input.autocomplete = 'off';
  input.enterKeyHint = 'go';
  input.dataset.key = 'type-it';
  input.addEventListener('input', () => props.onInput(input.value));
  wrap.append(input);
  field.append(label, wrap);

  const status = document.createElement('span');
  status.className = 'field-status';
  status.setAttribute('role', 'status');
  status.textContent = props.status;
  if (props.status !== '') field.append(status);

  if (props.tags.length > 0) {
    const tags = document.createElement('div');
    tags.className = 'tags';
    tags.setAttribute('role', 'group');
    tags.setAttribute('aria-label', 'What we understood');
    for (const t of props.tags) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = t;
      tags.append(tag);
    }
    field.append(tags);
  }
  return field;
}
