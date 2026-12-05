import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { AuthScreen } from '../components/AuthScreen';
import { Button, Dialog, ErrorText, Field } from '../components/ui';
import { api } from '../lib/api';
import { icons } from '../lib/icons';
import { colors, type } from '../lib/theme';

export default function NewPassword() {
  const { token = '' } = useLocalSearchParams<{ token: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const long = password.length >= 8;
  const mixed = /[A-Z]/.test(password) && /\d/.test(password);

  const save = async () => {
    if (!long || !mixed) return setError('Your password does not meet both rules yet.');
    if (password !== confirm) return setError('The passwords do not match.');
    setError(null);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const finish = () => {
    setDone(false);
    router.dismissTo('/sign-in');
  };

  const field = {
    secureTextEntry: !visible, autoCapitalize: 'none' as const, icon: icons.eye,
    onIconPress: () => setVisible(!visible), iconLabel: visible ? 'Hide password' : 'Show password',
    placeholder: '••••••••••••',
  };
  const rule = (ok: boolean) => [type.body, ok && { color: colors.safeInk }];

  return (
    <AuthScreen icon={icons.passwordLarge} title="New password" intro="Choose a strong password to protect your account.">
      <Field label="New password" value={password} onChangeText={setPassword} {...field} />
      <Field label="Confirm password" value={confirm} onChangeText={setConfirm} {...field} />
      <Text style={[type.body, { alignSelf: 'stretch' }]}>
        <Text style={rule(long)}>{'✓  At least 8 characters\n'}</Text>
        <Text style={rule(mixed)}>✓  One uppercase letter and one number</Text>
      </Text>
      <ErrorText>{error}</ErrorText>
      <Button label="Save password" onPress={save} />

      <Dialog visible={done} title="Password updated" onClose={finish}>
        <Text style={type.small}>Your new password has been saved. You can now sign in.</Text>
        <Button label="Back to sign in" onPress={finish} />
      </Dialog>
    </AuthScreen>
  );
}
