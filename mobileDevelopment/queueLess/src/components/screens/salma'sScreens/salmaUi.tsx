/* Shared building blocks for my three screens (Check In, Visit History, Profile).
   I reuse the team's colours and Header from ui.tsx so all screens look the same. */
import { memo, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Header, green, ink, muted, pale } from '../../../ui'; // the team's shared colours and Header
import { pressFeedback, tapFeedback } from '../../../services/hapticsService';

// The list of valid Ionicons names, so TypeScript warns me if I type an icon that does not exist.
export type IconName = ComponentProps<typeof Ionicons>['name'];

const LINE = '#E9EDE6'; // same border colour as the team's cards
const ERROR_BG = '#F9EDE7';
const ERROR_TEXT = '#A95F43';
export const colors = { ink, muted, green, pale, line: LINE, errorBg: ERROR_BG, errorText: ERROR_TEXT, page: '#F6F7F2' };

/* ---------- wait-time tone (green / amber / red) ---------- */
export type Tone = 'sage' | 'saffron' | 'coral';

export const TONE: Record<Tone, { bg: string; text: string; icon: string }> = {
  sage: { bg: '#EDF5EF', text: '#28614F', icon: '#28614F' },
  saffron: { bg: '#F8F3E8', text: '#8B6A2F', icon: '#8B6A2F' },
  coral: { bg: ERROR_BG, text: ERROR_TEXT, icon: ERROR_TEXT },
};

// Short waits are green, medium waits are amber, long waits are red.
export const waitTone = (minutes: number): Tone =>
  minutes <= 15 ? 'sage' : minutes <= 30 ? 'saffron' : 'coral';

/* ---------- layout ---------- */
// Uses the team's Header (eyebrow + title) so every screen has the same top.
export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={s.headerWrap}>
      <Header title={title} subtitle={(subtitle ?? '').toUpperCase()} />
    </View>
  );
}

// Props: "children" is whatever I put between <Card> and </Card>. "style" lets a screen add extra styling.
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[s.card, style]}>{children}</View>
);

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={s.section}>
    {/* accessibilityRole="header" tells a screen reader (TalkBack / VoiceOver) that this is a heading */}
    <Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text>
    {children}
  </View>
);

/* ---------- small pieces ---------- */
// memo: React skips redrawing this chip when its props did not change, which keeps long lists fast.
export const Chip = memo(function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: (label: string) => void;
}) {
  return (
    <Pressable
      onPress={() => {
        tapFeedback(); // small vibration so the user feels the choice
        onPress(label);
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      style={[s.chip, active && s.chipActive]}
    >
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </Pressable>
  );
});

export const WaitBadge = memo(function WaitBadge({ minutes }: { minutes: number }) {
  const t = TONE[waitTone(minutes)];
  return (
    <View accessible accessibilityLabel={`Wait ${minutes} minutes`} style={[s.badge, { backgroundColor: t.bg }]}>
      <Text style={[s.badgeText, { color: t.text }]}>{minutes} min</Text>
    </View>
  );
});

export const StatTile = memo(function StatTile({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={s.tile}>
      <Ionicons name={icon} size={22} color={green} />
      <Text style={s.tileValue}>{value}</Text>
      <Text style={s.tileLabel}>{label}</Text>
    </View>
  );
});

type Variant = 'solid' | 'outline' | 'danger';
const BTN: Record<Variant, ViewStyle> = {
  solid: { backgroundColor: green },
  outline: { borderWidth: 1, borderColor: green, backgroundColor: '#FFFFFF' },
  danger: { backgroundColor: ERROR_BG },
};
const BTN_TEXT: Record<Variant, string> = { solid: '#FFFFFF', outline: green, danger: ERROR_TEXT };

// One button for all my screens. "variant" picks the look, "disabled" greys it out and blocks taps.
export function Button({
  label,
  onPress,
  icon,
  variant = 'solid',
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: Variant;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        pressFeedback(); // light vibration on every button press
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[s.button, BTN[variant], disabled && { opacity: 0.4 }]}
    >
      {icon ? <Ionicons name={icon} size={20} color={BTN_TEXT[variant]} /> : null}
      <Text style={[s.buttonText, { color: BTN_TEXT[variant] }]}>{label}</Text>
    </Pressable>
  );
}

export const Divider = () => <View style={{ height: 1, backgroundColor: '#F0F2ED' }} />;

const s = StyleSheet.create({
  headerWrap: { paddingHorizontal: 22, paddingTop: 15, paddingBottom: 6 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LINE, borderRadius: 17, padding: 14 },
  section: { marginTop: 22 },
  sectionTitle: { color: ink, fontSize: 16, fontWeight: '700', letterSpacing: -0.25, marginBottom: 10, paddingHorizontal: 2 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 15, paddingVertical: 9, backgroundColor: '#FFFFFF', borderColor: '#E6EBE4', borderWidth: 1, borderRadius: 20 },
  chipActive: { backgroundColor: green, borderColor: green },
  chipText: { color: '#6C7972', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  badge: { borderRadius: 9, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  tile: { flex: 1, alignItems: 'center', backgroundColor: pale, borderRadius: 17, paddingHorizontal: 6, paddingVertical: 16 },
  tileValue: { marginTop: 8, color: ink, fontSize: 19, fontWeight: '700' },
  tileLabel: { marginTop: 3, color: muted, fontSize: 10, textAlign: 'center' },
  button: { minHeight: 49, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 15, paddingHorizontal: 20, paddingVertical: 14 },
  buttonText: { fontSize: 13, fontWeight: '700' },
});
