/* Profile screen, "My activity" (my feature).
   Shows my stats from the visit log, weekday chart, notification switches, favourites and the log out button.
   Data and actions come from useProfileViewModel (SQLite: visit_log, favourites, preferences). */
import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Card, Chip, Divider, ScreenHeader, Section, StatTile, colors, type IconName } from './salmaUi';
import { fmtDuration } from '../../../utils/format';
import { useProfileViewModel } from '../../../viewmodels/useProfileViewModel';
import { pressFeedback, tapFeedback, warningFeedback } from '../../../services/hapticsService';
import { getDemoPlace, setDemoPlace } from '../../../services/demoMode';
import { AccountSheet, type SheetKind } from './ProfileSheets';
import type { DemoPlace } from '../../../config/demo';

const { ink, muted, green, pale } = colors;

const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; // Saturday-first; values are Date
const DAY_LABEL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BAR_MAX_HEIGHT = 80;

const PREF_ITEMS = [
  { key: 'alerts', label: 'Wait-time alerts', hint: 'Tell me when a saved branch gets quiet' },
  { key: 'bestTime', label: 'Best-time suggestions', hint: 'Weekly tips for my favourite branches' },
  { key: 'reminders', label: 'Check-in reminders', hint: 'Remind me to report the queue on arrival' },
] as const;
type PrefKey = (typeof PREF_ITEMS)[number]['key']; // 'alerts' | 'bestTime' | 'reminders'

// Demo location choices: the chip label and the value that is saved.
const DEMO_CHOICES: { label: string; value: DemoPlace }[] = [
  { label: 'Real GPS', value: 'off' },
  { label: 'Home (Nasr City)', value: 'home' },
  { label: 'BUE (Shorouk)', value: 'bue' },
];

const ACCOUNT_ITEMS: { icon: IconName; label: string; kind: SheetKind }[] = [
  { icon: 'person-outline', label: 'Edit profile', kind: 'profile' },
  { icon: 'language-outline', label: 'Language', kind: 'language' },
  { icon: 'shield-checkmark-outline', label: 'Privacy & data', kind: 'privacy' },
];

