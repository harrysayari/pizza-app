// Spec 008 T041: one step per screen (FR-007). Done opens the next step; a rest there is already
// running, says what to do and when it rings (FR-009), counts down or names its end (FR-010), and
// rings in the app if it ends on screen (FR-025). Undo for 60 s (FR-012), Back one step asking
// first after that (FR-013), 5 more minutes on ranged rests that rang (FR-011). No pause. The
// ready-time message (FR-018) is worked out from the state on every render, so it follows Done,
// 5 more minutes and anything the alarm journal replays. Story 5: while a rest runs, the alert level
// line (FR-027) and the rest sentence's matching variant. Story 7: a rest that ended unheard shows as missed.
import { alarmText, missedTitle, readyMessage, restScreenSentence } from '@pizza/domain/alarm-copy';
import { alertLevel, estimateReadyWithAlarms, ringTimes } from '@pizza/domain/alarm-timing';
import { formatGrams } from '@pizza/domain/amounts';
import { progressCrumbs, restLabel } from '@pizza/domain/progress';
import { formatClock } from '@pizza/domain/schedule';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { AlertLevelLine } from '../components/alert-level';
import { Button } from '../components/button';
import { ConfirmSheet } from '../components/confirm-sheet';
import { Countdown } from '../components/countdown';
import { ProgressDots } from '../components/progress-dots';
import { WorkTimerPanel } from '../components/work-timer';
import { useNow } from '../hooks/use-now';
import { usePermissions } from '../hooks/use-permissions';
import { markRangAfterJournal } from '../store/actions/journal';
import {
  backOneStep,
  backQuestion,
  canUndo,
  confirmBack,
  done,
  moreMinutes,
  restOverEarly,
  snoozeOffered,
  undo,
  type StepDeps,
} from '../store/actions/steps';
import { planOf } from '../store/state';
import { useAppState } from '../store/store';
import { colors, radius, spacing, type } from '../theme/tokens';

const READY = 'Your dough is ready';

