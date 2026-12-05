import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TrendChart } from '../components/TrendChart';
import { Banner, Card, Choices, Header, Screen, StatusChip } from '../components/ui';
import { dayTime as timeLabel } from '../lib/format';
import { useReadings } from '../lib/readings';
import { formatSensor, SENSOR_KEYS, type SensorKey } from '../lib/sensors';
import { type } from '../lib/theme';

type Metric = 'RSL' | SensorKey;
const METRICS: { value: Metric; label: string }[] = [
  { value: 'RSL', label: 'RSL' },
  { value: 'Mq-135', label: 'Mq-135' },
  { value: 'Mq-136', label: 'Mq-136' },
  { value: 'Temperature', label: 'Temp.' },
  { value: 'Humidity', label: 'Humid.' },
];

export default function History() {
  const { readings, total, error, refresh } = useReadings();
  const [metric, setMetric] = useState<Metric>('RSL');

  const points = readings
    .slice(0, 50)
    .reverse()
    .map((r) => ({ value: metric === 'RSL' ? r.rsl_minutes : r.sensors[metric], status: r.status }));
  const format = (v: number) => (metric === 'RSL' ? `${Math.round(v)} min` : formatSensor(metric, v));

  return (
    <Screen nav="history" onRefresh={refresh}>
      <Header title="History & trends" subtitle={`${total} saved readings`} />
      {error ? <Banner tone="Danger">{error}</Banner> : null}
      <Choices options={METRICS} value={metric} onChange={setMetric} />
      <Card>
        <Text style={type.cardTitle}>
          {metric === 'RSL' ? 'Remaining shelf life' : metric} · last {points.length}
        </Text>
        <TrendChart points={points} format={format} />
      </Card>

      <Text style={type.section}>Recent readings</Text>
      {readings.slice(0, 30).map((r) => (
        <Card key={r.id}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={type.cardTitle}>{r.rsl_human}</Text>
              <Text style={type.caption}>{timeLabel(r.timestamp)} · {r.source}{r.mock ? ' · mock' : ''}</Text>
            </View>
            <StatusChip status={r.status} />
          </View>
          <Text style={type.caption}>
            {SENSOR_KEYS.map((k) => `${k} ${formatSensor(k, r.sensors[k])}`).join('  ·  ')}
          </Text>
        </Card>
      ))}
      {!readings.length && !error ? <Text style={type.body}>Saved readings will appear here.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
