import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Choices, Header, Icon, Screen } from '../../components/ui';
import { icons } from '../../lib/icons';
import { NO_FILTERS, useInventory, type Filters } from '../../lib/inventory';
import { colors, fonts, radius, type } from '../../lib/theme';

export default function FilterBatches() {
  const { data, filters, setFilters } = useInventory();
  const [draft, setDraft] = useState<Filters>(filters);
  const total = data?.batches.length ?? 0;
  const fridges = [
    { id: 'All' as const, name: 'All fridges', detail: `${total} batches` },
    ...(data?.fridges ?? []).map((f) => ({ id: f.id, name: f.name, detail: `${f.category} · ${f.batch_count} batches` })),
  ];

  const apply = () => {
    setFilters(draft);
    router.dismissTo('/batches');
  };

  return (
    <Screen>
      <Header title="Filter batches" close="/batches" />
      <Text style={type.lead}>Find exactly the batches you need.</Text>

      <Text style={styles.group}>Category</Text>
      <Choices
        options={[
          { value: 'All', label: 'All' },
          { value: 'Meat', label: 'Meat' },
          { value: 'Vegetables', label: 'Veg' },
          { value: 'Fruit', label: 'Fruit' },
        ]}
        value={draft.category}
        onChange={(category) => setDraft({ ...draft, category: category as Filters['category'] })}
      />

      <Text style={styles.group}>Status</Text>
      <Choices
        options={['All', 'Fresh', 'Warning', 'Spoiled'].map((s) => ({ value: s, label: s }))}
        value={draft.status}
        onChange={(status) => setDraft({ ...draft, status: status as Filters['status'] })}
      />

      <Text style={styles.group}>Fridge</Text>
      <View style={{ gap: 10 }}>
        {fridges.map((fridge) => {
          const selected = draft.fridge === fridge.id;
          return (
            <Pressable
              key={fridge.id}
              style={[styles.fridge, selected && { backgroundColor: colors.primarySoft }]}
              onPress={() => setDraft({ ...draft, fridge: fridge.id })}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Icon source={icons.fridge} />
              <View style={{ flex: 1 }}>
                <Text style={styles.fridgeName}>{fridge.name}</Text>
                <Text style={type.caption}>{fridge.detail}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Button label="Apply filters" onPress={apply} />
      <Button label="Reset filters" variant="white" onPress={() => { setDraft(NO_FILTERS); setFilters(NO_FILTERS); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.text },
  fridge: {
    flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.input, backgroundColor: colors.surface,
  },
  fridgeName: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.text },
});
