import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, ChoiceDialog, ErrorText, Field, Header, Screen } from '../../components/ui';
import { api, type Category, type FridgeRequest } from '../../lib/api';
import { icons } from '../../lib/icons';
import { goBack } from '../../lib/nav';
import { useSession } from '../../lib/session';
import { colors, fonts, radius, type } from '../../lib/theme';

export default function RequestFridge() {
  const { account } = useSession();
  const [category, setCategory] = useState<Category>('Vegetables');
  const [capacity, setCapacity] = useState<FridgeRequest['capacity_l']>(500);
  const [location, setLocation] = useState('Main warehouse · Receiving area');
  const [email, setEmail] = useState(account?.email ?? '');
  const [notes, setNotes] = useState('');
  const [picker, setPicker] = useState<'category' | 'capacity' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!location.trim()) return setError('Enter a delivery location.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Enter a valid contact email.');
    setBusy(true);
    setError(null);
    const body = { category, capacity_l: capacity, location: location.trim(), email: email.trim(), notes: notes.trim() };
    try {
      await api.requestFridge(body);
      router.replace({
        pathname: '/fridges/submitted',
        params: { category, capacity: String(capacity), location: body.location, email: body.email },
      });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen action={<Button label="Submit request" onPress={submit} disabled={busy} />}>
      <Header title="Request a fridge" subtitle="Equipment request" back="/fridges" />
      <Text style={type.body}>Tell your company what you need. The equipment team will review your request.</Text>
      <Field label="Storage category *" value={category} icon={icons.chevronDown} onPress={() => setPicker('category')} />
      <Field
        label="Required capacity *" value={`${capacity} L`} icon={icons.chevronDown}
        onPress={() => setPicker('capacity')}
      />
      <Field label="Site / delivery location *" value={location} onChangeText={setLocation} />
      <Field
        label="Contact email *" value={email} onChangeText={setEmail} icon={icons.mailField}
        autoCapitalize="none" keyboardType="email-address"
      />
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Additional space for incoming produce." />
      <View style={styles.info}>
        <Text style={[type.small, styles.title]}>Reviewed by your equipment team</Text>
        <Text style={type.caption}>
          A request does not confirm an order. Your company will contact you to arrange the next steps.
        </Text>
      </View>
      <ErrorText>{error}</ErrorText>
      <Button label="Cancel" variant="outline" onPress={() => goBack('/fridges')} />

      <ChoiceDialog
        visible={picker === 'category'} title="Storage category" onClose={() => setPicker(null)} onSelect={setCategory}
        options={(['Meat', 'Vegetables', 'Fruit'] as const).map((v) => ({ value: v, label: v }))}
      />
      <ChoiceDialog
        visible={picker === 'capacity'} title="Fridge capacity" onClose={() => setPicker(null)} onSelect={setCapacity}
        options={([250, 500, 1000] as const).map((v) => ({ value: v, label: `${v} L` }))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { padding: 14, gap: 4, borderRadius: radius.input, backgroundColor: colors.primarySoft },
  title: { fontFamily: fonts.bold, color: colors.primary },
});