// One row with a label and an on/off switch. memo: it is only redrawn when its own value changes.
const PrefRow = memo(function PrefRow({
  item,
  value,
  onToggle,
}: {
  item: (typeof PREF_ITEMS)[number];
  value: boolean;
  onToggle: (key: PrefKey) => void;
}) {
  return (
    <View style={s.prefRow}>
      <View style={{ flex: 1, paddingRight: 14 }}>
        <Text style={s.label}>{item.label}</Text>
        <Text style={s.small}>{item.hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={() => {
          tapFeedback();
          onToggle(item.key);
        }}
        accessibilityLabel={item.label}
        trackColor={{ false: '#E5E4DC', true: green }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
});

const AccountRow = memo(function AccountRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.accountRow, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={20} color={green} />
      <Text style={[s.label, { marginLeft: 12, flex: 1, marginBottom: 0 }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={muted} />
    </Pressable>
  );
});

// Bar chart made from plain Views: each bar's height is its average wait compared to the biggest one.
const WeeklyBars = memo(function WeeklyBars({ days }: { days: number[] }) {
  const max = Math.max(...days, 1); // at least 1, so we never divide by zero
  return (
    <View style={s.bars}>
      {WEEK_ORDER.map((d) => (
        <View key={d} style={s.barCol}>
          <View
            style={[
              s.bar,
              { backgroundColor: days[d] ? green : pale, height: Math.max(6, (days[d] / max) * BAR_MAX_HEIGHT) },
            ]}
          />
          <Text style={s.barLabel}>{DAY_LABEL[d]}</Text>
        </View>
      ))}
    </View>
  );
});

// "onLoggedOut" is an optional prop: the parent screen can pass a function to run after log out.
export default function ProfileScreen({ onLoggedOut }: { onLoggedOut?: () => void }) {
  // The ViewModel loads the stats from SQLite and saves the switches and favourites.
  const vm = useProfileViewModel(onLoggedOut);
  const { stats, prefs, favourites } = vm;

  // useState keeps the chosen demo place; the value is also saved on the phone (demoMode.ts), so Check in and Home read it when they open.
  // Which Account sheet is open (null = none).
  const [sheet, setSheet] = useState<SheetKind | null>(null);

  const [demoPlace, setPlace] = useState<DemoPlace>(getDemoPlace);
  const pickDemoPlace = useCallback((label: string) => {
    const choice = DEMO_CHOICES.find((c) => c.label === label);
    if (!choice) return;
    setDemoPlace(choice.value);
    setPlace(choice.value);
  }, []);

  // useCallback keeps the same function between redraws unless vm.logOut changes.
  const logOut = useCallback(
    () =>
      Alert.alert('Log out', 'Are you sure you want to log out?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: () => {
            warningFeedback(); // a warning buzz because logging out clears my local data
            vm.logOut();
          },
        },
      ]),
    [vm.logOut],
  );

  return (
    <View style={s.page}>
      <ScreenHeader title="My activity" subtitle="Your visits at a glance" />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {vm.loading && <ActivityIndicator style={{ marginTop: 16 }} color={green} />}
        {vm.error && (
          <View style={s.errorBox}>
            <Text style={s.errorText}>{vm.error}</Text>
          </View>
        )}

        {/* Profile */}
        <Card style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{(vm.who.name || '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={s.name}>{vm.who.name}</Text>
            <Text style={s.small}>{vm.who.email}</Text>
          </View>
        </Card>

        <Section title="Your numbers">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatTile icon="walk-outline" label="Total visits" value={String(stats.visits)} />
            <StatTile icon="hourglass-outline" label="Avg. wait" value={`${stats.avg}m`} />
            <StatTile icon="flash-outline" label="Time saved (est.)" value={fmtDuration(stats.saved)} />
          </View>
        </Section>

        <Section title="Average wait by weekday">
          <Card>
            <WeeklyBars days={stats.days} />
          </Card>
        </Section>

        <Section title="Notifications">
          <Card style={{ paddingVertical: 4 }}>
            {PREF_ITEMS.map((item, i) => (
              <View key={item.key}>
                {i > 0 && <Divider />}
                <PrefRow item={item} value={prefs[item.key]} onToggle={vm.togglePref} />
              </View>
            ))}
          </Card>
        </Section>

        <Section title="Favourite branches">
          <Card style={{ paddingVertical: 4 }}>
            {favourites.length === 0 ? (
              <Text style={[s.small, { paddingVertical: 16, textAlign: 'center' }]}>No favourites yet.</Text>
            ) : (
              favourites.map((f, i) => (
                <View key={f.id}>
                  {i > 0 && <Divider />}
                  <View style={s.favRow}>
                    <Ionicons name="heart" size={18} color="#C47A57" />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                      <Text style={s.label}>{f.name}</Text>
                      <Text style={s.small}>{f.category}</Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        pressFeedback();
                        vm.removeFavourite(f.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${f.name} from favourites`}
                      hitSlop={10}
                    >
                      <Ionicons name="close-circle-outline" size={22} color={muted} />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </Card>
        </Section>

        <Section title="Demo location (for testing and the presentation)">
          <Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DEMO_CHOICES.map((c) => (
                <Chip key={c.value} label={c.label} active={demoPlace === c.value} onPress={pickDemoPlace} />
              ))}
            </View>
            <Text style={[s.small, { marginTop: 10 }]}>
              {demoPlace === 'off'
                ? 'Using the real GPS of this device.'
                : 'The location is simulated. The branches are real; you stand at the nearest one. Open Check in again to see it.'}
            </Text>
          </Card>
        </Section>

        <Section title="Account">
          <Card style={{ paddingVertical: 4 }}>
            {ACCOUNT_ITEMS.map((item, i) => (
              <View key={item.label}>
                {i > 0 && <Divider />}
                <AccountRow icon={item.icon} label={item.label} onPress={() => setSheet(item.kind)} />
              </View>
            ))}
          </Card>
          <View style={{ marginTop: 14 }}>
            <Button label="Log out" icon="log-out-outline" variant="danger" onPress={logOut} />
          </View>
        </Section>
      </ScrollView>

      <AccountSheet
        kind={sheet}
        onClose={() => setSheet(null)}
        who={vm.who}
        visitCount={stats.visits}
        favouriteCount={favourites.length}
        onSave={vm.saveProfile}
        onDelete={vm.deleteMyData}
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: 22, paddingBottom: 28 },
  errorBox: { marginTop: 10, borderRadius: 14, backgroundColor: colors.errorBg, paddingHorizontal: 14, paddingVertical: 10 },
  errorText: { color: colors.errorText, fontSize: 11 },
  avatar: { height: 52, width: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 26, backgroundColor: pale },
  avatarText: { color: green, fontSize: 20, fontWeight: '700' },
  name: { color: ink, fontSize: 15, fontWeight: '700' },
  label: { color: ink, fontSize: 12, fontWeight: '700', marginBottom: 2 },
  small: { color: muted, fontSize: 11 },
  prefRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  accountRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  favRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  bars: { height: 110, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  barCol: { flex: 1, alignItems: 'center' },
  bar: { width: 18, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  barLabel: { marginTop: 4, color: muted, fontSize: 10 },
});
