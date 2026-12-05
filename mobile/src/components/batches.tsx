/** Batch card, search bar and search dialog used by Home, Batches and Fridges. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Batch, Fridge } from '../lib/api';
import { degrees } from '../lib/format';
import { icons } from '../lib/icons';
import { colors, fonts, radius, type } from '../lib/theme';
import { Button, Card, Dialog, Icon, IconButton, StatusChip } from './ui';

export const openBatch = (serial: string) =>
  router.push({ pathname: '/batches/[serial]', params: { serial } });

export function BatchCard({ batch, fridge }: { batch: Batch; fridge?: Fridge }) {
  const tone = batch.status === 'Spoiled' ? colors.dangerInk : colors.muted;
  return (
    <Card onPress={() => openBatch(batch.serial)} label={`${batch.name}, ${batch.serial}, ${batch.status}`}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={type.cardTitle}>{batch.name}</Text>
          <Text style={type.caption}>{batch.serial}</Text>
        </View>
        <StatusChip status={batch.status} />
      </View>
      <View style={styles.row}>
        <Text style={[type.caption, styles.flex]}>{batch.category} · {batch.fridge_name}</Text>
        {fridge ? <Text style={[type.small, styles.bold, { color: tone }]}>{degrees(fridge.temperature)}</Text> : null}
      </View>
    </Card>
  );
}

export function SearchAndFilter({ query, onSearch }: { query: string; onSearch: () => void }) {
  return (
    <View style={styles.row}>
      <Pressable style={styles.search} onPress={onSearch} accessibilityRole="button" accessibilityLabel="Search batches">
        <Icon source={icons.magnifier} size={22} />
        <Text style={[type.body, styles.flex, !!query && { color: colors.text }]} numberOfLines={1}>
          {query || 'Search by serial number'}
        </Text>
      </Pressable>
      <IconButton icon={icons.filter} label="Filter batches" onPress={() => router.push('/batches/filter')} />
    </View>
  );
}

export function SearchDialog({ visible, initial, batches, onClose, onSearch }: {
  visible: boolean;
  initial: string;
  batches: Batch[];
  onClose: () => void;
  onSearch: (query: string) => void;
}) {
  const [query, setQuery] = useState(initial);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setQuery(initial);
  }
  const sample = batches.find((b) => b.serial === 'VG-2026-044') ?? batches[0];
  const submit = (value: string) => {
    onClose();
    onSearch(value.trim());
  };
  return (
    <Dialog visible={visible} title="Search batches" onClose={onClose}>
      <Text style={[type.small, { color: colors.text }]}>Enter a serial number, or choose a sample to preview search.</Text>
      <TextInput
        style={styles.dialogInput}
        value={query}
        onChangeText={setQuery}
        placeholder="VG-2026-044"
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
        accessibilityLabel="Serial number"
        onSubmitEditing={() => submit(query)}
      />
      {sample ? (
        <Button variant="soft" label={`${sample.serial} · ${sample.name}`} onPress={() => setQuery(sample.serial)} />
      ) : null}
      <Button variant="soft" label="VG-2026-099 · No match" onPress={() => setQuery('VG-2026-099')} />
      <Button label="Search" onPress={() => submit(query)} />
      <Button variant="soft" label="Cancel" onPress={onClose} />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10 },
  bold: { fontFamily: fonts.bold },
  search: {
    flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.tile,
  },
  dialogInput: {
    backgroundColor: colors.primarySoft, borderRadius: radius.tile, padding: 14, fontFamily: fonts.regular,
    fontSize: 14, color: colors.text,
  },
});
