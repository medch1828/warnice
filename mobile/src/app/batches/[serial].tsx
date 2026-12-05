import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { OutOfRangeNote } from '../../components/ai';
import { Button, Card, Header, Icon, InfoRow, Screen, StatusChip } from '../../components/ui';
import type { Batch, Fridge } from '../../lib/api';
import { clock, degrees, longDate, shortFridge } from '../../lib/format';
import { icons, images } from '../../lib/icons';
import { useInventory } from '../../lib/inventory';
import { colors, fonts, radius, statusStyle, type } from '../../lib/theme';

const GUIDANCE = {
  Spoiled: 'Isolate this batch and stop using it until your quality manager inspects it.',
  Warning: 'Quality indicators have changed. Inspect this batch and take appropriate action.',
};

function Information({ batch }: { batch: Batch }) {
  return (
    <Card style={styles.info}>
      <InfoRow bold label="Category" value={batch.category} />
      <InfoRow bold label="Weight" value={batch.weight_kg ? `${batch.weight_kg} kg` : 'Not recorded'} />
      <InfoRow bold label="Date received" value={batch.received ? longDate(batch.received) : 'Not recorded'} />
      <InfoRow
        bold label="Fridge" value={batch.fridge_name}
        link={() => router.push({ pathname: '/fridges/[id]', params: { id: String(batch.fridge_id) } })}
      />
    </Card>
  );
}

function Tile({ icon, label, value, hint, alert }: {
  icon: number; label: string; value: string; hint: string; alert?: boolean;
}) {
  return (
    <View style={styles.tile}>
      <Icon source={icon} />
      <Text style={type.caption}>{label}</Text>
      <Text style={[type.section, { color: alert ? colors.dangerInk : colors.primary }]}>{value}</Text>
      <Text style={[type.caption, styles.center]}>{hint}</Text>
    </View>
  );
}

/** What the model said about the latest e-nose reading. */
function Estimate({ batch }: { batch: Batch }) {
  const reading = batch.reading!;
  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={type.caption}>AI estimate · remaining shelf life</Text>
          <Text style={type.section}>{reading.rsl_human}</Text>
        </View>
        {reading.confidence != null ? (
          <Text style={type.caption}>{Math.round(reading.confidence * 100)}% confidence</Text>
        ) : null}
      </View>
      <Text style={type.caption}>
        MQ-135 {reading.sensors['Mq-135']} · MQ-136 {reading.sensors['Mq-136']}
        {reading.mock ? ' · mock mode, not the trained model' : ''}
      </Text>
      <OutOfRangeNote names={reading.out_of_range} />
      <Text style={type.caption}>An estimate, not a food-safety certificate. A person must inspect.</Text>
    </Card>
  );
}

function Camera({ batch }: { batch: Batch }) {
  if (!batch.camera) {
    return (
      <Card style={styles.panel}>
        <Text style={type.cardTitle}>Camera snapshot</Text>
        <Text style={type.small}>No saved snapshot available for this batch.</Text>
      </Card>
    );
  }
  return (
    <>
      <View style={styles.row}>
        <Icon source={icons.camera} />
        <Text style={[type.cardTitle, styles.flex]}>Camera snapshot</Text>
        <Text style={type.caption}>Sample image</Text>
      </View>
      <Image
        source={images.cameraSnapshot} style={styles.snapshot} contentFit="cover"
        accessibilityLabel="Camera snapshot of the batch"
      />
      <Text style={type.caption}>For visual review only. Not a live feed.</Text>
    </>
  );
}

