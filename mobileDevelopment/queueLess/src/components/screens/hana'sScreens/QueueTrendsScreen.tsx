import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { green, ink } from '../../../ui';
import { useQueueTrendsViewModel } from '../../../viewmodels/useQueueTrendsViewModel';
type Props = { goBack: () => void; branchId: string | null };
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export default function QueueTrendsScreen({ goBack, branchId }: Props) {
 // back end: modelled hourly/daily waits for the selected branch (see queueAnalytics.ts)
 const vm = useQueueTrendsViewModel(branchId ?? 'seed-nbe');
 const period = vm.period;
 const setPeriod = vm.setPeriod;
 const top = Math.max(40, Math.ceil(vm.peak / 10) * 10);
 const ticks = [top, top * 0.75, top * 0.5, top * 0.25, 0].map((n) => Math.round(n));
 const peakText = period === 'Today' ? `Busiest around ${vm.labels[vm.peakIndex]}` : `Busiest on
${DAY_NAMES[vm.peakIndex]}`;
 const quietText = period === 'Today' ? `Quietest around ${vm.labels[vm.quietIndex]}` : `Quietest on
${DAY_NAMES[vm.quietIndex]}`;
 return <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
 <View style={s.top}><TouchableOpacity style={s.back} onPress={goBack}><Ionicons name="arrow-back" size={20}
color={ink} /></TouchableOpacity><Text style={s.kicker}>QUEUE TRENDS</Text><TouchableOpacity
style={s.back}><Ionicons name="calendar-outline" size={19} color={ink} /></TouchableOpacity></View>
 <Text style={s.title}>Find your{ '\n' }quiet moment.</Text><Text style={s.subtitle}>Use recent queue patterns
to choose a calmer time.</Text>
 <View style={s.branch}><View style={s.branchIcon}><Ionicons name="business-outline" size={19} color={green}
/></View><View style={{ flex: 1 }}><Text style={s.branchName}>{vm.branchName || 'Loading branch…'}</Text><Text
style={s.branchMeta}>Modelled queue pattern</Text></View><Ionicons name="chevron-down" size={17} color="#8D9992"
/></View>
 <View style={s.toggle}>{(['Today', 'This week'] as const).map(p => <TouchableOpacity key={p} onPress={() =>
setPeriod(p)} style={[s.toggleItem, period === p && s.toggleSelected]}><Text style={[s.toggleText, period === p &&
s.toggleTextSelected]}>{p}</Text></TouchableOpacity>)}</View>
 <View style={s.chartCard}><View style={s.chartTop}><View><Text style={s.chartTitle}>{period === 'Today' ?
'Average wait by hour' : 'Average wait by day'}</Text><Text style={s.chartSub}>{period === 'Today' ?
`Typical ${DAY_NAMES[(new Date().getDay() + 6) % 7]} · modelled estimate` : 'This week · modelled estimate'}</Text></View><View style={s.average}><Text style={s.averageValue}>{vm.average} min</Text><Text
style={s.averageLabel}>DAILY AVG.</Text></View></View>
 <View style={s.chartArea}><View style={s.axis}>{ticks.map((t) => <Text key={t}
style={s.axisText}>{t}</Text>)}</View><View style={s.plot}>{ticks.slice(0, 4).map(n => <View key={n}
style={[s.gridLine, { bottom: `${n / top * 100}%` }]} />)}<View style={s.bars}>{vm.values.map((value, i) => <View
key={i} style={s.barColumn}><View style={[s.bar, { height: `${value / top * 100}%`, backgroundColor: value <= 15 ?
green : value >= 30 ? '#D7A35F' : '#9DBDAB' }]} /><Text style={s.barValue}>{value}</Text><Text
style={s.hour}>{vm.labels[i]}</Text></View>)}</View></View></View>
 <View style={s.legend}><View style={[s.legendDot, { backgroundColor: green }]} /><Text
style={s.legendText}>Quiet</Text><View style={[s.legendDot, { backgroundColor: '#9DBDAB' }]} /><Text
style={s.legendText}>Typical</Text><View style={[s.legendDot, { backgroundColor: '#D7A35F' }]} /><Text
style={s.legendText}>Busy</Text></View>
 </View>
 <View style={s.insight}><View style={s.insightIcon}><Ionicons name="sparkles" size={17} color="#A2773E"
/></View><View style={{ flex: 1 }}><Text style={s.insightKicker}>A QUIETER WINDOW</Text><Text
style={s.insightTitle}>{period === 'Today' ? `Try around ${vm.bestHour?.time ?? '–'}` : 
`${DAY_NAMES[vm.quietIndex]} is calmest`}</Text><Text style={s.insightCopy}>Expected wait is around {vm.quiet}
minutes in the quietest window.</Text></View></View>
 <Text style={s.sectionTitle}>Patterns at a glance</Text>
 <View style={s.pattern}><View style={s.patternIcon}><Ionicons name="trending-up-outline" size={17}
color="#A2773E" /></View><View style={{ flex: 1 }}><Text style={s.patternTitle}>{peakText}</Text><Text
style={s.patternCopy}>Waits tend to peak around lunch time.</Text></View><Text style={s.patternValue}>{vm.peak}
min</Text></View>
 <View style={s.pattern}><View style={[s.patternIcon, { backgroundColor: '#EAF3EC' }]}><Ionicons
name="trending-down-outline" size={17} color={green} /></View><View style={{ flex: 1 }}><Text
style={s.patternTitle}>{quietText}</Text><Text style={s.patternCopy}>A good window for a shorter
visit.</Text></View><Text style={[s.patternValue, { color: green }]}>{vm.quiet} min</Text></View>
 <Text style={s.footnote}>Waits are modelled from typical queue patterns and may differ from today's live
queue.</Text>
 </ScrollView>;
}
const s = StyleSheet.create({
 page: { flex: 1, backgroundColor: '#F6F7F2' }, content: { padding: 22, paddingBottom: 32 }, top:
{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 19 }, back: { width:
42, height: 42, borderRadius: 15, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center',
borderWidth: 1, borderColor: '#E9EDE6' }, kicker: { color: '#819089', fontSize: 10, letterSpacing: 1.5,
fontWeight: '700' }, title: { color: ink, fontSize: 30, lineHeight: 32, fontWeight: '700', letterSpacing: -1 },
subtitle: { color: '#78867F', fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 17 }, branch:
{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF', padding: 11, borderRadius: 15,
borderWidth: 1, borderColor: '#E9EDE6', marginBottom: 14 }, branchIcon: { width: 38, height: 38, borderRadius: 13,
backgroundColor: '#EAF2EB', alignItems: 'center', justifyContent: 'center' }, branchName: { color: ink, fontSize:
11, fontWeight: '700' }, branchMeta: { color: '#89958E', fontSize: 9, marginTop: 4 }, toggle: { flexDirection:
'row', padding: 4, borderRadius: 13, backgroundColor: '#EAEFE8', marginBottom: 12 }, toggleItem: { flex: 1,
alignItems: 'center', paddingVertical: 9, borderRadius: 10 }, toggleSelected: { backgroundColor: '#FFF',
shadowColor: '#172D2A', shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 }, toggleText: { color: '#819089',
fontSize: 10, fontWeight: '600' }, toggleTextSelected: { color: green, fontWeight: '700' }, chartCard:
{ backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E9EDE6', borderRadius: 18, padding: 13, marginBottom:
12 }, chartTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, chartTitle:
{ color: ink, fontSize: 12, fontWeight: '700' }, chartSub: { color: '#919C96', fontSize: 9, marginTop: 4 },
average: { alignItems: 'flex-end' }, averageValue: { color: green, fontSize: 14, fontWeight: '700' },
averageLabel: { color: '#99A39D', fontSize: 7, letterSpacing: 0.8, marginTop: 3 }, chartArea: { flexDirection:
'row', height: 168, marginTop: 14 }, axis: { width: 23, justifyContent: 'space-between', paddingBottom: 22 },
axisText: { color: '#A0AAA4', fontSize: 8 }, plot: { flex: 1, position: 'relative', marginBottom: 21 }, gridLine:
{ position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#EDF0EA' }, bars: { flex: 1,
flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', zIndex: 1 }, barColumn:
{ alignItems: 'center', justifyContent: 'flex-end', height: '100%', flex: 1, gap: 3 }, bar: { width: 15,
minHeight: 8, borderRadius: 5 }, barValue: { position: 'absolute', top: -14, color: '#839087', fontSize: 7 },
hour: { position: 'absolute', bottom: -18, color: '#929D96', fontSize: 8 }, legend: { flexDirection: 'row',
alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 1 }, legendDot: { width: 7, height: 7,
borderRadius: 4, marginLeft: 8 }, legendText: { color: '#88958E', fontSize: 8 }, insight: { flexDirection: 'row',
gap: 10, backgroundColor: '#F7F1E6', borderRadius: 16, padding: 12, marginBottom: 19 }, insightIcon: { width: 34,
height: 34, borderRadius: 11, backgroundColor: '#F1E5CC', alignItems: 'center', justifyContent: 'center' },
insightKicker: { color: '#A17B3D', fontSize: 8, letterSpacing: 0.9, fontWeight: '700' }, insightTitle: { color:
'#5C4A2F', fontSize: 12, fontWeight: '700', marginTop: 3 }, insightCopy: { color: '#8A795B', fontSize: 9,
lineHeight: 13, marginTop: 3 }, sectionTitle: { color: ink, fontSize: 14, fontWeight: '700', marginBottom: 9 },
pattern: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#FFF', borderWidth: 1,
borderColor: '#E9EDE6', borderRadius: 14, padding: 10, marginBottom: 8 }, patternIcon: { width: 33, height: 33,
borderRadius: 11, backgroundColor: '#F7F0E2', alignItems: 'center', justifyContent: 'center' }, patternTitle:
{ color: ink, fontSize: 10, fontWeight: '700' }, patternCopy: { color: '#8C9891', fontSize: 9, marginTop: 3 },
patternValue: { color: '#A2773E', fontSize: 10, fontWeight: '700' }, footnote: { color: '#9AA49F', fontSize: 9,
lineHeight: 14, textAlign: 'center', marginTop: 5 },
});
