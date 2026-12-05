import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Card, Header, Icon, Screen } from '../../components/ui';
import { clock, degrees } from '../../lib/format';
import { icons } from '../../lib/icons';
import { useInventory } from '../../lib/inventory';
import { colors, fonts, radius, type } from '../../lib/theme';

export default function Fridges() {
  const { data, error, refresh } = useInventory();
  const fridges = data?.fridges ?? [];
  const connected = fridges.every((f) => f.connected);

  return (
    <Screen nav="fridges" onRefresh={refresh}>
      <Header
        title="Fridges"
        subtitle={`${fridges.length} fridges · ${data?.batches.length ?? 0} stored batches`}
        leading={<Icon source={icons.fridge} size={28} />}
      />
      {error ? <Banner tone="Danger">{error}</Banner> : null}
      <Button label="+  Request a fridge" onPress={() => router.push('/fridges/request')} />
      <Text style={type.caption}>Request additional equipment from your company.</Text>
      {data ? (
        <View style={styles.sync}>
          <Icon source={icons.wifi} size={28} />
          <Text style={[type.body, styles.flex, { color: colors.primary }]}>
            {connected ? 'All fridges connected' : 'A fridge is offline'}{'\n'}Last synced {clock(data.synced_at)}
          </Text>
        </View>
      ) : null}
      {fridges.map((fridge) => (
        <Card
          key={fridge.id}
          style={styles.card}
          label={`${fridge.name}, ${degrees(fridge.temperature)}`}
          onPress={() => router.push({ pathname: '/fridges/[id]', params: { id: String(fridge.id) } })}
        >
          <View style={styles.row}>
            <Icon source={icons.fridge} size={32} />
            <View style={styles.flex}>
              <Text style={type.section}>{fridge.name}</Text>
              <Text style={type.small}>{fridge.category} · {fridge.batch_count} batches</Text>
            </View>
            <Text style={[type.title, { color: fridge.high ? colors.warningInk : colors.primary }]}>
              {degrees(fridge.temperature)}
            </Text>
          </View>
          <View style={[styles.condition, fridge.high && { backgroundColor: colors.warningFill }]}>
            <Text style={[styles.conditionText, styles.flex, fridge.high && { color: colors.warningInk }]}>
              {fridge.high ? 'High temperature' : 'Cooling normally'}
            </Text>
            <Text style={[styles.conditionText, { color: colors.primary }]}>View batches →</Text>
          </View>
        </Card>
      ))}
      <Text style={[type.caption, { textAlign: 'center' }]}>Sensor readings update automatically.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sync: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: radius.card, backgroundColor: colors.primarySoft },
  card: { padding: 18, gap: 12, borderRadius: radius.large },
  condition: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: radius.chip, backgroundColor: colors.primarySoft },
  conditionText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18, color: colors.muted },
});
