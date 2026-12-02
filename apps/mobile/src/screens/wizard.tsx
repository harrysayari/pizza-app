// Spec 008 T061 (FR-002, spec 003): the plan screen as three questions, one per slide: size, how
// many, when. Next on the first two (always enabled). On the last (spec 011) the meal list and, once a
// meal is chosen, the result card with its main action; before that a disabled Make my plan that says
// what is missing. Back on slides 2 and 3; Back to my plan while a plan exists. Choosing never moves
// on by itself.
import { SLIDE_COUNT, SLIDE_TITLES } from '@pizza/domain/wizard';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/button';
import { Decor } from '../components/decor';
import { MealCard } from '../components/meal-card';
import { WizardProgress } from '../components/wizard-progress';
import { useNow } from '../hooks/use-now';
import {
  cancelChange,
  chooseMeal,
  chosenMeal,
  currentDraft,
  hideLater,
  laterOpen,
  MEAL_HINT,
  nextSlide,
  prevSlide,
  setAnswer,
  showLater,
} from '../store/actions/plan';
import { remakePlan, remakePlanWithAlarm } from '../store/actions/restore';
import type { StepDeps } from '../store/actions/steps';
import { useAppState } from '../store/store';
import { colors, spacing, type } from '../theme/tokens';
import { CountQuestion } from './count';
import { SizeQuestion } from './size';
import { WhenQuestion } from './when';

export function WizardScreen({ deps }: { deps: StepDeps }) {
  const state = useAppState(deps.store, (s) => s);
  const now = useNow(deps.clock, 30_000);
  const slide = state.wizard.slide;
  const question = SLIDE_TITLES[slide - 1]!;
  const draft = currentDraft(state, now);

  // A new question is read out when the slide changes (spec 003 FR-018), not on the first render.
  const shown = useRef(slide);
  useEffect(() => {
    if (shown.current !== slide) AccessibilityInfo.announceForAccessibility(question);
    shown.current = slide;
  }, [slide, question]);

  const meal = slide === SLIDE_COUNT ? chosenMeal(state, now) : null;

  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={styles.title}>
        Pizza Dough Planner
      </Text>
      <WizardProgress position={slide} total={SLIDE_COUNT} />
      <View style={styles.questionRow}>
        <Text accessibilityRole="header" style={styles.question}>
          {question}
        </Text>
        {slide === 1 && <Decor name="pizza" size={28} />}
      </View>

      {slide === 1 && <SizeQuestion selected={draft.size} onChoose={(size) => setAnswer(deps, { size })} />}
      {slide === 2 && <CountQuestion value={draft.pizzas} onChoose={(pizzas) => setAnswer(deps, { pizzas })} />}
      {slide === 3 && (
        <>
          <WhenQuestion
            chosen={meal}
            later={laterOpen(state, now)}
            now={now}
            onChoose={(day, time) => chooseMeal(deps, day, time)}
            onLater={() => showLater(deps)}
            onFewer={() => hideLater(deps)}
          />
          {meal !== null ? (
            <MealCard
              meal={meal}
              now={now}
              onMake={() => void remakePlan(deps)}
              onSetAlarm={() => void remakePlanWithAlarm(deps)}
            />
          ) : (
            <Text style={styles.hint}>{MEAL_HINT}</Text>
          )}
        </>
      )}

      <View style={styles.actions}>
        {slide > 1 && <Button label="Back" icon="back" onPress={() => prevSlide(deps)} />}
        {slide < SLIDE_COUNT && <Button kind="primary" label="Next" onPress={() => nextSlide(deps)} />}
        {slide === SLIDE_COUNT && meal === null && (
          <Button kind="primary" label="Make my plan" disabled hint={MEAL_HINT} onPress={() => undefined} />
        )}
        {state.plan !== undefined && <Button label="Back to my plan" onPress={() => cancelChange(deps)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space5 },
  title: { ...type.h3, color: colors.ink, textAlign: 'center' },
  questionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.space2 },
  question: { ...type.question, color: colors.ink, textAlign: 'center', flexShrink: 1 },
  hint: { ...type.body, color: colors.inkMuted, textAlign: 'center' },
  actions: { gap: spacing.tapGap },
});
