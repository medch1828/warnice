import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SEVERITY } from '../../components/ai';
import { Banner, Button, Card, Header, Screen } from '../../components/ui';
import type { Insight } from '../../lib/api';
import { dayTime } from '../../lib/format';
import { useInventory } from '../../lib/inventory';
import { colors, fonts, radius, type } from '../../lib/theme';

function InsightCard({ insight }: { insight: Insight }) {
  const tone = SEVERITY[insight.severity];
  return (
    <Card
      label={`${insight.severity}: ${insight.title}, ${insight.batch}`}
      onPress={() => router.push({ pathname: '/insights/[id]', params: { id: insight.id } })}
    >
      <View style={styles.row}>
        <Text style={[type.caption, styles.bold, styles.flex, { color: tone.ink }]}>{insight.severity}</Text>
        <Text style={styles.time}>{dayTime(insight.at)}</Text>
      </View>
      <Text style={type.cardTitle}>{insight.title}</Text>
      <Text style={type.caption}>{insight.product} · Batch {insight.batch}</Text>
      <Text style={[type.small, { color: colors.text }]}>{insight.summary}</Text>
      <View style={[styles.action, { backgroundColor: tone.fill }]}>
        <Text style={[styles.time, styles.bold, { color: tone.ink }]}>What to do</Text>
        <Text style={[type.caption, { color: colors.text }]}>{insight.action}</Text>
      </View>
      {insight.reviewed_by ? <Text style={type.caption}>Reviewed by {insight.reviewed_by}</Text> : null}
    </Card>
  );
}

export default function AiInsights() {
  const { data, error, refresh } = useInventory();
  const [severity, setSeverity] = useState<'All' | Insight['severity']>('All');
  const insights = data?.insights ?? [];
  const needAction = insights.filter((i) => i.severity !== 'Normal' && !i.reviewed_by).length;
  const shown = insights.filter((i) => severity === 'All' || i.severity === severity);

  return (
    <Screen nav="alerts" onRefresh={refresh}>
      <Header title="AI insights" subtitle={`${insights.length} insights · ${needAction} need action`} back="/alerts" />
      <Button label="All notifications" variant="outline" onPress={() => router.push('/notifications')} />
      {error ? <Banner tone="Danger">{error}</Banner> : null}
      <View style={styles.filters}>
        {(['All', 'Critical', 'Warning', 'Normal'] as const).map((value) => {
          const selected = severity === value;
          const ink = selected ? colors.surface : colors.muted;
          const count = value === 'All' ? insights.length : insights.filter((i) => i.severity === value).length;
          return (
            <Pressable
              key={value}
              style={[styles.filter, selected && { backgroundColor: colors.primary }]}
              onPress={() => setSeverity(value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${value}, ${count}`}
            >
              <Text style={[styles.count, { color: ink }]}>{count}</Text>
              <Text style={[styles.time, { color: ink }]}>{value}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.note}>
        <Text style={type.caption}>
          AI alerts are estimates based on sensor readings, dates and inspections. They do not certify that food is
          safe. A person must inspect.
        </Text>
      </View>
      {shown.map((insight) => <InsightCard key={insight.id} insight={insight} />)}
      <Button label="Test sensor values" variant="outline" onPress={() => router.push('/simulate')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  time: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, letterSpacing: 0.22, color: colors.muted },
  action: { padding: 12, gap: 4, borderRadius: radius.chip },
  filters: { flexDirection: 'row', gap: 6 },
  filter: { flex: 1, padding: 10, gap: 2, borderRadius: radius.input, backgroundColor: colors.surface },
  count: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 29 },
  note: { padding: 14, borderRadius: radius.tile, backgroundColor: colors.primarySoft },
});
