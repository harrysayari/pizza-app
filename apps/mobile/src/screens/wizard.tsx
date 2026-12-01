// Spec 008 T061 (FR-002, spec 003): the plan screen as three questions, one per slide: size, how
// many, when. Next on the first two (always enabled), Make my plan on the last (disabled until a day
// and a time are chosen, saying what is missing, and while the request is too soon). Back on slides 2
// and 3; Back to my plan while a plan exists. Choosing never moves on by itself.
import { SLIDE_COUNT, SLIDE_TITLES, readyHint } from '@pizza/domain/wizard';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/button';
import { Decor } from '../components/decor';
import { TooEarlyLine } from '../components/too-early';
import { TooSoon } from '../components/too-soon';
import { WizardProgress } from '../components/wizard-progress';
import { useNow } from '../hooks/use-now';
import {
  cancelChange,
  chooseEarliest,
  comeBackAt,
  currentDraft,
  draftIsTooSoon,
  draftPlan,
  nextSlide,
  prevSlide,
  setAnswer,
} from '../store/actions/plan';
import { remakePlan } from '../store/actions/restore';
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

  const hint = slide === SLIDE_COUNT ? readyHint(draft) : '';
  const tooSoon = slide === SLIDE_COUNT && draftIsTooSoon(state, now);
  const comeBack = slide === SLIDE_COUNT ? comeBackAt(state, now) : null;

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
            draft={draft}
            now={now}
            onDay={(day) => setAnswer(deps, { day })}
            onTime={(time) => setAnswer(deps, { time })}
          />
          <TooSoon plan={draftPlan(state, now)} now={now} onUse={() => void remakePlan(deps, chooseEarliest)} />
          {comeBack !== null && <TooEarlyLine at={comeBack} />}
          {hint !== '' && <Text style={styles.hint}>{hint}</Text>}
        </>
      )}

      <View style={styles.actions}>
        {slide > 1 && <Button label="Back" icon="back" onPress={() => prevSlide(deps)} />}
        {slide < SLIDE_COUNT ? (
          <Button kind="primary" label="Next" onPress={() => nextSlide(deps)} />
        ) : (
          <Button
            kind="primary"
            label="Make my plan"
            disabled={hint !== '' || tooSoon}
            hint={hint !== '' ? hint : undefined}
            onPress={() => void remakePlan(deps)}
          />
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