function Readings({ batch, fridge }: { batch: Batch; fridge?: Fridge }) {
  const reading = batch.reading;
  if (!reading) {
    const pending = batch.status === 'Pending';
    return (
      <View style={styles.soft}>
        <Text style={type.cardTitle}>Sensor readings</Text>
        <Text style={styles.big}>{pending || !fridge ? 'Awaiting reading' : degrees(fridge.temperature)}</Text>
        <Text style={type.caption}>
          {pending ? 'The first reading has not arrived yet.' : `Temperature · Last reading ${fridge ? clock(fridge.read_at) : '—'}`}
        </Text>
        {pending ? null : <Text style={type.caption}>Humidity and gas readings are not available for this batch.</Text>}
      </View>
    );
  }
  const { Temperature: temperature, Humidity: humidity } = reading.sensors;
  const limit = fridge?.limit ?? 5;
  return (
    <>
      <View style={styles.row}>
        <Text style={[type.cardTitle, styles.flex]}>Sensor readings</Text>
        <Text style={type.caption}>Updated {clock(reading.timestamp)}</Text>
      </View>
      <View style={styles.tiles}>
        <Tile
          icon={icons.temperature} label="Temperature" value={degrees(temperature)}
          hint={`Range 0–${limit}°C`} alert={temperature > limit}
        />
        <Tile icon={icons.waterdrop} label="Humidity" value={`${Math.round(humidity)}%`} hint="Range 85–95%" />
        <Tile
          icon={icons.wind} label="NH₃ gas" value={String(reading.sensors['Mq-135'])}
          hint="MQ-135 raw value" alert={batch.status === 'Spoiled'}
        />
      </View>
    </>
  );
}

export default function BatchDetails() {
  const { serial } = useLocalSearchParams<{ serial: string }>();
  const { data } = useInventory();
  const batch = data?.batches.find((b) => b.serial === serial);

  if (!batch) {
    return (
      <Screen>
        <Header title="Batch details" plainBack="/batches" />
        <Text style={type.body}>{data ? 'This batch was not found.' : 'Loading…'}</Text>
      </Screen>
    );
  }

  const fridge = data?.fridges.find((f) => f.id === batch.fridge_id);
  const detailed = !!batch.reading;
  const tone = statusStyle[batch.status];
  const guidance = batch.status === 'Spoiled' || batch.status === 'Warning' ? GUIDANCE[batch.status] : null;
  const addReading = () => router.push({ pathname: '/simulate', params: { batch: batch.serial } });

  return (
    <Screen
      action={
        <Button
          label={`View ${shortFridge(batch.fridge_id).toLowerCase()}`}
          onPress={() => router.push({ pathname: '/fridges/[id]', params: { id: String(batch.fridge_id) } })}
        />
      }
    >
      <Header title="Batch details" subtitle={detailed ? undefined : batch.serial} plainBack="/batches" />

      {detailed ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={type.title}>{batch.name}</Text>
            <Text style={type.body}>{batch.serial}</Text>
          </View>
          <StatusChip status={batch.status} />
        </View>
      ) : (
        <Card style={styles.product}>
          <Text style={type.title}>{batch.name}</Text>
          <View style={[styles.strip, { backgroundColor: tone.fill }]}>
            <Text style={[type.small, styles.bold, { color: tone.ink }]}>{batch.status}</Text>
          </View>
        </Card>
      )}

      {guidance ? (
        <View style={[styles.guidance, { backgroundColor: tone.fill }]} accessibilityRole="alert">
          {detailed ? <Icon source={batch.status === 'Spoiled' ? icons.danger : icons.dangerTriangle} size={26} /> : null}
          <Text style={[type.body, styles.flex, { color: tone.ink }, detailed && styles.bold]}>{guidance}</Text>
        </View>
      ) : null}

      <Information batch={batch} />
      <Readings batch={batch} fridge={fridge} />
      {detailed ? <Estimate batch={batch} /> : null}
      <Camera batch={batch} />

      <Button label={detailed ? 'New e-nose reading' : 'Add e-nose reading'} variant="outline" onPress={addReading} />
      {detailed ? null : <Button label="Back to batches" variant="white" onPress={() => router.dismissTo('/batches')} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.bold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  product: { padding: 20, gap: 8, borderRadius: radius.large },
  strip: { padding: 10, borderRadius: radius.chip },
  guidance: { flexDirection: 'row', gap: 10, padding: 16, borderRadius: radius.tile },
  info: { padding: 18, gap: 14 },
  panel: { padding: 18, gap: 8 },
  soft: { padding: 18, gap: 10, borderRadius: radius.card, backgroundColor: colors.primarySoft },
  big: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 41, color: colors.primary },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, alignItems: 'center', gap: 4, padding: 10, borderRadius: radius.tile, backgroundColor: colors.surface },
  snapshot: { width: '100%', height: 180, borderRadius: radius.card },
});
