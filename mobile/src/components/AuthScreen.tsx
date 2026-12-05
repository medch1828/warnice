/** Layout shared by the three password recovery screens (02–04). */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { colors, type } from '../lib/theme';
import { Screen, Symbol } from './ui';

export function AuthScreen({ icon, title, intro, children }: {
  icon: number; title: string; intro: string; children: ReactNode;
}) {
  return (
    <Screen gap={24} centered>
      <Text style={styles.back} onPress={() => router.dismissTo('/sign-in')} accessibilityRole="link">
        ← Back to sign in
      </Text>
      <Symbol icon={icon} />
      <Text style={[type.title, styles.center]} accessibilityRole="header">{title}</Text>
      <Text style={[type.lead, styles.center]}>{intro}</Text>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { ...type.body, color: colors.primary, alignSelf: 'stretch' },
  center: { textAlign: 'center' },
});
