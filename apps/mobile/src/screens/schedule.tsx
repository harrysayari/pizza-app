// Spec 008 T062 (FR-003, specs 001 and 006): the schedule, as the web's src/ui/screens/schedule.ts. The
// plan summary (pizzas, each ball, total dough), the large-batch note, the bake time, Change choices,
// the ingredients by the recipe's groups with ticks (saved in state.ticked), then the steps: the total
// time, Start step-by-step above the parts, and the recipe's parts, all closed at first. No calendar
// and no share (FR-006).
import { formatGrams, isLargeBatch, scaleIngredients } from '@pizza/domain/amounts';
import { formatClock, formatDuration, formatWeekday, planParts, type PartId, type Plan, type PlanPart, type Step } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button } from '../components/button';
import { ConfirmSheet } from '../components/confirm-sheet';
import { Decor } from '../components/decor';
import { Icon } from '../components/icons';
import { TooEarlyNote } from '../components/too-early';
import { TooSoon } from '../components/too-soon';
import { useNow } from '../hooks/use-now';
import { changeChoices, chooseEarliest, openSteps, toggleTick } from '../store/actions/plan';
import { remakePlan } from '../store/actions/restore';
import { comeBackText, tooEarlyStart } from '../store/actions/start-alarm';
import type { StepDeps } from '../store/actions/steps';
import { planOf } from '../store/state';
import { useAppState } from '../store/store';
import { colors, radius, spacing, type } from '../theme/tokens';

/** "Fri 1:37 pm to Sat 7:30 pm", or "Sat 9:00 am to 7:30 pm" within one day. */
export function windowText(startAt: Instant, endAt: Instant): string {
  const sameDay = formatWeekday(startAt) === formatWeekday(endAt);
  return `${formatWeekday(startAt)} ${formatClock(startAt)} to ${sameDay ? '' : `${formatWeekday(endAt)} `}${formatClock(endAt)}`;
}

function amountsText(step: Step): string {
  return step.amounts.map((a) => `${formatGrams(a.grams)} ${a.name.toLowerCase()}`).join(', ');
}

export function ScheduleScreen({ deps }: { deps: StepDeps }) {
  const state = useAppState(deps.store, (s) => s);
  const now = useNow(deps.clock, 30_000);
  const [open, setOpen] = useState<Partial<Record<PartId, boolean>>>({});
  const [asking, setAsking] = useState(false);
  const plan = planOf(state, now);
  if (plan === null) return null;

  const first = plan.steps[0];
  const totalMinutes = first ? Math.round((plan.bakeAt - first.startAt) / 60_000) : 0;
  const doneAt = state.progress?.doneAt ?? {};
  const tooEarly = tooEarlyStart(plan, now);
  // Spec 005 FR-008a: ask first while it is too early and no step has started; only the first start.
  const start = () => (tooEarly !== null && state.progress === undefined ? setAsking(true) : openSteps(deps));

  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={styles.h1}>
        Your schedule
      </Text>
      <Summary plan={plan} />
      {isLargeBatch(plan.totalGrams) && (
        <Text testID="large-batch" style={styles.text}>
          This is a lot of dough. A home mixer or bowl may not hold it, so mix it in two lots.
        </Text>
      )}
      <Text style={styles.text}>{`Ready to bake ${formatWeekday(plan.bakeAt)} ${formatClock(plan.bakeAt)}`}</Text>
      <TooEarlyNote deps={deps} plan={plan} now={now} />
      <Button label="Change choices" onPress={() => changeChoices(deps)} />

      <Text accessibilityRole="header" style={styles.h2}>
        Ingredients
      </Text>
      <Ingredients plan={plan} ticked={state.ticked} onToggle={(id) => toggleTick(deps, id)} />

      <TooSoon plan={plan} now={now} onUse={() => void remakePlan(deps, chooseEarliest)} />
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={styles.h2}>
          Your steps
        </Text>
        <Decor name="tomato" />
      </View>
      <Text style={styles.text}>{`Total ${formatDuration(totalMinutes)}, ${first ? windowText(first.startAt, plan.bakeAt) : ''}`}</Text>
      <Button kind="primary" label="Start step-by-step" onPress={start} />
      <Parts
        plan={plan}
        doneAt={doneAt}
        now={now}
        open={open}
        onToggle={(id) => setOpen((o) => ({ ...o, [id]: !(o[id] ?? false) }))}
      />
      <ConfirmSheet
        visible={asking && tooEarly !== null}
        title="It is too early to start. Start anyway?"
        text={tooEarly === null ? '' : `Come back on ${comeBackText(tooEarly)} for the best dough.`}
        confirmLabel="Start anyway"
        cancelLabel="Not yet"
        onConfirm={() => {
          setAsking(false);
          openSteps(deps);
        }}
        onCancel={() => setAsking(false)}
      />
    </View>
  );
}

