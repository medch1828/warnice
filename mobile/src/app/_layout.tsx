import { Poppins_400Regular, Poppins_700Bold, useFonts } from '@expo-google-fonts/poppins';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { InventoryProvider } from '../lib/inventory';
import { ReadingsProvider } from '../lib/readings';
import { SessionProvider, useSession } from '../lib/session';
import { colors, isDark } from '../lib/theme';

function Navigator() {
  const { account, ready } = useSession();
  if (!ready) return null;
  const signedIn = !!account;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      {/* Always reachable: protected addresses fall back here, and Home redirects to sign-in. */}
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="forgot" />
        <Stack.Screen name="check-email" />
        <Stack.Screen name="new-password" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="batches/index" options={{ animation: 'none' }} />
        <Stack.Screen name="alerts" options={{ animation: 'none' }} />
        <Stack.Screen name="fridges/index" options={{ animation: 'none' }} />
        <Stack.Screen name="batches/filter" />
        <Stack.Screen name="batches/add" />
        <Stack.Screen name="batches/added" />
        <Stack.Screen name="batches/[serial]" />
        <Stack.Screen name="fridges/[id]" />
        <Stack.Screen name="fridges/request" />
        <Stack.Screen name="fridges/submitted" />
        <Stack.Screen name="insights/index" />
        <Stack.Screen name="insights/[id]" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="simulate" options={{ animation: 'none' }} />
        <Stack.Screen name="history" options={{ animation: 'none' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Poppins_400Regular, Poppins_700Bold });
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <InventoryProvider>
          <ReadingsProvider>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <Navigator />
          </ReadingsProvider>
        </InventoryProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
