// Plan screen (feature 003): a three-question wizard, one question per slide, built from the v2 tiles
// (feature 004). The answers so far live in `wizard.draft`; nothing is built until "Make my plan".

import { SLIDE_COUNT, SLIDE_TITLES, readyHint } from '../../domain/wizard';
import type { PizzaSize, TimeChoiceId } from '../../domain/recipe';
import { systemClock } from '../../platform/clock';
import {
  cancelChange,
  currentChoices,
  getPlan,
  draftIsTooSoon,
  makePlan,
  nextSlide,
  preserveFocus,
  setRequest,
} from '../../state/actions/plan';
import { back, markCurrent, pushSlide } from '../../state/actions/wizard-history';
import type { AppState } from '../../state/store';
import { nextSlide as slideAfter, type Slide } from '../../domain/wizard';
import { decor } from '../components/decor';
import { icon } from '../components/icons';
import { dayTiles, renderNumberTiles, renderTileGroup, sizeTiles, timeTiles } from '../components/tile';
import { renderWizardProgress } from '../components/wizard-progress';
import { renderMenu } from '../slots/menu';
import { renderSentence, renderSentenceSummary } from '../slots/sentence';
import { renderTooSoon } from '../slots/too-soon';

type Slot = string | Node;

function append(parent: HTMLElement, slot: Slot): void {
  if (typeof slot === 'string') {
    if (slot !== '') parent.insertAdjacentHTML('beforeend', slot);
  } else {
    parent.append(slot);
  }
}

function button(text: string, className: string, key: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.dataset.key = key;
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

// Focus moves to the new question only when the slide changes, not on every redraw (FR-018).
let lastSlide: number | null = null;
let lastWasPlan = false;

function focusQuestionIfNew(slide: number, heading: HTMLElement): void {
  // Coming to the wizard from another screen (or loading it): mark this history entry with the slide.
  if (!lastWasPlan) markCurrent(slide as Slide);
  const changed = lastWasPlan && lastSlide !== null && lastSlide !== slide;
  const direction = lastSlide !== null && slide < lastSlide ? 'back' : 'forward';
  lastSlide = slide;
  lastWasPlan = true;
  heading.closest<HTMLElement>('.slide')!.dataset.direction = changed ? direction : 'none';
  if (changed) queueMicrotask(() => heading.isConnected && heading.focus({ preventScroll: true }));
}

/** Called by the shell when another screen shows, so coming back to the wizard is not a "slide change". */
export function leftPlanScreen(): void {
  lastWasPlan = false;
}

export function renderPlanScreen(state: AppState): HTMLElement {
  preserveFocus();
  const now = systemClock.now();
  const choices = currentChoices(undefined, now);
  const slide = state.wizard.slide;

  const main = document.createElement('main');
  main.className = 'screen screen-plan';
  main.dataset.screen = 'plan';
  main.dataset.slide = String(slide);

  const h1 = document.createElement('h1');
  h1.textContent = 'Pizza Dough Planner';

  const body = document.createElement('section');
  body.className = 'slide';
  body.setAttribute('aria-labelledby', 'wizard-question');

  const heading = document.createElement('h2');
  heading.className = 'question';
  heading.id = 'wizard-question';
  heading.tabIndex = -1;
  heading.textContent = SLIDE_TITLES[slide - 1]!;
  // One friendly decoration on the first question only (feature 004 FR-011: hidden from screen readers).
  if (slide === 1) heading.insertAdjacentHTML('beforeend', ` ${decor('pizza')}`);
  body.append(renderWizardProgress({ position: slide, total: SLIDE_COUNT }), heading);

  if (slide === 1) {
    body.append(
      renderTileGroup({
        legend: 'Pizza size',
        legendHidden: true,
        name: 'size',
        size: 'lg',
        columns: 3,
        selected: String(choices.size),
        options: sizeTiles(),
        onChange: (v) => setRequest({ size: Number(v) as PizzaSize }),
      }),
    );
    append(body, renderSentence());
  } else if (slide === 2) {
    body.append(
      renderNumberTiles({
        legend: 'Number of pizzas',
        legendHidden: true,
        name: 'pizzas',
        value: choices.pizzas,
        min: 1,
        max: 12,
        onChange: (pizzas) => setRequest({ pizzas }),
      }),
    );
  } else {
    append(body, renderSentenceSummary());
    body.append(
      renderTileGroup({
        legend: 'Day',
        name: 'day',
        size: 'md',
        columns: 'row',
        selected: choices.day,
        options: dayTiles(now),
        onChange: (day) => setRequest({ day }),
      }),
      renderTileGroup({
        legend: 'Time',
        name: 'time',
        size: 'md',
        columns: 'stack',
        selected: choices.time,
        options: timeTiles(),
        onChange: (time) => setRequest({ time: time as TimeChoiceId }),
      }),
    );
    append(body, renderTooSoon());
  }

  // Actions: Back (slides 2 and 3), then Next or Make my plan.
  const actions = document.createElement('div');
  actions.className = 'wizard-actions';
  if (slide > 1) {
    const backBtn = button('Back', 'btn btn-secondary', 'wizard:back', () => back());
    backBtn.insertAdjacentHTML('afterbegin', icon('back'));
    actions.append(backBtn);
  }
  if (slide < SLIDE_COUNT) {
    actions.append(
      button('Next', 'btn btn-primary btn-block', 'wizard:next', () => {
        pushSlide(slideAfter(slide));
        nextSlide();
      }),
    );
  } else {
    const hintText = readyHint(choices);
    const tooSoon = draftIsTooSoon();
    const make = button('Make my plan', 'btn btn-primary btn-block', 'make-plan', () => makePlan());
    make.disabled = hintText !== '' || tooSoon;
    if (hintText !== '') {
      const hint = document.createElement('p');
      hint.className = 'muted wizard-hint';
      hint.id = 'plan-hint';
      hint.textContent = hintText;
      make.setAttribute('aria-describedby', 'plan-hint');
      body.append(hint);
    }
    actions.append(make);
  }
  // Changing choices on an existing plan: a way out that keeps the plan as it was.
  if (getPlan() !== null) actions.append(button('Back to my plan', 'btn btn-secondary', 'wizard:cancel', () => cancelChange()));
  body.append(actions);
  append(body, renderMenu());

  main.append(h1, body);
  focusQuestionIfNew(slide, heading);
  return main;
}