/** T081 (FR-040): above this text size the three summary columns are too narrow for "1,240 g". */
export const SUMMARY_STACK_FONT_SCALE = 1.3;

function Summary({ plan }: { plan: Plan }) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale > SUMMARY_STACK_FONT_SCALE;
  const item = (label: string, value: string) => (
    <View style={stacked ? styles.summaryItemStacked : styles.summaryItem}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.amount}>{value}</Text>
    </View>
  );
  return (
    <View testID="plan-summary" accessibilityLabel="Plan summary" style={[styles.summary, stacked && styles.summaryStacked]}>
      {item('Pizzas', `${plan.request.pizzas} × ${plan.request.size}"`)}
      {item('Each ball', `${plan.ballGrams} g`)}
      {item('Total dough', `${plan.totalGrams.toLocaleString('en-US')} g`)}
    </View>
  );
}

function Ingredients({ plan, ticked, onToggle }: { plan: Plan; ticked: string[]; onToggle: (id: string) => void }) {
  const all = scaleIngredients(plan.recipe, plan.totalGrams);
  return (
    <>
      {plan.recipe.groups.map((group) => (
        <View key={group} style={styles.group}>
          <Text accessibilityRole="header" style={styles.h3}>
            {group}
          </Text>
          <View style={styles.list}>
            {all
              .filter((i) => i.group === group)
              .map((ing) => {
                const checked = ticked.includes(ing.id);
                const amount = formatGrams(ing.grams);
                return (
                  <Pressable
                    key={ing.id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${ing.name}, ${amount}`}
                    accessibilityState={{ checked }}
                    onPress={() => onToggle(ing.id)}
                    style={styles.ing}
                  >
                    <View testID={checked ? 'ing-box-checked' : 'ing-box'} style={[styles.box, checked && styles.boxChecked]}>
                      {checked && <Icon name="tick" color={colors.onBasil} />}
                    </View>
                    <Text style={[styles.ingName, checked && styles.ingDone]}>{ing.name}</Text>
                    <Text style={styles.amount}>{amount}</Text>
                  </Pressable>
                );
              })}
          </View>
        </View>
      ))}
    </>
  );
}

interface PartsProps {
  plan: Plan;
  doneAt: Record<string, Instant>;
  now: Instant;
  open: Partial<Record<PartId, boolean>>;
  onToggle: (id: PartId) => void;
}

function Parts({ plan, doneAt, now, open, onToggle }: PartsProps) {
  // The first step not done whose time has come is "Now"; done steps say "Done".
  let nowFound = false;
  const stateOf = (step: Step): 'done' | 'now' | 'later' => {
    if (doneAt[step.id] !== undefined) return 'done';
    if (!nowFound && step.startAt <= now) {
      nowFound = true;
      return 'now';
    }
    return 'later';
  };
  const parts = planParts(plan).map((part) => ({ part, states: part.steps.map(stateOf) }));
  return (
    <View
      style={styles.parts}
      accessibilityLabel={`Schedule for a ${formatWeekday(plan.bakeAt)} ${formatClock(plan.bakeAt)} bake`}
    >
      {parts.map(({ part, states }) => (
        <PartGroup key={part.id} plan={plan} part={part} states={states} open={open[part.id] ?? false} onToggle={() => onToggle(part.id)} />
      ))}
    </View>
  );
}

function PartGroup({
  plan,
  part,
  states,
  open,
  onToggle,
}: {
  plan: Plan;
  part: PlanPart;
  states: ('done' | 'now' | 'later')[];
  open: boolean;
  onToggle: () => void;
}) {
  const hours = formatDuration(part.minutes);
  const window = windowText(part.startAt, part.endAt);
  return (
    <View style={styles.part}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${part.title}, ${hours}, ${part.note} ${window}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={styles.partHead}
      >
        <View style={styles.partTitleRow}>
          <Text style={styles.partTitle}>{part.title}</Text>
          <Text style={styles.partHours}>{hours}</Text>
          <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.chevron}>
            {open ? '−' : '+'}
          </Text>
        </View>
        <Text style={styles.small}>{part.note}</Text>
        <Text style={styles.small}>{window}</Text>
      </Pressable>
      {open && (
        <View style={styles.timeline}>
          {part.steps.map((step, i) => (
            <TimelineItem key={step.id} plan={plan} step={step} state={states[i]!} />
          ))}
        </View>
      )}
    </View>
  );
}

function TimelineItem({ plan, step, state }: { plan: Plan; step: Step; state: 'done' | 'now' | 'later' }) {
  const minutes = Math.round((step.endAt - step.startAt) / 60_000);
  const details = [step.instruction];
  if (step.amounts.length > 0) details.push(amountsText(step));
  if (step.usesBallWeight) details.push(`Each ball weighs ${plan.ballGrams} g.`);
  const badges = [step.kind === 'wait' ? `Wait ${formatDuration(minutes)}` : formatDuration(minutes)];
  if (state === 'done') badges.push('Done');
  if (state === 'now') badges.push('Now');
  return (
    <View testID={`tl-${step.id}`} style={styles.item}>
      <View style={styles.time}>
        <Text style={styles.clock}>{formatClock(step.startAt)}</Text>
        <Text style={styles.small}>{formatWeekday(step.startAt)}</Text>
      </View>
      <Text accessibilityRole="header" style={styles.itemTitle}>
        {step.title}
      </Text>
      {details.map((d) => (
        <Text key={d} style={styles.detail}>
          {d}
        </Text>
      ))}
      <View style={styles.badges}>
        {badges.map((b) => (
          <Text key={b} style={[styles.badge, b === 'Now' && styles.badgeNow, b === 'Done' && styles.badgeDone]}>
            {b}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space5 },
  h1: { ...type.h1, color: colors.ink },
  h2: { ...type.h2, color: colors.ink },
  h3: { ...type.h3, color: colors.ink },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.space2 },
  text: { ...type.body, color: colors.ink },
  small: { ...type.body, color: colors.inkMuted },
  summary: {
    flexDirection: 'row',
    gap: spacing.space3,
    paddingVertical: spacing.space5,
    paddingHorizontal: spacing.space4,
    borderRadius: radius.radiusXl,
    backgroundColor: colors.surfaceSunken,
  },
  summaryStacked: { flexDirection: 'column' },
  summaryItem: { flex: 1, gap: 2, minWidth: 0 },
  summaryItemStacked: { gap: 2 },
  summaryLabel: { ...type.caption, color: colors.inkMuted },
  amount: { ...type.amount, color: colors.ink },
  group: { gap: spacing.space3 },
  list: {
    borderRadius: radius.radiusXl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  ing: {
    minHeight: spacing.tapComfort,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space3,
    paddingHorizontal: spacing.space4,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  box: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    borderRadius: radius.radiusSm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.basil, borderColor: colors.basil },
  ingName: { ...type.body, flex: 1, color: colors.ink },
  ingDone: { color: colors.inkMuted, textDecorationLine: 'line-through' },
  parts: { gap: spacing.space3 },
  part: {
    borderRadius: radius.radiusXl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  partHead: { minHeight: spacing.tapComfort, padding: spacing.space4, gap: spacing.space1 },
  partTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.space3 },
  partTitle: { ...type.h3, flex: 1, color: colors.ink },
  partHours: { ...type.label, color: colors.ink },
  chevron: { ...type.h3, color: colors.ink },
  timeline: { paddingHorizontal: spacing.space4, paddingBottom: spacing.space4, gap: spacing.space5 },
  item: { gap: spacing.space1 },
  time: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.space2 },
  clock: { ...type.clock, color: colors.ink },
  itemTitle: { ...type.label, fontSize: type.bodyLg.fontSize, lineHeight: type.bodyLg.lineHeight, color: colors.ink },
  detail: { ...type.body, color: colors.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space2 },
  badge: {
    ...type.caption,
    color: colors.ink,
    paddingHorizontal: spacing.space2,
    borderRadius: radius.radiusPill,
    backgroundColor: colors.surfaceSunken,
  },
  badgeNow: { backgroundColor: colors.tomatoSoft },
  badgeDone: { backgroundColor: colors.basilSoft },
});
