import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, ChoiceDialog, Choices, ErrorText, Field, Header, Icon, Screen } from '../../components/ui';
import { api, type Category } from '../../lib/api';
import { isoDay, shortFridge, slashDate } from '../../lib/format';
import { icons } from '../../lib/icons';
import { useInventory } from '../../lib/inventory';
import { colors, fonts, radius, type } from '../../lib/theme';

export default function AddBatch() {
  const { data, refresh } = useInventory();
  const fridges = data?.fridges ?? [];
  const [category, setCategory] = useState<Category>('Vegetables');
  const [name, setName] = useState('');
  const [serial, setSerial] = useState('');
  const [weight, setWeight] = useState('');
  const [received, setReceived] = useState(isoDay());
  const [fridgeId, setFridgeId] = useState(2);
  const [picker, setPicker] = useState<'date' | 'fridge' | null>(null);
  const [errors, setErrors] = useState<{ name?: string; serial?: string; weight?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const fridge = fridges.find((f) => f.id === fridgeId);

  const chooseCategory = (next: Category) => {
    setCategory(next);
    const match = fridges.find((f) => f.category === next);
    if (match) setFridgeId(match.id);
  };

  const save = async () => {
    const kg = Number(weight.trim().replace(',', '.'));
    const code = serial.trim().toUpperCase();
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Enter a product name.';
    if (!/^[A-Z0-9-]{3,40}$/.test(code)) next.serial = 'Use 3–40 letters, numbers or dashes.';
    if (!(kg > 0)) next.weight = 'Enter a weight above 0.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const batch = await api.addBatch({
        name: name.trim(), serial: code, category, weight_kg: kg, received, fridge_id: fridgeId,
      });
      await refresh();
      router.replace({ pathname: '/batches/added', params: { serial: batch.serial } });
    } catch (e) {
      setErrors({ form: (e as Error).message });
      setBusy(false);
    }
  };

  return (
    <Screen action={<Button label="Save batch" onPress={save} disabled={busy} />}>
      <Header title="Add batch" back="/batches" />
      <Text style={type.body}>Register a batch to start monitoring its quality.</Text>

      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Category *</Text>
        <Choices
          options={[
            { value: 'Meat', label: 'Meat' },
            { value: 'Vegetables', label: 'Veg' },
            { value: 'Fruit', label: 'Fruit' },
          ]}
          value={category}
          onChange={(value) => chooseCategory(value as Category)}
        />
      </View>
      <Field label="Product name *" value={name} onChangeText={setName} placeholder="Fresh tomatoes" error={errors.name} />
      <Field
        label="Serial number *" value={serial} onChangeText={setSerial} placeholder="VG-2026-049"
        autoCapitalize="characters" icon={icons.barcode} error={errors.serial}
        helper="Use a unique serial number for each batch."
      />
      <Field
        label="Weight (kg) *" value={weight} onChangeText={setWeight} placeholder="18"
        keyboardType="decimal-pad" icon={icons.scale} error={errors.weight}
      />
      <Field label="Date received *" value={slashDate(received)} icon={icons.calendar} onPress={() => setPicker('date')} />
      <Field
        label="Fridge *" icon={icons.chevronDown} onPress={() => setPicker('fridge')}
        value={fridge ? `${fridge.name} · ${fridge.category}` : shortFridge(fridgeId)}
      />

      <View style={styles.notice}>
        <Icon source={icons.clock} />
        <Text style={[type.small, { flex: 1 }]}>{'Status is assigned automatically after\nthe first sensor reading.'}</Text>
      </View>
      <ErrorText>{errors.form}</ErrorText>

      <ChoiceDialog
        visible={picker === 'date'} title="Date received" onClose={() => setPicker(null)} onSelect={setReceived}
        options={[0, 1, 2].map((n) => ({ value: isoDay(n), label: slashDate(isoDay(n)) }))}
      />
      <ChoiceDialog
        visible={picker === 'fridge'} title="Choose a fridge" onClose={() => setPicker(null)} onSelect={setFridgeId}
        options={fridges.map((f) => ({ value: f.id, label: f.name }))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.label },
  notice: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.tile, backgroundColor: colors.primarySoft },
});
