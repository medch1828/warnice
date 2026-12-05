/** Shared building blocks matching the Figma components. */
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text,
  TextInput, View, type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { icons } from '../lib/icons';
import { goBack } from '../lib/nav';
import { formatSensor, SENSOR_KEYS, SENSOR_META, type Sensors } from '../lib/sensors';
import { colors, fonts, isDark, radius, spacing, statusStyle, type, type AnyStatus } from '../lib/theme';

// The exported icons are drawn for a light background; in dark mode they are recoloured.
const PRIMARY_ICONS: number[] = [
  icons.bellActive, icons.boxActive, icons.checkCircle, icons.chevronDown, icons.fridgeNavActive,
  icons.homeActive, icons.lock, icons.lockLarge, icons.mailField, icons.mailLarge, icons.passwordLarge,
];
const MUTED_ICONS: number[] = [icons.bell, icons.box, icons.eye, icons.fridgeNav, icons.home, icons.mail];

function darkTint(source: number) {
  if (source === icons.logoMark) return undefined; // multicolour
  if (PRIMARY_ICONS.includes(source)) return colors.primary;
  return MUTED_ICONS.includes(source) ? colors.muted : colors.text;
}

export function Icon({ source, size = 24, tint }: { source: number; size?: number; tint?: string }) {
  return (
    <Image
      source={source}
      style={{ width: size, height: size }}
      contentFit="contain"
      tintColor={tint ?? (isDark ? darkTint(source) : undefined)}
    />
  );
}

export type Tab = 'home' | 'batches' | 'simulate' | 'history' | 'alerts' | 'fridges';

// `tint`: the icon has no separate selected/unselected drawing, so it is coloured here.
const TABS: { tab: Tab; label: string; href: Href; icon: number; active: number; tint?: boolean }[] = [
  { tab: 'home', label: 'Home', href: '/', icon: icons.home, active: icons.homeActive },
  { tab: 'batches', label: 'Batches', href: '/batches', icon: icons.box, active: icons.boxActive },
  { tab: 'simulate', label: 'Simulate', href: '/simulate', icon: icons.wind, active: icons.wind, tint: true },
  { tab: 'history', label: 'History', href: '/history', icon: icons.clock, active: icons.clock, tint: true },
  { tab: 'alerts', label: 'Alerts', href: '/alerts', icon: icons.bell, active: icons.bellActive },
  { tab: 'fridges', label: 'Fridges', href: '/fridges', icon: icons.fridgeNav, active: icons.fridgeNavActive },
];

