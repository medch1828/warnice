import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, InfoRow, Screen, Symbol } from '../../components/ui';
import { longDate } from '../../lib/format';
import { icons } from '../../lib/icons';
import { useInventory } from '../../lib/inventory';
import { colors, radius, type } from '../../lib/theme';

export default function BatchAdded() {
  const { serial } = useLocalSearchParams<{ serial: string }>();
  const { data } = useInventory();
  const batch = data?.batches.find((b) => b.serial === serial);

  return (
    <Screen gap={24} centered>
      <Symbol icon={icons.checkCircle} />
      <Text style={[type.title, styles.center]} accessibilityRole="header">Batch added</Text>
      <Text style={[type.lead, styles.center]}>
        {'Your batch is now in the inventory.\nIts status will appear after the first reading.'}
      </Text>
      {batch ? (
        <Card style={styles.card}>
          <Text style={type.heading}>{batch.name}</Text>
          <Text style={[type.cardTitle, { color: colors.primary }]}>{batch.serial}</Text>
          <InfoRow label="Category" value={batch.category} />
          <InfoRow label="Weight" value={batch.weight_kg ? `${batch.weight_kg} kg` : 'Not recorded'} />
          <InfoRow label="Fridge" value={batch.fridge_name} />
          <InfoRow label="Received" value={batch.received ? longDate(batch.received) : 'Not recorded'} />
          <View style={styles.awaiting}>
            <Text style={[type.small, styles.center, { color: colors.primary }]}>Awaiting first sensor reading</Text>
          </View>
        </Card>
      ) : null}
      <Button
        label="View batch details"
        onPress={() => router.replace({ pathname: '/batches/[serial]', params: { serial } })}
      />
      <Button label="Add another batch" variant="outline" onPress={() => router.replace('/batches/add')} />
      <Button label="Back to batches" variant="text" onPress={() => router.dismissTo('/batches')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  card: { padding: 20, gap: 12, borderRadius: radius.large },
  awaiting: { padding: 10, borderRadius: 8, backgroundColor: colors.primarySoft },
});