export function StepsScreen({ deps }: { deps: StepDeps }) {
  const { store, clock, alarm } = deps;
  const state = useAppState(store, (s) => s);
  const now = useNow(clock);
  const [asking, setAsking] = useState(false);
  // Story 5 (FR-027): read again as each step opens and when the app comes back to the front.
  const [permissions, setPermissions] = usePermissions(alarm, state.progress?.current);
  const level = alertLevel(permissions);

  const plan = planOf(state, now);
  const progress = state.progress;
  const running = progress?.running;
  const over = running !== undefined && now >= running.alarmAt;
  // Story 7 (FR-034): past the end of its ring it is missed (restore.ts), not rung now.
  const missed = running !== undefined && now >= ringTimes(running.alarmAt).missedAt;

  useEffect(() => {
    if (over && !missed && running?.rangAt === undefined) {
      void markRangAfterJournal(deps);
      AccessibilityInfo.announceForAccessibility('The rest is over.');
    }
  }, [over, missed, running?.rangAt, deps]);

  // FR-041: a new step (Done, Undo, Back, or the alarm's Done replayed) is read out by its title, and
  // the end by its heading; not on the first render, where TalkBack reads the screen itself.
  const index = progress?.current;
  const heading = plan === null || index === undefined ? null : (plan.steps[index]?.title ?? READY);
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current !== index && heading !== null) AccessibilityInfo.announceForAccessibility(heading);
    shown.current = index;
  }, [index, heading]);

  if (plan === null || progress === undefined || index === undefined) return null;
  const total = plan.steps.length;

  if (index >= total) {
    return (
      <View style={styles.stack}>
        <ProgressDots crumbs={progressCrumbs(plan, total)} />
        <Text accessibilityRole="header" style={styles.title}>
          {READY}
        </Text>
        <Text style={styles.text}>{`All ${total} steps are done. Bake at ${formatClock(plan.bakeAt)}.`}</Text>
        <Button label="Back one step" onPress={() => setAsking(true)} />
        <BackSheet visible={asking} question={backQuestion(plan, state)} onClose={() => setAsking(false)} deps={deps} />
      </View>
    );
  }

  const step = plan.steps[index]!;
  const recipeStep = plan.recipe.steps[index]!;
  const isRest = step.kind === 'wait';
  const timer = running ? { state: over ? ('finished' as const) : ('running' as const), remainingMs: running.alarmAt - now } : null;
  const lateness = readyMessage(estimateReadyWithAlarms(plan, progress, now), plan);
  const instruction = step.usesBallWeight ? `${step.instruction} Each ball weighs ${plan.ballGrams} g.` : step.instruction;

  const onBack = async () => {
    if ((await backOneStep(deps)) === 'ask') setAsking(true);
  };

  return (
    <View style={styles.stack}>
      <ProgressDots crumbs={progressCrumbs(plan, index)} />
      {lateness !== null && (
        <Text accessibilityLiveRegion="polite" style={styles.ready}>
          {lateness}
        </Text>
      )}
      <Text style={styles.label}>{restLabel(plan, index, timer)}</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {step.title}
      </Text>

      {isRest && running !== undefined ? (
        <>
          {over ? (
            <Text style={styles.over}>
              {/* Story 7 (FR-034): once its ring would have ended, the rest says how long ago it ended. */}
              {missed
                ? missedTitle(alarmText(plan, index).title, running.alarmAt, now)
                : alarmText(plan, index).title}
            </Text>
          ) : (
            <>
              <Text style={styles.text}>{restScreenSentence(recipeStep, running.alarmAt, now, level)}</Text>
              <Countdown startedAt={running.startedAt} alarmAt={running.alarmAt} now={now} />
              <AlertLevelLine permissions={permissions} alarm={alarm} onChange={setPermissions} />
            </>
          )}
          <Text style={styles.next}>{alarmText(plan, index).body}</Text>
        </>
      ) : (
        <>
          <Text style={styles.text}>{instruction}</Text>
          {step.amounts.length > 0 && (
            <View style={styles.amounts}>
              {step.amounts.map((a) => (
                <Text key={a.id} style={styles.amount}>{`${formatGrams(a.grams)} ${a.name.toLowerCase()}`}</Text>
              ))}
            </View>
          )}
          {/* Spec 010: the optional timer of a hands-on step. */}
          <WorkTimerPanel deps={deps} plan={plan} state={state} now={now} permissions={permissions} onPermissions={setPermissions} />
        </>
      )}

      <View style={styles.actions}>
        {isRest && !over ? (
          <Button label="Rest is over early" onPress={() => void restOverEarly(deps)} />
        ) : (
          <Button kind="primary" label="Done" onPress={() => void done(deps)} />
        )}
        {snoozeOffered(plan, state) && <Button label="5 more minutes" onPress={() => void moreMinutes(deps)} />}
        {canUndo(state, now) && <Button label="Undo" onPress={() => void undo(deps)} />}
        {index > 0 && !canUndo(state, now) && <Button label="Back one step" onPress={() => void onBack()} />}
      </View>
      <BackSheet visible={asking} question={backQuestion(plan, state)} onClose={() => setAsking(false)} deps={deps} />
    </View>
  );
}

function BackSheet({ visible, question, onClose, deps }: { visible: boolean; question: string; onClose: () => void; deps: StepDeps }) {
  return (
    <ConfirmSheet
      visible={visible}
      title="Back one step"
      text={question}
      confirmLabel="Go back"
      cancelLabel="Stay"
      onConfirm={() => {
        onClose();
        void confirmBack(deps);
      }}
      onCancel={onClose}
    />
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space4 },
  ready: {
    ...type.body,
    color: colors.semolinaText,
    backgroundColor: colors.semolinaSoft,
    borderRadius: radius.radiusMd,
    padding: spacing.space3,
  },
  label: { ...type.eyebrow, color: colors.inkMuted, textAlign: 'center' },
  title: { ...type.h1, color: colors.ink },
  text: { ...type.bodyLg, color: colors.ink },
  over: { ...type.h2, color: colors.tomato },
  next: { ...type.bodyLg, fontFamily: type.label.fontFamily, color: colors.ink },
  amounts: { gap: spacing.space1 },
  amount: { ...type.amount, color: colors.ink },
  actions: { gap: spacing.tapGap, marginTop: spacing.space2 },
});
