import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText, Field, Icon, Screen } from '../components/ui';
import { icons } from '../lib/icons';
import { useSession } from '../lib/session';
import { colors, isDark, fonts, radius, type } from '../lib/theme';

export default function SignIn() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen gap={24}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          {/* The mark has navy parts, so it keeps a light tile in dark mode. */}
          <View style={isDark && styles.logoTile}>
            <Icon source={icons.logoMark} size={62} />
          </View>
          <Text style={styles.wordmark}>warnice</Text>
        </View>
        <Text style={styles.tagline}>{'Safer inventory\nstarts here.'}</Text>
        <Text style={[type.caption, styles.center, styles.intro]}>
          {'Monitor freshness and storage conditions\nin one place.'}
        </Text>
      </View>

      <Text style={type.heading} accessibilityRole="header">Sign in</Text>
      <View style={styles.form}>
        <Field
          label="Email address" value={email} onChangeText={setEmail} placeholder="quality@rasd.app"
          icon={icons.mail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
        />
        <Field
          label="Password" value={password} onChangeText={setPassword} placeholder="•••••••••••"
          secureTextEntry={!visible} autoCapitalize="none" autoComplete="current-password"
          icon={icons.eye} onIconPress={() => setVisible(!visible)}
          iconLabel={visible ? 'Hide password' : 'Show password'} onSubmitEditing={submit}
        />
        <Text style={styles.forgot} onPress={() => router.push('/forgot')} accessibilityRole="link">
          Forgot password?
        </Text>
        <ErrorText>{error}</ErrorText>
        <Button label="Sign in" large onPress={submit} disabled={busy} />
      </View>

      <View style={styles.secure}>
        <Icon source={icons.lock} />
        <View style={styles.flex}>
          <Text style={[type.small, { color: colors.text, fontFamily: fonts.bold }]}>Secure access for your team</Text>
          <Text style={type.small}>Use the account assigned by your administrator.</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  brand: { alignItems: 'center', gap: 12 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logoTile: { backgroundColor: '#f6f8fa', borderRadius: 14, padding: 4 },
  wordmark: { fontFamily: fonts.bold, fontSize: 25.7, color: colors.primary },
  tagline: { fontFamily: fonts.bold, fontSize: 31, lineHeight: 45, color: colors.text, textAlign: 'center' },
  intro: { lineHeight: 24 },
  form: { gap: 18 },
  forgot: {
    alignSelf: 'flex-end', fontFamily: fonts.bold, fontSize: 14, lineHeight: 44, color: colors.primary,
  },
  secure: {
    flexDirection: 'row', gap: 10, padding: 16, backgroundColor: colors.primarySoft, borderRadius: radius.tile,
  },
});
