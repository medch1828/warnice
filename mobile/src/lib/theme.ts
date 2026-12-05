/** Design tokens taken from the Figma file (meat-prblm), plus a dark version of the colours. */
import { reloadAppAsync } from 'expo';

import { themeStorage } from './storage';

const light = {
  background: '#f6f8fa',
  surface: '#ffffff',
  primary: '#374e78', // blue-800
  primarySoft: '#f0f4fb', // blue-50
  text: '#0c1d3e', // text/5
  label: '#2a3b5c', // text/4
  muted: '#526384', // text/3
  border: '#dde3eb',
  borderStrong: '#cfd8e5',
  safeInk: '#21624a',
  safeFill: '#eaf5f0',
  warningInk: '#8a570b',
  warningFill: '#fff4df',
  dangerInk: '#a13343',
  dangerFill: '#fceef0',
};

// `primary` is both a fill (with `surface` text on it) and an ink, so it turns light here.
const dark: typeof light = {
  background: '#0b1220',
  surface: '#151e30',
  primary: '#9db4e6',
  primarySoft: '#1f2b45',
  text: '#eef2fa',
  label: '#d3dcec',
  muted: '#a3b1cc',
  border: '#2a3650',
  borderStrong: '#3a4866',
  safeInk: '#7fd3ae',
  safeFill: '#12302a',
  warningInk: '#f0c069',
  warningFill: '#352a14',
  dangerInk: '#f29aa6',
  dangerFill: '#3a1c24',
};

export const isDark = themeStorage.read() === 'dark';
export const colors = isDark ? dark : light;

/** Styles are built once at startup, so changing theme saves the choice and reloads the app. */
export function toggleTheme() {
  themeStorage.write(isDark ? 'light' : 'dark');
  return reloadAppAsync('Theme changed');
}

export const fonts = { regular: 'Poppins_400Regular', bold: 'Poppins_700Bold' };

export const radius = { chip: 10, input: 12, tile: 14, card: 16, large: 18, hero: 20 };

export const spacing = { screen: 24, gap: 16, small: 8 };

const text = (size: number, lineHeight: number, color: string, bold = false) =>
  ({ fontFamily: bold ? fonts.bold : fonts.regular, fontSize: size, lineHeight, color }) as const;

export const type = {
  title: text(24, 35, colors.text, true),
  heading: text(22, 32, colors.text, true),
  section: text(18, 27, colors.text, true),
  cardTitle: text(16, 24, colors.text, true),
  strong: text(14, 21, colors.text, true),
  lead: text(16, 24, colors.muted),
  body: text(14, 21, colors.muted),
  small: text(13, 19, colors.muted),
  caption: text(12, 18, colors.muted),
} as const;

/** Model statuses (Safe/Warning/Danger) and batch statuses (Fresh/Warning/Spoiled/Pending). */
export const statusStyle = {
  Safe: { ink: colors.safeInk, fill: colors.safeFill },
  Fresh: { ink: colors.safeInk, fill: colors.safeFill },
  Warning: { ink: colors.warningInk, fill: colors.warningFill },
  Danger: { ink: colors.dangerInk, fill: colors.dangerFill },
  Spoiled: { ink: colors.dangerInk, fill: colors.dangerFill },
  Pending: { ink: colors.primary, fill: colors.primarySoft },
};

export type AnyStatus = keyof typeof statusStyle;