function BottomNav({ active }: { active: Tab }) {
  return (
    <View style={styles.nav}>
      {TABS.map((item) => {
        const selected = item.tab === active;
        return (
          <Pressable
            key={item.tab}
            style={[styles.navItem, selected && { backgroundColor: colors.primarySoft }]}
            onPress={() => router.dismissTo(item.href)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={item.label}
          >
            <Icon
              source={selected ? item.active : item.icon}
              size={22}
              tint={item.tint ? (selected ? colors.primary : colors.muted) : undefined}
            />
            <Text style={[type.caption, selected && { fontFamily: fonts.bold, color: colors.primary }]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Scrolling body, optional pinned action bar and bottom navigation. */
export function Screen({ children, action, nav, onRefresh, gap = spacing.gap, centered }: {
  children: ReactNode;
  action?: ReactNode;
  nav?: Tab;
  onRefresh?: () => void;
  gap?: number;
  centered?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.column, { paddingTop: insets.top, paddingBottom: nav ? 0 : insets.bottom }]}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, { gap }, centered && { alignItems: 'center' }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} /> : undefined}
        >
          {children}
        </ScrollView>
        {action ? <View style={styles.actionBar}>{action}</View> : null}
      </View>
      {nav ? (
        <View style={[styles.navBar, { paddingBottom: 8 + insets.bottom }]}>
          <BottomNav active={nav} />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function IconButton({ icon, label, onPress, rounded = radius.tile, small }: {
  icon: number; label: string; onPress: () => void; rounded?: number; small?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.iconButton, small && styles.iconButtonSmall, { borderRadius: rounded }, pressed && styles.pressed,
      ]}
      hitSlop={small ? 4 : undefined}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon source={icon} size={small ? 20 : 24} />
    </Pressable>
  );
}

/**
 * `back` gives the boxed back button, `plainBack` the bare arrow used on detail screens,
 * `close` the boxed X.
 */
export function Header({ title, subtitle, back, plainBack, close, leading, right }: {
  title: string;
  subtitle?: string;
  back?: Href;
  plainBack?: Href;
  close?: Href;
  leading?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      {back ? <IconButton icon={icons.arrowLeft} label="Back" rounded={radius.input} onPress={() => goBack(back)} /> : null}
      {close ? <IconButton icon={icons.close} label="Close" rounded={radius.input} onPress={() => goBack(close)} /> : null}
      {plainBack ? (
        <Pressable onPress={() => goBack(plainBack)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <Icon source={icons.arrowLeft} size={28} />
        </Pressable>
      ) : null}
      {leading}
      <View style={styles.flex}>
        <Text style={type.title} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={type.caption}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export type ButtonVariant = 'primary' | 'outline' | 'white' | 'soft' | 'text';

export function Button({ label, onPress, disabled, variant = 'primary', large }: {
  label: string; onPress: () => void; disabled?: boolean; variant?: ButtonVariant; large?: boolean;
}) {
  const ink = variant === 'primary' ? colors.surface : variant === 'soft' ? colors.text : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button, buttonStyles[variant], large && styles.buttonLarge, (pressed || disabled) && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, large && { fontSize: 19 }, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, onPress, label }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string;
}) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

export function StatusChip({ status }: { status: AnyStatus }) {
  const tone = statusStyle[status];
  return (
    <View style={[styles.chip, { backgroundColor: tone.fill }]}>
      <Text style={[type.caption, styles.chipText, { color: tone.ink }]}>{status}</Text>
    </View>
  );
}

export function Banner({ tone, children }: { tone: 'Warning' | 'Danger' | 'Info'; children: string }) {
  const ink = tone === 'Info' ? colors.muted : statusStyle[tone].ink;
  const fill = tone === 'Info' ? colors.primarySoft : statusStyle[tone].fill;
  const icon = tone === 'Danger' ? icons.danger : tone === 'Warning' ? icons.dangerTriangle : icons.clock;
  return (
    <View style={[styles.banner, { backgroundColor: fill }]} accessibilityRole={tone === 'Info' ? undefined : 'alert'}>
      <Icon source={icon} />
      <Text style={[type.small, styles.flex, { color: ink }]}>{children}</Text>
    </View>
  );
}

export function ErrorText({ children }: { children: string | null | undefined }) {
  if (!children) return null;
  return <Text style={[type.caption, styles.error]} accessibilityRole="alert">{children}</Text>;
}

export function Choices<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T | null; onChange: (value: T) => void;
}) {
  return (
    <View style={styles.choices}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.choice, selected && styles.choiceSelected]}
          >
            <Text style={[type.caption, styles.center, selected && styles.choiceTextSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Labelled input box. With `onPress` it is a picker that opens a dialog. */
export function Field({ label, icon, onIconPress, iconLabel, onPress, value, helper, error, ...input }:
  Omit<TextInputProps, 'onPress'> & {
    label: string;
    icon?: number;
    onIconPress?: () => void;
    iconLabel?: string;
    onPress?: () => void;
    helper?: string;
    error?: string | null;
  }) {
  const trailing = icon ? <Icon source={icon} size={22} /> : null;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {onPress ? (
        <Pressable
          style={styles.input}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value}`}
        >
          <Text style={[styles.inputText, styles.flex]}>{value}</Text>
          {trailing}
        </Pressable>
      ) : (
        <View style={[styles.input, !!error && { borderColor: colors.dangerInk }]}>
          <TextInput
            style={[styles.inputText, styles.textInput]}
            value={value}
            placeholderTextColor={colors.muted}
            accessibilityLabel={label}
            {...input}
          />
          {onIconPress ? (
            <Pressable onPress={onIconPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={iconLabel}>
              {trailing}
            </Pressable>
          ) : trailing}
        </View>
      )}
      {helper && !error ? <Text style={type.caption}>{helper}</Text> : null}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

export function Dialog({ visible, title, eyebrow, onClose, children }: {
  visible: boolean; title: string; eyebrow?: string; onClose: () => void; children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss dialog" />
        <ScrollView style={styles.dialog} contentContainerStyle={styles.dialogContent} keyboardShouldPersistTaps="handled">
          {eyebrow ? <Text style={type.caption}>{eyebrow}</Text> : null}
          <Text style={type.heading} accessibilityRole="header">{title}</Text>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function ChoiceDialog<T extends string | number>({ visible, title, options, onSelect, onClose }: {
  visible: boolean;
  title: string;
  options: { value: T; label: string }[];
  onSelect: (value: T) => void;
  onClose: () => void;
}) {
  return (
    <Dialog visible={visible} title={title} onClose={onClose}>
      {options.map((o) => (
        <Button key={o.value} variant="soft" label={o.label} onPress={() => { onSelect(o.value); onClose(); }} />
      ))}
      <Button variant="soft" label="Cancel" onPress={onClose} />
    </Dialog>
  );
}

/** The rounded icon tile used on confirmation and password screens. */
export function Symbol({ icon }: { icon: number }) {
  return (
    <View style={styles.symbol}>
      <Icon source={icon} size={40} />
    </View>
  );
}

export function InfoRow({ label, value, bold, link }: {
  label: string; value: string; bold?: boolean; link?: () => void;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={[type.small, styles.flex]}>{label}</Text>
      <Text
        style={[type.small, styles.infoValue, bold && { fontFamily: fonts.bold }, link && { color: colors.primary }]}
        onPress={link}
        accessibilityRole={link ? 'link' : undefined}
      >
        {value}
      </Text>
    </View>
  );
}

export function SensorGrid({ sensors }: { sensors: Sensors }) {
  return (
    <View style={styles.grid}>
      {SENSOR_KEYS.map((key) => (
        <View key={key} style={styles.tile}>
          <Icon source={SENSOR_META[key].icon} />
          <Text style={type.caption}>{key}</Text>
          <Text style={[type.section, { color: colors.primary }]}>{formatSensor(key, sensors[key])}</Text>
          <Text style={[type.caption, styles.center]}>{SENSOR_META[key].hint}</Text>
        </View>
      ))}
    </View>
  );
}

const buttonStyles = StyleSheet.create({
  primary: { backgroundColor: colors.primary },
  outline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  white: { backgroundColor: colors.surface },
  soft: { backgroundColor: colors.primarySoft },
  text: { backgroundColor: 'transparent', minHeight: 40, padding: 8 },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  column: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  content: { padding: spacing.screen },
  actionBar: { paddingHorizontal: spacing.screen, paddingVertical: 12 },
  navBar: { backgroundColor: colors.surface, paddingTop: 10, paddingHorizontal: 6 },
  nav: { flexDirection: 'row', width: '100%', maxWidth: 488, alignSelf: 'center' },
  navItem: { flex: 1, minHeight: 52, borderRadius: radius.input, alignItems: 'center', paddingVertical: 4, gap: 3 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' },
  iconButton: {
    width: 44, height: 44, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  iconButtonSmall: { width: 36, height: 36 },
  button: {
    alignSelf: 'stretch', minHeight: 52, borderRadius: radius.tile, alignItems: 'center', justifyContent: 'center',
    padding: 12,
  },
  buttonLarge: { minHeight: 69, borderRadius: 9 },
  buttonText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, textAlign: 'center' },
  card: { alignSelf: 'stretch', backgroundColor: colors.surface, borderRadius: radius.card, padding: 16, gap: 10 },
  chip: { minWidth: 82, height: 32, borderRadius: 8, paddingHorizontal: 8, justifyContent: 'center' },
  chipText: { fontFamily: fonts.bold, textAlign: 'center' },
  banner: { alignSelf: 'stretch', flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.input },
  error: { color: colors.dangerInk, alignSelf: 'stretch' },
  choices: { alignSelf: 'stretch', flexDirection: 'row', gap: 6 },
  choice: {
    flex: 1, minHeight: 44, borderRadius: radius.chip, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 6,
  },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceTextSelected: { fontFamily: fonts.bold, color: colors.surface },
  field: { alignSelf: 'stretch', gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.label },
  input: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.tile,
  },
  inputText: { fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  textInput: { flex: 1, minWidth: 0, paddingVertical: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(12,29,62,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: {
    flexGrow: 0, width: '100%', maxWidth: 380, backgroundColor: colors.background, borderRadius: 24,
  },
  dialogContent: { padding: 24, gap: 16 },
  symbol: {
    width: 80, height: 80, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center',
    justifyContent: 'center', alignSelf: 'center',
  },
  infoRow: { flexDirection: 'row', gap: 8 },
  infoValue: { flex: 1, color: colors.text, textAlign: 'right' },
  grid: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.small },
  tile: {
    flexGrow: 1, flexBasis: '45%', alignItems: 'center', gap: 6, padding: 10,
    backgroundColor: colors.surface, borderRadius: radius.tile,
  },
});
