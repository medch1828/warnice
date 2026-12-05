import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { BatchCard, SearchAndFilter, SearchDialog } from '../components/batches';
import { Banner, Button, Header, IconButton, Screen } from '../components/ui';
import { clock, degrees, todayLong } from '../lib/format';
import { appIcons, icons } from '../lib/icons';
import { NO_FILTERS, useInventory, type Filters } from '../lib/inventory';
import { useSession } from '../lib/session';
import { colors, fonts, isDark, radius, toggleTheme, type } from '../lib/theme';

export default function Home() {
  const { data, error, refresh, setFilters } = useInventory();
  const { account, signOut } = useSession();
  const [searching, setSearching] = useState(false);

  const batches = data?.batches ?? [];
  const fridges = data?.fridges ?? [];
  const count = (status: string) => String(batches.filter((b) => b.status === status).length).padStart(2, '0');
  // Batches added here first, then the ones that need attention.
  const latest = [
    ...batches.filter((b) => b.added_by_user),
    ...batches.filter((b) => !b.added_by_user && b.status === 'Spoiled').slice(0, 1),
    ...batches.filter((b) => !b.added_by_user && b.status === 'Warning'),
  ].slice(0, 2);
  const hot = fridges.find((f) => f.high);

  const showBatches = (filters: Partial<Filters> = {}) => {
    setFilters({ ...NO_FILTERS, ...filters });
    router.dismissTo('/batches');
  };

  if (!account) return <Redirect href="/sign-in" />;

  return (
    <Screen
      nav="home"
      onRefresh={refresh}
      action={<Button label="+  Add batch" onPress={() => router.push('/batches/add')} />}
    >
      <Header
        title="Inventory overview"
        subtitle={todayLong()}
        right={
          <View style={styles.headerIcons}>
            <IconButton
              small icon={isDark ? appIcons.sun : appIcons.moon}
              label={isDark ? 'Light mode' : 'Dark mode'} onPress={toggleTheme}
            />
            <IconButton small icon={icons.notification} label="Notifications" onPress={() => router.push('/notifications')} />
            <IconButton small icon={appIcons.signOut} label="Sign out" onPress={signOut} />
          </View>
        }
      />
      {error ? <Banner tone="Danger">{error}</Banner> : null}
      {!data ? <ActivityIndicator color={colors.primary} /> : (
        <>
          <View style={styles.hero}>
            <View>
              <Text style={styles.heroTitle}>Your inventory at a glance</Text>
              <Text style={styles.heroCaption}>{batches.length} batches · Updated {clock(data.synced_at)}</Text>
            </View>
            <View style={styles.totals}>
              {(['Fresh', 'Warning', 'Spoiled'] as const).map((status) => (
                <Pressable
                  key={status}
                  style={styles.total}
                  accessibilityRole="button"
                  accessibilityLabel={`${count(status)} ${status} batches`}
                  onPress={() => showBatches({ status })}
                >
                  <Text style={styles.totalValue}>{count(status)}</Text>
                  <Text style={type.caption}>{status}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <SearchAndFilter query="" onSearch={() => setSearching(true)} />

          {hot ? (
            <Pressable
              onPress={() => router.push({ pathname: '/fridges/[id]', params: { id: String(hot.id) } })}
              accessibilityRole="button"
            >
              <Banner tone="Warning">
                {`${hot.name} is above its limit: ${degrees(hot.temperature)}.\nCheck storage to protect ${hot.batch_count} batches.`}
              </Banner>
            </Pressable>
          ) : null}

          <View style={styles.sectionRow}>
            <Text style={[type.section, styles.flex]}>Latest batches</Text>
            <Text style={styles.link} onPress={() => showBatches()} accessibilityRole="link">View all</Text>
          </View>
          {latest.map((batch) => (
            <BatchCard key={batch.serial} batch={batch} fridge={fridges.find((f) => f.id === batch.fridge_id)} />
          ))}
        </>
      )}
      <SearchDialog
        visible={searching} initial="" batches={batches}
        onClose={() => setSearching(false)} onSearch={(query) => showBatches({ query })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerIcons: { flexDirection: 'row', gap: 6 },
  hero: { backgroundColor: colors.primary, borderRadius: radius.hero, padding: 18, gap: 14 },
  heroTitle: { ...type.section, color: colors.surface },
  heroCaption: { ...type.caption, color: colors.surface },
  totals: { flexDirection: 'row', gap: 8 },
  total: { flex: 1, alignItems: 'center', padding: 8, borderRadius: radius.input, backgroundColor: colors.surface },
  totalValue: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 35, color: colors.primary },
  sectionRow: { flexDirection: 'row', alignItems: 'center' },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary, padding: 6 },
});
