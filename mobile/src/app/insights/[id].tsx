import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SEVERITY } from '../../components/ai';
import { openBatch } from '../../components/batches';
import { Button, Card, Dialog, ErrorText, Header, Screen } from '../../components/ui';
import { api, type Insight } from '../../lib/api';
import { dayTime } from '../../lib/format';
import { useInventory } from '../../lib/inventory';
import { goBack } from '../../lib/nav';
import { colors, fonts, radius, type } from '../../lib/theme';

function Section({ title, children, onPress }: { title: string; children: ReactNode; onPress?: () => void }) {
  return (
    <Card onPress={onPress} label={title} style={{ gap: 8 }}>
      <Text style={[type.caption, styles.bold]}>{title}</Text>
      {children}
    </Card>
  );
}

const Body = ({ children }: { children: ReactNode }) => (
  <Text style={[type.body, { color: colors.text }]}>{children}</Text>
);

export default function AlertDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, refresh } = useInventory();
  const [choice, setChoice] = useState<Insight['inspection']>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const insight = data?.insights.find((i) => i.id === id);

  if (!insight) {
    return (
      <Screen>
        <Header title="Alert details" back="/insights" />
        <Text style={type.body}>{data ? 'This alert is no longer active.' : 'Loading…'}</Text>
      </Screen>
    );
  }

  const tone = SEVERITY[insight.severity];
  const full = !!insight.why;
  const reviewed = !!insight.reviewed_by;
  const inStock = data!.batches.some((b) => b.serial === insight.batch);
  const result = reviewed ? insight.inspection : choice;
  const details = [insight.batch, insight.weight, insight.location].filter(Boolean).join(' · ');

  const markReviewed = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.review(insight.id, choice);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const batchCard = (
    <Section
      title="Which batch?"
      onPress={full ? () => (inStock ? openBatch(insight.batch) : setBatchOpen(true)) : undefined}
    >
      {full ? (
        <>
          <Text style={type.cardTitle}>{insight.product}</Text>
          <Text style={type.small}>{details}</Text>
        </>
      ) : <Body>{insight.product} · Batch {insight.batch}</Body>}
    </Section>
  );

  return (
    <Screen
      action={full && !reviewed ? <Button label="Mark as reviewed" onPress={markReviewed} disabled={busy} /> : undefined}
    >
      <Header title="Alert details" subtitle={dayTime(insight.at)} back="/insights" />
      <View style={[styles.severity, { backgroundColor: tone.fill }]}>
        <Text style={[type.caption, styles.bold, { color: tone.ink }]}>
          {full ? insight.severity.toUpperCase() : insight.severity}
        </Text>
        <Text style={type.heading}>{insight.title}</Text>
      </View>

      {full ? (
        <>
          <Section title="What happened?"><Body>{insight.happened}</Body></Section>
          {batchCard}
          <Section title="Why is it important?"><Body>{insight.why}</Body></Section>
          <Section title="What should you do?">
            <Body>{insight.steps?.map((step, i) => `${i + 1}. ${step}`).join('\n\n')}</Body>
          </Section>
          <Card>
            <Text style={[type.small, styles.bold]}>Inspection result</Text>
            {reviewed ? null : (
              <View style={styles.choices}>
                {([['passed', 'Passed'], ['failed', 'Failed — reject']] as const).map(([value, label]) => (
                  <Pressable
                    key={value}
                    style={[styles.choice, choice === value && styles.chosen]}
                    onPress={() => setChoice(choice === value ? null : value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: choice === value }}
                  >
                    <Text style={[type.strong, styles.center, { color: choice === value ? colors.surface : colors.primary }]}>
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Text style={[type.caption, styles.bold, { color: colors.primary }]}>
              {result === 'passed' ? 'Passed' : result === 'failed' ? 'Failed — reject' : 'Not recorded'}
            </Text>
          </Card>
          <Text style={type.caption}>
            This alert is an AI estimate, not a food-safety certificate. The final decision is made by your team.
          </Text>
          <ErrorText>{error}</ErrorText>
          {reviewed ? (
            <>
              <Text style={[type.strong, styles.center, { color: colors.safeInk }]}>
                Marked as reviewed by {insight.reviewed_by}
              </Text>
              <Button label="Back to AI insights" variant="white" onPress={() => goBack('/insights')} />
            </>
          ) : null}
        </>
      ) : (
        <>
          {batchCard}
          <Section title="What happened?"><Body>{insight.summary}</Body></Section>
          <Section title="What should you do?"><Body>{insight.advice ?? insight.action}</Body></Section>
          <Text style={type.caption}>
            AI alerts are estimates, not food-safety certificates. Your team makes the final decision.
          </Text>
          <Button label="Back to AI insights" variant="white" onPress={() => router.dismissTo('/insights')} />
        </>
      )}

      <Dialog visible={batchOpen} title={`Batch ${insight.batch}`} onClose={() => setBatchOpen(false)}>
        <Text style={type.cardTitle}>{insight.product}</Text>
        <Text style={type.small}>{[insight.weight, insight.location].filter(Boolean).join(' · ')}</Text>
        <Text style={type.small}>{`Above 4°C for 3 hours. ${insight.peak ?? ''}`}</Text>
        <Text style={type.small}>{insight.action}</Text>
        <Button label="Close" onPress={() => setBatchOpen(false)} />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bold: { fontFamily: fonts.bold },
  center: { textAlign: 'center' },
  severity: { padding: 18, gap: 6, borderRadius: radius.card },
  choices: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1, minHeight: 52, padding: 10, justifyContent: 'center', borderRadius: radius.tile, borderWidth: 1,
    borderColor: colors.border, backgroundColor: colors.surface,
  },
  chosen: { backgroundColor: colors.primary, borderColor: colors.primary },
});
