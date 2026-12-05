import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen, Symbol } from '../../components/ui';
import { icons } from '../../lib/icons';
import { colors, fonts, radius, type } from '../../lib/theme';

const STORAGE: Record<string, string> = { Meat: 'Meat storage', Vegetables: 'Vegetable storage', Fruit: 'Fruit storage' };

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ gap: 6 }}>
      <Text style={type.caption}>{label}</Text>
      <Text style={type.strong}>{value}</Text>
    </Card>
  );
}

export default function RequestSubmitted() {
  const { category = '', capacity = '', location = '', email = '' } =
    useLocalSearchParams<{ category: string; capacity: string; location: string; email: string }>();

  return (
    <Screen>
      <View style={styles.hero}>
        <Symbol icon={icons.checkCircle} />
        <Text style={[type.title, styles.center]} accessibilityRole="header">Request submitted</Text>
        <Text style={[type.body, styles.center]}>
          Your equipment team will review the request and contact you with next steps.
        </Text>
      </View>
      <Detail label="Equipment requested" value={`${STORAGE[category] ?? category} · ${capacity} L`} />
      <Detail label="Delivery location" value={location} />
      <Detail label="Contact email" value={email} />
      <View style={styles.pending}>
        <Text style={styles.pendingText}>Pending company review</Text>
      </View>
      <Button label="Back to fridges" onPress={() => router.dismissTo('/fridges')} />
      <Button label="Request another fridge" variant="outline" onPress={() => router.replace('/fridges/request')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  hero: { gap: 14, padding: 24, borderRadius: radius.hero, backgroundColor: colors.primarySoft },
  pending: { padding: 14, borderRadius: radius.input, backgroundColor: colors.warningFill },
  pendingText: { fontFamily: fonts.bold, fontSize: 13, color: colors.warningInk, textAlign: 'center' },
});
