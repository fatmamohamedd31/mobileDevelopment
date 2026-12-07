import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { green, ink } from '../../../ui';
import { useLiveQueueViewModel } from '../../../viewmodels/useLiveQueueViewModel';
type Props = { goBack: () => void; branchId: string | null; goPlan: () => void };
const LEVEL_COLOR = { Low: green, Medium: '#D7A35F', High: '#C0563F' } as const;
const LEVEL_TEXT = { Low: 'MOVING WELL', Medium: 'MODERATE', High: 'BUSY' } as const;
export default function LiveQueueStatusScreen({ goBack, branchId, goPlan }: Props) {
   // back end: polls the queue every 30 s (foreground only) and raises an alert when it gets short
 const vm = useLiveQueueViewModel(branchId);
 const minutesAgo = vm.updatedAt ? Math.max(0, Math.round((Date.now() - vm.updatedAt) / 60000)) : null;
 return (
 <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
 <View style={s.top}>
 <TouchableOpacity style={s.round} onPress={goBack} accessibilityLabel="Go back">
 <Ionicons name="arrow-back" size={20} color={ink} />
 </TouchableOpacity>
 <Text style={s.kicker}>LIVE QUEUE</Text>
 <TouchableOpacity style={s.round} onPress={vm.refresh} accessibilityLabel="Refresh queue">
 <Ionicons name="refresh" size={19} color={ink} />
 </TouchableOpacity>
 </View>
 {!!vm.error && <Text style={s.error}>{vm.error}</Text>}
 {!vm.branch && !vm.error && <ActivityIndicator color={green} style={{ marginTop: 40 }} />}
 {vm.branch && (
 <>
 <Text style={s.title}>{vm.branch.name}</Text>
 <Text style={s.subtitle}>{vm.branch.address}</Text>
 <View style={s.card}>
 <Text style={s.caption}>CURRENT WAIT</Text>
 <Text style={s.big}>{vm.wait} <Text style={s.unit}>min</Text></Text>
 <View style={s.track}>
 <View style={[s.fill, { width: `${Math.min(100, vm.wait * 2.2)}%`, backgroundColor:
LEVEL_COLOR[vm.level as keyof typeof LEVEL_COLOR] }]} />
 </View>
 <View style={s.row}>
 <View style={[s.tag, { backgroundColor: LEVEL_COLOR[vm.level as keyof typeof LEVEL_COLOR] + '22' }]}>
 <Text style={[s.tagText, { color: LEVEL_COLOR[vm.level as keyof typeof LEVEL_COLOR] }]}>{LEVEL_TEXT[vm.level as keyof typeof LEVEL_TEXT]}</Text>
 </View>
 <Text style={s.meta}>
 {minutesAgo === null ? '–' : minutesAgo === 0 ? 'Updated just now' : `Updated ${minutesAgo} min
ago`}
 </Text>
 </View>
 </View>
 <View style={s.stats}>
 <View style={s.stat}><Text style={s.statValue}>{vm.people}</Text><Text style={s.statLabel}>PEOPLE
AHEAD</Text></View>
 <View style={s.stat}><Text style={s.statValue}>{vm.branch.distanceKm.toFixed(1)} km</Text><Text
style={s.statLabel}>DISTANCE</Text></View>
 <View style={s.stat}><Text style={s.statValue}>{vm.branch.openNow ? 'Open' : 'Closed'}</Text><Text
style={s.statLabel}>STATUS</Text></View>
 </View>
 <Text style={s.footnote}>
 Refreshes every 30 seconds while the app is open. Waits are modelled estimates, not a live feed from
the branch.
 </Text>
 <TouchableOpacity style={s.button} onPress={goPlan}>
 <Ionicons name="calendar-outline" size={18} color="white" />
 <Text style={s.buttonText}>Plan a quieter visit</Text>
 </TouchableOpacity>
 </>
 )}
 </ScrollView>
 );
}
const s = StyleSheet.create({
 page: { flex: 1, backgroundColor: '#F6F7F2' },
 content: { padding: 22, paddingBottom: 32 },
 top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 19 },
 round: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#FFF', alignItems: 'center', justifyContent:
'center', borderWidth: 1, borderColor: '#E9EDE6' },
 kicker: { color: '#819089', fontSize: 10, letterSpacing: 1.5, fontWeight: '700' },
 title: { color: ink, fontSize: 26, fontWeight: '700', letterSpacing: -0.8 },
 subtitle: { color: '#78867F', fontSize: 12, marginTop: 6, marginBottom: 16 },
 error: { color: '#C0563F', fontSize: 12, marginBottom: 12 },
 card: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E9EDE6', borderRadius: 18, padding: 18,
marginBottom: 12 },
 caption: { color: '#8D9992', fontSize: 9, letterSpacing: 1, fontWeight: '700' },
 big: { color: ink, fontSize: 48, fontWeight: '700', marginTop: 4 },
 unit: { fontSize: 16, fontWeight: '600', color: '#78867F' },
 track: { height: 8, borderRadius: 4, backgroundColor: '#EDF0EA', marginTop: 12, overflow: 'hidden' },
 fill: { height: 8, borderRadius: 4 },
 row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
 tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
 tagText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
 meta: { color: '#8D9992', fontSize: 10 },
 stats: { flexDirection: 'row', gap: 10, marginBottom: 12 },
 stat: { flex: 1, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E9EDE6', borderRadius: 14, padding: 12,
alignItems: 'center' },
 statValue: { color: ink, fontSize: 15, fontWeight: '700' },
 statLabel: { color: '#96A19B', fontSize: 8, letterSpacing: 0.8, marginTop: 4, fontWeight: '700' },
 footnote: { color: '#9AA49F', fontSize: 10, lineHeight: 15, textAlign: 'center', marginVertical: 8 },
 button: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: green,
borderRadius: 16, paddingVertical: 14, marginTop: 8 },
 buttonText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});