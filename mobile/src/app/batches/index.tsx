import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BatchCard, SearchAndFilter, SearchDialog } from '../../components/batches';
import { Banner, Button, Card, Choices, Header, Icon, IconButton, Screen } from '../../components/ui';
import { shortFridge } from '../../lib/format';
import { icons } from '../../lib/icons';
import { filterBatches, NO_FILTERS, useInventory, type Filters } from '../../lib/inventory';
import { colors, radius, type } from '../../lib/theme';

export default function Batches() {
  const { data, error, refresh, filters, setFilters } = useInventory();
  const [searching, setSearching] = useState(false);
  const batches = data?.batches ?? [];
  const shown = filterBatches(batches, filters);
  const query = filters.query;
  const narrowed = filters.category !== 'All' || filters.status !== 'All' || filters.fridge !== 'All';
  const applied = [
    filters.category !== 'All' ? filters.category : null,
    filters.status !== 'All' ? filters.status : null,
    filters.fridge !== 'All' ? shortFridge(filters.fridge) : null,
  ].filter(Boolean).join(' · ');
  const empty = !!data && !shown.length;

  return (
    <Screen
      nav="batches"
      onRefresh={refresh}
      action={query || empty ? undefined : <Button label="+  Add batch" onPress={() => router.push('/batches/add')} />}
    >
      <Header
        title="Batches"
        subtitle={`${batches.length} batches across ${data?.fridges.length ?? 0} fridges`}
        right={<IconButton icon={icons.notification} label="Notifications" onPress={() => router.push('/notifications')} />}
      />
      {error ? <Banner tone="Danger">{error}</Banner> : null}
      <SearchAndFilter query={query} onSearch={() => setSearching(true)} />
      <Choices
        options={[
          { value: 'All', label: 'All' },
          { value: 'Meat', label: 'Meat' },
          { value: 'Vegetables', label: 'Veg' },
          { value: 'Fruit', label: 'Fruit' },
        ]}
        value={filters.category}
        onChange={(category) => setFilters({ ...filters, category: category as Filters['category'] })}
      />

      {empty ? (
        <Card style={styles.empty}>
          <Icon source={icons.magnifier} size={48} />
          <Text style={[type.heading, styles.center]}>No matching batches</Text>
          <Text style={[type.body, styles.center]}>
            {query
              ? 'Check the serial number or clear your filters\nto search all batches.'
              : 'Try another category, status or fridge.'}
          </Text>
          <Button label={query ? 'Clear search and filters' : 'Reset all filters'} onPress={() => setFilters(NO_FILTERS)} />
        </Card>
      ) : (
        <>
          <View style={styles.summary}>
            <Text style={[type.strong, styles.flex]}>
              {query
                ? `${shown.length} matching ${shown.length === 1 ? 'batch' : 'batches'}`
                : `${narrowed ? applied : 'All batches'} · ${shown.length}`}
            </Text>
            {query || narrowed ? (
              <Text
                style={[type.caption, { color: colors.primary }]}
                onPress={() => setFilters(NO_FILTERS)}
                accessibilityRole="button"
              >
                Clear
              </Text>
            ) : <Text style={type.caption}>Newest first</Text>}
          </View>
          {shown.map((batch) => (
            <BatchCard key={batch.serial} batch={batch} fridge={data?.fridges.find((f) => f.id === batch.fridge_id)} />
          ))}
          {query ? (
            <View style={styles.hint}>
              <Icon source={icons.barcode} />
              <Text style={[type.small, styles.flex]}>
                Search with the full serial number, or use filters to narrow your results.
              </Text>
            </View>
          ) : null}
        </>
      )}

      <SearchDialog
        visible={searching} initial={query} batches={batches}
        onClose={() => setSearching(false)} onSearch={(value) => setFilters({ ...filters, query: value })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center' },
  empty: { alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingVertical: 44, borderRadius: radius.hero },
  hint: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.tile, backgroundColor: colors.primarySoft },
});
