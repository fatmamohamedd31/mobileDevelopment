import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Button, Card, Divider, ScreenHeader, Section, StatTile, type IconName } from  './salmaUi';
import { fmtDuration } from '../../../utils/format';
import { useProfileViewModel } from '../../../viewmodels/useProfileViewModel';

const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; // Saturday-first; values are Date
const DAY_LABEL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BAR_MAX_HEIGHT = 80;

const PREF_ITEMS = [
  { key: 'alerts', label: 'Wait-time alerts', hint: 'Tell me when a saved branch gets quiet' },
  { key: 'bestTime', label: 'Best-time suggestions', hint: 'Weekly tips for my favourite branches' },
  { key: 'reminders', label: 'Check-in reminders', hint: 'Remind me to report the queue on arrival' }, ] as const;
type PrefKey = (typeof PREF_ITEMS)[number]['key'];

const ACCOUNT_ITEMS: { icon: IconName; label: string }[] = [
   { icon: 'person-outline', label: 'Edit profile' },
   { icon: 'language-outline', label: 'Language' },
   { icon: 'lock-closed-outline', label: 'Change password' },
   { icon: 'shield-checkmark-outline', label: 'Privacy & data' },
];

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
     <View className="flex-row items-center justify-between py-3">
       <View className="flex-1 pr-4">
          <Text className="text-sm font-semibold text-[#25332B]">{item.label}</Text>
          <Text className="text-xs text-[#87918A]">{item.hint}</Text>
       </View>
       <Switch
          value={value}
          onValueChange={() => onToggle(item.key)}
          trackColor={{ false: '#E5E4DC', true: '#537653' }}
          thumbColor="#FFFFFF"
       />
     </View>
  );
});

const AccountRow = memo(function AccountRow({ icon, label }: { icon: IconName; label: string }) {
  return (
     <Pressable className="flex-row items-center py-3.5 active:opacity-60">
       <Ionicons name={icon} size={20} color={'#3F6043'} />
       <Text className="ml-3 flex-1 text-sm font-semibold text-[#25332B]">{label}</Text>
       <Ionicons name="chevron-forward" size={16} color={'#87918A'} />
     </Pressable>
  );
});

const WeeklyBars = memo(function WeeklyBars({ days }: { days: number[] }) {
  const max = Math.max(...days, 1);
  return (
     <View className="h-28 flex-row items-end justify-between">
       {WEEK_ORDER.map((d) => (
         <View key={d} className="flex-1 items-center">
           <View
             className={`w-5 rounded-t-md ${days[d] ? 'bg-[#537653]' : 'bg-[#E9F3EC]'}`}
             style={{ height: Math.max(6, (days[d] / max) * BAR_MAX_HEIGHT) }}
           />
           <Text className="mt-1 text-[10px] text-[#87918A]">{DAY_LABEL[d]}</Text>
         </View>
       ))}
     </View>
  );
});

export default function ProfileScreen({ onLoggedOut }: { onLoggedOut?: () => void }) {
  // back end: stats from the visit log (SQLite), switches and favourites stored locally, OS permission on enable
  const vm = useProfileViewModel(onLoggedOut);
  const { stats, prefs, favourites } = vm;




  const logOut = useCallback(
     () =>
       Alert.alert('Log out', 'Are you sure you want to log out?', [
         { text: 'Cancel', style: 'cancel' },
         { text: 'Log out', style: 'destructive', onPress: vm.logOut },
       ]),
     [vm.logOut],
  );

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <ScreenHeader title="My activity" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        {vm.loading && <ActivityIndicator className="mt-4" />}
        {vm.error && (
           <View className="mt-4 rounded-2xl bg-[#F9EDE7] px-4 py-3">
             <Text className="text-xs text-[#A95F43]">{vm.error}</Text>
           </View>
        )}
        {/* Profile */}
        <Card className="-mt-4 flex-row items-center">
           <View className="h-14 w-14 items-center justify-center rounded-full bg-[#F4D58D]">
             <Text className="text-xl font-bold text-[#25332B]">{(vm.who.name ||
'?').charAt(0).toUpperCase()}</Text>
           </View>
           <View className="ml-4 flex-1">
             <Text className="text-lg font-bold text-[#25332B]">{vm.who.name}</Text>
             <Text className="text-sm text-[#87918A]">{vm.who.email}</Text>
           </View>
        </Card>

        <Section title="Your numbers">
          <View className="flex-row gap-3">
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
          <Card className="py-1">
            {PREF_ITEMS.map((item, i) => (
              <View key={item.key}>
                {i > 0 && <Divider />}
                <PrefRow item={item} value={prefs[item.key]} onToggle={vm.togglePref} />
              </View>
            ))}
          </Card>
        </Section>

        <Section title="Favourite branches">
          <Card className="py-1">
            {favourites.length === 0 ? (
               <Text className="py-4 text-center text-sm text-[#87918A]">No favourites yet.</Text>
            ) : (
               favourites.map((f, i) => (
                  <View key={f.id}>
                    {i > 0 && <Divider />}
                    <View className="flex-row items-center py-3">
                      <Ionicons name="heart" size={18} color={'#C47A57'} />
                      <View className="ml-3 flex-1">
                        <Text className="text-sm font-semibold text-[#25332B]">{f.name}</Text>
                        <Text className="text-xs text-[#87918A]">{f.category}</Text>
                      </View>
                      <Pressable onPress={() => vm.removeFavourite(f.id)} hitSlop={10}>
                        <Ionicons name="close-circle-outline" size={22} color={'#87918A'} />
                      </Pressable>
                    </View>
                  </View>
               ))
            )}
          </Card>
        </Section>

        <Section title="Account">
          <Card className="py-1">
            {ACCOUNT_ITEMS.map((item, i) => (
              <View key={item.label}>
                {i > 0 && <Divider />}



                      <AccountRow icon={item.icon} label={item.label} />
                    </View>
                  ))}
                </Card>
                <View className="mt-4">
                  <Button label="Log out" icon="log-out-outline" variant="danger" onPress={logOut} />
                </View>
              </Section>
            </ScrollView>
          </View>
     );
}
