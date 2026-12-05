import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Card, Dialog, Header, Screen } from '../components/ui';
import { api, type Note } from '../lib/api';
import { clock, dayName } from '../lib/format';
import { useInventory } from '../lib/inventory';
import { colors, fonts, type } from '../lib/theme';

export default function Notifications() {
  const { data, error, refresh } = useInventory();
  const [open, setOpen] = useState<Note | null>(null);
  const notes = data?.notifications ?? [];
  const unread = notes.filter((n) => !n.read).length;
  const days = [...new Set(notes.map((n) => dayName(n.at)))];

  const select = (note: Note) => {
    if (!note.read) api.readNotification(note.id).then(refresh).catch(() => {});
    if (note.insight && data?.insights.some((i) => i.id === note.insight)) {
      router.push({ pathname: '/insights/[id]', params: { id: note.insight } });
    } else {
      setOpen(note);
    }
  };
  const markAll = () => api.readAllNotifications().then(refresh).catch(() => {});

  return (
    <Screen nav="alerts" onRefresh={refresh}>
      <Header title="Notifications" back="/alerts" />
      <Button label="Mark all read" variant="outline" onPress={markAll} disabled={!unread} />
      {error ? <Banner tone="Danger">{error}</Banner> : null}
      {days.map((day) => (
        <View key={day} style={{ gap: 16 }}>
          <Text style={[type.strong, { color: colors.muted }]}>{day}</Text>
          {notes.filter((n) => dayName(n.at) === day).map((note) => (
            <Card key={note.id} style={{ gap: 6 }} onPress={() => select(note)} label={note.title}>
              <View style={styles.row}>
                <Text style={[type.caption, styles.type]}>{note.read ? note.type : `● ${note.type}`}</Text>
                <Text style={type.caption}>{clock(note.at)}</Text>
              </View>
              <Text style={styles.title}>{note.title}</Text>
              <Text style={type.caption}>{note.detail}</Text>
            </Card>
          ))}
        </View>
      ))}
      <Dialog
        visible={!!open}
        eyebrow={open ? `${dayName(open.at)} · ${clock(open.at)}` : undefined}
        title={open?.title ?? ''}
        onClose={() => setOpen(null)}
      >
        <Text style={type.small}>{open?.message || open?.detail}</Text>
        <Button label="Close" onPress={() => setOpen(null)} />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  type: { flex: 1, fontFamily: fonts.bold, color: colors.primary },
  title: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.text },
});
