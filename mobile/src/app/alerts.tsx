import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { openBatch } from '../components/batches';
import { Banner, Card, Choices, Header, Icon, IconButton, Screen } from '../components/ui';
import type { Alert } from '../lib/api';
import { ago, dayMonth, dayName } from '../lib/format';
import { icons } from '../lib/icons';
import { useInventory } from '../lib/inventory';
import { colors, fonts, radius, statusStyle, type } from '../lib/theme';

const KINDS = {
  spoiled: { icon: icons.danger, tone: statusStyle.Spoiled },
  temperature: { icon: icons.temperature, tone: statusStyle.Warning },
  warning: { icon: icons.dangerTriangle, tone: statusStyle.Warning },
};

function AlertCard({ alert }: { alert: Alert }) {
  const { icon, tone } = KINDS[alert.kind];
  const fridge = alert.kind === 'temperature' && alert.fridge_id;
  const open = () => {
    if (fridge) router.push({ pathname: '/fridges/[id]', params: { id: String(alert.fridge_id) } });
    else if (alert.batch) openBatch(alert.batch);
  };
  return (
    <Card style={{ gap: 12 }} onPress={open} label={alert.title}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: tone.fill }]}><Icon source={icon} /></View>
        <View style={styles.flex}>
          <Text style={[type.cardTitle, { color: tone.ink }]}>{alert.title}</Text>
          <Text style={type.caption}>{alert.subtitle}</Text>
        </View>
      </View>
      <Text style={type.small}>{alert.body}</Text>
      <View style={styles.row}>
        <Text style={[type.caption, styles.flex]}>{ago(alert.at)}</Text>
        <Text style={styles.link}>{fridge ? 'View fridge →' : 'View batch →'}</Text>
      </View>
    </Card>
  );
}

export default function Alerts() {
  const { data, error, refresh } = useInventory();
  const [filter, setFilter] = useState<'all' | Alert['kind']>('all');
  const alerts = data?.alerts ?? [];
  const shown = alerts.filter((a) => filter === 'all' || a.kind === filter);
  const days = [...new Set(shown.map((a) => dayName(a.at)))];

  return (
    <Screen nav="alerts" onRefresh={refresh}>
      <Header
        title="Alerts"
        leading={
          <IconButton
            icon={icons.bellHeader} label="Notifications" rounded={radius.input}
            onPress={() => router.push('/notifications')}
          />
        }
      />
      <Text style={type.body}>
        {alerts.length} {alerts.length === 1 ? 'alert needs' : 'alerts need'} your attention
      </Text>
      <Text style={styles.insights} onPress={() => router.push('/insights')} accessibilityRole="link">
        {'AI insights  →'}
      </Text>
      {error ? <Banner tone="Danger">{error}</Banner> : null}

      <View style={{ gap: 10 }}>
        <Text style={styles.group}>Filter by type</Text>
        <Choices
          options={[
            { value: 'all', label: 'All' },
            { value: 'temperature', label: 'Temp.' },
            { value: 'warning', label: 'Warning' },
            { value: 'spoiled', label: 'Spoiled' },
          ]}
          value={filter}
          onChange={(value) => setFilter(value as typeof filter)}
        />
      </View>

      {days.map((day) => (
        <View key={day} style={{ gap: 16 }}>
          <Text style={type.strong}>{day === 'Today' ? `Today · ${dayMonth()}` : day}</Text>
          {shown.filter((a) => dayName(a.at) === day).map((a) => <AlertCard key={a.id} alert={a} />)}
        </View>
      ))}
      {data && !shown.length ? <Text style={type.body}>No alerts in this view.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 44, height: 44, borderRadius: radius.input, padding: 10 },
  link: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, color: colors.primary },
  insights: {
    fontFamily: fonts.bold, fontSize: 14, lineHeight: 22, color: colors.primary, backgroundColor: colors.primarySoft,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.input, overflow: 'hidden',
  },
  group: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.text },
});
