import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { AuthScreen } from '../components/AuthScreen';
import { Button, Field } from '../components/ui';
import { api } from '../lib/api';
import { icons } from '../lib/icons';
import { colors, type } from '../lib/theme';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const value = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return setError('Enter a valid email address.');
    setBusy(true);
    setError(null);
    try {
      const { preview_token } = await api.forgot(value);
      router.push({ pathname: '/check-email', params: { email: value, token: preview_token ?? '' } });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      icon={icons.lockLarge}
      title="Forgot password?"
      intro={"Enter your email and we'll send you\na password reset link."}
    >
      <Field
        label="Email address" value={email} onChangeText={setEmail} placeholder="quality@rasd.app"
        icon={icons.mail} autoCapitalize="none" keyboardType="email-address" error={error} onSubmitEditing={send}
      />
      <Button label="Send reset link" onPress={send} disabled={busy} />
      <Text style={[type.body, { color: colors.primary }]} onPress={() => router.dismissTo('/sign-in')}>
        Remember your password? Sign in
      </Text>
    </AuthScreen>
  );
}
