import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { openBatch } from '../../components/batches';
import { Banner, Button, Card, Header, Screen, StatusChip } from '../../components/ui';
import { ago, clock, degrees } from '../../lib/format';
import { NO_FILTERS, useInventory } from '../../lib/inventory';
import { colors, fonts, radius, statusStyle, type } from '../../lib/theme';

const STORAGE = { Meat: 'Meat storage', Vegetables: 'Vegetable storage', Fruit: 'Fruit storage' };

export default function FridgeDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, refresh, setFilters } = useInventory();
  const fridge = data?.fridges.find((f) => String(f.id) === id);

  if (!fridge) {
    return (
      <Screen nav="fridges">
        <Header title="Fridge" plainBack="/fridges" />
        <Text style={type.body}>{data ? 'This fridge was not found.' : 'Loading…'}</Text>
      </Screen>
    );
  }

  const stored = data!.batches.filter((b) => b.fridge_id === fridge.id);
  const preview = stored.slice(0, fridge.high ? 3 : 2);
  const viewAll = () => {
    setFilters({ ...NO_FILTERS, fridge: fridge.id });
    router.dismissTo('/batches');
  };

  return (
    <Screen nav="fridges" onRefresh={refresh}>
      <Header
        title={fridge.name}
        subtitle={`${STORAGE[fridge.category]} · ${fridge.connected ? 'Connected' : 'Offline'}`}
        plainBack="/fridges"
      />
      <View style={styles.overview}>
        <Text style={styles.white}>Current temperature</Text>
        <Text style={styles.temperature}>{degrees(fridge.temperature)}</Text>
        <Text style={[styles.white, styles.bold]}>
          {fridge.high ? `Above the ${fridge.limit}°C limit` : 'Cooling normally'}
        </Text>
        <Text style={[styles.white, styles.small]}>
          Last reading {clock(fridge.read_at)}{fridge.high ? ` · ${ago(fridge.read_at)}` : ''}
        </Text>
      </View>

      {fridge.high ? (
        <>
          <Banner tone="Warning">{'Check the door and cooling system. Move\nbatches if the temperature remains high.'}</Banner>
          <View style={styles.heading}>
            <Text style={[type.section, styles.flex]}>Stored batches</Text>
            <Text style={type.small}>{stored.length} batches</Text>
          </View>
        </>
      ) : (
        <View>
          <Text style={type.section}>{stored.length} stored batches</Text>
          <Text style={type.small}>Recent batches in this fridge</Text>
        </View>
      )}

      {preview.map((batch) => (
        <Card key={batch.serial} onPress={() => openBatch(batch.serial)} label={batch.name} style={styles.batch}>
          <View style={styles.flex}>
            <Text style={type.cardTitle}>{batch.name}</Text>
            <Text style={type.caption}>{batch.serial}</Text>
          </View>
          {fridge.high
            ? <StatusChip status={batch.status} />
            : <Text style={[type.small, styles.bold, { color: statusStyle[batch.status].ink }]}>{batch.status}</Text>}
        </Card>
      ))}
      <Button
        label={`View all batches (${stored.length})`}
        variant={fridge.high ? 'white' : 'primary'}
        onPress={viewAll}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bold },
  overview: { padding: 20, gap: 8, borderRadius: radius.hero, backgroundColor: colors.primary },
  white: { ...type.body, color: colors.surface, textAlign: 'center' },
  small: { fontSize: 12, lineHeight: 18 },
  temperature: { fontFamily: fonts.bold, fontSize: 38, lineHeight: 56, color: colors.surface, textAlign: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center' },
  batch: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
