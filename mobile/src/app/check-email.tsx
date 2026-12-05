import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { AuthScreen } from '../components/AuthScreen';
import { Button, Card, Dialog, ErrorText } from '../components/ui';
import { api } from '../lib/api';
import { icons } from '../lib/icons';
import { colors, type } from '../lib/theme';

export default function CheckEmail() {
  const { email = '', token = '' } = useLocalSearchParams<{ email: string; token: string }>();
  const [latest, setLatest] = useState(token);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resend = async () => {
    setError(null);
    try {
      const { preview_token } = await api.forgot(email);
      setLatest(preview_token ?? '');
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const openResetLink = () => {
    if (latest) router.push({ pathname: '/new-password', params: { token: latest } });
    else setError('No preview link. It needs a registered email and PROTOTYPE_PASSWORD_RESET=true on the server.');
  };

  return (
    <AuthScreen
      icon={icons.mailLarge}
      title="Check your email"
      intro={'If this email is registered, a reset link\nwill be sent to:'}
    >
      <Text style={[type.cardTitle, { color: colors.primary }]}>{email}</Text>
      <Card style={{ padding: 20, gap: 8 }}>
        <Text style={type.cardTitle}>{"Didn't receive the email?"}</Text>
        <Text style={type.body}>Check your spam folder or resend the email.</Text>
      </Card>
      <ErrorText>{error}</ErrorText>
      <Button label="Resend email" variant="outline" onPress={resend} />
      <Button label="Continue to password reset" onPress={openResetLink} />
      <Button label="Back to sign in" variant="white" onPress={() => router.dismissTo('/sign-in')} />
      <Text style={[type.caption, { textAlign: 'center' }]}>Prototype: continue to preview the email reset link.</Text>

      <Dialog visible={sent} title="Email sent again" onClose={() => setSent(false)}>
        <Text style={type.small}>
          If your email is registered, a new reset link will be sent. Check your spam folder too.
        </Text>
        <Button label="Got it" onPress={() => setSent(false)} />
      </Dialog>
    </AuthScreen>
  );
}
